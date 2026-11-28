import { auth } from '../firebase';

export interface ProductAiPayload {
  mode: 'product';
  nameEn?: string;
  nameBn?: string;
  category?: string;
  brand?: string;
  price?: string | number;
  color?: string;
  material?: string;
  sizes?: string;
  highlights?: string;
  tone?: 'premium' | 'friendly' | 'concise' | 'persuasive';
  instruction?: string;
}

export interface ProductAiResult {
  titleEn: string;
  titleBn: string;
  shortDescriptionEn: string;
  shortDescriptionBn: string;
  descriptionEn: string;
  descriptionBn: string;
  seoTitle: string;
  seoDescription: string;
  tags: string[];
}

export interface AdminContentAiPayload {
  mode: 'admin_content';
  taskType:
    | 'banner'
    | 'offer'
    | 'tracking_update'
    | 'order_message'
    | 'improve_text'
    | 'custom';
  prompt: string;
  context?: string;
  existingText?: string;
  tone?: 'premium' | 'friendly' | 'concise' | 'persuasive';
}

export interface AdminContentAiResult {
  headlineEn: string;
  headlineBn: string;
  bodyEn: string;
  bodyBn: string;
  ctaEn: string;
  ctaBn: string;
}

export interface AiQuotaInfo {
  remaining: number;
  limit: number;
}

export async function generateProductAiCopy(
  payload: ProductAiPayload
): Promise<{ data: ProductAiResult; quota: AiQuotaInfo }> {
  if (!auth.currentUser) {
    throw new Error('Admin authentication required.');
  }
  const token = await auth.currentUser.getIdToken();
  const res = await fetch('/api/ai/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const json = (await res.json().catch(() => ({}))) as {
    error?: string;
    data?: ProductAiResult;
    quota?: AiQuotaInfo;
  };
  if (!res.ok || !json.data) {
    throw new Error(json.error || `AI request failed (${res.status}).`);
  }
  return {
    data: json.data,
    quota: json.quota || { remaining: 0, limit: 40 },
  };
}

export async function generateAdminContentAiCopy(
  payload: AdminContentAiPayload
): Promise<{ data: AdminContentAiResult; quota: AiQuotaInfo }> {
  if (!auth.currentUser) {
    throw new Error('Admin authentication required.');
  }
  const token = await auth.currentUser.getIdToken();
  const res = await fetch('/api/ai/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const json = (await res.json().catch(() => ({}))) as {
    error?: string;
    data?: AdminContentAiResult;
    quota?: AiQuotaInfo;
  };
  if (!res.ok || !json.data) {
    throw new Error(json.error || `AI request failed (${res.status}).`);
  }
  return {
    data: json.data,
    quota: json.quota || { remaining: 0, limit: 40 },
  };
}

export async function checkServerServiceHealth(): Promise<{
  cloudinaryConfigured: boolean;
  cloudinaryReason?: string | null;
  geminiConfigured: boolean;
}> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    return { cloudinaryConfigured: false, cloudinaryReason: null, geminiConfigured: false };
  }
  const json = (await res.json().catch(() => ({}))) as {
    services?: {
      cloudinaryConfigured?: boolean;
      cloudinaryReason?: string | null;
      geminiConfigured?: boolean;
    };
  };
  return {
    cloudinaryConfigured: Boolean(json.services?.cloudinaryConfigured),
    cloudinaryReason: json.services?.cloudinaryReason || null,
    geminiConfigured: Boolean(json.services?.geminiConfigured),
  };
}
