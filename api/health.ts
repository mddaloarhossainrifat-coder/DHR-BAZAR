import { getCloudinaryEnvStatus } from '../server/cloudinarySign';

export default async function handler(_req: any, res: any) {
  const cloudinaryStatus = getCloudinaryEnvStatus();
  const hasGemini = Boolean(
    process.env.GEMINI_API_KEY?.trim() &&
      process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY'
  );
  res.status(200).json({
    ok: true,
    services: {
      cloudinaryConfigured: cloudinaryStatus.configured,
      cloudinaryReason: cloudinaryStatus.reason || null,
      geminiConfigured: hasGemini,
    },
  });
}
