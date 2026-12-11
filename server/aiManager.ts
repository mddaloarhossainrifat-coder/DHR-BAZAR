import { Content, FunctionDeclaration, GoogleGenAI, Part, Type } from '@google/genai';
import {
  buildAiraSystemInstruction,
  detectAiraModeAndScope,
} from './airaPersona.js';
import {
  DEFAULT_GEMINI_API_VERSION,
  DEFAULT_GEMINI_MODEL_ID,
  getConfiguredGeminiApiKey,
  getGeminiConfigDiagnostic,
  isGeminiConfigured,
  resolveGeminiApiVersion,
  resolveGeminiModel,
} from './envConfig.js';
import { ApiHttpError, verifyFirebaseBearerToken } from './firebaseAuthVerify.js';
import {
  AdminAccessProfile,
  checkPersistentHourlyQuota,
  executeCreateCategoryServer,
  executeCreateProductServer,
  executeUpdateProductServer,
  getAdminAccessProfile,
  getDhakaNowDetail,
  hasAdminPerm,
  hasAdminReadAccess,
  ProductDraftPayload,
  ProductUpdatePatch,
  queryAiMemoriesServer,
  queryCategoriesList,
  queryInventorySummary,
  queryOrderAndSalesStats,
  queryProactiveBusinessDigest,
  querySearchProducts,
  readAiSettingsServer,
  readPersistentAiUsage,
  recordPersistentAiUsage,
  saveAiMemoryServer,
  saveAiSettingsServer,
  updateAiMemoryStatusServer,
} from './firestoreRest.js';

export {
  getConfiguredGeminiApiKey,
  isGeminiConfigured,
  resolveGeminiApiVersion,
  resolveGeminiModel,
};

const HOURLY_LIMIT = 60;
const MIN_INTERVAL_MS = 750;
const GEMINI_TIMEOUT_MS = 25000;

const lastBurstMap = new Map<string, number>();

export function createGeminiClient(): GoogleGenAI {
  const apiKey = getConfiguredGeminiApiKey();
  if (!apiKey) {
    const diag = getGeminiConfigDiagnostic();
    throw new ApiHttpError(
      503,
      diag.reason ||
        'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to your server or Vercel environment variables.',
      'GEMINI_NOT_CONFIGURED',
      {
        missingEnvVars: diag.missingEnvVars,
        invalidEnvVars: diag.invalidEnvVars,
        vercelEnv: diag.vercelEnv,
      }
    );
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: resolveGeminiApiVersion(),
    httpOptions: {
      timeout: GEMINI_TIMEOUT_MS,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function enforceBurstLimit(uid: string) {
  const now = Date.now();
  const prev = lastBurstMap.get(uid) || 0;
  if (now - prev < MIN_INTERVAL_MS) {
    throw new ApiHttpError(
      429,
      'Please wait a moment before sending another message.',
      'RATE_LIMIT_BURST'
    );
  }
  lastBurstMap.set(uid, now);
}

export function mapGeminiError(err: unknown): never {
  if (err instanceof ApiHttpError) throw err;
  const msg = err instanceof Error ? err.message : String(err);
  const sanitizedMsg = msg
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, 'AIza***REDACTED***')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer ***REDACTED***');
  const lower = sanitizedMsg.toLowerCase();
  if (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    throw new ApiHttpError(
      429,
      'Gemini API rate limit or free-tier quota temporarily exceeded. Please wait a few seconds and try again.',
      'GEMINI_QUOTA_EXCEEDED'
    );
  }
  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('401') ||
    lower.includes('403')
  ) {
    throw new ApiHttpError(
      502,
      'Server Gemini API key was rejected by Google AI. Please verify GEMINI_API_KEY in server environment settings.',
      'GEMINI_AUTH_FAILED'
    );
  }
  if (
    lower.includes('404') &&
    (lower.includes('not found') || lower.includes('is not supported'))
  ) {
    throw new ApiHttpError(
      502,
      `Gemini model "${resolveGeminiModel()}" or API version "${resolveGeminiApiVersion()}" was rejected upstream: ${sanitizedMsg.slice(0, 160)}`,
      'GEMINI_MODEL_UNAVAILABLE'
    );
  }
  if (
    lower.includes('timeout') ||
    lower.includes('abort') ||
    lower.includes('etimedout') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed')
  ) {
    throw new ApiHttpError(
      504,
      'Upstream connection to Gemini or Firebase timed out. Please retry in a moment.',
      'UPSTREAM_TIMEOUT'
    );
  }
  throw new ApiHttpError(
    500,
    `AI Manager encountered an error: ${sanitizedMsg.slice(0, 220)}`,
    'AI_MANAGER_ERROR'
  );
}

export async function handleAiTestConnection(authHeader: string | undefined) {
  await verifyFirebaseBearerToken(authHeader, { requireAdmin: true });
  const model = resolveGeminiModel();
  const apiVersion = resolveGeminiApiVersion();
  const ai = createGeminiClient();

  const startedAt = Date.now();
  try {
    const response = await ai.models.generateContent({
      model,
      contents: 'Connection verification check. Reply briefly with: OK',
      config: {
        maxOutputTokens: 16,
        temperature: 0,
      },
    });
    const latencyMs = Date.now() - startedAt;
    const reply = (response.text || '').trim();
    if (!reply) {
      throw new ApiHttpError(
        502,
        'Gemini API responded without output text.',
        'EMPTY_GEMINI_RESPONSE'
      );
    }
    return {
      ok: true,
      connected: true,
      provider: 'Google Gemini',
      apiKeyEnvVar: 'GEMINI_API_KEY',
      model,
      apiVersion,
      latencyMs,
      checkedAtIso: new Date().toISOString(),
    };
  } catch (err) {
    mapGeminiError(err);
  }
}

// ---------------------------------------------------------------------------
// Function Declarations for DHR AI Manager
// ---------------------------------------------------------------------------
const getInventorySummaryDecl: FunctionDeclaration = {
  name: 'get_inventory_summary',
  description:
    'Reads live Firestore store inventory metrics: total products, published vs draft count, in-stock count, out-of-stock products, low-stock products needing restocking, and category breakdown.',
  parameters: {
    type: Type.OBJECT,
    properties: {},
  },
};

const getOrderAndSalesStatsDecl: FunctionDeclaration = {
  name: 'get_order_and_sales_stats',
  description:
    'Reads real Firestore order and sales statistics (in BDT, Asia/Dhaka timezone): pending orders, order counts by status, today sales & orders, monthly sales & orders, all-time valid sales, top-selling products, and recent non-PII order activity.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      range: {
        type: Type.STRING,
        description:
          'Optional focus timeframe: "today", "7d", "30d", "month", or "all". Defaults to "all".',
      },
    },
  },
};

