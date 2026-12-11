import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  History,
  Layers,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  DEFAULT_INTERACTIVE_EXPERIENCE,
  DEFAULT_MENU_DESIGN,
  MENU_DESIGN_CATALOG,
} from '../../data/initialData';
import {
  discardCustomizationDraftModule,
  publishCustomizationModules,
  recordAdminAuditLog,
  saveCustomizationDraftModule,
} from '../../services/firestoreService';
import { MenuDesignHistoryEntry, MenuDesignId, MenuDesignSettings } from '../../types';
import { GlassPillMenu } from '../../components/GlassPillMenu';
import { BrandLogo } from '../../components/BrandLogo';
import { CustomizationPublishBar } from '../../components/admin/CustomizationPublishBar';

export const AdminMenuDesignPanel: React.FC<{
  onDirtyChange?: (dirty: boolean) => void;
}> = ({ onDirtyChange }) => {
  const { lang, settings, adminAccount, showToast } = useStore();
  const currentMenuDesign: MenuDesignSettings = settings.menuDesign || DEFAULT_MENU_DESIGN;
  const draftMenuDesign = settings.visualDraft?.menuDesign;
  const currentInteractive = settings.interactiveExperience || DEFAULT_INTERACTIVE_EXPERIENCE;

  const [selectedId, setSelectedId] = useState<MenuDesignId>(
    draftMenuDesign?.activeDesignId || currentMenuDesign.activeDesignId
  );
  const [isDirty, setIsDirty] = useState(false);
  const dirtyRef = useRef(false);
  const [saving, setSaving] = useState(false);

  const effectiveSyncedId = draftMenuDesign?.activeDesignId || currentMenuDesign.activeDesignId;

  useEffect(() => {
    if (dirtyRef.current) return;
    setSelectedId(effectiveSyncedId);
    setIsDirty(false);
    onDirtyChange?.(false);
  }, [effectiveSyncedId, onDirtyChange]);

  const selectDesignId = (id: MenuDesignId) => {
    setSelectedId(id);
    const changed = id !== effectiveSyncedId;
    dirtyRef.current = changed;
    setIsDirty(changed);
    onDirtyChange?.(changed);
  };

  const selectedCatalog = useMemo(
    () => MENU_DESIGN_CATALOG.find((c) => c.id === selectedId) || MENU_DESIGN_CATALOG[0],
    [selectedId]
  );

  const activeCatalog = useMemo(
    () =>
      MENU_DESIGN_CATALOG.find((c) => c.id === currentMenuDesign.activeDesignId) ||
      MENU_DESIGN_CATALOG[0],
    [currentMenuDesign.activeDesignId]
  );

  const handleSaveDraft = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const nextDraft: MenuDesignSettings = {
        ...currentMenuDesign,
        activeDesignId: selectedId,
        updatedAtIso: nowIso,
      };
      await saveCustomizationDraftModule('menuDesign', nextDraft, settings.visualDraft);
      dirtyRef.current = false;
      setIsDirty(false);
      onDirtyChange?.(false);
      showToast(
        lang === 'bn'
          ? 'মেনু ডিজাইন ড্রাফটে সেভ হয়েছে (লাইভ নয়)।'
          : 'Menu design saved to draft (not published yet).',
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
      await discardCustomizationDraftModule('menuDesign', settings.visualDraft);
      dirtyRef.current = false;
      setIsDirty(false);
      setSelectedId(currentMenuDesign.activeDesignId);
      onDirtyChange?.(false);
      showToast(
        lang === 'bn'
          ? 'ড্রাফট বাতিল করে লাইভ মেনু ফিরিয়ে আনা হয়েছে।'
          : 'Draft discarded and reset to live menu.',
        'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to discard draft', 'error');
    } finally {
      setSaving(false);
    }
  };

  const publishDesign = async (
    targetId: MenuDesignId,
    reasonPrefixEn = 'Published',
    reasonPrefixBn = 'প্রকাশিত'
  ) => {
    if (saving) return;
    setSaving(true);
    try {
      const cat = MENU_DESIGN_CATALOG.find((c) => c.id === targetId) || MENU_DESIGN_CATALOG[0];
      const nowIso = new Date().toISOString();
      const entry: MenuDesignHistoryEntry = {
        id: `mdh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        designId: targetId,
        labelEn: cat.titleEn,
        labelBn: cat.titleBn,
        publishedAtIso: nowIso,
        publishedBy: adminAccount?.name || 'Admin',
      };

      const nextMenuDesign: MenuDesignSettings = {
        activeDesignId: targetId,
        previousDesignId:
          currentMenuDesign.activeDesignId !== targetId
            ? currentMenuDesign.activeDesignId
            : currentMenuDesign.previousDesignId,
        updatedAtIso: nowIso,
        history: [entry, ...(currentMenuDesign.history || [])].slice(0, 20),
      };

      const nextInteractive = {
        ...currentInteractive,
        activeMenuDesign: targetId,
        glassPillMenuEnabled:
          targetId === 'glass_pill'
            ? true
            : targetId === 'classic'
            ? false
            : currentInteractive.glassPillMenuEnabled,
        updatedAtIso: nowIso,
      };

      await publishCustomizationModules({
        updates: {
          menuDesign: nextMenuDesign,
          interactiveExperience: nextInteractive,
        },
        clearDraftKeys: ['menuDesign', 'interactiveExperience'],
        currentSettings: settings,
        actor: adminAccount,
        actionLabelBn: `${reasonPrefixBn}: ${cat.titleBn}`,
        actionLabelEn: `${reasonPrefixEn}: ${cat.titleEn}`,
        module: 'menuDesign',
      });

      if (adminAccount) {
        await recordAdminAuditLog(
          adminAccount,
          'menu_design_published',
          'settings/menuDesign',
          `${reasonPrefixEn} global menu design: ${cat.titleEn}`,
          targetId
        );
      }

      dirtyRef.current = false;
      setIsDirty(false);
      setSelectedId(targetId);
      onDirtyChange?.(false);
      showToast(
        lang === 'bn'
          ? `মেনু ডিজাইন গ্লোবালি প্রকাশিত হয়েছে: ${cat.titleBn}`
          : `Published global menu design: ${cat.titleEn}`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to publish menu design', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRestorePrevious = async () => {
    const prevId = currentMenuDesign.previousDesignId;
    if (!prevId || prevId === currentMenuDesign.activeDesignId) return;
    await publishDesign(prevId, 'Restored previous', 'পূর্বের মেনু পুনরুদ্ধার');
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <Layers className="w-5 h-5 text-[var(--dhr-accent)]" />
            <span>
              {lang === 'bn' ? 'মেনু ডিজাইন ম্যানেজার (Menu Design Manager)' : 'Menu Design Manager'}
            </span>
          </h2>
          <p className="text-xs text-[var(--dhr-muted)] mt-0.5">
            {lang === 'bn'
              ? 'সম্পূর্ণ স্টোরফ্রন্টের নেভিগেশন মেনু লাইভ প্রিভিউ করুন, প্রকাশ করুন অথবা পূর্বের ডিজাইনে ফিরে যান।'
              : 'Select, live-preview, publish, or restore the global storefront navigation menu design.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {currentMenuDesign.previousDesignId &&
            currentMenuDesign.previousDesignId !== currentMenuDesign.activeDesignId && (
              <button
                type="button"
                disabled={saving}
                onClick={handleRestorePrevious}
                className="h-9 px-3.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  {lang === 'bn' ? 'পূর্বের ডিজাইন পুনরুদ্ধার' : 'Restore Previous Design'}
                </span>
              </button>
            )}
          <button
            type="button"
            disabled={saving || selectedId === currentMenuDesign.activeDesignId}
            onClick={() => publishDesign(selectedId)}
            className="h-9 px-4 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>
              {saving
                ? lang === 'bn'
                  ? 'প্রকাশ হচ্ছে...'
                  : 'Publishing...'
                : selectedId === currentMenuDesign.activeDesignId
                ? lang === 'bn'
                  ? 'বর্তমানে সক্রিয়'
                  : 'Currently Active'
                : lang === 'bn'
                ? 'নির্বাচিত মেনু প্রকাশ করুন'
                : 'Publish Selected Menu'}
            </span>
          </button>
        </div>
      </div>

      <CustomizationPublishBar
        lang={lang}
        isDirty={isDirty}
        hasSavedDraft={Boolean(draftMenuDesign)}
        publishMeta={settings.publishMeta}
        busy={saving}
        onSaveDraft={handleSaveDraft}
        onDiscardDraft={handleDiscardDraft}
        onPublishLive={() => publishDesign(selectedId)}
      />

      {/* Active Global Status Strip */}
      <div className="rounded-2xl bg-[var(--dhr-surface)]/75 border border-[var(--dhr-border)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-[var(--dhr-muted)] uppercase tracking-wider">
              {lang === 'bn' ? 'বর্তমানে সক্রিয় গ্লোবাল মেনু' : 'Currently Active Global Menu'}
            </div>
            <div className="text-sm font-bold text-[var(--dhr-ink)]">
              {lang === 'bn' ? activeCatalog.titleBn : activeCatalog.titleEn}
            </div>
          </div>
        </div>
        {currentMenuDesign.updatedAtIso && (
          <div className="text-xs text-[var(--dhr-muted)]">
            {lang === 'bn' ? 'সর্বশেষ আপডেট:' : 'Last published:'}{' '}
            <span className="font-mono-tabular">
              {new Date(currentMenuDesign.updatedAtIso).toLocaleString()}
            </span>
          </div>
        )}
      </div>

      {/* Menu Designs Gallery */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {MENU_DESIGN_CATALOG.map((item) => {
          const isActive = currentMenuDesign.activeDesignId === item.id;
          const isSelected = selectedId === item.id;
          return (
            <div
              key={item.id}
              onClick={() => selectDesignId(item.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  selectDesignId(item.id);
                }
              }}
              className={`rounded-2xl border p-4 space-y-3 transition-all cursor-pointer ${
                isSelected
                  ? 'border-[var(--dhr-accent)] bg-[var(--dhr-surface)]/55 ring-2 ring-[var(--dhr-accent)]/20 shadow-sm'
                  : 'border-[var(--dhr-border)] bg-[var(--dhr-card)] hover:border-[var(--dhr-ink)]/30'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--dhr-surface)] text-[10px] font-bold uppercase tracking-wider text-[var(--dhr-ink)]">
                    {item.id === 'glass_pill' && <Sparkles className="w-3 h-3 text-[#1677FF]" />}
                    <span>{lang === 'bn' ? item.badgeBn : item.badgeEn}</span>
                  </span>
                  <h3 className="font-bold text-sm mt-2">
                    {lang === 'bn' ? item.titleBn : item.titleEn}
                  </h3>
                </div>
                {isActive && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                    {lang === 'bn' ? 'সক্রিয়' : 'Active'}
                  </span>
                )}
              </div>

              <p className="text-xs text-[var(--dhr-muted)] leading-relaxed">
                {lang === 'bn' ? item.subtitleBn : item.subtitleEn}
              </p>

              {/* Mini Visual Schematic */}
              <div className="h-12 rounded-xl border border-[var(--dhr-border)] bg-gradient-to-r from-[#F8FBFF] to-[#EEF5FC] flex items-center justify-between px-3 overflow-hidden">
                <div className="w-10 h-3 rounded bg-slate-800/80" />
                <div
                  className={`h-6 px-2 flex items-center gap-1.5 ${
                    item.id === 'classic'
                      ? 'bg-transparent'
                      : item.id === 'glass_pill'
                      ? 'rounded-full bg-white/90 border border-white shadow-xs'
                      : 'rounded-full bg-slate-900/90 border border-white/20'
                  }`}
                >
                  <span
                    className={`w-7 h-3 rounded-full ${
                      item.id === 'future_dock' ? 'bg-sky-400' : 'bg-[#1677FF]'
                    }`}
                  />
                  <span className="w-5 h-2 rounded bg-slate-300/70" />
                  <span className="w-5 h-2 rounded bg-slate-300/70" />
                </div>
                <div className="w-6 h-4 rounded-full bg-slate-200" />
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(item.id);
                  }}
                  className="text-xs font-semibold text-[#1677FF] inline-flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'লাইভ প্রিভিউ' : 'Live Preview'}</span>
                </button>
                <button
                  type="button"
                  disabled={saving || isActive}
                  onClick={(e) => {
                    e.stopPropagation();
                    publishDesign(item.id);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700 cursor-default'
                      : 'bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] hover:opacity-90'
                  }`}
                >
                  {isActive
                    ? lang === 'bn'
                      ? 'প্রকাশিত'
                      : 'Published'
                    : lang === 'bn'
                    ? 'প্রকাশ করুন'
                    : 'Publish'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive Live Preview Stage */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-[var(--dhr-border)] bg-[var(--dhr-surface)]/50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold">
            <Eye className="w-4 h-4 text-[var(--dhr-accent)]" />
            <span>
              {lang === 'bn' ? 'ইন্টারেক্টিভ লাইভ প্রিভিউ:' : 'Interactive Live Preview:'}{' '}
              {lang === 'bn' ? selectedCatalog.titleBn : selectedCatalog.titleEn}
            </span>
          </div>
          <span className="text-[11px] text-[var(--dhr-muted)]">
            {lang === 'bn'
              ? 'ট্যাবের ওপর মাউস নিয়ে ডট-ম্যাট্রিক্স স্পটলাইট ও অ্যানিমেশন পরীক্ষা করুন'
              : 'Hover & click tabs to test interactive dot-matrix spotlight before publishing'}
          </span>
        </div>

        <div className="p-4 sm:p-6 bg-gradient-to-br from-[#EAF3FD] via-[#F7FAFF] to-[#EEF2F7] space-y-4">
          <div className="rounded-2xl overflow-hidden border border-slate-200/80 shadow-md bg-white/40">
            {selectedId === 'classic' ? (
              <div className="bg-white border-b border-slate-200 px-4 h-16 flex items-center justify-between gap-4">
                <BrandLogo
                  lang={lang}
                  storeNameEn={settings.website.storeNameEn}
                  storeNameBn={settings.website.storeNameBn}
                  logoSettings={settings.logo}
                  size="sm"
                />
                <div className="hidden sm:flex items-center gap-1.5 text-xs font-semibold">
                  <span className="px-3 py-1.5 rounded-full bg-[#1677FF] text-white">
                    {lang === 'bn' ? 'হোম' : 'Home'}
                  </span>
                  <span className="px-3 py-1.5 rounded-full text-slate-700">
                    {lang === 'bn' ? 'পণ্যসমূহ' : 'Products'}
                  </span>
                  <span className="px-3 py-1.5 rounded-full text-slate-700">
                    {lang === 'bn' ? 'অফার' : 'Offers'}
                  </span>
                  <span className="px-3 py-1.5 rounded-full text-slate-700">
                    {lang === 'bn' ? 'যোগাযোগ' : 'Contact'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="px-3 py-1 rounded-full bg-slate-100 border border-slate-200">
                    Classic Header
                  </span>
                </div>
              </div>
            ) : (
              <GlassPillMenu
                previewOnly
                variant={selectedId === 'future_dock' ? 'future_dock' : 'glass_pill'}
              />
            )}
          </div>
          <p className="text-[11px] text-center text-slate-500">
            {lang === 'bn'
              ? 'প্রকাশ করলে আপনার মূল স্টোরফ্রন্টের সব পেজে (হোম, শপ, পণ্য, চেকআউট) এই মেনু সাথে সাথে সক্রিয় হবে।'
              : 'Publishing applies this menu navigation globally across Homepage, Shop, Product, and Checkout pages.'}
          </p>
        </div>
      </div>

      {/* Menu Version History */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-bold flex items-center gap-2">
          <History className="w-4 h-4 text-[var(--dhr-accent)]" />
          <span>{lang === 'bn' ? 'মেনু ডিজাইন সংস্করণ ইতিহাস' : 'Menu Design Version History'}</span>
        </h3>
        {!currentMenuDesign.history?.length ? (
          <p className="text-xs text-[var(--dhr-muted)]">
            {lang === 'bn' ? 'এখনও কোনো পরিবর্তন সংরক্ষিত হয়নি।' : 'No design changes recorded yet.'}
          </p>
        ) : (
          <div className="divide-y divide-[var(--dhr-border)] max-h-60 overflow-y-auto">
            {currentMenuDesign.history.map((h) => (
              <div key={h.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold">
                    {lang === 'bn' ? h.labelBn : h.labelEn}
                  </span>{' '}
                  <span className="text-[var(--dhr-muted)]">· {h.publishedBy}</span>
                  <div className="text-[11px] text-[var(--dhr-muted)] font-mono-tabular">
                    {new Date(h.publishedAtIso).toLocaleString()}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={saving || h.designId === currentMenuDesign.activeDesignId}
                  onClick={() => publishDesign(h.designId, 'Restored version', 'ইতিহাস থেকে পুনরুদ্ধার')}
                  className="px-3 py-1 rounded-lg border border-[var(--dhr-border)] font-semibold hover:bg-[var(--dhr-surface)] cursor-pointer disabled:opacity-45"
                >
                  {h.designId === currentMenuDesign.activeDesignId
                    ? lang === 'bn'
                      ? 'সক্রিয়'
                      : 'Active'
                    : lang === 'bn'
                    ? 'পুনরুদ্ধার করুন'
                    : 'Restore'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
