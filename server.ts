import dotenv from 'dotenv';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleCloudinarySign } from './server/cloudinarySign.js';
import { handleAiGenerate } from './server/geminiAssistant.js';
import {
  handleAiManagerAction,
  handleAiManagerChat,
  handleAiManagerUsage,
  handleAiProactiveCheckIn,
  handleAiTestConnection,
} from './server/aiManager.js';
import { createRequestId, logApiFailure } from './server/apiRuntime.js';
import { handleCustomerLogin, handleCustomerRegister } from './server/customerAuth.js';
import { buildServerHealthPayload } from './server/envConfig.js';
import { ApiHttpError } from './server/firebaseAuthVerify.js';
import {
  getPushAndEmailConfigStatus,
  handleNewOrderEmailNotify,
  handleSendOrderPush,
} from './server/orderNotifications.js';
import { generateRobotsTxt, generateSitemapXml } from './server/seoFeed.js';
import { handleShopAssistantChat } from './server/shopAssistant.js';

// Load local .env.local / .env when running locally without overriding platform-injected secrets
const envLocalPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath });
}
dotenv.config();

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
    res.setHeader('Cache-Control', 'no-store');
    res.json(buildServerHealthPayload('express-server'));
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

  app.post('/api/ai/proactive', (req, res) =>
    runExpressApi(
      req,
      res,
      '/api/ai/proactive',
      'AIRA proactive check-in failed.',
      'AI_PROACTIVE_FAILED',
      () => handleAiProactiveCheckIn(req.headers.authorization, req.body || {})
    )
  );

  app.post('/api/ai/shop-assistant', (req, res) =>
    runExpressApi(
      req,
      res,
      '/api/ai/shop-assistant',
      'Shopping assistant is temporarily unavailable.',
      'SHOP_ASSISTANT_FAILED',
      () => handleShopAssistantChat(req.body || {})
    )
  );

  app.get('/api/push/config', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(getPushAndEmailConfigStatus());
  });

  app.post('/api/orders/notify-new', (req, res) =>
    runExpressApi(
      req,
      res,
      '/api/orders/notify-new',
      'Failed to send new order email notification.',
      'ORDER_EMAIL_NOTIFY_FAILED',
      () => {
        const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol;
        const host = req.get('host');
        const origin = host ? `${proto}://${host}` : undefined;
        return handleNewOrderEmailNotify(req.body || {}, origin);
      }
    )
  );

  app.post('/api/orders/send-push', (req, res) =>
    runExpressApi(
      req,
      res,
      '/api/orders/send-push',
      'Failed to send order push notification.',
      'ORDER_PUSH_SEND_FAILED',
      () => {
        const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol;
        const host = req.get('host');
        const origin = host ? `${proto}://${host}` : undefined;
        return handleSendOrderPush(req.headers.authorization, req.body || {}, origin);
      }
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