const searchProductsDecl: FunctionDeclaration = {
  name: 'search_products',
  description:
    'Searches real products in Firestore by name, SKU, category, stock status, or publish status.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: { type: Type.STRING, description: 'Search keyword for product name or SKU.' },
      category: { type: Type.STRING, description: 'Filter by category name or ID.' },
      stockFilter: {
        type: Type.STRING,
        description: 'Filter by stock status: "all", "in_stock", "out_of_stock", or "low_stock".',
      },
      publishedFilter: {
        type: Type.STRING,
        description: 'Filter by status: "all", "published", or "draft".',
      },
      limit: { type: Type.NUMBER, description: 'Max number of products to return (default 12).' },
    },
  },
};

const listCategoriesDecl: FunctionDeclaration = {
  name: 'list_categories',
  description: 'Lists all real product categories configured in DHR Bazar Firestore.',
  parameters: {
    type: Type.OBJECT,
    properties: {},
  },
};

const buildProductDraftDecl: FunctionDeclaration = {
  name: 'build_product_draft',
  description:
    'Prepares a rich interactive Product Draft Preview Card inside the chat so the store owner can review, edit, upload images, Save as Draft, or explicitly confirm & Publish. Never publishes directly.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      nameEn: { type: Type.STRING, description: 'Polished English product name.' },
      nameBn: { type: Type.STRING, description: 'Natural Bengali product name.' },
      price: { type: Type.NUMBER, description: 'Original/regular price in BDT.' },
      discountPrice: {
        type: Type.NUMBER,
        description: 'Selling/discounted price in BDT (omit or equal to price if no discount).',
      },
      categoryId: { type: Type.STRING, description: 'Matched Firestore category ID.' },
      categoryName: { type: Type.STRING, description: 'Category name in English or Bengali.' },
      shortDescriptionEn: { type: Type.STRING, description: '1-2 sentence English summary.' },
      shortDescriptionBn: { type: Type.STRING, description: '1-2 sentence Bengali summary.' },
      descriptionEn: { type: Type.STRING, description: 'Detailed English product description.' },
      descriptionBn: { type: Type.STRING, description: 'Detailed Bengali product description.' },
      seoTitle: { type: Type.STRING, description: 'SEO title under 65 chars.' },
      seoDescription: { type: Type.STRING, description: 'SEO description under 155 chars.' },
      brand: { type: Type.STRING, description: 'Brand name (default DHR Bazar).' },
      material: { type: Type.STRING, description: 'Fabric or material specification.' },
      tags: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: 'Relevant search tags.',
      },
      images: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: 'Product image URLs provided or uploaded by the owner.',
      },
      sizes: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: 'Available sizes such as S, M, L, XL.',
      },
      colors: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            nameEn: { type: Type.STRING },
            nameBn: { type: Type.STRING },
            hex: { type: Type.STRING },
          },
          required: ['nameEn'],
        },
        description: 'Available colors with English name, Bengali name, and hex code.',
      },
      stockQuantity: { type: Type.NUMBER, description: 'Initial total stock quantity.' },
    },
    required: ['nameEn', 'nameBn', 'price', 'descriptionEn', 'descriptionBn', 'stockQuantity'],
  },
};

const proposeProductUpdateDecl: FunctionDeclaration = {
  name: 'propose_product_update',
  description:
    'Prepares a confirmation card to update an existing product price, discount price, stock quantity, or publish status. Always search_products first to obtain the real productId and current values. Requires explicit owner confirmation in UI before writing.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      productId: { type: Type.STRING, description: 'Real Firestore product ID.' },
      productName: { type: Type.STRING, description: 'Product display name.' },
      summaryEn: { type: Type.STRING, description: 'Short summary of changes in English.' },
      summaryBn: { type: Type.STRING, description: 'Short summary of changes in Bengali.' },
      currentPrice: { type: Type.NUMBER },
      currentDiscountPrice: { type: Type.NUMBER },
      currentStock: { type: Type.NUMBER },
      currentPublished: { type: Type.BOOLEAN },
      newPrice: { type: Type.NUMBER },
      newDiscountPrice: { type: Type.NUMBER },
      newTotalStock: { type: Type.NUMBER },
      newIsPublished: { type: Type.BOOLEAN },
    },
    required: ['productId', 'productName', 'summaryEn', 'summaryBn'],
  },
};

const proposeCreateCategoryDecl: FunctionDeclaration = {
  name: 'propose_create_category',
  description:
    'Prepares a confirmation card to create a new product category in Firestore. Requires explicit owner confirmation in UI before saving.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      nameEn: { type: Type.STRING, description: 'Category English name.' },
      nameBn: { type: Type.STRING, description: 'Category Bengali name.' },
      descriptionEn: { type: Type.STRING },
      descriptionBn: { type: Type.STRING },
      isFeatured: { type: Type.BOOLEAN },
    },
    required: ['nameEn', 'nameBn'],
  },
};

const saveMemoryDecl: FunctionDeclaration = {
  name: 'save_memory',
  description:
    'Selectively saves a genuinely important, durable memory to Firestore for future conversations (such as user communication preferences, personal goals for owner only, unfinished tasks/reminders, business decisions, or recurring topics). Do NOT save trivial small talk or duplicate an existing recalled memory.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      scope: {
        type: Type.STRING,
        description:
          'Strictly separate personal life/goals ("personal", store owner only) from DHR Bazar store/work topics ("business").',
      },
      category: {
        type: Type.STRING,
        description:
          'One of: "style", "goal", "business", "task", "decision", "topic", "preference".',
      },
      title: {
        type: Type.STRING,
        description: 'Short clear summary title under 120 chars.',
      },
      content: {
        type: Type.STRING,
        description: 'Concrete factual detail to remember for future turns.',
      },
      importance: {
        type: Type.STRING,
        description: '"high", "medium", or "low".',
      },
      tags: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: 'Up to 5 short tags.',
      },
    },
    required: ['scope', 'category', 'title', 'content'],
  },
};

const completeMemoryTaskDecl: FunctionDeclaration = {
  name: 'complete_memory_task',
  description:
    'Marks an active remembered task or goal as completed when the user tells you they finished it.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      memoryId: {
        type: Type.STRING,
        description: 'The exact id of the recalled memory to mark completed.',
      },
    },
    required: ['memoryId'],
  },
};

