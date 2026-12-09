import {
  isGeminiConfigured,
  resolveGeminiApiVersion,
  resolveGeminiModel,
} from '../server/aiManager.js';
import { runVercelApiRoute } from '../server/apiRuntime.js';
import { getCloudinaryEnvStatus } from '../server/cloudinarySign.js';
import { loadFirebaseMeta } from '../server/firebaseAuthVerify.js';

export default async function handler(req: any, res: any) {
  await runVercelApiRoute(req, res, {
    route: '/api/health',
    allowedMethods: ['GET'],
    fallbackErrorMessage: 'Health check failed.',
    fallbackCode: 'HEALTH_CHECK_FAILED',
    handler: async () => {
      const cloudinaryStatus = getCloudinaryEnvStatus();
      const firebaseMeta = loadFirebaseMeta();
      let geminiModel = 'gemini-2.5-flash';
      let geminiApiVersion = 'v1beta';
      let geminiModelError: string | null = null;
      try {
        geminiModel = resolveGeminiModel();
        geminiApiVersion = resolveGeminiApiVersion();
      } catch (err) {
        geminiModel = process.env.GEMINI_MODEL?.trim() || 'invalid';
        geminiModelError = err instanceof Error ? err.message : 'Invalid model configuration';
      }
      return {
        ok: true,
        runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-server',
        services: {
          cloudinaryConfigured: cloudinaryStatus.configured,
          cloudinaryReason: cloudinaryStatus.reason || null,
          geminiConfigured: isGeminiConfigured(),
          geminiProvider: 'Google Gemini',
          geminiModel,
          geminiApiVersion,
          geminiModelError,
          firebaseProjectConfigured: Boolean(firebaseMeta.projectId && firebaseMeta.firestoreDatabaseId),
        },
      };
    },
  });
}
