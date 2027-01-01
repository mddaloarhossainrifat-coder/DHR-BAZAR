import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  LayoutTemplate,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { STOREFRONT_THEMES, StorefrontThemeMeta, getStorefrontThemeMeta } from '../../data/storefrontThemes';
import { saveSettingsSectionAdmin } from '../../services/firestoreService';
import { StorefrontThemeId } from '../../types';

const ThemeWireframePreview: React.FC<{ id: StorefrontThemeId }> = ({ id }) => {
  if (id === 'marketplace') {
    return (
      <div className="w-full h-40 rounded-lg border border-slate-200 bg-slate-50 p-2.5 flex flex-col gap-1.5 overflow-hidden select-none">
        {/* Utility strip */}
        <div className="h-2 rounded-xs bg-slate-200 w-full flex items-center justify-end gap-1 px-1">
          <span className="w-4 h-1 bg-slate-400 rounded-xs" />
          <span className="w-3 h-1 bg-slate-400 rounded-xs" />
        </div>
        {/* Search-first header */}
        <div className="h-5 rounded-xs bg-white border border-slate-200 px-1.5 flex items-center gap-1.5">
          <span className="w-7 h-2.5 rounded-xs bg-slate-800 shrink-0" />
          <span className="flex-1 h-3 rounded-xs bg-slate-100 border border-orange-400 flex items-center justify-end pr-0.5">
            <span className="w-3 h-2 rounded-xs bg-[#F85606]" />
          </span>
          <span className="w-2.5 h-2.5 rounded-full bg-slate-300 shrink-0" />
          <span className="w-2.5 h-2.5 rounded-full bg-orange-200 shrink-0" />
        </div>
        {/* Category rail + Hero banner + Deal card */}
        <div className="grid grid-cols-12 gap-1.5 h-14">
          <div className="col-span-3 rounded-xs bg-white border border-slate-200 p-1 flex flex-col justify-between">
            <span className="h-1 bg-slate-300 rounded-xs w-4/5" />
            <span className="h-1 bg-slate-200 rounded-xs w-3/5" />
            <span className="h-1 bg-slate-300 rounded-xs w-full" />
            <span className="h-1 bg-slate-200 rounded-xs w-2/3" />
            <span className="h-1 bg-slate-300 rounded-xs w-4/5" />
          </div>
          <div className="col-span-7 rounded-xs bg-gradient-to-r from-[#F85606] to-amber-500 p-2 flex flex-col justify-end">
            <span className="h-1.5 bg-white/90 rounded-xs w-1/2 mb-1" />
            <span className="h-1 bg-white/60 rounded-xs w-1/3" />
          </div>
          <div className="col-span-2 rounded-xs bg-orange-50 border border-orange-200 p-1 flex flex-col justify-between">
            <span className="h-2 rounded-xs bg-orange-300 w-full" />
            <span className="h-1 rounded-xs bg-orange-200 w-3/4" />
            <span className="h-2 rounded-xs bg-[#F85606] w-full" />
          </div>
        </div>
        {/* Flash Sale Strip */}
        <div className="h-3 rounded-xs bg-white border border-orange-200 px-1.5 flex items-center justify-between">
          <span className="h-1.5 w-10 rounded-xs bg-[#F85606]" />
          <div className="flex items-center gap-0.5">
            <span className="w-2.5 h-2 rounded-xs bg-slate-900" />
            <span className="w-2.5 h-2 rounded-xs bg-slate-900" />
          </div>
        </div>
        {/* 5-column dense marketplace grid */}
        <div className="grid grid-cols-5 gap-1 flex-1 min-h-0">
          {[0, 1, 2, 3, 4].map((n) => (
            <div key={n} className="rounded-xs bg-white border border-slate-200 p-0.5 flex flex-col gap-0.5">
              <div className="flex-1 rounded-[1px] bg-slate-200 relative">
                {n % 2 === 0 && (
                  <span className="absolute top-0.5 left-0.5 w-2 h-1 rounded-xs bg-[#F85606]" />
                )}
              </div>
              <span className="h-1 bg-orange-400 rounded-xs w-3/4" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (id === 'premium') {
    return (
      <div className="w-full h-40 rounded-lg border border-stone-200 bg-[#FAF9F7] p-2.5 flex flex-col gap-2 overflow-hidden select-none">
        {/* Minimal centered flagship bar */}
        <div className="h-4 border-b border-stone-300/80 flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-1 bg-stone-400 rounded-xs" />
            <span className="w-4 h-1 bg-stone-400 rounded-xs" />
          </div>
          <span className="w-8 h-1.5 bg-stone-900 rounded-xs" />
          <div className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-stone-500" />
            <span className="w-1.5 h-1.5 rounded-full bg-stone-900" />
          </div>
        </div>
        {/* Editorial Split Hero */}
        <div className="grid grid-cols-12 gap-1.5 h-16 border-b border-stone-200 pb-1.5">
          <div className="col-span-5 flex flex-col justify-center gap-1 pr-1">
            <span className="h-1 w-8 bg-stone-300" />
            <span className="h-2 w-full bg-stone-900" />
            <span className="h-2 w-4/5 bg-stone-900" />
            <span className="h-2.5 w-10 bg-stone-900 mt-0.5" />
          </div>
          <div className="col-span-7 bg-gradient-to-br from-stone-300 via-stone-400 to-stone-500" />
        </div>
        {/* Spacious 3-col gallery */}
        <div className="grid grid-cols-3 gap-2 flex-1 min-h-0 pt-0.5">
          {[0, 1, 2].map((n) => (
            <div key={n} className="flex flex-col gap-1">
              <div className="flex-1 bg-stone-200/90" />
              <span className="h-1 w-2/3 bg-stone-400" />
              <span className="h-1 w-1/3 bg-stone-800" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-40 rounded-lg border border-slate-200 bg-white p-2.5 flex flex-col gap-1.5 overflow-hidden select-none">
      {/* Classic Header */}
      <div className="h-5 rounded-md bg-slate-100 border border-slate-200 px-1.5 flex items-center justify-between gap-1.5">
        <span className="w-8 h-2.5 rounded-xs bg-slate-900 shrink-0" />
        <div className="flex items-center gap-1">
          <span className="w-5 h-1.5 rounded-xs bg-slate-400" />
          <span className="w-5 h-1.5 rounded-xs bg-slate-400" />
          <span className="w-5 h-1.5 rounded-xs bg-slate-400" />
        </div>
        <div className="flex items-center gap-1">
          <span className="w-3 h-3 rounded-full bg-slate-300" />
          <span className="w-3 h-3 rounded-full bg-slate-900" />
        </div>
      </div>
      {/* Classic Full-Width Rounded Hero */}
      <div className="h-14 rounded-lg bg-gradient-to-r from-slate-800 via-slate-700 to-slate-600 p-2.5 flex flex-col justify-end">
        <span className="h-2 w-2/5 rounded-xs bg-white/90 mb-1" />
        <span className="h-1.5 w-1/4 rounded-xs bg-white/50" />
      </div>
      {/* Category Pills Row */}
      <div className="grid grid-cols-6 gap-1">
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <div key={n} className="h-3 rounded-md bg-slate-100 border border-slate-200" />
        ))}
      </div>
      {/* Classic 4-col Rounded Cards */}
      <div className="grid grid-cols-4 gap-1.5 flex-1 min-h-0">
        {[0, 1, 2, 3].map((n) => (
          <div key={n} className="rounded-md bg-white border border-slate-200 p-1 flex flex-col gap-0.5">
            <div className="flex-1 rounded-xs bg-slate-200" />
            <span className="h-1 bg-slate-400 rounded-xs w-4/5" />
            <span className="h-1 bg-slate-900 rounded-xs w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
};

interface AdminAppearanceThemesPanelProps {
  onDirtyChange?: (dirty: boolean) => void;
}

export const AdminAppearanceThemesPanel: React.FC<AdminAppearanceThemesPanelProps> = ({
  onDirtyChange,
}) => {
  const {
    lang,
    navigate,
    adminAccount,
    storefrontTheme,
    previewStorefrontTheme,
    setPreviewStorefrontTheme,
    showToast,
  } = useStore();

  const activeThemeId: StorefrontThemeId = storefrontTheme.activeTheme || 'classic';
  const previousThemeId: StorefrontThemeId = storefrontTheme.previousTheme || 'classic';

  const [pendingThemeId, setPendingThemeId] = useState<StorefrontThemeId | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{ id: StorefrontThemeId; isRestore?: boolean } | null>(
    null
  );
  const [saving, setSaving] = useState(false);

  const activeMeta = useMemo(() => getStorefrontThemeMeta(activeThemeId), [activeThemeId]);
  const previousMeta = useMemo(() => getStorefrontThemeMeta(previousThemeId), [previousThemeId]);
  const hasPendingChange = pendingThemeId !== null && pendingThemeId !== activeThemeId;

  const setPending = (next: StorefrontThemeId | null) => {
    setPendingThemeId(next);
    onDirtyChange?.(next !== null && next !== activeThemeId);
  };

  const handlePreview = (id: StorefrontThemeId) => {
    setPreviewStorefrontTheme(id);
    showToast(
      lang === 'bn'
        ? `প্রিভিউ মোড চালু: ${getStorefrontThemeMeta(id).nameBn}`
        : `Previewing ${getStorefrontThemeMeta(id).nameEn}`,
      'info'
    );
  };

  const handleCancelChanges = () => {
    setPending(null);
    setPreviewStorefrontTheme(null);
    showToast(
      lang === 'bn' ? 'অসংরক্ষিত পরিবর্তন বাতিল করা হয়েছে' : 'Pending changes discarded',
      'info'
    );
  };

  const handleConfirmApply = async () => {
    if (!confirmTarget) return;
    const targetId = confirmTarget.id;
    if (targetId === activeThemeId) {
      setConfirmTarget(null);
      return;
    }

    setSaving(true);
    try {
      await saveSettingsSectionAdmin('storefrontTheme', {
        activeTheme: targetId,
        previousTheme: activeThemeId,
        updatedAtIso: new Date().toISOString(),
        updatedBy: adminAccount?.name || adminAccount?.email || 'Admin',
      });
      setPreviewStorefrontTheme(null);
      setPending(null);
      setConfirmTarget(null);
      const targetMeta = getStorefrontThemeMeta(targetId);
      showToast(
        lang === 'bn'
          ? `ওয়েবসাইট সফলভাবে "${targetMeta.nameBn}" থিমে আপডেট হয়েছে`
          : `Storefront switched to ${targetMeta.nameEn}`,
        'success'
      );
    } catch {
      showToast(
        lang === 'bn'
          ? 'থিম সংরক্ষণ করা যায়নি — পুনরায় চেষ্টা করুন'
          : 'Failed to save theme. Please try again.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const updatedLabel = useMemo(() => {
    if (!storefrontTheme.updatedAtIso) return '';
    try {
      return new Date(storefrontTheme.updatedAtIso).toLocaleString(
        lang === 'bn' ? 'bn-BD' : 'en-GB',
        { dateStyle: 'medium', timeStyle: 'short' }
      );
    } catch {
      return '';
    }
  }, [storefrontTheme.updatedAtIso, lang]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-[var(--dhr-accent)]/10 text-[var(--dhr-accent)] flex items-center justify-center shrink-0">
              <LayoutTemplate className="w-5 h-5" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[var(--dhr-ink)]">
              {lang === 'bn' ? 'অ্যাপিয়ারেন্স ও থিম সেটিংস' : 'Appearance & Theme Settings'}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[var(--dhr-muted)] max-w-2xl">
            {lang === 'bn'
              ? 'তিনটি সম্পূর্ণ ভিন্ন স্টোরফ্রন্ট ডিজাইনের যেকোনো একটি লাইভ চালু করুন। আপনার পণ্য, অর্ডার, গ্রাহক অ্যাকাউন্ট, ভাষা এবং ফন্ট সেটিংস সম্পূর্ণ অপরিবর্তিত থাকবে।'
              : 'Switch the live DHR Bazar storefront between three distinct designs. Products, orders, customer accounts, language settings, and system fonts remain untouched.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setPreviewStorefrontTheme(null);
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] hover:bg-[var(--dhr-canvas)] text-xs font-semibold text-[var(--dhr-ink)] cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'সক্রিয় থিম দেখুন' : 'View Active Theme'}</span>
          </button>

          {previousThemeId !== activeThemeId && (
            <button
              type="button"
              onClick={() => setConfirmTarget({ id: previousThemeId, isRestore: true })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] hover:bg-[var(--dhr-surface)] text-xs font-semibold text-[var(--dhr-ink)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn'
                  ? `পূর্বের থিমে ফিরুন (${previousMeta.nameBn})`
                  : `Restore ${previousMeta.nameEn}`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Live Preview Status Bar */}
      {previewStorefrontTheme && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-900"
        >
          <div className="flex items-start sm:items-center gap-2.5 text-xs sm:text-sm">
            <Eye className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0 text-amber-700" />
            <span>
              {lang === 'bn' ? (
                <>
                  আপনি এখন <strong>{getStorefrontThemeMeta(previewStorefrontTheme).nameBn}</strong> প্রিভিউ করছেন।
                  সাধারণ ভিজিটররা এখনো <strong>{activeMeta.nameBn}</strong> দেখছেন।
                </>
              ) : (
                <>
                  Local preview active for{' '}
                  <strong>{getStorefrontThemeMeta(previewStorefrontTheme).nameEn}</strong>. Visitors still
                  see <strong>{activeMeta.nameEn}</strong> until you apply.
                </>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 cursor-pointer"
            >
              {lang === 'bn' ? 'প্রিভিউ ওপেন করুন' : 'Open Storefront'}
            </button>
            <button
              type="button"
              onClick={() => setPreviewStorefrontTheme(null)}
              className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-amber-900 text-xs font-semibold hover:bg-amber-100 cursor-pointer"
            >
              {lang === 'bn' ? 'প্রিভিউ বন্ধ' : 'Exit Preview'}
            </button>
          </div>
        </div>
      )}

      {/* Active Theme Summary & Font/Language Safeguard Note */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-wider text-[var(--dhr-muted)] font-semibold">
              {lang === 'bn' ? 'বর্তমান লাইভ থিম' : 'Current Active Theme'}
            </div>
            <div className="text-sm sm:text-base font-bold text-[var(--dhr-ink)] flex items-center gap-2 mt-0.5">
              <span>{lang === 'bn' ? activeMeta.nameBn : activeMeta.nameEn}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-semibold px-2 py-0.5">
                <CheckCircle2 className="w-3 h-3" />
                {lang === 'bn' ? 'লাইভ' : 'Live'}
              </span>
            </div>
            {updatedLabel && (
              <div className="text-[11px] text-[var(--dhr-muted)] mt-0.5">
                {lang === 'bn' ? 'সর্বশেষ আপডেট:' : 'Last updated:'} {updatedLabel}
                {storefrontTheme.updatedBy ? ` · ${storefrontTheme.updatedBy}` : ''}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3.5 flex items-start gap-2.5 text-emerald-950">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
          <div className="text-xs leading-relaxed">
            <strong className="font-semibold">
              {lang === 'bn' ? 'ফন্ট ও ভাষা সুরক্ষিত:' : 'Typography & Language Preserved:'}
            </strong>{' '}
            {lang === 'bn'
              ? 'তিনটি থিমেই বাংলা/ইংরেজি ভাষা নির্বাচন এবং ডিভাইসের নিজস্ব সিস্টেম ফন্ট অপরিবর্তিত থাকে। Classic DHR স্থায়ী ফলব্যাক হিসেবে সংরক্ষিত।'
              : 'All three themes inherit your device system fonts and BN/EN language switcher verbatim. Classic DHR stays permanently protected as fallback.'}
          </div>
        </div>
      </div>

      {/* Three Theme Visual Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {STOREFRONT_THEMES.map((meta: StorefrontThemeMeta) => {
          const isActive = activeThemeId === meta.id;
          const isSelected = pendingThemeId === meta.id;
          const isPreviewing = previewStorefrontTheme === meta.id;

          return (
            <div
              key={meta.id}
              className={`rounded-2xl border bg-[var(--dhr-card)] p-4 sm:p-5 flex flex-col gap-4 transition-all ${
                isSelected
                  ? 'border-[var(--dhr-accent)] ring-2 ring-[var(--dhr-accent)]/20 shadow-md'
                  : isActive
                  ? 'border-emerald-500/70 shadow-sm'
                  : 'border-[var(--dhr-border)] hover:border-[var(--dhr-ink)]/30'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--dhr-muted)]">
                    <span className="font-mono-tabular">THEME {meta.number}</span>
                    {meta.isPermanentFallback && (
                      <span className="inline-flex items-center gap-0.5 text-slate-600">
                        <Lock className="w-3 h-3" />
                        <span>{lang === 'bn' ? 'ফলব্যাক' : 'Fallback'}</span>
                      </span>
                    )}
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-[var(--dhr-ink)] mt-0.5">
                    {lang === 'bn' ? meta.nameBn : meta.nameEn}
                  </h3>
                  <p className="text-xs text-[var(--dhr-muted)]">
                    {lang === 'bn' ? meta.taglineBn : meta.taglineEn}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  {isActive && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2.5 py-0.5">
                      <Check className="w-3 h-3" />
                      {lang === 'bn' ? 'সক্রিয়' : 'Active'}
                    </span>
                  )}
                  {isSelected && !isActive && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold px-2.5 py-0.5">
                      <Sparkles className="w-3 h-3" />
                      {lang === 'bn' ? 'নির্বাচিত' : 'Selected'}
                    </span>
                  )}
                  {isPreviewing && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold px-2.5 py-0.5">
                      <Eye className="w-3 h-3" />
                      {lang === 'bn' ? 'প্রিভিউ' : 'Preview'}
                    </span>
                  )}
                </div>
              </div>

              <ThemeWireframePreview id={meta.id} />

              <p className="text-xs text-[var(--dhr-muted)] leading-relaxed">
                {lang === 'bn' ? meta.descriptionBn : meta.descriptionEn}
              </p>

              <ul className="space-y-1.5 text-xs text-[var(--dhr-ink)] flex-1">
                {(lang === 'bn' ? meta.highlightsBn : meta.highlightsEn).map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2 border-t border-[var(--dhr-border)] grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handlePreview(meta.id)}
                  className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] hover:bg-[var(--dhr-canvas)] text-xs font-semibold text-[var(--dhr-ink)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'প্রিভিউ' : 'Preview Theme'}</span>
                </button>

                {isActive ? (
                  <button
                    type="button"
                    disabled
                    className="h-9 px-3 rounded-xl bg-emerald-600/15 text-emerald-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-default"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'বর্তমানে চালু' : 'Currently Live'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPending(meta.id)}
                    className={`h-9 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                        : 'bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] hover:opacity-90'
                    }`}
                  >
                    <span>
                      {isSelected
                        ? lang === 'bn'
                          ? 'নির্বাচিত হয়েছে'
                          : 'Selected'
                        : lang === 'bn'
                        ? 'নির্বাচন করুন'
                        : 'Select Theme'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Pending Action Bar */}
      {(hasPendingChange || previewStorefrontTheme) && (
        <div className="sticky bottom-4 z-20 rounded-2xl border border-[var(--dhr-border)] bg-[var(--dhr-card)]/95 backdrop-blur-md shadow-lg px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-[var(--dhr-ink)]">
            {hasPendingChange ? (
              lang === 'bn' ? (
                <>
                  পরবর্তী লাইভ থিম হিসেবে নির্বাচিত:{' '}
                  <strong>{getStorefrontThemeMeta(pendingThemeId!).nameBn}</strong>
                </>
              ) : (
                <>
                  Ready to switch storefront to{' '}
                  <strong>{getStorefrontThemeMeta(pendingThemeId!).nameEn}</strong>
                </>
              )
            ) : lang === 'bn' ? (
              'প্রিভিউ মোড চালু আছে — এখনো কোনো পরিবর্তন সংরক্ষিত হয়নি।'
            ) : (
              'Preview mode is active — no live changes saved yet.'
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCancelChanges}
              className="px-4 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] hover:bg-[var(--dhr-canvas)] text-xs font-semibold text-[var(--dhr-ink)] cursor-pointer"
            >
              {lang === 'bn' ? 'বাতিল করুন' : 'Cancel Changes'}
            </button>
            {hasPendingChange && (
              <button
                type="button"
                onClick={() => setConfirmTarget({ id: pendingThemeId! })}
                className="px-4 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] hover:opacity-90 text-xs font-semibold cursor-pointer"
              >
                {lang === 'bn' ? 'থিম প্রয়োগ করুন' : 'Apply Theme'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Explicit Confirmation Modal */}
      {confirmTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-[var(--dhr-ink)]">
                  {confirmTarget.isRestore
                    ? lang === 'bn'
                      ? 'পূর্বের থিম পুনরুদ্ধার নিশ্চিত করুন'
                      : 'Restore Previous Theme?'
                    : lang === 'bn'
                    ? 'লাইভ থিম পরিবর্তন নিশ্চিত করুন'
                    : 'Confirm Storefront Theme Change'}
                </h3>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmTarget(null)}
                aria-label="Close"
                className="p-1 text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] p-3.5 text-xs sm:text-sm space-y-1.5 text-[var(--dhr-ink)]">
              <p>
                {lang === 'bn' ? (
                  <>
                    আপনি <strong>{activeMeta.nameBn}</strong> থেকে{' '}
                    <strong>{getStorefrontThemeMeta(confirmTarget.id).nameBn}</strong> থিমে পরিবর্তন করতে
                    যাচ্ছেন।
                  </>
                ) : (
                  <>
                    Switch live storefront from <strong>{activeMeta.nameEn}</strong> to{' '}
                    <strong>{getStorefrontThemeMeta(confirmTarget.id).nameEn}</strong>?
                  </>
                )}
              </p>
              <p className="text-xs text-[var(--dhr-muted)]">
                {lang === 'bn'
                  ? 'এটি সকল ডিভাইস ও ভিজিটরের জন্য তাৎক্ষণিকভাবে কার্যকর হবে। কোনো পণ্য, অর্ডার, ভাষা বা ফন্ট পরিবর্তিত হবে না।'
                  : 'All visitors across mobile and desktop will see the updated design immediately. Products, orders, language, and system fonts remain unchanged.'}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmTarget(null)}
                className="px-4 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-xs font-semibold text-[var(--dhr-ink)] cursor-pointer disabled:opacity-50"
              >
                {lang === 'bn' ? 'না, বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleConfirmApply}
                className="px-4 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                {saving
                  ? lang === 'bn'
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Applying...'
                  : confirmTarget.isRestore
                  ? lang === 'bn'
                    ? 'পুনরুদ্ধার করুন'
                    : 'Confirm Restore'
                  : lang === 'bn'
                  ? 'হ্যাঁ, থিম চালু করুন'
                  : 'Confirm & Apply'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
