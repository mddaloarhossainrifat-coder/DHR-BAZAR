import { parseJsonBody, runVercelApiRoute } from '../../server/apiRuntime.js';
import { handleNewOrderEmailNotify } from '../../server/orderNotifications.js';

export default async function handler(req: any, res: any) {
  await runVercelApiRoute(req, res, {
    route: '/api/orders/notify-new',
    allowedMethods: ['POST'],
    fallbackErrorMessage: 'Failed to send new order email notification.',
    fallbackCode: 'ORDER_EMAIL_NOTIFY_FAILED',
    handler: async () => {
      const proto = String(req.headers?.['x-forwarded-proto'] || 'https');
      const host = String(req.headers?.host || '');
      const origin = host ? `${proto}://${host}` : undefined;
      return handleNewOrderEmailNotify(parseJsonBody(req), origin);
    },
  });
}
