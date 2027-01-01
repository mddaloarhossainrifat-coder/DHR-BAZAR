import { parseJsonBody, runVercelApiRoute } from '../server/apiRuntime.js';
import {
  getPushAndEmailConfigStatus,
  handleNewOrderEmailNotify,
  handleSendOrderPush,
} from '../server/orderNotifications.js';

function resolveOrderAction(req: any): string {
  const qRoute = req.query?.route;
  if (typeof qRoute === 'string' && qRoute.trim()) {
    return qRoute.trim().toLowerCase();
  }
  if (Array.isArray(qRoute) && qRoute[0]) {
    return String(qRoute[0]).trim().toLowerCase();
  }
  const rawUrl = String(req.url || '');
  const pathname = rawUrl.split('?')[0].replace(/\/+$/, '');
  if (pathname === '/api/push/config') return 'push-config';
  const match = pathname.match(/^\/api\/orders\/([^/]+)$/);
  return match ? match[1].toLowerCase() : '';
}

function getRequestOrigin(req: any): string | undefined {
  const proto = String(req.headers?.['x-forwarded-proto'] || 'https');
  const host = String(req.headers?.host || '');
  return host ? `${proto}://${host}` : undefined;
}

export default async function handler(req: any, res: any) {
  const action = resolveOrderAction(req);

  switch (action) {
    case 'notify-new':
      await runVercelApiRoute(req, res, {
        route: '/api/orders/notify-new',
        allowedMethods: ['POST'],
        fallbackErrorMessage: 'Failed to send new order email notification.',
        fallbackCode: 'ORDER_EMAIL_NOTIFY_FAILED',
        handler: async () => handleNewOrderEmailNotify(parseJsonBody(req), getRequestOrigin(req)),
      });
      return;

    case 'send-push':
      await runVercelApiRoute(req, res, {
        route: '/api/orders/send-push',
        allowedMethods: ['POST'],
        fallbackErrorMessage: 'Failed to send order push notification.',
        fallbackCode: 'ORDER_PUSH_SEND_FAILED',
        handler: async () =>
          handleSendOrderPush(req.headers?.authorization, parseJsonBody(req), getRequestOrigin(req)),
      });
      return;

    case 'push-config':
    case 'config':
      await runVercelApiRoute(req, res, {
        route: '/api/push/config',
        allowedMethods: ['GET'],
        fallbackErrorMessage: 'Failed to load push configuration.',
        fallbackCode: 'PUSH_CONFIG_FAILED',
        handler: async () => getPushAndEmailConfigStatus(),
      });
      return;

    default:
      res.status(404).json({
        error: `Unknown orders/notifications endpoint: ${action || 'missing route'}`,
        code: 'ORDER_ROUTE_NOT_FOUND',
      });
  }
}