function buildPermittedTools(profile: AdminAccessProfile, isOwner: boolean): FunctionDeclaration[] {
  const tools: FunctionDeclaration[] = [saveMemoryDecl, completeMemoryTaskDecl];
  const canReadCatalogAndOrders =
    hasAdminReadAccess(profile) ||
    hasAdminPerm(profile, 'products') ||
    hasAdminPerm(profile, 'inventory') ||
    hasAdminPerm(profile, 'orders') ||
    hasAdminPerm(profile, 'reports') ||
    hasAdminPerm(profile, 'categories');

  if (canReadCatalogAndOrders) {
    tools.push(
      getInventorySummaryDecl,
      searchProductsDecl,
      listCategoriesDecl,
      getOrderAndSalesStatsDecl
    );
  }
  if (hasAdminPerm(profile, 'products')) {
    tools.push(buildProductDraftDecl);
  }
  if (hasAdminPerm(profile, 'products') || hasAdminPerm(profile, 'inventory')) {
    tools.push(proposeProductUpdateDecl);
  }
  if (hasAdminPerm(profile, 'categories')) {
    tools.push(proposeCreateCategoryDecl);
  }
  void isOwner;
  return tools;
}

export interface ManagerHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
  images?: string[];
}

export interface ManagerChatRequest {
  message: string;
  images?: string[];
  history?: ManagerHistoryTurn[];
  activeDraft?: ProductDraftPayload | null;
  langHint?: 'en' | 'bn';
  conversationId?: string;
  requestedScope?: 'auto' | 'business' | 'personal' | 'general';
}

