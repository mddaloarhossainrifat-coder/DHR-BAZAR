import { auth } from '../firebase';

export type CloudinaryFolder =
  | 'dhr-bazar/products'
  | 'dhr-bazar/videos'
  | 'dhr-bazar/banners'
  | 'dhr-bazar/logos'
  | 'dhr-bazar/categories'
  | 'dhr-bazar/reviews';

export type CloudinaryResourceType = 'image' | 'video';

interface SignResponse {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  resourceType: CloudinaryResourceType;
}

const IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

const VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
]);

const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB

export function validateMediaFile(file: File, resourceType: CloudinaryResourceType): void {
  if (!file) {
    throw new Error('No file selected.');
  }
  if (resourceType === 'image') {
    const isImageMime = file.type.startsWith('image/') || IMAGE_MIME_TYPES.has(file.type.toLowerCase());
    if (!isImageMime) {
      throw new Error(`"${file.name}" is not a valid image (JPG, PNG, WebP, GIF, AVIF).`);
    }
    if (file.size > MAX_IMAGE_BYTES) {
      throw new Error(`"${file.name}" exceeds the 15 MB image limit.`);
    }
  } else {
    const isVideoMime = file.type.startsWith('video/') || VIDEO_MIME_TYPES.has(file.type.toLowerCase());
    if (!isVideoMime) {
      throw new Error(`"${file.name}" is not a supported video format (MP4, WebM, MOV).`);
    }
    if (file.size > MAX_VIDEO_BYTES) {
      throw new Error(`"${file.name}" exceeds the 100 MB video limit.`);
    }
  }
}

export async function uploadMediaToCloudinary(
  file: File,
  folder: CloudinaryFolder,
  resourceType: CloudinaryResourceType = 'image',
  onProgress?: (pct: number) => void,
  signal?: AbortSignal
): Promise<string> {
  if (!auth.currentUser) {
    throw new Error('You must be signed in before uploading media.');
  }

  validateMediaFile(file, resourceType);
  onProgress?.(2);

  const idToken = await auth.currentUser.getIdToken();
  const signRes = await fetch('/api/cloudinary/sign', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ folder, resourceType }),
    signal,
  });

  if (!signRes.ok) {
    let errorMsg = `Upload signing failed (${signRes.status}).`;
    try {
      const errBody = (await signRes.json()) as { error?: string };
      if (errBody?.error) errorMsg = errBody.error;
    } catch {
      // keep fallback message
    }
    throw new Error(errorMsg);
  }

  const signData = (await signRes.json()) as SignResponse;
  onProgress?.(8);

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', signData.apiKey);
  formData.append('timestamp', String(signData.timestamp));
  formData.append('signature', signData.signature);
  formData.append('folder', signData.folder);

  const uploadUrl = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
    signData.cloudName
  )}/${signData.resourceType}/upload`;

  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', uploadUrl);
    xhr.timeout = resourceType === 'video' ? 240_000 : 120_000;

    const onAbort = () => {
      xhr.abort();
    };
    if (signal) {
      if (signal.aborted) {
        reject(new Error('Upload cancelled.'));
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        const pct = Math.min(98, Math.max(8, Math.round((evt.loaded / evt.total) * 90) + 8));
        onProgress?.(pct);
      }
    };

    xhr.onload = () => {
      if (signal) signal.removeEventListener('abort', onAbort);
      try {
        const json = JSON.parse(xhr.responseText || '{}') as {
          secure_url?: string;
          error?: { message?: string };
        };
        if (xhr.status >= 200 && xhr.status < 300 && json.secure_url) {
          onProgress?.(100);
          resolve(json.secure_url);
        } else {
          const rawMsg = json?.error?.message || `Cloudinary upload failed with HTTP ${xhr.status}.`;
          const friendlyMsg = /invalid cloud_name/i.test(rawMsg)
            ? `${rawMsg} — Check CLOUDINARY_CLOUD_NAME in Vercel Project Settings → Environment Variables.`
            : /invalid signature/i.test(rawMsg)
            ? `${rawMsg} — Check CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in Vercel Environment Variables.`
            : rawMsg;
          reject(new Error(friendlyMsg));
        }
      } catch {
        reject(new Error(`Cloudinary returned invalid response (HTTP ${xhr.status}).`));
      }
    };

    xhr.onerror = () => {
      if (signal) signal.removeEventListener('abort', onAbort);
      reject(new Error('Network error while uploading to Cloudinary. Please check your connection and retry.'));
    };

    xhr.ontimeout = () => {
      if (signal) signal.removeEventListener('abort', onAbort);
      reject(new Error('Upload timed out while sending file to Cloudinary. Please retry.'));
    };

    xhr.onabort = () => {
      if (signal) signal.removeEventListener('abort', onAbort);
      reject(new Error('Upload cancelled.'));
    };

    xhr.send(formData);
  });
}
