import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  History,
  Layout,
  Monitor,
  Plus,
  Redo2,
  RefreshCw,
  Rocket,
  RotateCcw,
  Save,
  Smartphone,
  Tablet,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_BUILDER_CONFIG } from '../../data/initialData';
import {
  saveBuilderPublishWithHistory,
  saveSettingsSectionAdmin,
  uploadProductMedia,
} from '../../services/firestoreService';
import {
  BuilderConfig,
  BuilderDesignTokens,
  BuilderFooterColumn,
  BuilderHistoryEntry,
  BuilderSectionBlock,
  BuilderSectionType,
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

export const AdminWebsiteBuilderPanel: React.FC<AdminWebsiteBuilderPanelProps> = ({
  onDirtyChange,
}) => {
  const { settings, categories, adminAccount, lang, showToast } = useStore();

  const initialConfig = settings.builderDraft || settings.builderPublished || DEFAULT_BUILDER_CONFIG;
  const [draft, setDraft] = useState<BuilderConfig>(initialConfig);
  const [undoStack, setUndoStack] = useState<BuilderConfig[]>([]);
  const [redoStack, setRedoStack] = useState<BuilderConfig[]>([]);
  const [selectedId, setSelectedId] = useState<string>(
    initialConfig.sections[0]?.id || 'sec-hero'
  );
  const [rightTab, setRightTab] = useState<'section' | 'footer' | 'design'>('section');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [iframeKey, setIframeKey] = useState(1);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [uploadingCustomImg, setUploadingCustomImg] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    const incoming = settings.builderDraft || settings.builderPublished || DEFAULT_BUILDER_CONFIG;
    setDraft(incoming);
    onDirtyChange?.(false);
  }, [settings.builderDraft, settings.builderPublished, onDirtyChange]);

  // Listen to section clicks from preview iframe
  useEffect(() => {
    const onMsg = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'DHR_BUILDER_SELECT_SECTION' && event.data.sectionId) {
        setSelectedId(event.data.sectionId);
        setRightTab('section');
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const notifyPreviewHighlight = (sectionId: string) => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'DHR_BUILDER_HIGHLIGHT', sectionId },
      window.location.origin
    );
  };

  const commitDraft = (next: BuilderConfig) => {
    setUndoStack((prev) => [...prev.slice(-29), draft]);
    setRedoStack([]);
    setDraft(next);
    onDirtyChange?.(true);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, draft]);
    setDraft(prev);
    onDirtyChange?.(true);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, draft]);
    setDraft(next);
    onDirtyChange?.(true);
  };

  const sortedSections = [...draft.sections].sort((a, b) => a.order - b.order);
  const selectedSection =
    sortedSections.find((s) => s.id === selectedId) || sortedSections[0] || null;

  const updateSectionsOrder = (reordered: BuilderSectionBlock[]) => {
    const normalized = reordered.map((sec, idx) => ({ ...sec, order: idx + 1 }));
    commitDraft({ ...draft, sections: normalized });
  };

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
    setRightTab('section');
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

  const updateSelectedSection = (patch: Partial<BuilderSectionBlock>) => {
    if (!selectedSection) return;
    commitDraft({
      ...draft,
      sections: draft.sections.map((s) =>
        s.id === selectedSection.id ? { ...s, ...patch } : s
      ),
    });
  };

  const handleSaveDraft = async () => {
    setSavingDraft(true);
    try {
      const stamped: BuilderConfig = { ...draft, updatedAtIso: new Date().toISOString() };
      await saveSettingsSectionAdmin('builderDraft', stamped);
      onDirtyChange?.(false);
      setIframeKey((k) => k + 1);
      showToast('Builder draft saved & preview refreshed!', 'success');
    } finally {
      setSavingDraft(false);
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      await saveBuilderPublishWithHistory(
        draft,
        settings.builderHistory,
        adminAccount?.name || 'Super Admin',
        `Published (${new Date().toLocaleTimeString()})`
      );
      onDirtyChange?.(false);
      setIframeKey((k) => k + 1);
      showToast('Website layout published live & snapshot saved to history!', 'success');
    } finally {
      setPublishing(false);
    }
  };

  const handleDiscardDraft = async () => {
    const live = settings.builderPublished || DEFAULT_BUILDER_CONFIG;
    commitDraft(live);
    await saveSettingsSectionAdmin('builderDraft', live);
    onDirtyChange?.(false);
    setIframeKey((k) => k + 1);
    showToast('Draft reverted to currently published layout', 'info');
  };

  const handleRestoreVersion = async (entry: BuilderHistoryEntry) => {
    commitDraft(entry.config);
    await saveSettingsSectionAdmin('builderDraft', entry.config);
    onDirtyChange?.(false);
    setHistoryModalOpen(false);
    setIframeKey((k) => k + 1);
    showToast(`Restored "${entry.label}" into Draft! Click Publish to push live.`, 'success');
  };

  const handleCustomImageUpload = async (file?: File) => {
    if (!file || !selectedSection) return;
    setUploadingCustomImg(true);
    try {
      const url = await uploadProductMedia(file, 'banners');
      updateSelectedSection({
        settings: { ...(selectedSection.settings || {}), customImageUrl: url },
      });
      showToast('Custom block image uploaded!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setUploadingCustomImg(false);
    }
  };

  const frameWidth =
    viewport === 'mobile' ? '390px' : viewport === 'tablet' ? '768px' : '100%';
  const previewSrc = `/?storefrontPreview=1&builderPreview=draft&previewLang=${lang}&highlightSection=${encodeURIComponent(
    selectedId
  )}`;

  const historyVersions = settings.builderHistory?.versions || [];

  return (
    <div className="space-y-4">
      {/* Builder Top Toolbar */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Layout className="w-5 h-5 text-[var(--dhr-accent)]" />
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold leading-tight">
              Drag-and-Drop Website Builder
            </h2>
            <p className="text-[11px] text-[var(--dhr-muted)]">
              Edit draft safely, preview on Mobile/Tablet/Desktop, or restore previous published versions.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title="Undo"
            className="h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title="Redo"
            className="h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setHistoryModalOpen(true)}
            className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span>History ({historyVersions.length})</span>
          </button>

          <button
            type="button"
            onClick={handleDiscardDraft}
            className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Discard Draft</span>
          </button>

          <button
            type="button"
            disabled={savingDraft}
            onClick={handleSaveDraft}
            className="h-9 px-3.5 rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--dhr-accent)] cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingDraft ? 'Saving...' : 'Save Draft'}</span>
          </button>

          <button
            type="button"
            disabled={publishing}
            onClick={handlePublish}
            className="h-9 px-4 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer disabled:opacity-50"
          >
            <Rocket className="w-3.5 h-3.5" />
            <span>{publishing ? 'Publishing...' : 'Publish Live'}</span>
          </button>
        </div>
      </div>

      {/* Builder Split Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: Draggable Section Stack + Add Section */}
        <div className="xl:col-span-4 space-y-4">
          <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--dhr-muted)]">
                Homepage Sections (Drag to Reorder)
              </span>
            </div>

            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {sortedSections.map((sec, idx) => {
                const selected = sec.id === selectedSection?.id;
                return (
                  <div
                    key={sec.id}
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
                      setRightTab('section');
                      notifyPreviewHighlight(sec.id);
                    }}
                    className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[var(--dhr-surface)] border-[var(--dhr-accent)]'
                        : 'bg-[var(--dhr-canvas)] border-[var(--dhr-border)] hover:border-[var(--dhr-accent)]/50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <GripVertical className="w-3.5 h-3.5 text-[var(--dhr-muted)] shrink-0 cursor-grab" />
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{sec.titleEn}</div>
                        <div className="text-[10px] text-[var(--dhr-muted)] uppercase">
                          {sec.type}
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => moveSection(idx, -1)}
                        className="p-1 rounded hover:bg-[var(--dhr-card)] cursor-pointer"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, 1)}
                        className="p-1 rounded hover:bg-[var(--dhr-card)] cursor-pointer"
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
                        className={`p-1 rounded cursor-pointer ${
                          sec.enabled ? 'text-emerald-700' : 'text-[var(--dhr-muted)]'
                        }`}
                        title="Toggle Visibility"
                      >
                        {sec.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateSection(sec)}
                        className="p-1 rounded hover:bg-[var(--dhr-card)] cursor-pointer"
                        title="Duplicate"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      {sortedSections.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateSectionsOrder(sortedSections.filter((s) => s.id !== sec.id))
                          }
                          className="p-1 rounded text-red-600 hover:bg-red-50 cursor-pointer"
                          title="Delete Section"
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
              <div className="flex flex-wrap gap-1.5">
                {SECTION_CATALOG.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => addSection(item.type)}
                    className="px-2.5 py-1.5 rounded-lg bg-[var(--dhr-surface)] hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{item.labelEn}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Inspector Tabs: Section | Footer | Design Tokens */}
          <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-4">
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--dhr-surface)] text-xs font-semibold">
              {[
                { key: 'section', label: 'Section' },
                { key: 'footer', label: 'Footer Cols' },
                { key: 'design', label: 'Design' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setRightTab(t.key as typeof rightTab)}
                  className={`py-1.5 rounded-lg cursor-pointer ${
                    rightTab === t.key
                      ? 'bg-[var(--dhr-card)] text-[var(--dhr-ink)] shadow-xs'
                      : 'text-[var(--dhr-muted)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {rightTab === 'section' && selectedSection && (
              <div className="space-y-3 text-xs">
                <div className="font-bold text-[var(--dhr-accent)]">
                  Editing: {selectedSection.type}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold mb-1">Heading (EN)</label>
                    <input
                      value={selectedSection.titleEn}
                      onChange={(e) => updateSelectedSection({ titleEn: e.target.value })}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">শিরোনাম (বাংলা)</label>
                    <input
                      value={selectedSection.titleBn}
                      onChange={(e) => updateSelectedSection({ titleBn: e.target.value })}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    />
                  </div>
                </div>

                {selectedSection.type === 'hero' && (
                  <div className="space-y-2.5 pt-2 border-t border-[var(--dhr-border)]">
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
                          updateSelectedSection({
                            settings: {
                              ...(selectedSection.settings || {}),
                              heroDesktopHeightPx: Number(e.target.value),
                            },
                          })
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
                          updateSelectedSection({
                            settings: {
                              ...(selectedSection.settings || {}),
                              heroMobileHeightPx: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-[var(--dhr-accent)]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-medium mb-1">Text Alignment</label>
                        <select
                          value={selectedSection.settings?.heroAlignment || 'left'}
                          onChange={(e) =>
                            updateSelectedSection({
                              settings: {
                                ...(selectedSection.settings || {}),
                                heroAlignment: e.target.value as 'left' | 'center',
                              },
                            })
                          }
                          className="w-full h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                        >
                          <option value="left">Left Editorial</option>
                          <option value="center">Centered</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium mb-1">
                          Scrim ({Math.round((selectedSection.settings?.heroOverlayOpacity ?? 0.72) * 100)}%)
                        </label>
                        <input
                          type="range"
                          min={0.15}
                          max={0.92}
                          step={0.05}
                          value={selectedSection.settings?.heroOverlayOpacity ?? 0.72}
                          onChange={(e) =>
                            updateSelectedSection({
                              settings: {
                                ...(selectedSection.settings || {}),
                                heroOverlayOpacity: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full accent-[var(--dhr-accent)] mt-2"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {(selectedSection.type === 'productCollection' ||
                  selectedSection.type === 'quickDeal') && (
                  <div className="space-y-2.5 pt-2 border-t border-[var(--dhr-border)]">
                    {selectedSection.type === 'productCollection' && (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block font-medium mb-1">Product Source</label>
                          <select
                            value={selectedSection.settings?.collectionSource || 'featured'}
                            onChange={(e) =>
                              updateSelectedSection({
                                settings: {
                                  ...(selectedSection.settings || {}),
                                  collectionSource: e.target.value as NonNullable<
                                    BuilderSectionBlock['settings']
                                  >['collectionSource'],
                                },
                              })
                            }
                            className="w-full h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                          >
                            <option value="featured">Featured</option>
                            <option value="newArrivals">New Arrivals</option>
                            <option value="bestSellers">Best Sellers</option>
                            <option value="specialOffers">Special Offers</option>
                            <option value="category">Specific Category</option>
                            <option value="all">All Published</option>
                          </select>
                        </div>
                        <div>
                          <label className="block font-medium mb-1">Layout</label>
                          <select
                            value={selectedSection.settings?.cardLayout || 'grid'}
                            onChange={(e) =>
                              updateSelectedSection({
                                settings: {
                                  ...(selectedSection.settings || {}),
                                  cardLayout: e.target.value as 'grid' | 'carousel',
                                },
                              })
                            }
                            className="w-full h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                          >
                            <option value="grid">Responsive Grid</option>
                            <option value="carousel">Horizontal Carousel</option>
                          </select>
                        </div>
                      </div>
                    )}
                    {selectedSection.settings?.collectionSource === 'category' && (
                      <div>
                        <label className="block font-medium mb-1">Category</label>
                        <select
                          value={selectedSection.settings?.categoryId || ''}
                          onChange={(e) =>
                            updateSelectedSection({
                              settings: {
                                ...(selectedSection.settings || {}),
                                categoryId: e.target.value,
                              },
                            })
                          }
                          className="w-full h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                        >
                          <option value="">Select Category</option>
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.nameEn}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="block font-medium mb-1">Max Products to Display</label>
                      <input
                        type="number"
                        min={2}
                        max={24}
                        value={selectedSection.settings?.itemLimit || 8}
                        onChange={(e) =>
                          updateSelectedSection({
                            settings: {
                              ...(selectedSection.settings || {}),
                              itemLimit: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                      />
                    </div>
                  </div>
                )}

                {selectedSection.type === 'customBlock' && (
                  <div className="space-y-2.5 pt-2 border-t border-[var(--dhr-border)]">
                    <input
                      value={selectedSection.settings?.customHeadingEn || ''}
                      onChange={(e) =>
                        updateSelectedSection({
                          settings: {
                            ...(selectedSection.settings || {}),
                            customHeadingEn: e.target.value,
                          },
                        })
                      }
                      placeholder="Custom Heading (EN)"
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    />
                    <input
                      value={selectedSection.settings?.customHeadingBn || ''}
                      onChange={(e) =>
                        updateSelectedSection({
                          settings: {
                            ...(selectedSection.settings || {}),
                            customHeadingBn: e.target.value,
                          },
                        })
                      }
                      placeholder="কাস্টম শিরোনাম (বাংলা)"
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    />
                    <textarea
                      rows={2}
                      value={selectedSection.settings?.customBodyEn || ''}
                      onChange={(e) =>
                        updateSelectedSection({
                          settings: {
                            ...(selectedSection.settings || {}),
                            customBodyEn: e.target.value,
                          },
                        })
                      }
                      placeholder="Body text (EN)"
                      className="w-full p-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    />
                    <textarea
                      rows={2}
                      value={selectedSection.settings?.customBodyBn || ''}
                      onChange={(e) =>
                        updateSelectedSection({
                          settings: {
                            ...(selectedSection.settings || {}),
                            customBodyBn: e.target.value,
                          },
                        })
                      }
                      placeholder="বিস্তারিত লেখা (বাংলা)"
                      className="w-full p-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        value={selectedSection.settings?.customImageUrl || ''}
                        onChange={(e) =>
                          updateSelectedSection({
                            settings: {
                              ...(selectedSection.settings || {}),
                              customImageUrl: e.target.value,
                            },
                          })
                        }
                        placeholder="Image URL"
                        className="flex-1 h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                      />
                      <label className="px-2.5 h-9 rounded-lg bg-[var(--dhr-surface)] border border-[var(--dhr-border)] font-semibold inline-flex items-center gap-1 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingCustomImg ? '...' : 'Upload'}</span>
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
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        value={selectedSection.settings?.customCtaTextEn || ''}
                        onChange={(e) =>
                          updateSelectedSection({
                            settings: {
                              ...(selectedSection.settings || {}),
                              customCtaTextEn: e.target.value,
                            },
                          })
                        }
                        placeholder="Button EN"
                        className="h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                      />
                      <input
                        value={selectedSection.settings?.customCtaTextBn || ''}
                        onChange={(e) =>
                          updateSelectedSection({
                            settings: {
                              ...(selectedSection.settings || {}),
                              customCtaTextBn: e.target.value,
                            },
                          })
                        }
                        placeholder="বাটন বাংলা"
                        className="h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                      />
                      <input
                        value={selectedSection.settings?.customCtaLink || ''}
                        onChange={(e) =>
                          updateSelectedSection({
                            settings: {
                              ...(selectedSection.settings || {}),
                              customCtaLink: e.target.value,
                            },
                          })
                        }
                        placeholder="/shop"
                        className="h-9 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {rightTab === 'footer' && (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold">Footer Link Columns</span>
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
                    className="px-2.5 py-1 rounded-lg bg-[var(--dhr-surface)] font-semibold cursor-pointer"
                  >
                    + Add Column
                  </button>
                </div>
                {(draft.footerColumns || []).map((col, cIdx) => (
                  <div
                    key={col.id}
                    className="p-3 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        value={col.titleEn}
                        onChange={(e) => {
                          const cols = [...draft.footerColumns];
                          cols[cIdx] = { ...col, titleEn: e.target.value };
                          commitDraft({ ...draft, footerColumns: cols });
                        }}
                        className="flex-1 h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)] font-semibold"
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
                      <div key={lk.id} className="grid grid-cols-12 gap-1.5 items-center">
                        <input
                          value={lk.labelEn}
                          onChange={(e) => {
                            const cols = [...draft.footerColumns];
                            const links = [...col.links];
                            links[lIdx] = { ...lk, labelEn: e.target.value };
                            cols[cIdx] = { ...col, links };
                            commitDraft({ ...draft, footerColumns: cols });
                          }}
                          placeholder="Label"
                          className="col-span-5 h-7 px-2 rounded border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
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
                          placeholder="/path"
                          className="col-span-6 h-7 px-2 rounded border border-[var(--dhr-border)] bg-[var(--dhr-card)] font-mono-tabular"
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
                    <button
                      type="button"
                      onClick={() => {
                        const cols = [...draft.footerColumns];
                        cols[cIdx] = {
                          ...col,
                          links: [
                            ...col.links,
                            { id: `fl-${Date.now()}`, labelEn: 'New Link', labelBn: 'লিংক', path: '/shop' },
                          ],
                        };
                        commitDraft({ ...draft, footerColumns: cols });
                      }}
                      className="text-[11px] font-semibold text-[var(--dhr-accent)] cursor-pointer"
                    >
                      + Add Link
                    </button>
                  </div>
                ))}
              </div>
            )}

            {rightTab === 'design' && (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold mb-1">Typography System</label>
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
                    <option value="editorial">Editorial Display + Sans</option>
                    <option value="modern">Modern Clean Sans</option>
                    <option value="classic">Classic Serif</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Corner Radius</label>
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
                    <option value="sharp">Sharp (8px)</option>
                    <option value="rounded">Rounded (16px)</option>
                    <option value="pill">Soft Pill (24px)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Section Rhythm Spacing</label>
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
                    <option value="compact">Compact</option>
                    <option value="balanced">Balanced</option>
                    <option value="airy">Airy Editorial</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Live Storefront Canvas Iframe */}
        <div className="xl:col-span-8 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 bg-[var(--dhr-surface)] border-b border-[var(--dhr-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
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
                    className={`px-2.5 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer ${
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

            <button
              type="button"
              onClick={handleSaveDraft}
              className="px-3 py-1.5 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] font-semibold inline-flex items-center gap-1.5 hover:border-[var(--dhr-accent)] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync &amp; Refresh Draft Preview</span>
            </button>
          </div>

          <div className="p-3 bg-[var(--dhr-canvas)]/70 flex justify-center overflow-x-auto">
            <iframe
              key={iframeKey}
              ref={iframeRef}
              src={previewSrc}
              title="DHR Bazar Visual Builder Preview"
              sandbox="allow-scripts allow-same-origin allow-forms"
              style={{ width: frameWidth }}
              className="h-[680px] rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] shadow-sm transition-all duration-300"
            />
          </div>
        </div>
      </div>

      {/* Version History Modal */}
      {historyModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] rounded-2xl max-w-lg w-full p-5 space-y-4 max-h-[82vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--dhr-border)] pb-3">
              <h3 className="font-display text-base font-bold flex items-center gap-2">
                <History className="w-4 h-4 text-[var(--dhr-accent)]" />
                <span>Published Version History</span>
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
                No published snapshots saved yet. Click &quot;Publish Live&quot; to record a restore point.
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
                        By {ver.savedBy} · {new Date(ver.savedAtIso).toLocaleString()} ·{' '}
                        {ver.config.sections.length} sections
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreVersion(ver)}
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
