import { runVercelApiRoute } from '../server/apiRuntime.js';
import { buildServerHealthPayload } from '../server/envConfig.js';

export default async function handler(req: any, res: any) {
  await runVercelApiRoute(req, res, {
    route: '/api/health',
    allowedMethods: ['GET'],
    fallbackErrorMessage: 'Health check failed.',
    fallbackCode: 'HEALTH_CHECK_FAILED',
    handler: async () =>
      buildServerHealthPayload(process.env.VERCEL ? 'vercel-serverless' : 'node-server'),
  });
}
