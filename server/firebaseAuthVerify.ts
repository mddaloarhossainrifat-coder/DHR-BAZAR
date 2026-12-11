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
  let fileProjectId = '';
  let fileDbId = '';
  try {
    const configPath = resolveConfigFilePath('firebase-applet-config.json');
    if (configPath) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      if (parsed?.projectId) fileProjectId = String(parsed.projectId).trim();
      if (parsed?.firestoreDatabaseId) fileDbId = String(parsed.firestoreDatabaseId).trim();
    }
  } catch {
    // Use fallback constants
  }

  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    fileProjectId ||
    'dhr-bazar';
  const firestoreDatabaseId =
    process.env.FIREBASE_FIRESTORE_DATABASE_ID?.trim() ||
    process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID?.trim() ||
    fileDbId ||
    'ai-studio-ca32800d-c241-4ba1-bb45-39347df5d153';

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

export interface VerifiedAdminRecord {
  name: string;
  role: 'super_admin' | 'admin' | 'manager' | 'staff';
  permissions: string[];
  hasExplicitPermissions: boolean;
}

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  isOwner: boolean;
  isAdmin: boolean;
  token: string;
  adminProfile?: VerifiedAdminRecord;
}

interface FirestoreAdminDocJson {
  fields?: {
    name?: { stringValue?: string };
    email?: { stringValue?: string };
    active?: { booleanValue?: boolean };
    isActive?: { booleanValue?: boolean };
    role?: { stringValue?: string };
    permissions?: {
      arrayValue?: {
        values?: Array<{ stringValue?: string }>;
      };
    };
  };
}

async function resolveFirestoreAdminAccess(
  uid: string,
  email: string,
  emailVerified: boolean,
  displayName: string,
  idToken: string,
  meta: FirebaseProjectMeta
): Promise<{ isAdmin: boolean; adminProfile?: VerifiedAdminRecord }> {
  const dbId = meta.firestoreDatabaseId || '(default)';
  const baseDocsUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    meta.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents`;
  const adminUrl = `${baseDocsUrl}/admins/${encodeURIComponent(uid)}`;

  let res: Response;
  try {
    res = await fetch(adminUrl, {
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

  if (res.status === 403) {
    throw new ApiHttpError(
      403,
      'Firestore denied access while verifying your admin record. Please ensure Firestore rules are deployed and sign in again.',
      'FIRESTORE_PERMISSION_DENIED'
    );
  }

  if (res.ok) {
    const docJson = (await res.json()) as FirestoreAdminDocJson;
    const isActive =
      docJson.fields?.active?.booleanValue === true ||
      docJson.fields?.isActive?.booleanValue === true;
    const rawRole = docJson.fields?.role?.stringValue || '';
    if (!isActive) {
      throw new ApiHttpError(403, 'Admin account is inactive.', 'ADMIN_INACTIVE');
    }
    if (!['admin', 'manager', 'staff'].includes(rawRole)) {
      throw new ApiHttpError(403, 'Admin account lacks an active staff/admin role.', 'FORBIDDEN');
    }
    const hasExplicitPermissions = Boolean(docJson.fields?.permissions);
    const permissions = (docJson.fields?.permissions?.arrayValue?.values || [])
      .map((v) => v.stringValue)
      .filter((v): v is string => typeof v === 'string' && v.length > 0 && v !== 'admins');
    return {
      isAdmin: true,
      adminProfile: {
        name: docJson.fields?.name?.stringValue || displayName || email || 'Admin',
        role: rawRole as VerifiedAdminRecord['role'],
        permissions,
        hasExplicitPermissions,
      },
    };
  }

  if (res.status !== 404) {
    throw new ApiHttpError(
      502,
      `Firestore admin lookup failed (${res.status}).`,
      'FIRESTORE_AUTH_CHECK_FAILED'
    );
  }

  // Fallback for invited Google admins whose admins/{uid} doc has not been created yet
  if (email && emailVerified) {
    const lowerEmail = email.toLowerCase();
    const inviteUrl = `${baseDocsUrl}/adminInvites/${encodeURIComponent(lowerEmail)}`;
    try {
      const inviteRes = await fetch(inviteUrl, {
        headers: { Authorization: `Bearer ${idToken}` },
        signal: AbortSignal.timeout(8000),
      });
      if (inviteRes.ok) {
        const inviteJson = (await inviteRes.json()) as FirestoreAdminDocJson;
        const inviteActive = inviteJson.fields?.active?.booleanValue === true;
        const inviteRole = inviteJson.fields?.role?.stringValue || '';
        if (inviteActive && ['admin', 'manager', 'staff'].includes(inviteRole)) {
          const invitePerms = (inviteJson.fields?.permissions?.arrayValue?.values || [])
            .map((v) => v.stringValue)
            .filter((v): v is string => typeof v === 'string' && v.length > 0 && v !== 'admins');
          const resolvedName = (
            displayName ||
            inviteJson.fields?.name?.stringValue ||
            'Admin Staff'
          )
            .trim()
            .slice(0, 120);

          const commitUrl = `${baseDocsUrl}:commit`;
          const docPath = `projects/${meta.projectId}/databases/${dbId}/documents/admins/${uid}`;
          const bootstrapRes = await fetch(commitUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              writes: [
                {
                  update: {
                    name: docPath,
                    fields: {
                      uid: { stringValue: uid },
                      name: { stringValue: resolvedName },
                      email: { stringValue: lowerEmail },
                      authType: { stringValue: 'google' },
                      role: { stringValue: inviteRole },
                      permissions: {
                        arrayValue: {
                          values: invitePerms.map((p) => ({ stringValue: p })),
                        },
                      },
                      active: { booleanValue: true },
                    },
                  },
                  updateTransforms: [
                    { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
                    { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
                  ],
                },
              ],
            }),
            signal: AbortSignal.timeout(8000),
          });

          if (!bootstrapRes.ok) {
            throw new ApiHttpError(
              403,
              'Your Google admin invitation is active, but activating your admin profile was blocked by Firestore rules. Please sign out and sign in again or contact the Store Owner.',
              'FIRESTORE_PERMISSION_DENIED'
            );
          }

          return {
            isAdmin: true,
            adminProfile: {
              name: resolvedName,
              role: inviteRole as VerifiedAdminRecord['role'],
              permissions: invitePerms,
              hasExplicitPermissions: true,
            },
          };
        }
      }
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
    }
  }

  return { isAdmin: false };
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
    name?: string;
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
  let adminProfile: VerifiedAdminRecord | undefined = isOwner
    ? {
        name: payload.name || email || 'Store Owner',
        role: 'super_admin',
        permissions: ['*'],
        hasExplicitPermissions: true,
      }
    : undefined;

  if (!isAdmin && options.requireAdmin) {
    const resolved = await resolveFirestoreAdminAccess(
      payload.sub,
      email,
      emailVerified,
      payload.name || '',
      token,
      meta
    );
    isAdmin = resolved.isAdmin;
    adminProfile = resolved.adminProfile;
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
    adminProfile,
  };
}
