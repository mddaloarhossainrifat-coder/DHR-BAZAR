import { GoogleGenAI } from '@google/genai';
import { getConfiguredGeminiApiKey, inspectGeminiKeyEnv, resolveGeminiModel } from './envConfig.js';

interface CatalogSnippet {
  id: string;
  slug?: string;
  nameEn: string;
  nameBn: string;
  categoryEn: string;
  categoryBn: string;
  price: number;
  discountPrice?: number;
  totalStock: number;
  rating: number;
  image?: string;
  sku?: string;
}

interface ShopAssistantRequest {
  message?: string;
  lang?: 'en' | 'bn';
  assistantName?: string;
  tone?: 'friendly' | 'concise' | 'expert';
  customInstructions?: string;
  allowProductSearch?: boolean;
  allowOrderHelp?: boolean;
  deliverySummary?: string;
  products?: CatalogSnippet[];
}

function matchProducts(query: string, products: CatalogSnippet[], maxItems = 4): CatalogSnippet[] {
  const q = query.trim().toLowerCase();
  if (!q || products.length === 0) return [];
  const terms = q.split(/[\s,।?!.]+/).filter((t) => t.length >= 2);

  const scored = products
    .map((p) => {
      const hay = `${p.nameEn} ${p.nameBn} ${p.categoryEn} ${p.categoryBn} ${p.sku || ''}`.toLowerCase();
      let score = 0;
      if (hay.includes(q)) score += 6;
      for (const term of terms) {
        if (hay.includes(term)) score += 2;
      }
      if (/under|below|কম|নিচে|সস্তা|budget|cheap/i.test(q)) {
        const eff = p.discountPrice ?? p.price;
        const m = q.match(/(\d{3,6})/);
        if (m && eff <= Number(m[1])) score += 4;
      }
      if (/offer|discount|sale|অফার|ডিসকাউন্ট|ছাড়/i.test(q) && p.discountPrice && p.discountPrice < p.price) {
        score += 4;
      }
      if (/stock|available|স্টক|আছে/i.test(q) && p.totalStock > 0) score += 2;
      return { product: p, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || (b.product.rating || 0) - (a.product.rating || 0));

  return scored.slice(0, maxItems).map((s) => s.product);
}

function buildCatalogReply(params: {
  message: string;
  lang: 'en' | 'bn';
  assistantName: string;
  deliverySummary: string;
  allowOrderHelp: boolean;
  matched: CatalogSnippet[];
  totalProducts: number;
}): string {
  const { message, lang, assistantName, deliverySummary, allowOrderHelp, matched, totalProducts } = params;
  const q = message.toLowerCase();

  if (allowOrderHelp && /track|order|ট্র্যাক|অর্ডার/i.test(q)) {
    return lang === 'bn'
      ? `আপনার অর্ডারের সর্বশেষ অবস্থা জানতে উপরের "অর্ডার ট্র্যাক" পেজে গিয়ে অর্ডার/ট্র্যাকিং আইডি দিন অথবা আপনার ইউনিক ট্র্যাকিং লিংক ওপেন করুন। ${deliverySummary || ''}`.trim()
      : `To check your order status, open the Track Order page with your Order/Tracking ID or use your unique tracking link. ${deliverySummary || ''}`.trim();
  }

  if (/deliver|shipping|cod|ডেলিভারি|চার্জ|ক্যাশ/i.test(q)) {
    return lang === 'bn'
      ? `ডেলিভারি তথ্য: ${deliverySummary || 'সারা বাংলাদেশে ক্যাশ অন ডেলিভারি সুবিধা রয়েছে।'}`
      : `Delivery info: ${deliverySummary || 'Cash on Delivery is available across Bangladesh.'}`;
  }

  if (matched.length > 0) {
    const lines = matched.map((p) => {
      const price = p.discountPrice ?? p.price;
      const stockText =
        p.totalStock > 0
          ? lang === 'bn'
            ? `স্টকে ${p.totalStock}টি`
            : `${p.totalStock} in stock`
          : lang === 'bn'
          ? 'স্টক শেষ'
          : 'out of stock';
      return `• ${lang === 'bn' ? p.nameBn : p.nameEn} — ৳${price.toLocaleString()} (${stockText})`;
    });
    return lang === 'bn'
      ? `আপনার খোঁজার সাথে মিল রেখে ${matched.length}টি পণ্য পাওয়া গেছে:\n${lines.join('\n')}\nনিচের কার্ডে ক্লিক করে বিস্তারিত দেখুন।`
      : `I found ${matched.length} matching item(s) from our live catalog:\n${lines.join('\n')}\nTap any card below to view details.`;
  }

  return lang === 'bn'
    ? `আমি ${assistantName}। বর্তমানে আমাদের স্টোরে ${totalProducts}টি পণ্য রয়েছে। পণ্যের নাম, ক্যাটাগরি, বাজেট (যেমন "offer" বা "under 1500"), ডেলিভারি বা অর্ডার ট্র্যাকিং নিয়ে জিজ্ঞাসা করুন।`
    : `I'm ${assistantName}. We currently have ${totalProducts} live products. Try asking by product name, category, offers, budget (e.g. "under 1500"), delivery charges, or order tracking.`;
}

export async function handleShopAssistantChat(body: ShopAssistantRequest) {
  const message = String(body.message || '').trim().slice(0, 600);
  if (!message) {
    return {
      ok: true,
      mode: 'catalog',
      aiKeyConfigured: inspectGeminiKeyEnv().configured,
      reply:
        body.lang === 'bn'
          ? 'অনুগ্রহ করে আপনার প্রশ্নটি লিখুন।'
          : 'Please enter a question about our products or orders.',
      products: [],
    };
  }

  const lang: 'en' | 'bn' = body.lang === 'bn' ? 'bn' : 'en';
  const assistantName = String(body.assistantName || 'DHR Shopping Assistant').slice(0, 60);
  const tone = body.tone || 'friendly';
  const allowProductSearch = body.allowProductSearch !== false;
  const allowOrderHelp = body.allowOrderHelp !== false;
  const deliverySummary = String(body.deliverySummary || '').slice(0, 240);
  const customInstructions = String(body.customInstructions || '').slice(0, 500);
  const catalog = Array.isArray(body.products) ? body.products.slice(0, 40) : [];

  const matched = allowProductSearch ? matchProducts(message, catalog, 4) : [];
  const apiKey = getConfiguredGeminiApiKey();

  if (!apiKey) {
    return {
      ok: true,
      mode: 'catalog',
      aiKeyConfigured: false,
      reply: buildCatalogReply({
        message,
        lang,
        assistantName,
        deliverySummary,
        allowOrderHelp,
        matched,
        totalProducts: catalog.length,
      }),
      products: matched,
    };
  }

  try {
    const model = resolveGeminiModel();
    const ai = new GoogleGenAI({ apiKey });
    const catalogDigest = catalog
      .slice(0, 25)
      .map(
        (p) =>
          `${p.nameEn} (${p.nameBn}) | cat:${p.categoryEn} | price:৳${p.discountPrice ?? p.price}${
            p.discountPrice && p.discountPrice < p.price ? ` (was ৳${p.price})` : ''
          } | stock:${p.totalStock} | rating:${p.rating}`
      )
      .join('\n');

    const prompt = [
      `You are "${assistantName}", the live customer shopping assistant for DHR Bazar (Bangladesh e-commerce).`,
      `Respond strictly in ${lang === 'bn' ? 'Bengali' : 'English'} with a ${tone} tone.`,
      `Keep responses concise (2-5 short lines). Never invent products, discounts, or policies that are not listed below.`,
      deliverySummary ? `Delivery Info: ${deliverySummary}` : '',
      allowOrderHelp
        ? 'Customers can track orders at /track using their Order ID or unique tracking link.'
        : 'Politely redirect order status questions to the Track Order page.',
      customInstructions ? `Store Admin Instructions: ${customInstructions}` : '',
      `Live Published Catalog Snapshot (${catalog.length} items shown):\n${catalogDigest || 'No catalog items provided.'}`,
      `Customer Message: ${message}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const result = await ai.models.generateContent({
      model,
      contents: prompt,
    });
    const text = result.text?.trim();
    if (text) {
      return {
        ok: true,
        mode: 'gemini',
        aiKeyConfigured: true,
        reply: text,
        products: matched,
      };
    }
  } catch {
    // Gracefully fall back to real live catalog matching without failing the storefront widget
  }

  return {
    ok: true,
    mode: 'catalog',
    aiKeyConfigured: true,
    reply: buildCatalogReply({
      message,
      lang,
      assistantName,
      deliverySummary,
      allowOrderHelp,
      matched,
      totalProducts: catalog.length,
    }),
    products: matched,
  };
}
