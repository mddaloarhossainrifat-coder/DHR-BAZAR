import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Globe,
  GripVertical,
  History,
  Image as ImageIcon,
  Layers,
  Layout,
  Lock,
  Minus,
  Monitor,
  MousePointerClick,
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
  Square,
  Tablet,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { ActionButtonLoader } from '../../components/BrandedLoader';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_BUILDER_CONFIG, DEFAULT_SETTINGS, THEME_PRESETS } from '../../data/initialData';
import {
  publishCustomizationModules,
  saveSettingsSectionAdmin,
  uploadProductMedia,
} from '../../services/firestoreService';
import {
  moveToRecycleBin,
  stripUndefined,
} from '../../services/versionHistoryService';
import {
  BuilderConfig,
  BuilderDesignTokens,
  BuilderFooterColumn,
  BuilderHistoryEntry,
  BuilderSectionBlock,
  BuilderSectionType,
  VisualBreakpointKey,
  VisualCustomElement,
  VisualCustomElementType,
  VisualDraftOverrides,
  VisualElementOverride,
  VisualElementStyleProps,
  VisualOverridesConfig,
} from '../../types';
import { EMPTY_VISUAL_OVERRIDES, sanitizeVisId } from '../../utils/visualCustomizerUtils';
import { SelectedVisualTargetInfo, VisualElementInspector } from './VisualElementInspector';

interface AdminWebsiteBuilderPanelProps {
  onDirtyChange?: (dirty: boolean) => void;
}