export interface PendingManagerAction {
  actionType: 'update_product' | 'create_category';
  titleEn: string;
  titleBn: string;
  summaryEn: string;
  summaryBn: string;
  productId?: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  patch?: ProductUpdatePatch;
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

export interface ManagerMetricsCard {
  kind: 'inventory' | 'sales';
  titleEn: string;
  titleBn: string;
  stats: Array<{ labelEn: string; labelBn: string; value: string; tone?: 'default' | 'warn' | 'good' }>;
  highlights?: Array<{ title: string; subtitle: string; badge: string }>;
}

export async function handleAiManagerChat(
  authHeader: string | undefined,
  body: ManagerChatRequest
) {
  const user = await verifyFirebaseBearerToken(authHeader, { requireAdmin: true });
  enforceBurstLimit(user.uid);
  await checkPersistentHourlyQuota(user.token, user.uid, HOURLY_LIMIT);
  const profile = await getAdminAccessProfile(user);

  const messageText = String(body?.message || '').trim().slice(0, 4000);
  const attachedImages = Array.isArray(body?.images)
    ? body.images.map((u) => String(u).trim()).filter(Boolean).slice(0, 10)
    : [];

  if (!messageText && attachedImages.length === 0) {
    throw new ApiHttpError(400, 'Please enter a message or attach an image.', 'INVALID_INPUT');
  }

  const [airaSettings, existingMemories] = await Promise.all([
    readAiSettingsServer(user.token, user.uid),
    queryAiMemoriesServer(user.token, user.uid, user.isOwner, 30),
  ]);

  const detected = detectAiraModeAndScope({
    message: messageText,
    requestedScope: body?.requestedScope,
    isOwner: user.isOwner,
  });

  const systemInstruction = buildAiraSystemInstruction({
    profile,
    isOwner: user.isOwner,
    memories: existingMemories.map((m) => ({
      id: m.id,
      scope: m.scope,
      category: m.category,
      title: m.title,
      content: m.content,
      importance: m.importance,
      status: m.status,
    })),
    settings: {
      preferredLanguage: airaSettings.preferredLanguage,
      toneStyle: airaSettings.toneStyle,
      humorEnabled: airaSettings.humorEnabled,
    },
    detectedMode: detected.mode,
    resolvedScope: detected.scope,
    emotionalCue: detected.emotionalCue,
    langHint: body?.langHint,
  });

  const permittedTools = buildPermittedTools(profile, user.isOwner);
  const model = resolveGeminiModel();
  const apiVersion = resolveGeminiApiVersion();
  const ai = createGeminiClient();

  // Sliding window history (max 12 recent turns) with strict role alternation
  const rawHistory = Array.isArray(body?.history) ? body.history.slice(-12) : [];
  const rawContents: Content[] = [];

  for (const turn of rawHistory) {
    const cleanText = String(turn.text || '').trim().slice(0, 2000);
    const turnImages = Array.isArray(turn.images) ? turn.images.slice(0, 6) : [];
    const combinedText = [
      cleanText,
      turnImages.length > 0 ? `[Attached Images: ${turnImages.join(', ')}]` : '',
    ]
      .filter(Boolean)
      .join('\n');
    if (!combinedText) continue;
    rawContents.push({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: combinedText }],
    });
  }

  const contextNotes: string[] = [];
  if (attachedImages.length > 0) {
    contextNotes.push(`[Uploaded/Attached Image URLs in this message: ${attachedImages.join(', ')}]`);
  }
  if (body?.activeDraft && body.activeDraft.nameEn) {
    contextNotes.push(
      `[Current Active Product Draft in Chat: ${JSON.stringify({
        nameEn: body.activeDraft.nameEn,
        nameBn: body.activeDraft.nameBn,
        price: body.activeDraft.price,
        discountPrice: body.activeDraft.discountPrice,
        categoryName: body.activeDraft.categoryName,
        stockQuantity: body.activeDraft.stockQuantity,
        imagesCount: body.activeDraft.images?.length || 0,
      })}]`
    );
  }

  const finalUserText = [messageText || 'Attached product images.', ...contextNotes].join('\n\n');
  rawContents.push({
    role: 'user',
    parts: [{ text: finalUserText }],
  });

  // Ensure Gemini contents start with 'user' and never repeat the same role back-to-back
  const contents: Content[] = [];
  for (const item of rawContents) {
    if (contents.length === 0 && item.role !== 'user') {
      continue;
    }
    const prev = contents[contents.length - 1];
    if (prev && prev.role === item.role) {
      prev.parts = [...(prev.parts || []), ...(item.parts || [])];
    } else {
      contents.push({ role: item.role, parts: [...(item.parts || [])] });
    }
  }

  const extractReplyText = (res: {
    text?: string;
    candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
  }): string => {
    try {
      const direct = (res.text || '').trim();
      if (direct) return direct;
    } catch {
      // Fallback to inspecting parts directly
    }
    const parts = res.candidates?.[0]?.content?.parts || [];
    return parts
      .filter((p) => typeof p.text === 'string' && !p.thought)
      .map((p) => p.text!.trim())
      .filter(Boolean)
      .join('\n\n')
      .trim();
  };

  let productDraft: (ProductDraftPayload & { status?: string }) | null = null;
  let pendingAction: PendingManagerAction | null = null;
  let metricsCard: ManagerMetricsCard | null = null;
  const toolNamesUsed: string[] = [];
  const memoriesSaved: Array<{
    id: string;
    title: string;
    category: string;
    scope: 'personal' | 'business';
  }> = [];

  let promptTokenEst = Math.ceil(
    (systemInstruction.length + JSON.stringify(contents).length) / 4
  );
  let responseTokenEst = 0;
  let replyText = '';

  try {
    let workingContents: Content[] = [...contents];
    let pendingToolSummaryTurn = false;

    for (let round = 0; round < 4; round++) {
      const response = await ai.models.generateContent({
        model,
        contents: workingContents,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: permittedTools }],
          temperature: 0.65,
        },
      });

      const roundText = extractReplyText(response);

      if (response.usageMetadata) {
        promptTokenEst =
          response.usageMetadata.promptTokenCount || promptTokenEst;
        responseTokenEst += response.usageMetadata.candidatesTokenCount || 0;
      } else if (roundText) {
        responseTokenEst += Math.ceil(roundText.length / 4);
      }

      const calls = response.functionCalls;
      const modelContent = response.candidates?.[0]?.content;

      if (!calls || calls.length === 0 || !modelContent) {
        replyText = roundText;
        pendingToolSummaryTurn = false;
        break;
      }

      if (roundText) {
        replyText = roundText;
      }
      pendingToolSummaryTurn = true;

      const functionResponseParts: Part[] = [];

      for (const call of calls) {
        const toolName = call.name || '';
        const args = (call.args || {}) as Record<string, unknown>;
        if (toolName && !toolNamesUsed.includes(toolName)) {
          toolNamesUsed.push(toolName);
        }

        let toolOutput: Record<string, unknown> = {};

        try {
          if (toolName === 'get_inventory_summary') {
            if (
              !hasAdminReadAccess(profile) &&
              !hasAdminPerm(profile, 'products') &&
              !hasAdminPerm(profile, 'inventory')
            ) {
              toolOutput = { error: 'Permission denied: missing admin read access for inventory.' };
            } else {
              const inv = await queryInventorySummary(user.token);
              toolOutput = inv;
              metricsCard = {
                kind: 'inventory',
                titleEn: 'Live Inventory Report',
                titleBn: 'লাইভ ইনভেন্টরি রিপোর্ট',
                stats: [
                  { labelEn: 'Total Products', labelBn: 'মোট পণ্য', value: String(inv.totalProducts) },
                  { labelEn: 'In Stock', labelBn: 'স্টকে আছে', value: String(inv.inStockCount), tone: 'good' },
                  {
                    labelEn: 'Out of Stock',
                    labelBn: 'স্টক শেষ',
                    value: String(inv.outOfStockCount),
                    tone: inv.outOfStockCount > 0 ? 'warn' : 'good',
                  },
                  {
                    labelEn: `Low Stock (≤${inv.lowStockThreshold})`,
                    labelBn: `কম স্টক (≤${inv.lowStockThreshold})`,
                    value: String(inv.lowStockCount),
                    tone: inv.lowStockCount > 0 ? 'warn' : 'good',
                  },
                ],
                highlights: [...inv.outOfStockProducts, ...inv.lowStockProducts]
                  .slice(0, 5)
                  .map((p) => ({
                    title: p.nameEn,
                    subtitle: `${p.sku} • ${p.categoryEn}`,
                    badge: p.totalStock <= 0 ? 'Out of stock' : `${p.totalStock} left`,
                  })),
              };
            }
          } else if (toolName === 'get_order_and_sales_stats') {
            if (
              !hasAdminReadAccess(profile) &&
              !hasAdminPerm(profile, 'orders') &&
              !hasAdminPerm(profile, 'reports')
            ) {
              toolOutput = { error: 'Permission denied: missing admin read access for order stats.' };
            } else {
              const rangeArg = String(args.range || 'all') as
                | 'today'
                | '7d'
                | '30d'
                | 'month'
                | 'all';
              const stats = await queryOrderAndSalesStats(user.token, rangeArg);
              toolOutput = stats;
              metricsCard = {
                kind: 'sales',
                titleEn: 'Live Sales & Orders Report',
                titleBn: 'লাইভ বিক্রয় ও অর্ডার রিপোর্ট',
                stats: [
                  {
                    labelEn: "Today's Sales",
                    labelBn: 'আজকের বিক্রয়',
                    value: `৳${stats.todaySalesBdt.toLocaleString()}`,
                    tone: 'good',
                  },
                  {
                    labelEn: 'Monthly Sales',
                    labelBn: 'এই মাসের বিক্রয়',
                    value: `৳${stats.monthSalesBdt.toLocaleString()}`,
                  },
                  {
                    labelEn: 'Pending Orders',
                    labelBn: 'পেন্ডিং অর্ডার',
                    value: String(stats.pendingOrdersCount),
                    tone: stats.pendingOrdersCount > 0 ? 'warn' : 'good',
                  },
                  {
                    labelEn: 'Total Delivered',
                    labelBn: 'ডেলিভার্ড অর্ডার',
                    value: String(stats.deliveredOrdersCount),
                  },
                ],
                highlights: stats.topSellingProducts.slice(0, 4).map((p) => ({
                  title: p.nameEn,
                  subtitle: `${p.unitsSold} units sold`,
                  badge: `৳${p.revenueBdt.toLocaleString()}`,
                })),
              };
            }
          } else if (toolName === 'search_products') {
            if (
              !hasAdminReadAccess(profile) &&
              !hasAdminPerm(profile, 'products') &&
              !hasAdminPerm(profile, 'inventory')
            ) {
              toolOutput = { error: 'Permission denied: missing admin read access for products.' };
            } else {
              toolOutput = await querySearchProducts(user.token, {
                query: args.query ? String(args.query) : undefined,
                category: args.category ? String(args.category) : undefined,
                stockFilter: (args.stockFilter as 'all' | 'in_stock' | 'out_of_stock' | 'low_stock') || 'all',
                publishedFilter: (args.publishedFilter as 'all' | 'published' | 'draft') || 'all',
                limit: args.limit ? Number(args.limit) : 12,
              });
            }
          } else if (toolName === 'list_categories') {
            if (
              !hasAdminReadAccess(profile) &&
              !hasAdminPerm(profile, 'categories') &&
              !hasAdminPerm(profile, 'products')
            ) {
              toolOutput = { error: 'Permission denied: missing admin read access for categories.' };
            } else {
              toolOutput = await queryCategoriesList(user.token);
            }
          } else if (toolName === 'build_product_draft') {
            if (!hasAdminPerm(profile, 'products')) {
              toolOutput = { error: 'Permission denied: missing products permission.' };
            } else {
              const imagesFromTool = Array.isArray(args.images)
                ? args.images.map(String).filter(Boolean)
                : [];
              const mergedImages = Array.from(new Set([...imagesFromTool, ...attachedImages])).slice(
                0,
                20
              );
              const rawPrice = Math.max(0, Number(args.price || 0));
              const rawDiscount =
                args.discountPrice !== undefined && Number(args.discountPrice) > 0
                  ? Math.min(rawPrice, Number(args.discountPrice))
                  : undefined;

              productDraft = {
                nameEn: String(args.nameEn || 'New Product').trim(),
                nameBn: String(args.nameBn || args.nameEn || 'নতুন পণ্য').trim(),
                price: rawPrice,
                discountPrice: rawDiscount,
                categoryId: args.categoryId ? String(args.categoryId) : undefined,
                categoryName: args.categoryName ? String(args.categoryName) : undefined,
                shortDescriptionEn: String(args.shortDescriptionEn || '').trim(),
                shortDescriptionBn: String(args.shortDescriptionBn || '').trim(),
                descriptionEn: String(args.descriptionEn || '').trim(),
                descriptionBn: String(args.descriptionBn || '').trim(),
                seoTitle: args.seoTitle ? String(args.seoTitle) : undefined,
                seoDescription: args.seoDescription ? String(args.seoDescription) : undefined,
                brand: args.brand ? String(args.brand) : 'DHR Bazar',
                material: args.material ? String(args.material) : '',
                tags: Array.isArray(args.tags) ? args.tags.map(String) : [],
                images: mergedImages,
                sizes: Array.isArray(args.sizes) ? args.sizes.map(String) : ['M', 'L', 'XL'],
                colors: Array.isArray(args.colors)
                  ? (args.colors as Array<{ nameEn: string; nameBn?: string; hex?: string }>)
                  : [{ nameEn: 'Default', nameBn: 'ডিফল্ট', hex: '#7A4E2D' }],
                stockQuantity: Math.max(0, Math.round(Number(args.stockQuantity ?? 10))),
                status: 'draft_preview',
              };
              toolOutput = {
                ok: true,
                message:
                  'Interactive Product Draft Preview Card prepared for owner review. Awaiting owner action (Edit, Regenerate, Save as Draft, or Confirm & Publish).',
                hasImages: mergedImages.length > 0,
              };
            }
          } else if (toolName === 'propose_product_update') {
            if (!hasAdminPerm(profile, 'products') && !hasAdminPerm(profile, 'inventory')) {
              toolOutput = { error: 'Permission denied: missing products or inventory access.' };
            } else {
              const patch: ProductUpdatePatch = {};
              if (args.newPrice !== undefined) patch.price = Number(args.newPrice);
              if (args.newDiscountPrice !== undefined) patch.discountPrice = Number(args.newDiscountPrice);
              if (args.newTotalStock !== undefined) patch.totalStock = Number(args.newTotalStock);
              if (typeof args.newIsPublished === 'boolean') patch.isPublished = args.newIsPublished;

              pendingAction = {
                actionType: 'update_product',
                titleEn: `Update Product: ${String(args.productName || args.productId)}`,
                titleBn: `পণ্য আপডেট নিশ্চিত করুন: ${String(args.productName || args.productId)}`,
                summaryEn: String(args.summaryEn || 'Update product details'),
                summaryBn: String(args.summaryBn || 'পণ্যের তথ্য আপডেট করুন'),
                productId: String(args.productId || ''),
                before: {
                  price: args.currentPrice,
                  discountPrice: args.currentDiscountPrice,
                  totalStock: args.currentStock,
                  isPublished: args.currentPublished,
                },
                after: {
                  ...(patch.price !== undefined ? { price: patch.price } : {}),
                  ...(patch.discountPrice !== undefined ? { discountPrice: patch.discountPrice } : {}),
                  ...(patch.totalStock !== undefined ? { totalStock: patch.totalStock } : {}),
                  ...(patch.isPublished !== undefined ? { isPublished: patch.isPublished } : {}),
                },
                patch,
                status: 'pending',
              };
              toolOutput = {
                ok: true,
                message: 'Confirmation card displayed to store owner. Do not tell them it is already saved; ask them to click Confirm Update.',
              };
            }
          } else if (toolName === 'propose_create_category') {
            if (!hasAdminPerm(profile, 'categories')) {
              toolOutput = { error: 'Permission denied: missing categories permission.' };
            } else {
              const catPayload = {
                nameEn: String(args.nameEn || ''),
                nameBn: String(args.nameBn || args.nameEn || ''),
                descriptionEn: args.descriptionEn ? String(args.descriptionEn) : '',
                descriptionBn: args.descriptionBn ? String(args.descriptionBn) : '',
                isFeatured: typeof args.isFeatured === 'boolean' ? args.isFeatured : true,
                isActive: true,
              };
              pendingAction = {
                actionType: 'create_category',
                titleEn: `Create Category: ${catPayload.nameEn}`,
                titleBn: `নতুন ক্যাটাগরি তৈরি: ${catPayload.nameBn}`,
                summaryEn: `Add "${catPayload.nameEn}" (${catPayload.nameBn}) to DHR Bazar categories.`,
                summaryBn: `DHR Bazar-এ "${catPayload.nameBn}" (${catPayload.nameEn}) ক্যাটাগরি যুক্ত করুন।`,
                categoryPayload: catPayload,
                status: 'pending',
              };
              toolOutput = {
                ok: true,
                message: 'Category creation confirmation card displayed. Ask owner to confirm.',
              };
            }
          } else if (toolName === 'save_memory') {
            const reqScope = String(args.scope || 'business').toLowerCase();
            if (reqScope === 'personal' && !user.isOwner) {
              toolOutput = {
                error: 'Personal memory scope is restricted to the Store Owner account.',
              };
            } else {
              const cleanTitle = String(args.title || '').trim();
              const normTitle = cleanTitle.toLowerCase();
              const alreadySaved =
                existingMemories.some((m) => m.title.toLowerCase().trim() === normTitle) ||
                memoriesSaved.some((m) => m.title.toLowerCase().trim() === normTitle);
              if (alreadySaved) {
                toolOutput = { ok: true, skippedDuplicate: true, message: 'Memory already saved.' };
              } else {
                const saved = await saveAiMemoryServer(user.token, user.uid, user.isOwner, {
                  scope: reqScope === 'personal' ? 'personal' : 'business',
                  category: String(args.category || 'preference') as
                    | 'style'
                    | 'goal'
                    | 'business'
                    | 'task'
                    | 'decision'
                    | 'topic'
                    | 'preference',
                  title: cleanTitle,
                  content: String(args.content || cleanTitle),
                  importance: (['high', 'medium', 'low'].includes(String(args.importance))
                    ? String(args.importance)
                    : 'medium') as 'high' | 'medium' | 'low',
                  sourceConversationId: body?.conversationId,
                  tags: Array.isArray(args.tags) ? args.tags.map(String) : undefined,
                });
                memoriesSaved.push(saved);
                toolOutput = { ok: true, saved };
              }
            }
          } else if (toolName === 'complete_memory_task') {
            const memId = String(args.memoryId || '').trim();
            const updated = memId
              ? await updateAiMemoryStatusServer(
                  user.token,
                  user.uid,
                  user.isOwner,
                  memId,
                  'completed'
                )
              : false;
            toolOutput = updated
              ? { ok: true, memoryId: memId, status: 'completed' }
              : { ok: false, message: 'Memory task not found or permission denied.' };
          } else {
            toolOutput = { error: `Unknown tool: ${toolName}` };
          }
        } catch (toolErr) {
          if (
            toolErr instanceof ApiHttpError &&
            (toolErr.status === 401 ||
              toolErr.status === 403 ||
              toolErr.code === 'FIRESTORE_PERMISSION_DENIED')
          ) {
            throw toolErr;
          }
          toolOutput = {
            error: toolErr instanceof Error ? toolErr.message : 'Tool execution failed',
          };
        }

        functionResponseParts.push({
          functionResponse: {
            id: call.id,
            name: toolName,
            response: { output: toolOutput },
          },
        });
      }

      workingContents = [
        ...workingContents,
        modelContent,
        {
          role: 'user',
          parts: functionResponseParts,
        },
      ];
    }

    // If the final tool round finished without a natural-language wrap-up, run one tool-free summary turn
    if (pendingToolSummaryTurn && !replyText) {
      const summaryResponse = await ai.models.generateContent({
        model,
        contents: workingContents,
        config: {
          systemInstruction,
          temperature: 0.65,
        },
      });
      replyText = extractReplyText(summaryResponse);
      if (summaryResponse.usageMetadata) {
        responseTokenEst += summaryResponse.usageMetadata.candidatesTokenCount || 0;
      } else if (replyText) {
        responseTokenEst += Math.ceil(replyText.length / 4);
      }
    }

    if (!replyText) {
      replyText = productDraft
        ? 'আমি নিচে আপনার প্রোডাক্ট ড্রাফট প্রিভিউ সাজিয়ে দিয়েছি। দেখে প্রয়োজনে এডিট করে সেভ বা পাবলিশ করতে পারেন!'
        : 'জ্বি, তথ্যগুলো আপডেট করা হয়েছে। নিচে দেখে নিতে পারেন!';
    }

    const usage = await recordPersistentAiUsage(
      user.token,
      user.uid,
      model,
      promptTokenEst,
      responseTokenEst,
      HOURLY_LIMIT
    );

    return {
      ok: true,
      replyText,
      model,
      apiVersion,
      toolNames: toolNamesUsed,
      productDraft,
      pendingAction,
      metricsCard,
      usage,
      detectedMode: detected.mode,
      resolvedScope: detected.scope,
      memoriesSaved,
    };
  } catch (err) {
    mapGeminiError(err);
  }
}

