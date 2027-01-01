import { signInCustomerWithEmailPassword } from '../firebase';

export interface CustomerRegisterPayload {
  fullName: string;
  phone: string;
  username: string;
  password: string;
  confirmPassword: string;
}

export interface CustomerAuthResponse {
  ok: boolean;
  uid: string;
  syntheticEmail: string;
  fullName?: string;
  username?: string;
  phone: string;
}

export function normalizeBdPhoneClient(raw: string): string {
  let digits = (raw || '').replace(/[\s\-().]/g, '');
  if (digits.startsWith('+880')) {
    digits = '0' + digits.slice(4);
  } else if (digits.startsWith('880') && digits.length === 13) {
    digits = '0' + digits.slice(3);
  }
  return digits.replace(/[^0-9]/g, '');
}

export function isValidBdPhoneClient(raw: string): boolean {
  const clean = normalizeBdPhoneClient(raw);
  return /^01[3-9]\d{8}$/.test(clean);
}

export function isValidUsernameClient(raw: string): boolean {
  const clean = (raw || '').trim().toLowerCase();
  return /^[a-z0-9._-]{3,30}$/.test(clean);
}

export function sanitizeAuthErrorMessage(err: unknown, fallbackBn: string): string {
  const msg = err instanceof Error ? err.message : String(err || '');
  const lower = msg.toLowerCase();
  if (!msg || lower.includes('firebase:') || lower.includes('auth/')) {
    if (lower.includes('wrong-password') || lower.includes('invalid-credential')) {
      return 'মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়।';
    }
    if (lower.includes('too-many-requests')) {
      return 'অতিরিক্ত প্রচেষ্টার কারণে কিছুক্ষণ পর আবার চেষ্টা করুন।';
    }
    if (lower.includes('network-request-failed')) {
      return 'ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।';
    }
    if (lower.includes('popup-closed-by-user')) {
      return '';
    }
    if (lower.includes('popup-blocked')) {
      return 'ব্রাউজারের পপআপ ব্লক করা আছে। পপআপ অনুমতি দিয়ে আবার চেষ্টা করুন।';
    }
    return fallbackBn;
  }
  return msg;
}

export function buildWhatsappRecoveryUrl(
  whatsappNumber: string,
  identifier: string
): string {
  const digits = (whatsappNumber || '01983541753').replace(/[^0-9]/g, '');
  const waPhone = digits.startsWith('88')
    ? digits
    : digits.startsWith('0')
    ? `88${digits}`
    : `880${digits}`;
  const cleanId = identifier.trim();
  const text = `আসসালামু আলাইকুম। আমি আমার DHR Bazar অ্যাকাউন্টের পাসওয়ার্ড ভুলে গেছি। আমার ইউজারনেম/মোবাইল নম্বর: ${cleanId}. অনুগ্রহ করে আমাকে অ্যাকাউন্ট পুনরুদ্ধারে সাহায্য করুন।`;
  return `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`;
}

export async function registerCustomerAccount(
  payload: CustomerRegisterPayload
): Promise<CustomerAuthResponse> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as CustomerAuthResponse & {
    error?: string;
    code?: string;
  };
  if (!res.ok || !data.ok || !data.syntheticEmail) {
    const err = new Error(
      data.error || 'অ্যাকাউন্ট তৈরি করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
    ) as Error & { code?: string };
    err.code = data.code;
    throw err;
  }
  await signInCustomerWithEmailPassword(data.syntheticEmail, payload.password);
  return data;
}

export async function loginCustomerWithMobile(
  phone: string,
  password: string
): Promise<CustomerAuthResponse> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, password }),
  });
  const data = (await res.json().catch(() => ({}))) as CustomerAuthResponse & {
    error?: string;
    code?: string;
  };
  if (!res.ok || !data.ok || !data.syntheticEmail) {
    const err = new Error(
      data.error || 'মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়।'
    ) as Error & { code?: string };
    err.code = data.code;
    throw err;
  }
  await signInCustomerWithEmailPassword(data.syntheticEmail, password);
  return data;
}
