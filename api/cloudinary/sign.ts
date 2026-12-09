import { parseJsonBody, runVercelApiRoute } from '../../server/apiRuntime.js';
import { handleCloudinarySign } from '../../server/cloudinarySign.js';

export default async function handler(req: any, res: any) {
  await runVercelApiRoute(req, res, {
    route: '/api/cloudinary/sign',
    allowedMethods: ['POST'],
    fallbackErrorMessage: 'Failed to generate upload signature.',
    fallbackCode: 'INTERNAL_ERROR',
    handler: async () => {
      const body = parseJsonBody<Record<string, unknown>>(req);
      return handleCloudinarySign(req.headers?.authorization, body as any);
    },
  });
}