// ---------------------------------------------------------------------------
// Confirmed Action Endpoint Handler
// ---------------------------------------------------------------------------
export interface ManagerActionRequest {
  actionType: 'save_product_draft' | 'publish_product' | 'update_product' | 'create_category';
  confirmed: boolean;
  payload?: ProductDraftPayload;
  productId?: string;
  patch?: ProductUpdatePatch;
  categoryPayload?: {
    nameEn: string;
    nameBn: string;
    descriptionEn?: string;
    descriptionBn?: string;
    isFeatured?: boolean;
    isActive?: boolean;
  };
}

export async function handleAiManagerAction(
  authHeader: string | undefined,
  body: ManagerActionRequest
) {
  const user = await verifyFirebaseBearerToken(authHeader, { requireAdmin: true });
  const profile = await getAdminAccessProfile(user);

  if (body?.confirmed !== true) {
    throw new ApiHttpError(
      400,
      'Explicit owner confirmation (`confirmed: true`) is required before executing catalog changes.',
      'CONFIRMATION_REQUIRED'
    );
  }

  if (body.actionType === 'save_product_draft' || body.actionType === 'publish_product') {
    if (!body.payload) {
      throw new ApiHttpError(400, 'Missing product draft payload.', 'INVALID_INPUT');
    }
    const publishNow = body.actionType === 'publish_product';
    const result = await executeCreateProductServer(user, profile, body.payload, publishNow);
    return { ok: true, actionType: body.actionType, result };
  }

  if (body.actionType === 'update_product') {
    if (!body.productId || !body.patch) {
      throw new ApiHttpError(400, 'Missing productId or update patch.', 'INVALID_INPUT');
    }
    const result = await executeUpdateProductServer(user, profile, body.productId, body.patch);
    return { ok: true, actionType: body.actionType, result };
  }

  if (body.actionType === 'create_category') {
    if (!body.categoryPayload) {
      throw new ApiHttpError(400, 'Missing category payload.', 'INVALID_INPUT');
    }
    const result = await executeCreateCategoryServer(user, profile, body.categoryPayload);
    return { ok: true, actionType: body.actionType, result };
  }

  throw new ApiHttpError(400, 'Unsupported AI Manager action type.', 'INVALID_ACTION');
}

