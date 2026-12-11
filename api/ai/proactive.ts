import { handleAiProactiveCheckIn } from '../../server/aiManager.js';
import { parseJsonBody, runVercelApiRoute } from '../../server/apiRuntime.js';

export default async function handler(req: any, res: any) {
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
}
