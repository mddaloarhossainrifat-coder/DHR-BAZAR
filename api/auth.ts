import { parseJsonBody, runVercelApiRoute } from '../server/apiRuntime.js';
import { handleCustomerLogin, handleCustomerRegister } from '../server/customerAuth.js';

function getClientIp(req: any): string {
  const fwd = req.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function resolveAuthAction(req: any): string {
  const qRoute = req.query?.route;
  if (typeof qRoute === 'string' && qRoute.trim()) {
    return qRoute.trim().toLowerCase();
  }
  if (Array.isArray(qRoute) && qRoute[0]) {
    return String(qRoute[0]).trim().toLowerCase();
  }
  const rawUrl = String(req.url || '');
  const pathname = rawUrl.split('?')[0].replace(/\/+$/, '');
  const match = pathname.match(/^\/api\/auth\/([^/]+)$/);
  return match ? match[1].toLowerCase() : '';
}

export default async function handler(req: any, res: any) {
  const action = resolveAuthAction(req);

  switch (action) {
    case 'login':
      await runVercelApiRoute(req, res, {
        route: '/api/auth/login',
        allowedMethods: ['POST'],
        fallbackErrorMessage: 'সাইন ইন করতে সমস্যা হয়েছে। অনুগ্রহ করে পরে চেষ্টা করুন।',
        fallbackCode: 'INTERNAL_ERROR',
        handler: async () => {
          const body = parseJsonBody<Record<string, unknown>>(req);
          return handleCustomerLogin(body as any, getClientIp(req));
        },
      });
      return;

    case 'register':
      await runVercelApiRoute(req, res, {
        route: '/api/auth/register',
        allowedMethods: ['POST'],
        fallbackErrorMessage: 'অ্যাকাউন্ট তৈরি করতে সমস্যা হয়েছে। অনুগ্রহ করে পরে চেষ্টা করুন।',
        fallbackCode: 'INTERNAL_ERROR',
        handler: async () => {
          const body = parseJsonBody<Record<string, unknown>>(req);
          return handleCustomerRegister(body as any, getClientIp(req));
        },
      });
      return;

    default:
      res.status(404).json({
        error: `Unknown auth endpoint: ${action || 'missing route'}`,
        code: 'AUTH_ROUTE_NOT_FOUND',
      });
  }
}
