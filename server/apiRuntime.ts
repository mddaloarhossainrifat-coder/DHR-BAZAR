import crypto from 'node:crypto';
import { getGeminiConfigDiagnostic } from './envConfig.js';
import { ApiHttpError } from './firebaseAuthVerify.js';

export interface StructuredApiLog {
  level: 'error' | 'warn' | 'info';
  timestamp: string;
  requestId: string;
  route: string;
  method: string;
  status: number;
  code: string;
  message: string;
  durationMs: number;
  runtime: string;
  envSummary?: {
    hasGeminiKey: boolean;
    geminiStatus: string;
    geminiModel: string;
    geminiApiVersion: string;
    vercelEnv: string | null;
    nodeVersion: string;
  };
  stack?: string;
}

export function createRequestId(): string {
  try {
    return `req_${crypto.randomBytes(6).toString('hex')}`;
  } catch {
    return `req_${Date.now().toString(36)}`;
  }
}

function sanitizeLogText(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, 'AIza***REDACTED***')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer ***REDACTED***')
    .replace(/(key=)[^&\s"']+/gi, '$1***REDACTED***');
}

export function parseJsonBody<T = Record<string, unknown>>(req: { body?: unknown }): T {
  const raw = req?.body;
  if (raw === undefined || raw === null || raw === '') {
    return {} as T;
  }
  if (typeof raw === 'string') {
    try {
      return (JSON.parse(raw) || {}) as T;
    } catch {
      throw new ApiHttpError(
        400,
        'Request body contains invalid JSON.',
        'INVALID_JSON_BODY'
      );
    }
  }
  if (Buffer.isBuffer(raw)) {
    try {
      const text = raw.toString('utf8').trim();
      return (text ? JSON.parse(text) : {}) as T;
    } catch {
      throw new ApiHttpError(
        400,
        'Request buffer contains invalid JSON.',
        'INVALID_JSON_BODY'
      );
    }
  }
  if (typeof raw === 'object') {
    return raw as T;
  }
  throw new ApiHttpError(400, 'Unsupported request body format.', 'INVALID_BODY');
}

export function logApiFailure(params: {
  requestId: string;
  route: string;
  method: string;
  status: number;
  code: string;
  error: unknown;
  durationMs: number;
}) {
  const rawMessage =
    params.error instanceof Error
      ? params.error.message
      : typeof params.error === 'string'
      ? params.error
      : 'Unexpected server error';
  const rawStack =
    params.error instanceof Error && params.error.stack ? params.error.stack : undefined;

  const diag = getGeminiConfigDiagnostic();

  const isExpectedConfigWarning = params.code === 'AUTH_PROVIDER_DISABLED';
  const entry: StructuredApiLog = {
    level: isExpectedConfigWarning ? 'warn' : params.status >= 500 ? 'error' : 'warn',
    timestamp: new Date().toISOString(),
    requestId: params.requestId,
    route: params.route,
    method: params.method,
    status: params.status,
    code: params.code,
    message: sanitizeLogText(rawMessage).slice(0, 800),
    durationMs: params.durationMs,
    runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-server',
    envSummary: {
      hasGeminiKey: diag.configured,
      geminiStatus: diag.status,
      geminiModel: diag.model,
      geminiApiVersion: diag.apiVersion,
      vercelEnv: diag.vercelEnv,
      nodeVersion: process.version,
    },
    ...(!isExpectedConfigWarning && params.status >= 500 && rawStack
      ? { stack: sanitizeLogText(rawStack).slice(0, 1500) }
      : {}),
  };

  if (isExpectedConfigWarning) {
    console.warn('[DHR-API-CONFIG]', JSON.stringify(entry));
  } else {
    console.error('[DHR-API-ERROR]', JSON.stringify(entry));
  }
}

export async function runVercelApiRoute(
  req: any,
  res: any,
  options: {
    route: string;
    allowedMethods: string[];
    fallbackErrorMessage: string;
    fallbackCode: string;
    handler: (ctx: { requestId: string }) => Promise<unknown>;
  }
) {
  const startedAt = Date.now();
  const requestId = createRequestId();
  const method = String(req?.method || 'GET').toUpperCase();

  if (typeof res?.setHeader === 'function') {
    res.setHeader('X-Request-Id', requestId);
    res.setHeader('Cache-Control', 'no-store');
  }

  if (!options.allowedMethods.includes(method)) {
    res.status(405).json({
      error: `Method ${method} not allowed`,
      code: 'METHOD_NOT_ALLOWED',
      requestId,
    });
    return;
  }

  try {
    const result = await options.handler({ requestId });
    res.status(200).json(result);
  } catch (error) {
    const durationMs = Date.now() - startedAt;

    if (error instanceof ApiHttpError) {
      logApiFailure({
        requestId,
        route: options.route,
        method,
        status: error.status,
        code: error.code,
        error,
        durationMs,
      });
      res.status(error.status).json({
        error: error.message,
        code: error.code,
        requestId,
        ...(error.details || {}),
      });
      return;
    }

    logApiFailure({
      requestId,
      route: options.route,
      method,
      status: 500,
      code: options.fallbackCode,
      error,
      durationMs,
    });

    const msg =
      error instanceof Error && error.message
        ? sanitizeLogText(error.message).slice(0, 300)
        : options.fallbackErrorMessage;

    res.status(500).json({
      error: `${msg} (Ref: ${requestId})`,
      code: options.fallbackCode,
      requestId,
    });
  }
}
