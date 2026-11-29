import { handleCustomerRegister } from '../../server/customerAuth';
import { ApiHttpError } from '../../server/firebaseAuthVerify';

function getClientIp(req: any): string {
  const fwd = req.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const result = await handleCustomerRegister(body, getClientIp(req));
    res.status(200).json(result);
  } catch (error) {
    if (error instanceof ApiHttpError) {
      res.status(error.status).json({ error: error.message, code: error.code });
      return;
    }
    console.error('Customer register error:', error);
    res.status(500).json({
      error: 'অ্যাকাউন্ট তৈরি করতে সমস্যা হয়েছে। অনুগ্রহ করে পরে চেষ্টা করুন।',
      code: 'INTERNAL_ERROR',
    });
  }
}
