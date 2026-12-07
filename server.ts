import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getCloudinaryEnvStatus, handleCloudinarySign } from './server/cloudinarySign';
import { handleAiGenerate } from './server/geminiAssistant';
import {
  handleAiManagerAction,
  handleAiManagerChat,
  handleAiManagerUsage,
  handleAiTestConnection,
  isGeminiConfigured,
  resolveGeminiApiVersion,
  resolveGeminiModel,
} from './server/aiManager';
import { handleCustomerLogin, handleCustomerRegister } from './server/customerAuth';
import { ApiHttpError } from './server/firebaseAuthVerify';
import { generateRobotsTxt, generateSitemapXml } from './server/seoFeed';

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

  app.get('/api/health', (_req, res) => {
    const cloudinaryStatus = getCloudinaryEnvStatus();
    let geminiModel = 'gemini-2.5-flash';
    let geminiApiVersion = 'v1beta';
    try {
      geminiModel = resolveGeminiModel();
      geminiApiVersion = resolveGeminiApiVersion();
    } catch {
      geminiModel = process.env.GEMINI_MODEL?.trim() || 'invalid';
    }
    res.json({
      ok: true,
      services: {
        cloudinaryConfigured: cloudinaryStatus.configured,
        cloudinaryReason: cloudinaryStatus.reason || null,
        geminiConfigured: isGeminiConfigured(),
        geminiProvider: 'Google Gemini',
        geminiModel,
        geminiApiVersion,
      },
    });
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      const result = await handleCustomerRegister(req.body || {}, extractClientIp(req));
      res.status(200).json(result);
    } catch (error) {
      if (error instanceof ApiHttpError) {
        res.status(error.status).json({ error: error.message, code: error.code });
        return;
      }
      console.error('Customer register error:', error);
      res.status(500).json({
        error: 'অ্যাকাউন্ট তৈরি করতে সমস্যা হয়েছে। অনুগ্রহ করে পরে চেষ্টা করুন।',
        code: 'INTERNAL_ERROR',
      });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const result = await handleCustomerLogin(req.body || {}, extractClientIp(req));
      res.status(200).json(result);
    } catch (error) {
      if (error instanceof ApiHttpError) {
        res.status(error.status).json({ error: error.message, code: error.code });
        return;
      }
      console.error('Customer login error:', error);
      res.status(500).json({
        error: 'সাইন ইন করতে সমস্যা হয়েছে। অনুগ্রহ করে পরে চেষ্টা করুন।',
        code: 'INTERNAL_ERROR',
      });
    }
  });

  app.post('/api/cloudinary/sign', async (req, res) => {
    try {
      const result = await handleCloudinarySign(req.headers.authorization, req.body || {});
      res.status(200).json(result);
    } catch (error) {
      if (error instanceof ApiHttpError) {
        res.status(error.status).json({ error: error.message, code: error.code });
        return;
      }
      console.error('Cloudinary sign error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to generate upload signature.',
        code: 'INTERNAL_ERROR',
      });
    }
  });

  app.post('/api/ai/generate', async (req, res) => {
    try {
      const result = await handleAiGenerate(req.headers.authorization, req.body);
      res.status(200).json(result);
    } catch (error) {
      if (error instanceof ApiHttpError) {
        res.status(error.status).json({ error: error.message, code: error.code });
        return;
      }
      console.error('Gemini assistant error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'AI generation request failed.',
        code: 'AI_GENERATION_FAILED',
      });
    }
  });

  app.post('/api/ai/manager', async (req, res) => {
    try {
      const result = await handleAiManagerChat(req.headers.authorization, req.body || {});
      res.status(200).json(result);
    } catch (error) {
      if (error instanceof ApiHttpError) {
        res.status(error.status).json({ error: error.message, code: error.code });
        return;
      }
      console.error('DHR AI Manager error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'AI Manager request failed.',
        code: 'AI_MANAGER_FAILED',
      });
    }
  });

  app.post('/api/ai/manager-action', async (req, res) => {
    try {
      const result = await handleAiManagerAction(req.headers.authorization, req.body || {});
      res.status(200).json(result);
    } catch (error) {
      if (error instanceof ApiHttpError) {
        res.status(error.status).json({ error: error.message, code: error.code });
        return;
      }
      console.error('DHR AI Manager action error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'AI Manager action failed.',
        code: 'AI_MANAGER_ACTION_FAILED',
      });
    }
  });

  app.get('/api/ai/usage', async (req, res) => {
    try {
      const result = await handleAiManagerUsage(req.headers.authorization);
      res.status(200).json(result);
    } catch (error) {
      if (error instanceof ApiHttpError) {
        res.status(error.status).json({ error: error.message, code: error.code });
        return;
      }
      console.error('DHR AI Manager usage error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to fetch AI usage.',
        code: 'AI_USAGE_FAILED',
      });
    }
  });

  app.post('/api/ai/test-connection', async (req, res) => {
    try {
      const result = await handleAiTestConnection(req.headers.authorization);
      res.status(200).json(result);
    } catch (error) {
      if (error instanceof ApiHttpError) {
        res.status(error.status).json({ error: error.message, code: error.code });
        return;
      }
      console.error('DHR AI test connection error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Gemini connection test failed.',
        code: 'AI_TEST_CONNECTION_FAILED',
      });
    }
  });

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
