import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Eye,
  Maximize2,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_LOADING_EXPERIENCE } from '../../data/initialData';
import {
  discardCustomizationDraftModule,
  publishCustomizationModules,
  recordAdminAuditLog,
  saveCustomizationDraftModule,
  uploadProductMedia,
} from '../../services/firestoreService';
import {
  LoadingExperienceSettings,
  LoadingExperienceStyle,
  LoadingIntensity,
  LoadingLogoSize,
  LoadingPageToggles,
  LoadingSpeed,
} from '../../types';
import { ActionButtonLoader, BrandedSplashCard } from '../../components/BrandedLoader';
import { isValidBannerImageUrl } from '../../utils/heroBannerUtils';
import {
  CanonicalLoadingAnimationId,
  LOADING_ANIMATION_PRESETS,
  LoadingPresetMeta,
  normalizeAnimationStyle,
} from '../../utils/loadingPresets';
import { CustomizationPublishBar } from '../../components/admin/CustomizationPublishBar';

interface AdminLoadingExperiencePanelProps {
  onDirtyChange?: (dirty: boolean) => void;
}

const STYLE_PRESETS: {
  id: LoadingExperienceStyle;
  label: string;
  desc: string;
  bg: string;
  accent: string;
  text: string;
}[] = [
  {
    id: 'editorial',
    label: 'Warm Cream (Default)',
    desc: 'Official #FFFDF8 & #F3EBDD warm studio backdrop',
    bg: '#FFFDF8',
    accent: '#7A4E2D',
    text: '#1F1A16',
  },
  {
    id: 'glass_minimal',
    label: 'Frosted Ivory',
    desc: 'Translucent frosted surface with cool highlights',
    bg: '#EEF5FC',
    accent: '#1677FF',
    text: '#0F1E33',
  },
  {
    id: 'midnight_crest',
    label: 'Midnight Stage',
    desc: 'Deep navy atmosphere with luminous crest light',
    bg: '#0E223D',
    accent: '#38BDF8',
    text: '#F8FAFC',
  },
];

const PAGE_TOGGLE_ITEMS: { key: keyof LoadingPageToggles; label: string }[] = [
  { key: 'homepage', label: 'Homepage Skeletons' },
  { key: 'shop', label: 'Shop & Category Grid' },
  { key: 'productDetail', label: 'Product Detail Page' },
  { key: 'cartCheckout', label: 'Cart & Checkout' },
  { key: 'accountOrders', label: 'Customer Account & Orders' },
];

const PRESET_CATEGORIES: ('All' | LoadingPresetMeta['category'])[] = [
  'All',
  '3D & Spatial',
  'Morph & Particle',
  'Scan & Optical',
  'Editorial & Stage',
];

