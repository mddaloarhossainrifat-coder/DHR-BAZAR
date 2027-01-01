import React, { useEffect, useState } from 'react';
import { Bot, CheckCircle2, Info, Save, Send, Sparkles } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { saveSettingsSectionAdmin } from '../../services/firestoreService';
import { AiShoppingAssistantSettings, Language } from '../../types';

export const DEFAULT_AI_SHOPPING_ASSISTANT: AiShoppingAssistantSettings = {
  enabled: true,
  assistantNameEn: 'DHR Shopping Assistant',
  assistantNameBn: 'ডিএইচআর শপিং অ্যাসিস্ট্যান্ট',
  welcomeEn: 'Hi! Ask me to find products, compare prices, check offers, or track your order.',
  welcomeBn: 'হ্যালো! পণ্য খুঁজতে, দাম জানতে, অফার দেখতে বা অর্ডার ট্র্যাক করতে আমাকে লিখুন।',
  tone: 'friendly',
  allowProductSearch: true,
  allowOrderHelp: true,
  customInstructions: '',
  quickPromptsEn: ['Show current offers', 'Delivery charges?', 'Track my order'],
  quickPromptsBn: ['চলমান অফার দেখান', 'ডেলিভারি চার্জ কত?', 'অর্ডার ট্র্যাক করব কীভাবে?'],
};

interface AdminAiAssistantPanelProps {
  lang: Language;
  onDirtyChange?: (dirty: boolean) => void;
}

