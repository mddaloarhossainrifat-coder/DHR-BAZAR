import { parseJsonBody, runVercelApiRoute } from '../../server/apiRuntime.js';
import { handleCustomerRegister } from '../../server/customerAuth.js';

function getClientIp(req: any): string {
  const fwd = req.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export default async function handler(req: any, res: any) {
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
}
