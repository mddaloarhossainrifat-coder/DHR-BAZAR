import { Type } from '@google/genai';
import { ApiHttpError, verifyFirebaseBearerToken } from './firebaseAuthVerify.js';
import {
  createGeminiClient,
  mapGeminiError,
  resolveGeminiModel,
} from './aiManager.js';

const HOURLY_LIMIT = 40;
const MIN_INTERVAL_MS = 1500;

interface RateState {
  timestamps: number[];
  lastRequestAt: number;
}

const rateLimits = new Map<string, RateState>();

function enforceRateLimit(uid: string): { remaining: number; limit: number } {
  const now = Date.now();
  const hourAgo = now - 3600_000;
  const current = rateLimits.get(uid) || { timestamps: [], lastRequestAt: 0 };

  if (now - current.lastRequestAt < MIN_INTERVAL_MS) {
    throw new ApiHttpError(
      429,
      'Please wait a moment before sending another AI generation request.',
      'RATE_LIMIT_BURST'
    );
  }

  const recent = current.timestamps.filter((ts) => ts > hourAgo);
  if (recent.length >= HOURLY_LIMIT) {
    throw new ApiHttpError(
      429,
      `Hourly AI generation limit (${HOURLY_LIMIT} requests/hour) reached. Please try again later.`,
      'RATE_LIMIT_HOURLY'
    );
  }

  recent.push(now);
  rateLimits.set(uid, { timestamps: recent, lastRequestAt: now });
  return {
    remaining: Math.max(0, HOURLY_LIMIT - recent.length),
    limit: HOURLY_LIMIT,
  };
}

export interface ProductAiRequest {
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

export interface AdminContentAiRequest {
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

export type AiGenerateRequest = ProductAiRequest | AdminContentAiRequest;

function parseGeminiJsonOutput(rawText: string | undefined): Record<string, unknown> {
  const cleaned = (rawText || '').trim();
  if (!cleaned) {
    throw new ApiHttpError(502, 'Gemini returned an empty response.', 'EMPTY_GEMINI_RESPONSE');
  }
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    throw new ApiHttpError(
      502,
      'Gemini returned an unreadable JSON payload. Please retry.',
      'INVALID_GEMINI_JSON'
    );
  }
}

export async function handleAiGenerate(
  authHeader: string | undefined,
  body: AiGenerateRequest
) {
  const user = await verifyFirebaseBearerToken(authHeader, { requireAdmin: true });
  const quota = enforceRateLimit(user.uid);
  const ai = createGeminiClient();
  const modelId = resolveGeminiModel();

  if (body?.mode === 'product') {
    const cleanName = (body.nameEn || body.nameBn || '').trim();
    if (!cleanName && !body.highlights?.trim() && !body.instruction?.trim()) {
      throw new ApiHttpError(
        400,
        'Please provide at least a product name, highlights, or prompt.',
        'INVALID_INPUT'
      );
    }

    const prompt = [
      'You are a senior bilingual (Bengali & English) e-commerce copywriter for "DHR Bazar", a modern Bangladeshi fashion and lifestyle store.',
      'Create high-converting, honest, clear, and culturally natural product content in both English and Bengali (বাংলা).',
      'Avoid exaggerated fake claims. Focus on craftsmanship, comfort, fabric/material feel, daily styling, and clarity.',
      `Tone: ${body.tone || 'premium'}.`,
      `Product Name (EN): ${body.nameEn || 'Not specified'}`,
      `Product Name (BN): ${body.nameBn || 'Not specified'}`,
      `Category: ${body.category || 'General'}`,
      `Brand: ${body.brand || 'DHR Bazar'}`,
      `Price (BDT): ${body.price || 'Not specified'}`,
      `Colors: ${body.color || 'Not specified'}`,
      `Material / Fabric: ${body.material || 'Not specified'}`,
      `Sizes / Variants: ${body.sizes || 'Standard'}`,
      `Extra Details / Highlights: ${body.highlights || 'None'}`,
      body.instruction ? `Specific Admin Instruction: ${body.instruction}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const response = await ai.models.generateContent({
        model: modelId,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              titleEn: { type: Type.STRING, description: 'Clean polished English product title (max 80 chars)' },
              titleBn: { type: Type.STRING, description: 'Natural Bengali product title (max 90 chars)' },
              shortDescriptionEn: { type: Type.STRING, description: 'Concise 1-2 sentence English summary' },
              shortDescriptionBn: { type: Type.STRING, description: 'Concise 1-2 sentence Bengali summary' },
              descriptionEn: { type: Type.STRING, description: 'Detailed English product description with key highlights and care/fit notes' },
              descriptionBn: { type: Type.STRING, description: 'Detailed natural Bengali product description with key highlights and care/fit notes' },
              seoTitle: { type: Type.STRING, description: 'SEO meta title under 65 characters' },
              seoDescription: { type: Type.STRING, description: 'SEO meta description under 155 characters' },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '5 relevant search tags/keywords',
              },
            },
            required: [
              'titleEn',
              'titleBn',
              'shortDescriptionEn',
              'shortDescriptionBn',
              'descriptionEn',
              'descriptionBn',
              'seoTitle',
              'seoDescription',
              'tags',
            ],
          },
        },
      });

      const parsed = parseGeminiJsonOutput(response.text);
      return {
        mode: 'product',
        data: parsed,
        quota,
      };
    } catch (err) {
      mapGeminiError(err);
    }
  }

  if (body?.mode === 'admin_content') {
    const promptText = (body.prompt || body.existingText || '').trim();
    if (!promptText) {
      throw new ApiHttpError(400, 'Please enter a prompt or existing text to process.', 'INVALID_INPUT');
    }

    const prompt = [
      'You are the Admin AI Assistant for DHR Bazar (a Bangladeshi online fashion & lifestyle store).',
      `Task type: ${body.taskType}. Tone: ${body.tone || 'premium'}.`,
      body.context ? `Context: ${body.context}` : '',
      body.existingText ? `Existing text to refine/rewrite: ${body.existingText}` : '',
      `Admin Request: ${promptText}`,
      'Produce clear, ready-to-use bilingual (English and Bengali) storefront/operations copy that the admin can review, edit, and copy.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const response = await ai.models.generateContent({
        model: modelId,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headlineEn: { type: Type.STRING, description: 'Short catchy headline or subject in English' },
              headlineBn: { type: Type.STRING, description: 'Short catchy headline or subject in Bengali' },
              bodyEn: { type: Type.STRING, description: 'Main copy/message in English' },
              bodyBn: { type: Type.STRING, description: 'Main copy/message in Bengali' },
              ctaEn: { type: Type.STRING, description: 'Optional short CTA button label in English' },
              ctaBn: { type: Type.STRING, description: 'Optional short CTA button label in Bengali' },
            },
            required: ['headlineEn', 'headlineBn', 'bodyEn', 'bodyBn', 'ctaEn', 'ctaBn'],
          },
        },
      });

      const parsed = parseGeminiJsonOutput(response.text);
      return {
        mode: 'admin_content',
        taskType: body.taskType,
        data: parsed,
        quota,
      };
    } catch (err) {
      mapGeminiError(err);
    }
  }

  throw new ApiHttpError(400, 'Invalid AI generation mode.', 'INVALID_MODE');
}
