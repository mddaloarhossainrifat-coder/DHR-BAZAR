import { handleCloudinarySign } from '../../server/cloudinarySign';
import { ApiHttpError } from '../../server/firebaseAuthVerify';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const result = await handleCloudinarySign(req.headers?.authorization, body);
    res.status(200).json(result);
  } catch (error) {
    if (error instanceof ApiHttpError) {
      res.status(error.status).json({ error: error.message, code: error.code });
      return;
    }
    console.error('Vercel Cloudinary sign error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to generate upload signature.',
      code: 'INTERNAL_ERROR',
    });
  }
}
