import { getCloudinaryEnvStatus } from './cloudinarySign.js';
import { ApiHttpError, loadFirebaseMeta } from './firebaseAuthVerify.js';

export const DEFAULT_GEMINI_MODEL_ID = 'gemini-2.5-flash';
export const DEFAULT_GEMINI_API_VERSION = 'v1beta';
const DEPRECATED_GEMINI_PREFIXES = ['gemini-1.0', 'gemini-1.5', 'gemini-2.0', 'gemini-pro'];

export type GeminiKeyStatus = 'configured' | 'missing' | 'placeholder' | 'too_short';

export interface GeminiKeyInspection {
  configured: boolean;
  status: GeminiKeyStatus;
  apiKey: string | null;
}

export interface GeminiConfigDiagnostic {
  configured: boolean;
  status: GeminiKeyStatus | 'invalid_model' | 'invalid_api_version';
  model: string;
  apiVersion: string;
  vercelEnv: string | null;
  missingEnvVars: string[];
  invalidEnvVars: string[];
  reason: string | null;
}

function stripSurroundingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function inspectGeminiKeyEnv(): GeminiKeyInspection {
  const raw = stripSurroundingQuotes(process.env.GEMINI_API_KEY || '');
  if (!raw) {
    return { configured: false, status: 'missing', apiKey: null };
  }
  const lower = raw.toLowerCase();
  if (
    raw === 'MY_GEMINI_API_KEY' ||
    lower.startsWith('<') ||
    lower.startsWith('your_') ||
    lower.startsWith('your-') ||
    lower.includes('placeholder') ||
    lower.includes('replace_with')
  ) {
    return { configured: false, status: 'placeholder', apiKey: null };
  }
  if (raw.length < 12) {
    return { configured: false, status: 'too_short', apiKey: null };
  }
  return { configured: true, status: 'configured', apiKey: raw };
}

export function getConfiguredGeminiApiKey(): string | null {
  return inspectGeminiKeyEnv().apiKey;
}

export function isGeminiConfigured(): boolean {
  return inspectGeminiKeyEnv().configured;
}

export function resolveGeminiModel(): string {
  const rawConfigured = stripSurroundingQuotes(process.env.GEMINI_MODEL || '').replace(
    /^models\//i,
    ''
  );
  const model = /^gemini-/i.test(rawConfigured) ? rawConfigured : DEFAULT_GEMINI_MODEL_ID;
  const lower = model.toLowerCase();
  if (DEPRECATED_GEMINI_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
    throw new ApiHttpError(
      503,
      `Configured GEMINI_MODEL "${model}" is deprecated. Set GEMINI_MODEL to an active model such as "${DEFAULT_GEMINI_MODEL_ID}".`,
      'DEPRECATED_GEMINI_MODEL',
      { invalidEnvVars: ['GEMINI_MODEL'] }
    );
  }
  return model;
}

export function resolveGeminiApiVersion(): string {
  const configured = stripSurroundingQuotes(process.env.GEMINI_API_VERSION || '');
  if (!configured) return DEFAULT_GEMINI_API_VERSION;
  if (configured === 'v1alpha') {
    throw new ApiHttpError(
      503,
      `Configured GEMINI_API_VERSION "${configured}" is unsupported for production. Use "${DEFAULT_GEMINI_API_VERSION}" or "v1".`,
      'UNSUPPORTED_API_VERSION',
      { invalidEnvVars: ['GEMINI_API_VERSION'] }
    );
  }
  return configured;
}

function getVercelEnvLabel(): string | null {
  const v = (process.env.VERCEL_ENV || '').trim();
  if (v) return v;
  return process.env.VERCEL ? 'vercel' : null;
}