export const AdminLoadingExperiencePanel: React.FC<AdminLoadingExperiencePanelProps> = ({
  onDirtyChange,
}) => {
  const { lang, settings, adminAccount, showToast } = useStore();
  const saved = settings.loadingExperience || DEFAULT_LOADING_EXPERIENCE;
  const draftOverride = settings.visualDraft?.loadingExperience;
  const hydrated = draftOverride
    ? {
        ...saved,
        ...draftOverride,
        pageToggles: {
          ...saved.pageToggles,
          ...(draftOverride.pageToggles || {}),
        },
      }
    : saved;
  const savedCanonicalId = normalizeAnimationStyle(hydrated.animationStyle);

  const [draft, setDraft] = useState<LoadingExperienceSettings>(hydrated);
  const [previewPresetId, setPreviewPresetId] =
    useState<CanonicalLoadingAnimationId>(savedCanonicalId);
  const [categoryFilter, setCategoryFilter] =
    useState<'All' | LoadingPresetMeta['category']>('All');
  const [isDirty, setIsDirty] = useState(false);
  const dirtyRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [previewNonce, setPreviewNonce] = useState(0);
  const [fullScreenPreviewOpen, setFullScreenPreviewOpen] = useState(false);

  useEffect(() => {
    if (dirtyRef.current) return;
    setDraft(hydrated);
    setPreviewPresetId(normalizeAnimationStyle(hydrated.animationStyle));
    setIsDirty(false);
    onDirtyChange?.(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved, draftOverride, onDirtyChange]);

  const updateDraft = (
    updater: (prev: LoadingExperienceSettings) => LoadingExperienceSettings
  ) => {
    setDraft((prev) => {
      const next = updater(prev);
      dirtyRef.current = true;
      setIsDirty(true);
      onDirtyChange?.(true);
      return next;
    });
  };

  const selectedDraftId = normalizeAnimationStyle(draft.animationStyle);

  const previewConfig: LoadingExperienceSettings = useMemo(
    () => ({
      ...draft,
      animationStyle: previewPresetId,
    }),
    [draft, previewPresetId]
  );

  const filteredPresets = useMemo(
    () =>
      categoryFilter === 'All'
        ? LOADING_ANIMATION_PRESETS
        : LOADING_ANIMATION_PRESETS.filter((p) => p.category === categoryFilter),
    [categoryFilter]
  );

  const activePreviewMeta = useMemo(
    () =>
      LOADING_ANIMATION_PRESETS.find((p) => p.id === previewPresetId) ||
      LOADING_ANIMATION_PRESETS[0],
    [previewPresetId]
  );

  const handlePreviewPreset = (presetId: CanonicalLoadingAnimationId) => {
    setPreviewPresetId(presetId);
    setPreviewNonce((n) => n + 1);
  };

  const handleSelectPreset = (presetId: CanonicalLoadingAnimationId) => {
    setPreviewPresetId(presetId);
    setPreviewNonce((n) => n + 1);
    updateDraft((prev) => ({
      ...prev,
      animationStyle: presetId,
    }));
    const meta = LOADING_ANIMATION_PRESETS.find((p) => p.id === presetId);
    if (meta) {
      showToast(`Selected "${meta.name}" — click Save Changes to publish live.`, 'info');
    }
  };

  const handleLogoUpload = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    setUploadPct(0);
    try {
      const url = await uploadProductMedia(file, 'logos', (pct) => setUploadPct(pct));
      updateDraft((prev) => ({ ...prev, logoUrl: url }));
      showToast('Loader logo uploaded cleanly!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Logo upload failed', 'error');
    } finally {
      setUploading(false);
      setUploadPct(0);
    }
  };

  const buildValidatedConfig = (): LoadingExperienceSettings | null => {
    const cleanLogo = (draft.logoUrl || '').trim();
    if (cleanLogo && !isValidBannerImageUrl(cleanLogo)) {
      showToast('Logo URL must start with https://, http://, or /', 'error');
      return null;
    }
    const canonicalSelected = normalizeAnimationStyle(draft.animationStyle);
    return {
      ...draft,
      animationStyle: canonicalSelected,
      logoUrl: cleanLogo || '/brand/dhr-bazar-logo.png',
      brandTitleEn: draft.brandTitleEn.trim() || 'DHR BAZAR',
      brandTitleBn: draft.brandTitleBn.trim() || 'DHR BAZAR',
      taglineEn: draft.taglineEn.trim(),
      taglineBn: draft.taglineBn.trim(),
      backgroundColor: draft.backgroundColor.trim() || '#FFFDF8',
      accentColor: draft.accentColor.trim() || '#7A4E2D',
      textColor: draft.textColor.trim() || '#1F1A16',
      logoSize: draft.logoSize || 'medium',
      showLogo: draft.showLogo !== false,
      showLoadingText: draft.showLoadingText !== false,
      intensity: draft.intensity || 'balanced',
      minDurationMs: Math.min(2200, Math.max(0, Number(draft.minDurationMs) || 0)),
      updatedAtIso: new Date().toISOString(),
    };
  };

  const handleSaveDraft = async () => {
    if (saving) return;
    const nextConfig = buildValidatedConfig();
    if (!nextConfig) return;
    setSaving(true);
    try {
      await saveCustomizationDraftModule('loadingExperience', nextConfig, settings.visualDraft);
      dirtyRef.current = false;
      setIsDirty(false);
      onDirtyChange?.(false);
      showToast('Loading Screen saved to draft (not live yet).', 'success');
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
      await discardCustomizationDraftModule('loadingExperience', settings.visualDraft);
      dirtyRef.current = false;
      setIsDirty(false);
      setDraft(saved);
      setPreviewPresetId(normalizeAnimationStyle(saved.animationStyle));
      onDirtyChange?.(false);
      showToast('Draft discarded and reset to live loading settings.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to discard draft', 'error');
    } finally {
      setSaving(false);
    }
  };

  const publishLoadingSettings = async () => {
    if (saving) return;
    const nextConfig = buildValidatedConfig();
    if (!nextConfig) return;

    setSaving(true);
    try {
      const canonicalSelected = nextConfig.animationStyle;
      await publishCustomizationModules({
        updates: { loadingExperience: nextConfig },
        clearDraftKeys: ['loadingExperience'],
        currentSettings: settings,
        actor: adminAccount,
        actionLabelBn: 'লোডিং স্ক্রিন অ্যানিমেশন ও সেটিংস আপডেট করা হয়েছে',
        actionLabelEn: `Updated Loading Screen Settings (${canonicalSelected})`,
        module: 'loadingExperience',
      });
      if (adminAccount) {
        await recordAdminAuditLog(
          adminAccount,
          'loading_experience_updated',
          'settings/loadingExperience',
          `Preset: ${canonicalSelected}, Style: ${nextConfig.style}, Speed: ${nextConfig.speed}, Size: ${nextConfig.logoSize}, Enabled: ${nextConfig.enabled}`
        );
      }

      dirtyRef.current = false;
      setIsDirty(false);
      onDirtyChange?.(false);
      showToast('Loading Screen Settings saved and published globally!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save loading settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await publishLoadingSettings();
  };

  const handleResetDefaults = () => {
    setDraft({ ...DEFAULT_LOADING_EXPERIENCE });
    setPreviewPresetId(normalizeAnimationStyle(DEFAULT_LOADING_EXPERIENCE.animationStyle));
    setPreviewNonce((n) => n + 1);
    dirtyRef.current = true;
    setIsDirty(true);
    onDirtyChange?.(true);
    showToast('Loaded default Loading Screen Settings — save draft or publish live.', 'info');
  };

  return (
    <>
      <form onSubmit={handleSave} className="space-y-6">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[var(--dhr-accent)]" />
              <span>Loading Screen Settings</span>
            </h2>
            <p className="text-xs text-[var(--dhr-muted)] mt-0.5">
              Choose from {LOADING_ANIMATION_PRESETS.length} loading animations using your authentic DHR Bazar logo, preview live before saving, and publish globally.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="px-3.5 py-2 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore Defaults</span>
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="px-4 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-sm"
            >
              {saving ? (
                <ActionButtonLoader inverted label="Saving..." />
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </div>

        <CustomizationPublishBar
          lang={lang}
          isDirty={isDirty}
          hasSavedDraft={Boolean(draftOverride)}
          publishMeta={settings.publishMeta}
          busy={saving || uploading}
          onSaveDraft={handleSaveDraft}
          onDiscardDraft={handleDiscardDraft}
          onPublishLive={publishLoadingSettings}
        />

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left Column: 24 Animation Presets Gallery + Customization Controls */}
          <div className="xl:col-span-7 space-y-5">
            {/* 1. Preset Gallery */}
            <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold">
                    Animation Presets ({LOADING_ANIMATION_PRESETS.length})
                  </h3>
                  <p className="text-[11px] text-[var(--dhr-muted)]">
                    Click any card to preview live on the right. Click Select to assign it.
                  </p>
                </div>

                {/* Category Filter */}
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_CATEGORIES.map((cat) => {
                    const active = categoryFilter === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                            : 'bg-[var(--dhr-surface)]/70 text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)]'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {filteredPresets.map((preset) => {
                  const isSelected = selectedDraftId === preset.id;
                  const isPreviewing = previewPresetId === preset.id;
                  const isLiveSaved = savedCanonicalId === preset.id;

                  return (
                    <div
                      key={preset.id}
                      onClick={() => handlePreviewPreset(preset.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handlePreviewPreset(preset.id);
                        }
                      }}
                      className={`group rounded-2xl border p-2.5 flex flex-col gap-2 transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[var(--dhr-accent)] ring-2 ring-[var(--dhr-accent)]/25 bg-[var(--dhr-surface)]/45'
                          : isPreviewing
                          ? 'border-[var(--dhr-ink)]/40 bg-[var(--dhr-surface)]/25'
                          : 'border-[var(--dhr-border)] bg-[var(--dhr-canvas)] hover:border-[var(--dhr-ink)]/30'
                      }`}
                    >
                      {/* Miniature Visual Preview */}
                      <div className="relative rounded-xl overflow-hidden border border-[var(--dhr-border)] pointer-events-none">
                        <BrandedSplashCard
                          config={{
                            ...draft,
                            animationStyle: preset.id,
                          }}
                          lang={lang}
                          variant="mini"
                        />

                        {/* Status Indicators */}
                        <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                          <span className="px-1.5 py-0.5 rounded bg-black/55 text-white text-[9px] font-bold">
                            #{preset.order}
                          </span>
                          {isLiveSaved && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold">
                              Live
                            </span>
                          )}
                        </div>

                        {isSelected && (
                          <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] flex items-center justify-center shadow">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </div>

                      {/* Animation Name & Desc */}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-xs font-bold leading-tight truncate">
                          {preset.name}
                        </div>
                        <div className="text-[9px] font-semibold uppercase tracking-wider text-[var(--dhr-accent)] truncate">
                          {preset.techniqueTag}
                        </div>
                        <p className="text-[10px] text-[var(--dhr-muted)] line-clamp-2 leading-snug">
                          {preset.description}
                        </p>
                      </div>

                      {/* Select / Selected Button */}
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectPreset(preset.id);
                          }}
                          className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                              : 'bg-[var(--dhr-surface)] hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)] text-[var(--dhr-ink)]'
                          }`}
                        >
                          {isSelected ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Selected</span>
                            </>
                          ) : (
                            <span>Select</span>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. Customization Options (Speed, Intensity, Logo Size, Text Visibility) */}
            <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 sm:p-5 space-y-4">
              <h3 className="text-sm font-bold">Animation &amp; Appearance Controls</h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                    Animation Speed
                  </label>
                  <select
                    value={draft.speed}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        speed: e.target.value as LoadingSpeed,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                  >
                    <option value="fast">Fast</option>
                    <option value="normal">Normal (Default)</option>
                    <option value="slow">Calm &amp; Slow</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                    Animation Intensity
                  </label>
                  <select
                    value={draft.intensity || 'balanced'}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        intensity: e.target.value as LoadingIntensity,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                  >
                    <option value="subtle">Subtle</option>
                    <option value="balanced">Balanced (Default)</option>
                    <option value="vivid">Vivid</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                    Logo Size
                  </label>
                  <select
                    value={draft.logoSize || 'medium'}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        logoSize: e.target.value as LoadingLogoSize,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                  >
                    <option value="compact">Compact</option>
                    <option value="medium">Medium (Default)</option>
                    <option value="large">Large</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="flex items-center justify-between text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                    <span>Min Splash Duration</span>
                    <span className="font-mono">{draft.minDurationMs}ms</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={2000}
                    step={50}
                    value={draft.minDurationMs}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        minDurationMs: Number(e.target.value),
                      }))
                    }
                    className="w-full h-10 accent-[var(--dhr-accent)] cursor-pointer"
                  />
                </div>

                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showLogo !== false}
                    onChange={(e) =>
                      updateDraft((prev) => ({ ...prev, showLogo: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[var(--dhr-accent)]"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">Show Official Logo</div>
                    <div className="text-[11px] text-[var(--dhr-muted)]">
                      Display authentic DHR logo in loader
                    </div>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showLoadingText !== false}
                    onChange={(e) =>
                      updateDraft((prev) => ({ ...prev, showLoadingText: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[var(--dhr-accent)]"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">Show Loading Text</div>
                    <div className="text-[11px] text-[var(--dhr-muted)]">
                      Display title &amp; status message below logo
                    </div>
                  </div>
                </label>
              </div>

              {/* Animation Background & Palette */}
              <div className="space-y-3 pt-1">
                <label className="block text-[11px] font-semibold text-[var(--dhr-muted)]">
                  Animation Background Theme
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {STYLE_PRESETS.map((preset) => {
                    const active = draft.style === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          updateDraft((prev) => ({
                            ...prev,
                            style: preset.id,
                            backgroundColor: preset.bg,
                            accentColor: preset.accent,
                            textColor: preset.text,
                          }))
                        }
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[var(--dhr-accent)] ring-2 ring-[var(--dhr-accent)]/25 bg-[var(--dhr-surface)]/60'
                            : 'border-[var(--dhr-border)] hover:bg-[var(--dhr-surface)]/40'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span
                            style={{ backgroundColor: preset.bg, borderColor: preset.accent }}
                            className="w-4 h-4 rounded-full border-2 shrink-0"
                          />
                          <span className="text-xs font-bold">{preset.label}</span>
                        </div>
                        <p className="text-[10px] text-[var(--dhr-muted)] leading-snug">
                          {preset.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                      Background Color
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={
                          /^#[0-9a-fA-F]{6}$/.test(draft.backgroundColor)
                            ? draft.backgroundColor
                            : '#FFFDF8'
                        }
                        onChange={(e) =>
                          updateDraft((prev) => ({ ...prev, backgroundColor: e.target.value }))
                        }
                        className="h-9 w-10 p-0.5 rounded-lg border border-[var(--dhr-border)] cursor-pointer shrink-0"
                      />
                      <input
                        value={draft.backgroundColor}
                        onChange={(e) =>
                          updateDraft((prev) => ({ ...prev, backgroundColor: e.target.value }))
                        }
                        className="flex-1 min-w-0 h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                      Accent Light Color
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={
                          /^#[0-9a-fA-F]{6}$/.test(draft.accentColor)
                            ? draft.accentColor
                            : '#7A4E2D'
                        }
                        onChange={(e) =>
                          updateDraft((prev) => ({ ...prev, accentColor: e.target.value }))
                        }
                        className="h-9 w-10 p-0.5 rounded-lg border border-[var(--dhr-border)] cursor-pointer shrink-0"
                      />
                      <input
                        value={draft.accentColor}
                        onChange={(e) =>
                          updateDraft((prev) => ({ ...prev, accentColor: e.target.value }))
                        }
                        className="flex-1 min-w-0 h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                      Text Color
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={
                          /^#[0-9a-fA-F]{6}$/.test(draft.textColor)
                            ? draft.textColor
                            : '#1F1A16'
                        }
                        onChange={(e) =>
                          updateDraft((prev) => ({ ...prev, textColor: e.target.value }))
                        }
                        className="h-9 w-10 p-0.5 rounded-lg border border-[var(--dhr-border)] cursor-pointer shrink-0"
                      />
                      <input
                        value={draft.textColor}
                        onChange={(e) =>
                          updateDraft((prev) => ({ ...prev, textColor: e.target.value }))
                        }
                        className="flex-1 min-w-0 h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Brand Logo & Copy Customization */}
              <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold">Official Logo Asset</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft((prev) => ({
                          ...prev,
                          logoUrl: '/brand/dhr-bazar-logo.png',
                        }))
                      }
                      className="px-2.5 py-1 rounded-lg border border-[var(--dhr-border)] text-[11px] font-semibold hover:bg-[var(--dhr-card)] cursor-pointer"
                    >
                      Use Official DHR Logo
                    </button>
                    <label className="px-3 py-1 rounded-lg bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                      {uploading ? (
                        <ActionButtonLoader inverted label={`Uploading ${uploadPct}%...`} />
                      ) : (
                        <>
                          <Upload className="w-3 h-3" />
                          <span>Upload Logo</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploading}
                        onChange={(e) => {
                          void handleLogoUpload(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
                <input
                  value={draft.logoUrl}
                  onChange={(e) =>
                    updateDraft((prev) => ({ ...prev, logoUrl: e.target.value }))
                  }
                  placeholder="/brand/dhr-bazar-logo.png"
                  className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                    Loading Title (English)
                  </label>
                  <input
                    value={draft.brandTitleEn}
                    onChange={(e) =>
                      updateDraft((prev) => ({ ...prev, brandTitleEn: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                    লোডিং শিরোনাম (বাংলা)
                  </label>
                  <input
                    value={draft.brandTitleBn}
                    onChange={(e) =>
                      updateDraft((prev) => ({ ...prev, brandTitleBn: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                    Loading Text (English)
                  </label>
                  <input
                    value={draft.taglineEn}
                    onChange={(e) =>
                      updateDraft((prev) => ({ ...prev, taglineEn: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                    লোডিং টেক্সট (বাংলা)
                  </label>
                  <input
                    value={draft.taglineBn}
                    onChange={(e) =>
                      updateDraft((prev) => ({ ...prev, taglineBn: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
                  />
                </div>
              </div>
            </div>

            {/* 3. Global Application Scope & Skeleton Toggles */}
            <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 sm:p-5 space-y-4">
              <h3 className="text-sm font-bold">Global Application &amp; Skeleton Scope</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    key: 'enabled' as const,
                    title: 'Enable Loading Screen System',
                    desc: 'Master toggle across customer storefront',
                  },
                  {
                    key: 'showInitialSplash' as const,
                    title: 'Initial Website Loading Screen',
                    desc: 'Show selected preset while initial store hydrates',
                  },
                  {
                    key: 'routeBarEnabled' as const,
                    title: 'Page Transition Bar',
                    desc: 'Non-blocking top bar during navigation',
                  },
                  {
                    key: 'skeletonEnabled' as const,
                    title: 'Smooth Page Skeletons',
                    desc: 'Clean layout placeholders while lists load',
                  },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(draft[item.key])}
                      onChange={(e) =>
                        updateDraft((prev) => ({ ...prev, [item.key]: e.target.checked }))
                      }
                      className="mt-0.5 w-4 h-4 accent-[var(--dhr-accent)]"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold">{item.title}</div>
                      <div className="text-[11px] text-[var(--dhr-muted)]">{item.desc}</div>
                    </div>
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {PAGE_TOGGLE_ITEMS.map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] text-xs font-medium cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(draft.pageToggles?.[item.key])}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          pageToggles: {
                            ...prev.pageToggles,
                            [item.key]: e.target.checked,
                          },
                        }))
                      }
                      className="w-4 h-4 accent-[var(--dhr-accent)]"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Right Sticky Column: Live Animation Preview Studio */}
          <div className="xl:col-span-5 xl:sticky xl:top-20 space-y-3">
            <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <Eye className="w-4 h-4 text-[var(--dhr-accent)]" />
                    <span>Live Preview: {activePreviewMeta.name}</span>
                  </div>
                  <div className="text-[11px] text-[var(--dhr-muted)] mt-0.5">
                    {selectedDraftId === previewPresetId
                      ? savedCanonicalId === previewPresetId
                        ? 'Currently active on live customer storefront'
                        : 'Selected in draft — click Save Changes to publish live'
                      : 'Previewing before selection'}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setFullScreenPreviewOpen(true)}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--dhr-border)] text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-[var(--dhr-surface)] cursor-pointer"
                  title="Open full-viewport preview"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span>Full View</span>
                </button>
              </div>

              <div className="rounded-2xl overflow-hidden border border-[var(--dhr-border)] shadow-inner min-h-[290px]">
                <BrandedSplashCard
                  key={`${previewNonce}-${previewPresetId}`}
                  config={previewConfig}
                  lang={lang}
                  variant="compact"
                />
              </div>

              {/* Explicit Preview Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewNonce((n) => n + 1)}
                  className="py-2 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)]/65 hover:bg-[var(--dhr-surface)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Preview Animation</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectPreset(previewPresetId)}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    selectedDraftId === previewPresetId
                      ? 'bg-emerald-600 text-white'
                      : 'border border-[var(--dhr-accent)] text-[var(--dhr-accent)] hover:bg-[var(--dhr-accent)]/10'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {selectedDraftId === previewPresetId ? 'Selected' : 'Select This Animation'}
                  </span>
                </button>

                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="py-2 px-3 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {saving ? (
                    <ActionButtonLoader inverted label="Saving..." />
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>

      {/* Safe Full-Screen Preview Modal for Admin Testing */}
      {fullScreenPreviewOpen && (
        <div className="fixed inset-0 z-[120]">
          <BrandedSplashCard
            key={`modal-${previewNonce}-${previewPresetId}`}
            config={previewConfig}
            lang={lang}
            variant="full"
          />
          <div className="fixed top-4 right-4 z-[130] flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewNonce((n) => n + 1)}
              className="px-3.5 py-2 rounded-xl bg-black/75 text-white text-xs font-semibold inline-flex items-center gap-1.5 backdrop-blur-md cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Replay</span>
            </button>
            <button
              type="button"
              onClick={() => setFullScreenPreviewOpen(false)}
              className="px-3.5 py-2 rounded-xl bg-white text-[#1F1A16] shadow-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close Preview</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
