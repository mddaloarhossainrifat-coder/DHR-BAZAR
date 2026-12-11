import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Maximize2,
  Monitor,
  RotateCcw,
  Save,
  Smartphone,
  Tablet,
  Trash2,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_LAYOUT_SIZE } from '../../data/initialData';
import {
  discardCustomizationDraftModule,
  publishCustomizationModules,
  recordAdminAuditLog,
  saveCustomizationDraftModule,
} from '../../services/firestoreService';
import {
  DeviceBreakpoint,
  LayoutSizeSettings,
  LayoutSizeTargetKey,
  ResponsiveBoxSize,
} from '../../types';
import { ActionButtonLoader } from '../../components/BrandedLoader';
import { CustomizationPublishBar } from '../../components/admin/CustomizationPublishBar';

interface TargetMeta {
  key: LayoutSizeTargetKey;
  labelEn: string;
  labelBn: string;
  descEn: string;
  defaultW: number;
  defaultH: number;
  hasImageControl?: boolean;
  hasGapControl?: boolean;
}

const TARGET_META: TargetMeta[] = [
  {
    key: 'header',
    labelEn: 'Top Header',
    labelBn: 'হেডার বার',
    descEn: 'Top logo, search & account header bar',
    defaultW: 100,
    defaultH: 72,
  },
  {
    key: 'navigation',
    labelEn: 'Navigation Bar',
    labelBn: 'নেভিগেশন মেনু',
    descEn: 'Classic nav strip or Glass Pill menu bar',
    defaultW: 100,
    defaultH: 52,
    hasGapControl: true,
  },
  {
    key: 'hero',
    labelEn: 'Hero Banner',
    labelBn: 'হিরো ব্যানার',
    descEn: 'Homepage main slider showcase & trust banner',
    defaultW: 100,
    defaultH: 470,
    hasImageControl: true,
  },
  {
    key: 'promoBanner',
    labelEn: 'Promo Offer Strip',
    labelBn: 'প্রোমো অফার বার',
    descEn: 'Coupon / campaign strip under hero',
    defaultW: 100,
    defaultH: 64,
  },
  {
    key: 'categories',
    labelEn: 'Category Grid',
    labelBn: 'ক্যাটাগরি গ্রিড',
    descEn: 'Shop by category horizontal / grid strip',
    defaultW: 100,
    defaultH: 150,
    hasGapControl: true,
  },
  {
    key: 'flashSale',
    labelEn: 'Flash Sale Section',
    labelBn: 'ফ্ল্যাশ সেল',
    descEn: 'Countdown flash deal container & product grid',
    defaultW: 100,
    defaultH: 420,
    hasGapControl: true,
  },
  {
    key: 'quickDeal',
    labelEn: 'Quick Deal Showcase',
    labelBn: 'কুইক ডিল সেকশন',
    descEn: 'Tabbed deal showcase card & product grid',
    defaultW: 100,
    defaultH: 460,
    hasGapControl: true,
  },
  {
    key: 'productCollections',
    labelEn: 'Product Collections',
    labelBn: 'প্রোডাক্ট কালেকশন',
    descEn: 'Featured, New Arrivals & Best Sellers sections',
    defaultW: 100,
    defaultH: 420,
    hasGapControl: true,
  },
  {
    key: 'productCards',
    labelEn: 'Product Cards & Images',
    labelBn: 'প্রোডাক্ট কার্ড ও ছবি',
    descEn: 'Individual product card height, width & image frame',
    defaultW: 100,
    defaultH: 340,
    hasImageControl: true,
  },
  {
    key: 'reviews',
    labelEn: 'Trust & Customer Reviews',
    labelBn: 'বিশ্বস্ততা ও রিভিউ',
    descEn: 'Bangladesh service highlights & review cards',
    defaultW: 100,
    defaultH: 290,
    hasGapControl: true,
  },
  {
    key: 'newsletter',
    labelEn: 'Newsletter Box',
    labelBn: 'নিউজলেটার বক্স',
    descEn: 'Email subscription section above footer',
    defaultW: 100,
    defaultH: 155,
  },
  {
    key: 'footer',
    labelEn: 'Site Footer',
    labelBn: 'ফুটার সেকশন',
    descEn: 'Bottom links, contact info & watermark footer',
    defaultW: 100,
    defaultH: 320,
    hasGapControl: true,
  },
];

