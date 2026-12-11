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

const RETRYABLE_AUTH_CODES = new Set([
  'UNAUTHORIZED',
  'TOKEN_EXPIRED',
  'INVALID_TOKEN',
  'FIRESTORE_PERMISSION_DENIED',
  'FORBIDDEN',
]);

async function fetchWithFreshAuthRetry<T>(
  url: string,
  init: Omit<RequestInit, 'headers'> & { headers?: Record<string, string> } = {}
): Promise<{ res: Response; data: T; rawErrorText?: string }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Admin authentication required.');
  }

  const execute = async (forceRefresh: boolean) => {
    const token = await user.getIdToken(forceRefresh);
    const res = await fetch(url, {
      ...init,
      headers: {
        ...(init.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    });
    const parsed = await parseApiJson<T & { code?: string; error?: string }>(res);
    return { token, res, data: parsed.data, rawErrorText: parsed.rawErrorText };
  };

  let attempt = await execute(false);
  const code = String((attempt.data as { code?: string })?.code || '');
  const shouldRetryAuth =
    attempt.res.status === 401 ||
    (attempt.res.status === 403 && (!code || RETRYABLE_AUTH_CODES.has(code)));

  if (shouldRetryAuth) {
    try {
      const freshAttempt = await execute(true);
      attempt = freshAttempt;
    } catch {
      // Keep original response if forced token refresh itself fails
    }
  }

  return {
    res: attempt.res,
    data: attempt.data,
    rawErrorText: attempt.rawErrorText,
  };
}

export async function generateProductAiCopy(
  payload: ProductAiPayload
): Promise<{ data: ProductAiResult; quota: AiQuotaInfo }> {
  const { res, data: json, rawErrorText } = await fetchWithFreshAuthRetry<{
    error?: string;
    data?: ProductAiResult;
    quota?: AiQuotaInfo;
  }>('/api/ai/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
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
  const { res, data: json, rawErrorText } = await fetchWithFreshAuthRetry<{
    error?: string;
    data?: AdminContentAiResult;
    quota?: AiQuotaInfo;
  }>('/api/ai/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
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

export interface AiSavedMemoryChip {
  id: string;
  title: string;
  category: string;
  scope: 'personal' | 'business';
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
  detectedMode?: string;
  resolvedScope?: 'business' | 'personal' | 'general';
  memoriesSaved?: AiSavedMemoryChip[];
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
  conversationId?: string;
  requestedScope?: 'auto' | 'business' | 'personal' | 'general';
}): Promise<AiManagerChatResponse> {
  const { res, data: json, rawErrorText } = await fetchWithFreshAuthRetry<
    Partial<AiManagerChatResponse> & {
      text?: string;
      error?: string;
      code?: string;
      requestId?: string;
    }
  >('/api/ai/manager', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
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

export interface AiraProactiveResponse {
  ok: boolean;
  shouldNotify: boolean;
  shouldSendBrowserNotification: boolean;
  triggerReason:
    | 'first_visit'
    | 'daily_checkin'
    | 'return_after_gap'
    | 'task_reminder'
    | 'business_alert'
    | 'visit_greeting'
    | 'cooldown_skip';
  headline: string;
  greetingText: string;
  unfinishedTasksCount: number;
  businessSnapshot?: {
    canReadOrders: boolean;
    canReadInventory: boolean;
    pendingOrdersCount: number;
    todayOrders: number;
    todaySalesBdt: number;
    lowStockCount: number;
    outOfStockCount: number;
    topAlertProduct?: string;
  };
}

export async function checkAiraProactiveStatus(options?: {
  langHint?: 'en' | 'bn';
  forceRefresh?: boolean;
}): Promise<AiraProactiveResponse> {
  const { res, data: json, rawErrorText } = await fetchWithFreshAuthRetry<
    Partial<AiraProactiveResponse> & { error?: string }
  >('/api/ai/proactive', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(options || {}),
  });
  if (!res.ok) {
    throw new Error(
      json.error ||
        (rawErrorText ? `Server error (${res.status}): ${rawErrorText}` : '') ||
        `AIRA proactive check failed (${res.status}).`
    );
  }
  return json as AiraProactiveResponse;
}

export async function executeAiManagerAction(payload: {
  actionType: 'save_product_draft' | 'publish_product' | 'update_product' | 'create_category';
  confirmed: true;
  payload?: AiManagerProductDraft;
  productId?: string;
  patch?: AiManagerPendingAction['patch'];
  categoryPayload?: AiManagerPendingAction['categoryPayload'];
}): Promise<{ ok: boolean; actionType: string; result: Record<string, unknown> }> {
  const { res, data: json, rawErrorText } = await fetchWithFreshAuthRetry<{
    ok?: boolean;
    actionType?: string;
    result?: Record<string, unknown>;
    error?: string;
  }>('/api/ai/manager-action', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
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
  const { res, data: json, rawErrorText } = await fetchWithFreshAuthRetry<{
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
  }>('/api/ai/usage');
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
  const { res, data: json, rawErrorText } = await fetchWithFreshAuthRetry<
    Partial<GeminiConnectionTestResult> & { error?: string }
  >('/api/ai/test-connection', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  if (!res.ok || !json.connected) {
    throw new Error(
      json.error ||
        (rawErrorText ? `Server error (${res.status}): ${rawErrorText}` : '') ||
        `Gemini API connection test failed (${res.status}).`
    );
  }
  return json as GeminiConnectionTestResult;
}
