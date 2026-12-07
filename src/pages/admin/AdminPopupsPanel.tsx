import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Film,
  ImagePlus,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { saveSettingsSectionAdmin, uploadProductMedia } from '../../services/firestoreService';
import { moveToRecycleBin } from '../../services/versionHistoryService';
import { PopupCampaign, PopupDeviceTarget, PopupFrequency, PopupSlide } from '../../types';
import { PromoPopupCard } from '../../components/PromoPopupModal';
import { ActionButtonLoader } from '../../components/BrandedLoader';

interface AdminPopupsPanelProps {
  onDirtyChange?: (dirty: boolean) => void;
}

function createEmptyCampaign(): PopupCampaign {
  return {
    id: `popup-${Date.now()}`,
    name: 'New Promotional Offer',
    headlineEn: 'Special Flash Offer — Up to 20% OFF!',
    headlineBn: 'বিশেষ ফ্ল্যাশ অফার — সর্বোচ্চ ২০% ছাড়!',
    descriptionEn: 'Limited-time savings on curated essentials with fast Cash on Delivery across Bangladesh.',
    descriptionBn: 'সারাদেশে দ্রুত ক্যাশ অন ডেলিভারিসহ নির্বাচিত পণ্যে সীমিত সময়ের বিশেষ ছাড়।',
    slides: [],
    ctaTextEn: 'Shop Offers Now',
    ctaTextBn: 'অফার দেখুন',
    ctaLink: '/shop?filter=offers',
    secondaryCtaTextEn: 'Maybe Later',
    secondaryCtaTextBn: 'পরে দেখব',
    secondaryCtaLink: '',
    maxWidthPx: 540,
    heightMode: 'auto',
    glassOpacity: 0.72,
    backdropBlurPx: 20,
    borderOpacity: 0.45,
    textColor: '#1F1A16',
    buttonBgColor: '#7A4E2D',
    buttonTextColor: '#FFFDF8',
    overlayOpacity: 0.42,
    delaySeconds: 1.5,
    startAt: '',
    endAt: '',
    frequency: 'once_day',
    deviceTarget: 'both',
    targetPages: ['*'],
    priority: 1,
    enabled: false,
  };
}

