import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PRIMARY_OWNER_EMAIL = 'mddaloarhossainrifat@gmail.com';

interface FirebaseProjectMeta {
  projectId: string;
  firestoreDatabaseId: string;
}

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));

export function resolveConfigFilePath(filename: string): string | null {
  const candidates = [
    path.resolve(process.cwd(), filename),
    path.resolve(MODULE_DIR, '..', filename),
    path.resolve(MODULE_DIR, filename),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function loadFirebaseMeta(): FirebaseProjectMeta {
  let projectId =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    'dhr-bazar';
  let firestoreDatabaseId =
    process.env.FIREBASE_FIRESTORE_DATABASE_ID ||
    process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
    'ai-studio-ca32800d-c241-4ba1-bb45-39347df5d153';

  try {
    const configPath = resolveConfigFilePath('firebase-applet-config.json');
    if (configPath) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      if (parsed?.projectId) projectId = parsed.projectId;
      if (parsed?.firestoreDatabaseId) firestoreDatabaseId = parsed.firestoreDatabaseId;
    }
  } catch {
    // Use fallback constants
  }
  return { projectId, firestoreDatabaseId };
}

export class ApiHttpError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;
  constructor(
    status: number,
    message: string,
    code = 'API_ERROR',
    details?: Record<string, unknown>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    if (details) {
      this.details = details;
    }
  }
}

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

let certCache: CertCache | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }

  let res: Response;
  try {
    res = await fetch(
      'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
      { signal: AbortSignal.timeout(8000) }
    );
  } catch (err) {
    const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    throw new ApiHttpError(
      isTimeout ? 504 : 502,
      'Unable to reach Google authentication certificate service.',
      isTimeout ? 'UPSTREAM_TIMEOUT' : 'AUTH_CERT_FETCH_FAILED'
    );
  }
  if (!res.ok) {
    throw new ApiHttpError(502, 'Failed to fetch Firebase verification certificates.', 'AUTH_CERT_FETCH_FAILED');
  }

  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  const certs = (await res.json()) as Record<string, string>;

  certCache = {
    certs,
    expiresAt: now + Math.max(60_000, maxAgeMs),
  };
  return certs;
}

function base64UrlDecode(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4;
  const padded = pad ? normalized + '='.repeat(4 - pad) : normalized;
  return Buffer.from(padded, 'base64');
}

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  isOwner: boolean;
  isAdmin: boolean;
  token: string;
}

async function checkFirestoreAdminDoc(
  uid: string,
  idToken: string,
  meta: FirebaseProjectMeta
): Promise<boolean> {
  const dbId = meta.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    meta.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents/admins/${encodeURIComponent(uid)}`;

  let res: Response;
  try {
    res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    throw new ApiHttpError(
      isTimeout ? 504 : 502,
      'Unable to verify admin role with Firestore right now.',
      isTimeout ? 'UPSTREAM_TIMEOUT' : 'FIRESTORE_AUTH_CHECK_FAILED'
    );
  }
  if (!res.ok) {
    return false;
  }
  const docJson = (await res.json()) as {
    fields?: {
      active?: { booleanValue?: boolean };
      isActive?: { booleanValue?: boolean };
      role?: { stringValue?: string };
    };
  };
  const isActive =
    docJson.fields?.active?.booleanValue === true ||
    docJson.fields?.isActive?.booleanValue === true;
  const role = docJson.fields?.role?.stringValue || '';
  return isActive && ['super_admin', 'admin', 'manager', 'staff'].includes(role);
}

export async function verifyFirebaseBearerToken(
  authHeader: string | undefined,
  options: { requireAdmin?: boolean } = {}
): Promise<VerifiedFirebaseUser> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiHttpError(401, 'Missing or invalid Authorization header.', 'UNAUTHORIZED');
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new ApiHttpError(401, 'Malformed Firebase ID token.', 'INVALID_TOKEN');
  }

  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };
  try {
    header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8'));
    payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf8'));
  } catch {
    throw new ApiHttpError(401, 'Unable to parse Firebase ID token.', 'INVALID_TOKEN');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new ApiHttpError(401, 'Unsupported Firebase token algorithm.', 'INVALID_TOKEN');
  }

  const meta = loadFirebaseMeta();
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== meta.projectId ||
    payload.iss !== `https://securetoken.google.com/${meta.projectId}` ||
    !payload.sub ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSeconds ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSeconds + 300
  ) {
    throw new ApiHttpError(401, 'Firebase ID token is expired or has invalid claims.', 'TOKEN_EXPIRED');
  }

  const certs = await getGooglePublicCerts();
  const pem = certs[header.kid];
  if (!pem) {
    // Invalidate cache once and retry cert lookup in case of key rotation
    certCache = null;
    const refreshed = await getGooglePublicCerts();
    if (!refreshed[header.kid]) {
      throw new ApiHttpError(401, 'Signing certificate not found for Firebase token.', 'INVALID_SIGNATURE');
    }
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    if (!verifier.verify(refreshed[header.kid], base64UrlDecode(parts[2]))) {
      throw new ApiHttpError(401, 'Invalid Firebase ID token signature.', 'INVALID_SIGNATURE');
    }
  } else {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    if (!verifier.verify(pem, base64UrlDecode(parts[2]))) {
      throw new ApiHttpError(401, 'Invalid Firebase ID token signature.', 'INVALID_SIGNATURE');
    }
  }

  const email = (payload.email || '').toLowerCase();
  const emailVerified = payload.email_verified === true;
  const isOwner = email === PRIMARY_OWNER_EMAIL && emailVerified;

  let isAdmin = isOwner;
  if (!isAdmin && options.requireAdmin) {
    isAdmin = await checkFirestoreAdminDoc(payload.sub, token, meta);
  }

  if (options.requireAdmin && !isAdmin) {
    throw new ApiHttpError(403, 'Admin privileges are required for this operation.', 'FORBIDDEN');
  }

  return {
    uid: payload.sub,
    email,
    emailVerified,
    isOwner,
    isAdmin,
    token,
  };
}
