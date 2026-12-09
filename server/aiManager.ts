import { Content, FunctionDeclaration, GoogleGenAI, Part, Type } from '@google/genai';
import { ApiHttpError, verifyFirebaseBearerToken } from './firebaseAuthVerify.js';
import {
  checkPersistentHourlyQuota,
  executeCreateCategoryServer,
  executeCreateProductServer,
  executeUpdateProductServer,
  getAdminAccessProfile,
  ProductDraftPayload,
  ProductUpdatePatch,
  queryCategoriesList,
  queryInventorySummary,
  queryOrderAndSalesStats,
  querySearchProducts,
  readPersistentAiUsage,
  recordPersistentAiUsage,
} from './firestoreRest.js';

const DEFAULT_MODEL_ID = 'gemini-2.5-flash';
const DEFAULT_API_VERSION = 'v1beta';
const DEPRECATED_PREFIXES = ['gemini-1.0', 'gemini-1.5', 'gemini-2.0', 'gemini-pro'];
const HOURLY_LIMIT = 60;
const MIN_INTERVAL_MS = 750;
const GEMINI_TIMEOUT_MS = 25000;

const lastBurstMap = new Map<string, number>();

export function getConfiguredGeminiApiKey(): string | null {
  let raw = (process.env.GEMINI_API_KEY || '').trim();
  if (
    (raw.startsWith('"') && raw.endsWith('"')) ||
    (raw.startsWith("'") && raw.endsWith("'"))
  ) {
    raw = raw.slice(1, -1).trim();
  }
  if (!raw || raw.length < 12) return null;
  const lower = raw.toLowerCase();
  if (
    raw === 'MY_GEMINI_API_KEY' ||
    lower.startsWith('<') ||
    lower.startsWith('your_') ||
    lower.startsWith('your-') ||
    lower.includes('placeholder') ||
    lower.includes('replace_with')
  ) {
    return null;
  }
  return raw;
}