export const AdminAiAssistantPanel: React.FC<AdminAiAssistantPanelProps> = ({
  lang,
  onDirtyChange,
}) => {
  const { settings, products, showToast } = useStore();
  const [cfg, setCfg] = useState<AiShoppingAssistantSettings>(
    settings.aiShoppingAssistant || DEFAULT_AI_SHOPPING_ASSISTANT
  );
  const [saving, setSaving] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [testMsg, setTestMsg] = useState('');
  const [testReply, setTestReply] = useState<{ text: string; mode: string } | null>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    setCfg(settings.aiShoppingAssistant || DEFAULT_AI_SHOPPING_ASSISTANT);
    onDirtyChange?.(false);
  }, [settings.aiShoppingAssistant, onDirtyChange]);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((data) => setGeminiConfigured(Boolean(data?.services?.geminiConfigured)))
      .catch(() => setGeminiConfigured(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSettingsSectionAdmin('aiShoppingAssistant', {
        ...cfg,
        quickPromptsEn: cfg.quickPromptsEn.map((s) => s.trim()).filter(Boolean).slice(0, 6),
        quickPromptsBn: cfg.quickPromptsBn.map((s) => s.trim()).filter(Boolean).slice(0, 6),
      });
      onDirtyChange?.(false);
      showToast(
        lang === 'bn'
          ? 'AI শপিং অ্যাসিস্ট্যান্ট সেটিংস সংরক্ষিত হয়েছে'
          : 'AI Shopping Assistant settings saved',
        'success'
      );
    } catch {
      showToast(lang === 'bn' ? 'সংরক্ষণ করা যায়নি' : 'Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    const q = testMsg.trim() || (lang === 'bn' ? 'চলমান অফার দেখান' : 'Show current offers');
    setTesting(true);
    try {
      const res = await fetch('/api/ai/shop-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: q,
          lang,
          assistantName: lang === 'bn' ? cfg.assistantNameBn : cfg.assistantNameEn,
          tone: cfg.tone,
          customInstructions: cfg.customInstructions,
          allowProductSearch: cfg.allowProductSearch,
          allowOrderHelp: cfg.allowOrderHelp,
          deliverySummary: `Inside Dhaka ৳${settings.delivery.insideDhakaCharge}, Outside Dhaka ৳${settings.delivery.outsideDhakaCharge}`,
          products: products
            .filter((p) => p.isPublished)
            .slice(0, 30)
            .map((p) => ({
              id: p.id,
              slug: p.slug,
              nameEn: p.nameEn,
              nameBn: p.nameBn,
              categoryEn: p.categoryEn,
              categoryBn: p.categoryBn,
              price: p.price,
              discountPrice: p.discountPrice,
              totalStock: p.totalStock,
              rating: p.rating,
              image: p.images[0],
              sku: p.sku,
            })),
        }),
      });
      const data = await res.json();
      setTestReply({ text: data.reply || 'No reply', mode: data.mode || 'catalog' });
    } catch {
      setTestReply({ text: 'Connection failed.', mode: 'error' });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[var(--dhr-ink)]">
              {lang === 'bn' ? 'AI শপিং অ্যাসিস্ট্যান্ট সেটিংস' : 'AI Shopping Assistant Settings'}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[var(--dhr-muted)]">
            {lang === 'bn'
              ? 'কাস্টমার স্টোরফ্রন্টে প্রদর্শিত শপিং অ্যাসিস্ট্যান্ট উইজেট নিয়ন্ত্রণ ও টেস্ট করুন।'
              : 'Configure and test the live customer-facing shopping assistant across all three storefront themes.'}
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold border shrink-0 ${
            geminiConfigured
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          {geminiConfigured ? (
            <>
              <CheckCircle2 className="w-4 h-4" />
              <span>Gemini Live Connected</span>
            </>
          ) : (
            <>
              <Info className="w-4 h-4" />
              <span>
                {lang === 'bn' ? 'লাইভ ক্যাটালগ মোড (GEMINI_API_KEY নেই)' : 'Live Catalog Mode (No GEMINI_API_KEY)'}
              </span>
            </>
          )}
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--dhr-border)] pb-3">
          <h3 className="text-sm sm:text-base font-bold text-[var(--dhr-ink)]">
            {lang === 'bn' ? 'উইজেট কনফিগারেশন' : 'Widget Configuration'}
          </h3>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.enabled}
              onChange={(e) => {
                setCfg({ ...cfg, enabled: e.target.checked });
                onDirtyChange?.(true);
              }}
              className="w-4 h-4 accent-[var(--dhr-accent)]"
            />
            <span>{lang === 'bn' ? 'ওয়েবসাইটে চালু রাখুন' : 'Show on Storefront'}</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--dhr-muted)]">Assistant Name (English)</span>
            <input
              type="text"
              value={cfg.assistantNameEn}
              onChange={(e) => {
                setCfg({ ...cfg, assistantNameEn: e.target.value });
                onDirtyChange?.(true);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--dhr-muted)]">অ্যাসিস্ট্যান্টের নাম (বাংলা)</span>
            <input
              type="text"
              value={cfg.assistantNameBn}
              onChange={(e) => {
                setCfg({ ...cfg, assistantNameBn: e.target.value });
                onDirtyChange?.(true);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--dhr-muted)]">Welcome Message (English)</span>
            <textarea
              rows={2}
              value={cfg.welcomeEn}
              onChange={(e) => {
                setCfg({ ...cfg, welcomeEn: e.target.value });
                onDirtyChange?.(true);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--dhr-muted)]">স্বাগত বার্তা (বাংলা)</span>
            <textarea
              rows={2}
              value={cfg.welcomeBn}
              onChange={(e) => {
                setCfg({ ...cfg, welcomeBn: e.target.value });
                onDirtyChange?.(true);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--dhr-muted)]">Tone</span>
            <select
              value={cfg.tone}
              onChange={(e) => {
                setCfg({ ...cfg, tone: e.target.value as AiShoppingAssistantSettings['tone'] });
                onDirtyChange?.(true);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm"
            >
              <option value="friendly">Friendly</option>
              <option value="concise">Concise</option>
              <option value="expert">Expert</option>
            </select>
          </label>

          <label className="flex items-center gap-2 text-xs font-semibold pt-5 cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.allowProductSearch}
              onChange={(e) => {
                setCfg({ ...cfg, allowProductSearch: e.target.checked });
                onDirtyChange?.(true);
              }}
              className="w-4 h-4 accent-[var(--dhr-accent)]"
            />
            <span>{lang === 'bn' ? 'লাইভ পণ্য সার্চ অনুমোদিত' : 'Allow Live Product Search'}</span>
          </label>

          <label className="flex items-center gap-2 text-xs font-semibold pt-5 cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.allowOrderHelp}
              onChange={(e) => {
                setCfg({ ...cfg, allowOrderHelp: e.target.checked });
                onDirtyChange?.(true);
              }}
              className="w-4 h-4 accent-[var(--dhr-accent)]"
            />
            <span>{lang === 'bn' ? 'অর্ডার ট্র্যাকিং সাহায্য' : 'Allow Order Tracking Help'}</span>
          </label>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-[var(--dhr-muted)]">
            {lang === 'bn' ? 'স্টোর নির্দেশনা (ঐচ্ছিক)' : 'Custom Store Instructions (Optional)'}
          </span>
          <textarea
            rows={2}
            value={cfg.customInstructions}
            onChange={(e) => {
              setCfg({ ...cfg, customInstructions: e.target.value });
              onDirtyChange?.(true);
            }}
            placeholder={
              lang === 'bn'
                ? 'যেমন: ডেলিভারি সময় ২-৪ দিন, রিটার্ন নীতিমালা ৭ দিন...'
                : 'e.g. Delivery takes 2-4 days nationwide. Cash on delivery available.'
            }
            className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm"
          />
        </label>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? '...' : lang === 'bn' ? 'সেটিংস সংরক্ষণ করুন' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      {/* Live Endpoint Test Box */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm sm:text-base font-bold text-[var(--dhr-ink)]">
            {lang === 'bn' ? 'লাইভ টেস্ট কনসোল' : 'Test Shopping Assistant'}
          </h3>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={testMsg}
            onChange={(e) => setTestMsg(e.target.value)}
            placeholder={lang === 'bn' ? 'একটি প্রশ্ন লিখে টেস্ট করুন...' : 'Ask a sample shopper question...'}
            className="flex-1 px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm"
          />
          <button
            type="button"
            disabled={testing}
            onClick={handleTest}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{testing ? '...' : lang === 'bn' ? 'টেস্ট' : 'Send'}</span>
          </button>
        </div>
        {testReply && (
          <div className="rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] p-3.5 text-xs sm:text-sm whitespace-pre-line">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--dhr-muted)] mb-1">
              Mode: {testReply.mode}
            </div>
            {testReply.text}
          </div>
        )}
      </div>
    </div>
  );
};
