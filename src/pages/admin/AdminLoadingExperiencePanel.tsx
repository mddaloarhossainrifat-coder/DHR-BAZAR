import React, { useEffect, useState } from 'react';
import {
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_LOADING_EXPERIENCE } from '../../data/initialData';
import {
  recordAdminAuditLog,
  saveSettingsSectionAdmin,
  uploadProductMedia,
} from '../../services/firestoreService';
import { recordGlobalVersion } from '../../services/versionHistoryService';
import {
  LoadingAnimationStyle,
  LoadingExperienceSettings,
  LoadingExperienceStyle,
  LoadingPageToggles,
  LoadingSpeed,
} from '../../types';
import { BrandedSplashCard } from '../../components/BrandedLoader';
import { isValidBannerImageUrl } from '../../utils/heroBannerUtils';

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
    label: 'Editorial Cream',
    desc: 'Warm paper canvas with classic monogram',
    bg: '#FFFDF8',
    accent: '#1677FF',
    text: '#0F1E33',
  },
  {
    id: 'glass_minimal',
    label: 'Frosted Glass',
    desc: 'Translucent card with soft icy depth',
    bg: '#EEF5FC',
    accent: '#1677FF',
    text: '#0F1E33',
  },
  {
    id: 'midnight_crest',
    label: 'Midnight Crest',
    desc: 'Deep navy crest with luminous white emblem',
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

export const AdminLoadingExperiencePanel: React.FC<AdminLoadingExperiencePanelProps> = ({
  onDirtyChange,
}) => {
  const { lang, settings, adminAccount, showToast } = useStore();
  const saved = settings.loadingExperience || DEFAULT_LOADING_EXPERIENCE;

  const [draft, setDraft] = useState<LoadingExperienceSettings>(saved);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [previewNonce, setPreviewNonce] = useState(0);

  useEffect(() => {
    setDraft(saved);
    onDirtyChange?.(false);
  }, [saved, onDirtyChange]);

  const updateDraft = (updater: (prev: LoadingExperienceSettings) => LoadingExperienceSettings) => {
    setDraft((prev) => {
      const next = updater(prev);
      onDirtyChange?.(true);
      return next;
    });
  };

  const handleLogoUpload = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    setUploadPct(0);
    try {
      const url = await uploadProductMedia(file, 'logos', (pct) => setUploadPct(pct));
      updateDraft((prev) => ({ ...prev, logoUrl: url }));
      showToast('Loader logo uploaded to Cloudinary!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Logo upload failed', 'error');
    } finally {
      setUploading(false);
      setUploadPct(0);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const cleanLogo = (draft.logoUrl || '').trim();
    if (cleanLogo && !isValidBannerImageUrl(cleanLogo)) {
      showToast('Logo URL must start with https://, http://, or /', 'error');
      return;
    }

    setSaving(true);
    try {
      const nextConfig: LoadingExperienceSettings = {
        ...draft,
        logoUrl: cleanLogo || '/brand/dhr-bazar-logo.png',
        brandTitleEn: draft.brandTitleEn.trim() || 'DHR Bazar',
        brandTitleBn: draft.brandTitleBn.trim() || 'ডিএইচআর বাজার',
        taglineEn: draft.taglineEn.trim(),
        taglineBn: draft.taglineBn.trim(),
        backgroundColor: draft.backgroundColor.trim() || '#FFFDF8',
        accentColor: draft.accentColor.trim() || '#1677FF',
        textColor: draft.textColor.trim() || '#0F1E33',
        minDurationMs: Math.min(2200, Math.max(0, Number(draft.minDurationMs) || 0)),
        updatedAtIso: new Date().toISOString(),
      };

      await saveSettingsSectionAdmin('loadingExperience', nextConfig);
      await recordGlobalVersion({
        nextSettings: { ...settings, loadingExperience: nextConfig },
        previousSettings: settings,
        actor: adminAccount,
        actionLabelBn: 'লোডিং ও স্কেলেটন এক্সপেরিয়েন্স আপডেট করা হয়েছে',
        actionLabelEn: 'Updated Branded Loading Experience settings',
        module: 'loadingExperience',
      });
      if (adminAccount) {
        await recordAdminAuditLog(
          adminAccount,
          'loading_experience_updated',
          'settings/loadingExperience',
          `Style: ${nextConfig.style}, Animation: ${nextConfig.animationStyle}, Enabled: ${nextConfig.enabled}`
        );
      }

      onDirtyChange?.(false);
      showToast('Loading Experience settings saved live!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save loading settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setDraft({ ...DEFAULT_LOADING_EXPERIENCE });
    setPreviewNonce((n) => n + 1);
    onDirtyChange?.(true);
    showToast('Loaded official DHR Bazar defaults — click Save to apply live.', 'info');
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <Loader2 className="w-5 h-5 text-[var(--dhr-accent)]" />
            <span>Loading Experience Manager</span>
          </h2>
          <p className="text-xs text-[var(--dhr-muted)] mt-0.5">
            Customize DHR Bazar branded splash intro, route progress bar, and responsive page skeletons.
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
            className="px-4 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Controls Column */}
        <div className="xl:col-span-7 space-y-5">
          {/* Master & System Switches */}
          <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 sm:p-5 space-y-3.5">
            <h3 className="text-sm font-bold">Core Loader Controls</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  key: 'enabled' as const,
                  title: 'Enable Branded Loading System',
                  desc: 'Master switch for loaders & skeletons',
                },
                {
                  key: 'showInitialSplash' as const,
                  title: 'Initial Branded Splash',
                  desc: 'Brief logo intro while data hydrates',
                },
                {
                  key: 'routeBarEnabled' as const,
                  title: 'Top Route Progress Bar',
                  desc: 'Slim accent bar during page navigation',
                },
                {
                  key: 'skeletonEnabled' as const,
                  title: 'Smooth Page Skeletons',
                  desc: 'Match card shapes instead of blank gaps',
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
          </div>

          {/* Style Presets */}
          <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 sm:p-5 space-y-3.5">
            <h3 className="text-sm font-bold">Visual Theme Style</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                    <div className="flex items-center gap-2 mb-1.5">
                      <span
                        style={{ backgroundColor: preset.bg, borderColor: preset.accent }}
                        className="w-5 h-5 rounded-full border-2 shrink-0"
                      />
                      <span className="text-xs font-bold">{preset.label}</span>
                    </div>
                    <p className="text-[11px] text-[var(--dhr-muted)] leading-snug">
                      {preset.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                  Background Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(draft.backgroundColor) ? draft.backgroundColor : '#FFFDF8'}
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
                  Accent Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(draft.accentColor) ? draft.accentColor : '#1677FF'}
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
                    value={/^#[0-9a-fA-F]{6}$/.test(draft.textColor) ? draft.textColor : '#0F1E33'}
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

          {/* Animation, Timing & Brand Copy */}
          <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 sm:p-5 space-y-4">
            <h3 className="text-sm font-bold">Animation, Timing &amp; Brand Identity</h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                  Animation Style
                </label>
                <select
                  value={draft.animationStyle}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      animationStyle: e.target.value as LoadingAnimationStyle,
                    }))
                  }
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                >
                  <option value="pulse_ring">Pulse Ring</option>
                  <option value="shimmer_sweep">Shimmer Sweep</option>
                  <option value="orbit_dots">Orbit Dots</option>
                  <option value="minimal_fade">Minimal Fade</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--dhr-muted)] mb-1">
                  Motion Speed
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
                  <option value="fast">Fast (0.85s)</option>
                  <option value="normal">Normal (1.3s)</option>
                  <option value="slow">Calm (1.9s)</option>
                </select>
              </div>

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
            </div>

            {/* Loader Logo */}
            <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold">Loader Brand Logo</span>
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
                    <Upload className="w-3 h-3" />
                    <span>{uploading ? `Uploading ${uploadPct}%...` : 'Upload Logo'}</span>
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
                  Brand Title (English)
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
                  ব্র্যান্ড শিরোনাম (বাংলা)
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
                  Tagline (English)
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
                  ট্যাগলাইন (বাংলা)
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

          {/* Page-level Skeleton Toggles */}
          <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-bold">Page-Level Skeleton Coverage</h3>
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

        {/* Live Preview Column */}
        <div className="xl:col-span-5 xl:sticky xl:top-20 space-y-3">
          <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <Sparkles className="w-4 h-4 text-[var(--dhr-accent)]" />
                <span>Live Branded Loader Preview</span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewNonce((n) => n + 1)}
                className="px-2.5 py-1 rounded-lg bg-[var(--dhr-surface)] text-[11px] font-semibold cursor-pointer"
              >
                Replay Animation
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden border border-[var(--dhr-border)] shadow-inner min-h-[270px]">
              <BrandedSplashCard key={previewNonce} config={draft} lang={lang} compact />
            </div>

            <div className="text-[11px] text-[var(--dhr-muted)] leading-relaxed">
              Changes appear immediately in this preview. Click <strong>Save Changes</strong> above to publish globally for DHR Bazar shoppers.
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