interface ScannedDomItem {
  key: string;
  selector: string;
  label: string;
  tagName: string;
  isCustom: boolean;
  isProtectedBusiness: boolean;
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

const ADD_ELEMENT_PALETTE: {
  type: VisualCustomElementType;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { type: 'heading', label: 'Heading', desc: 'Display title / headline', icon: Type },
  { type: 'text', label: 'Text Block', desc: 'Editorial paragraph copy', icon: FileText },
  { type: 'button', label: 'Action Button', desc: 'Clickable link CTA', icon: MousePointerClick },
  { type: 'image', label: 'Image Frame', desc: 'Upload or link image', icon: ImageIcon },
  { type: 'divider', label: 'Divider Line', desc: 'Horizontal rule separator', icon: Minus },
  { type: 'shape', label: 'Decorative Shape', desc: 'Styled container / badge', icon: Square },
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

function checkIsDesktopCustomizerCapable(): boolean {
  if (typeof window === 'undefined') return true;
  const wideEnough = window.innerWidth >= 1024;
  const finePointer =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: fine)').matches || window.matchMedia('(hover: hover)').matches
      : true;
  return wideEnough && finePointer;
}

export const AdminWebsiteBuilderPanel: React.FC<AdminWebsiteBuilderPanelProps> = ({
  onDirtyChange,
}) => {
  const {
    settings,
    products,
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

  // Strictly enforce Desktop-Only access for Visual Customizer
  const [isDesktopCapable, setIsDesktopCapable] = useState<boolean>(() =>
    checkIsDesktopCustomizerCapable()
  );

  useEffect(() => {
    const updateCapability = () => setIsDesktopCapable(checkIsDesktopCustomizerCapable());
    window.addEventListener('resize', updateCapability);
    const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: fine)') : null;
    mq?.addEventListener?.('change', updateCapability);
    return () => {
      window.removeEventListener('resize', updateCapability);
      mq?.removeEventListener?.('change', updateCapability);
    };
  }, []);

  const initialBuilder = useMemo<BuilderConfig>(() => {
    const base = settings.builderDraft || settings.builderPublished || DEFAULT_BUILDER_CONFIG;
    return base;
  }, [settings.builderDraft, settings.builderPublished]);

  const initialVisualDraft = useMemo<VisualDraftOverrides>(() => {
    const vd = settings.visualDraft || {};
    const fallbackOverrides =
      vd.visualOverrides ||
      settings.builderDraft?.visualOverrides ||
      settings.builderPublished?.visualOverrides ||
      EMPTY_VISUAL_OVERRIDES;
    return {
      ...vd,
      visualOverrides: fallbackOverrides,
    };
  }, [settings.visualDraft, settings.builderDraft?.visualOverrides, settings.builderPublished?.visualOverrides]);

  const [draft, setDraft] = useState<BuilderConfig>(initialBuilder);
  const [visualDraft, setVisualDraft] = useState<VisualDraftOverrides>(initialVisualDraft);
  const [undoStack, setUndoStack] = useState<
    { builder: BuilderConfig; visual: VisualDraftOverrides }[]
  >([]);
  const [redoStack, setRedoStack] = useState<
    { builder: BuilderConfig; visual: VisualDraftOverrides }[]
  >([]);

  // Left & Right panel tabs + selection states
  const [leftTab, setLeftTab] = useState<'pages' | 'sections' | 'layers' | 'add'>('sections');
  const [rightMode, setRightMode] = useState<'element' | 'section'>('section');
  const [inspectorTab, setInspectorTab] = useState<'content' | 'style' | 'brand' | 'motion'>(
    'content'
  );
  const [selectedId, setSelectedId] = useState<string>(initialBuilder.sections[0]?.id || 'sec-hero');
  const [selectedElement, setSelectedElement] = useState<string>('');
  const [selectedVisualTarget, setSelectedVisualTarget] = useState<SelectedVisualTargetInfo | null>(
    null
  );
  const [copiedStyle, setCopiedStyle] = useState<VisualElementStyleProps | null>(null);

  // Page navigation, viewport, zoom & visual edit toggle
  const [previewPath, setPreviewPath] = useState<string>('/');
  const [viewport, setViewport] = useState<VisualBreakpointKey>('desktop');
  const [zoomMode, setZoomMode] = useState<'fit' | 0.5 | 0.75 | 1 | 1.25>('fit');
  const [visualEditMode, setVisualEditMode] = useState<boolean>(true);
  const [previewLang, setPreviewLang] = useState<'en' | 'bn'>(lang);
  const [iframeKey, setIframeKey] = useState(1);

  // Add element creation options
  const [addScope, setAddScope] = useState<'page' | 'global'>('page');
  const [addPositionMode, setAddPositionMode] = useState<'flow' | 'floating'>('flow');
  const [pageScanItems, setPageScanItems] = useState<ScannedDomItem[]>([]);

  // Saving, autosave & modal states
  const [savingDraft, setSavingDraft] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState<'idle' | 'pending' | 'saving' | 'saved'>('idle');
  const [publishing, setPublishing] = useState(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [pointerDragIdx, setPointerDragIdx] = useState<number | null>(null);
  const [pointerHoverIdx, setPointerHoverIdx] = useState<number | null>(null);
  const [uploadingCustomImg, setUploadingCustomImg] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [hasPendingAutosave, setHasPendingAutosave] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const [canvasContainerWidth, setCanvasContainerWidth] = useState<number>(760);
  const sectionRowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const lastSavedJsonRef = useRef<string>('');
  const dirtyLocalRef = useRef<boolean>(false);

  // Dynamic multi-page list
  const storefrontPages = useMemo(() => {
    const sampleProduct = products.find((p) => p.isPublished) || products[0];
    const sampleCategory = categories.find((c) => c.isActive) || categories[0];
    return [
      { path: '/', label: 'Home Page', group: 'Core' },
      { path: '/shop', label: 'All Shop Catalog', group: 'Catalog' },
      { path: '/categories', label: 'Categories Directory', group: 'Catalog' },
      ...(sampleCategory
        ? [
            {
              path: `/category/${encodeURIComponent(sampleCategory.slug || sampleCategory.id)}`,
              label: `Category: ${sampleCategory.nameEn}`,
              group: 'Catalog',
            },
          ]
        : []),
      ...(sampleProduct
        ? [
            {
              path: `/product/${encodeURIComponent(sampleProduct.slug || sampleProduct.id)}`,
              label: `Product Detail (${sampleProduct.nameEn.slice(0, 22)})`,
              group: 'Catalog',
            },
          ]
        : []),
      { path: '/checkout', label: 'Cart & Checkout', group: 'Customer' },
      { path: '/track', label: 'Order Tracking', group: 'Customer' },
      { path: '/account', label: 'Customer Account', group: 'Customer' },
      { path: '/wishlist', label: 'Wishlist', group: 'Customer' },
      { path: '/about', label: 'About Us', group: 'Info' },
      { path: '/contact', label: 'Contact Us', group: 'Info' },
      { path: '/privacy', label: 'Privacy Policy', group: 'Info' },
      { path: '/terms', label: 'Terms & Conditions', group: 'Info' },
      { path: '/refund', label: 'Refund Policy', group: 'Info' },
    ];
  }, [products, categories]);

  // Observe center canvas container width for accurate Fit-to-Canvas Zoom calculation
  useEffect(() => {
    const el = canvasBoxRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setCanvasContainerWidth(Math.max(320, Math.round(entry.contentRect.width)));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [isDesktopCapable]);

  useEffect(() => {
    // Never overwrite uncommitted local keystrokes or in-flight autosaves on unrelated Firestore snapshot updates
    if (dirtyLocalRef.current || hasPendingAutosave || savingDraft || publishing) {
      return;
    }
    const incomingJson = JSON.stringify({
      builder: initialBuilder,
      visual: initialVisualDraft,
    });
    if (incomingJson === lastSavedJsonRef.current) {
      return;
    }
    setDraft(initialBuilder);
    setVisualDraft(initialVisualDraft);
    lastSavedJsonRef.current = incomingJson;
    setHasPendingAutosave(false);
    onDirtyChange?.(false);
  }, [initialBuilder, initialVisualDraft, hasPendingAutosave, savingDraft, publishing, onDirtyChange]);

  const currentVisualOverrides: VisualOverridesConfig = useMemo(
    () => visualDraft.visualOverrides || EMPTY_VISUAL_OVERRIDES,
    [visualDraft.visualOverrides]
  );

  // Live preview sync to iframe
  const postLiveSyncToIframe = useCallback(
    (nextBuilder: BuilderConfig = draft, nextVisual: VisualDraftOverrides = visualDraft) => {
      iframeRef.current?.contentWindow?.postMessage(
        {
          type: 'DHR_BUILDER_LIVE_DRAFT_SYNC',
          builderDraft: nextBuilder,
          visualDraft: nextVisual,
        },
        window.location.origin
      );
    },
    [draft, visualDraft]
  );

  useEffect(() => {
    postLiveSyncToIframe(draft, visualDraft);
  }, [draft, visualDraft, postLiveSyncToIframe]);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'DHR_VISUAL_BREAKPOINT_SYNC', breakpoint: viewport },
      window.location.origin
    );
  }, [viewport]);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'DHR_VISUAL_MODE_CHANGE', enabled: visualEditMode },
      window.location.origin
    );
  }, [visualEditMode]);

  const commitState = useCallback(
    (nextBuilder: BuilderConfig, nextVisual: VisualDraftOverrides = visualDraft) => {
      if (!isDesktopCapable) return;
      dirtyLocalRef.current = true;
      setUndoStack((prev) => [...prev.slice(-39), { builder: draft, visual: visualDraft }]);
      setRedoStack([]);
      setDraft(nextBuilder);
      setVisualDraft(nextVisual);
      setHasPendingAutosave(true);
      setAutosaveStatus('pending');
      onDirtyChange?.(true);
    },
    [draft, visualDraft, isDesktopCapable, onDirtyChange]
  );

  const commitDraft = useCallback(
    (next: BuilderConfig) => commitState(next, visualDraft),
    [commitState, visualDraft]
  );

  const commitVisual = useCallback(
    (nextV: VisualDraftOverrides) => commitState(draft, nextV),
    [commitState, draft]
  );

  const commitVisualOverrides = useCallback(
    (updater: (prev: VisualOverridesConfig) => VisualOverridesConfig) => {
      const nextOverrides = updater(currentVisualOverrides);
      const stampedOverrides: VisualOverridesConfig = {
        ...nextOverrides,
        updatedAtIso: new Date().toISOString(),
      };
      commitVisual({
        ...visualDraft,
        visualOverrides: stampedOverrides,
      });
    },
    [commitVisual, currentVisualOverrides, visualDraft]
  );

  const handleUndo = useCallback(() => {
    if (!isDesktopCapable || undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, { builder: draft, visual: visualDraft }]);
    setDraft(prev.builder);
    setVisualDraft(prev.visual);
    setHasPendingAutosave(true);
    setAutosaveStatus('pending');
    onDirtyChange?.(true);
  }, [isDesktopCapable, undoStack, draft, visualDraft, onDirtyChange]);

  const handleRedo = useCallback(() => {
    if (!isDesktopCapable || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, { builder: draft, visual: visualDraft }]);
    setDraft(next.builder);
    setVisualDraft(next.visual);
    setHasPendingAutosave(true);
    setAutosaveStatus('pending');
    onDirtyChange?.(true);
  }, [isDesktopCapable, redoStack, draft, visualDraft, onDirtyChange]);

  // Listen to messages from preview iframe
  useEffect(() => {
    const onMsg = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'DHR_BUILDER_SELECT_SECTION' && data.sectionId) {
        const incomingSec = String(data.sectionId);
        const incomingEl = String(data.elementKey || '');
        if (
          incomingSec === 'header-brand' ||
          incomingSec === 'announcement-bar' ||
          incomingSec === 'footer-main'
        ) {
          setSelectedElement(incomingEl || incomingSec);
          setInspectorTab('brand');
          setRightMode('section');
          return;
        }
        setSelectedId(incomingSec);
        const rawPart = incomingEl.includes(':') ? incomingEl.split(':')[1] : incomingEl;
        setSelectedElement(rawPart);
      } else if (data.type === 'DHR_VISUAL_ELEMENT_SELECTED' && data.payload) {
        const p = data.payload as SelectedVisualTargetInfo & { sectionId?: string };
        setSelectedVisualTarget({
          key: p.key,
          selector: p.selector,
          label: p.label,
          tagName: p.tagName,
          pageScope: p.pageScope || previewPath,
          isCustom: Boolean(p.isCustom),
          isImage: Boolean(p.isImage),
          isLinkOrButton: Boolean(p.isLinkOrButton),
          isTextEditable: Boolean(p.isTextEditable),
          isProtectedBusiness: Boolean(p.isProtectedBusiness),
          textSample: p.textSample,
          imageUrlSample: p.imageUrlSample,
          linkHrefSample: p.linkHrefSample,
        });
        if (p.sectionId) setSelectedId(p.sectionId);
        setRightMode('element');
      } else if (data.type === 'DHR_VISUAL_PAGE_SCAN' && Array.isArray(data.items)) {
        setPageScanItems(data.items as ScannedDomItem[]);
      } else if (data.type === 'DHR_VISUAL_ELEMENT_TRANSFORM' && data.key && data.patch) {
        const key = String(data.key);
        const bp = (data.breakpoint || viewport) as VisualBreakpointKey;
        const patch = data.patch as Partial<VisualElementStyleProps>;
        const isCustom = Boolean(data.isCustom);

        commitVisualOverrides((prev) => {
          if (isCustom) {
            return {
              ...prev,
              addedElements: prev.addedElements.map((item) => {
                if (item.id !== key) return item;
                return {
                  ...item,
                  styles: {
                    ...item.styles,
                    [bp]: { ...(item.styles?.[bp] || {}), ...patch },
                  },
                };
              }),
            };
          }
          const existing = prev.elements[key];
          const baseOv: VisualElementOverride = existing || {
            selector:
              selectedVisualTarget?.key === key
                ? selectedVisualTarget.selector
                : `[data-dhr-vis-id="${sanitizeVisId(key)}"]`,
            pageScope: previewPath,
            label: selectedVisualTarget?.key === key ? selectedVisualTarget.label : key,
            styles: {},
          };
          return {
            ...prev,
            elements: {
              ...prev.elements,
              [key]: {
                ...baseOv,
                styles: {
                  ...baseOv.styles,
                  [bp]: { ...(baseOv.styles?.[bp] || {}), ...patch },
                },
              },
            },
          };
        });
      } else if (data.type === 'DHR_VISUAL_QUICK_ACTION' && data.key && data.action) {
        const key = String(data.key);
        const bp = (data.breakpoint || viewport) as VisualBreakpointKey;
        const action = String(data.action) as 'front' | 'back' | 'duplicate' | 'hide' | 'lock';
        const isCustom = Boolean(data.isCustom);

        commitVisualOverrides((prev) => {
          if (isCustom) {
            if (action === 'duplicate') {
              const source = prev.addedElements.find((c) => c.id === key);
              if (!source) return prev;
              const copyId = sanitizeVisId(`custom-${source.type}-${Date.now()}`);
              const clone: VisualCustomElement = {
                ...source,
                id: copyId,
                label: `${source.label} (Copy)`,
                styles: {
                  ...source.styles,
                  [bp]: {
                    ...(source.styles?.[bp] || {}),
                    offsetX: ((source.styles?.[bp]?.offsetX as number) || 0) + 18,
                    offsetY: ((source.styles?.[bp]?.offsetY as number) || 0) + 18,
                  },
                },
              };
              return { ...prev, addedElements: [...prev.addedElements, clone] };
            }
            if (action === 'hide') {
              return {
                ...prev,
                addedElements: prev.addedElements.filter((c) => c.id !== key),
              };
            }
            return {
              ...prev,
              addedElements: prev.addedElements.map((c) => {
                if (c.id !== key) return c;
                if (action === 'lock') return { ...c, locked: !c.locked };
                const curZ = c.styles?.[bp]?.zIndex ?? 1;
                return {
                  ...c,
                  styles: {
                    ...c.styles,
                    [bp]: {
                      ...(c.styles?.[bp] || {}),
                      zIndex: action === 'front' ? curZ + 1 : Math.max(-5, curZ - 1),
                    },
                  },
                };
              }),
            };
          }

          const existing = prev.elements[key] || {
            selector: `[data-dhr-vis-id="${sanitizeVisId(key)}"]`,
            pageScope: previewPath,
            label: key,
            styles: {},
          };
          if (action === 'lock') {
            return {
              ...prev,
              elements: { ...prev.elements, [key]: { ...existing, locked: !existing.locked } },
            };
          }
          if (action === 'hide') {
            return {
              ...prev,
              elements: { ...prev.elements, [key]: { ...existing, hidden: !existing.hidden } },
            };
          }
          const curZ = existing.styles?.[bp]?.zIndex ?? 1;
          return {
            ...prev,
            elements: {
              ...prev.elements,
              [key]: {
                ...existing,
                styles: {
                  ...existing.styles,
                  [bp]: {
                    ...(existing.styles?.[bp] || {}),
                    zIndex: action === 'front' ? curZ + 1 : Math.max(-5, curZ - 1),
                  },
                },
              },
            },
          };
        });
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [previewPath, viewport, selectedVisualTarget, commitVisualOverrides]);

  const handleSaveDraft = useCallback(
    async (silent = false) => {
      if (!isDesktopCapable) return;
      if (silent) {
        setAutosaveStatus('saving');
      } else {
        setSavingDraft(true);
      }
      try {
        const cleanOverrides = stripUndefined(currentVisualOverrides);
        const stamped: BuilderConfig = stripUndefined({
          ...draft,
          visualOverrides: cleanOverrides,
          updatedAtIso: new Date().toISOString(),
        });
        const cleanVisual: VisualDraftOverrides = stripUndefined({
          ...visualDraft,
          visualOverrides: cleanOverrides,
          updatedAtIso: new Date().toISOString(),
        });
        await Promise.all([
          saveSettingsSectionAdmin('builderDraft', stamped),
          saveSettingsSectionAdmin('visualDraft', cleanVisual),
        ]);
        lastSavedJsonRef.current = JSON.stringify({ builder: draft, visual: visualDraft });
        dirtyLocalRef.current = false;
        setHasPendingAutosave(false);
        setAutosaveStatus('saved');
        onDirtyChange?.(false);
        postLiveSyncToIframe(stamped, cleanVisual);
        if (!silent) {
          showToast('খসড়া পরিবর্তন সংরক্ষিত হয়েছে — প্রিভিউতে দেখুন!', 'success');
        }
      } catch (err) {
        if (!silent) {
          showToast(err instanceof Error ? err.message : 'সংরক্ষণ ব্যর্থ হয়েছে', 'error');
        }
        setAutosaveStatus('pending');
      } finally {
        if (!silent) setSavingDraft(false);
      }
    },
    [
      isDesktopCapable,
      draft,
      visualDraft,
      currentVisualOverrides,
      onDirtyChange,
      postLiveSyncToIframe,
      showToast,
    ]
  );

  // Debounced Autosave Draft (1.8s)
  useEffect(() => {
    if (!isDesktopCapable || !hasPendingAutosave) return;
    const serialized = JSON.stringify({ builder: draft, visual: visualDraft });
    if (serialized === lastSavedJsonRef.current) return;

    const timer = window.setTimeout(() => {
      void handleSaveDraft(true);
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [draft, visualDraft, hasPendingAutosave, isDesktopCapable, handleSaveDraft]);

  const updateSelectedElementStyle = useCallback(
    (patch: Partial<VisualElementStyleProps>) => {
      if (!selectedVisualTarget) return;
      const key = selectedVisualTarget.key;
      commitVisualOverrides((prev) => {
        if (selectedVisualTarget.isCustom) {
          return {
            ...prev,
            addedElements: prev.addedElements.map((item) => {
              if (item.id !== key) return item;
              return {
                ...item,
                styles: {
                  ...item.styles,
                  [viewport]: { ...(item.styles?.[viewport] || {}), ...patch },
                },
              };
            }),
          };
        }
        const existing = prev.elements[key] || {
          selector: selectedVisualTarget.selector,
          pageScope: selectedVisualTarget.pageScope || previewPath,
          label: selectedVisualTarget.label,
          tagName: selectedVisualTarget.tagName,
          styles: {},
        };
        return {
          ...prev,
          elements: {
            ...prev.elements,
            [key]: {
              ...existing,
              styles: {
                ...existing.styles,
                [viewport]: { ...(existing.styles?.[viewport] || {}), ...patch },
              },
            },
          },
        };
      });
    },
    [selectedVisualTarget, viewport, previewPath, commitVisualOverrides]
  );

  // Keyboard shortcuts (Ctrl+Z Undo, Ctrl+Shift+Z / Ctrl+Y Redo, Ctrl+S Save Draft, Delete, Arrows)
  useEffect(() => {
    if (!isDesktopCapable) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSaveDraft(false);
        return;
      }

      if (isTyping) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y')
      ) {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (!selectedVisualTarget) return;

      const customItem = currentVisualOverrides.addedElements.find(
        (c) => c.id === selectedVisualTarget.key
      );
      const ovItem = currentVisualOverrides.elements[selectedVisualTarget.key];
      const isLocked = Boolean(customItem?.locked || ovItem?.locked);
      if (isLocked) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedVisualTarget.isProtectedBusiness) return;
        e.preventDefault();
        commitVisualOverrides((prev) => {
          if (selectedVisualTarget.isCustom) {
            return {
              ...prev,
              addedElements: prev.addedElements.filter((c) => c.id !== selectedVisualTarget.key),
            };
          }
          const existing = prev.elements[selectedVisualTarget.key] || {
            selector: selectedVisualTarget.selector,
            pageScope: selectedVisualTarget.pageScope || previewPath,
            label: selectedVisualTarget.label,
            styles: {},
          };
          return {
            ...prev,
            elements: {
              ...prev.elements,
              [selectedVisualTarget.key]: { ...existing, hidden: true },
            },
          };
        });
        if (selectedVisualTarget.isCustom) {
          setSelectedVisualTarget(null);
          setRightMode('section');
        }
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const curStyle =
          (customItem ? customItem.styles?.[viewport] : ovItem?.styles?.[viewport]) || {};
        const curX = curStyle.offsetX ?? 0;
        const curY = curStyle.offsetY ?? 0;
        const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
        const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
        updateSelectedElementStyle({ offsetX: curX + dx, offsetY: curY + dy });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isDesktopCapable,
    handleSaveDraft,
    handleUndo,
    handleRedo,
    selectedVisualTarget,
    currentVisualOverrides,
    viewport,
    previewPath,
    commitVisualOverrides,
    updateSelectedElementStyle,
  ]);

  const notifyPreviewHighlight = (sectionId: string, elementKey = '') => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'DHR_BUILDER_HIGHLIGHT', sectionId, elementKey },
      window.location.origin
    );
  };

  const highlightVisualKeyInPreview = (key: string, selector = '') => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'DHR_VISUAL_HIGHLIGHT_KEY', key, selector },
      window.location.origin
    );
  };

  const navigatePreviewPage = (targetPath: string) => {
    setPreviewPath(targetPath);
    setSelectedVisualTarget(null);
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'DHR_VISUAL_NAVIGATE_PAGE', path: targetPath },
      window.location.origin
    );
  };

  const handleAddCustomElement = (type: VisualCustomElementType) => {
    const id = sanitizeVisId(`custom-${type}-${Date.now()}`);
    const pageTarget = addScope === 'global' ? 'global' : previewPath;
    const defaults: Record<
      VisualCustomElementType,
      Partial<VisualCustomElement> & { defaultStyle?: VisualElementStyleProps }
    > = {
      heading: {
        label: 'Custom Heading',
        textEn: 'Crafted For Refined Everyday Living',
        textBn: 'দৈনন্দিন আভিজাত্যের সেরা সংগ্রহ',
        defaultStyle: { fontWeight: '700', textAlign: 'center' },
      },
      text: {
        label: 'Custom Text Block',
        textEn: 'Write any custom promotional story, note, or description here.',
        textBn: 'এখানে আপনার পছন্দমতো প্রচারণামূলক লেখা বা বিবরণ যুক্ত করুন।',
        defaultStyle: { fontSizePx: 15, lineHeight: 1.6 },
      },
      button: {
        label: 'Custom CTA Button',
        textEn: 'Explore Collection',
        textBn: 'কালেকশন দেখুন',
        linkHref: '/shop',
        defaultStyle: { borderRadiusPx: 14, boxShadowPreset: 'subtle' },
      },
      image: {
        label: 'Custom Image',
        imageUrl: '/brand/dhr-bazar-og.png',
        defaultStyle: { widthPx: 340, heightPx: 200, borderRadiusPx: 16, objectFit: 'cover' },
      },
      divider: {
        label: 'Section Divider',
        defaultStyle: { marginTopPx: 12, marginBottomPx: 12 },
      },
      shape: {
        label: 'Decorative Shape',
        defaultStyle: { widthPx: 160, heightPx: 100, borderRadiusPx: 20, boxShadowPreset: 'glow' },
      },
    };
    const cfg = defaults[type];
    const newEl: VisualCustomElement = {
      id,
      type,
      pagePath: pageTarget,
      positionMode: addPositionMode,
      label: cfg.label || type,
      textEn: cfg.textEn,
      textBn: cfg.textBn,
      imageUrl: cfg.imageUrl,
      linkHref: cfg.linkHref,
      styles: cfg.defaultStyle ? { [viewport]: cfg.defaultStyle } : {},
    };

    commitVisualOverrides((prev) => ({
      ...prev,
      addedElements: [...prev.addedElements, newEl],
    }));
    setSelectedVisualTarget({
      key: id,
      selector: `[data-dhr-custom-id="${id}"]`,
      label: newEl.label,
      tagName: type,
      pageScope: pageTarget,
      isCustom: true,
      isImage: type === 'image',
      isLinkOrButton: type === 'button',
      isTextEditable: type === 'heading' || type === 'text' || type === 'button',
      isProtectedBusiness: false,
      textSample: newEl.textEn,
      imageUrlSample: newEl.imageUrl,
      linkHrefSample: newEl.linkHref,
    });
    setRightMode('element');
    window.setTimeout(() => highlightVisualKeyInPreview(id, `[data-dhr-custom-id="${id}"]`), 160);
    showToast(`${newEl.label} added to draft!`, 'success');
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
    setRightMode('section');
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

  const handlePublish = async () => {
    if (!isDesktopCapable || publishing) return;
    setPublishing(true);
    try {
      const cleanOverrides = stripUndefined(currentVisualOverrides);
      const cleanBuilder = stripUndefined({
        ...draft,
        visualOverrides: cleanOverrides,
        updatedAtIso: new Date().toISOString(),
      });

      const updates: Partial<typeof settings> = {
        builderDraft: cleanBuilder,
        builderPublished: cleanBuilder,
      };

      if (visualDraft.logo) {
        updates.logo = stripUndefined({ ...settings.logo, ...visualDraft.logo });
      }
      if (visualDraft.website) {
        updates.website = stripUndefined({ ...settings.website, ...visualDraft.website });
      }
      if (visualDraft.theme) {
        updates.theme = stripUndefined({ ...settings.theme, ...visualDraft.theme });
      }
      if (visualDraft.footer) {
        updates.footer = stripUndefined({ ...settings.footer, ...visualDraft.footer });
      }
      if (visualDraft.contact) {
        updates.contact = stripUndefined({ ...settings.contact, ...visualDraft.contact });
      }
      if (visualDraft.announcement) {
        updates.announcement = stripUndefined({
          ...(settings.announcement || {}),
          ...visualDraft.announcement,
        }) as typeof settings.announcement;
      }

      await publishCustomizationModules({
        updates,
        clearAllVisualDraft: true,
        currentSettings: settings,
        actor: adminAccount,
        actionLabelBn: 'লাইভ ওয়েবসাইট ডিজাইন ও ভিজ্যুয়াল কাস্টমাইজেশন প্রকাশ',
        actionLabelEn: 'Published Live Website Design & Visual Overrides',
        module: 'builder',
        saveBuilderHistory: true,
        builderHistoryLabel: `প্রকাশিত (${new Date().toLocaleTimeString('bn-BD')})`,
      });

      const syncedVisual: VisualDraftOverrides = { visualOverrides: cleanOverrides };
      dirtyLocalRef.current = false;
      setDraft(cleanBuilder);
      setVisualDraft(syncedVisual);
      lastSavedJsonRef.current = JSON.stringify({ builder: cleanBuilder, visual: syncedVisual });
      setHasPendingAutosave(false);
      setAutosaveStatus('saved');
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
    if (!isDesktopCapable || publishing || savingDraft) return;
    setSavingDraft(true);
    try {
      const live = settings.builderPublished || DEFAULT_BUILDER_CONFIG;
      const resetVisual: VisualDraftOverrides = {
        visualOverrides: live.visualOverrides || EMPTY_VISUAL_OVERRIDES,
      };
      await Promise.all([
        saveSettingsSectionAdmin('builderDraft', live),
        saveSettingsSectionAdmin('visualDraft', {}),
      ]);
      dirtyLocalRef.current = false;
      setDraft(live);
      setVisualDraft(resetVisual);
      setSelectedVisualTarget(null);
      setRightMode('section');
      lastSavedJsonRef.current = JSON.stringify({ builder: live, visual: resetVisual });
      setHasPendingAutosave(false);
      setAutosaveStatus('idle');
      onDirtyChange?.(false);
      setIframeKey((k) => k + 1);
      showToast('খসড়া বাতিল করে লাইভ ওয়েবসাইটের পূর্বের অবস্থায় ফেরানো হয়েছে', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'খসড়া বাতিল করতে সমস্যা হয়েছে', 'error');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleRestoreVersion = async (entry: BuilderHistoryEntry) => {
    if (!isDesktopCapable || publishing || savingDraft) return;
    setSavingDraft(true);
    try {
      const restoredVisual: VisualDraftOverrides = {
        ...visualDraft,
        visualOverrides: entry.config.visualOverrides || EMPTY_VISUAL_OVERRIDES,
      };
      await Promise.all([
        saveSettingsSectionAdmin('builderDraft', stripUndefined(entry.config)),
        saveSettingsSectionAdmin('visualDraft', stripUndefined(restoredVisual)),
      ]);
      dirtyLocalRef.current = false;
      setDraft(entry.config);
      setVisualDraft(restoredVisual);
      lastSavedJsonRef.current = JSON.stringify({
        builder: entry.config,
        visual: restoredVisual,
      });
      setHasPendingAutosave(false);
      onDirtyChange?.(false);
      setHistoryModalOpen(false);
      setIframeKey((k) => k + 1);
      showToast(`"${entry.label}" খসড়ায় ফেরানো হয়েছে! লাইভ করতে প্রকাশ বাটনে ক্লিক করুন।`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'সংস্করণ পুনরুদ্ধার ব্যর্থ হয়েছে', 'error');
    } finally {
      setSavingDraft(false);
    }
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

  // Authentic logical iframe width per breakpoint so CSS @media queries match accurately
  const logicalFrameWidth = viewport === 'mobile' ? 390 : viewport === 'tablet' ? 768 : 1280;
  const computedScale = useMemo(() => {
    if (zoomMode !== 'fit') return zoomMode;
    const avail = Math.max(300, canvasContainerWidth - 28);
    return Math.min(1, Number((avail / logicalFrameWidth).toFixed(3)));
  }, [zoomMode, canvasContainerWidth, logicalFrameWidth]);

  const previewSrc = `${previewPath}?storefrontPreview=1&builderPreview=draft&previewLang=${previewLang}&visualEditorMode=${
    visualEditMode ? '1' : '0'
  }&highlightSection=${encodeURIComponent(selectedId)}`;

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

  // Strict Desktop-Only Gate View
  if (!isDesktopCapable) {
    return (
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-8 sm:p-12 text-center max-w-xl mx-auto my-8 space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] flex items-center justify-center mx-auto">
          <Monitor className="w-8 h-8 text-[var(--dhr-accent)]" />
        </div>
        <h2 className="font-display text-xl font-bold text-[var(--dhr-ink)]">
          Desktop Visual Website Customizer
        </h2>
        <p className="text-sm font-semibold text-[var(--dhr-ink)]">
          Please use a PC or Desktop to customize your website.
        </p>
        <p className="text-xs text-[var(--dhr-muted)] leading-relaxed">
          Visual layout editing, click-to-select styling, drag/resize handles, and multi-page
          builder publishing are disabled on mobile and small touch viewports to keep your storefront
          layout safe. You can continue managing Orders, Products, and Settings normally.
        </p>
      </div>
    );
  }

  const activeOverride = selectedVisualTarget
    ? currentVisualOverrides.elements[selectedVisualTarget.key]
    : undefined;
  const activeCustomElement = selectedVisualTarget
    ? currentVisualOverrides.addedElements.find((c) => c.id === selectedVisualTarget.key)
    : undefined;

  const currentPageStyledOverrides = Object.entries(currentVisualOverrides.elements).filter(
    ([, ov]) => ov.pageScope === 'global' || ov.pageScope === previewPath
  );
  const currentPageCustomElements = currentVisualOverrides.addedElements.filter(
    (el) => el.pagePath === 'global' || el.pagePath === previewPath
  );

  return (
    <div className="space-y-3">
      {/* Studio Top Bar */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Layout className="w-5 h-5 text-[var(--dhr-accent)] shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-sm lg:text-base font-bold leading-tight truncate">
                Visual Website Customizer
              </h2>
              {autosaveStatus === 'saving' && (
                <span className="px-2 py-0.5 rounded-full bg-[var(--dhr-surface)] text-[10px] font-semibold inline-flex items-center gap-1">
                  <ActionButtonLoader />
                  <span>Autosaving...</span>
                </span>
              )}
              {autosaveStatus === 'saved' && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                  Draft Saved
                </span>
              )}
              {autosaveStatus === 'pending' && (
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                  Unsaved Draft
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--dhr-muted)] truncate">
              Click any element on the canvas to style, move, resize, or customize per device.
            </p>
          </div>
        </div>

        {/* Center Breakpoints + Zoom + Edit/Preview Switch */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Page Quick Switcher */}
          <select
            value={previewPath}
            onChange={(e) => navigatePreviewPage(e.target.value)}
            aria-label="Select page to customize"
            className="h-8 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-semibold max-w-[180px]"
          >
            {storefrontPages.map((pg) => (
              <option key={pg.path} value={pg.path}>
                {pg.label}
              </option>
            ))}
          </select>

          {/* Breakpoints */}
          <div className="inline-flex items-center rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] p-0.5">
            {(
              [
                { id: 'desktop', label: 'Desktop', icon: Monitor },
                { id: 'tablet', label: 'Tablet', icon: Tablet },
                { id: 'mobile', label: 'Mobile', icon: Smartphone },
              ] as const
            ).map((vp) => {
              const Icon = vp.icon;
              return (
                <button
                  key={vp.id}
                  type="button"
                  onClick={() => setViewport(vp.id)}
                  title={`${vp.label} View & Breakpoint Overrides`}
                  className={`h-7 px-2 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    viewport === vp.id
                      ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                      : 'text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">{vp.label}</span>
                </button>
              );
            })}
          </div>

          {/* Zoom Level */}
          <select
            value={String(zoomMode)}
            onChange={(e) =>
              setZoomMode(e.target.value === 'fit' ? 'fit' : (Number(e.target.value) as 0.5 | 0.75 | 1 | 1.25))
            }
            aria-label="Canvas Zoom"
            className="h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-[11px] font-semibold"
          >
            <option value="fit">Fit ({Math.round(computedScale * 100)}%)</option>
            <option value="0.5">50%</option>
            <option value="0.75">75%</option>
            <option value="1">100%</option>
            <option value="1.25">125%</option>
          </select>

          {/* Visual Edit vs Live Preview */}
          <button
            type="button"
            onClick={() => setVisualEditMode((v) => !v)}
            className={`h-8 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
              visualEditMode
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-[var(--dhr-canvas)] border-[var(--dhr-border)] text-[var(--dhr-ink)]'
            }`}
          >
            {visualEditMode ? (
              <>
                <MousePointerClick className="w-3.5 h-3.5" />
                <span>Visual Edit</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                <span>Clean Preview</span>
              </>
            )}
          </button>
        </div>

        {/* Right Actions: Undo/Redo, History, Discard, Save Draft, Publish */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] p-0.5">
            <button
              type="button"
              disabled={undoStack.length === 0 && !canGlobalUndo}
              onClick={() => {
                if (undoStack.length > 0) handleUndo();
                else void globalUndo();
              }}
              title="Undo (Ctrl+Z)"
              className="h-7 px-2 rounded-md text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-35 cursor-pointer hover:bg-[var(--dhr-surface)]"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0 && !canGlobalRedo}
              onClick={() => {
                if (redoStack.length > 0) handleRedo();
                else void globalRedo();
              }}
              title="Redo (Ctrl+Shift+Z)"
              className="h-7 px-2 rounded-md text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-35 cursor-pointer hover:bg-[var(--dhr-surface)]"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setHistoryModalOpen(true)}
            className="h-8 px-2.5 rounded-lg border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1 hover:bg-[var(--dhr-surface)] cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span>({historyVersions.length})</span>
          </button>

          <button
            type="button"
            disabled={isUndoRedoBusy}
            onClick={() => void handleDiscardDraft()}
            className="h-8 px-2.5 rounded-lg border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1 hover:bg-[var(--dhr-surface)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden 2xl:inline">Discard</span>
          </button>

          <button
            type="button"
            disabled={savingDraft}
            onClick={() => void handleSaveDraft(false)}
            className="h-8 px-3 rounded-lg bg-[var(--dhr-surface)] border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--dhr-accent)] cursor-pointer disabled:opacity-50"
          >
            {savingDraft ? <ActionButtonLoader /> : <Save className="w-3.5 h-3.5" />}
            <span>{savingDraft ? 'Saving...' : 'Save Draft'}</span>
          </button>

          <button
            type="button"
            disabled={publishing}
            onClick={() => setPublishConfirmOpen(true)}
            className="h-8 px-3.5 rounded-lg bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer disabled:opacity-50"
          >
            {publishing ? <ActionButtonLoader /> : <Rocket className="w-3.5 h-3.5" />}
            <span>{publishing ? 'Publishing...' : 'Publish'}</span>
          </button>
        </div>
      </div>

      {/* THREE-PANEL STUDIO WORKSPACE */}
      <div className="grid grid-cols-[270px_minmax(0,1fr)_330px] gap-3 items-start">
        {/* PANEL 1 (LEFT): Page Navigator, Sections, Layers & Add Element */}
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-3 space-y-3 sticky top-3 max-h-[calc(100vh-120px)] flex flex-col">
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--dhr-surface)] text-[11px] font-bold shrink-0">
            {[
              { id: 'pages', label: 'Pages' },
              { id: 'sections', label: 'Sections' },
              { id: 'layers', label: 'Layers' },
              { id: 'add', label: 'Add +' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLeftTab(tab.id as typeof leftTab)}
                className={`h-7 rounded-lg cursor-pointer transition-colors ${
                  leftTab === tab.id
                    ? 'bg-[var(--dhr-card)] text-[var(--dhr-ink)] shadow-xs'
                    : 'text-[var(--dhr-muted)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto pr-0.5 space-y-2.5 text-xs">
            {/* LEFT TAB 1: PAGES */}
            {leftTab === 'pages' && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[var(--dhr-muted)] px-1">
                  Navigate &amp; Customize Any Page
                </div>
                {storefrontPages.map((pg) => {
                  const active = previewPath === pg.path;
                  return (
                    <button
                      key={pg.path}
                      type="button"
                      onClick={() => navigatePreviewPage(pg.path)}
                      className={`w-full px-2.5 py-2 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[var(--dhr-surface)] border-[var(--dhr-accent)] font-bold'
                          : 'bg-[var(--dhr-canvas)] border-[var(--dhr-border)] hover:border-[var(--dhr-accent)]/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate">{pg.label}</div>
                        <div className="text-[10px] text-[var(--dhr-muted)] font-mono-tabular truncate">
                          {pg.path}
                        </div>
                      </div>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-[var(--dhr-muted)] shrink-0">
                        {pg.group}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* LEFT TAB 2: HOMEPAGE SECTIONS */}
            {leftTab === 'sections' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between px-0.5">
                  <span className="font-bold text-[11px]">হোমপেজ সেকশন</span>
                  <span className="text-[10px] text-[var(--dhr-muted)]">
                    {sortedSections.length}টি সেকশন
                  </span>
                </div>

                <div className="space-y-1.5">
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
                          setRightMode('section');
                          notifyPreviewHighlight(sec.id, '');
                        }}
                        className={`p-1.5 rounded-xl border flex items-center justify-between gap-1 cursor-pointer transition-colors ${
                          isDragTarget
                            ? 'border-dashed border-[var(--dhr-accent)] bg-[var(--dhr-accent)]/10'
                            : selected
                            ? 'bg-[var(--dhr-surface)] border-[var(--dhr-accent)]'
                            : 'bg-[var(--dhr-canvas)] border-[var(--dhr-border)] hover:border-[var(--dhr-accent)]/50'
                        }`}
                      >
                        <div className="flex items-center gap-1 min-w-0">
                          <button
                            type="button"
                            aria-label="Drag section"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              setPointerDragIdx(idx);
                              setPointerHoverIdx(idx);
                            }}
                            className="touch-none w-6 h-7 flex items-center justify-center rounded hover:bg-[var(--dhr-card)] text-[var(--dhr-muted)] cursor-grab active:cursor-grabbing shrink-0"
                          >
                            <GripVertical className="w-3.5 h-3.5" />
                          </button>
                          <div className="min-w-0">
                            <div className="font-bold text-[11px] truncate">
                              {sec.titleBn || sec.titleEn}
                            </div>
                            <div className="text-[10px] text-[var(--dhr-muted)] truncate">
                              {sec.enabled ? 'Visible' : 'Hidden'}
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
                            className="w-5 h-6 flex items-center justify-center rounded hover:bg-[var(--dhr-card)] disabled:opacity-30 cursor-pointer"
                            title="Move Up"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSection(idx, 1)}
                            disabled={idx === sortedSections.length - 1}
                            className="w-5 h-6 flex items-center justify-center rounded hover:bg-[var(--dhr-card)] disabled:opacity-30 cursor-pointer"
                            title="Move Down"
                          >
                            <ArrowDown className="w-3 h-3" />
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
                            className={`w-5 h-6 flex items-center justify-center rounded cursor-pointer ${
                              sec.enabled ? 'text-emerald-700' : 'text-[var(--dhr-muted)]'
                            }`}
                          >
                            {sec.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicateSection(sec)}
                            className="w-5 h-6 flex items-center justify-center rounded hover:bg-[var(--dhr-card)] cursor-pointer"
                            title="Duplicate"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                          {sortedSections.length > 1 && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteSectionToBin(sec)}
                              className="w-5 h-6 flex items-center justify-center rounded text-red-600 hover:bg-red-50 cursor-pointer"
                              title="Delete to Recycle Bin"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-[var(--dhr-border)]">
                  <div className="text-[11px] font-semibold text-[var(--dhr-muted)] mb-1.5">
                    + Add Section Block
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {SECTION_CATALOG.map((item) => (
                      <button
                        key={item.type}
                        type="button"
                        onClick={() => addSection(item.type)}
                        className="px-2 py-1 rounded-lg bg-[var(--dhr-surface)] hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)] text-[10px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{item.labelEn}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* LEFT TAB 3: LAYERS & ELEMENT TREE */}
            {leftTab === 'layers' && (
              <div className="space-y-3">
                {/* Added Custom Elements */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold flex items-center justify-between">
                    <span>Added Elements ({currentPageCustomElements.length})</span>
                  </div>
                  {currentPageCustomElements.length === 0 ? (
                    <div className="p-2 rounded-xl bg-[var(--dhr-surface)]/50 text-[10px] text-[var(--dhr-muted)]">
                      No custom elements added on this page yet. Use &quot;Add +&quot; tab to insert
                      headings, buttons, images, or shapes.
                    </div>
                  ) : (
                    currentPageCustomElements.map((item) => {
                      const active = selectedVisualTarget?.key === item.id;
                      return (
                        <div
                          key={item.id}
                          onClick={() => {
                            setSelectedVisualTarget({
                              key: item.id,
                              selector: `[data-dhr-custom-id="${sanitizeVisId(item.id)}"]`,
                              label: item.label,
                              tagName: item.type,
                              pageScope: item.pagePath,
                              isCustom: true,
                              isImage: item.type === 'image',
                              isLinkOrButton: item.type === 'button',
                              isTextEditable:
                                item.type === 'heading' ||
                                item.type === 'text' ||
                                item.type === 'button',
                              isProtectedBusiness: false,
                              textSample: item.textEn,
                              imageUrlSample: item.imageUrl,
                              linkHrefSample: item.linkHref,
                            });
                            setRightMode('element');
                            highlightVisualKeyInPreview(item.id);
                          }}
                          className={`p-2 rounded-xl border flex items-center justify-between gap-1.5 cursor-pointer ${
                            active
                              ? 'bg-[var(--dhr-surface)] border-[var(--dhr-accent)]'
                              : 'bg-[var(--dhr-canvas)] border-[var(--dhr-border)]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[11px] truncate">{item.label}</div>
                            <div className="text-[10px] text-[var(--dhr-muted)]">
                              {item.positionMode} · {item.pagePath}
                            </div>
                          </div>
                          <div
                            className="flex items-center gap-0.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                commitVisualOverrides((prev) => ({
                                  ...prev,
                                  addedElements: prev.addedElements.map((c) =>
                                    c.id === item.id ? { ...c, locked: !c.locked } : c
                                  ),
                                }))
                              }
                              className="w-6 h-6 rounded flex items-center justify-center hover:bg-[var(--dhr-card)] cursor-pointer"
                            >
                              {item.locked ? (
                                <Lock className="w-3 h-3 text-amber-600" />
                              ) : (
                                <Unlock className="w-3 h-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                commitVisualOverrides((prev) => ({
                                  ...prev,
                                  addedElements: prev.addedElements.filter((c) => c.id !== item.id),
                                }))
                              }
                              className="w-6 h-6 rounded flex items-center justify-center text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Styled Element Overrides */}
                {currentPageStyledOverrides.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[var(--dhr-border)]">
                    <div className="text-[11px] font-bold">
                      Customized Elements ({currentPageStyledOverrides.length})
                    </div>
                    {currentPageStyledOverrides.map(([key, ov]) => {
                      const active = selectedVisualTarget?.key === key;
                      return (
                        <div
                          key={key}
                          onClick={() => {
                            setSelectedVisualTarget({
                              key,
                              selector: ov.selector,
                              label: ov.label,
                              tagName: ov.tagName || 'element',
                              pageScope: ov.pageScope,
                              isCustom: false,
                              isImage: ov.tagName === 'img',
                              isLinkOrButton: ov.tagName === 'a' || ov.tagName === 'button',
                              isTextEditable: ov.tagName !== 'img',
                              isProtectedBusiness: false,
                            });
                            setRightMode('element');
                            highlightVisualKeyInPreview(key, ov.selector);
                          }}
                          className={`p-2 rounded-xl border flex items-center justify-between gap-1.5 cursor-pointer ${
                            active
                              ? 'bg-[var(--dhr-surface)] border-[var(--dhr-accent)]'
                              : 'bg-[var(--dhr-canvas)] border-[var(--dhr-border)]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[11px] truncate">{ov.label}</div>
                            <div className="text-[10px] text-[var(--dhr-muted)]">
                              {ov.hidden ? 'Hidden' : 'Styled'} · {ov.pageScope}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              commitVisualOverrides((prev) => {
                                const next = { ...prev.elements };
                                delete next[key];
                                return { ...prev, elements: next };
                              });
                            }}
                            title="Reset Override"
                            className="w-6 h-6 rounded flex items-center justify-center hover:bg-red-50 text-red-600 cursor-pointer shrink-0"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Live Page Element Tree */}
                <div className="space-y-1 pt-2 border-t border-[var(--dhr-border)]">
                  <div className="text-[11px] font-bold">Page Elements ({pageScanItems.length})</div>
                  {pageScanItems.map((node) => {
                    const active = selectedVisualTarget?.key === node.key;
                    return (
                      <button
                        key={node.key}
                        type="button"
                        onClick={() => {
                          setSelectedVisualTarget({
                            key: node.key,
                            selector: node.selector,
                            label: node.label,
                            tagName: node.tagName,
                            pageScope: previewPath,
                            isCustom: node.isCustom,
                            isImage: node.tagName === 'img',
                            isLinkOrButton: node.tagName === 'a' || node.tagName === 'button',
                            isTextEditable:
                              !node.isProtectedBusiness &&
                              node.tagName !== 'img' &&
                              node.tagName !== 'hr',
                            isProtectedBusiness: node.isProtectedBusiness,
                          });
                          setRightMode('element');
                          highlightVisualKeyInPreview(node.key, node.selector);
                        }}
                        className={`w-full px-2 py-1.5 rounded-lg border text-left flex items-center justify-between gap-2 cursor-pointer ${
                          active
                            ? 'bg-[var(--dhr-surface)] border-[var(--dhr-accent)] font-semibold'
                            : 'bg-[var(--dhr-canvas)] border-[var(--dhr-border)] hover:border-[var(--dhr-accent)]/40'
                        }`}
                      >
                        <span className="truncate text-[11px]">{node.label}</span>
                        <span className="text-[9px] px-1 py-0.5 rounded bg-[var(--dhr-surface)] uppercase shrink-0">
                          {node.tagName}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* LEFT TAB 4: ADD CUSTOM ELEMENT */}
            {leftTab === 'add' && (
              <div className="space-y-3">
                <div className="p-2.5 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] space-y-2">
                  <div>
                    <label className="block font-semibold text-[11px] mb-1">Visibility Scope</label>
                    <select
                      value={addScope}
                      onChange={(e) => setAddScope(e.target.value as 'page' | 'global')}
                      className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                    >
                      <option value="page">Current Page Only ({previewPath})</option>
                      <option value="global">Global (All Store Pages)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[11px] mb-1">Position Mode</label>
                    <select
                      value={addPositionMode}
                      onChange={(e) => setAddPositionMode(e.target.value as 'flow' | 'floating')}
                      className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                    >
                      <option value="flow">In Page Flow (Responsive Stack)</option>
                      <option value="floating">Floating Layer (Drag Anywhere)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-1.5">
                  {ADD_ELEMENT_PALETTE.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.type}
                        type="button"
                        onClick={() => handleAddCustomElement(item.type)}
                        className="p-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] hover:border-[var(--dhr-accent)] hover:bg-[var(--dhr-surface)] text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                      >
                        <div className="w-8 h-8 rounded-lg bg-[var(--dhr-surface)] border border-[var(--dhr-border)] flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4 text-[var(--dhr-accent)]" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-[11px]">{item.label}</div>
                          <div className="text-[10px] text-[var(--dhr-muted)] truncate">
                            {item.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* PANEL 2 (CENTER): ZOOMABLE LIVE RESPONSIVE STOREFRONT CANVAS */}
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl overflow-hidden flex flex-col">
          <div className="px-3 py-2 bg-[var(--dhr-surface)] border-b border-[var(--dhr-border)] flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2 min-w-0">
              <Globe className="w-3.5 h-3.5 text-[var(--dhr-accent)] shrink-0" />
              <span className="font-mono-tabular font-semibold truncate">{previewPath}</span>
              <span className="px-1.5 py-0.5 rounded bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-[10px] text-[var(--dhr-muted)] shrink-0">
                {logicalFrameWidth}px · {Math.round(computedScale * 100)}%
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewLang((l) => (l === 'bn' ? 'en' : 'bn'))}
                className="h-7 px-2 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] font-semibold cursor-pointer"
              >
                {previewLang === 'bn' ? 'বাংলা' : 'EN'}
              </button>
              <button
                type="button"
                onClick={() => {
                  postLiveSyncToIframe(draft, visualDraft);
                  setIframeKey((k) => k + 1);
                }}
                className="h-7 px-2.5 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] font-semibold inline-flex items-center gap-1 hover:border-[var(--dhr-accent)] cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Reload</span>
              </button>
            </div>
          </div>

          <div
            ref={canvasBoxRef}
            className="p-3 bg-[var(--dhr-canvas)]/80 overflow-auto flex justify-center min-h-[700px] max-h-[calc(100vh-180px)]"
          >
            <div
              style={{
                width: `${Math.round(logicalFrameWidth * computedScale)}px`,
                height: `${Math.round(680 * computedScale)}px`,
              }}
              className="relative shrink-0"
            >
              <iframe
                key={iframeKey}
                ref={iframeRef}
                src={previewSrc}
                onLoad={() => {
                  postLiveSyncToIframe(draft, visualDraft);
                  iframeRef.current?.contentWindow?.postMessage(
                    { type: 'DHR_VISUAL_BREAKPOINT_SYNC', breakpoint: viewport },
                    window.location.origin
                  );
                }}
                title="DHR Bazar Visual Website Customizer Preview"
                sandbox="allow-scripts allow-same-origin allow-forms"
                style={{
                  width: `${logicalFrameWidth}px`,
                  height: '680px',
                  transform: `scale(${computedScale})`,
                  transformOrigin: 'top left',
                }}
                className="rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] shadow-sm"
              />
            </div>
          </div>
        </div>

        {/* PANEL 3 (RIGHT): ELEMENT INSPECTOR & SECTION/BRAND/THEME SETTINGS */}
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-3 space-y-3 sticky top-3 max-h-[calc(100vh-120px)] flex flex-col">
          {/* Mode Toggle: Element Properties vs Section & Global */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--dhr-surface)] text-[11px] font-bold shrink-0">
            <button
              type="button"
              onClick={() => setRightMode('element')}
              className={`h-8 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                rightMode === 'element'
                  ? 'bg-[var(--dhr-card)] text-[var(--dhr-ink)] shadow-xs'
                  : 'text-[var(--dhr-muted)]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Element Style</span>
            </button>
            <button
              type="button"
              onClick={() => setRightMode('section')}
              className={`h-8 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                rightMode === 'section'
                  ? 'bg-[var(--dhr-card)] text-[var(--dhr-ink)] shadow-xs'
                  : 'text-[var(--dhr-muted)]'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Section &amp; Brand</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto pr-0.5">
            {rightMode === 'element' ? (
              selectedVisualTarget ? (
                <VisualElementInspector
                  target={selectedVisualTarget}
                  breakpoint={viewport}
                  override={activeOverride}
                  customElement={activeCustomElement}
                  copiedStyle={copiedStyle}
                  onUpdateStyle={updateSelectedElementStyle}
                  onUpdateMeta={(patch) => {
                    const key = selectedVisualTarget.key;
                    commitVisualOverrides((prev) => {
                      if (selectedVisualTarget.isCustom) {
                        return {
                          ...prev,
                          addedElements: prev.addedElements.map((c) => {
                            if (c.id !== key) return c;
                            return {
                              ...c,
                              textEn: patch.textEn !== undefined ? patch.textEn : c.textEn,
                              textBn: patch.textBn !== undefined ? patch.textBn : c.textBn,
                              imageUrl: patch.imageUrl !== undefined ? patch.imageUrl : c.imageUrl,
                              linkHref: patch.linkHref !== undefined ? patch.linkHref : c.linkHref,
                              pagePath: patch.pageScope !== undefined ? patch.pageScope : c.pagePath,
                              positionMode:
                                patch.positionMode !== undefined
                                  ? patch.positionMode
                                  : c.positionMode,
                              locked: patch.locked !== undefined ? patch.locked : c.locked,
                              hidden: patch.hidden !== undefined ? patch.hidden : c.hidden,
                            };
                          }),
                        };
                      }
                      const existing = prev.elements[key] || {
                        selector: selectedVisualTarget.selector,
                        pageScope: selectedVisualTarget.pageScope || previewPath,
                        label: selectedVisualTarget.label,
                        tagName: selectedVisualTarget.tagName,
                        styles: {},
                      };
                      return {
                        ...prev,
                        elements: {
                          ...prev.elements,
                          [key]: {
                            ...existing,
                            textEn: patch.textEn !== undefined ? patch.textEn : existing.textEn,
                            textBn: patch.textBn !== undefined ? patch.textBn : existing.textBn,
                            imageUrl:
                              patch.imageUrl !== undefined ? patch.imageUrl : existing.imageUrl,
                            linkHref:
                              patch.linkHref !== undefined ? patch.linkHref : existing.linkHref,
                            pageScope:
                              patch.pageScope !== undefined ? patch.pageScope : existing.pageScope,
                            locked: patch.locked !== undefined ? patch.locked : existing.locked,
                            hidden: patch.hidden !== undefined ? patch.hidden : existing.hidden,
                          },
                        },
                      };
                    });
                  }}
                  onDuplicateCustom={
                    selectedVisualTarget.isCustom
                      ? () => {
                          const src = currentVisualOverrides.addedElements.find(
                            (c) => c.id === selectedVisualTarget.key
                          );
                          if (!src) return;
                          const copyId = sanitizeVisId(`custom-${src.type}-${Date.now()}`);
                          const clone: VisualCustomElement = {
                            ...src,
                            id: copyId,
                            label: `${src.label} (Copy)`,
                            styles: {
                              ...src.styles,
                              [viewport]: {
                                ...(src.styles?.[viewport] || {}),
                                offsetX: ((src.styles?.[viewport]?.offsetX as number) || 0) + 18,
                                offsetY: ((src.styles?.[viewport]?.offsetY as number) || 0) + 18,
                              },
                            },
                          };
                          commitVisualOverrides((prev) => ({
                            ...prev,
                            addedElements: [...prev.addedElements, clone],
                          }));
                          setSelectedVisualTarget({ ...selectedVisualTarget, key: copyId, label: clone.label });
                        }
                      : undefined
                  }
                  onDeleteOrHide={() => {
                    if (selectedVisualTarget.isProtectedBusiness) return;
                    const key = selectedVisualTarget.key;
                    if (selectedVisualTarget.isCustom) {
                      commitVisualOverrides((prev) => ({
                        ...prev,
                        addedElements: prev.addedElements.filter((c) => c.id !== key),
                      }));
                      setSelectedVisualTarget(null);
                      setRightMode('section');
                    } else {
                      const currentlyHidden = Boolean(activeOverride?.hidden);
                      commitVisualOverrides((prev) => {
                        const existing = prev.elements[key] || {
                          selector: selectedVisualTarget.selector,
                          pageScope: selectedVisualTarget.pageScope || previewPath,
                          label: selectedVisualTarget.label,
                          tagName: selectedVisualTarget.tagName,
                          styles: {},
                        };
                        return {
                          ...prev,
                          elements: {
                            ...prev.elements,
                            [key]: { ...existing, hidden: !currentlyHidden },
                          },
                        };
                      });
                    }
                  }}
                  onResetElement={() => {
                    const key = selectedVisualTarget.key;
                    commitVisualOverrides((prev) => {
                      if (selectedVisualTarget.isCustom) {
                        return {
                          ...prev,
                          addedElements: prev.addedElements.map((c) =>
                            c.id === key ? { ...c, styles: {}, hidden: false, locked: false } : c
                          ),
                        };
                      }
                      const nextMap = { ...prev.elements };
                      delete nextMap[key];
                      return { ...prev, elements: nextMap };
                    });
                    showToast('Element overrides reset to default.', 'info');
                  }}
                  onCopyStyle={(style) => {
                    setCopiedStyle({ ...style });
                    showToast('Style properties copied!', 'info');
                  }}
                  onPasteStyle={() => {
                    if (!copiedStyle) return;
                    updateSelectedElementStyle(copiedStyle);
                    showToast('Copied style applied!', 'success');
                  }}
                  onShowToast={showToast}
                />
              ) : (
                <div className="p-5 text-center space-y-2.5 text-xs text-[var(--dhr-muted)]">
                  <MousePointerClick className="w-8 h-8 mx-auto text-[var(--dhr-accent)] opacity-80" />
                  <p className="font-semibold text-[var(--dhr-ink)]">
                    Click any element on the canvas
                  </p>
                  <p className="leading-relaxed">
                    Select any heading, paragraph, button, image, card, or header/footer item on the
                    preview canvas to inspect typography, spacing, colors, gradients, shadows, and
                    animations for <strong className="capitalize">{viewport}</strong> view.
                  </p>
                </div>
              )
            ) : (
              /* SECTION & BRAND/THEME SETTINGS (Preserved Original Inspector Tabs) */
              <div className="space-y-4">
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

                <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--dhr-surface)] text-[10px] font-bold">
                  {[
                    { key: 'content', label: 'টেক্সট', icon: Type },
                    { key: 'style', label: 'রঙ', icon: Palette },
                    { key: 'brand', label: 'ব্র্যান্ড', icon: Sliders },
                    { key: 'motion', label: 'থিম', icon: Sparkles },
                  ].map((t) => {
                    const Icon = t.icon;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setInspectorTab(t.key as typeof inspectorTab)}
                        className={`min-h-[32px] px-1 rounded-lg inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                          inspectorTab === t.key
                            ? 'bg-[var(--dhr-card)] text-[var(--dhr-ink)] shadow-xs'
                            : 'text-[var(--dhr-muted)]'
                        }`}
                      >
                        <Icon className="w-3 h-3 shrink-0" />
                        <span className="truncate">{t.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* TAB 1: টেক্সট ও ছবি */}
                {inspectorTab === 'content' && selectedSection && (
                  <div className="space-y-3 text-xs">
                    <div className="font-bold text-[var(--dhr-accent)]">
                      সম্পাদনা: {selectedSection.titleBn || selectedSection.titleEn}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-semibold mb-1">সেকশন (বাংলা)</label>
                        <input
                          value={selectedSection.titleBn}
                          onChange={(e) => updateSelectedSection({ titleBn: e.target.value })}
                          className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">Heading (EN)</label>
                        <input
                          value={selectedSection.titleEn}
                          onChange={(e) => updateSelectedSection({ titleEn: e.target.value })}
                          className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                        />
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[var(--dhr-border)]">
                      <input
                        value={selectedSection.settings?.customEyebrowBn || ''}
                        onChange={(e) => updateSelectedSettings({ customEyebrowBn: e.target.value })}
                        placeholder="ছোট উপ-শিরোনাম (বাংলা)"
                        className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                      />
                      <input
                        value={selectedSection.settings?.customEyebrowEn || ''}
                        onChange={(e) => updateSelectedSettings({ customEyebrowEn: e.target.value })}
                        placeholder="Eyebrow Text (EN)"
                        className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                      />
                      <input
                        value={selectedSection.settings?.customHeadingBn || ''}
                        onChange={(e) => updateSelectedSettings({ customHeadingBn: e.target.value })}
                        placeholder="মূল শিরোনাম (বাংলা)"
                        className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                      />
                      <input
                        value={selectedSection.settings?.customHeadingEn || ''}
                        onChange={(e) => updateSelectedSettings({ customHeadingEn: e.target.value })}
                        placeholder="Custom Heading (EN)"
                        className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                      />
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
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          value={selectedSection.settings?.customCtaTextBn || ''}
                          onChange={(e) =>
                            updateSelectedSettings({ customCtaTextBn: e.target.value })
                          }
                          placeholder="বাটন (বাংলা)"
                          className="h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                        />
                        <input
                          value={selectedSection.settings?.customCtaTextEn || ''}
                          onChange={(e) =>
                            updateSelectedSettings({ customCtaTextEn: e.target.value })
                          }
                          placeholder="Button (EN)"
                          className="h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                        />
                      </div>
                      <input
                        value={selectedSection.settings?.customCtaLink || ''}
                        onChange={(e) => updateSelectedSettings({ customCtaLink: e.target.value })}
                        placeholder="CTA Link (/shop)"
                        className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                      />
                      <div className="flex items-center gap-1.5">
                        <input
                          value={selectedSection.settings?.customImageUrl || ''}
                          onChange={(e) => updateSelectedSettings({ customImageUrl: e.target.value })}
                          placeholder="Image URL"
                          className="flex-1 h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                        />
                        <label className="px-2.5 h-8 rounded-lg bg-[var(--dhr-surface)] border border-[var(--dhr-border)] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0">
                          {uploadingCustomImg ? (
                            <ActionButtonLoader />
                          ) : (
                            <Upload className="w-3.5 h-3.5" />
                          )}
                          <span>{uploadingCustomImg ? 'আপলোড...' : 'আপলোড'}</span>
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

                    {selectedSection.type === 'hero' && (
                      <div className="space-y-2 pt-2 border-t border-[var(--dhr-border)]">
                        <div>
                          <label className="block font-medium mb-1">
                            Desktop Height ({selectedSection.settings?.heroDesktopHeightPx || 400}px)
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
                            Mobile Height ({selectedSection.settings?.heroMobileHeightPx || 215}px)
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
                    )}

                    {(selectedSection.type === 'productCollection' ||
                      selectedSection.type === 'quickDeal') && (
                      <div className="space-y-2 pt-2 border-t border-[var(--dhr-border)]">
                        {selectedSection.type === 'productCollection' && (
                          <div className="grid grid-cols-2 gap-1.5">
                            <select
                              value={selectedSection.settings?.collectionSource || 'featured'}
                              onChange={(e) =>
                                updateSelectedSettings({
                                  collectionSource: e.target.value as NonNullable<
                                    BuilderSectionBlock['settings']
                                  >['collectionSource'],
                                })
                              }
                              className="h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                            >
                              <option value="featured">Featured</option>
                              <option value="newArrivals">New Arrivals</option>
                              <option value="bestSellers">Best Sellers</option>
                              <option value="specialOffers">Special Offers</option>
                              <option value="category">Category</option>
                              <option value="all">All Products</option>
                            </select>
                            <select
                              value={selectedSection.settings?.cardLayout || 'grid'}
                              onChange={(e) =>
                                updateSelectedSettings({
                                  cardLayout: e.target.value as 'grid' | 'carousel',
                                })
                              }
                              className="h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                            >
                              <option value="grid">Grid</option>
                              <option value="carousel">Carousel</option>
                            </select>
                          </div>
                        )}
                        {selectedSection.settings?.collectionSource === 'category' && (
                          <select
                            value={selectedSection.settings?.categoryId || ''}
                            onChange={(e) => updateSelectedSettings({ categoryId: e.target.value })}
                            className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                          >
                            <option value="">Select Category</option>
                            {categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.nameBn} ({c.nameEn})
                              </option>
                            ))}
                          </select>
                        )}
                        <input
                          type="number"
                          min={2}
                          max={24}
                          value={selectedSection.settings?.itemLimit || 8}
                          onChange={(e) =>
                            updateSelectedSettings({ itemLimit: Number(e.target.value) })
                          }
                          className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2: স্টাইল ও রঙ */}
                {inspectorTab === 'style' && selectedSection && (
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold">Section Colors &amp; Spacing</span>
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
                        Reset
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { key: 'bgColor', label: 'Background', def: '#FFFDF8' },
                        { key: 'textColor', label: 'Text', def: '#1F1A16' },
                        { key: 'buttonBgColor', label: 'Button BG', def: '#7A4E2D' },
                        { key: 'buttonTextColor', label: 'Button Text', def: '#FFFDF8' },
                        { key: 'borderColor', label: 'Border', def: '#E5DEC9' },
                      ].map((c) => {
                        const val =
                          (selectedSection.settings as Record<string, string | undefined>)?.[c.key] ||
                          c.def;
                        return (
                          <label key={c.key} className="space-y-1 font-semibold cursor-pointer">
                            <span className="block text-[10px]">{c.label}</span>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="color"
                                value={val}
                                onChange={(e) =>
                                  updateSelectedSettings({ [c.key]: e.target.value })
                                }
                                className="w-7 h-7 rounded border border-[var(--dhr-border)] cursor-pointer"
                              />
                              <span className="font-mono-tabular text-[10px] text-[var(--dhr-muted)]">
                                {val}
                              </span>
                            </div>
                          </label>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--dhr-border)]">
                      <div>
                        <label className="block font-semibold mb-1 text-[10px]">Alignment</label>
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
                          className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                        >
                          <option value="">Default</option>
                          <option value="left">Left</option>
                          <option value="center">Center</option>
                          <option value="right">Right</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold mb-1 text-[10px]">Radius (px)</label>
                        <input
                          type="number"
                          min={0}
                          max={48}
                          value={selectedSection.settings?.borderRadiusPx ?? ''}
                          placeholder="Auto"
                          onChange={(e) =>
                            updateSelectedSettings({
                              borderRadiusPx:
                                e.target.value !== '' ? Number(e.target.value) : undefined,
                            })
                          }
                          className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[var(--dhr-border)] space-y-1.5">
                      <div className="font-semibold text-[10px] text-[var(--dhr-muted)]">
                        Section Elements Visibility
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { key: 'eyebrow', label: 'Eyebrow' },
                          { key: 'heading', label: 'Heading' },
                          { key: 'body', label: 'Body' },
                          { key: 'cta', label: 'CTA' },
                          { key: 'image', label: 'Image' },
                          { key: 'trustStrip', label: 'Trust' },
                        ].map((el) => {
                          const isHidden = (selectedSection.settings?.hiddenElements || []).includes(
                            el.key
                          );
                          return (
                            <label
                              key={el.key}
                              className={`px-2 py-1 rounded-lg border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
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

                {/* TAB 3: ব্র্যান্ড, হেডার, থিম ও ফুটার */}
                {inspectorTab === 'brand' && (
                  <div className="space-y-3 text-xs">
                    <div className="p-2.5 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] space-y-2">
                      <div className="font-bold text-[11px]">Brand Name &amp; Logo</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          value={effectiveWebsite.storeNameBn}
                          onChange={(e) =>
                            commitVisual({
                              ...visualDraft,
                              website: { ...effectiveWebsite, storeNameBn: e.target.value },
                            })
                          }
                          placeholder="স্টোর নাম (বাংলা)"
                          className="h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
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
                          className="h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                        />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          value={effectiveLogo.desktopLogoUrl}
                          onChange={(e) =>
                            commitVisual({
                              ...visualDraft,
                              logo: { ...effectiveLogo, desktopLogoUrl: e.target.value },
                            })
                          }
                          placeholder="Logo URL"
                          className="flex-1 h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                        />
                        <label className="px-2 h-8 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0">
                          {uploadingLogo ? (
                            <ActionButtonLoader />
                          ) : (
                            <Upload className="w-3 h-3" />
                          )}
                          <span>{uploadingLogo ? '...' : 'Upload'}</span>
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
                    </div>

                    <div className="p-2.5 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[11px]">Announcement Bar</span>
                        <label className="inline-flex items-center gap-1 cursor-pointer">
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
                          <span>Show</span>
                        </label>
                      </div>
                      <input
                        value={effectiveAnnouncement.textBn || ''}
                        onChange={(e) =>
                          commitVisual({
                            ...visualDraft,
                            announcement: { ...effectiveAnnouncement, textBn: e.target.value },
                          })
                        }
                        placeholder="Announcement (BN)"
                        className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                      />
                      <input
                        value={effectiveAnnouncement.textEn || ''}
                        onChange={(e) =>
                          commitVisual({
                            ...visualDraft,
                            announcement: { ...effectiveAnnouncement, textEn: e.target.value },
                          })
                        }
                        placeholder="Announcement (EN)"
                        className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                      />
                    </div>

                    <div className="p-2.5 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] space-y-2">
                      <div className="font-bold text-[11px]">Theme Presets &amp; Colors</div>
                      <div className="flex flex-wrap gap-1">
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
                            className="px-2 py-1 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/15"
                              style={{ background: preset.accentColor }}
                            />
                            <span>{preset.nameEn}</span>
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { key: 'canvasColor', label: 'Canvas' },
                          { key: 'accentColor', label: 'Accent' },
                          { key: 'textColor', label: 'Text' },
                        ].map((tc) => (
                          <label key={tc.key} className="space-y-1 cursor-pointer">
                            <span className="block text-[10px]">{tc.label}</span>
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
                              className="w-full h-7 rounded border border-[var(--dhr-border)] cursor-pointer"
                            />
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] space-y-2">
                      <div className="font-bold text-[11px]">Footer &amp; Columns</div>
                      <textarea
                        rows={2}
                        value={effectiveFooter.bioBn}
                        onChange={(e) =>
                          commitVisual({
                            ...visualDraft,
                            footer: { ...effectiveFooter, bioBn: e.target.value },
                          })
                        }
                        placeholder="Footer Bio (BN)"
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
                        placeholder="Copyright"
                        className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const nextCol: BuilderFooterColumn = {
                            id: `fcol-${Date.now()}`,
                            titleEn: 'Explore',
                            titleBn: 'আরও দেখুন',
                            links: [
                              { id: `fl-${Date.now()}`, labelEn: 'Shop', labelBn: 'শপ', path: '/shop' },
                            ],
                          };
                          commitDraft({
                            ...draft,
                            footerColumns: [...(draft.footerColumns || []), nextCol],
                          });
                        }}
                        className="w-full py-1.5 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] font-semibold text-[11px] cursor-pointer"
                      >
                        + Add Footer Column
                      </button>
                      {(draft.footerColumns || []).map((col, cIdx) => (
                        <div
                          key={col.id}
                          className="p-2 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] space-y-1.5"
                        >
                          <div className="flex items-center gap-1.5">
                            <input
                              value={col.titleBn || col.titleEn}
                              onChange={(e) => {
                                const cols = [...draft.footerColumns];
                                cols[cIdx] = {
                                  ...col,
                                  titleBn: e.target.value,
                                  titleEn: e.target.value,
                                };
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
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                          {col.links.map((lk, lIdx) => (
                            <div key={lk.id} className="grid grid-cols-12 gap-1 items-center">
                              <input
                                value={lk.labelBn || lk.labelEn}
                                onChange={(e) => {
                                  const cols = [...draft.footerColumns];
                                  const links = [...col.links];
                                  links[lIdx] = {
                                    ...lk,
                                    labelBn: e.target.value,
                                    labelEn: e.target.value,
                                  };
                                  cols[cIdx] = { ...col, links };
                                  commitDraft({ ...draft, footerColumns: cols });
                                }}
                                className="col-span-5 h-7 px-1.5 rounded border border-[var(--dhr-border)]"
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
                                className="col-span-6 h-7 px-1.5 rounded border border-[var(--dhr-border)] font-mono-tabular"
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
                  <div className="space-y-3 text-xs">
                    {selectedSection && (
                      <div className="p-2.5 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] space-y-2">
                        <div className="font-bold text-[11px]">
                          Section Motion ({selectedSection.titleEn})
                        </div>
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
                          className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                        >
                          <option value="">Global Default</option>
                          <option value="fade-up">Fade Up</option>
                          <option value="fade-in">Fade In</option>
                          <option value="slide-left">Slide Left</option>
                          <option value="zoom-subtle">Subtle Zoom</option>
                          <option value="none">None</option>
                        </select>
                      </div>
                    )}

                    <div className="space-y-2.5">
                      <div className="font-bold text-[11px]">Global Design Tokens</div>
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
                        className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                      >
                        <option value="editorial">Editorial Display + Sans</option>
                        <option value="modern">Modern Clean Sans</option>
                        <option value="classic">Classic Serif</option>
                      </select>

                      <div className="grid grid-cols-2 gap-2">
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
                          className="h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                        >
                          <option value="sharp">Sharp (8px)</option>
                          <option value="rounded">Rounded (16px)</option>
                          <option value="pill">Soft Pill (24px)</option>
                        </select>
                        <select
                          value={draft.design.sectionSpacing}
                          onChange={(e) =>
                            commitDraft({
                              ...draft,
                              design: {
                                ...draft.design,
                                sectionSpacing: e.target
                                  .value as BuilderDesignTokens['sectionSpacing'],
                              },
                            })
                          }
                          className="h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                        >
                          <option value="compact">Compact</option>
                          <option value="balanced">Balanced</option>
                          <option value="airy">Airy</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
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
                  প্রকাশ করার সাথে সাথে আপনার নতুন ডিজাইন, এলিমেন্ট স্টাইল, টেক্সট ও সেকশনগুলো সব
                  ক্রেতার জন্য লাইভ হয়ে যাবে। পূর্বের অবস্থা ইতিহাসে নিরাপদ থাকবে।
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[var(--dhr-surface)] text-[11px] text-[var(--dhr-muted)]">
              <AlertCircle className="w-4 h-4 text-[var(--dhr-accent)] shrink-0" />
              <span>পণ্য, মূল্য, অর্ডার এবং ক্রেতার অ্যাকাউন্ট সম্পূর্ণ অপরিবর্তিত থাকবে।</span>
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
                className="min-h-[40px] px-4 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {publishing && <ActionButtonLoader />}
                <span>{publishing ? 'প্রকাশ হচ্ছে...' : 'নিশ্চিত প্রকাশ করুন'}</span>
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
                এখনও কোনো প্রকাশিত সংস্করণ সেভ হয়নি। Publish বাটনে ক্লিক করলে এখানে স্ন্যাপশট
                সংরক্ষণ হবে।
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
                      onClick={() => void handleRestoreVersion(ver)}
                      className="px-3 py-1.5 rounded-lg bg-[var(--dhr-surface)] hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)] font-semibold cursor-pointer"
                    >
                      Restore to Draft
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
