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
  discardCustomizationDraftModule,
  publishCustomizationModules,
  recordAdminAuditLog,
  saveCustomizationDraftModule,
} from '../../services/firestoreService';
import {
  InteractiveExperienceSettings,
  InteractivePageKey,
  MenuDesignId,
  PipExpression,
} from '../../types';
import { PipRobotCompanion } from '../../components/PipRobotCompanion';
import { CustomizationPublishBar } from '../../components/admin/CustomizationPublishBar';

const EXPRESSION_LIST: {
  key: PipExpression;
  labelEn: string;
  labelBn: string;
}[] = [
  { key: 'idle', labelEn: 'Idle (Ready)', labelBn: 'প্রস্তুত (Idle)' },
  { key: 'greeting', labelEn: 'Welcome Greeting', labelBn: 'স্বাগতম (Greeting)' },
  { key: 'wink', labelEn: 'Playful Wink', labelBn: 'কিউট উইঙ্ক (Wink)' },
  { key: 'curious', labelEn: 'Curious Look', labelBn: 'কৌতূহলী (Curious)' },
  { key: 'looking', labelEn: 'Looking at Field', labelBn: 'ফিল্ড দেখছে (Looking)' },
  { key: 'happy', labelEn: 'Validated & Happy', labelBn: 'সঠিক ও খুশি (Happy)' },
  { key: 'excited', labelEn: 'Excited (Order Success)', labelBn: 'উচ্ছ্বসিত (Excited)' },
  { key: 'waving', labelEn: 'Waving Greeting', labelBn: 'হ্যালো! হাত নাড়ছে (Wave)' },
  { key: 'confused', labelEn: 'Missing Info (Confused)', labelBn: 'তথ্য বাকি (Confused)' },
  { key: 'sad', labelEn: 'Sad', labelBn: 'মন খারাপ (Sad)' },
  { key: 'angry', labelEn: 'Playfully Grumpy', labelBn: 'কিউট রাগী (Angry)' },
  { key: 'cross-eyed', labelEn: 'Invalid Input (Cross-Eyed)', labelBn: 'ভুল তথ্য — চোখ বাঁকা (Cross-Eyed)' },
  { key: 'covering-eyes', labelEn: 'Covering Eyes (Password)', labelBn: 'চোখ ঢাকা — পাসওয়ার্ড (Privacy)' },
  { key: 'thinking', labelEn: 'Checking / Thinking', labelBn: 'যাচাই করছে (Thinking)' },
  { key: 'loading', labelEn: 'Processing / Loading', labelBn: 'প্রসেসিং চলছে (Loading)' },
  { key: 'success', labelEn: 'Confirmed Success', labelBn: 'সফল সমাপ্তি (Success)' },
  { key: 'error', labelEn: 'Action Failed (Error)', labelBn: 'ত্রুটি / ব্যর্থ (Error)' },
  { key: 'star', labelEn: 'Star Highlight', labelBn: 'হাইলাইট (Star)' },
  { key: 'surprised', labelEn: 'Surprised', labelBn: 'বিস্মিত (Surprised)' },
  { key: 'sleepy', labelEn: 'Sleepy / Resting', labelBn: 'ঘুমন্ত / বিশ্রামে (Sleepy)' },
];

const ACTIVE_PLACEMENTS: {
  key: InteractivePageKey;
  labelEn: string;
  labelBn: string;
  descEn: string;
  descBn: string;
}[] = [
  {
    key: 'checkout',
    labelEn: 'Checkout Customer Information',
    labelBn: 'চেকআউট গ্রাহক তথ্য সেকশন (/checkout)',
    descEn: 'Pinned visibly inside the customer info card during checkout & validation.',
    descBn: 'চেকআউট ফর্মের গ্রাহক তথ্য সেকশনের ভেতরে স্থির ও স্পষ্টভাবে দৃশ্যমান থাকে।',
  },
];