export const AdminPopupsPanel: React.FC<AdminPopupsPanelProps> = ({ onDirtyChange }) => {
  const { settings, adminAccount, lang, showToast } = useStore();
  const [campaigns, setCampaigns] = useState<PopupCampaign[]>(
    settings.popups?.campaigns || []
  );
  const [editing, setEditing] = useState<PopupCampaign | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [targetPagesText, setTargetPagesText] = useState('*');
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setCampaigns(settings.popups?.campaigns || []);
    setDirty(false);
    onDirtyChange?.(false);
  }, [settings.popups, onDirtyChange]);

  const markDirty = (val: boolean) => {
    setDirty(val);
    onDirtyChange?.(val);
  };

  const persistCampaigns = async (next: PopupCampaign[]) => {
    setSaving(true);
    try {
      await saveSettingsSectionAdmin('popups', { campaigns: next });
      setCampaigns(next);
      markDirty(false);
      showToast('Promotional popups saved to Firestore!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save popups', 'error');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (camp: PopupCampaign) => {
    setEditing({ ...camp, slides: [...(camp.slides || [])] });
    setTargetPagesText((camp.targetPages || ['*']).join(', '));
  };

  const handleSaveCampaignForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const parsedTargets = targetPagesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const finalized: PopupCampaign = {
      ...editing,
      targetPages: parsedTargets.length > 0 ? parsedTargets : ['*'],
    };
    const exists = campaigns.some((c) => c.id === finalized.id);
    const next = exists
      ? campaigns.map((c) => (c.id === finalized.id ? finalized : c))
      : [...campaigns, finalized];
    await persistCampaigns(next);
    setEditing(null);
  };

  const handleSlideUpload = async (file: File | undefined, kind: 'image' | 'video') => {
    if (!file || !editing) return;
    setUploadingMedia(true);
    try {
      const folder = kind === 'video' ? 'videos' : 'banners';
      const url = await uploadProductMedia(file, folder, undefined, kind);
      const slide: PopupSlide = {
        id: `slide-${Date.now()}`,
        type: kind,
        url,
        captionEn: '',
        captionBn: '',
        linkUrl: '',
      };
      setEditing((prev) =>
        prev ? { ...prev, slides: [...(prev.slides || []), slide] } : prev
      );
      markDirty(true);
      showToast(`${kind === 'video' ? 'Video' : 'Image'} uploaded to Cloudinary!`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setUploadingMedia(false);
    }
  };

  const moveSlide = (idx: number, delta: -1 | 1) => {
    if (!editing) return;
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= editing.slides.length) return;
    const arr = [...editing.slides];
    const [item] = arr.splice(idx, 1);
    arr.splice(nextIdx, 0, item);
    setEditing({ ...editing, slides: arr });
    markDirty(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--dhr-accent)]" />
            <span>Glassmorphism Promotional Popups</span>
          </h2>
          <p className="text-xs text-[var(--dhr-muted)]">
            Design floating blurred-glass popup modals with multi-slide image/video carousels, scheduling, targeting, and frequency caps.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const c = createEmptyCampaign();
            startEdit(c);
            markDirty(true);
          }}
          className="px-4 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create Popup Campaign</span>
        </button>
      </div>

      {editing && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Campaign Form */}
          <form
            onSubmit={handleSaveCampaignForm}
            className="xl:col-span-7 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[var(--dhr-border)] pb-3">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-base">Popup Campaign Editor</h3>
                {dirty && (
                  <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 text-[10px] font-semibold">
                    Unsaved changes
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  markDirty(false);
                }}
                className="text-xs text-[var(--dhr-muted)] underline cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Campaign Internal Name *</label>
                <input
                  required
                  value={editing.name}
                  onChange={(e) => {
                    setEditing({ ...editing, name: e.target.value });
                    markDirty(true);
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
                />
              </div>
              <div className="flex items-end gap-4 pb-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editing.enabled}
                    onChange={(e) => {
                      setEditing({ ...editing, enabled: e.target.checked });
                      markDirty(true);
                    }}
                  />
                  <span>Active (Show on Storefront)</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Headline (English) *</label>
                <input
                  required
                  value={editing.headlineEn}
                  onChange={(e) => {
                    setEditing({ ...editing, headlineEn: e.target.value });
                    markDirty(true);
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">শিরোনাম (বাংলা)</label>
                <input
                  value={editing.headlineBn}
                  onChange={(e) => {
                    setEditing({ ...editing, headlineBn: e.target.value });
                    markDirty(true);
                  }}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Description (English)</label>
                <textarea
                  rows={2}
                  value={editing.descriptionEn}
                  onChange={(e) => {
                    setEditing({ ...editing, descriptionEn: e.target.value });
                    markDirty(true);
                  }}
                  className="w-full p-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">বিবরণ (বাংলা)</label>
                <textarea
                  rows={2}
                  value={editing.descriptionBn}
                  onChange={(e) => {
                    setEditing({ ...editing, descriptionBn: e.target.value });
                    markDirty(true);
                  }}
                  className="w-full p-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                />
              </div>
            </div>

            {/* Slides Manager */}
            <div className="p-4 rounded-xl bg-[var(--dhr-surface)]/55 border border-[var(--dhr-border)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold">
                  Image &amp; Video Carousel Slides ({editing.slides.length})
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-3 py-1.5 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--dhr-accent)]">
                    <ImagePlus className="w-3.5 h-3.5 text-[var(--dhr-accent)]" />
                    <span>{uploadingMedia ? 'Uploading...' : '+ Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingMedia}
                      onChange={(e) => {
                        void handleSlideUpload(e.target.files?.[0], 'image');
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                  <label className="px-3 py-1.5 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--dhr-accent)]">
                    <Film className="w-3.5 h-3.5 text-[var(--dhr-accent)]" />
                    <span>{uploadingMedia ? 'Uploading...' : '+ Upload Video'}</span>
                    <input
                      type="file"
                      accept="video/*"
                      disabled={uploadingMedia}
                      onChange={(e) => {
                        void handleSlideUpload(e.target.files?.[0], 'video');
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing({
                        ...editing,
                        slides: [
                          ...editing.slides,
                          {
                            id: `slide-${Date.now()}`,
                            type: 'image',
                            url: '',
                            captionEn: '',
                            captionBn: '',
                            linkUrl: '',
                          },
                        ],
                      });
                      markDirty(true);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-xs font-semibold cursor-pointer"
                  >
                    + Add URL Slide
                  </button>
                </div>
              </div>

              {editing.slides.length === 0 ? (
                <p className="text-xs text-[var(--dhr-muted)]">
                  No slides added yet — popup will show glass card typography and CTA buttons.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {editing.slides.map((sl, idx) => (
                    <div
                      key={sl.id}
                      className="p-3 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold">Slide #{idx + 1}</span>
                          <select
                            value={sl.type}
                            onChange={(e) => {
                              const arr = [...editing.slides];
                              arr[idx] = { ...sl, type: e.target.value as 'image' | 'video' };
                              setEditing({ ...editing, slides: arr });
                              markDirty(true);
                            }}
                            className="h-7 px-2 rounded border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                          >
                            <option value="image">Image</option>
                            <option value="video">Video</option>
                          </select>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveSlide(idx, -1)}
                            className="p-1 rounded hover:bg-[var(--dhr-surface)] cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSlide(idx, 1)}
                            className="p-1 rounded hover:bg-[var(--dhr-surface)] cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditing({
                                ...editing,
                                slides: editing.slides.filter((_, i) => i !== idx),
                              });
                              markDirty(true);
                            }}
                            className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <input
                        value={sl.url}
                        onChange={(e) => {
                          const arr = [...editing.slides];
                          arr[idx] = { ...sl, url: e.target.value };
                          setEditing({ ...editing, slides: arr });
                          markDirty(true);
                        }}
                        placeholder="Media URL (https://...)"
                        className="w-full h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          value={sl.captionEn || ''}
                          onChange={(e) => {
                            const arr = [...editing.slides];
                            arr[idx] = { ...sl, captionEn: e.target.value };
                            setEditing({ ...editing, slides: arr });
                            markDirty(true);
                          }}
                          placeholder="Caption (EN)"
                          className="h-8 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                        />
                        <input
                          value={sl.captionBn || ''}
                          onChange={(e) => {
                            const arr = [...editing.slides];
                            arr[idx] = { ...sl, captionBn: e.target.value };
                            setEditing({ ...editing, slides: arr });
                            markDirty(true);
                          }}
                          placeholder="ক্যাপশন (বাংলা)"
                          className="h-8 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                        />
                        <input
                          value={sl.linkUrl || ''}
                          onChange={(e) => {
                            const arr = [...editing.slides];
                            arr[idx] = { ...sl, linkUrl: e.target.value };
                            setEditing({ ...editing, slides: arr });
                            markDirty(true);
                          }}
                          placeholder="Optional slide click link (/shop)"
                          className="h-8 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* CTAs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Primary Button (EN)</label>
                <input
                  value={editing.ctaTextEn}
                  onChange={(e) => {
                    setEditing({ ...editing, ctaTextEn: e.target.value });
                    markDirty(true);
                  }}
                  className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Primary Button (BN)</label>
                <input
                  value={editing.ctaTextBn}
                  onChange={(e) => {
                    setEditing({ ...editing, ctaTextBn: e.target.value });
                    markDirty(true);
                  }}
                  className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Primary CTA Link</label>
                <input
                  value={editing.ctaLink}
                  onChange={(e) => {
                    setEditing({ ...editing, ctaLink: e.target.value });
                    markDirty(true);
                  }}
                  placeholder="/shop?filter=offers"
                  className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Secondary Button (EN)</label>
                <input
                  value={editing.secondaryCtaTextEn || ''}
                  onChange={(e) => {
                    setEditing({ ...editing, secondaryCtaTextEn: e.target.value });
                    markDirty(true);
                  }}
                  className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Secondary Button (BN)</label>
                <input
                  value={editing.secondaryCtaTextBn || ''}
                  onChange={(e) => {
                    setEditing({ ...editing, secondaryCtaTextBn: e.target.value });
                    markDirty(true);
                  }}
                  className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Secondary Link (blank = dismiss)</label>
                <input
                  value={editing.secondaryCtaLink || ''}
                  onChange={(e) => {
                    setEditing({ ...editing, secondaryCtaLink: e.target.value });
                    markDirty(true);
                  }}
                  placeholder="Optional /shop or empty"
                  className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
                />
              </div>
            </div>

            {/* Glassmorphism Style Controls */}
            <div className="p-4 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] space-y-3">
              <div className="text-xs font-bold">Glassmorphism &amp; Dimensions</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block font-medium mb-1">Width ({editing.maxWidthPx}px)</label>
                  <input
                    type="range"
                    min={320}
                    max={740}
                    step={10}
                    value={editing.maxWidthPx}
                    onChange={(e) => {
                      setEditing({ ...editing, maxWidthPx: Number(e.target.value) });
                      markDirty(true);
                    }}
                    className="w-full accent-[var(--dhr-accent)]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    Glass Opacity ({Math.round(editing.glassOpacity * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0.3}
                    max={0.95}
                    step={0.05}
                    value={editing.glassOpacity}
                    onChange={(e) => {
                      setEditing({ ...editing, glassOpacity: Number(e.target.value) });
                      markDirty(true);
                    }}
                    className="w-full accent-[var(--dhr-accent)]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Blur ({editing.backdropBlurPx}px)</label>
                  <input
                    type="range"
                    min={6}
                    max={36}
                    step={2}
                    value={editing.backdropBlurPx}
                    onChange={(e) => {
                      setEditing({ ...editing, backdropBlurPx: Number(e.target.value) });
                      markDirty(true);
                    }}
                    className="w-full accent-[var(--dhr-accent)]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    Backdrop Dark ({Math.round(editing.overlayOpacity * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0.15}
                    max={0.85}
                    step={0.05}
                    value={editing.overlayOpacity}
                    onChange={(e) => {
                      setEditing({ ...editing, overlayOpacity: Number(e.target.value) });
                      markDirty(true);
                    }}
                    className="w-full accent-[var(--dhr-accent)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
                <div>
                  <label className="block font-medium mb-1">Height Mode</label>
                  <select
                    value={editing.heightMode}
                    onChange={(e) => {
                      setEditing({
                        ...editing,
                        heightMode: e.target.value as 'auto' | 'compact' | 'tall',
                      });
                      markDirty(true);
                    }}
                    className="w-full h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                  >
                    <option value="compact">Compact</option>
                    <option value="auto">Balanced Auto</option>
                    <option value="tall">Tall Showcase</option>
                  </select>
                </div>
                <label className="space-y-1">
                  <span className="block font-medium">Text Color</span>
                  <input
                    type="color"
                    value={editing.textColor}
                    onChange={(e) => {
                      setEditing({ ...editing, textColor: e.target.value });
                      markDirty(true);
                    }}
                    className="w-full h-9 rounded border border-[var(--dhr-border)] cursor-pointer"
                  />
                </label>
                <label className="space-y-1">
                  <span className="block font-medium">Button Bg</span>
                  <input
                    type="color"
                    value={editing.buttonBgColor}
                    onChange={(e) => {
                      setEditing({ ...editing, buttonBgColor: e.target.value });
                      markDirty(true);
                    }}
                    className="w-full h-9 rounded border border-[var(--dhr-border)] cursor-pointer"
                  />
                </label>
                <label className="space-y-1">
                  <span className="block font-medium">Button Text</span>
                  <input
                    type="color"
                    value={editing.buttonTextColor}
                    onChange={(e) => {
                      setEditing({ ...editing, buttonTextColor: e.target.value });
                      markDirty(true);
                    }}
                    className="w-full h-9 rounded border border-[var(--dhr-border)] cursor-pointer"
                  />
                </label>
              </div>
            </div>

            {/* Schedule, Targeting & Frequency */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Delay (Seconds)</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  step={0.5}
                  value={editing.delaySeconds}
                  onChange={(e) => {
                    setEditing({ ...editing, delaySeconds: Number(e.target.value) });
                    markDirty(true);
                  }}
                  className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Show Frequency</label>
                <select
                  value={editing.frequency}
                  onChange={(e) => {
                    setEditing({ ...editing, frequency: e.target.value as PopupFrequency });
                    markDirty(true);
                  }}
                  className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                >
                  <option value="once_session">Once per Session</option>
                  <option value="once_day">Once per Day</option>
                  <option value="once_visitor">Once per Visitor</option>
                  <option value="always">Every Page Visit</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Device Target</label>
                <select
                  value={editing.deviceTarget}
                  onChange={(e) => {
                    setEditing({
                      ...editing,
                      deviceTarget: e.target.value as PopupDeviceTarget,
                    });
                    markDirty(true);
                  }}
                  className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                >
                  <option value="both">Desktop &amp; Mobile</option>
                  <option value="desktop">Desktop Only</option>
                  <option value="mobile">Mobile Only</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Start Schedule (Optional)</label>
                <input
                  type="datetime-local"
                  value={editing.startAt ? editing.startAt.slice(0, 16) : ''}
                  onChange={(e) => {
                    setEditing({
                      ...editing,
                      startAt: e.target.value ? new Date(e.target.value).toISOString() : '',
                    });
                    markDirty(true);
                  }}
                  className="w-full h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">End / Auto-Expire (Optional)</label>
                <input
                  type="datetime-local"
                  value={editing.endAt ? editing.endAt.slice(0, 16) : ''}
                  onChange={(e) => {
                    setEditing({
                      ...editing,
                      endAt: e.target.value ? new Date(e.target.value).toISOString() : '',
                    });
                    markDirty(true);
                  }}
                  className="w-full h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Target Pages (* = all)</label>
                <input
                  value={targetPagesText}
                  onChange={(e) => {
                    setTargetPagesText(e.target.value);
                    markDirty(true);
                  }}
                  placeholder="*, /, /shop, /product/"
                  className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={saving || uploadingMedia}
                className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {saving ? <ActionButtonLoader inverted label="Saving..." /> : 'Save Popup Campaign'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  markDirty(false);
                }}
                className="px-4 py-2.5 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>

          {/* Right: Live Glassmorphism Preview */}
          <div className="xl:col-span-5 space-y-2.5 lg:sticky lg:top-20">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--dhr-muted)]">
              Live Glassmorphism Preview
            </div>
            <div
              className="relative rounded-2xl overflow-hidden border border-[var(--dhr-border)] min-h-[420px] p-4 flex items-center justify-center"
              style={{
                background:
                  'linear-gradient(135deg, #2B1F17 0%, #7A4E2D 45%, #D9B791 100%)',
              }}
            >
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  backgroundColor: `rgba(18, 14, 10, ${Math.min(
                    0.85,
                    Math.max(0.1, editing.overlayOpacity)
                  )})`,
                }}
              />
              <div className="relative z-10 w-full flex justify-center">
                <PromoPopupCard
                  campaign={editing}
                  lang={lang}
                  isPreview
                  onClose={() => {}}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Existing Campaigns List */}
      {campaigns.length === 0 && !editing ? (
        <div className="p-8 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-center space-y-2">
          <p className="text-sm font-semibold">No promotional popup campaigns created yet.</p>
          <p className="text-xs text-[var(--dhr-muted)]">
            Create a glassmorphism popup to highlight flash sales, discount codes, or seasonal launches.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {campaigns.map((camp) => (
            <div
              key={camp.id}
              className="p-4 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        camp.enabled
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-[var(--dhr-surface)] text-[var(--dhr-muted)]'
                      }`}
                    >
                      {camp.enabled ? 'ACTIVE' : 'PAUSED'}
                    </span>
                    <span className="text-xs font-semibold text-[var(--dhr-muted)]">
                      {camp.frequency.replace('_', ' ')} · {camp.deviceTarget}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold truncate">{camp.name}</h3>
                  <p className="text-xs text-[var(--dhr-muted)] truncate">{camp.headlineEn}</p>
                </div>
                {camp.slides?.[0]?.url && (
                  <img
                    src={camp.slides[0].url}
                    alt=""
                    className="w-14 h-14 rounded-xl object-cover border border-[var(--dhr-border)] shrink-0"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--dhr-border)] text-xs">
                <span className="text-[11px] text-[var(--dhr-muted)]">
                  {camp.slides?.length || 0} slide(s) · {camp.delaySeconds}s delay
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      persistCampaigns(
                        campaigns.map((c) =>
                          c.id === camp.id ? { ...c, enabled: !c.enabled } : c
                        )
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-[var(--dhr-surface)] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {camp.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    <span>{camp.enabled ? 'Enabled' : 'Paused'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(camp)}
                    className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] cursor-pointer"
                    title="Edit popup"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const cloned: PopupCampaign = {
                        ...camp,
                        id: `popup-${Date.now()}`,
                        name: `${camp.name} (Copy)`,
                        enabled: false,
                      };
                      void persistCampaigns([...campaigns, cloned]);
                    }}
                    className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] cursor-pointer"
                    title="Duplicate popup"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await moveToRecycleBin({
                        itemType: 'popup',
                        originalId: camp.id,
                        titleEn: camp.name || camp.headlineEn,
                        titleBn: camp.headlineBn || camp.name,
                        deletedBy: adminAccount?.name || 'Admin',
                        payload: camp as unknown as Record<string, unknown>,
                      });
                      await persistCampaigns(campaigns.filter((c) => c.id !== camp.id));
                      showToast('পপআপ রিসাইকেল বিনে সরানো হয়েছে — চাইলে পুনরুদ্ধার করতে পারবেন', 'info');
                    }}
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                    title="Delete popup"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
