import { handleAiTestConnection } from '../../server/aiManager';
import { ApiHttpError } from '../../server/firebaseAuthVerify';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' });
    return;
  }

  try {
    const result = await handleAiTestConnection(req.headers?.authorization);
    res.status(200).json(result);
  } catch (error) {
    if (error instanceof ApiHttpError) {
      res.status(error.status).json({ error: error.message, code: error.code });
      return;
    }
    console.error('Vercel AI test connection error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Gemini connection test failed.',
      code: 'AI_TEST_CONNECTION_FAILED',
    });
  }
}
