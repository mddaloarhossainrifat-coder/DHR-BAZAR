import { handleAiManagerUsage } from '../../server/aiManager.js';
import { runVercelApiRoute } from '../../server/apiRuntime.js';

export default async function handler(req: any, res: any) {
  await runVercelApiRoute(req, res, {
    route: '/api/ai/usage',
    allowedMethods: ['GET'],
    fallbackErrorMessage: 'Failed to load AI usage.',
    fallbackCode: 'AI_USAGE_FAILED',
    handler: async () => handleAiManagerUsage(req.headers?.authorization),
  });
}