export function getGeminiConfigDiagnostic(): GeminiConfigDiagnostic {
  const keyCheck = inspectGeminiKeyEnv();
  const vercelEnv = getVercelEnvLabel();

  let model = DEFAULT_GEMINI_MODEL_ID;
  let apiVersion = DEFAULT_GEMINI_API_VERSION;
  let modelOrVersionError: { code: string; message: string; envVar: string } | null = null;

  try {
    model = resolveGeminiModel();
  } catch (err) {
    model = stripSurroundingQuotes(process.env.GEMINI_MODEL || '') || 'invalid';
    modelOrVersionError = {
      code: 'invalid_model',
      message: err instanceof Error ? err.message : 'Invalid GEMINI_MODEL value.',
      envVar: 'GEMINI_MODEL',
    };
  }

  try {
    apiVersion = resolveGeminiApiVersion();
  } catch (err) {
    apiVersion = stripSurroundingQuotes(process.env.GEMINI_API_VERSION || '') || 'invalid';
    if (!modelOrVersionError) {
      modelOrVersionError = {
        code: 'invalid_api_version',
        message: err instanceof Error ? err.message : 'Invalid GEMINI_API_VERSION value.',
        envVar: 'GEMINI_API_VERSION',
      };
    }
  }

  if (!keyCheck.configured) {
    const scopeHint = vercelEnv
      ? ` in Vercel's "${vercelEnv}" environment (set GEMINI_API_KEY once in Vercel Project Settings -> Environment Variables for Production & Preview so future GitHub pushes retain it automatically)`
      : ' in your server environment variables (process.env.GEMINI_API_KEY is not set)';

    const reason =
      keyCheck.status === 'placeholder'
        ? `GEMINI_API_KEY contains a placeholder value instead of a real Google Gemini API key${vercelEnv ? ` in Vercel (${vercelEnv})` : ''}.`
        : keyCheck.status === 'too_short'
        ? `GEMINI_API_KEY appears truncated or incomplete${vercelEnv ? ` in Vercel (${vercelEnv})` : ''}.`
        : `GEMINI_API_KEY is not configured on the server${scopeHint}.`;

    return {
      configured: false,
      status: keyCheck.status,
      model,
      apiVersion,
      vercelEnv,
      missingEnvVars: keyCheck.status === 'missing' ? ['GEMINI_API_KEY'] : [],
      invalidEnvVars:
        keyCheck.status === 'placeholder' || keyCheck.status === 'too_short'
          ? ['GEMINI_API_KEY', ...(modelOrVersionError ? [modelOrVersionError.envVar] : [])]
          : modelOrVersionError
          ? [modelOrVersionError.envVar]
          : [],
      reason,
    };
  }

  if (modelOrVersionError) {
    return {
      configured: false,
      status: modelOrVersionError.code as 'invalid_model' | 'invalid_api_version',
      model,
      apiVersion,
      vercelEnv,
      missingEnvVars: [],
      invalidEnvVars: [modelOrVersionError.envVar],
      reason: modelOrVersionError.message,
    };
  }

  return {
    configured: true,
    status: 'configured',
    model,
    apiVersion,
    vercelEnv,
    missingEnvVars: [],
    invalidEnvVars: [],
    reason: null,
  };
}

export function buildServerHealthPayload(runtimeOverride?: string) {
  const cloudinaryStatus = getCloudinaryEnvStatus();
  const firebaseMeta = loadFirebaseMeta();
  const geminiDiag = getGeminiConfigDiagnostic();
  const runtime =
    runtimeOverride || (process.env.VERCEL ? 'vercel-serverless' : 'node-server');

  const missingCloudinaryVars: string[] = [];
  if (!process.env.CLOUDINARY_CLOUD_NAME?.trim()) missingCloudinaryVars.push('CLOUDINARY_CLOUD_NAME');
  if (!process.env.CLOUDINARY_API_KEY?.trim()) missingCloudinaryVars.push('CLOUDINARY_API_KEY');
  if (!process.env.CLOUDINARY_API_SECRET?.trim()) missingCloudinaryVars.push('CLOUDINARY_API_SECRET');

  const missingEnvVars = Array.from(
    new Set([...geminiDiag.missingEnvVars, ...missingCloudinaryVars])
  );

  return {
    ok: true,
    runtime,
    services: {
      cloudinaryConfigured: cloudinaryStatus.configured,
      cloudinaryReason: cloudinaryStatus.reason || null,
      geminiConfigured: geminiDiag.configured,
      geminiStatus: geminiDiag.status,
      geminiReason: geminiDiag.reason,
      geminiProvider: 'Google Gemini',
      geminiModel: geminiDiag.model,
      geminiApiVersion: geminiDiag.apiVersion,
      geminiModelError:
        geminiDiag.status === 'invalid_model' || geminiDiag.status === 'invalid_api_version'
          ? geminiDiag.reason
          : null,
      firebaseProjectConfigured: Boolean(
        firebaseMeta.projectId && firebaseMeta.firestoreDatabaseId
      ),
    },
    diagnostics: {
      runtime,
      vercelEnv: geminiDiag.vercelEnv,
      nodeVersion: process.version,
      geminiKeyEnvVar: 'GEMINI_API_KEY',
      geminiStatus: geminiDiag.status,
      missingEnvVars,
      invalidEnvVars: geminiDiag.invalidEnvVars,
      firebaseProjectId: firebaseMeta.projectId,
    },
  };
}
