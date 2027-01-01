import { runVercelApiRoute } from '../../server/apiRuntime.js';
import { getPushAndEmailConfigStatus } from '../../server/orderNotifications.js';

export default async function handler(req: any, res: any) {
  await runVercelApiRoute(req, res, {
    route: '/api/push/config',
    allowedMethods: ['GET'],
    fallbackErrorMessage: 'Failed to load push configuration.',
    fallbackCode: 'PUSH_CONFIG_FAILED',
    handler: async () => getPushAndEmailConfigStatus(),
  });
}
