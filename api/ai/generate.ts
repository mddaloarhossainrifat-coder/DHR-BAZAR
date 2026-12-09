import { parseJsonBody, runVercelApiRoute } from '../../server/apiRuntime.js';
import { handleAiGenerate } from '../../server/geminiAssistant.js';

export default async function handler(req: any, res: any) {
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
}