export const AdminInteractiveExperiencePanel: React.FC<{
  onDirtyChange?: (dirty: boolean) => void;
}> = ({ onDirtyChange }) => {
  const { lang, settings, adminAccount, showToast } = useStore();
  const savedConfig: InteractiveExperienceSettings =
    settings.interactiveExperience || DEFAULT_INTERACTIVE_EXPERIENCE;
  const draftOverride = settings.visualDraft?.interactiveExperience;
  const hydratedConfig = draftOverride
    ? {
        ...savedConfig,
        ...draftOverride,
        pageVisibility: {
          ...savedConfig.pageVisibility,
          ...(draftOverride.pageVisibility || {}),
        },
      }
    : savedConfig;

  const [draft, setDraft] = useState<InteractiveExperienceSettings>(hydratedConfig);
  const [isDirty, setIsDirty] = useState(false);
  const dirtyRef = useRef(false);
  const [saving, setSaving] = useState(false);

  // Live Playground Preview State
  const [previewExpr, setPreviewExpr] = useState<PipExpression>('idle');
  const [previewGazeX, setPreviewGazeX] = useState(0);
  const [previewGazeY, setPreviewGazeY] = useState(0);
  const [previewMotion, setPreviewMotion] = useState<'none' | 'nod' | 'shake' | 'rise' | 'jump' | 'wave'>('none');
  const [previewNonce, setPreviewNonce] = useState(0);
  const [previewMsg, setPreviewMsg] = useState('');
  const [previewTone, setPreviewTone] = useState<'neutral' | 'error' | 'success'>('neutral');
  const seqTimersRef = useRef<number[]>([]);

  useEffect(() => {
    if (dirtyRef.current) return;
    setDraft(hydratedConfig);
    setIsDirty(false);
    onDirtyChange?.(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedConfig, draftOverride, onDirtyChange]);

  const updateDraft = (next: InteractiveExperienceSettings) => {
    setDraft(next);
    dirtyRef.current = true;
    setIsDirty(true);
    onDirtyChange?.(true);
  };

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
    tone: 'neutral' | 'error' | 'success' = 'neutral',
    gx = 0,
    gy = 0
  ) => {
    clearSeqTimers();
    setPreviewExpr(expr);
    setPreviewGazeX(gx);
    setPreviewGazeY(gy);
    setPreviewMotion(motion);
    setPreviewNonce((n) => n + 1);
    setPreviewMsg(msg);
    setPreviewTone(tone);
  };

  const runOrderSuccessSequence = () => {
    clearSeqTimers();
    triggerPreviewExpression(
      'happy',
      'nod',
      lang === 'bn' ? 'সব গ্রাহক তথ্য যাচাই সম্পন্ন ✓' : 'Customer details validated ✓',
      'success'
    );
    const t1 = window.setTimeout(() => {
      setPreviewExpr('loading');
      setPreviewMotion('rise');
      setPreviewNonce((n) => n + 1);
      setPreviewMsg(lang === 'bn' ? 'অর্ডার সার্ভারে জমা হচ্ছে...' : 'Processing order in Firestore...');
      setPreviewTone('neutral');
    }, 950);
    const t2 = window.setTimeout(() => {
      setPreviewExpr('success');
      setPreviewMotion('rise');
      setPreviewNonce((n) => n + 1);
      setPreviewMsg(lang === 'bn' ? 'অর্ডার নিশ্চিত হয়েছে!' : 'Order confirmed by server!');
      setPreviewTone('success');
    }, 2250);
    seqTimersRef.current = [t1, t2];
  };

  const handleSaveDraft = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const nextExp: InteractiveExperienceSettings = {
        ...draft,
        pageVisibility: {
          homepage: false,
          productPages: false,
          cart: false,
          checkout: Boolean(draft.pageVisibility.checkout),
          orderConfirmation: false,
        },
        updatedAtIso: new Date().toISOString(),
      };
      await saveCustomizationDraftModule('interactiveExperience', nextExp, settings.visualDraft);
      dirtyRef.current = false;
      setIsDirty(false);
      onDirtyChange?.(false);
      showToast(
        lang === 'bn'
          ? 'ইন্টারঅ্যাক্টিভ সেটিংস ড্রাফটে সেভ হয়েছে (লাইভ নয়)।'
          : 'Interactive settings saved to draft.',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save draft', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardDraft = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await discardCustomizationDraftModule('interactiveExperience', settings.visualDraft);
      dirtyRef.current = false;
      setIsDirty(false);
      setDraft(savedConfig);
      onDirtyChange?.(false);
      showToast(
        lang === 'bn'
          ? 'ড্রাফট বাতিল করে লাইভ সেটিংস ফিরিয়ে আনা হয়েছে।'
          : 'Draft discarded and restored live settings.',
        'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to discard draft', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const nextExp: InteractiveExperienceSettings = {
        ...draft,
        pageVisibility: {
          homepage: false,
          productPages: false,
          cart: false,
          checkout: Boolean(draft.pageVisibility.checkout),
          orderConfirmation: false,
        },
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

      await publishCustomizationModules({
        updates: {
          interactiveExperience: nextExp,
          ...(nextMenu ? { menuDesign: nextMenu } : {}),
        },
        clearDraftKeys: ['interactiveExperience', 'menuDesign'],
        currentSettings: settings,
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

      dirtyRef.current = false;
      setIsDirty(false);
      onDirtyChange?.(false);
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
    updateDraft({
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

      <CustomizationPublishBar
        lang={lang}
        isDirty={isDirty}
        hasSavedDraft={Boolean(draftOverride)}
        publishMeta={settings.publishMeta}
        busy={saving}
        previewPath="/checkout"
        onSaveDraft={handleSaveDraft}
        onDiscardDraft={handleDiscardDraft}
        onPublishLive={handlePublish}
      />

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
                onChange={(e) => updateDraft({ ...draft, pipEnabled: e.target.checked })}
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
                onChange={(e) => updateDraft({ ...draft, glassPillMenuEnabled: e.target.checked })}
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
                  updateDraft({ ...draft, activeMenuDesign: e.target.value as MenuDesignId })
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
          </div>

          {/* Dedicated Context Visibility */}
          <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-[var(--dhr-accent)]" />
              <span>
                {lang === 'bn' ? 'Pip প্রদর্শন স্থান (শুধুমাত্র নির্ধারিত ২টি ক্ষেত্র)' : 'Pip Active Placement Scope'}
              </span>
            </h3>
            <p className="text-xs text-[var(--dhr-muted)]">
              {lang === 'bn'
                ? 'Pip শুধুমাত্র গ্রাহক লগইন/সাইনআপ এবং চেকআউট গ্রাহক তথ্য ফর্মে প্রদর্শিত হয় — হোমপেজ বা ব্রাউজিং পেজে ভাসমান অবস্থায় দেখানো হয় না।'
                : 'Pip appears exclusively in Customer Login/Signup and Checkout Order Info — never floating globally on Homepage or browsing pages.'}
            </p>
            <div className="divide-y divide-[var(--dhr-border)]">
              <div className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold flex items-center gap-2">
                    <CheckCircle2 className={`w-4 h-4 ${draft.pipEnabled ? 'text-emerald-600' : 'text-slate-300'}`} />
                    <span>{lang === 'bn' ? 'লগইন ও সাইনআপ (/account)' : 'Customer Login & Signup (/account)'}</span>
                  </div>
                  <p className="text-[11px] text-[var(--dhr-muted)] pl-6 mt-0.5">
                    {lang === 'bn'
                      ? 'মাস্টার সুইচ চালু থাকলে ফর্মের ভেতর ইভেন্ট-ভিত্তিক প্রতিক্রিয়া দেয়।'
                      : 'Active inline inside auth cards when Pip Companion is enabled.'}
                  </p>
                </div>
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  {draft.pipEnabled ? (lang === 'bn' ? 'সক্রিয়' : 'Active') : (lang === 'bn' ? 'বন্ধ' : 'Off')}
                </span>
              </div>

              {ACTIVE_PLACEMENTS.map((item) => {
                const checked = Boolean(draft.pageVisibility[item.key]);
                return (
                  <label
                    key={item.key}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs font-semibold cursor-pointer"
                  >
                    <div>
                      <span className="flex items-center gap-2">
                        <CheckCircle2
                          className={`w-4 h-4 ${
                            checked ? 'text-emerald-600' : 'text-slate-300'
                          }`}
                        />
                        <span>{lang === 'bn' ? item.labelBn : item.labelEn}</span>
                      </span>
                      <p className="text-[11px] font-normal text-[var(--dhr-muted)] pl-6 mt-0.5">
                        {lang === 'bn' ? item.descBn : item.descEn}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        updateDraft({
                          ...draft,
                          pageVisibility: {
                            ...draft.pageVisibility,
                            [item.key]: e.target.checked,
                          },
                        })
                      }
                      className="w-4 h-4 accent-[var(--dhr-accent)] cursor-pointer shrink-0"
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
              3D Vector OLED
            </span>
          </div>

          <div className="p-6 bg-gradient-to-b from-[#EFF6FF] via-[#F8FAFC] to-white flex flex-col items-center justify-center min-h-[240px] border-b border-[var(--dhr-border)]">
            <PipRobotCompanion
              expression={previewExpr}
              gazeX={previewGazeX}
              gazeY={previewGazeY}
              headMotion={previewMotion}
              motionNonce={previewNonce}
              size="lg"
              className="flex-col text-center"
              statusMessage={
                previewMsg ||
                (lang === 'bn'
                  ? `সক্রিয় এক্সপ্রেশন: ${previewExpr}`
                  : `Expression: ${previewExpr}`)
              }
              statusTone={previewTone}
            />
          </div>

          <div className="p-5 space-y-4">
            {/* Quick Event Scenario Previews */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--dhr-muted)]">
                {lang === 'bn' ? 'ইভেন্ট-ভিত্তিক দৃশ্যকল্প (Event Scenarios)' : 'Event Scenario Previews'}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    triggerPreviewExpression(
                      'looking',
                      'none',
                      lang === 'bn' ? 'সক্রিয় ইনপুট ফিল্ডের দিকে তাকিয়ে আছে' : 'Looking toward active input field',
                      'neutral',
                      0.65,
                      0.5
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-[#EFF6FF] text-[#1677FF] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#DCEBFF] cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'ইনপুট গেজ (Looking)' : 'Field Focus Gaze'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerPreviewExpression(
                      'cross-eyed',
                      'shake',
                      lang === 'bn' ? 'মোবাইল নম্বরটি সঠিক নয় (সংশোধন না হওয়া পর্যন্ত)' : 'Invalid phone — eyes stay crossed until fixed',
                      'error'
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-semibold cursor-pointer"
                >
                  {lang === 'bn' ? 'ভুল তথ্য — চোখ বাঁকা' : 'Invalid Field (Cross-Eyed)'}
                </button>
                <button
                  type="button"
                  onClick={runOrderSuccessSequence}
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'ভ্যালিড → লোডিং → সফল' : 'Validated → Loading → Success'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerPreviewExpression(
                      'covering-eyes',
                      'none',
                      lang === 'bn' ? 'পাসওয়ার্ড লেখার সময় চোখ ঢেকে রাখা' : 'Covering eyes during password entry',
                      'neutral'
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold cursor-pointer"
                >
                  {lang === 'bn' ? 'পাসওয়ার্ড চোখ ঢাকা' : 'Covering Eyes Mode'}
                </button>
              </div>
            </div>

            {/* Expressions Grid */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--dhr-muted)]">
                {lang === 'bn' ? 'সব এক্সপ্রেশন পরীক্ষা করুন' : 'Inspect All Expressions'}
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
                          item.key === 'cross-eyed' || item.key === 'confused' || item.key === 'error'
                            ? 'shake'
                            : item.key === 'happy' || item.key === 'surprised'
                            ? 'nod'
                            : item.key === 'star' || item.key === 'success'
                            ? 'rise'
                            : 'none',
                          lang === 'bn' ? item.labelBn : item.labelEn,
                          item.key === 'cross-eyed' || item.key === 'error'
                            ? 'error'
                            : item.key === 'happy' || item.key === 'success' || item.key === 'star'
                            ? 'success'
                            : 'neutral',
                          item.key === 'looking' ? 0.55 : 0,
                          item.key === 'looking' ? 0.45 : 0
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
