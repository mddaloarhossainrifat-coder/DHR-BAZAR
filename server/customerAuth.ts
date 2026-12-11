import crypto from 'node:crypto';
import fs from 'node:fs';
import { ApiHttpError, resolveConfigFilePath } from './firebaseAuthVerify.js';

interface FirebaseClientConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

function loadFirebaseClientConfig(): FirebaseClientConfig {
  let fileProjectId = '';
  let fileApiKey = '';
  let fileDbId = '';
  try {
    const configPath = resolveConfigFilePath('firebase-applet-config.json');
    if (configPath) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      if (parsed?.projectId) fileProjectId = String(parsed.projectId).trim();
      if (parsed?.apiKey) fileApiKey = String(parsed.apiKey).trim();
      if (parsed?.firestoreDatabaseId) fileDbId = String(parsed.firestoreDatabaseId).trim();
    }
  } catch {
    // Use fallback env values
  }

  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    fileProjectId ||
    'dhr-bazar';
  const apiKey =
    process.env.FIREBASE_WEB_API_KEY?.trim() ||
    process.env.VITE_FIREBASE_API_KEY?.trim() ||
    fileApiKey ||
    '';
  const firestoreDatabaseId =
    process.env.FIREBASE_FIRESTORE_DATABASE_ID?.trim() ||
    process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID?.trim() ||
    fileDbId ||
    'ai-studio-ca32800d-c241-4ba1-bb45-39347df5d153';

  if (!apiKey) {
    throw new ApiHttpError(
      500,
      'অথেনটিকেশন সার্ভার কনফিগারেশন অনুপস্থিত। অনুগ্রহ করে পরে চেষ্টা করুন।',
      'AUTH_CONFIG_MISSING'
    );
  }

  return { projectId, apiKey, firestoreDatabaseId };
}

// ---------------------------------------------------------------------------
// In-memory rate limiter for auth routes (protects against brute-force)
// ---------------------------------------------------------------------------
interface RateRecord {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateRecord>();

function enforceRateLimit(key: string, maxAttempts: number, windowMs: number) {
  const now = Date.now();
  // Opportunistic cleanup to keep map bounded
  if (rateBuckets.size > 5000) {
    for (const [k, rec] of rateBuckets.entries()) {
      if (rec.resetAt <= now) rateBuckets.delete(k);
    }
  }
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  if (existing.count >= maxAttempts) {
    throw new ApiHttpError(
      429,
      'অতিরিক্ত প্রচেষ্টা করা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।',
      'RATE_LIMITED'
    );
  }
  existing.count += 1;
}

// ---------------------------------------------------------------------------
// Normalization & Validation Helpers
// ---------------------------------------------------------------------------
export function normalizeBangladeshPhone(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let digits = raw.replace(/[\s\-().]/g, '');
  if (digits.startsWith('+880')) {
    digits = '0' + digits.slice(4);
  } else if (digits.startsWith('880') && digits.length === 13) {
    digits = '0' + digits.slice(3);
  }
  return digits.replace(/[^0-9]/g, '');
}

export function isValidBangladeshPhone(normalized: string): boolean {
  return /^01[3-9]\d{8}$/.test(normalized);
}

export function normalizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
}

export function isValidUsername(username: string): boolean {
  return /^[a-z0-9._-]{3,30}$/.test(username);
}

