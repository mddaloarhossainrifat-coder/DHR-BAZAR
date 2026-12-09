import { handleAiManagerAction } from '../../server/aiManager.js';
import { parseJsonBody, runVercelApiRoute } from '../../server/apiRuntime.js';

export default async function handler(req: any, res: any) {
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
}
