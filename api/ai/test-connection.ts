import { handleAiTestConnection } from '../../server/aiManager.js';
import { runVercelApiRoute } from '../../server/apiRuntime.js';

export default async function handler(req: any, res: any) {
  await runVercelApiRoute(req, res, {
    route: '/api/ai/test-connection',
    allowedMethods: ['POST'],
    fallbackErrorMessage: 'Gemini connection test failed.',
    fallbackCode: 'AI_TEST_CONNECTION_FAILED',
    handler: async () => handleAiTestConnection(req.headers?.authorization),
  });
}
