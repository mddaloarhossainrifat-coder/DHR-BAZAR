import { handleAiManagerUsage } from '../../server/aiManager';
import { ApiHttpError } from '../../server/firebaseAuthVerify';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' });
    return;
  }

  try {
    const result = await handleAiManagerUsage(req.headers?.authorization);
    res.status(200).json(result);
  } catch (error) {
    if (error instanceof ApiHttpError) {
      res.status(error.status).json({ error: error.message, code: error.code });
      return;
    }
    console.error('Vercel AI usage error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to load AI usage.',
      code: 'AI_USAGE_FAILED',
    });
  }
}
