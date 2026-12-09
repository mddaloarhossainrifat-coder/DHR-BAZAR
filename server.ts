import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getCloudinaryEnvStatus, handleCloudinarySign } from './server/cloudinarySign.js';
import { handleAiGenerate } from './server/geminiAssistant.js';
import {
  handleAiManagerAction,
  handleAiManagerChat,
  handleAiManagerUsage,
  handleAiTestConnection,
  isGeminiConfigured,
  resolveGeminiApiVersion,
  resolveGeminiModel,
} from './server/aiManager.js';
import { createRequestId, logApiFailure } from './server/apiRuntime.js';
import { handleCustomerLogin, handleCustomerRegister } from './server/customerAuth.js';
import { ApiHttpError, loadFirebaseMeta } from './server/firebaseAuthVerify.js';
import { generateRobotsTxt, generateSitemapXml } from './server/seoFeed.js';

function extractClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);
  const isProduction = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '1mb' }));

  const runExpressApi = async (
    req: express.Request,
    res: express.Response,
    route: string,
    fallbackMsg: string,
    fallbackCode: string,
    fn: () => Promise<unknown>
  ) => {
    const startedAt = Date.now();
    const requestId = createRequestId();
    res.setHeader('X-Request-Id', requestId);
    res.setHeader('Cache-Control', 'no-store');
    try {
      const result = await fn();
      res.status(200).json(result);
    } catch (error) {
      const durationMs = Date.now() - startedAt;
      if (error instanceof ApiHttpError) {
        logApiFailure({
          requestId,
          route,
          method: req.method,
          status: error.status,
          code: error.code,
          error,
          durationMs,
        });
        res.status(error.status).json({ error: error.message, code: error.code, requestId });
        return;
      }
      logApiFailure({
        requestId,
        route,
        method: req.method,
        status: 500,
        code: fallbackCode,
        error,
        durationMs,
      });
      res.status(500).json({
        error: `${error instanceof Error ? error.message : fallbackMsg} (Ref: ${requestId})`,
        code: fallbackCode,
        requestId,
      });
    }
  };

  app.get('/api/health', (_req, res) => {
    const cloudinaryStatus = getCloudinaryEnvStatus();
    const firebaseMeta = loadFirebaseMeta();
    let geminiModel = 'gemini-2.5-flash';
    let geminiApiVersion = 'v1beta';
    let geminiModelError: string | null = null;
    try {
      geminiModel = resolveGeminiModel();
      geminiApiVersion = resolveGeminiApiVersion();
    } catch (err) {
      geminiModel = process.env.GEMINI_MODEL?.trim() || 'invalid';
      geminiModelError = err instanceof Error ? err.message : 'Invalid model configuration';
    }
    res.json({
      ok: true,
      runtime: 'express-server',
      services: {
        cloudinaryConfigured: cloudinaryStatus.configured,
        cloudinaryReason: cloudinaryStatus.reason || null,
        geminiConfigured: isGeminiConfigured(),
        geminiProvider: 'Google Gemini',
        geminiModel,
        geminiApiVersion,
        geminiModelError,
        firebaseProjectConfigured: Boolean(firebaseMeta.projectId && firebaseMeta.firestoreDatabaseId),
      },
    });
  });

  app.post('/api/auth/register', (req, res) =>
    runExpressApi(
      req,
      res,
      '/api/auth/register',
      'অ্যাকাউন্ট তৈরি করতে সমস্যা হয়েছে। অনুগ্রহ করে পরে চেষ্টা করুন।',
      'INTERNAL_ERROR',
      () => handleCustomerRegister(req.body || {}, extractClientIp(req))
    )
  );

  app.post('/api/auth/login', (req, res) =>
    runExpressApi(
      req,
      res,
      '/api/auth/login',
      'সাইন ইন করতে সমস্যা হয়েছে। অনুগ্রহ করে পরে চেষ্টা করুন।',
      'INTERNAL_ERROR',
      () => handleCustomerLogin(req.body || {}, extractClientIp(req))
    )
  );

  app.post('/api/cloudinary/sign', (req, res) =>
    runExpressApi(
      req,
      res,
      '/api/cloudinary/sign',
      'Failed to generate upload signature.',
      'INTERNAL_ERROR',
      () => handleCloudinarySign(req.headers.authorization, req.body || {})
    )
  );

  app.post('/api/ai/generate', (req, res) =>
    runExpressApi(
      req,
      res,
      '/api/ai/generate',
      'AI generation request failed.',
      'AI_GENERATION_FAILED',
      () => handleAiGenerate(req.headers.authorization, req.body)
    )
  );

  app.post('/api/ai/manager', (req, res) =>
    runExpressApi(
      req,
      res,
      '/api/ai/manager',
      'AI Manager request failed.',
      'AI_MANAGER_FAILED',
      () => handleAiManagerChat(req.headers.authorization, req.body || {})
    )
  );

  app.post('/api/ai/manager-action', (req, res) =>
    runExpressApi(
      req,
      res,
      '/api/ai/manager-action',
      'AI Manager action failed.',
      'AI_MANAGER_ACTION_FAILED',
      () => handleAiManagerAction(req.headers.authorization, req.body || {})
    )
  );

  app.get('/api/ai/usage', (req, res) =>
    runExpressApi(
      req,
      res,
      '/api/ai/usage',
      'Failed to fetch AI usage.',
      'AI_USAGE_FAILED',
      () => handleAiManagerUsage(req.headers.authorization)
    )
  );

  app.post('/api/ai/test-connection', (req, res) =>
    runExpressApi(
      req,
      res,
      '/api/ai/test-connection',
      'Gemini connection test failed.',
      'AI_TEST_CONNECTION_FAILED',
      () => handleAiTestConnection(req.headers.authorization)
    )
  );

  app.get('/sitemap.xml', async (req, res) => {
    try {
      const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol;
      const host = req.get('host');
      const origin = host ? `${proto}://${host}` : undefined;
      const xml = await generateSitemapXml(origin);
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600, stale-while-revalidate=300');
      res.status(200).send(xml);
    } catch {
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.status(500).send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>');
    }
  });

  app.get('/robots.txt', async (req, res) => {
    try {
      const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol;
      const host = req.get('host');
      const origin = host ? `${proto}://${host}` : undefined;
      const txt = await generateRobotsTxt(origin);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600, stale-while-revalidate=300');
      res.status(200).send(txt);
    } catch {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res
        .status(200)
        .send('User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /cart\nDisallow: /checkout\nDisallow: /account\n\nSitemap: https://dhr-bazar.vercel.app/sitemap.xml\n');
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('/{*splat}', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DHR Bazar server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
