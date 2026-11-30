import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  History,
  Layout,
  Monitor,
  Palette,
  Plus,
  Redo2,
  RefreshCw,
  Rocket,
  RotateCcw,
  Save,
  Sliders,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Type,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_BUILDER_CONFIG, DEFAULT_SETTINGS, THEME_PRESETS } from '../../data/initialData';
import {
  saveBuilderPublishWithHistory,
  saveSettingsSectionAdmin,
  uploadProductMedia,
} from '../../services/firestoreService';
import {
  moveToRecycleBin,
  recordGlobalVersion,
  stripUndefined,
} from '../../services/versionHistoryService';
import {
  BuilderConfig,
  BuilderDesignTokens,
  BuilderFooterColumn,
  BuilderHistoryEntry,
  BuilderSectionBlock,
  BuilderSectionType,
  VisualDraftOverrides,
} from '../../types';

interface AdminWebsiteBuilderPanelProps {
  onDirtyChange?: (dirty: boolean) => void;
}

const SECTION_CATALOG: { type: BuilderSectionType; labelEn: string; labelBn: string }[] = [
  { type: 'hero', labelEn: 'Hero Banner Slider', labelBn: 'হিরো ব্যানার স্লাইডার' },
  { type: 'promoBanner', labelEn: 'Promotional Offer Strip', labelBn: 'প্রোমো অফার স্ট্রিপ' },
  { type: 'announcement', labelEn: 'Inline Announcement', labelBn: 'ইনলাইন ঘোষণা' },
  { type: 'categories', labelEn: 'Category Showcase', labelBn: 'ক্যাটাগরি শোকেস' },
  { type: 'flashSale', labelEn: 'Flash Sale Countdown', labelBn: 'ফ্ল্যাশ সেল কাউন্টডাউন' },
  { type: 'quickDeal', labelEn: 'Quick Deal Collection', labelBn: 'কুইক ডিল কালেকশন' },
  { type: 'productCollection', labelEn: 'Custom Product Collection', labelBn: 'কাস্টম প্রোডাক্ট কালেকশন' },
  { type: 'reviews', labelEn: 'Trust & Customer Reviews', labelBn: 'বিশ্বস্ততা ও রিভিউ' },
  { type: 'newsletter', labelEn: 'Newsletter Signup Box', labelBn: 'নিউজলেটার সাইনআপ' },
  { type: 'customBlock', labelEn: 'Custom Content & Media Block', labelBn: 'কাস্টম কনটেন্ট ব্লক' },
];

const ELEMENT_BADGE_BN: Record<string, string> = {
  brandLogo: 'ব্র্যান্ড লোগো ও হেডার',
  announcement: 'ওপরের ঘোষণা বার (Announcement)',
  footer: 'ফুটার সেকশন',
  eyebrow: 'ছোট উপ-শিরোনাম (Eyebrow)',
  heading: 'মূল শিরোনাম (Heading)',
  body: 'বিস্তারিত লেখা (Subtitle / Body)',
  cta: 'বাটন (CTA Button)',
  image: 'ছবি / ব্যানার',
  trustStrip: 'বিশ্বস্ততা ব্যাজ সারি',
};

