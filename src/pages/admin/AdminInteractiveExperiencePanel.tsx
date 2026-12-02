import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Eye,
  LayoutGrid,
  Play,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  DEFAULT_INTERACTIVE_EXPERIENCE,
  MENU_DESIGN_CATALOG,
} from '../../data/initialData';
import {
  recordAdminAuditLog,
  saveSettingsSectionAdmin,
} from '../../services/firestoreService';
import { recordGlobalVersion } from '../../services/versionHistoryService';
import {
  InteractiveExperienceSettings,
  InteractivePageKey,
  MenuDesignId,
  PipExpression,
} from '../../types';
import { PipRobotCompanion } from '../../components/PipRobotCompanion';

const EXPRESSION_LIST: {
  key: PipExpression;
  labelEn: string;
  labelBn: string;
}[] = [
  { key: 'idle', labelEn: 'Idle', labelBn: 'স্বাভাবিক (Idle)' },
  { key: 'blink', labelEn: 'Blink', labelBn: 'চোখ পিটপিট (Blink)' },
  { key: 'read', labelEn: 'Read / Typing', labelBn: 'পড়া / টাইপিং (Read)' },
  { key: 'happy', labelEn: 'Happy', labelBn: 'খুশি (Happy)' },
  { key: 'love', labelEn: 'Love / Heart Eyes', labelBn: 'ভালোবাসা (Love)' },
  { key: 'surprised', labelEn: 'Surprised', labelBn: 'বিস্মিত (Surprised)' },
  { key: 'thinking', labelEn: 'Thinking', labelBn: 'চিন্তাশীল (Thinking)' },
  { key: 'confused', labelEn: 'Confused', labelBn: 'বিভ্রান্ত (Confused)' },
  { key: 'worried', labelEn: 'Worried', labelBn: 'চিন্তিত (Worried)' },
  { key: 'cross', labelEn: 'Crossed Eyes / Error', labelBn: 'ভুল তথ্য / বাঁকা চোখ (Cross)' },
  { key: 'shy', labelEn: 'Shy / Password', labelBn: 'লাজুক / পাসওয়ার্ড (Shy)' },
  { key: 'star', labelEn: 'Star / Hover Order', labelBn: 'তারকা (Star)' },
  { key: 'heart', labelEn: 'Heart / Confirmed', labelBn: 'হৃদয় / সফল (Heart)' },
  { key: 'loading', labelEn: 'Loading Ring', labelBn: 'লোডিং (Loading)' },
  { key: 'sleepy', labelEn: 'Sleepy / Idle Timeout', labelBn: 'ঘুমন্ত (Sleepy)' },
];

const PAGE_TOGGLES: {
  key: InteractivePageKey;
  labelEn: string;
  labelBn: string;
}[] = [
  { key: 'homepage', labelEn: 'Homepage', labelBn: 'হোমপেজ (Homepage)' },
  { key: 'productPages', labelEn: 'Product Pages', labelBn: 'পণ্য পেজসমূহ (Shop / Product)' },
  { key: 'cart', labelEn: 'Cart Drawer', labelBn: 'কার্ট ড্রয়ার (Cart)' },
  { key: 'checkout', labelEn: 'Checkout & Validation', labelBn: 'চেকআউট ও স্মার্ট যাচাইকরণ' },
  { key: 'orderConfirmation', labelEn: 'Order Confirmation', labelBn: 'অর্ডার কনফার্মেশন পেজ' },
];