export function customerPhoneToAuthEmail(normalizedPhone: string): string {
  return `${normalizedPhone}@customer.dhrbazar.app`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

// ---------------------------------------------------------------------------
// Firestore REST Helpers
// ---------------------------------------------------------------------------
function firestoreDocUrl(cfg: FirebaseClientConfig, docPath: string): string {
  const dbId = cfg.firestoreDatabaseId || '(default)';
  const encodedPath = docPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents/${encodedPath}`;
}

function firestoreCommitUrl(cfg: FirebaseClientConfig): string {
  const dbId = cfg.firestoreDatabaseId || '(default)';
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents:commit`;
}

async function readCustomerAuthPolicy(cfg: FirebaseClientConfig): Promise<{
  mobileLoginEnabled: boolean;
  registrationEnabled: boolean;
}> {
  const defaults = { mobileLoginEnabled: true, registrationEnabled: true };
  try {
    const res = await fetch(firestoreDocUrl(cfg, 'settings/customerAuth'));
    if (!res.ok) return defaults;
    const json = (await res.json()) as {
      fields?: {
        data?: {
          mapValue?: {
            fields?: {
              mobileLoginEnabled?: { booleanValue?: boolean };
              registrationEnabled?: { booleanValue?: boolean };
            };
          };
        };
      };
    };
    const dataFields = json.fields?.data?.mapValue?.fields;
    return {
      mobileLoginEnabled: dataFields?.mobileLoginEnabled?.booleanValue ?? true,
      registrationEnabled: dataFields?.registrationEnabled?.booleanValue ?? true,
    };
  } catch {
    return defaults;
  }
}

async function firestoreDocExists(cfg: FirebaseClientConfig, docPath: string): Promise<boolean> {
  const res = await fetch(firestoreDocUrl(cfg, docPath));
  if (res.status === 404) return false;
  if (res.ok) return true;
  throw new ApiHttpError(
    503,
    'সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
    'SERVICE_UNAVAILABLE'
  );
}

// ---------------------------------------------------------------------------
// Identity Toolkit REST Helpers (Firebase Auth scrypt hashing)
// ---------------------------------------------------------------------------
interface IdentitySignUpRes {
  idToken: string;
  email: string;
  refreshToken: string;
  expiresIn: string;
  localId: string;
}

function mapIdentityToolkitError(rawCode: string, mode: 'register' | 'login'): ApiHttpError {
  const code = rawCode.split(':')[0].trim();
  if (code === 'EMAIL_EXISTS') {
    return new ApiHttpError(
      409,
      'এই মোবাইল নম্বরটি ইতোমধ্যে নিবন্ধিত আছে। অনুগ্রহ করে সাইন ইন করুন।',
      'PHONE_ALREADY_EXISTS'
    );
  }
  if (code === 'INVALID_LOGIN_CREDENTIALS' || code === 'INVALID_PASSWORD' || code === 'EMAIL_NOT_FOUND') {
    return new ApiHttpError(
      401,
      'মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়।',
      'INVALID_CREDENTIALS'
    );
  }
  if (code === 'USER_DISABLED') {
    return new ApiHttpError(
      403,
      'এই অ্যাকাউন্টটি সাময়িকভাবে স্থগিত করা হয়েছে। সহায়তার জন্য যোগাযোগ করুন।',
      'ACCOUNT_DISABLED'
    );
  }
  if (code === 'TOO_MANY_ATTEMPTS_TRY_LATER') {
    return new ApiHttpError(
      429,
      'অতিরিক্ত ভুল প্রচেষ্টার কারণে সাময়িকভাবে ব্লক করা হয়েছে। কিছুক্ষণ পর চেষ্টা করুন।',
      'RATE_LIMITED'
    );
  }
  if (code === 'OPERATION_NOT_ALLOWED' || code === 'PASSWORD_LOGIN_DISABLED') {
    return new ApiHttpError(
      503,
      'মোবাইল + পাসওয়ার্ড সিস্টেম সক্রিয় করতে Firebase Console-এ Email/Password চালু থাকা প্রয়োজন।',
      'AUTH_PROVIDER_DISABLED'
    );
  }
  if (code === 'WEAK_PASSWORD') {
    return new ApiHttpError(
      400,
      'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
      'WEAK_PASSWORD'
    );
  }
  return new ApiHttpError(
    400,
    mode === 'register'
      ? 'অ্যাকাউন্ট তৈরি করা যায়নি। অনুগ্রহ করে তথ্যগুলো যাচাই করে আবার চেষ্টা করুন।'
      : 'সাইন ইন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
    'AUTH_FAILED'
  );
}

async function identityToolkitRequest<T>(
  endpoint: string,
  apiKey: string,
  payload: Record<string, unknown>,
  mode: 'register' | 'login'
): Promise<T> {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/${endpoint}?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
  const data = (await res.json().catch(() => ({}))) as {
    error?: { message?: string };
  };
  if (!res.ok) {
    throw mapIdentityToolkitError(data?.error?.message || 'UNKNOWN', mode);
  }
  return data as T;
}

async function rollbackAuthAccount(apiKey: string, idToken: string) {
  try {
    await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
  } catch {
    // Best-effort cleanup
  }
}

// ---------------------------------------------------------------------------
// Public Handlers
// ---------------------------------------------------------------------------
export interface RegisterRequestBody {
  fullName?: unknown;
  phone?: unknown;
  username?: unknown;
  password?: unknown;
  confirmPassword?: unknown;
}

export async function handleCustomerRegister(body: RegisterRequestBody, clientIp: string) {
  enforceRateLimit(`reg:${clientIp || 'unknown'}`, 8, 15 * 60 * 1000);

  const cfg = loadFirebaseClientConfig();
  const policy = await readCustomerAuthPolicy(cfg);
  if (!policy.registrationEnabled) {
    throw new ApiHttpError(
      403,
      'বর্তমানে নতুন অ্যাকাউন্ট রেজিস্ট্রেশন সাময়িকভাবে বন্ধ রয়েছে।',
      'REGISTRATION_DISABLED'
    );
  }

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  const phone = normalizeBangladeshPhone(body.phone);
  const username = normalizeUsername(body.username);
  const password = typeof body.password === 'string' ? body.password : '';
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

  if (fullName.length < 2 || fullName.length > 120) {
    throw new ApiHttpError(
      400,
      'অনুগ্রহ করে আপনার সম্পূর্ণ নাম লিখুন (কমপক্ষে ২ অক্ষর)।',
      'INVALID_NAME'
    );
  }
  if (!isValidBangladeshPhone(phone)) {
    throw new ApiHttpError(
      400,
      'সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 01XXXXXXXXX)।',
      'INVALID_PHONE'
    );
  }
  if (!isValidUsername(username)) {
    throw new ApiHttpError(
      400,
      'ইউজারনেমে ৩ থেকে ৩০ অক্ষরের ইংরেজি বর্ণ, সংখ্যা, ডট বা আন্ডারস্কোর ব্যবহার করুন।',
      'INVALID_USERNAME'
    );
  }
  if (password.length < 6 || password.length > 128) {
    throw new ApiHttpError(
      400,
      'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
      'WEAK_PASSWORD'
    );
  }
  if (password !== confirmPassword) {
    throw new ApiHttpError(
      400,
      'পাসওয়ার্ড এবং নিশ্চিতকরণ পাসওয়ার্ড মিলছে না।',
      'PASSWORD_MISMATCH'
    );
  }

  const phoneHash = sha256Hex(`phone:${phone}`);
  const usernameHash = sha256Hex(`username:${username}`);

  const [phoneTaken, usernameTaken] = await Promise.all([
    firestoreDocExists(cfg, `customerPhones/${phoneHash}`),
    firestoreDocExists(cfg, `customerUsernames/${usernameHash}`),
  ]);

  if (phoneTaken) {
    throw new ApiHttpError(
      409,
      'এই মোবাইল নম্বর দিয়ে ইতোমধ্যে একটি অ্যাকাউন্ট খোলা হয়েছে।',
      'PHONE_ALREADY_EXISTS'
    );
  }
  if (usernameTaken) {
    throw new ApiHttpError(
      409,
      'এই ইউজারনেমটি ইতোমধ্যে ব্যবহৃত হয়েছে। অনুগ্রহ করে অন্য ইউজারনেম দিন।',
      'USERNAME_ALREADY_EXISTS'
    );
  }

  const syntheticEmail = customerPhoneToAuthEmail(phone);
  const signUpRes = await identityToolkitRequest<IdentitySignUpRes>(
    'accounts:signUp',
    cfg.apiKey,
    {
      email: syntheticEmail,
      password,
      returnSecureToken: true,
    },
    'register'
  );

  // Set displayName on Firebase Auth profile (non-critical if skipped)
  await identityToolkitRequest(
    'accounts:update',
    cfg.apiKey,
    {
      idToken: signUpRes.idToken,
      displayName: fullName,
      returnSecureToken: false,
    },
    'register'
  ).catch(() => {});

  const dbPathPrefix = `projects/${cfg.projectId}/databases/${
    cfg.firestoreDatabaseId || '(default)'
  }/documents`;

  const commitBody = {
    writes: [
      {
        update: {
          name: `${dbPathPrefix}/customers/${signUpRes.localId}`,
          fields: {
            uid: { stringValue: signUpRes.localId },
            name: { stringValue: fullName },
            username: { stringValue: username },
            phone: { stringValue: phone },
            authType: { stringValue: 'mobile_password' },
            savedAddresses: { arrayValue: { values: [] } },
            wishlistIds: { arrayValue: { values: [] } },
          },
        },
        currentDocument: { exists: false },
        updateTransforms: [
          { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
        ],
      },
      {
        update: {
          name: `${dbPathPrefix}/customerPhones/${phoneHash}`,
          fields: {
            uid: { stringValue: signUpRes.localId },
          },
        },
        currentDocument: { exists: false },
        updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
      },
      {
        update: {
          name: `${dbPathPrefix}/customerUsernames/${usernameHash}`,
          fields: {
            uid: { stringValue: signUpRes.localId },
          },
        },
        currentDocument: { exists: false },
        updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
      },
    ],
  };

  const commitRes = await fetch(firestoreCommitUrl(cfg), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${signUpRes.idToken}`,
    },
    body: JSON.stringify(commitBody),
  });

  if (!commitRes.ok) {
    await rollbackAuthAccount(cfg.apiKey, signUpRes.idToken);
    const errText = await commitRes.text().catch(() => '');
    if (errText.includes('ALREADY_EXISTS')) {
      throw new ApiHttpError(
        409,
        'এই মোবাইল নম্বর অথবা ইউজারনেম ইতোমধ্যে নিবন্ধিত আছে।',
        'HANDLE_CONFLICT'
      );
    }
    throw new ApiHttpError(
      500,
      'অ্যাকাউন্ট সংরক্ষণ করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
      'PROFILE_COMMIT_FAILED'
    );
  }

  return {
    ok: true,
    uid: signUpRes.localId,
    syntheticEmail,
    fullName,
    username,
    phone,
  };
}

export interface LoginRequestBody {
  phone?: unknown;
  password?: unknown;
}

export async function handleCustomerLogin(body: LoginRequestBody, clientIp: string) {
  enforceRateLimit(`login:${clientIp || 'unknown'}`, 12, 10 * 60 * 1000);

  const cfg = loadFirebaseClientConfig();
  const policy = await readCustomerAuthPolicy(cfg);
  if (!policy.mobileLoginEnabled) {
    throw new ApiHttpError(
      403,
      'মোবাইল নম্বর দিয়ে সাইন ইন বর্তমানে বন্ধ রয়েছে।',
      'MOBILE_LOGIN_DISABLED'
    );
  }

  const phone = normalizeBangladeshPhone(body.phone);
  const password = typeof body.password === 'string' ? body.password : '';

  if (!isValidBangladeshPhone(phone)) {
    throw new ApiHttpError(
      400,
      'সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 01XXXXXXXXX)।',
      'INVALID_PHONE'
    );
  }
  if (password.length < 1 || password.length > 128) {
    throw new ApiHttpError(400, 'অনুগ্রহ করে আপনার পাসওয়ার্ড লিখুন।', 'MISSING_PASSWORD');
  }

  enforceRateLimit(`login-phone:${phone}`, 8, 10 * 60 * 1000);

  const syntheticEmail = customerPhoneToAuthEmail(phone);
  const signInRes = await identityToolkitRequest<IdentitySignUpRes>(
    'accounts:signInWithPassword',
    cfg.apiKey,
    {
      email: syntheticEmail,
      password,
      returnSecureToken: true,
    },
    'login'
  );

  return {
    ok: true,
    uid: signInRes.localId,
    syntheticEmail,
    phone,
  };
}
