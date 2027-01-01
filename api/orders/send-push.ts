import { parseJsonBody, runVercelApiRoute } from '../../server/apiRuntime.js';
import { handleSendOrderPush } from '../../server/orderNotifications.js';

export default async function handler(req: any, res: any) {
  await runVercelApiRoute(req, res, {
    route: '/api/orders/send-push',
    allowedMethods: ['POST'],
    fallbackErrorMessage: 'Failed to send order push notification.',
    fallbackCode: 'ORDER_PUSH_SEND_FAILED',
    handler: async () => {
      const proto = String(req.headers?.['x-forwarded-proto'] || 'https');
      const host = String(req.headers?.host || '');
      const origin = host ? `${proto}://${host}` : undefined;
      return handleSendOrderPush(req.headers?.authorization, parseJsonBody(req), origin);
    },
  });
}
