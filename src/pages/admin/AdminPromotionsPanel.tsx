import React, { useEffect, useState } from 'react';
import { Check, Megaphone, Search, Sparkles, Zap } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_ANNOUNCEMENT, DEFAULT_FLASH_SALE } from '../../data/initialData';
import { saveSettingsSectionAdmin } from '../../services/firestoreService';
import { AnnouncementSettings, FlashSaleSettings } from '../../types';
import { ActionButtonLoader } from '../../components/BrandedLoader';

interface AdminPromotionsPanelProps {
  onDirtyChange?: (dirty: boolean) => void;
}

export const AdminPromotionsPanel: React.FC<AdminPromotionsPanelProps> = ({
  onDirtyChange,
}) => {
  const { settings, products, showToast } = useStore();
  const [ann, setAnn] = useState<AnnouncementSettings>(
    settings.announcement || DEFAULT_ANNOUNCEMENT
  );
  const [flash, setFlash] = useState<FlashSaleSettings>(
    settings.flashSale || DEFAULT_FLASH_SALE
  );
  const [savingAnn, setSavingAnn] = useState(false);
  const [savingFlash, setSavingFlash] = useState(false);
  const [productSearch, setProductSearch] = useState('');

  useEffect(() => {
    setAnn(settings.announcement || DEFAULT_ANNOUNCEMENT);
    setFlash(settings.flashSale || DEFAULT_FLASH_SALE);
    onDirtyChange?.(false);
  }, [settings.announcement, settings.flashSale, onDirtyChange]);

  const handleSaveAnn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAnn(true);
    try {
      await saveSettingsSectionAdmin('announcement', ann);
      onDirtyChange?.(false);
      showToast('Announcement bar updated live!', 'success');
    } finally {
      setSavingAnn(false);
    }
  };

  const handleSaveFlash = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFlash(true);
    try {
      await saveSettingsSectionAdmin('flashSale', flash);
      onDirtyChange?.(false);
      showToast('Flash Sale campaign updated!', 'success');
    } finally {
      setSavingFlash(false);
    }
  };

  const extendEndByHours = (hours: number) => {
    const end = new Date(Date.now() + hours * 3600 * 1000).toISOString();
    setFlash({ ...flash, startAt: flash.startAt || new Date().toISOString(), endAt: end });
    onDirtyChange?.(true);
  };

  const filteredProducts = products.filter((p) => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.nameEn.toLowerCase().includes(q) ||
      p.nameBn.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-8 max-w-5xl">
      {/* Announcement Bar Manager */}
      <form
        onSubmit={handleSaveAnn}
        className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--dhr-border)] pb-3">
          <div>
            <h2 className="font-display text-xl font-bold flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-[var(--dhr-accent)]" />
              <span>Announcement Bar Manager</span>
            </h2>
            <p className="text-xs text-[var(--dhr-muted)]">
              Displayed cleanly above the sticky storefront header with optional scrolling marquee and scheduling.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={ann.enabled}
              onChange={(e) => {
                setAnn({ ...ann, enabled: e.target.checked });
                onDirtyChange?.(true);
              }}
            />
            <span>Show Announcement Bar</span>
          </label>
        </div>

        {/* Live Bar Preview */}
        <div
          style={{
            backgroundColor: ann.bgColor || '#1F1A16',
            color: ann.textColor || '#FFFDF8',
          }}
          className="rounded-xl px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{ann.textEn || 'Announcement preview text...'}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Announcement Text (English) *</label>
            <input
              required
              value={ann.textEn}
              onChange={(e) => {
                setAnn({ ...ann, textEn: e.target.value });
                onDirtyChange?.(true);
              }}
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">বার্তা (বাংলা)</label>
            <input
              value={ann.textBn}
              onChange={(e) => {
                setAnn({ ...ann, textBn: e.target.value });
                onDirtyChange?.(true);
              }}
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          <div className="sm:col-span-2">
            <label className="block font-semibold mb-1">Click Link (Optional)</label>
            <input
              value={ann.link || ''}
              onChange={(e) => {
                setAnn({ ...ann, link: e.target.value });
                onDirtyChange?.(true);
              }}
              placeholder="/shop?filter=offers"
              className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Icon</label>
            <select
              value={ann.icon || 'sparkles'}
              onChange={(e) => {
                setAnn({ ...ann, icon: e.target.value });
                onDirtyChange?.(true);
              }}
              className="w-full h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
            >
              <option value="snowflake">Snowflake (Winter)</option>
              <option value="sparkles">Sparkles</option>
              <option value="megaphone">Megaphone</option>
              <option value="zap">Flash Zap</option>
              <option value="truck">Truck Delivery</option>
              <option value="tag">Discount Tag</option>
              <option value="none">No Icon</option>
            </select>
          </div>
          <label className="space-y-1">
            <span className="block font-semibold">Bar Bg</span>
            <input
              type="color"
              value={ann.bgColor}
              onChange={(e) => {
                setAnn({ ...ann, bgColor: e.target.value });
                onDirtyChange?.(true);
              }}
              className="w-full h-9 rounded border border-[var(--dhr-border)] cursor-pointer"
            />
          </label>
          <label className="space-y-1">
            <span className="block font-semibold">Text Color</span>
            <input
              type="color"
              value={ann.textColor}
              onChange={(e) => {
                setAnn({ ...ann, textColor: e.target.value });
                onDirtyChange?.(true);
              }}
              className="w-full h-9 rounded border border-[var(--dhr-border)] cursor-pointer"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs items-end">
          <div>
            <label className="block font-semibold mb-1">Start At (Optional)</label>
            <input
              type="datetime-local"
              value={ann.startAt ? ann.startAt.slice(0, 16) : ''}
              onChange={(e) => {
                setAnn({
                  ...ann,
                  startAt: e.target.value ? new Date(e.target.value).toISOString() : '',
                });
                onDirtyChange?.(true);
              }}
              className="w-full h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">End At (Optional)</label>
            <input
              type="datetime-local"
              value={ann.endAt ? ann.endAt.slice(0, 16) : ''}
              onChange={(e) => {
                setAnn({
                  ...ann,
                  endAt: e.target.value ? new Date(e.target.value).toISOString() : '',
                });
                onDirtyChange?.(true);
              }}
              className="w-full h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
            />
          </div>
          <label className="inline-flex items-center gap-2 h-9 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={ann.scrolling}
              onChange={(e) => {
                setAnn({ ...ann, scrolling: e.target.checked });
                onDirtyChange?.(true);
              }}
            />
            <span>Scrolling Marquee Text</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={savingAnn}
          className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {savingAnn ? (
            <ActionButtonLoader inverted label="Saving..." />
          ) : (
            <>
              <Check className="w-4 h-4" />
              <span>Save Announcement Bar</span>
            </>
          )}
        </button>
      </form>

      {/* Flash Sale Campaign Manager */}
      <form
        onSubmit={handleSaveFlash}
        className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--dhr-border)] pb-3">
          <div>
            <h2 className="font-display text-xl font-bold flex items-center gap-2">
              <Zap className="w-5 h-5 text-[var(--dhr-accent)]" />
              <span>Flash Sale Countdown Campaign</span>
            </h2>
            <p className="text-xs text-[var(--dhr-muted)]">
              Powers the live 1-second countdown Flash Sale showcase on your storefront and auto-hides when expired.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={flash.enabled}
              onChange={(e) => {
                setFlash({ ...flash, enabled: e.target.checked });
                onDirtyChange?.(true);
              }}
            />
            <span>Enable Flash Sale</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Campaign Name (EN)</label>
            <input
              required
              value={flash.campaignNameEn}
              onChange={(e) => {
                setFlash({ ...flash, campaignNameEn: e.target.value });
                onDirtyChange?.(true);
              }}
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">ক্যাম্পেইনের নাম (বাংলা)</label>
            <input
              value={flash.campaignNameBn}
              onChange={(e) => {
                setFlash({ ...flash, campaignNameBn: e.target.value });
                onDirtyChange?.(true);
              }}
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Subtitle (EN)</label>
            <input
              value={flash.subtitleEn || ''}
              onChange={(e) => {
                setFlash({ ...flash, subtitleEn: e.target.value });
                onDirtyChange?.(true);
              }}
              className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">উপ-শিরোনাম (বাংলা)</label>
            <input
              value={flash.subtitleBn || ''}
              onChange={(e) => {
                setFlash({ ...flash, subtitleBn: e.target.value });
                onDirtyChange?.(true);
              }}
              className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Badge (EN)</label>
            <input
              value={flash.discountBadgeEn}
              onChange={(e) => {
                setFlash({ ...flash, discountBadgeEn: e.target.value });
                onDirtyChange?.(true);
              }}
              className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">ব্যাজ (বাংলা)</label>
            <input
              value={flash.discountBadgeBn}
              onChange={(e) => {
                setFlash({ ...flash, discountBadgeBn: e.target.value });
                onDirtyChange?.(true);
              }}
              className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Discount %</label>
            <input
              type="number"
              min={0}
              max={95}
              value={flash.discountPercent}
              onChange={(e) => {
                setFlash({ ...flash, discountPercent: Number(e.target.value) });
                onDirtyChange?.(true);
              }}
              className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
            />
          </div>
          <label className="space-y-1">
            <span className="block font-semibold">Banner Color</span>
            <input
              type="color"
              value={flash.bannerColor}
              onChange={(e) => {
                setFlash({ ...flash, bannerColor: e.target.value });
                onDirtyChange?.(true);
              }}
              className="w-full h-9 rounded border border-[var(--dhr-border)] cursor-pointer"
            />
          </label>
          <label className="space-y-1">
            <span className="block font-semibold">Text Color</span>
            <input
              type="color"
              value={flash.textColor}
              onChange={(e) => {
                setFlash({ ...flash, textColor: e.target.value });
                onDirtyChange?.(true);
              }}
              className="w-full h-9 rounded border border-[var(--dhr-border)] cursor-pointer"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs items-end">
          <div>
            <label className="block font-semibold mb-1">Start Datetime</label>
            <input
              type="datetime-local"
              value={flash.startAt ? flash.startAt.slice(0, 16) : ''}
              onChange={(e) => {
                setFlash({
                  ...flash,
                  startAt: e.target.value ? new Date(e.target.value).toISOString() : '',
                });
                onDirtyChange?.(true);
              }}
              className="w-full h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">End / Countdown Target *</label>
            <input
              type="datetime-local"
              value={flash.endAt ? flash.endAt.slice(0, 16) : ''}
              onChange={(e) => {
                setFlash({
                  ...flash,
                  endAt: e.target.value ? new Date(e.target.value).toISOString() : '',
                });
                onDirtyChange?.(true);
              }}
              className="w-full h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => extendEndByHours(24)}
              className="h-9 px-3 rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] font-semibold cursor-pointer"
            >
              Set +24 Hours
            </button>
            <button
              type="button"
              onClick={() => extendEndByHours(72)}
              className="h-9 px-3 rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] font-semibold cursor-pointer"
            >
              Set +72 Hours
            </button>
          </div>
        </div>

        {/* Product Picker */}
        <div className="p-4 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold">
              Featured Flash Sale Products ({flash.productIds.length} selected)
            </span>
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-[var(--dhr-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Filter products..."
                className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
            {filteredProducts.map((p) => {
              const checked = flash.productIds.includes(p.id);
              return (
                <label
                  key={p.id}
                  className={`p-2 rounded-xl border text-xs flex items-center gap-2 cursor-pointer ${
                    checked
                      ? 'bg-[var(--dhr-card)] border-[var(--dhr-accent)]'
                      : 'bg-[var(--dhr-card)]/60 border-[var(--dhr-border)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const nextIds = e.target.checked
                        ? [...flash.productIds, p.id]
                        : flash.productIds.filter((id) => id !== p.id);
                      setFlash({ ...flash, productIds: nextIds });
                      onDirtyChange?.(true);
                    }}
                  />
                  {p.images?.[0] && (
                    <img
                      src={p.images[0]}
                      alt=""
                      className="w-8 h-8 rounded object-cover shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{p.nameEn}</div>
                    <div className="text-[11px] text-[var(--dhr-muted)] tabular-nums">
                      ৳{(p.discountPrice ?? p.price).toLocaleString()}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={savingFlash}
          className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {savingFlash ? (
            <ActionButtonLoader inverted label="Saving..." />
          ) : (
            <>
              <Check className="w-4 h-4" />
              <span>Save Flash Sale Campaign</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};