export const AdminWebsiteBuilderPanel: React.FC<AdminWebsiteBuilderPanelProps> = ({
  onDirtyChange,
}) => {
  const {
    settings,
    categories,
    adminAccount,
    lang,
    showToast,
    canGlobalUndo,
    canGlobalRedo,
    isUndoRedoBusy,
    globalUndo,
    globalRedo,
  } = useStore();

  const initialConfig = settings.builderDraft || settings.builderPublished || DEFAULT_BUILDER_CONFIG;
  const [draft, setDraft] = useState<BuilderConfig>(initialConfig);
  const [visualDraft, setVisualDraft] = useState<VisualDraftOverrides>(settings.visualDraft || {});
  const [undoStack, setUndoStack] = useState<
    { builder: BuilderConfig; visual: VisualDraftOverrides }[]
  >([]);
  const [redoStack, setRedoStack] = useState<
    { builder: BuilderConfig; visual: VisualDraftOverrides }[]
  >([]);
  const [selectedId, setSelectedId] = useState<string>(
    initialConfig.sections[0]?.id || 'sec-hero'
  );
  const [selectedElement, setSelectedElement] = useState<string>('');
  const [inspectorTab, setInspectorTab] = useState<'content' | 'style' | 'brand' | 'motion'>(
    'content'
  );
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [previewLang, setPreviewLang] = useState<'en' | 'bn'>(lang);
  const [iframeKey, setIframeKey] = useState(1);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [pointerDragIdx, setPointerDragIdx] = useState<number | null>(null);
  const [pointerHoverIdx, setPointerHoverIdx] = useState<number | null>(null);
  const [uploadingCustomImg, setUploadingCustomImg] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const sectionRowRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const incoming = settings.builderDraft || settings.builderPublished || DEFAULT_BUILDER_CONFIG;
    setDraft(incoming);
    setVisualDraft(settings.visualDraft || {});
    onDirtyChange?.(false);
  }, [settings.builderDraft, settings.builderPublished, settings.visualDraft, onDirtyChange]);

  // Real-time zero-lag preview sync via postMessage whenever draft or visualDraft updates
  const postLiveSyncToIframe = (
    nextBuilder: BuilderConfig = draft,
    nextVisual: VisualDraftOverrides = visualDraft
  ) => {
    iframeRef.current?.contentWindow?.postMessage(
      {
        type: 'DHR_BUILDER_LIVE_DRAFT_SYNC',
        builderDraft: nextBuilder,
        visualDraft: nextVisual,
      },
      window.location.origin
    );
  };

  useEffect(() => {
    postLiveSyncToIframe(draft, visualDraft);
  }, [draft, visualDraft]);

  // Listen to click-to-select messages from preview iframe
  useEffect(() => {
    const onMsg = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'DHR_BUILDER_SELECT_SECTION' && event.data.sectionId) {
        const incomingSec = String(event.data.sectionId);
        const incomingEl = String(event.data.elementKey || '');
        if (
          incomingSec === 'header-brand' ||
          incomingSec === 'announcement-bar' ||
          incomingSec === 'footer-main'
        ) {
          setSelectedElement(incomingEl || incomingSec);
          setInspectorTab('brand');
          return;
        }
        setSelectedId(incomingSec);
        const rawPart = incomingEl.includes(':') ? incomingEl.split(':')[1] : incomingEl;
        setSelectedElement(rawPart);
        setInspectorTab('content');
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const notifyPreviewHighlight = (sectionId: string, elementKey = '') => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'DHR_BUILDER_HIGHLIGHT', sectionId, elementKey },
      window.location.origin
    );
  };

  const commitState = (nextBuilder: BuilderConfig, nextVisual: VisualDraftOverrides = visualDraft) => {
    setUndoStack((prev) => [...prev.slice(-29), { builder: draft, visual: visualDraft }]);
    setRedoStack([]);
    setDraft(nextBuilder);
    setVisualDraft(nextVisual);
    onDirtyChange?.(true);
  };

  const commitDraft = (next: BuilderConfig) => commitState(next, visualDraft);
  const commitVisual = (nextV: VisualDraftOverrides) => commitState(draft, nextV);

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, { builder: draft, visual: visualDraft }]);
    setDraft(prev.builder);
    setVisualDraft(prev.visual);
    onDirtyChange?.(true);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, { builder: draft, visual: visualDraft }]);
    setDraft(next.builder);
    setVisualDraft(next.visual);
    onDirtyChange?.(true);
  };

  const sortedSections = [...draft.sections].sort((a, b) => a.order - b.order);
  const selectedSection =
    sortedSections.find((s) => s.id === selectedId) || sortedSections[0] || null;

  const updateSectionsOrder = (reordered: BuilderSectionBlock[]) => {
    const normalized = reordered.map((sec, idx) => ({ ...sec, order: idx + 1 }));
    commitDraft({ ...draft, sections: normalized });
  };

  // Touch-safe pointer reordering exclusively from the Drag Handle button
  useEffect(() => {
    if (pointerDragIdx === null) return;

    const handleMove = (e: PointerEvent) => {
      const y = e.clientY;
      let targetIdx = pointerDragIdx;
      sectionRowRefs.current.forEach((el, idx) => {
        if (!el) return;
        const rect = el.getBoundingClientRect();
        if (y >= rect.top && y <= rect.bottom) {
          targetIdx = idx;
        }
      });
      setPointerHoverIdx(targetIdx);
    };

    const handleUp = () => {
      if (
        pointerDragIdx !== null &&
        pointerHoverIdx !== null &&
        pointerDragIdx !== pointerHoverIdx
      ) {
        const arr = [...sortedSections];
        const [moved] = arr.splice(pointerDragIdx, 1);
        arr.splice(pointerHoverIdx, 0, moved);
        updateSectionsOrder(arr);
      }
      setPointerDragIdx(null);
      setPointerHoverIdx(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [pointerDragIdx, pointerHoverIdx, sortedSections]);

  const moveSection = (idx: number, delta: -1 | 1) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= sortedSections.length) return;
    const arr = [...sortedSections];
    const [moved] = arr.splice(idx, 1);
    arr.splice(nextIdx, 0, moved);
    updateSectionsOrder(arr);
  };

  const addSection = (type: BuilderSectionType) => {
    const tpl = SECTION_CATALOG.find((c) => c.type === type);
    const id = `sec-${type}-${Date.now()}`;
    const newSec: BuilderSectionBlock = {
      id,
      type,
      titleEn: tpl?.labelEn || 'Custom Section',
      titleBn: tpl?.labelBn || 'কাস্টম সেকশন',
      enabled: true,
      order: sortedSections.length + 1,
      settings:
        type === 'hero'
          ? { heroDesktopHeightPx: 400, heroMobileHeightPx: 215, heroAlignment: 'left', heroOverlayOpacity: 0.72 }
          : type === 'productCollection'
          ? { collectionSource: 'newArrivals', itemLimit: 8, cardLayout: 'grid' }
          : type === 'customBlock'
          ? {
              customHeadingEn: 'Curated For Everyday Living',
              customHeadingBn: 'দৈনন্দিন ব্যবহারের সেরা সংগ্রহ',
              customBodyEn: 'Explore quality products backed by nationwide Cash on Delivery.',
              customBodyBn: 'সারাদেশে ক্যাশ অন ডেলিভারিসহ সেরা মানের পণ্য সংগ্রহ করুন।',
              customCtaTextEn: 'Browse Catalog',
              customCtaTextBn: 'ক্যাটালগ দেখুন',
              customCtaLink: '/shop',
              paddingY: 'md',
            }
          : {},
    };
    updateSectionsOrder([...sortedSections, newSec]);
    setSelectedId(id);
    setSelectedElement('');
    setInspectorTab('content');
  };

  const duplicateSection = (sec: BuilderSectionBlock) => {
    const copyId = `sec-${sec.type}-${Date.now()}`;
    const clone: BuilderSectionBlock = {
      ...sec,
      id: copyId,
      titleEn: `${sec.titleEn} (Copy)`,
      titleBn: `${sec.titleBn} (কপি)`,
    };
    const idx = sortedSections.findIndex((s) => s.id === sec.id);
    const arr = [...sortedSections];
    arr.splice(idx + 1, 0, clone);
    updateSectionsOrder(arr);
    setSelectedId(copyId);
  };

  const handleDeleteSectionToBin = async (sec: BuilderSectionBlock) => {
    try {
      await moveToRecycleBin({
        itemType: 'builderSection',
        originalId: sec.id,
        titleEn: sec.titleEn || sec.type,
        titleBn: sec.titleBn || sec.titleEn || sec.type,
        deletedBy: adminAccount?.name || 'Admin',
        payload: sec as unknown as Record<string, unknown>,
      });
      const remaining = sortedSections.filter((s) => s.id !== sec.id);
      updateSectionsOrder(remaining);
      if (selectedId === sec.id && remaining[0]) {
        setSelectedId(remaining[0].id);
      }
      showToast('সেকশনটি রিসাইকেল বিনে সরানো হয়েছে — চাইলে পুনরুদ্ধার করতে পারবেন', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'সেকশন সরাতে সমস্যা হয়েছে', 'error');
    }
  };

  const updateSelectedSection = (patch: Partial<BuilderSectionBlock>) => {
    if (!selectedSection) return;
    commitDraft({
      ...draft,
      sections: draft.sections.map((s) =>
        s.id === selectedSection.id ? { ...s, ...patch } : s
      ),
    });
  };

  const updateSelectedSettings = (
    settingsPatch: Partial<NonNullable<BuilderSectionBlock['settings']>>
  ) => {
    if (!selectedSection) return;
    updateSelectedSection({
      settings: {
        ...(selectedSection.settings || {}),
        ...settingsPatch,
      },
    });
  };

  const handleSaveDraft = async () => {
    setSavingDraft(true);
    try {
      const stamped: BuilderConfig = stripUndefined({
        ...draft,
        updatedAtIso: new Date().toISOString(),
      });
      const cleanVisual = stripUndefined(visualDraft);
      await Promise.all([
        saveSettingsSectionAdmin('builderDraft', stamped),
        saveSettingsSectionAdmin('visualDraft', cleanVisual),
      ]);
      onDirtyChange?.(false);
      postLiveSyncToIframe(stamped, cleanVisual);
      showToast('খসড়া পরিবর্তন সংরক্ষিত হয়েছে — প্রিভিউতে দেখুন!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'সংরক্ষণ ব্যর্থ হয়েছে', 'error');
    } finally {
      setSavingDraft(false);
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      const cleanBuilder = stripUndefined(draft);
      const nextSettings = { ...settings, builderPublished: cleanBuilder };
      const tasks: Promise<unknown>[] = [
        saveBuilderPublishWithHistory(
          cleanBuilder,
          settings.builderHistory,
          adminAccount?.name || 'Super Admin',
          `প্রকাশিত (${new Date().toLocaleTimeString('bn-BD')})`
        ),
        saveSettingsSectionAdmin('visualDraft', {}),
      ];

      if (visualDraft.logo) {
        const mergedLogo = stripUndefined({ ...settings.logo, ...visualDraft.logo });
        nextSettings.logo = mergedLogo;
        tasks.push(saveSettingsSectionAdmin('logo', mergedLogo));
      }
      if (visualDraft.website) {
        const mergedWeb = stripUndefined({ ...settings.website, ...visualDraft.website });
        nextSettings.website = mergedWeb;
        tasks.push(saveSettingsSectionAdmin('website', mergedWeb));
      }
      if (visualDraft.theme) {
        const mergedTheme = stripUndefined({ ...settings.theme, ...visualDraft.theme });
        nextSettings.theme = mergedTheme;
        tasks.push(saveSettingsSectionAdmin('theme', mergedTheme));
      }
      if (visualDraft.footer) {
        const mergedFooter = stripUndefined({ ...settings.footer, ...visualDraft.footer });
        nextSettings.footer = mergedFooter;
        tasks.push(saveSettingsSectionAdmin('footer', mergedFooter));
      }
      if (visualDraft.announcement) {
        const mergedAnn = stripUndefined({
          ...(settings.announcement || {}),
          ...visualDraft.announcement,
        });
        nextSettings.announcement = mergedAnn as typeof settings.announcement;
        tasks.push(saveSettingsSectionAdmin('announcement', mergedAnn));
      }

      await Promise.all(tasks);
      await recordGlobalVersion({
        nextSettings,
        previousSettings: settings,
        actor: adminAccount,
        actionLabelBn: 'লাইভ ওয়েবসাইট ডিজাইন ও লেআউট প্রকাশ',
        actionLabelEn: 'Published Live Website Design',
        module: 'builder',
      });

      setVisualDraft({});
      onDirtyChange?.(false);
      setPublishConfirmOpen(false);
      setIframeKey((k) => k + 1);
      showToast('অভিনন্দন! আপনার ওয়েবসাইটের পরিবর্তনগুলো লাইভ প্রকাশ করা হয়েছে!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'প্রকাশ করতে সমস্যা হয়েছে', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleDiscardDraft = async () => {
    const live = settings.builderPublished || DEFAULT_BUILDER_CONFIG;
    setDraft(live);
    setVisualDraft({});
    await Promise.all([
      saveSettingsSectionAdmin('builderDraft', live),
      saveSettingsSectionAdmin('visualDraft', {}),
    ]);
    onDirtyChange?.(false);
    setIframeKey((k) => k + 1);
    showToast('খসড়া বাতিল করে লাইভ ওয়েবসাইটের পূর্বের অবস্থায় ফেরানো হয়েছে', 'info');
  };

  const handleRestoreVersion = async (entry: BuilderHistoryEntry) => {
    commitDraft(entry.config);
    await saveSettingsSectionAdmin('builderDraft', stripUndefined(entry.config));
    onDirtyChange?.(false);
    setHistoryModalOpen(false);
    setIframeKey((k) => k + 1);
    showToast(`"${entry.label}" খসড়ায় ফেরানো হয়েছে! লাইভ করতে প্রকাশ বাটনে ক্লিক করুন।`, 'success');
  };

  const handleCustomImageUpload = async (file?: File) => {
    if (!file || !selectedSection) return;
    setUploadingCustomImg(true);
    try {
      const url = await uploadProductMedia(file, 'banners');
      updateSelectedSettings({ customImageUrl: url });
      showToast('ছবি সফলভাবে আপলোড হয়েছে!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'আপলোড ব্যর্থ হয়েছে', 'error');
    } finally {
      setUploadingCustomImg(false);
    }
  };

  const handleDraftLogoUpload = async (file?: File) => {
    if (!file) return;
    setUploadingLogo(true);
    try {
      const url = await uploadProductMedia(file, 'logos');
      commitVisual({
        ...visualDraft,
        logo: { ...settings.logo, ...(visualDraft.logo || {}), desktopLogoUrl: url },
      });
      showToast('লোগো ড্রাফটে আপলোড হয়েছে! লাইভ করতে প্রকাশ করুন।', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'লোগো আপলোড ব্যর্থ হয়েছে', 'error');
    } finally {
      setUploadingLogo(false);
    }
  };

  const frameWidth =
    viewport === 'mobile' ? '390px' : viewport === 'tablet' ? '768px' : '100%';
  const previewSrc = `/?storefrontPreview=1&builderPreview=draft&previewLang=${previewLang}&highlightSection=${encodeURIComponent(
    selectedId
  )}`;

  const historyVersions = settings.builderHistory?.versions || [];
  const effectiveLogo = { ...settings.logo, ...(visualDraft.logo || {}) };
  const effectiveWebsite = { ...settings.website, ...(visualDraft.website || {}) };
  const effectiveTheme = { ...settings.theme, ...(visualDraft.theme || {}) };
  const effectiveFooter = { ...settings.footer, ...(visualDraft.footer || {}) };
  const effectiveAnnouncement = {
    ...DEFAULT_SETTINGS.announcement!,
    ...(settings.announcement || {}),
    ...(visualDraft.announcement || {}),
  };

  const toggleChildVisibility = (childKey: string) => {
    if (!selectedSection) return;
    const current = selectedSection.settings?.hiddenElements || [];
    const next = current.includes(childKey)
      ? current.filter((k) => k !== childKey)
      : [...current, childKey];
    updateSelectedSettings({ hiddenElements: next });
  };

  return (
    <div className="space-y-4">
      {/* Builder Sticky Top Toolbar (Bangla) */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Layout className="w-5 h-5 text-[var(--dhr-accent)] shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold leading-tight truncate">
              লাইভ ওয়েবসাইট এডিটর (Visual Editor)
            </h2>
            <p className="text-[11px] text-[var(--dhr-muted)] truncate">
              প্রিভিউর যেকোনো অংশে ক্লিক করুন বা ড্র্যাগ করে সাজান — প্রকাশ না করা পর্যন্ত লাইভ সাইট অপরিবর্তিত থাকবে।
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Persistent DB Global Undo/Redo */}
          <div className="inline-flex items-center rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] p-0.5">
            <button
              type="button"
              disabled={undoStack.length === 0 && !canGlobalUndo}
              onClick={() => {
                if (undoStack.length > 0) handleUndo();
                else void globalUndo();
              }}
              title="পূর্বাবস্থায় ফেরান (Undo)"
              className="min-h-[34px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-35 cursor-pointer hover:bg-[var(--dhr-surface)]"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Undo</span>
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0 && !canGlobalRedo}
              onClick={() => {
                if (redoStack.length > 0) handleRedo();
                else void globalRedo();
              }}
              title="পুনরায় করুন (Redo)"
              className="min-h-[34px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-35 cursor-pointer hover:bg-[var(--dhr-surface)]"
            >
              <Redo2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Redo</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setHistoryModalOpen(true)}
            className="min-h-[38px] px-3 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden md:inline">ইতিহাস ({historyVersions.length})</span>
          </button>

          <button
            type="button"
            disabled={isUndoRedoBusy}
            onClick={handleDiscardDraft}
            className="min-h-[38px] px-3 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>পূর্বের অবস্থায় ফিরুন</span>
          </button>

          <button
            type="button"
            disabled={savingDraft}
            onClick={handleSaveDraft}
            className="min-h-[38px] px-3.5 rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--dhr-accent)] cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingDraft ? 'সংরক্ষণ হচ্ছে...' : 'পরিবর্তন সংরক্ষণ'}</span>
          </button>

          <button
            type="button"
            disabled={publishing}
            onClick={() => setPublishConfirmOpen(true)}
            className="min-h-[38px] px-4 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer disabled:opacity-50"
          >
            <Rocket className="w-3.5 h-3.5" />
            <span>{publishing ? 'প্রকাশ হচ্ছে...' : 'ওয়েবসাইটে প্রকাশ করুন'}</span>
          </button>
        </div>
      </div>

      {/* Main Split Editor Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: Sections & Visual Inspector */}
        <div className="xl:col-span-5 space-y-4">
          {/* Draggable Section Stack */}
          <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--dhr-ink)]">
                হোমপেজ সেকশনসমূহ (হ্যান্ডেল ধরে টেনে সাজান)
              </span>
              <span className="text-[11px] text-[var(--dhr-muted)]">
                {sortedSections.length}টি সেকশন
              </span>
            </div>

            <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
              {sortedSections.map((sec, idx) => {
                const selected = sec.id === selectedSection?.id;
                const isDragTarget = pointerHoverIdx === idx && pointerDragIdx !== null;
                return (
                  <div
                    key={sec.id}
                    ref={(el) => {
                      sectionRowRefs.current[idx] = el;
                    }}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex === null || dragIndex === idx) return;
                      const arr = [...sortedSections];
                      const [moved] = arr.splice(dragIndex, 1);
                      arr.splice(idx, 0, moved);
                      updateSectionsOrder(arr);
                      setDragIndex(null);
                    }}
                    onClick={() => {
                      setSelectedId(sec.id);
                      setSelectedElement('');
                      setInspectorTab('content');
                      notifyPreviewHighlight(sec.id, '');
                    }}
                    className={`p-2 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      isDragTarget
                        ? 'border-dashed border-[var(--dhr-accent)] bg-[var(--dhr-accent)]/10'
                        : selected
                        ? 'bg-[var(--dhr-surface)] border-[var(--dhr-accent)]'
                        : 'bg-[var(--dhr-canvas)] border-[var(--dhr-border)] hover:border-[var(--dhr-accent)]/50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      {/* Dedicated touch-none drag handle ONLY on GripVertical button */}
                      <button
                        type="button"
                        aria-label="সেকশন টেনে অবস্থান পরিবর্তন করুন"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setPointerDragIdx(idx);
                          setPointerHoverIdx(idx);
                        }}
                        className="touch-none min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-[var(--dhr-card)] text-[var(--dhr-muted)] cursor-grab active:cursor-grabbing shrink-0"
                      >
                        <GripVertical className="w-4 h-4" />
                      </button>
                      <div className="min-w-0">
                        <div className="font-bold truncate">
                          {sec.titleBn || sec.titleEn}
                        </div>
                        <div className="text-[10px] text-[var(--dhr-muted)] truncate">
                          {sec.titleEn} · {sec.enabled ? 'দৃশ্যমান' : 'লুকানো'}
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-0.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => moveSection(idx, -1)}
                        disabled={idx === 0}
                        className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg hover:bg-[var(--dhr-card)] disabled:opacity-30 cursor-pointer"
                        title="উপরে নিন"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, 1)}
                        disabled={idx === sortedSections.length - 1}
                        className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg hover:bg-[var(--dhr-card)] disabled:opacity-30 cursor-pointer"
                        title="নিচে নিন"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          commitDraft({
                            ...draft,
                            sections: draft.sections.map((s) =>
                              s.id === sec.id ? { ...s, enabled: !s.enabled } : s
                            ),
                          })
                        }
                        className={`min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg cursor-pointer ${
                          sec.enabled ? 'text-emerald-700' : 'text-[var(--dhr-muted)]'
                        }`}
                        title={sec.enabled ? 'লুকান' : 'দেখান'}
                      >
                        {sec.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateSection(sec)}
                        className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg hover:bg-[var(--dhr-card)] cursor-pointer"
                        title="কপি করুন"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {sortedSections.length > 1 && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteSectionToBin(sec)}
                          className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                          title="রিসাইকেল বিনে সরান"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[var(--dhr-border)]">
              <div className="text-[11px] font-semibold text-[var(--dhr-muted)] mb-1.5">
                + নতুন সেকশন যোগ করুন
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SECTION_CATALOG.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => addSection(item.type)}
                    className="px-2.5 py-1.5 rounded-lg bg-[var(--dhr-surface)] hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{item.labelBn}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right/Lower Visual Inspector (4 Bangla Tabs) */}
          <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-4">
            {/* Active Selected Element Indicator */}
            {selectedElement && (
              <div className="px-3 py-2 rounded-xl bg-[var(--dhr-accent)]/10 border border-[var(--dhr-accent)]/30 flex items-center justify-between text-xs">
                <span className="font-bold text-[var(--dhr-accent)]">
                  নির্বাচিত অংশ: {ELEMENT_BADGE_BN[selectedElement] || selectedElement}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedElement('')}
                  className="text-[11px] underline cursor-pointer"
                >
                  ক্লিয়ার
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--dhr-surface)] text-[11px] font-bold">
              {[
                { key: 'content', label: 'টেক্সট ও ছবি', icon: Type },
                { key: 'style', label: 'স্টাইল ও রঙ', icon: Palette },
                { key: 'brand', label: 'ব্র্যান্ড ও ফুটার', icon: Sliders },
                { key: 'motion', label: 'অ্যানিমেশন', icon: Sparkles },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setInspectorTab(t.key as typeof inspectorTab)}
                    className={`min-h-[36px] px-2 rounded-lg inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                      inspectorTab === t.key
                        ? 'bg-[var(--dhr-card)] text-[var(--dhr-ink)] shadow-xs'
                        : 'text-[var(--dhr-muted)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* TAB 1: টেক্সট ও ছবি */}
            {inspectorTab === 'content' && selectedSection && (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--dhr-accent)]">
                    সম্পাদনা: {selectedSection.titleBn || selectedSection.titleEn}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold mb-1">সেকশনের নাম (বাংলা)</label>
                    <input
                      value={selectedSection.titleBn}
                      onChange={(e) => updateSelectedSection({ titleBn: e.target.value })}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Heading (EN)</label>
                    <input
                      value={selectedSection.titleEn}
                      onChange={(e) => updateSelectedSection({ titleEn: e.target.value })}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    />
                  </div>
                </div>

                {/* Element-level Text & Media Overrides (works on Hero, Newsletter, Custom, etc.) */}
                <div className="space-y-2.5 pt-2 border-t border-[var(--dhr-border)]">
                  <div className="text-[11px] font-bold text-[var(--dhr-muted)]">
                    কাস্টম লেখা ও বাটন (ফাঁকা রাখলে ডিফল্ট লেখা থাকবে)
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      value={selectedSection.settings?.customEyebrowBn || ''}
                      onChange={(e) => updateSelectedSettings({ customEyebrowBn: e.target.value })}
                      placeholder="ছোট উপ-শিরোনাম (বাংলা)"
                      className="h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    />
                    <input
                      value={selectedSection.settings?.customEyebrowEn || ''}
                      onChange={(e) => updateSelectedSettings({ customEyebrowEn: e.target.value })}
                      placeholder="Eyebrow Text (EN)"
                      className="h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      value={selectedSection.settings?.customHeadingBn || ''}
                      onChange={(e) => updateSelectedSettings({ customHeadingBn: e.target.value })}
                      placeholder="মূল শিরোনাম (বাংলা)"
                      className="h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    />
                    <input
                      value={selectedSection.settings?.customHeadingEn || ''}
                      onChange={(e) => updateSelectedSettings({ customHeadingEn: e.target.value })}
                      placeholder="Custom Heading (EN)"
                      className="h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <textarea
                      rows={2}
                      value={selectedSection.settings?.customBodyBn || ''}
                      onChange={(e) => updateSelectedSettings({ customBodyBn: e.target.value })}
                      placeholder="বিবরণ / সাবটাইটেল (বাংলা)"
                      className="w-full p-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    />
                    <textarea
                      rows={2}
                      value={selectedSection.settings?.customBodyEn || ''}
                      onChange={(e) => updateSelectedSettings({ customBodyEn: e.target.value })}
                      placeholder="Body / Subtitle (EN)"
                      className="w-full p-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      value={selectedSection.settings?.customCtaTextBn || ''}
                      onChange={(e) => updateSelectedSettings({ customCtaTextBn: e.target.value })}
                      placeholder="বাটনের লেখা (বাংলা)"
                      className="h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    />
                    <input
                      value={selectedSection.settings?.customCtaTextEn || ''}
                      onChange={(e) => updateSelectedSettings({ customCtaTextEn: e.target.value })}
                      placeholder="Button Text (EN)"
                      className="h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    />
                    <input
                      value={selectedSection.settings?.customCtaLink || ''}
                      onChange={(e) => updateSelectedSettings({ customCtaLink: e.target.value })}
                      placeholder="লিংক (যেমন: /shop)"
                      className="h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      value={selectedSection.settings?.customImageUrl || ''}
                      onChange={(e) => updateSelectedSettings({ customImageUrl: e.target.value })}
                      placeholder="ব্যানার / সেকশনের ছবির লিংক (URL)"
                      className="flex-1 h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    />
                    <label className="px-3 h-9 rounded-lg bg-[var(--dhr-surface)] border border-[var(--dhr-border)] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingCustomImg ? 'আপলোড...' : 'ছবি আপলোড'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          void handleCustomImageUpload(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>

                {/* Hero specific controls */}
                {selectedSection.type === 'hero' && (
                  <div className="space-y-2.5 pt-2 border-t border-[var(--dhr-border)]">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-medium mb-1">
                          ডেস্কটপ উচ্চতা ({selectedSection.settings?.heroDesktopHeightPx || 400}px)
                        </label>
                        <input
                          type="range"
                          min={260}
                          max={640}
                          step={10}
                          value={selectedSection.settings?.heroDesktopHeightPx || 400}
                          onChange={(e) =>
                            updateSelectedSettings({ heroDesktopHeightPx: Number(e.target.value) })
                          }
                          className="w-full accent-[var(--dhr-accent)]"
                        />
                      </div>
                      <div>
                        <label className="block font-medium mb-1">
                          মোবাইল উচ্চতা ({selectedSection.settings?.heroMobileHeightPx || 215}px)
                        </label>
                        <input
                          type="range"
                          min={160}
                          max={420}
                          step={5}
                          value={selectedSection.settings?.heroMobileHeightPx || 215}
                          onChange={(e) =>
                            updateSelectedSettings({ heroMobileHeightPx: Number(e.target.value) })
                          }
                          className="w-full accent-[var(--dhr-accent)]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Product Collection controls */}
                {(selectedSection.type === 'productCollection' ||
                  selectedSection.type === 'quickDeal') && (
                  <div className="space-y-2.5 pt-2 border-t border-[var(--dhr-border)]">
                    {selectedSection.type === 'productCollection' && (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block font-medium mb-1">পণ্যের উৎস</label>
                          <select
                            value={selectedSection.settings?.collectionSource || 'featured'}
                            onChange={(e) =>
                              updateSelectedSettings({
                                collectionSource: e.target.value as NonNullable<
                                  BuilderSectionBlock['settings']
                                >['collectionSource'],
                              })
                            }
                            className="w-full h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                          >
                            <option value="featured">জনপ্রিয় / ফিচার্ড</option>
                            <option value="newArrivals">নতুন কালেকশন</option>
                            <option value="bestSellers">সেরা বিক্রিত</option>
                            <option value="specialOffers">বিশেষ অফার</option>
                            <option value="category">নির্দিষ্ট ক্যাটাগরি</option>
                            <option value="all">সকল পণ্য</option>
                          </select>
                        </div>
                        <div>
                          <label className="block font-medium mb-1">লেআউট স্টাইল</label>
                          <select
                            value={selectedSection.settings?.cardLayout || 'grid'}
                            onChange={(e) =>
                              updateSelectedSettings({
                                cardLayout: e.target.value as 'grid' | 'carousel',
                              })
                            }
                            className="w-full h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                          >
                            <option value="grid">গ্রিড (Grid)</option>
                            <option value="carousel">স্লাইডার (Carousel)</option>
                          </select>
                        </div>
                      </div>
                    )}
                    {selectedSection.settings?.collectionSource === 'category' && (
                      <select
                        value={selectedSection.settings?.categoryId || ''}
                        onChange={(e) => updateSelectedSettings({ categoryId: e.target.value })}
                        className="w-full h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                      >
                        <option value="">ক্যাটাগরি নির্বাচন করুন</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nameBn} ({c.nameEn})
                          </option>
                        ))}
                      </select>
                    )}
                    <div>
                      <label className="block font-medium mb-1">সর্বোচ্চ কয়টি পণ্য দেখাবে</label>
                      <input
                        type="number"
                        min={2}
                        max={24}
                        value={selectedSection.settings?.itemLimit || 8}
                        onChange={(e) =>
                          updateSelectedSettings({ itemLimit: Number(e.target.value) })
                        }
                        className="w-full h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: স্টাইল ও রঙ */}
            {inspectorTab === 'style' && selectedSection && (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold">সেকশন রঙ, ফন্ট ও স্পেসিং</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateSelectedSettings({
                        bgColor: undefined,
                        textColor: undefined,
                        buttonBgColor: undefined,
                        buttonTextColor: undefined,
                        borderColor: undefined,
                        borderWidthPx: undefined,
                        borderRadiusPx: undefined,
                        headingSizePx: undefined,
                        fontSizePx: undefined,
                        textAlign: undefined,
                        paddingXpx: undefined,
                        paddingYpx: undefined,
                        marginYpx: undefined,
                        maxWidthPx: undefined,
                      })
                    }
                    className="text-[11px] text-[var(--dhr-accent)] font-semibold underline cursor-pointer"
                  >
                    স্টাইল রিসেট করুন
                  </button>
                </div>

                {/* Color Pickers */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {[
                    { key: 'bgColor', label: 'পটভূমির রঙ', def: '#FFFDF8' },
                    { key: 'textColor', label: 'লেখার রঙ', def: '#1F1A16' },
                    { key: 'buttonBgColor', label: 'বাটনের রঙ', def: '#7A4E2D' },
                    { key: 'buttonTextColor', label: 'বাটনের লেখা', def: '#FFFDF8' },
                    { key: 'borderColor', label: 'বর্ডারের রঙ', def: '#E5DEC9' },
                  ].map((c) => {
                    const val =
                      (selectedSection.settings as Record<string, string | undefined>)?.[c.key] ||
                      c.def;
                    return (
                      <label key={c.key} className="space-y-1 font-semibold cursor-pointer">
                        <span className="block text-[11px]">{c.label}</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={val}
                            onChange={(e) =>
                              updateSelectedSettings({ [c.key]: e.target.value })
                            }
                            className="w-8 h-8 rounded border border-[var(--dhr-border)] cursor-pointer"
                          />
                          <span className="font-mono-tabular text-[10px] text-[var(--dhr-muted)]">
                            {val}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>

                {/* Typography & Alignment */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-[var(--dhr-border)]">
                  <div>
                    <label className="block font-semibold mb-1">লেখার অ্যালাইনমেন্ট</label>
                    <select
                      value={selectedSection.settings?.textAlign || ''}
                      onChange={(e) =>
                        updateSelectedSettings({
                          textAlign: (e.target.value || undefined) as
                            | 'left'
                            | 'center'
                            | 'right'
                            | undefined,
                        })
                      }
                      className="w-full h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    >
                      <option value="">ডিফল্ট</option>
                      <option value="left">বাম (Left)</option>
                      <option value="center">মাঝখানে (Center)</option>
                      <option value="right">ডান (Right)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">শিরোনাম সাইজ (px)</label>
                    <input
                      type="number"
                      min={16}
                      max={72}
                      placeholder="ডিফল্ট"
                      value={selectedSection.settings?.headingSizePx || ''}
                      onChange={(e) =>
                        updateSelectedSettings({
                          headingSizePx: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                      className="w-full h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">বডি ফন্ট সাইজ (px)</label>
                    <input
                      type="number"
                      min={11}
                      max={28}
                      placeholder="ডিফল্ট"
                      value={selectedSection.settings?.fontSizePx || ''}
                      onChange={(e) =>
                        updateSelectedSettings({
                          fontSizePx: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                      className="w-full h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
                    />
                  </div>
                </div>

                {/* Spacing, Radius & Border */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block font-semibold mb-1">কর্নার রাউন্ড (px)</label>
                    <input
                      type="number"
                      min={0}
                      max={48}
                      placeholder="ডিফল্ট"
                      value={selectedSection.settings?.borderRadiusPx ?? ''}
                      onChange={(e) =>
                        updateSelectedSettings({
                          borderRadiusPx: e.target.value !== '' ? Number(e.target.value) : undefined,
                        })
                      }
                      className="w-full h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">প্যাডিং X (px)</label>
                    <input
                      type="number"
                      min={0}
                      max={80}
                      placeholder="ডিফল্ট"
                      value={selectedSection.settings?.paddingXpx ?? ''}
                      onChange={(e) =>
                        updateSelectedSettings({
                          paddingXpx: e.target.value !== '' ? Number(e.target.value) : undefined,
                        })
                      }
                      className="w-full h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">প্যাডিং Y (px)</label>
                    <input
                      type="number"
                      min={0}
                      max={96}
                      placeholder="ডিফল্ট"
                      value={selectedSection.settings?.paddingYpx ?? ''}
                      onChange={(e) =>
                        updateSelectedSettings({
                          paddingYpx: e.target.value !== '' ? Number(e.target.value) : undefined,
                        })
                      }
                      className="w-full h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">উপর-নিচ গ্যাপ (px)</label>
                    <input
                      type="number"
                      min={0}
                      max={80}
                      placeholder="ডিফল্ট"
                      value={selectedSection.settings?.marginYpx ?? ''}
                      onChange={(e) =>
                        updateSelectedSettings({
                          marginYpx: e.target.value !== '' ? Number(e.target.value) : undefined,
                        })
                      }
                      className="w-full h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
                    />
                  </div>
                </div>

                {/* Child Element Visibility Toggles */}
                <div className="pt-2 border-t border-[var(--dhr-border)] space-y-1.5">
                  <div className="font-semibold text-[11px] text-[var(--dhr-muted)]">
                    সেকশনের কোন অংশগুলো দেখাবে (টিক তুললে লুকাবে):
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { key: 'eyebrow', label: 'উপ-শিরোনাম' },
                      { key: 'heading', label: 'মূল শিরোনাম' },
                      { key: 'body', label: 'বিবরণ' },
                      { key: 'cta', label: 'বাটন' },
                      { key: 'image', label: 'ছবি' },
                      { key: 'trustStrip', label: 'ট্রাস্ট স্ট্রিপ' },
                    ].map((el) => {
                      const isHidden = (selectedSection.settings?.hiddenElements || []).includes(
                        el.key
                      );
                      return (
                        <label
                          key={el.key}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                            !isHidden
                              ? 'bg-[var(--dhr-surface)] border-[var(--dhr-accent)]/50'
                              : 'bg-[var(--dhr-canvas)] border-[var(--dhr-border)] text-[var(--dhr-muted)] line-through'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={!isHidden}
                            onChange={() => toggleChildVisibility(el.key)}
                          />
                          <span>{el.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: ব্র্যান্ড, হেডার, থিম ও ফুটার (ড্রাফট মোড) */}
            {inspectorTab === 'brand' && (
              <div className="space-y-4 text-xs max-h-[540px] overflow-y-auto pr-1">
                {/* Store Name & Logo */}
                <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] space-y-2.5">
                  <div className="font-bold">ব্র্যান্ড নাম ও লোগো (লাইভ ড্রাফট)</div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={effectiveWebsite.storeNameBn}
                      onChange={(e) =>
                        commitVisual({
                          ...visualDraft,
                          website: { ...effectiveWebsite, storeNameBn: e.target.value },
                        })
                      }
                      placeholder="স্টোরের নাম (বাংলা)"
                      className="h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                    />
                    <input
                      value={effectiveWebsite.storeNameEn}
                      onChange={(e) =>
                        commitVisual({
                          ...visualDraft,
                          website: { ...effectiveWebsite, storeNameEn: e.target.value },
                        })
                      }
                      placeholder="Store Name (EN)"
                      className="h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      value={effectiveLogo.desktopLogoUrl}
                      onChange={(e) =>
                        commitVisual({
                          ...visualDraft,
                          logo: { ...effectiveLogo, desktopLogoUrl: e.target.value },
                        })
                      }
                      placeholder="লোগোর ছবির URL"
                      className="flex-1 h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                    />
                    <label className="px-2.5 h-9 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingLogo ? 'আপলোড...' : 'লোগো আপলোড'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          void handleDraftLogoUpload(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">
                      লোগোর সাইজ / উচ্চতা ({effectiveLogo.desktopHeightPx}px)
                    </label>
                    <input
                      type="range"
                      min={22}
                      max={56}
                      value={effectiveLogo.desktopHeightPx}
                      onChange={(e) =>
                        commitVisual({
                          ...visualDraft,
                          logo: {
                            ...effectiveLogo,
                            desktopHeightPx: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-[var(--dhr-accent)]"
                    />
                  </div>
                </div>

                {/* Top Announcement Bar */}
                <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">সবার উপরের ঘোষণা বার (Announcement)</span>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={effectiveAnnouncement.enabled !== false}
                        onChange={(e) =>
                          commitVisual({
                            ...visualDraft,
                            announcement: {
                              ...effectiveAnnouncement,
                              enabled: e.target.checked,
                            },
                          })
                        }
                      />
                      <span>দেখান</span>
                    </label>
                  </div>
                  <input
                    value={effectiveAnnouncement.textBn || ''}
                    onChange={(e) =>
                      commitVisual({
                        ...visualDraft,
                        announcement: {
                          ...effectiveAnnouncement,
                          textBn: e.target.value,
                        },
                      })
                    }
                    placeholder="ঘোষণা বারের লেখা (বাংলা)"
                    className="w-full h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                  />
                  <input
                    value={effectiveAnnouncement.textEn || ''}
                    onChange={(e) =>
                      commitVisual({
                        ...visualDraft,
                        announcement: {
                          ...effectiveAnnouncement,
                          textEn: e.target.value,
                        },
                      })
                    }
                    placeholder="Announcement Text (EN)"
                    className="w-full h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                  />
                </div>

                {/* Quick Theme Colors */}
                <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] space-y-2.5">
                  <div className="font-bold">গ্লোবাল থিম ও রঙ (ড্রাফট প্রিভিউ)</div>
                  <div className="flex flex-wrap gap-1.5">
                    {THEME_PRESETS.map((preset) => (
                      <button
                        key={preset.presetId}
                        type="button"
                        onClick={() =>
                          commitVisual({
                            ...visualDraft,
                            theme: preset,
                          })
                        }
                        className="px-2 py-1 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-black/15"
                          style={{ background: preset.accentColor }}
                        />
                        <span>{preset.nameEn}</span>
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { key: 'canvasColor', label: 'ক্যানভাস' },
                      { key: 'accentColor', label: 'বাটন / মূল রঙ' },
                      { key: 'textColor', label: 'লেখার রঙ' },
                    ].map((tc) => (
                      <label key={tc.key} className="space-y-1 cursor-pointer">
                        <span className="block text-[11px]">{tc.label}</span>
                        <input
                          type="color"
                          value={(effectiveTheme as unknown as Record<string, string>)[tc.key]}
                          onChange={(e) =>
                            commitVisual({
                              ...visualDraft,
                              theme: {
                                ...effectiveTheme,
                                presetId: 'custom',
                                [tc.key]: e.target.value,
                              },
                            })
                          }
                          className="w-full h-8 rounded border border-[var(--dhr-border)] cursor-pointer"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                {/* Footer Bio & Link Columns */}
                <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] space-y-2.5">
                  <div className="font-bold">ফুটার লেখা ও কলাম</div>
                  <textarea
                    rows={2}
                    value={effectiveFooter.bioBn}
                    onChange={(e) =>
                      commitVisual({
                        ...visualDraft,
                        footer: { ...effectiveFooter, bioBn: e.target.value },
                      })
                    }
                    placeholder="ফুটার পরিচিতি (বাংলা)"
                    className="w-full p-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                  />
                  <input
                    value={effectiveFooter.copyrightText}
                    onChange={(e) =>
                      commitVisual({
                        ...visualDraft,
                        footer: { ...effectiveFooter, copyrightText: e.target.value },
                      })
                    }
                    placeholder="কপিরাইট লেখা"
                    className="w-full h-8 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                  />

                  <div className="flex items-center justify-between pt-1">
                    <span className="font-semibold">ফুটার লিংক কলাম</span>
                    <button
                      type="button"
                      onClick={() => {
                        const nextCol: BuilderFooterColumn = {
                          id: `fcol-${Date.now()}`,
                          titleEn: 'Explore',
                          titleBn: 'আরও দেখুন',
                          links: [{ id: `fl-${Date.now()}`, labelEn: 'Shop', labelBn: 'শপ', path: '/shop' }],
                        };
                        commitDraft({
                          ...draft,
                          footerColumns: [...(draft.footerColumns || []), nextCol],
                        });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] font-semibold cursor-pointer"
                    >
                      + কলাম যোগ করুন
                    </button>
                  </div>
                  {(draft.footerColumns || []).map((col, cIdx) => (
                    <div
                      key={col.id}
                      className="p-2.5 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] space-y-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          value={col.titleBn || col.titleEn}
                          onChange={(e) => {
                            const cols = [...draft.footerColumns];
                            cols[cIdx] = { ...col, titleBn: e.target.value, titleEn: e.target.value };
                            commitDraft({ ...draft, footerColumns: cols });
                          }}
                          className="flex-1 h-7 px-2 rounded border border-[var(--dhr-border)] font-semibold"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            commitDraft({
                              ...draft,
                              footerColumns: draft.footerColumns.filter((_, i) => i !== cIdx),
                            })
                          }
                          className="p-1 text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {col.links.map((lk, lIdx) => (
                        <div key={lk.id} className="grid grid-cols-12 gap-1 items-center">
                          <input
                            value={lk.labelBn || lk.labelEn}
                            onChange={(e) => {
                              const cols = [...draft.footerColumns];
                              const links = [...col.links];
                              links[lIdx] = { ...lk, labelBn: e.target.value, labelEn: e.target.value };
                              cols[cIdx] = { ...col, links };
                              commitDraft({ ...draft, footerColumns: cols });
                            }}
                            placeholder="লিংকের নাম"
                            className="col-span-5 h-7 px-2 rounded border border-[var(--dhr-border)]"
                          />
                          <input
                            value={lk.path}
                            onChange={(e) => {
                              const cols = [...draft.footerColumns];
                              const links = [...col.links];
                              links[lIdx] = { ...lk, path: e.target.value };
                              cols[cIdx] = { ...col, links };
                              commitDraft({ ...draft, footerColumns: cols });
                            }}
                            placeholder="/shop"
                            className="col-span-6 h-7 px-2 rounded border border-[var(--dhr-border)] font-mono-tabular"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const cols = [...draft.footerColumns];
                              cols[cIdx] = {
                                ...col,
                                links: col.links.filter((_, i) => i !== lIdx),
                              };
                              commitDraft({ ...draft, footerColumns: cols });
                            }}
                            className="col-span-1 text-red-600 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: অ্যানিমেশন ও গ্লোবাল ডিজাইন */}
            {inspectorTab === 'motion' && (
              <div className="space-y-4 text-xs">
                {selectedSection && (
                  <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] space-y-2.5">
                    <div className="font-bold">
                      এই সেকশনের স্ক্রল অ্যানিমেশন ({selectedSection.titleBn})
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-semibold mb-1">অ্যানিমেশন স্টাইল</label>
                        <select
                          value={selectedSection.settings?.animationStyle || ''}
                          onChange={(e) =>
                            updateSelectedSettings({
                              animationStyle: (e.target.value || undefined) as
                                | 'fade-up'
                                | 'fade-in'
                                | 'slide-left'
                                | 'zoom-subtle'
                                | 'none'
                                | undefined,
                            })
                          }
                          className="w-full h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                        >
                          <option value="">গ্লোবাল সেটিংস অনুযায়ী</option>
                          <option value="fade-up">নিচ থেকে ভেসে ওঠা (Fade Up)</option>
                          <option value="fade-in">হালকা ফেড-ইন (Fade In)</option>
                          <option value="slide-left">পাশ থেকে স্লাইড</option>
                          <option value="zoom-subtle">মৃদু জুম</option>
                          <option value="none">বন্ধ (None)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">বিলম্ব / Delay (ms)</label>
                        <input
                          type="number"
                          min={0}
                          max={600}
                          step={50}
                          value={selectedSection.settings?.animationDelayMs ?? 0}
                          onChange={(e) =>
                            updateSelectedSettings({ animationDelayMs: Number(e.target.value) })
                          }
                          className="w-full h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)] tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="font-bold">সম্পূর্ণ ওয়েবসাইটের ডিজাইন টোকেন</div>
                  <div>
                    <label className="block font-semibold mb-1">ফন্ট স্টাইল (Typography)</label>
                    <select
                      value={draft.design.fontFamily}
                      onChange={(e) =>
                        commitDraft({
                          ...draft,
                          design: {
                            ...draft.design,
                            fontFamily: e.target.value as BuilderDesignTokens['fontFamily'],
                          },
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    >
                      <option value="editorial">এডিটোরিয়াল ডিসপ্লে + স্যান্স</option>
                      <option value="modern">মডার্ন ক্লিন স্যান্স</option>
                      <option value="classic">ক্লাসিক সেরিফ</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold mb-1">কর্নার রেডিয়াস</label>
                      <select
                        value={draft.design.borderRadius}
                        onChange={(e) =>
                          commitDraft({
                            ...draft,
                            design: {
                              ...draft.design,
                              borderRadius: e.target.value as BuilderDesignTokens['borderRadius'],
                            },
                          })
                        }
                        className="w-full h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                      >
                        <option value="sharp">শার্প (8px)</option>
                        <option value="rounded">রাউন্ডেড (16px)</option>
                        <option value="pill">সফট পিল (24px)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">সেকশন স্পেসিং</label>
                      <select
                        value={draft.design.sectionSpacing}
                        onChange={(e) =>
                          commitDraft({
                            ...draft,
                            design: {
                              ...draft.design,
                              sectionSpacing: e.target.value as BuilderDesignTokens['sectionSpacing'],
                            },
                          })
                        }
                        className="w-full h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                      >
                        <option value="compact">কম্প্যাক্ট</option>
                        <option value="balanced">ব্যালেন্সড</option>
                        <option value="airy">প্রশস্ত (Airy)</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Live Storefront Canvas Iframe */}
        <div className="xl:col-span-7 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 bg-[var(--dhr-surface)] border-b border-[var(--dhr-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'desktop', label: 'ডেস্কটপ', icon: Monitor },
                  { id: 'tablet', label: 'ট্যাবলেট', icon: Tablet },
                  { id: 'mobile', label: 'মোবাইল', icon: Smartphone },
                ] as const
              ).map((vp) => {
                const Icon = vp.icon;
                return (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => setViewport(vp.id)}
                    className={`min-h-[34px] px-2.5 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      viewport === vp.id
                        ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                        : 'bg-[var(--dhr-card)] border border-[var(--dhr-border)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{vp.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewLang((l) => (l === 'bn' ? 'en' : 'bn'))}
                className="min-h-[34px] px-2.5 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] font-semibold cursor-pointer"
              >
                প্রিভিউ ভাষা: {previewLang === 'bn' ? 'বাংলা' : 'EN'}
              </button>
              <button
                type="button"
                onClick={() => {
                  postLiveSyncToIframe(draft, visualDraft);
                  setIframeKey((k) => k + 1);
                }}
                className="min-h-[34px] px-3 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] font-semibold inline-flex items-center gap-1.5 hover:border-[var(--dhr-accent)] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>রিফ্রেশ</span>
              </button>
            </div>
          </div>

          <div className="p-3 bg-[var(--dhr-canvas)]/70 flex justify-center overflow-x-auto">
            <iframe
              key={iframeKey}
              ref={iframeRef}
              src={previewSrc}
              onLoad={() => postLiveSyncToIframe(draft, visualDraft)}
              title="DHR Bazar Live Website Editor Preview"
              sandbox="allow-scripts allow-same-origin allow-forms"
              style={{ width: frameWidth }}
              className="h-[680px] rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] shadow-sm transition-all duration-300"
            />
          </div>
        </div>
      </div>

      {/* Safe Publish Confirmation Modal */}
      {publishConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold">
                  পরিবর্তনগুলো লাইভ ওয়েবসাইটে প্রকাশ করবেন?
                </h3>
                <p className="text-xs text-[var(--dhr-muted)] leading-relaxed">
                  প্রকাশ করার সাথে সাথে আপনার নতুন ডিজাইন, টেক্সট, রঙ ও সেকশনগুলো সব ক্রেতার জন্য লাইভ হয়ে যাবে। পূর্বের অবস্থা &quot;পরিবর্তনের ইতিহাস&quot;-এ নিরাপদ থাকবে।
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[var(--dhr-surface)] text-[11px] text-[var(--dhr-muted)]">
              <AlertCircle className="w-4 h-4 text-[var(--dhr-accent)] shrink-0" />
              <span>পণ্য, অর্ডার এবং ক্রেতার অ্যাকাউন্ট সম্পূর্ণ অপরিবর্তিত থাকবে।</span>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={publishing}
                onClick={() => setPublishConfirmOpen(false)}
                className="min-h-[40px] px-4 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={() => void handlePublish()}
                className="min-h-[40px] px-4 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {publishing ? 'প্রকাশ হচ্ছে...' : 'নিশ্চিত প্রকাশ করুন'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Version History Modal inside Builder */}
      {historyModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] rounded-2xl max-w-lg w-full p-5 space-y-4 max-h-[82vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--dhr-border)] pb-3">
              <h3 className="font-display text-base font-bold flex items-center gap-2">
                <History className="w-4 h-4 text-[var(--dhr-accent)]" />
                <span>প্রকাশিত সংস্করণের ইতিহাস</span>
              </h3>
              <button
                type="button"
                onClick={() => setHistoryModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {historyVersions.length === 0 ? (
              <p className="text-xs text-[var(--dhr-muted)] py-6 text-center">
                এখনও কোনো প্রকাশিত সংস্করণ সেভ হয়নি। &quot;ওয়েবসাইটে প্রকাশ করুন&quot; বাটনে ক্লিক করলে এখানে স্ন্যাপশট সংরক্ষণ হবে।
              </p>
            ) : (
              <div className="divide-y divide-[var(--dhr-border)]">
                {historyVersions.map((ver) => (
                  <div
                    key={ver.id}
                    className="py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold">{ver.label}</div>
                      <div className="text-[var(--dhr-muted)]">
                        {ver.savedBy} · {new Date(ver.savedAtIso).toLocaleString('bn-BD')} ·{' '}
                        {ver.config.sections.length}টি সেকশন
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreVersion(ver)}
                      className="px-3 py-1.5 rounded-lg bg-[var(--dhr-surface)] hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)] font-semibold cursor-pointer"
                    >
                      ড্রাফটে ফিরুন
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
