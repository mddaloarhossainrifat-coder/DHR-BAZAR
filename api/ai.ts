import {
  handleAiManagerAction,
  handleAiManagerChat,
  handleAiManagerUsage,
  handleAiProactiveCheckIn,
  handleAiTestConnection,
} from '../server/aiManager.js';
import { parseJsonBody, runVercelApiRoute } from '../server/apiRuntime.js';
import { handleAiGenerate } from '../server/geminiAssistant.js';
import { handleShopAssistantChat } from '../server/shopAssistant.js';

function resolveAiAction(req: any): string {
  const qRoute = req.query?.route;
  if (typeof qRoute === 'string' && qRoute.trim()) {
    return qRoute.trim().toLowerCase();
  }
  if (Array.isArray(qRoute) && qRoute[0]) {
    return String(qRoute[0]).trim().toLowerCase();
  }
  const rawUrl = String(req.url || '');
  const pathname = rawUrl.split('?')[0].replace(/\/+$/, '');
  const match = pathname.match(/^\/api\/ai\/([^/]+)$/);
  return match ? match[1].toLowerCase() : '';
}

export default async function handler(req: any, res: any) {
  const action = resolveAiAction(req);

  switch (action) {
    case 'generate':
      await runVercelApiRoute(req, res, {
        route: '/api/ai/generate',
        allowedMethods: ['POST'],
        fallbackErrorMessage: 'AI generation request failed.',
        fallbackCode: 'AI_GENERATION_FAILED',
        handler: async () => {
          const body = parseJsonBody<Record<string, unknown>>(req);
          return handleAiGenerate(req.headers?.authorization, body as any);
        },
      });
      return;

    case 'manager':
      await runVercelApiRoute(req, res, {
        route: '/api/ai/manager',
        allowedMethods: ['POST'],
        fallbackErrorMessage: 'AI Manager request failed.',
        fallbackCode: 'AI_MANAGER_FAILED',
        handler: async () => {
          const body = parseJsonBody<Record<string, unknown>>(req);
          return handleAiManagerChat(req.headers?.authorization, body as any);
        },
      });
      return;

    case 'manager-action':
      await runVercelApiRoute(req, res, {
        route: '/api/ai/manager-action',
        allowedMethods: ['POST'],
        fallbackErrorMessage: 'AI Manager action failed.',
        fallbackCode: 'AI_MANAGER_ACTION_FAILED',
        handler: async () => {
          const body = parseJsonBody<Record<string, unknown>>(req);
          return handleAiManagerAction(req.headers?.authorization, body as any);
        },
      });
      return;

    case 'proactive':
      await runVercelApiRoute(req, res, {
        route: '/api/ai/proactive',
        allowedMethods: ['POST'],
        fallbackErrorMessage: 'Failed to check proactive AIRA status.',
        fallbackCode: 'AI_PROACTIVE_FAILED',
        handler: async () => {
          const body = parseJsonBody<Record<string, unknown>>(req);
          return handleAiProactiveCheckIn(req.headers?.authorization, body as any);
        },
      });
      return;

    case 'test-connection':
      await runVercelApiRoute(req, res, {
        route: '/api/ai/test-connection',
        allowedMethods: ['POST'],
        fallbackErrorMessage: 'Gemini connection test failed.',
        fallbackCode: 'AI_TEST_CONNECTION_FAILED',
        handler: async () => handleAiTestConnection(req.headers?.authorization),
      });
      return;

    case 'usage':
      await runVercelApiRoute(req, res, {
        route: '/api/ai/usage',
        allowedMethods: ['GET'],
        fallbackErrorMessage: 'Failed to load AI usage.',
        fallbackCode: 'AI_USAGE_FAILED',
        handler: async () => handleAiManagerUsage(req.headers?.authorization),
      });
      return;

    case 'shop-assistant':
      await runVercelApiRoute(req, res, {
        route: '/api/ai/shop-assistant',
        allowedMethods: ['POST'],
        fallbackErrorMessage: 'Shopping assistant is temporarily unavailable.',
        fallbackCode: 'SHOP_ASSISTANT_FAILED',
        handler: async () => {
          const body = parseJsonBody<Record<string, unknown>>(req);
          return handleShopAssistantChat(body as any);
        },
      });
      return;

    default:
      res.status(404).json({
        error: `Unknown AI endpoint: ${action || 'missing route'}`,
        code: 'AI_ROUTE_NOT_FOUND',
      });
  }
}