const BREAKPOINT_INFO: Record<
  DeviceBreakpoint,
  {
    labelEn: string;
    labelBn: string;
    range: string;
    icon: React.ComponentType<{ className?: string }>;
    canvasMaxW: string;
    aspectLabel: string;
  }
> = {
  desktop: {
    labelEn: 'Desktop',
    labelBn: 'ডেস্কটপ',
    range: '>= 1024px',
    icon: Monitor,
    canvasMaxW: '100%',
    aspectLabel: 'Desktop Viewport (Isolated >=1024px)',
  },
  tablet: {
    labelEn: 'Tablet',
    labelBn: 'ট্যাবলেট',
    range: '768px – 1023px',
    icon: Tablet,
    canvasMaxW: '560px',
    aspectLabel: 'Tablet Viewport (Isolated 768–1023px)',
  },
  mobile: {
    labelEn: 'Mobile',
    labelBn: 'মোবাইল',
    range: '< 768px',
    icon: Smartphone,
    canvasMaxW: '340px',
    aspectLabel: 'Mobile Viewport (Isolated <768px)',
  },
};

const cloneLayoutSettings = (src?: LayoutSizeSettings): LayoutSizeSettings => ({
  enabled: src?.enabled ?? DEFAULT_LAYOUT_SIZE.enabled,
  targets: TARGET_META.reduce((acc, meta) => {
    const t = src?.targets?.[meta.key];
    acc[meta.key] = {
      desktop: { ...(t?.desktop || {}) },
      tablet: { ...(t?.tablet || {}) },
      mobile: { ...(t?.mobile || {}) },
    };
    return acc;
  }, {} as LayoutSizeSettings['targets']),
  updatedAtIso: src?.updatedAtIso,
});

const countOverrides = (box?: ResponsiveBoxSize): number => {
  if (!box) return 0;
  return Object.values(box).filter((v) => typeof v === 'number' && Number.isFinite(v)).length;
};

interface SliderRowProps {
  label: string;
  value: number | null | undefined;
  placeholder: string;
  unit: string;
  min: number;
  max: number;
  step?: number;
  onChange: (next: number | null) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  placeholder,
  unit,
  min,
  max,
  step = 1,
  onChange,
}) => {
  const hasVal = typeof value === 'number' && Number.isFinite(value);
  const sliderVal = hasVal ? Math.max(min, Math.min(max, value as number)) : Math.round((min + max) / 2);

  return (
    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-800">{label}</span>
        <div className="flex items-center gap-1.5">
          <div className="relative flex items-center">
            <input
              type="number"
              min={min}
              max={max}
              step={step}
              value={hasVal ? value : ''}
              placeholder={placeholder}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw === '') {
                  onChange(null);
                  return;
                }
                const parsed = Number(raw);
                if (Number.isFinite(parsed)) {
                  onChange(Math.max(min, Math.min(max, Math.round(parsed))));
                }
              }}
              className="w-20 h-7 px-2 pr-6 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#1677FF]"
            />
            <span className="absolute right-2 text-[10px] text-slate-400 pointer-events-none">
              {unit}
            </span>
          </div>
          {hasVal && (
            <button
              type="button"
              title="Reset property to default"
              onClick={() => onChange(null)}
              className="h-7 w-7 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-rose-600 hover:border-rose-200 flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={sliderVal}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#1677FF] cursor-pointer h-1.5"
      />
      <div className="flex justify-between text-[10px] text-slate-400">
        <span>
          {min}
          {unit}
        </span>
        <span className={hasVal ? 'text-[#1677FF] font-semibold' : ''}>
          {hasVal ? `${value}${unit}` : `Default (${placeholder})`}
        </span>
        <span>
          {max}
          {unit}
        </span>
      </div>
    </div>
  );
};