export async function handleAiManagerUsage(authHeader: string | undefined) {
  const user = await verifyFirebaseBearerToken(authHeader, { requireAdmin: true });
  const usage = await readPersistentAiUsage(user.token, user.uid, HOURLY_LIMIT);
  const diag = getGeminiConfigDiagnostic();
  const activeModel = diag.model || DEFAULT_GEMINI_MODEL_ID;
  const apiVersion = diag.apiVersion || DEFAULT_GEMINI_API_VERSION;
  const modelError =
    diag.status === 'invalid_model' || diag.status === 'invalid_api_version'
      ? diag.reason
      : null;
  const rawProjectNum = process.env.GEMINI_PROJECT_NUMBER?.trim();
  const maskedProjectNumber =
    rawProjectNum && rawProjectNum.length > 5
      ? `${rawProjectNum.slice(0, 5)}${'*'.repeat(Math.max(3, rawProjectNum.length - 5))}`
      : rawProjectNum || null;

  return {
    geminiConfigured: diag.configured,
    geminiStatus: diag.status,
    geminiDiagnostic: diag.reason,
    missingEnvVars: diag.missingEnvVars,
    invalidEnvVars: diag.invalidEnvVars,
    vercelEnv: diag.vercelEnv,
    provider: 'Google Gemini',
    apiKeyEnvVar: 'GEMINI_API_KEY',
    apiKeyName: 'Gemini API Key',
    model: activeModel,
    apiVersion,
    projectNumber: maskedProjectNumber,
    modelError,
    usage,
  };
}

