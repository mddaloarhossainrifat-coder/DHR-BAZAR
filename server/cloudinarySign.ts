import crypto from 'node:crypto';
import { ApiHttpError, verifyFirebaseBearerToken } from './firebaseAuthVerify.js';

const ALLOWED_FOLDERS = new Set([
  'dhr-bazar/products',
  'dhr-bazar/videos',
  'dhr-bazar/banners',
  'dhr-bazar/logos',
  'dhr-bazar/categories',
  'dhr-bazar/reviews',
]);

export interface CloudinarySignRequest {
  folder?: string;
  resourceType?: 'image' | 'video';
}

export interface CloudinarySignResponse {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  resourceType: 'image' | 'video';
}

export interface CloudinaryEnvStatus {
  configured: boolean;
  reason?: string;
}

const VALID_CLOUD_NAME_REGEX = /^[a-z0-9][a-z0-9_-]*$/i;

export function getCloudinaryEnvStatus(): CloudinaryEnvStatus {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim() || '';
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim() || '';
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim() || '';

  if (!cloudName || !apiKey || !apiSecret) {
    return {
      configured: false,
      reason:
        'CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET must all be set in server environment variables.',
    };
  }

  if (
    cloudName === '[root]' ||
    cloudName.toLowerCase() === 'root' ||
    cloudName.startsWith('[') ||
    !VALID_CLOUD_NAME_REGEX.test(cloudName)
  ) {
    return {
      configured: false,
      reason:
        `CLOUDINARY_CLOUD_NAME ("${cloudName}") is invalid or a placeholder. Replace it with your actual Cloudinary Cloud Name from Cloudinary Console → Programmable Media → Dashboard.`,
    };
  }

  return { configured: true };
}

export async function handleCloudinarySign(
  authHeader: string | undefined,
  body: CloudinarySignRequest
): Promise<CloudinarySignResponse> {
  const folder = (body?.folder || 'dhr-bazar/products').trim();
  const resourceType: 'image' | 'video' = body?.resourceType === 'video' ? 'video' : 'image';

  if (!ALLOWED_FOLDERS.has(folder)) {
    throw new ApiHttpError(400, `Invalid upload folder: ${folder}`, 'INVALID_FOLDER');
  }

  // Review photos can be uploaded by any signed-in customer; all store media requires admin
  const requireAdmin = folder !== 'dhr-bazar/reviews';
  await verifyFirebaseBearerToken(authHeader, { requireAdmin });

  const status = getCloudinaryEnvStatus();
  if (!status.configured) {
    throw new ApiHttpError(
      503,
      status.reason || 'Cloudinary credentials are not configured on the server.',
      'CLOUDINARY_NOT_CONFIGURED'
    );
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME!.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY!.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET!.trim();

  const timestamp = Math.floor(Date.now() / 1000);
  const paramsToSign: Record<string, string | number> = {
    folder,
    timestamp,
  };

  const sortedString = Object.keys(paramsToSign)
    .sort()
    .map((key) => `${key}=${paramsToSign[key]}`)
    .join('&');

  const signature = crypto
    .createHash('sha1')
    .update(`${sortedString}${apiSecret}`)
    .digest('hex');

  return {
    cloudName,
    apiKey,
    timestamp,
    signature,
    folder,
    resourceType,
  };
}