interface AdminLayoutSizeManagerPanelProps {
  onDirtyChange?: (dirty: boolean) => void;
}

export const AdminLayoutSizeManagerPanel: React.FC<AdminLayoutSizeManagerPanelProps> = ({
  onDirtyChange,
}) => {
  const { lang, settings, adminAccount, showToast } = useStore();
  const draftOverride = settings.visualDraft?.layoutSize;
  const hydratedLayout = draftOverride || settings.layoutSize;
  const [draft, setDraft] = useState<LayoutSizeSettings>(() =>
    cloneLayoutSettings(hydratedLayout)
  );
  const [device, setDevice] = useState<DeviceBreakpoint>('desktop');
  const [selectedTarget, setSelectedTarget] = useState<LayoutSizeTargetKey>('hero');
  const [isDirty, setIsDirty] = useState(false);
  const dirtyRef = useRef(false);
  const [saving, setSaving] = useState(false);

  // Sync when global settings refresh ONLY if user has no unsaved edits
  useEffect(() => {
    if (dirtyRef.current) return;
    setDraft(cloneLayoutSettings(draftOverride || settings.layoutSize));
    setIsDirty(false);
    onDirtyChange?.(false);
  }, [settings.layoutSize, draftOverride, onDirtyChange]);

  const activeMeta = useMemo(
    () => TARGET_META.find((t) => t.key === selectedTarget) || TARGET_META[0],
    [selectedTarget]
  );

  const activeBox: ResponsiveBoxSize = useMemo(
    () => draft.targets[selectedTarget]?.[device] || {},
    [draft, selectedTarget, device]
  );

  const markDirty = () => {
    dirtyRef.current = true;
    setIsDirty(true);
    onDirtyChange?.(true);
  };

  const updateField = (field: keyof ResponsiveBoxSize, val: number | null) => {
    setDraft((prev) => ({
      ...prev,
      enabled: true,
      targets: {
        ...prev.targets,
        [selectedTarget]: {
          ...prev.targets[selectedTarget],
          [device]: {
            ...prev.targets[selectedTarget]?.[device],
            [field]: val,
          },
        },
      },
    }));
    markDirty();
  };

  // Interactive draggable resize canvas state
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [dragMode, setDragMode] = useState<'height' | 'width' | 'both' | null>(null);
  const dragOriginRef = useRef<{
    x: number;
    y: number;
    startH: number;
    startW: number;
    canvasW: number;
  } | null>(null);

  const effectiveWidthPct =
    typeof activeBox.widthPct === 'number' && Number.isFinite(activeBox.widthPct)
      ? Math.max(25, Math.min(100, activeBox.widthPct))
      : activeMeta.defaultW;

  const effectiveHeightPx =
    typeof activeBox.heightPx === 'number' && Number.isFinite(activeBox.heightPx)
      ? Math.max(40, Math.min(900, activeBox.heightPx))
      : activeMeta.defaultH;

  // Scaled preview pixel height inside the canvas (fits cleanly inside ~340px max box)
  const previewBoxHeight = Math.max(54, Math.min(340, Math.round(effectiveHeightPx * 0.55)));

  const startResizeDrag = (
    mode: 'height' | 'width' | 'both',
    e: React.PointerEvent<HTMLButtonElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const canvasW = canvasRef.current?.clientWidth || 520;
    dragOriginRef.current = {
      x: e.clientX,
      y: e.clientY,
      startH: effectiveHeightPx,
      startW: effectiveWidthPct,
      canvasW,
    };
    setDragMode(mode);
  };

  const handleResizeMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragMode || !dragOriginRef.current) return;
    const { x, y, startH, startW, canvasW } = dragOriginRef.current;
    const dx = e.clientX - x;
    const dy = e.clientY - y;

    setDraft((prev) => {
      const curBox = prev.targets[selectedTarget]?.[device] || {};
      const nextBox: ResponsiveBoxSize = { ...curBox };

      if (dragMode === 'height' || dragMode === 'both') {
        nextBox.heightPx = Math.max(40, Math.min(1000, Math.round(startH + dy * 1.8)));
      }
      if (dragMode === 'width' || dragMode === 'both') {
        const deltaPct = (dx / Math.max(220, canvasW - 32)) * 100;
        nextBox.widthPct = Math.max(25, Math.min(100, Math.round(startW + deltaPct)));
      }

      return {
        ...prev,
        enabled: true,
        targets: {
          ...prev.targets,
          [selectedTarget]: {
            ...prev.targets[selectedTarget],
            [device]: nextBox,
          },
        },
      };
    });
    markDirty();
  };

  const stopResizeDrag = () => {
    setDragMode(null);
    dragOriginRef.current = null;
  };

  const copyDesktopToDevice = (targetDevice: 'tablet' | 'mobile') => {
    setDraft((prev) => ({
      ...prev,
      enabled: true,
      targets: {
        ...prev.targets,
        [selectedTarget]: {
          ...prev.targets[selectedTarget],
          [targetDevice]: { ...(prev.targets[selectedTarget]?.desktop || {}) },
        },
      },
    }));
    setDevice(targetDevice);
    markDirty();
    showToast(
      `Desktop settings copied to ${targetDevice} for ${activeMeta.labelEn}`,
      'success'
    );
  };

  const resetCurrentTargetDevice = () => {
    setDraft((prev) => ({
      ...prev,
      targets: {
        ...prev.targets,
        [selectedTarget]: {
          ...prev.targets[selectedTarget],
          [device]: {},
        },
      },
    }));
    markDirty();
    showToast(`Reset ${activeMeta.labelEn} (${device}) to storefront defaults`, 'info');
  };

  const resetAllLayoutSizes = () => {
    setDraft(cloneLayoutSettings(DEFAULT_LAYOUT_SIZE));
    markDirty();
    showToast('All layout sizes reset to defaults (click Save Draft or Publish Live)', 'info');
  };

  const handleSaveDraft = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const cleanPayload: LayoutSizeSettings = {
        ...cloneLayoutSettings(draft),
        updatedAtIso: new Date().toISOString(),
      };
      await saveCustomizationDraftModule('layoutSize', cleanPayload, settings.visualDraft);
      dirtyRef.current = false;
      setIsDirty(false);
      onDirtyChange?.(false);
      showToast('লেআউট সাইজ ড্রাফটে সেভ হয়েছে (লাইভ নয়)।', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Draft save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardDraft = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await discardCustomizationDraftModule('layoutSize', settings.visualDraft);
      dirtyRef.current = false;
      setIsDirty(false);
      setDraft(cloneLayoutSettings(settings.layoutSize));
      onDirtyChange?.(false);
      showToast('ড্রাফট বাতিল করে লাইভ সাইজ সেটিংস ফিরিয়ে আনা হয়েছে।', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Discard failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const cleanPayload: LayoutSizeSettings = {
        ...cloneLayoutSettings(draft),
        updatedAtIso: new Date().toISOString(),
      };
      await publishCustomizationModules({
        updates: { layoutSize: cleanPayload },
        clearDraftKeys: ['layoutSize'],
        currentSettings: settings,
        actor: adminAccount,
        actionLabelBn: `রেসপনসিভ সাইজ আপডেট (${activeMeta.labelBn})`,
        actionLabelEn: `Updated Responsive Layout & Size (${activeMeta.labelEn} / ${device})`,
        module: 'layoutSize',
      });
      if (adminAccount) {
        await recordAdminAuditLog(
          adminAccount,
          'update_layout_size',
          'settings/layoutSize',
          `Published responsive layout size overrides (${selectedTarget} / ${device})`
        );
      }
      dirtyRef.current = false;
      setIsDirty(false);
      onDirtyChange?.(false);
      showToast('রেসপনসিভ লেআউট ও সাইজ গ্লোবালি পাবলিশ হয়েছে!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const totalOverrides = useMemo(
    () =>
      TARGET_META.reduce(
        (sum, m) =>
          sum +
          countOverrides(draft.targets[m.key]?.desktop) +
          countOverrides(draft.targets[m.key]?.tablet) +
          countOverrides(draft.targets[m.key]?.mobile),
        0
      ),
    [draft]
  );

  const BpIcon = BREAKPOINT_INFO[device].icon;

  return (
    <div className="space-y-6">
      {/* Header Control Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#EEF5FC] text-[#1677FF] flex items-center justify-center">
              <Maximize2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                রেসপনসিভ লেআউট ও সাইজ কন্ট্রোল (Responsive Size Manager)
              </h2>
              <p className="text-xs text-slate-500">
                ড্র্যাগ করে বা স্লাইডার দিয়ে Desktop, Tablet এবং Mobile ভিউপোর্টের সাইজ আলাদাভাবে কাস্টমাইজ করুন।
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.enabled}
              onChange={(e) => {
                setDraft((prev) => ({ ...prev, enabled: e.target.checked }));
                markDirty();
              }}
              className="rounded border-slate-300 text-[#1677FF] focus:ring-[#1677FF]"
            />
            <span>Overrides Active ({totalOverrides})</span>
          </label>

          <button
            type="button"
            onClick={resetAllLayoutSizes}
            className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
            <span>Reset All</span>
          </button>

          <button
            type="button"
            onClick={handlePublish}
            disabled={saving}
            className="h-9 px-4 rounded-xl bg-[#0E223D] hover:bg-[#16345C] text-white text-xs font-semibold inline-flex items-center gap-2 shadow-sm disabled:opacity-60 cursor-pointer"
          >
            {saving ? (
              <ActionButtonLoader inverted label="Saving..." />
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>Save & Publish Globally</span>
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
        busy={saving}
        onSaveDraft={handleSaveDraft}
        onDiscardDraft={handleDiscardDraft}
        onPublishLive={handlePublish}
      />

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Target Section Selector */}
        <div className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-3 h-fit">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Storefront Elements (12 Targets)
            </h3>
            <span className="text-[11px] font-semibold text-[#1677FF]">
              {BREAKPOINT_INFO[device].labelEn}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2">
            {TARGET_META.map((item) => {
              const selected = item.key === selectedTarget;
              const deviceRules = countOverrides(draft.targets[item.key]?.[device]);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSelectedTarget(item.key)}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                    selected
                      ? 'bg-[#EEF5FC] border-[#1677FF] shadow-xs'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {item.labelBn} · {item.labelEn}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {item.descEn}
                    </div>
                  </div>
                  {deviceRules > 0 && (
                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#1677FF] text-white text-[10px] font-bold">
                      {deviceRules}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Device Switcher, Interactive Drag Canvas & Precision Sliders */}
        <div className="xl:col-span-8 space-y-5">
          {/* Device Breakpoint Tabs */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 gap-1">
                {(['desktop', 'tablet', 'mobile'] as DeviceBreakpoint[]).map((bp) => {
                  const info = BREAKPOINT_INFO[bp];
                  const Icon = info.icon;
                  const active = device === bp;
                  const count = countOverrides(draft.targets[selectedTarget]?.[bp]);
                  return (
                    <button
                      key={bp}
                      type="button"
                      onClick={() => setDevice(bp)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                        active
                          ? 'bg-white text-[#0E223D] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{info.labelEn}</span>
                      {count > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-[#1677FF]/10 text-[#1677FF] text-[10px] font-bold">
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {device === 'desktop' && (
                  <>
                    <button
                      type="button"
                      onClick={() => copyDesktopToDevice('tablet')}
                      className="h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy to Tablet</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => copyDesktopToDevice('mobile')}
                      className="h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy to Mobile</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={resetCurrentTargetDevice}
                  className="h-8 px-2.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[11px] font-semibold text-rose-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset {activeMeta.labelEn} ({device})</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-sky-50 border border-sky-200/80 text-[11px] text-sky-900">
              <div className="flex items-center gap-2 font-semibold">
                <BpIcon className="w-4 h-4 text-[#1677FF]" />
                <span>{BREAKPOINT_INFO[device].aspectLabel}</span>
              </div>
              <span className="font-mono text-[10px] text-sky-700">
                {BREAKPOINT_INFO[device].range}
              </span>
            </div>

            {/* Interactive Drag-to-Resize Visual Canvas */}
            <div className="rounded-2xl bg-slate-100/90 border border-slate-200 p-4 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-[11px] font-bold text-slate-700">
                  Interactive Resize Canvas — Drag Right, Bottom, or Corner Handle
                </span>
                <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-mono font-semibold text-slate-800">
                  W: {activeBox.widthPct ?? `${activeMeta.defaultW}%`} · H:{' '}
                  {activeBox.heightPx ? `${activeBox.heightPx}px` : `${activeMeta.defaultH}px (Auto)`}
                </span>
              </div>

              <div
                ref={canvasRef}
                style={{ maxWidth: BREAKPOINT_INFO[device].canvasMaxW }}
                className="mx-auto bg-white rounded-xl border border-slate-300 shadow-inner p-4 min-h-[180px] flex flex-col items-center justify-center relative select-none"
              >
                {/* Simulated Element Box */}
                <div
                  style={{
                    width: `${effectiveWidthPct}%`,
                    height: `${previewBoxHeight}px`,
                    marginTop: activeBox.marginTopPx ? `${Math.max(-20, Math.min(48, activeBox.marginTopPx / 2))}px` : undefined,
                    marginBottom: activeBox.marginBottomPx ? `${Math.max(-20, Math.min(48, activeBox.marginBottomPx / 2))}px` : undefined,
                    paddingLeft: activeBox.paddingXpx !== null && activeBox.paddingXpx !== undefined ? `${Math.min(48, activeBox.paddingXpx / 2)}px` : '16px',
                    paddingRight: activeBox.paddingXpx !== null && activeBox.paddingXpx !== undefined ? `${Math.min(48, activeBox.paddingXpx / 2)}px` : '16px',
                  }}
                  className={`relative rounded-xl border-2 transition-colors flex flex-col items-center justify-center text-center bg-gradient-to-br from-[#EEF5FC] to-[#DCEAF8] ${
                    dragMode ? 'border-[#1677FF] ring-4 ring-[#1677FF]/15' : 'border-[#1677FF]/70'
                  }`}
                >
                  <div className="text-xs font-bold text-[#0E223D]">
                    {activeMeta.labelBn} ({activeMeta.labelEn})
                  </div>
                  <div className="text-[10px] font-medium text-slate-600 mt-0.5">
                    Width: {effectiveWidthPct}% · Height: {activeBox.heightPx ?? `${activeMeta.defaultH}*`}px
                  </div>
                  {activeBox.imageSizePct ? (
                    <div className="mt-1 px-2 py-0.5 rounded-md bg-white/80 text-[10px] font-semibold text-[#1677FF]">
                      Image Scale: {activeBox.imageSizePct}%
                    </div>
                  ) : null}

                  {/* Right Resize Handle */}
                  <button
                    type="button"
                    aria-label="Drag to resize width"
                    onPointerDown={(e) => startResizeDrag('width', e)}
                    onPointerMove={handleResizeMove}
                    onPointerUp={stopResizeDrag}
                    onPointerCancel={stopResizeDrag}
                    style={{ touchAction: 'none' }}
                    className="absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-10 rounded-full bg-[#1677FF] hover:bg-[#0958D9] border-2 border-white shadow-md cursor-ew-resize flex items-center justify-center"
                  >
                    <span className="w-0.5 h-4 bg-white rounded-full" />
                  </button>

                  {/* Bottom Resize Handle */}
                  <button
                    type="button"
                    aria-label="Drag to resize height"
                    onPointerDown={(e) => startResizeDrag('height', e)}
                    onPointerMove={handleResizeMove}
                    onPointerUp={stopResizeDrag}
                    onPointerCancel={stopResizeDrag}
                    style={{ touchAction: 'none' }}
                    className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-12 h-4 rounded-full bg-[#1677FF] hover:bg-[#0958D9] border-2 border-white shadow-md cursor-ns-resize flex items-center justify-center"
                  >
                    <span className="h-0.5 w-5 bg-white rounded-full" />
                  </button>

                  {/* Corner Both-Axis Resize Handle */}
                  <button
                    type="button"
                    aria-label="Drag corner to resize width and height"
                    onPointerDown={(e) => startResizeDrag('both', e)}
                    onPointerMove={handleResizeMove}
                    onPointerUp={stopResizeDrag}
                    onPointerCancel={stopResizeDrag}
                    style={{ touchAction: 'none' }}
                    className="absolute -right-2.5 -bottom-2.5 w-5 h-5 rounded-full bg-[#0E223D] hover:bg-[#1677FF] border-2 border-white shadow-md cursor-nwse-resize flex items-center justify-center"
                  >
                    <span className="w-1.5 h-1.5 bg-white rounded-full" />
                  </button>
                </div>
              </div>
            </div>

            {/* Precision Sliders & Numeric Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <SliderRow
                label="Height (px)"
                value={activeBox.heightPx}
                placeholder={`${activeMeta.defaultH}`}
                unit="px"
                min={32}
                max={1200}
                onChange={(v) => updateField('heightPx', v)}
              />
              <SliderRow
                label="Width (%)"
                value={activeBox.widthPct}
                placeholder={`${activeMeta.defaultW}`}
                unit="%"
                min={25}
                max={100}
                onChange={(v) => updateField('widthPct', v)}
              />
              <SliderRow
                label="Min Height (px)"
                value={activeBox.minHeightPx}
                placeholder="Auto"
                unit="px"
                min={32}
                max={1000}
                onChange={(v) => updateField('minHeightPx', v)}
              />
              <SliderRow
                label="Max Width (px)"
                value={activeBox.maxWidthPx}
                placeholder="1280"
                unit="px"
                min={260}
                max={1920}
                onChange={(v) => updateField('maxWidthPx', v)}
              />
              <SliderRow
                label="Width (px Exact)"
                value={activeBox.widthPx}
                placeholder="Auto"
                unit="px"
                min={180}
                max={1920}
                onChange={(v) => updateField('widthPx', v)}
              />
              <SliderRow
                label="Max Height (px)"
                value={activeBox.maxHeightPx}
                placeholder="None"
                unit="px"
                min={60}
                max={1400}
                onChange={(v) => updateField('maxHeightPx', v)}
              />
              <SliderRow
                label="Top Margin (px)"
                value={activeBox.marginTopPx}
                placeholder="0"
                unit="px"
                min={-40}
                max={180}
                onChange={(v) => updateField('marginTopPx', v)}
              />
              <SliderRow
                label="Bottom Margin (px)"
                value={activeBox.marginBottomPx}
                placeholder="0"
                unit="px"
                min={-40}
                max={180}
                onChange={(v) => updateField('marginBottomPx', v)}
              />
              <SliderRow
                label="Horizontal Padding (X)"
                value={activeBox.paddingXpx}
                placeholder="Auto"
                unit="px"
                min={0}
                max={140}
                onChange={(v) => updateField('paddingXpx', v)}
              />
              <SliderRow
                label="Vertical Padding (Y)"
                value={activeBox.paddingYpx}
                placeholder="Auto"
                unit="px"
                min={0}
                max={140}
                onChange={(v) => updateField('paddingYpx', v)}
              />
              {(activeMeta.hasImageControl || selectedTarget === 'hero' || selectedTarget === 'productCards') && (
                <>
                  <SliderRow
                    label="Image Scale (%)"
                    value={activeBox.imageSizePct}
                    placeholder="100"
                    unit="%"
                    min={30}
                    max={160}
                    onChange={(v) => updateField('imageSizePct', v)}
                  />
                  <SliderRow
                    label="Image Height (px)"
                    value={activeBox.imageHeightPx}
                    placeholder="Auto"
                    unit="px"
                    min={60}
                    max={800}
                    onChange={(v) => updateField('imageHeightPx', v)}
                  />
                </>
              )}
              {activeMeta.hasGapControl && (
                <SliderRow
                  label="Inner Grid / Item Gap (px)"
                  value={activeBox.gapPx}
                  placeholder="16"
                  unit="px"
                  min={0}
                  max={64}
                  onChange={(v) => updateField('gapPx', v)}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
