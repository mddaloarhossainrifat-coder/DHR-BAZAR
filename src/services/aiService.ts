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

async function parseApiJson<T>(res: Response): Promise<{ data: T; rawErrorText?: string }> {
  const rawText = await res.text().catch(() => '');
  if (!rawText) {
    return { data: {} as T };
  }
  try {
    return { data: JSON.parse(rawText) as T };
  } catch {
    const cleanSnippet = rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);
    return {
      data: {} as T,
      rawErrorText: cleanSnippet || undefined,
    };
  }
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
  const { data: json, rawErrorText } = await parseApiJson<{
    error?: string;
    data?: ProductAiResult;
    quota?: AiQuotaInfo;
  }>(res);
  if (!res.ok || !json.data) {
    throw new Error(
      json.error ||
        (rawErrorText ? `Server error (${res.status}): ${rawErrorText}` : '') ||
        `AI request failed (${res.status}).`
    );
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
  const { data: json, rawErrorText } = await parseApiJson<{
    error?: string;
    data?: AdminContentAiResult;
    quota?: AiQuotaInfo;
  }>(res);
  if (!res.ok || !json.data) {
    throw new Error(
      json.error ||
        (rawErrorText ? `Server error (${res.status}): ${rawErrorText}` : '') ||
        `AI request failed (${res.status}).`
    );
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
  geminiProvider?: string | null;
  geminiModel?: string | null;
  geminiApiVersion?: string | null;
}> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    return {
      cloudinaryConfigured: false,
      cloudinaryReason: null,
      geminiConfigured: false,
      geminiProvider: null,
      geminiModel: null,
      geminiApiVersion: null,
    };
  }
  const json = (await res.json().catch(() => ({}))) as {
    services?: {
      cloudinaryConfigured?: boolean;
      cloudinaryReason?: string | null;
      geminiConfigured?: boolean;
      geminiProvider?: string | null;
      geminiModel?: string | null;
      geminiApiVersion?: string | null;
    };
  };
  return {
    cloudinaryConfigured: Boolean(json.services?.cloudinaryConfigured),
    cloudinaryReason: json.services?.cloudinaryReason || null,
    geminiConfigured: Boolean(json.services?.geminiConfigured),
    geminiProvider: json.services?.geminiProvider || null,
    geminiModel: json.services?.geminiModel || null,
    geminiApiVersion: json.services?.geminiApiVersion || null,
  };
}

// ---------------------------------------------------------------------------
// DHR AI Manager Conversational & Function-Calling API Client
// ---------------------------------------------------------------------------
export interface AiManagerProductColor {
  nameEn: string;
  nameBn?: string;
  hex?: string;
}

export interface AiManagerProductDraft {
  id?: string;
  sku?: string;
  nameEn: string;
  nameBn: string;
  shortDescriptionEn?: string;
  shortDescriptionBn?: string;
  descriptionEn: string;
  descriptionBn: string;
  seoTitle?: string;
  seoDescription?: string;
  categoryId?: string;
  categoryName?: string;
  brand?: string;
  material?: string;
  tags?: string[];
  price: number;
  discountPrice?: number;
  images?: string[];
  sizes?: string[];
  colors?: AiManagerProductColor[];
  stockQuantity: number;
  status?: 'draft_preview' | 'saved_draft' | 'published';
  savedProductId?: string;
}

export interface AiManagerPendingAction {
  actionType: 'update_product' | 'create_category';
  titleEn: string;
  titleBn: string;
  summaryEn: string;
  summaryBn: string;
  productId?: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  patch?: {
    price?: number;
    discountPrice?: number | null;
    totalStock?: number;
    isPublished?: boolean;
  };
  categoryPayload?: {
    nameEn: string;
    nameBn: string;
    descriptionEn?: string;
    descriptionBn?: string;
    isFeatured?: boolean;
    isActive?: boolean;
  };
  status?: 'pending' | 'confirmed' | 'cancelled';
}

export interface AiManagerMetricsCard {
  kind: 'inventory' | 'sales';
  titleEn: string;
  titleBn: string;
  stats: Array<{
    labelEn: string;
    labelBn: string;
    value: string;
    tone?: 'default' | 'warn' | 'good';
  }>;
  highlights?: Array<{
    title: string;
    subtitle: string;
    badge: string;
  }>;
}

export interface AiManagerUsageInfo {
  uid: string;
  dateKey: string;
  hourKey: string;
  hourRequests: number;
  todayRequests: number;
  totalRequests: number;
  promptTokensEstimate: number;
  responseTokensEstimate: number;
  lastModel: string;
  limitPerHour: number;
  remainingThisHour: number;
}

export interface AiManagerChatResponse {
  ok?: boolean;
  replyText: string;
  model: string;
  apiVersion?: string;
  toolNames: string[];
  productDraft: AiManagerProductDraft | null;
  pendingAction: AiManagerPendingAction | null;
  metricsCard: AiManagerMetricsCard | null;
  usage: AiManagerUsageInfo;
}