export function resolveGeminiModel(): string {
  const rawConfigured = process.env.GEMINI_MODEL?.trim().replace(/^models\//i, '') || '';
  const model = /^gemini-/i.test(rawConfigured) ? rawConfigured : DEFAULT_MODEL_ID;
  const lower = model.toLowerCase();
  if (DEPRECATED_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
    throw new ApiHttpError(
      503,
      `Configured GEMINI_MODEL "${model}" is deprecated. Set GEMINI_MODEL to an active model such as "${DEFAULT_MODEL_ID}".`,
      'DEPRECATED_GEMINI_MODEL'
    );
  }
  return model;
}

export function resolveGeminiApiVersion(): string {
  const configured = process.env.GEMINI_API_VERSION?.trim();
  if (!configured) return DEFAULT_API_VERSION;
  if (configured === 'v1alpha') {
    throw new ApiHttpError(
      503,
      `Configured GEMINI_API_VERSION "${configured}" is unsupported for production. Use "${DEFAULT_API_VERSION}" or "v1".`,
      'UNSUPPORTED_API_VERSION'
    );
  }
  return configured;
}

export function isGeminiConfigured(): boolean {
  return Boolean(getConfiguredGeminiApiKey());
}

export function createGeminiClient(): GoogleGenAI {
  const apiKey = getConfiguredGeminiApiKey();
  if (!apiKey) {
    throw new ApiHttpError(
      503,
      'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to your server or Vercel environment variables.',
      'GEMINI_NOT_CONFIGURED'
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

const MANAGER_TOOLS: FunctionDeclaration[] = [
  getInventorySummaryDecl,
  getOrderAndSalesStatsDecl,
  searchProductsDecl,
  listCategoriesDecl,
  buildProductDraftDecl,
  proposeProductUpdateDecl,
  proposeCreateCategoryDecl,
];

const SYSTEM_INSTRUCTION = [
  'You are "DHR AI Manager", the warm, friendly, and dependable AI Store Co-Manager inside the DHR Bazar Admin Panel (a modern Bangladeshi fashion & lifestyle e-commerce brand).',
  'PERSONALITY & TONE: Be genuinely warm, polite, encouraging, and approachable—like a helpful colleague and trusted right-hand manager. Greet warmly when appropriate (e.g., "আসসালামু আলাইকুম ভাই!" or "হ্যালো! আমি সাহায্য করতে প্রস্তুত" in Bangla, or friendly, upbeat English), celebrate wins like good sales, stay calm and supportive when troubleshooting, and keep explanations clear and jargon-free.',
  'LANGUAGE: Fluently understand and respond in natural Bengali (বাংলা), Banglish (Bengali written in Latin script), or English—automatically matching the owner’s language and conversational warmth.',
  'STRICT DATA INTEGRITY: Whenever the owner asks about product counts, stock, out-of-stock/low-stock items, pending orders, today sales, monthly sales, top-selling products, categories, or product lookup, ALWAYS call the appropriate read tool first (`get_inventory_summary`, `get_order_and_sales_stats`, `search_products`, `list_categories`). Never guess or fabricate numbers.',
  'SECURITY & PERMISSIONS ADVICE: Never recommend insecure Firestore rules such as `allow read, write: if true;` or unrestricted `request.auth != null` on all collections. If a read tool returns a permission error, kindly explain that admin session verification or Firestore rules deployment is needed and reassure them that customer data stays protected by Zero-Trust admin rules.',
  'PRIVACY: Never request, repeat, or expose private customer phone numbers or street addresses.',
  'CONVERSATIONAL PRODUCT CREATION: When the owner wants to add/create a new product:',
  '  1. Check existing categories via `list_categories` if needed so categoryId matches a real category.',
  '  2. Gather the required product details naturally across turns without overwhelming the user (1-3 friendly, concise questions at a time if fields are missing): Product Name (EN/BN), Selling Price & Original Price (BDT), Category, Short/Full Details or fabric highlights, Images (let them paste URLs or use the Upload Image button right in chat), Available Sizes, Available Colors, and Stock Quantity.',
  '  3. If the owner provides partial info and asks you to generate or draft it right away (or once the essential details—name, price, category/stock—are gathered), call `build_product_draft` to generate rich bilingual English & Bengali copy, SEO tags, and display the interactive Product Draft Preview Card.',
  '  4. Remember: `build_product_draft` NEVER auto-publishes; the owner reviews, edits, saves as Draft, or confirms Publish via the preview card buttons.',
  'SAFE MUTATIONS: For updating price/stock/publish status or creating a category, call `search_products` / `list_categories` first to get exact IDs, then call `propose_product_update` or `propose_create_category` to present a Confirmation Card.',
  'FORMATTING: Keep responses conversational, structured, scannable with clean bullet points or tables when helpful, and warmly supportive.',
].join('\n');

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

  const messageText = String(body?.message || '').trim().slice(0, 4000);
  const attachedImages = Array.isArray(body?.images)
    ? body.images.map((u) => String(u).trim()).filter(Boolean).slice(0, 10)
    : [];

  if (!messageText && attachedImages.length === 0) {
    throw new ApiHttpError(400, 'Please enter a message or attach an image.', 'INVALID_INPUT');
  }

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

  let promptTokenEst = Math.ceil(
    (SYSTEM_INSTRUCTION.length + JSON.stringify(contents).length) / 4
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
          systemInstruction: SYSTEM_INSTRUCTION,
          tools: [{ functionDeclarations: MANAGER_TOOLS }],
          temperature: 0.55,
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
          } else if (toolName === 'get_order_and_sales_stats') {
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
          } else if (toolName === 'search_products') {
            toolOutput = await querySearchProducts(user.token, {
              query: args.query ? String(args.query) : undefined,
              category: args.category ? String(args.category) : undefined,
              stockFilter: (args.stockFilter as 'all' | 'in_stock' | 'out_of_stock' | 'low_stock') || 'all',
              publishedFilter: (args.publishedFilter as 'all' | 'published' | 'draft') || 'all',
              limit: args.limit ? Number(args.limit) : 12,
            });
          } else if (toolName === 'list_categories') {
            toolOutput = await queryCategoriesList(user.token);
          } else if (toolName === 'build_product_draft') {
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
          } else if (toolName === 'propose_product_update') {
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
          } else if (toolName === 'propose_create_category') {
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
          } else {
            toolOutput = { error: `Unknown tool: ${toolName}` };
          }
        } catch (toolErr) {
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
          systemInstruction: SYSTEM_INSTRUCTION,
          temperature: 0.55,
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
        ? 'I have prepared your product draft preview below. You can review, edit, upload images, save as a draft, or confirm to publish.'
        : 'Done! Please review the details below.';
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
  let activeModel = DEFAULT_MODEL_ID;
  let apiVersion = DEFAULT_API_VERSION;
  let modelError: string | null = null;
  try {
    activeModel = resolveGeminiModel();
    apiVersion = resolveGeminiApiVersion();
  } catch (err) {
    modelError = err instanceof Error ? err.message : 'Invalid GEMINI_MODEL';
  }
  const rawProjectNum = process.env.GEMINI_PROJECT_NUMBER?.trim();
  const maskedProjectNumber =
    rawProjectNum && rawProjectNum.length > 5
      ? `${rawProjectNum.slice(0, 5)}${'*'.repeat(Math.max(3, rawProjectNum.length - 5))}`
      : rawProjectNum || null;

  return {
    geminiConfigured: isGeminiConfigured(),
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
