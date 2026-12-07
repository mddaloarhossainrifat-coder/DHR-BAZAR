import { getCloudinaryEnvStatus } from '../server/cloudinarySign';
import {
  isGeminiConfigured,
  resolveGeminiApiVersion,
  resolveGeminiModel,
} from '../server/aiManager';

export default async function handler(_req: any, res: any) {
  const cloudinaryStatus = getCloudinaryEnvStatus();
  let geminiModel = 'gemini-2.5-flash';
  let geminiApiVersion = 'v1beta';
  try {
    geminiModel = resolveGeminiModel();
    geminiApiVersion = resolveGeminiApiVersion();
  } catch {
    geminiModel = process.env.GEMINI_MODEL?.trim() || 'invalid';
  }
  res.status(200).json({
    ok: true,
    services: {
      cloudinaryConfigured: cloudinaryStatus.configured,
      cloudinaryReason: cloudinaryStatus.reason || null,
      geminiConfigured: isGeminiConfigured(),
      geminiProvider: 'Google Gemini',
      geminiModel,
      geminiApiVersion,
    },
  });
}
