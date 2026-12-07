import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Eye,
  RefreshCw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { ActionButtonLoader } from '../BrandedLoader';
import { Category, Language } from '../../types';
import {
  AdminContentAiResult,
  AiQuotaInfo,
  generateAdminContentAiCopy,
  generateProductAiCopy,
  ProductAiResult,
} from '../../services/aiService';

export interface ProductAiInsertPayload {
  nameEn?: string;
  nameBn?: string;
  shortDescriptionEn?: string;
  shortDescriptionBn?: string;
  descriptionEn?: string;
  descriptionBn?: string;
  seoTitle?: string;
  seoDescription?: string;
  tags?: string[];
}

interface DhrAiAssistantPanelProps {
  lang: Language;
  categories: Category[];
  geminiConfigured?: boolean | null;
  initialProductContext?: {
    nameEn?: string;
    nameBn?: string;
    category?: string;
    brand?: string;
    price?: string | number;
    color?: string;
    material?: string;
    sizes?: string;
  };
  onUseProductDescription?: (payload: ProductAiInsertPayload) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  compact?: boolean;
}

export const DhrAiAssistantPanel: React.FC<DhrAiAssistantPanelProps> = ({
  lang,
  categories,
  geminiConfigured,
  initialProductContext,
  onUseProductDescription,
  showToast,
  compact = false,
}) => {
  const [activeTab, setActiveTab] = useState<'product' | 'general'>('product');

  // Product Assistant Form State
  const [nameEn, setNameEn] = useState(initialProductContext?.nameEn || '');
  const [nameBn, setNameBn] = useState(initialProductContext?.nameBn || '');
  const [category, setCategory] = useState(initialProductContext?.category || '');
  const [brand, setBrand] = useState(initialProductContext?.brand || 'DHR Bazar');
  const [price, setPrice] = useState(String(initialProductContext?.price || ''));
  const [color, setColor] = useState(initialProductContext?.color || '');
  const [material, setMaterial] = useState(initialProductContext?.material || '');
  const [sizes, setSizes] = useState(initialProductContext?.sizes || 'M, L, XL');
  const [highlights, setHighlights] = useState('');
  const [tone, setTone] = useState<'premium' | 'friendly' | 'concise' | 'persuasive'>('premium');
  const [instruction, setInstruction] = useState('');

  const [productResult, setProductResult] = useState<ProductAiResult | null>(null);
  const [productLoading, setProductLoading] = useState(false);
  const [productError, setProductError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  // General Admin AI Form State
  const [taskType, setTaskType] = useState<
    'banner' | 'offer' | 'tracking_update' | 'order_message' | 'improve_text' | 'custom'
  >('banner');
  const [generalPrompt, setGeneralPrompt] = useState('');
  const [generalExistingText, setGeneralExistingText] = useState('');
  const [generalResult, setGeneralResult] = useState<AdminContentAiResult | null>(null);
  const [generalLoading, setGeneralLoading] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);

  const [quota, setQuota] = useState<AiQuotaInfo | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800);
      showToast(lang === 'bn' ? 'কপি করা হয়েছে' : 'Copied to clipboard');
    } catch {
      showToast('Copy failed', 'error');
    }
  };

  const handleGenerateProduct = async () => {
    setProductError(null);
    setProductLoading(true);
    try {
      const res = await generateProductAiCopy({
        mode: 'product',
        nameEn,
        nameBn,
        category,
        brand,
        price,
        color,
        material,
        sizes,
        highlights,
        tone,
        instruction,
      });
      setProductResult(res.data);
      setQuota(res.quota);
    } catch (err) {
      setProductError(err instanceof Error ? err.message : 'AI generation failed.');
    } finally {
      setProductLoading(false);
    }
  };

  const handleGenerateGeneral = async () => {
    setGeneralError(null);
    setGeneralLoading(true);
    try {
      const res = await generateAdminContentAiCopy({
        mode: 'admin_content',
        taskType,
        prompt: generalPrompt,
        existingText: generalExistingText,
        tone,
      });
      setGeneralResult(res.data);
      setQuota(res.quota);
    } catch (err) {
      setGeneralError(err instanceof Error ? err.message : 'AI generation failed.');
    } finally {
      setGeneralLoading(false);
    }
  };

  const handleUseDescription = () => {
    if (!productResult) return;
    if (onUseProductDescription) {
      onUseProductDescription({
        nameEn: productResult.titleEn,
        nameBn: productResult.titleBn,
        shortDescriptionEn: productResult.shortDescriptionEn,
        shortDescriptionBn: productResult.shortDescriptionBn,
        descriptionEn: productResult.descriptionEn,
        descriptionBn: productResult.descriptionBn,
        seoTitle: productResult.seoTitle,
        seoDescription: productResult.seoDescription,
        tags: productResult.tags,
      });
      showToast(
        lang === 'bn'
          ? 'AI বর্ণনা প্রোডাক্ট ফর্মে যুক্ত হয়েছে! সেভ করার আগে যাচাই করুন।'
          : 'AI copy inserted into Product form! Review before publishing.'
      );
    }
  };

  return (
    <div className="rounded-2xl border border-[#7A4E2D]/20 bg-white p-5 space-y-5 shadow-sm">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F1A16]/10 pb-4">
        <div>
          <h3 className="text-lg font-bold text-[#1F1A16] flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#7A4E2D] text-[#FFFDF8]">
              <Sparkles className="w-4 h-4" />
            </span>
            DHR AI Product Assistant
          </h3>
          <p className="text-xs text-[#6B5E52] mt-1">
            {lang === 'bn'
              ? 'বাংলা ও ইংরেজি প্রোডাক্ট বর্ণনা, SEO মেটা, ব্যানার ও কাস্টমার মেসেজ তৈরি করুন — কোনো কিছু অ্যাডমিনের অনুমতি ছাড়া প্রকাশ হবে না।'
              : 'Generate bilingual Bengali & English descriptions, SEO tags, banners & order messages. Nothing publishes without admin review.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {quota && (
            <span className="rounded-lg bg-[#F3EBDD] px-2.5 py-1 text-[11px] font-semibold text-[#7A4E2D]">
              {quota.remaining}/{quota.limit} left/hr
            </span>
          )}
          {!compact && (
            <div className="inline-flex rounded-xl bg-[#F3EBDD] p-1">
              <button
                type="button"
                onClick={() => setActiveTab('product')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  activeTab === 'product'
                    ? 'bg-[#7A4E2D] text-[#FFFDF8]'
                    : 'text-[#1F1A16]'
                }`}
              >
                {lang === 'bn' ? 'প্রোডাক্ট কপিরাইটার' : 'Product Copy'}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('general')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  activeTab === 'general'
                    ? 'bg-[#7A4E2D] text-[#FFFDF8]'
                    : 'text-[#1F1A16]'
                }`}
              >
                {lang === 'bn' ? 'অ্যাডমিন AI টুলস' : 'Admin Copy Tools'}
              </button>
            </div>
          )}
        </div>
      </div>

      {geminiConfigured === false && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <div>
            <strong>Server Gemini Key Missing:</strong> Configure{' '}
            <code className="bg-amber-100 px-1 rounded">GEMINI_API_KEY</code> in your server / Vercel environment variables to enable live AI generation.
          </div>
        </div>
      )}

      {/* TAB 1: PRODUCT ASSISTANT */}
      {activeTab === 'product' && (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
                Product Name (EN)
              </label>
              <input
                type="text"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="e.g. Merino Cable Knit Sweater"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-[#FFFDF8]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
                পণ্যের নাম (বাংলা)
              </label>
              <input
                type="text"
                value={nameBn}
                onChange={(e) => setNameBn(e.target.value)}
                placeholder="যেমন: মেরিনো কেবল নিট সোয়েটার"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-[#FFFDF8]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
                Category
              </label>
              <input
                list="ai-cat-list"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Select or type category"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-[#FFFDF8]"
              />
              <datalist id="ai-cat-list">
                {categories.map((c) => (
                  <option key={c.id} value={c.nameEn} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
                Brand
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-[#FFFDF8]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
                Price (৳)
              </label>
              <input
                type="text"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="e.g. 2450"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-[#FFFDF8]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
                Colors
              </label>
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="Milk Cream, Espresso"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-[#FFFDF8]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
                Material / Fabric
              </label>
              <input
                type="text"
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
                placeholder="420GSM Brushed Fleece"
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-[#FFFDF8]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
                Tone & Sizes
              </label>
              <div className="flex gap-1.5">
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value as typeof tone)}
                  className="w-1/2 px-2 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-[#FFFDF8]"
                >
                  <option value="premium">Premium</option>
                  <option value="friendly">Friendly</option>
                  <option value="persuasive">Persuasive</option>
                  <option value="concise">Concise</option>
                </select>
                <input
                  type="text"
                  value={sizes}
                  onChange={(e) => setSizes(e.target.value)}
                  placeholder="S,M,L,XL"
                  className="w-1/2 px-2 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-[#FFFDF8]"
                />
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
                Key Features / Product Details
              </label>
              <textarea
                rows={2}
                value={highlights}
                onChange={(e) => setHighlights(e.target.value)}
                placeholder="Soft inner lining, brass zipper, winter warmth, Dhaka delivery..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-[#FFFDF8]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
                Custom AI Prompt / Instruction (Optional)
              </label>
              <textarea
                rows={2}
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="e.g. Highlight Cash on Delivery and winter gift suitability..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-[#FFFDF8]"
              />
            </div>
          </div>

          {productError && (
            <div className="rounded-xl border border-red-300 bg-red-50 px-3 py-2.5 text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{productError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={productLoading}
              onClick={handleGenerateProduct}
              className="inline-flex items-center gap-2 rounded-xl bg-[#7A4E2D] px-4 py-2.5 text-xs font-bold text-[#FFFDF8] hover:opacity-95 disabled:opacity-60 transition"
            >
              {productLoading ? (
                <ActionButtonLoader
                  inverted
                  label={lang === 'bn' ? 'AI তৈরি করছে...' : 'Generating...'}
                />
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>
                    {lang === 'bn' ? 'AI বর্ণনা তৈরি করুন' : 'Generate Bilingual Descriptions'}
                  </span>
                </>
              )}
            </button>

            {productResult && (
              <>
                <button
                  type="button"
                  disabled={productLoading}
                  onClick={handleGenerateProduct}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#1F1A16]/15 bg-[#F3EBDD] px-3.5 py-2.5 text-xs font-semibold text-[#1F1A16] hover:bg-[#1F1A16]/10"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'পুনরায় তৈরি' : 'Regenerate'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreview((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#1F1A16]/15 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#1F1A16] hover:bg-[#F3EBDD]/60"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {showPreview ? 'Edit Fields' : 'Preview'}
                </button>
                {onUseProductDescription && (
                  <button
                    type="button"
                    onClick={handleUseDescription}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 shadow-sm"
                  >
                    <Check className="w-4 h-4" />
                    {lang === 'bn' ? 'Use Description (ফর্মে বসান)' : 'Use Description'}
                  </button>
                )}
              </>
            )}
          </div>

          {productResult && (
            <div className="rounded-xl border border-[#1F1A16]/12 bg-[#FFFDF8] p-4 space-y-4">
              {showPreview ? (
                <div className="space-y-4 text-sm">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="p-3.5 rounded-xl bg-white border border-[#1F1A16]/10 space-y-2">
                      <span className="text-[11px] font-bold uppercase text-[#7A4E2D]">English Preview</span>
                      <h4 className="font-bold text-base text-[#1F1A16]">{productResult.titleEn}</h4>
                      <p className="text-xs text-[#6B5E52] italic">{productResult.shortDescriptionEn}</p>
                      <p className="text-xs text-[#1F1A16] whitespace-pre-line">{productResult.descriptionEn}</p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-white border border-[#1F1A16]/10 space-y-2">
                      <span className="text-[11px] font-bold uppercase text-[#7A4E2D]">বাংলা প্রিভিউ</span>
                      <h4 className="font-bold text-base text-[#1F1A16]">{productResult.titleBn}</h4>
                      <p className="text-xs text-[#6B5E52] italic">{productResult.shortDescriptionBn}</p>
                      <p className="text-xs text-[#1F1A16] whitespace-pre-line">{productResult.descriptionBn}</p>
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-[#1F1A16]/10 text-xs space-y-1">
                    <div className="font-bold text-[#1A0DAB]">{productResult.seoTitle}</div>
                    <div className="text-[#4D5156]">{productResult.seoDescription}</div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(productResult.tags || []).map((t) => (
                        <span key={t} className="px-2 py-0.5 rounded bg-[#F3EBDD] text-[11px] text-[#7A4E2D]">
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid md:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-[#6B5E52]">Title (English)</label>
                        <button
                          type="button"
                          onClick={() => copyText('titleEn', productResult.titleEn)}
                          className="text-[11px] text-[#7A4E2D] inline-flex items-center gap-1"
                        >
                          {copiedKey === 'titleEn' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          Copy
                        </button>
                      </div>
                      <input
                        type="text"
                        value={productResult.titleEn}
                        onChange={(e) => setProductResult({ ...productResult, titleEn: e.target.value })}
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-[#6B5E52]">শিরোনাম (বাংলা)</label>
                        <button
                          type="button"
                          onClick={() => copyText('titleBn', productResult.titleBn)}
                          className="text-[11px] text-[#7A4E2D] inline-flex items-center gap-1"
                        >
                          {copiedKey === 'titleBn' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          Copy
                        </button>
                      </div>
                      <input
                        type="text"
                        value={productResult.titleBn}
                        onChange={(e) => setProductResult({ ...productResult, titleBn: e.target.value })}
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-[#6B5E52]">Short Description (EN)</label>
                        <button
                          type="button"
                          onClick={() => copyText('shortEn', productResult.shortDescriptionEn)}
                          className="text-[11px] text-[#7A4E2D] inline-flex items-center gap-1"
                        >
                          {copiedKey === 'shortEn' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          Copy
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={productResult.shortDescriptionEn}
                        onChange={(e) =>
                          setProductResult({ ...productResult, shortDescriptionEn: e.target.value })
                        }
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-[#6B5E52]">সংক্ষিপ্ত বর্ণনা (বাংলা)</label>
                        <button
                          type="button"
                          onClick={() => copyText('shortBn', productResult.shortDescriptionBn)}
                          className="text-[11px] text-[#7A4E2D] inline-flex items-center gap-1"
                        >
                          {copiedKey === 'shortBn' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          Copy
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={productResult.shortDescriptionBn}
                        onChange={(e) =>
                          setProductResult({ ...productResult, shortDescriptionBn: e.target.value })
                        }
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-[#6B5E52]">Full Description (English)</label>
                        <button
                          type="button"
                          onClick={() => copyText('descEn', productResult.descriptionEn)}
                          className="text-[11px] text-[#7A4E2D] inline-flex items-center gap-1"
                        >
                          {copiedKey === 'descEn' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          Copy
                        </button>
                      </div>
                      <textarea
                        rows={4}
                        value={productResult.descriptionEn}
                        onChange={(e) =>
                          setProductResult({ ...productResult, descriptionEn: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-[#6B5E52]">পূর্ণাঙ্গ বর্ণনা (বাংলা)</label>
                        <button
                          type="button"
                          onClick={() => copyText('descBn', productResult.descriptionBn)}
                          className="text-[11px] text-[#7A4E2D] inline-flex items-center gap-1"
                        >
                          {copiedKey === 'descBn' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          Copy
                        </button>
                      </div>
                      <textarea
                        rows={4}
                        value={productResult.descriptionBn}
                        onChange={(e) =>
                          setProductResult({ ...productResult, descriptionBn: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-[#6B5E52]">SEO Meta Title</label>
                        <button
                          type="button"
                          onClick={() => copyText('seoTitle', productResult.seoTitle)}
                          className="text-[11px] text-[#7A4E2D] inline-flex items-center gap-1"
                        >
                          {copiedKey === 'seoTitle' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          Copy
                        </button>
                      </div>
                      <input
                        type="text"
                        value={productResult.seoTitle}
                        onChange={(e) => setProductResult({ ...productResult, seoTitle: e.target.value })}
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-[#6B5E52]">SEO Meta Description</label>
                        <button
                          type="button"
                          onClick={() => copyText('seoDesc', productResult.seoDescription)}
                          className="text-[11px] text-[#7A4E2D] inline-flex items-center gap-1"
                        >
                          {copiedKey === 'seoDesc' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          Copy
                        </button>
                      </div>
                      <input
                        type="text"
                        value={productResult.seoDescription}
                        onChange={(e) =>
                          setProductResult({ ...productResult, seoDescription: e.target.value })
                        }
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: GENERAL ADMIN AI COPYWRITING */}
      {activeTab === 'general' && (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
                AI Task Type
              </label>
              <select
                value={taskType}
                onChange={(e) => setTaskType(e.target.value as typeof taskType)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-[#FFFDF8]"
              >
                <option value="banner">Hero Banner & Promotional Copy</option>
                <option value="offer">Special Offer / Coupon Announcement</option>
                <option value="tracking_update">Order Tracking Status Message</option>
                <option value="order_message">Customer Order / WhatsApp Message</option>
                <option value="improve_text">Improve / Rewrite Existing Text</option>
                <option value="custom">Custom Admin Prompt</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
                Tone
              </label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as typeof tone)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-[#FFFDF8]"
              >
                <option value="premium">Premium & Editorial</option>
                <option value="friendly">Warm & Helpful</option>
                <option value="persuasive">Promotional & Action-Oriented</option>
                <option value="concise">Short & Direct</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
                Prompt / What would you like AI to write?
              </label>
              <textarea
                rows={3}
                value={generalPrompt}
                onChange={(e) => setGeneralPrompt(e.target.value)}
                placeholder="e.g. Write a bilingual tracking message for a parcel dispatched from Dhaka hub to Savar..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-[#FFFDF8]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
                Existing Text to Rewrite (Optional)
              </label>
              <textarea
                rows={3}
                value={generalExistingText}
                onChange={(e) => setGeneralExistingText(e.target.value)}
                placeholder="Paste draft text to polish or translate..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-[#FFFDF8]"
              />
            </div>
          </div>

          {generalError && (
            <div className="rounded-xl border border-red-300 bg-red-50 px-3 py-2.5 text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{generalError}</span>
            </div>
          )}

          <button
            type="button"
            disabled={generalLoading}
            onClick={handleGenerateGeneral}
            className="inline-flex items-center gap-2 rounded-xl bg-[#7A4E2D] px-4 py-2.5 text-xs font-bold text-[#FFFDF8] hover:opacity-95 disabled:opacity-60"
          >
            {generalLoading ? (
              <ActionButtonLoader inverted label="Generating..." />
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                <span>Generate Copy</span>
              </>
            )}
          </button>

          {generalResult && (
            <div className="rounded-xl border border-[#1F1A16]/12 bg-[#FFFDF8] p-4 grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#7A4E2D]">English Draft</span>
                  <button
                    type="button"
                    onClick={() =>
                      copyText('genEn', `${generalResult.headlineEn}\n${generalResult.bodyEn}`)
                    }
                    className="text-[11px] text-[#7A4E2D] inline-flex items-center gap-1"
                  >
                    {copiedKey === 'genEn' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    Copy
                  </button>
                </div>
                <input
                  type="text"
                  value={generalResult.headlineEn}
                  onChange={(e) => setGeneralResult({ ...generalResult, headlineEn: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#1F1A16]/15 bg-white"
                />
                <textarea
                  rows={3}
                  value={generalResult.bodyEn}
                  onChange={(e) => setGeneralResult({ ...generalResult, bodyEn: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#7A4E2D]">বাংলা ড্রাফট</span>
                  <button
                    type="button"
                    onClick={() =>
                      copyText('genBn', `${generalResult.headlineBn}\n${generalResult.bodyBn}`)
                    }
                    className="text-[11px] text-[#7A4E2D] inline-flex items-center gap-1"
                  >
                    {copiedKey === 'genBn' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    Copy
                  </button>
                </div>
                <input
                  type="text"
                  value={generalResult.headlineBn}
                  onChange={(e) => setGeneralResult({ ...generalResult, headlineBn: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#1F1A16]/15 bg-white"
                />
                <textarea
                  rows={3}
                  value={generalResult.bodyBn}
                  onChange={(e) => setGeneralResult({ ...generalResult, bodyBn: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#1F1A16]/15 bg-white"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
