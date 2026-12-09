import { handleAiManagerChat } from '../../server/aiManager.js';
import { parseJsonBody, runVercelApiRoute } from '../../server/apiRuntime.js';

export default async function handler(req: any, res: any) {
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
}