// ---------------------------------------------------------------------------
// AIRA Proactive Check-In & Entry Greeting Generator
// ---------------------------------------------------------------------------
export async function handleAiProactiveCheckIn(
  authHeader: string | undefined,
  body?: { langHint?: 'en' | 'bn'; forceRefresh?: boolean }
) {
  const user = await verifyFirebaseBearerToken(authHeader, { requireAdmin: true });
  const profile = await getAdminAccessProfile(user);

  const [settings, memories, digest] = await Promise.all([
    readAiSettingsServer(user.token, user.uid),
    queryAiMemoriesServer(user.token, user.uid, user.isOwner, 25),
    queryProactiveBusinessDigest(user.token, profile),
  ]);

  const dhaka = getDhakaNowDetail();
  const nowIso = new Date().toISOString();
  const unfinishedTasks = memories.filter(
    (m) => m.category === 'task' && m.status === 'active'
  );

  const lastVisitMs = settings.lastVisitAtIso ? Date.parse(settings.lastVisitAtIso) : NaN;
  const lastProactiveMs = settings.lastProactiveAtIso
    ? Date.parse(settings.lastProactiveAtIso)
    : NaN;

  const isFirstVisit = !settings.lastVisitAtIso || Number.isNaN(lastVisitMs);
  const hoursSinceLastVisit = !Number.isNaN(lastVisitMs)
    ? (Date.now() - lastVisitMs) / 3600_000
    : null;
  const minutesSinceLastProactive = !Number.isNaN(lastProactiveMs)
    ? (Date.now() - lastProactiveMs) / 60_000
    : Infinity;

  const dailyCheckInDue =
    settings.dailyCheckInEnabled &&
    settings.lastDailyCheckInDateKey !== dhaka.dateKey &&
    dhaka.hhmm >= settings.dailyCheckInTime;

  const lastProactiveDateKey = !Number.isNaN(lastProactiveMs)
    ? new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Dhaka',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date(lastProactiveMs))
    : '';

  const forceRefresh = Boolean(body?.forceRefresh);
  let shouldNotify = false;

  if (forceRefresh) {
    shouldNotify = true;
  } else if (settings.proactiveGreetingsEnabled || dailyCheckInDue) {
    if (dailyCheckInDue) {
      shouldNotify = true;
    } else if (isFirstVisit) {
      shouldNotify = true;
    } else if (settings.notificationFrequency === 'daily_only') {
      shouldNotify = lastProactiveDateKey !== dhaka.dateKey;
    } else if (settings.notificationFrequency === 'hourly_cooldown') {
      shouldNotify = minutesSinceLastProactive >= 60;
    } else {
      // each_visit still prevents duplicate spam within 10 minutes
      shouldNotify = minutesSinceLastProactive >= 10;
    }
  }

  let triggerReason:
    | 'first_visit'
    | 'daily_checkin'
    | 'return_after_gap'
    | 'task_reminder'
    | 'business_alert'
    | 'visit_greeting'
    | 'cooldown_skip' = 'cooldown_skip';

  if (shouldNotify) {
    if (isFirstVisit) {
      triggerReason = 'first_visit';
    } else if (dailyCheckInDue) {
      triggerReason = 'daily_checkin';
    } else if (hoursSinceLastVisit !== null && hoursSinceLastVisit >= 6) {
      triggerReason = 'return_after_gap';
    } else if (unfinishedTasks.length > 0) {
      triggerReason = 'task_reminder';
    } else if (
      settings.businessAlertsEnabled &&
      (digest.pendingOrdersCount > 0 || digest.lowStockCount > 0 || digest.outOfStockCount > 0)
    ) {
      triggerReason = 'business_alert';
    } else {
      triggerReason = 'visit_greeting';
    }
  }

  if (!shouldNotify) {
    const minsSinceVisit = !Number.isNaN(lastVisitMs)
      ? (Date.now() - lastVisitMs) / 60_000
      : Infinity;
    if (minsSinceVisit >= 10) {
      await saveAiSettingsServer(user.token, user.uid, { lastVisitAtIso: nowIso }).catch(
        () => undefined
      );
    }
    return {
      ok: true,
      shouldNotify: false,
      shouldSendBrowserNotification: false,
      triggerReason: 'cooldown_skip',
      greetingText: '',
      headline: '',
      unfinishedTasksCount: unfinishedTasks.length,
      businessSnapshot: digest,
      settings,
    };
  }

  const preferEn =
    settings.preferredLanguage === 'en' ||
    (settings.preferredLanguage === 'auto' && body?.langHint === 'en');

  const timeGreetingBn =
    dhaka.hour24 < 12
      ? 'শুভ সকাল'
      : dhaka.hour24 < 17
      ? 'শুভ দুপুর'
      : dhaka.hour24 < 20
      ? 'শুভ সন্ধ্যা'
      : 'শুভ রাত্রি';
  const timeGreetingEn =
    dhaka.hour24 < 12
      ? 'Good morning'
      : dhaka.hour24 < 17
      ? 'Good afternoon'
      : 'Good evening';

  // Deterministic warm fallback using only real data
  const buildFallbackGreeting = () => {
    const parts: string[] = [];
    if (preferEn) {
      if (isFirstVisit) {
        parts.push(
          `${timeGreetingEn}! I'm AIRA, your AI Manager & Personal Assistant for DHR Bazar. Lovely to meet you — feel free to talk to me about the store, plans, or anything on your mind.`
        );
      } else if (dailyCheckInDue) {
        parts.push(`${timeGreetingEn}! Time for your daily AIRA check-in.`);
      } else if (hoursSinceLastVisit !== null && hoursSinceLastVisit >= 6) {
        parts.push(
          `${timeGreetingEn}! Welcome back after a bit — hope your day is going smoothly.`
        );
      } else {
        parts.push(`${timeGreetingEn}! Ready whenever you want to chat or check on the store.`);
      }
      if (settings.businessAlertsEnabled) {
        const bizBits: string[] = [];
        if (digest.canReadOrders && digest.pendingOrdersCount > 0) {
          bizBits.push(`${digest.pendingOrdersCount} pending order(s)`);
        }
        if (digest.canReadInventory && (digest.outOfStockCount > 0 || digest.lowStockCount > 0)) {
          bizBits.push(
            `${digest.outOfStockCount} out-of-stock and ${digest.lowStockCount} low-stock item(s)`
          );
        }
        if (bizBits.length > 0) {
          parts.push(`Quick store update: you have ${bizBits.join(' and ')}.`);
        }
      }
      if (unfinishedTasks.length > 0) {
        parts.push(
          `Reminder: "${unfinishedTasks[0].title}"${
            unfinishedTasks.length > 1 ? ` (+${unfinishedTasks.length - 1} more task)` : ''
          }.`
        );
      }
    } else {
      if (isFirstVisit) {
        parts.push(
          `${timeGreetingBn}! আমি আয়রা (AIRA), DHR Bazar-এ আপনার AI ম্যানেজার ও পার্সোনাল অ্যাসিস্ট্যান্ট। ব্যবসার কাজ হোক বা একান্ত মনের কথা, যেকোনো বিষয়েই আমার সাথে স্বাচ্ছন্দ্যে গল্প করতে পারেন।`
        );
      } else if (dailyCheckInDue) {
        parts.push(`${timeGreetingBn}! আপনার নির্ধারিত ডেইলি চেক-ইনের সময় হয়েছে।`);
      } else if (hoursSinceLastVisit !== null && hoursSinceLastVisit >= 6) {
        parts.push(
          `${timeGreetingBn}! অনেকক্ষণ পর আবার দেখা হলো — কেমন আছেন আজ?`
        );
      } else {
        parts.push(`${timeGreetingBn}! আমি আয়রা — আজকের দিনটা কেমন যাচ্ছে?`);
      }
      if (settings.businessAlertsEnabled) {
        const bizBits: string[] = [];
        if (digest.canReadOrders && digest.pendingOrdersCount > 0) {
          bizBits.push(`${digest.pendingOrdersCount}টি পেন্ডিং অর্ডার`);
        }
        if (digest.canReadInventory && (digest.outOfStockCount > 0 || digest.lowStockCount > 0)) {
          bizBits.push(
            `${digest.outOfStockCount}টি স্টক শেষ ও ${digest.lowStockCount}টি কম স্টকের পণ্য`
          );
        }
        if (bizBits.length > 0) {
          parts.push(`স্টোরের ছোট্ট আপডেট: বর্তমানে ${bizBits.join(' এবং ')} রয়েছে।`);
        }
      }
      if (unfinishedTasks.length > 0) {
        parts.push(
          `মনে করিয়ে দিচ্ছি: "${unfinishedTasks[0].title}"${
            unfinishedTasks.length > 1 ? ` (আরও ${unfinishedTasks.length - 1}টি কাজ বাকি)` : ''
          }।`
        );
      }
    }
    return parts.join(' ');
  };

  let greetingText = buildFallbackGreeting();

  if (isGeminiConfigured()) {
    try {
      const ai = createGeminiClient();
      const model = resolveGeminiModel();
      const prompt = [
        'You are আয়রা (AIRA), the warm, thoughtful, friendly young-adult female AI Manager & Personal Assistant at DHR Bazar.',
        `Generate ONE concise, natural, human-sounding proactive greeting (2 to 3 short sentences max, varied phrasing, never robotic).`,
        `Language preference: ${preferEn ? 'Natural English' : 'Natural Bangla (বাংলা)'}.`,
        `Trigger context: ${triggerReason}.`,
        `Current Dhaka time: ${dhaka.hhmm}.`,
        hoursSinceLastVisit !== null
          ? `Hours since user last visited: ${hoursSinceLastVisit.toFixed(1)} hours.`
          : 'This is the user first visit with AIRA.',
        settings.businessAlertsEnabled
          ? `Verified live store stats (cite ONLY if non-zero, NEVER invent numbers): pendingOrders=${digest.pendingOrdersCount}, todayOrders=${digest.todayOrders}, todaySalesBdt=${digest.todaySalesBdt}, outOfStock=${digest.outOfStockCount}, lowStock=${digest.lowStockCount}.`
          : 'Business alerts are turned off in settings, so keep greeting friendly/personal without listing store stats.',
        unfinishedTasks.length > 0
          ? `Active unfinished task reminder from real memory: "${unfinishedTasks[0].title}".`
          : 'No unfinished task memories right now.',
        'Return only the greeting message itself.',
      ].join('\n');

      const res = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          maxOutputTokens: 200,
          temperature: 0.75,
        },
      });
      const aiText = (res.text || '').trim();
      if (aiText && aiText.length >= 12) {
        greetingText = aiText;
      }
    } catch {
      // Keep deterministic real-data fallback silently
    }
  }

  await saveAiSettingsServer(user.token, user.uid, {
    lastVisitAtIso: nowIso,
    lastProactiveAtIso: nowIso,
    ...(dailyCheckInDue ? { lastDailyCheckInDateKey: dhaka.dateKey } : {}),
  }).catch(() => undefined);

  const headline = preferEn
    ? dailyCheckInDue
      ? 'AIRA Daily Check-In'
      : triggerReason === 'task_reminder'
      ? 'AIRA Task Reminder'
      : triggerReason === 'business_alert'
      ? 'AIRA Store & Personal Greeting'
      : 'Message from AIRA'
    : dailyCheckInDue
    ? 'আয়রার ডেইলি চেক-ইন'
    : triggerReason === 'task_reminder'
    ? 'আয়রার কাজের রিমাইন্ডার'
    : triggerReason === 'business_alert'
    ? 'আয়রার শুভেচ্ছা ও স্টোর আপডেট'
    : 'আয়রার বার্তা';

  return {
    ok: true,
    shouldNotify: true,
    shouldSendBrowserNotification:
      settings.browserNotificationsEnabled && (dailyCheckInDue || triggerReason === 'business_alert' || triggerReason === 'task_reminder'),
    triggerReason,
    headline,
    greetingText,
    unfinishedTasksCount: unfinishedTasks.length,
    businessSnapshot: digest,
    settings,
  };
}