export interface AiManagerHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
  images?: string[];
}

export async function sendAiManagerMessage(payload: {
  message: string;
  images?: string[];
  history?: AiManagerHistoryTurn[];
  activeDraft?: AiManagerProductDraft | null;
  langHint?: 'en' | 'bn';
}): Promise<AiManagerChatResponse> {
  if (!auth.currentUser) {
    throw new Error('Admin authentication required.');
  }
  const token = await auth.currentUser.getIdToken();
  const res = await fetch('/api/ai/manager', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const { data: json, rawErrorText } = await parseApiJson<
    Partial<AiManagerChatResponse> & {
      text?: string;
      error?: string;
      code?: string;
      requestId?: string;
    }
  >(res);
  const resolvedReply =
    typeof json.replyText === 'string' && json.replyText.trim()
      ? json.replyText
      : typeof json.text === 'string' && json.text.trim()
      ? json.text
      : '';
  if (!res.ok || !resolvedReply) {
    const detail =
      json.error ||
      (rawErrorText ? `Server error (${res.status}): ${rawErrorText}` : '') ||
      `AI Manager request failed (${res.status}).`;
    throw new Error(detail);
  }
  return {
    ...(json as AiManagerChatResponse),
    replyText: resolvedReply,
  };
}

export async function executeAiManagerAction(payload: {
  actionType: 'save_product_draft' | 'publish_product' | 'update_product' | 'create_category';
  confirmed: true;
  payload?: AiManagerProductDraft;
  productId?: string;
  patch?: AiManagerPendingAction['patch'];
  categoryPayload?: AiManagerPendingAction['categoryPayload'];
}): Promise<{ ok: boolean; actionType: string; result: Record<string, unknown> }> {
  if (!auth.currentUser) {
    throw new Error('Admin authentication required.');
  }
  const token = await auth.currentUser.getIdToken();
  const res = await fetch('/api/ai/manager-action', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const { data: json, rawErrorText } = await parseApiJson<{
    ok?: boolean;
    actionType?: string;
    result?: Record<string, unknown>;
    error?: string;
  }>(res);
  if (!res.ok || !json.ok) {
    throw new Error(
      json.error ||
        (rawErrorText ? `Server error (${res.status}): ${rawErrorText}` : '') ||
        `Action failed (${res.status}).`
    );
  }
  return {
    ok: true,
    actionType: json.actionType || payload.actionType,
    result: json.result || {},
  };
}

export async function fetchAiManagerUsage(): Promise<{
  geminiConfigured: boolean;
  provider: string;
  apiKeyEnvVar: string;
  apiKeyName: string;
  model: string;
  apiVersion: string;
  projectNumber?: string | null;
  modelError?: string | null;
  usage: AiManagerUsageInfo;
}> {
  if (!auth.currentUser) {
    throw new Error('Admin authentication required.');
  }
  const token = await auth.currentUser.getIdToken();
  const res = await fetch('/api/ai/usage', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  const { data: json, rawErrorText } = await parseApiJson<{
    geminiConfigured?: boolean;
    provider?: string;
    apiKeyEnvVar?: string;
    apiKeyName?: string;
    model?: string;
    apiVersion?: string;
    projectNumber?: string | null;
    modelError?: string | null;
    usage?: AiManagerUsageInfo;
    error?: string;
  }>(res);
  if (!res.ok || !json.usage) {
    throw new Error(
      json.error ||
        (rawErrorText ? `Server error (${res.status}): ${rawErrorText}` : '') ||
        `Failed to fetch usage (${res.status}).`
    );
  }
  return {
    geminiConfigured: Boolean(json.geminiConfigured),
    provider: json.provider || 'Google Gemini',
    apiKeyEnvVar: json.apiKeyEnvVar || 'GEMINI_API_KEY',
    apiKeyName: json.apiKeyName || 'Gemini API Key',
    model: json.model || 'gemini-2.5-flash',
    apiVersion: json.apiVersion || 'v1beta',
    projectNumber: json.projectNumber || null,
    modelError: json.modelError || null,
    usage: json.usage,
  };
}

export interface GeminiConnectionTestResult {
  ok: boolean;
  connected: boolean;
  provider: string;
  apiKeyEnvVar: string;
  model: string;
  apiVersion: string;
  latencyMs: number;
  checkedAtIso: string;
}

export async function testGeminiApiConnection(): Promise<GeminiConnectionTestResult> {
  if (!auth.currentUser) {
    throw new Error('Admin authentication required.');
  }
  const token = await auth.currentUser.getIdToken();
  const res = await fetch('/api/ai/test-connection', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  const { data: json, rawErrorText } = await parseApiJson<
    Partial<GeminiConnectionTestResult> & { error?: string }
  >(res);
  if (!res.ok || !json.connected) {
    throw new Error(
      json.error ||
        (rawErrorText ? `Server error (${res.status}): ${rawErrorText}` : '') ||
        `Gemini API connection test failed (${res.status}).`
    );
  }
  return json as GeminiConnectionTestResult;
}