export const AdminInteractiveExperiencePanel: React.FC = () => {
  const { lang, settings, adminAccount, showToast } = useStore();
  const savedConfig: InteractiveExperienceSettings =
    settings.interactiveExperience || DEFAULT_INTERACTIVE_EXPERIENCE;

  const [draft, setDraft] = useState<InteractiveExperienceSettings>(savedConfig);
  const [saving, setSaving] = useState(false);

  // Live Playground Preview State
  const [previewExpr, setPreviewExpr] = useState<PipExpression>('idle');
  const [previewMotion, setPreviewMotion] = useState<'none' | 'nod' | 'shake' | 'rise'>('none');
  const [previewNonce, setPreviewNonce] = useState(0);
  const [previewMsg, setPreviewMsg] = useState('');
  const [previewTone, setPreviewTone] = useState<'neutral' | 'error' | 'success'>('neutral');
  const seqTimersRef = useRef<number[]>([]);

  useEffect(() => {
    setDraft(savedConfig);
  }, [savedConfig]);

  useEffect(() => {
    return () => {
      seqTimersRef.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const clearSeqTimers = () => {
    seqTimersRef.current.forEach((t) => window.clearTimeout(t));
    seqTimersRef.current = [];
  };

  const triggerPreviewExpression = (
    expr: PipExpression,
    motion: 'none' | 'nod' | 'shake' | 'rise' = 'none',
    msg = '',
    tone: 'neutral' | 'error' | 'success' = 'neutral'
  ) => {
    clearSeqTimers();
    setPreviewExpr(expr);
    setPreviewMotion(motion);
    setPreviewNonce((n) => n + 1);
    setPreviewMsg(msg);
    setPreviewTone(tone);
  };

  const runOrderSuccessSequence = () => {
    clearSeqTimers();
    triggerPreviewExpression(
      'star',
      'rise',
      lang === 'bn' ? 'অর্ডার বাটনে হোভার (Star)' : 'Hovering Place Order (Star)',
      'success'
    );
    const t1 = window.setTimeout(() => {
      setPreviewExpr('loading');
      setPreviewMotion('rise');
      setPreviewNonce((n) => n + 1);
      setPreviewMsg(lang === 'bn' ? 'অর্ডার সার্ভারে জমা হচ্ছে...' : 'Confirming order in Firestore...');
      setPreviewTone('neutral');
    }, 950);
    const t2 = window.setTimeout(() => {
      setPreviewExpr('heart');
      setPreviewMotion('rise');
      setPreviewNonce((n) => n + 1);
      setPreviewMsg(lang === 'bn' ? 'অর্ডার নিশ্চিত হয়েছে! ♥' : 'Order confirmed! ♥');
      setPreviewTone('success');
    }, 2350);
    seqTimersRef.current = [t1, t2];
  };

  const handlePublish = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const nextExp: InteractiveExperienceSettings = {
        ...draft,
        updatedAtIso: nowIso,
      };
      const prevMenu = settings.menuDesign;
      const nextMenu =
        prevMenu && prevMenu.activeDesignId !== draft.activeMenuDesign
          ? {
              ...prevMenu,
              activeDesignId: draft.activeMenuDesign,
              previousDesignId: prevMenu.activeDesignId,
              updatedAtIso: nowIso,
            }
          : prevMenu;

      await Promise.all([
        saveSettingsSectionAdmin('interactiveExperience', nextExp),
        nextMenu ? saveSettingsSectionAdmin('menuDesign', nextMenu) : Promise.resolve(),
      ]);

      await recordGlobalVersion({
        nextSettings: {
          ...settings,
          interactiveExperience: nextExp,
          menuDesign: nextMenu || settings.menuDesign,
        },
        previousSettings: settings,
        actor: adminAccount,
        actionLabelBn: 'ইন্টারঅ্যাক্টিভ এক্সপেরিয়েন্স সেটিংস প্রকাশ',
        actionLabelEn: 'Published Interactive Experience settings',
        module: 'interactiveExperience',
      });

      if (adminAccount) {
        await recordAdminAuditLog(
          adminAccount,
          'interactive_experience_published',
          'settings/interactiveExperience',
          `Pip: ${nextExp.pipEnabled}, Glass Pill: ${nextExp.glassPillMenuEnabled}, Menu: ${nextExp.activeMenuDesign}`
        );
      }

      showToast(
        lang === 'bn'
          ? 'ইন্টারঅ্যাক্টিভ সেটিংস গ্লোবালি প্রকাশিত হয়েছে!'
          : 'Interactive experience settings published globally!',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreDefaults = () => {
    setDraft({
      ...DEFAULT_INTERACTIVE_EXPERIENCE,
      pageVisibility: { ...DEFAULT_INTERACTIVE_EXPERIENCE.pageVisibility },
    });
    showToast(
      lang === 'bn'
        ? 'ডিফল্ট সেটিংস লোড হয়েছে — প্রকাশ করতে Publish চাপুন।'
        : 'Default settings loaded — click Publish to save live.',
      'info'
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <Bot className="w-5 h-5 text-[var(--dhr-accent)]" />
            <span>
              {lang === 'bn'
                ? 'ইন্টারঅ্যাক্টিভ এক্সপেরিয়েন্স ম্যানেজার (Pip ও Glass Pill)'
                : 'Interactive Experience Manager'}
            </span>
          </h2>
          <p className="text-xs text-[var(--dhr-muted)] mt-0.5">
            {lang === 'bn'
              ? 'Pip রোবট কম্প্যানিয়ন, স্মার্ট চেকআউট ভ্যালিডেশন, পেজ দৃশ্যমানতা এবং Glass Pill মেনু নিয়ন্ত্রণ করুন।'
              : 'Control Pip Robot Companion, Glass Pill Menu, page-by-page visibility, and preview all expressions live.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="h-9 px-3.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'ডিফল্ট রিস্টোর' : 'Restore Defaults'}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handlePublish}
            className="h-9 px-4 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>
              {saving
                ? lang === 'bn'
                  ? 'প্রকাশ হচ্ছে...'
                  : 'Publishing...'
                : lang === 'bn'
                ? 'পরিবর্তন প্রকাশ করুন'
                : 'Publish Globally'}
            </span>
          </button>
        </div>
      </div>

      {/* Main Grid: Controls + Live Pip Playground */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Master Switches & Page Visibility */}
        <div className="lg:col-span-6 space-y-5">
          {/* Master Feature Switches */}
          <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--dhr-accent)]" />
              <span>{lang === 'bn' ? 'মূল সিস্টেম নিয়ন্ত্রণ' : 'Global Feature Controls'}</span>
            </h3>

            <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--dhr-surface)]/55 border border-[var(--dhr-border)] cursor-pointer">
              <div>
                <div className="text-sm font-semibold">
                  {lang === 'bn' ? 'Pip রোবট কম্প্যানিয়ন সক্রিয় রাখুন' : 'Enable Pip Robot Companion'}
                </div>
                <div className="text-xs text-[var(--dhr-muted)]">
                  {lang === 'bn'
                    ? 'চেকআউট ভ্যালিডেশন, লগইন কার্ড ও পেজ গাইড অ্যানিমেশন'
                    : 'Powers smart order validation, login eye-tracking, and confirmation delight'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={draft.pipEnabled}
                onChange={(e) => setDraft({ ...draft, pipEnabled: e.target.checked })}
                className="w-5 h-5 accent-[var(--dhr-accent)] cursor-pointer shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--dhr-surface)]/55 border border-[var(--dhr-border)] cursor-pointer">
              <div>
                <div className="text-sm font-semibold">
                  {lang === 'bn' ? 'Glass Pill মেনু অনুমোদন করুন' : 'Enable Glass Pill Menu'}
                </div>
                <div className="text-xs text-[var(--dhr-muted)]">
                  {lang === 'bn'
                    ? 'বন্ধ করলে স্বয়ংক্রিয়ভাবে Existing DHR Bazar Menu চালু থাকবে'
                    : 'When disabled, storefront safely falls back to Existing DHR Bazar Menu'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={draft.glassPillMenuEnabled}
                onChange={(e) => setDraft({ ...draft, glassPillMenuEnabled: e.target.checked })}
                className="w-5 h-5 accent-[var(--dhr-accent)] cursor-pointer shrink-0"
              />
            </label>

            <div className="space-y-1.5 pt-1">
              <label className="block text-xs font-semibold">
                {lang === 'bn' ? 'সক্রিয় মেনু ডিজাইন' : 'Active Menu Design'}
              </label>
              <select
                value={draft.activeMenuDesign}
                onChange={(e) =>
                  setDraft({ ...draft, activeMenuDesign: e.target.value as MenuDesignId })
                }
                className="w-full h-10 px-3 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-xs font-medium"
              >
                {MENU_DESIGN_CATALOG.map((m) => (
                  <option key={m.id} value={m.id}>
                    {lang === 'bn' ? m.titleBn : m.titleEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold">
                {lang === 'bn'
                  ? 'নিষ্ক্রিয় অবস্থায় ঘুমন্ত (Sleepy) হওয়ার সময়'
                  : 'Inactivity Delay Before Sleepy Expression'}
              </label>
              <select
                value={draft.idleSleepSeconds}
                onChange={(e) => setDraft({ ...draft, idleSleepSeconds: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-xs font-medium"
              >
                <option value={15}>15 seconds</option>
                <option value={26}>26 seconds (Default)</option>
                <option value={45}>45 seconds</option>
                <option value={60}>60 seconds</option>
              </select>
            </div>
          </div>

          {/* Per-Page Visibility Controls */}
          <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-[var(--dhr-accent)]" />
              <span>
                {lang === 'bn' ? 'পেজ অনুযায়ী Pip দৃশ্যমানতা' : 'Per-Page Pip Visibility'}
              </span>
            </h3>
            <p className="text-xs text-[var(--dhr-muted)]">
              {lang === 'bn'
                ? 'কোন কোন পেজে Pip প্রদর্শিত হবে তা নির্ধারণ করুন।'
                : 'Choose individually which storefront experiences display the Pip companion.'}
            </p>
            <div className="divide-y divide-[var(--dhr-border)]">
              {PAGE_TOGGLES.map((item) => {
                const checked = Boolean(draft.pageVisibility[item.key]);
                return (
                  <label
                    key={item.key}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs font-semibold cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <CheckCircle2
                        className={`w-4 h-4 ${
                          checked ? 'text-emerald-600' : 'text-slate-300'
                        }`}
                      />
                      <span>{lang === 'bn' ? item.labelBn : item.labelEn}</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pageVisibility: {
                            ...draft.pageVisibility,
                            [item.key]: e.target.checked,
                          },
                        })
                      }
                      className="w-4 h-4 accent-[var(--dhr-accent)] cursor-pointer"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Live Pip Expression & Validation Playground */}
        <div className="lg:col-span-6 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--dhr-border)] bg-[var(--dhr-surface)]/55 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Eye className="w-4 h-4 text-[var(--dhr-accent)]" />
              <span>
                {lang === 'bn'
                  ? 'Pip অ্যানিমেশন ও এক্সপ্রেশন প্রিভিউ স্টুডিও'
                  : 'Pip Animation & Expression Studio'}
              </span>
            </div>
            <span className="text-[11px] font-mono-tabular text-[var(--dhr-muted)]">
              21 × 15 LED Matrix
            </span>
          </div>

          <div className="p-6 bg-gradient-to-b from-[#EFF6FF] via-[#F8FAFC] to-white flex flex-col items-center justify-center min-h-[250px] border-b border-[var(--dhr-border)]">
            <PipRobotCompanion
              expression={previewExpr}
              headMotion={previewMotion}
              motionNonce={previewNonce}
              size="lg"
              autoCycle={previewExpr === 'idle'}
              trackCursor
              statusMessage={
                previewMsg ||
                (lang === 'bn'
                  ? `সক্রিয় এক্সপ্রেশন: ${previewExpr} (কার্সার নাড়িয়ে দেখুন)`
                  : `Expression: ${previewExpr} (move cursor to test tracking)`)
              }
              statusTone={previewTone}
            />
          </div>

          <div className="p-5 space-y-4">
            {/* Quick Scenario Previews */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--dhr-muted)]">
                {lang === 'bn' ? 'দৃশ্যকল্প প্রিভিউ (Scenarios)' : 'Scenario Previews'}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    triggerPreviewExpression(
                      'idle',
                      'none',
                      lang === 'bn' ? '১৪-সেকেন্ড অটো লুপ চালু' : '14s automated idle cycle running',
                      'neutral'
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-[#EFF6FF] text-[#1677FF] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#DCEBFF] cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? '১৪ সেকেন্ড লুপ' : '14s Idle Cycle'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerPreviewExpression(
                      'cross',
                      'shake',
                      lang === 'bn' ? 'মোবাইল নম্বরটি সঠিক নয়' : 'Mobile number is invalid',
                      'error'
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-semibold cursor-pointer"
                >
                  {lang === 'bn' ? 'ভুল তথ্য অ্যালার্ট' : 'Validation Error Shake'}
                </button>
                <button
                  type="button"
                  onClick={runOrderSuccessSequence}
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'অর্ডার সফলতা সিকোয়েন্স' : 'Order Success Sequence'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerPreviewExpression(
                      'shy',
                      'none',
                      lang === 'bn' ? 'পাসওয়ার্ড নিরাপদ রাখছি' : 'Shielding password entry',
                      'neutral'
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold cursor-pointer"
                >
                  {lang === 'bn' ? 'পাসওয়ার্ড Shy মোড' : 'Password Shy Mode'}
                </button>
              </div>
            </div>

            {/* All 15 Expressions Grid */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--dhr-muted)]">
                {lang === 'bn' ? 'সব ১৫টি এক্সপ্রেশন পরীক্ষা করুন' : 'All 15 Expressions'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {EXPRESSION_LIST.map((item) => {
                  const active = previewExpr === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        triggerPreviewExpression(
                          item.key,
                          item.key === 'cross' || item.key === 'confused'
                            ? 'shake'
                            : item.key === 'happy' || item.key === 'surprised'
                            ? 'nod'
                            : item.key === 'star' || item.key === 'heart' || item.key === 'love'
                            ? 'rise'
                            : 'none',
                          lang === 'bn' ? item.labelBn : item.labelEn,
                          item.key === 'cross' || item.key === 'worried'
                            ? 'error'
                            : item.key === 'happy' ||
                              item.key === 'heart' ||
                              item.key === 'love' ||
                              item.key === 'star'
                            ? 'success'
                            : 'neutral'
                        )
                      }
                      className={`px-2.5 py-2 rounded-xl border text-left text-[11px] font-semibold transition-all cursor-pointer ${
                        active
                          ? 'bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] border-transparent'
                          : 'bg-[var(--dhr-canvas)] border-[var(--dhr-border)] text-[var(--dhr-ink)] hover:bg-[var(--dhr-surface)]'
                      }`}
                    >
                      {lang === 'bn' ? item.labelBn : item.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
