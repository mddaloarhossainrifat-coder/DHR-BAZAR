import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Lock,
  Move,
  Palette,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Type,
  Unlock,
  Upload,
} from 'lucide-react';
import { ActionButtonLoader } from '../../components/BrandedLoader';
import { uploadProductMedia } from '../../services/firestoreService';
import {
  VisualBreakpointKey,
  VisualCustomElement,
  VisualElementOverride,
  VisualElementStyleProps,
} from '../../types';
import { clampVisualNumber } from '../../utils/visualCustomizerUtils';

export interface SelectedVisualTargetInfo {
  key: string;
  selector: string;
  label: string;
  tagName: string;
  pageScope: string;
  isCustom: boolean;
  isImage: boolean;
  isLinkOrButton: boolean;
  isTextEditable: boolean;
  isProtectedBusiness: boolean;
  textSample?: string;
  imageUrlSample?: string;
  linkHrefSample?: string;
}

interface VisualElementInspectorProps {
  target: SelectedVisualTargetInfo;
  breakpoint: VisualBreakpointKey;
  override?: VisualElementOverride;
  customElement?: VisualCustomElement;
  copiedStyle: VisualElementStyleProps | null;
  onUpdateStyle: (patch: Partial<VisualElementStyleProps>) => void;
  onUpdateMeta: (patch: {
    textEn?: string;
    textBn?: string;
    imageUrl?: string;
    linkHref?: string;
    pageScope?: string;
    positionMode?: 'flow' | 'floating';
    locked?: boolean;
    hidden?: boolean;
  }) => void;
  onDuplicateCustom?: () => void;
  onDeleteOrHide: () => void;
  onResetElement: () => void;
  onCopyStyle: (style: VisualElementStyleProps) => void;
  onPasteStyle: () => void;
  onShowToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const GRADIENT_PRESETS = [
  { label: 'None', value: '' },
  { label: 'Warm Cream', value: 'linear-gradient(135deg, #FFFDF8 0%, #F3EBDD 100%)' },
  { label: 'Espresso', value: 'linear-gradient(135deg, #3A2518 0%, #7A4E2D 100%)' },
  { label: 'Gold Dusk', value: 'linear-gradient(135deg, #F6E5C0 0%, #D9B06A 100%)' },
  { label: 'Midnight', value: 'linear-gradient(135deg, #101622 0%, #24324D 100%)' },
];

export const VisualElementInspector: React.FC<VisualElementInspectorProps> = ({
  target,
  breakpoint,
  override,
  customElement,
  copiedStyle,
  onUpdateStyle,
  onUpdateMeta,
  onDuplicateCustom,
  onDeleteOrHide,
  onResetElement,
  onCopyStyle,
  onPasteStyle,
  onShowToast,
}) => {
  const [subTab, setSubTab] = useState<'content' | 'typography' | 'layout' | 'effects'>('content');
  const [uploadingImg, setUploadingImg] = useState(false);

  const isCustom = Boolean(customElement);
  const locked = isCustom ? Boolean(customElement?.locked) : Boolean(override?.locked);
  const hidden = isCustom ? Boolean(customElement?.hidden) : Boolean(override?.hidden);
  const activeStyle: VisualElementStyleProps =
    (isCustom ? customElement?.styles?.[breakpoint] : override?.styles?.[breakpoint]) || {};

  const currentScope = isCustom
    ? customElement?.pagePath || '/'
    : override?.pageScope || target.pageScope || '/';

  const handleImageFileUpload = async (file?: File) => {
    if (!file) return;
    setUploadingImg(true);
    try {
      const url = await uploadProductMedia(file, 'banners');
      onUpdateMeta({ imageUrl: url });
      onShowToast('Image uploaded to draft!', 'success');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Image upload failed', 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  return (
    <div className="space-y-3 text-xs">
      {/* Header & Quick Actions */}
      <div className="p-2.5 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-bold text-[var(--dhr-ink)] truncate">
              {isCustom ? customElement?.label : override?.label || target.label}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-[var(--dhr-muted)]">
              <span className="px-1.5 py-0.5 rounded bg-[var(--dhr-card)] border border-[var(--dhr-border)] uppercase font-semibold">
                {target.tagName}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-[var(--dhr-accent)]/15 text-[var(--dhr-accent)] font-semibold capitalize">
                Editing: {breakpoint}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onResetElement}
            title="Reset all overrides for this element"
            className="px-2 py-1 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)] hover:bg-red-50 hover:text-red-700 text-[10px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>

        {target.isProtectedBusiness && (
          <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-medium">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>Protected pricing/checkout node: styling allowed, data &amp; deletion locked.</span>
          </div>
        )}

        {/* Quick Element Toolbar */}
        <div className="flex flex-wrap items-center gap-1 pt-1">
          <button
            type="button"
            onClick={() => onUpdateStyle({ zIndex: (activeStyle.zIndex ?? 1) + 1 })}
            disabled={locked}
            title="Bring Forward"
            className="px-2 py-1 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] hover:border-[var(--dhr-accent)] disabled:opacity-40 inline-flex items-center gap-1 text-[10px] font-semibold cursor-pointer"
          >
            <ArrowUp className="w-3 h-3" />
            <span>Front</span>
          </button>
          <button
            type="button"
            onClick={() => onUpdateStyle({ zIndex: Math.max(-5, (activeStyle.zIndex ?? 1) - 1) })}
            disabled={locked}
            title="Send Backward"
            className="px-2 py-1 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] hover:border-[var(--dhr-accent)] disabled:opacity-40 inline-flex items-center gap-1 text-[10px] font-semibold cursor-pointer"
          >
            <ArrowDown className="w-3 h-3" />
            <span>Back</span>
          </button>

          {isCustom && onDuplicateCustom && (
            <button
              type="button"
              onClick={onDuplicateCustom}
              title="Duplicate Element"
              className="px-2 py-1 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] hover:border-[var(--dhr-accent)] inline-flex items-center gap-1 text-[10px] font-semibold cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              <span>Duplicate</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onUpdateMeta({ locked: !locked })}
            className={`px-2 py-1 rounded-lg border inline-flex items-center gap-1 text-[10px] font-semibold cursor-pointer ${
              locked
                ? 'bg-amber-100 border-amber-300 text-amber-900'
                : 'bg-[var(--dhr-card)] border-[var(--dhr-border)]'
            }`}
          >
            {locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
            <span>{locked ? 'Locked' : 'Lock'}</span>
          </button>

          {!target.isProtectedBusiness && (
            <button
              type="button"
              onClick={onDeleteOrHide}
              className="px-2 py-1 rounded-lg border border-red-200 bg-red-50/70 text-red-700 hover:bg-red-100 inline-flex items-center gap-1 text-[10px] font-semibold cursor-pointer"
            >
              {isCustom ? (
                <>
                  <Trash2 className="w-3 h-3" />
                  <span>Delete</span>
                </>
              ) : hidden ? (
                <>
                  <Eye className="w-3 h-3" />
                  <span>Show</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3 h-3" />
                  <span>Hide</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => onCopyStyle(activeStyle)}
            title="Copy style properties"
            className="px-2 py-1 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] hover:border-[var(--dhr-accent)] inline-flex items-center gap-1 text-[10px] font-semibold cursor-pointer"
          >
            <ClipboardCopy className="w-3 h-3" />
          </button>
          {copiedStyle && (
            <button
              type="button"
              disabled={locked}
              onClick={onPasteStyle}
              title="Paste copied style"
              className="px-2 py-1 rounded-lg bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] inline-flex items-center gap-1 text-[10px] font-semibold cursor-pointer disabled:opacity-40"
            >
              <ClipboardPaste className="w-3 h-3" />
              <span>Paste</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--dhr-surface)] text-[10px] font-bold">
        {[
          { id: 'content', label: 'Content', icon: Layers },
          { id: 'typography', label: 'Type', icon: Type },
          { id: 'layout', label: 'Layout', icon: Move },
          { id: 'effects', label: 'Effects', icon: Sparkles },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as typeof subTab)}
              className={`min-h-[32px] rounded-lg inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                subTab === tab.id
                  ? 'bg-[var(--dhr-card)] text-[var(--dhr-ink)] shadow-xs'
                  : 'text-[var(--dhr-muted)]'
              }`}
            >
              <Icon className="w-3 h-3" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SUBTAB 1: Content & Media */}
      {subTab === 'content' && (
        <div className="space-y-3">
          {/* Scope & Mode */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold mb-1 text-[11px]">Page Scope</label>
              <select
                value={currentScope}
                disabled={locked}
                onChange={(e) => onUpdateMeta({ pageScope: e.target.value })}
                className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
              >
                <option value={target.pageScope || '/'}>Current Page ({target.pageScope || '/'})</option>
                <option value="global">Global (All Pages)</option>
              </select>
            </div>
            {isCustom && (
              <div>
                <label className="block font-semibold mb-1 text-[11px]">Placement</label>
                <select
                  value={customElement?.positionMode || 'flow'}
                  disabled={locked}
                  onChange={(e) =>
                    onUpdateMeta({ positionMode: e.target.value as 'flow' | 'floating' })
                  }
                  className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                >
                  <option value="flow">Flow (In Section)</option>
                  <option value="floating">Floating (Free X/Y)</option>
                </select>
              </div>
            )}
          </div>

          {/* Safe Text Editing */}
          {(isCustom || target.isTextEditable) && !target.isProtectedBusiness && (
            <div className="space-y-2 pt-2 border-t border-[var(--dhr-border)]">
              <div>
                <label className="block font-semibold mb-1 text-[11px]">Text (English)</label>
                <textarea
                  rows={2}
                  disabled={locked}
                  value={(isCustom ? customElement?.textEn : override?.textEn) ?? ''}
                  placeholder={target.textSample || 'Leave blank to keep original text'}
                  onChange={(e) => onUpdateMeta({ textEn: e.target.value })}
                  className="w-full p-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-[11px]">Text (Bangla)</label>
                <textarea
                  rows={2}
                  disabled={locked}
                  value={(isCustom ? customElement?.textBn : override?.textBn) ?? ''}
                  placeholder="বাংলা টেক্সট (ঐচ্ছিক)"
                  onChange={(e) => onUpdateMeta({ textBn: e.target.value })}
                  className="w-full p-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                />
              </div>
            </div>
          )}

          {/* Safe Link Href */}
          {(target.isLinkOrButton || customElement?.type === 'button') &&
            !target.isProtectedBusiness && (
              <div className="pt-2 border-t border-[var(--dhr-border)]">
                <label className="block font-semibold mb-1 text-[11px]">
                  Destination URL / Route
                </label>
                <input
                  disabled={locked}
                  value={
                    (isCustom ? customElement?.linkHref : override?.linkHref) ??
                    target.linkHrefSample ??
                    ''
                  }
                  placeholder="/shop or https://..."
                  onChange={(e) => onUpdateMeta({ linkHref: e.target.value })}
                  className="w-full h-8 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] font-mono-tabular"
                />
              </div>
            )}

          {/* Safe Image Media */}
          {(target.isImage || customElement?.type === 'image') && (
            <div className="space-y-2 pt-2 border-t border-[var(--dhr-border)]">
              <div className="font-semibold text-[11px] flex items-center gap-1">
                <ImageIcon className="w-3.5 h-3.5 text-[var(--dhr-accent)]" />
                <span>Image Source &amp; Fit</span>
              </div>
              <input
                disabled={locked}
                value={
                  (isCustom ? customElement?.imageUrl : override?.imageUrl) ??
                  target.imageUrlSample ??
                  ''
                }
                placeholder="https://..."
                onChange={(e) => onUpdateMeta({ imageUrl: e.target.value })}
                className="w-full h-8 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
              />
              <div className="flex items-center gap-2">
                <label className="flex-1 h-8 px-2.5 rounded-lg bg-[var(--dhr-surface)] border border-[var(--dhr-border)] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-[var(--dhr-accent)]">
                  {uploadingImg ? (
                    <ActionButtonLoader />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{uploadingImg ? 'Uploading...' : 'Upload Image'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={locked || uploadingImg}
                    className="hidden"
                    onChange={(e) => {
                      void handleImageFileUpload(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
                <select
                  disabled={locked}
                  value={activeStyle.objectFit || ''}
                  onChange={(e) =>
                    onUpdateStyle({
                      objectFit: (e.target.value || undefined) as VisualElementStyleProps['objectFit'],
                    })
                  }
                  className="h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                >
                  <option value="">Fit: Default</option>
                  <option value="cover">Cover</option>
                  <option value="contain">Contain</option>
                  <option value="fill">Stretch</option>
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: Typography */}
      {subTab === 'typography' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold mb-1 text-[11px]">Font Family</label>
              <select
                disabled={locked}
                value={activeStyle.fontFamily || 'inherit'}
                onChange={(e) =>
                  onUpdateStyle({
                    fontFamily: e.target.value as VisualElementStyleProps['fontFamily'],
                  })
                }
                className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
              >
                <option value="inherit">Theme Default</option>
                <option value="editorial">Editorial Serif</option>
                <option value="modern">Modern Sans</option>
                <option value="classic">Classic Serif</option>
                <option value="mono">Monospace</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1 text-[11px]">Weight</label>
              <select
                disabled={locked}
                value={activeStyle.fontWeight || ''}
                onChange={(e) =>
                  onUpdateStyle({
                    fontWeight: (e.target.value || undefined) as VisualElementStyleProps['fontWeight'],
                  })
                }
                className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
              >
                <option value="">Default</option>
                <option value="300">Light (300)</option>
                <option value="400">Regular (400)</option>
                <option value="500">Medium (500)</option>
                <option value="600">SemiBold (600)</option>
                <option value="700">Bold (700)</option>
                <option value="800">ExtraBold (800)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-semibold mb-1 text-[11px]">Size (px)</label>
              <input
                type="number"
                min={9}
                max={128}
                disabled={locked}
                value={activeStyle.fontSizePx ?? ''}
                placeholder="Auto"
                onChange={(e) =>
                  onUpdateStyle({ fontSizePx: clampVisualNumber(e.target.value, 9, 128) })
                }
                className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-[11px]">Line H.</label>
              <input
                type="number"
                step={0.1}
                min={0.8}
                max={3}
                disabled={locked}
                value={activeStyle.lineHeight ?? ''}
                placeholder="Auto"
                onChange={(e) =>
                  onUpdateStyle({
                    lineHeight: e.target.value === '' ? null : Number(e.target.value),
                  })
                }
                className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-[11px]">Tracking (em)</label>
              <input
                type="number"
                step={0.01}
                min={-0.1}
                max={0.5}
                disabled={locked}
                value={activeStyle.letterSpacingEm ?? ''}
                placeholder="0"
                onChange={(e) =>
                  onUpdateStyle({
                    letterSpacingEm: e.target.value === '' ? null : Number(e.target.value),
                  })
                }
                className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold mb-1 text-[11px]">Alignment</label>
              <select
                disabled={locked}
                value={activeStyle.textAlign || ''}
                onChange={(e) =>
                  onUpdateStyle({
                    textAlign: (e.target.value || undefined) as VisualElementStyleProps['textAlign'],
                  })
                }
                className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
              >
                <option value="">Default</option>
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
                <option value="justify">Justify</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1 text-[11px]">Text Color</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  disabled={locked}
                  value={activeStyle.color || '#1F1A16'}
                  onChange={(e) => onUpdateStyle({ color: e.target.value })}
                  className="w-8 h-8 rounded border border-[var(--dhr-border)] cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  disabled={locked}
                  value={activeStyle.color || ''}
                  placeholder="Default"
                  onChange={(e) => onUpdateStyle({ color: e.target.value })}
                  className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] font-mono-tabular"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 3: Layout, Position, Background & Borders */}
      {subTab === 'layout' && (
        <div className="space-y-3">
          {/* Position Offset X / Y & Size W / H */}
          <div className="grid grid-cols-4 gap-1.5">
            <div>
              <label className="block font-semibold mb-1 text-[10px]">Move X</label>
              <input
                type="number"
                disabled={locked}
                value={activeStyle.offsetX ?? 0}
                onChange={(e) =>
                  onUpdateStyle({ offsetX: clampVisualNumber(e.target.value, -1200, 1200) ?? 0 })
                }
                className="w-full h-8 px-1.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-[10px]">Move Y</label>
              <input
                type="number"
                disabled={locked}
                value={activeStyle.offsetY ?? 0}
                onChange={(e) =>
                  onUpdateStyle({ offsetY: clampVisualNumber(e.target.value, -1200, 1200) ?? 0 })
                }
                className="w-full h-8 px-1.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-[10px]">Width px</label>
              <input
                type="number"
                disabled={locked}
                value={activeStyle.widthPx ?? ''}
                placeholder="Auto"
                onChange={(e) =>
                  onUpdateStyle({ widthPx: clampVisualNumber(e.target.value, 8, 2400) })
                }
                className="w-full h-8 px-1.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-[10px]">Height px</label>
              <input
                type="number"
                disabled={locked}
                value={activeStyle.heightPx ?? ''}
                placeholder="Auto"
                onChange={(e) =>
                  onUpdateStyle({ heightPx: clampVisualNumber(e.target.value, 4, 2400) })
                }
                className="w-full h-8 px-1.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
              />
            </div>
          </div>

          {/* Padding & Margin */}
          <div className="space-y-2 pt-2 border-t border-[var(--dhr-border)]">
            <div className="font-semibold text-[11px]">Padding (T / R / B / L px)</div>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { k: 'paddingTopPx', ph: 'T' },
                  { k: 'paddingRightPx', ph: 'R' },
                  { k: 'paddingBottomPx', ph: 'B' },
                  { k: 'paddingLeftPx', ph: 'L' },
                ] as const
              ).map((item) => (
                <input
                  key={item.k}
                  type="number"
                  min={0}
                  max={200}
                  disabled={locked}
                  placeholder={item.ph}
                  value={activeStyle[item.k] ?? ''}
                  onChange={(e) =>
                    onUpdateStyle({ [item.k]: clampVisualNumber(e.target.value, 0, 200) })
                  }
                  className="h-8 px-1.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
                />
              ))}
            </div>

            <div className="font-semibold text-[11px]">Margin (T / R / B / L px)</div>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { k: 'marginTopPx', ph: 'T' },
                  { k: 'marginRightPx', ph: 'R' },
                  { k: 'marginBottomPx', ph: 'B' },
                  { k: 'marginLeftPx', ph: 'L' },
                ] as const
              ).map((item) => (
                <input
                  key={item.k}
                  type="number"
                  min={-240}
                  max={320}
                  disabled={locked}
                  placeholder={item.ph}
                  value={activeStyle[item.k] ?? ''}
                  onChange={(e) =>
                    onUpdateStyle({ [item.k]: clampVisualNumber(e.target.value, -240, 320) })
                  }
                  className="h-8 px-1.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
                />
              ))}
            </div>
          </div>

          {/* Background, Gradient, Radius & Border */}
          <div className="space-y-2 pt-2 border-t border-[var(--dhr-border)]">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold mb-1 text-[11px] flex items-center gap-1">
                  <Palette className="w-3 h-3" />
                  <span>Background</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    disabled={locked}
                    value={activeStyle.backgroundColor || '#FFFDF8'}
                    onChange={(e) => onUpdateStyle({ backgroundColor: e.target.value })}
                    className="w-8 h-8 rounded border border-[var(--dhr-border)] cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    disabled={locked}
                    value={activeStyle.backgroundColor || ''}
                    placeholder="Auto"
                    onChange={(e) => onUpdateStyle({ backgroundColor: e.target.value })}
                    className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] font-mono-tabular"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-[11px]">Gradient Fill</label>
                <select
                  disabled={locked}
                  value={activeStyle.gradientBg || ''}
                  onChange={(e) => onUpdateStyle({ gradientBg: e.target.value })}
                  className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                >
                  {GRADIENT_PRESETS.map((gp) => (
                    <option key={gp.label} value={gp.value}>
                      {gp.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              <div>
                <label className="block font-semibold mb-1 text-[10px]">Radius</label>
                <input
                  type="number"
                  min={0}
                  max={200}
                  disabled={locked}
                  value={activeStyle.borderRadiusPx ?? ''}
                  placeholder="px"
                  onChange={(e) =>
                    onUpdateStyle({ borderRadiusPx: clampVisualNumber(e.target.value, 0, 200) })
                  }
                  className="w-full h-8 px-1.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-[10px]">Border px</label>
                <input
                  type="number"
                  min={0}
                  max={24}
                  disabled={locked}
                  value={activeStyle.borderWidthPx ?? ''}
                  placeholder="0"
                  onChange={(e) =>
                    onUpdateStyle({ borderWidthPx: clampVisualNumber(e.target.value, 0, 24) })
                  }
                  className="w-full h-8 px-1.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-[10px]">Style</label>
                <select
                  disabled={locked}
                  value={activeStyle.borderStyle || ''}
                  onChange={(e) =>
                    onUpdateStyle({
                      borderStyle: (e.target.value || undefined) as VisualElementStyleProps['borderStyle'],
                    })
                  }
                  className="w-full h-8 px-1 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
                >
                  <option value="">Auto</option>
                  <option value="solid">Solid</option>
                  <option value="dashed">Dash</option>
                  <option value="dotted">Dot</option>
                  <option value="none">None</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1 text-[10px]">Border Clr</label>
                <input
                  type="color"
                  disabled={locked}
                  value={activeStyle.borderColor || '#E5DEC9'}
                  onChange={(e) => onUpdateStyle({ borderColor: e.target.value })}
                  className="w-full h-8 rounded border border-[var(--dhr-border)] cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 4: Shadows, Blur, Opacity & Animations */}
      {subTab === 'effects' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold mb-1 text-[11px]">Box Shadow</label>
              <select
                disabled={locked}
                value={activeStyle.boxShadowPreset || ''}
                onChange={(e) =>
                  onUpdateStyle({
                    boxShadowPreset: (e.target.value || undefined) as VisualElementStyleProps['boxShadowPreset'],
                  })
                }
                className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
              >
                <option value="">Default</option>
                <option value="none">None</option>
                <option value="subtle">Subtle Depth</option>
                <option value="medium">Medium Card</option>
                <option value="elevated">Elevated Modal</option>
                <option value="glow">Soft Glow</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1 text-[11px]">Glow / Shadow Tint</label>
              <input
                type="color"
                disabled={locked}
                value={activeStyle.customShadowColor || '#7A4E2D'}
                onChange={(e) => onUpdateStyle({ customShadowColor: e.target.value })}
                className="w-full h-8 rounded border border-[var(--dhr-border)] cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold mb-1 text-[11px]">
                Opacity ({Math.round((activeStyle.opacity ?? 1) * 100)}%)
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                disabled={locked}
                value={activeStyle.opacity ?? 1}
                onChange={(e) => onUpdateStyle({ opacity: Number(e.target.value) })}
                className="w-full accent-[var(--dhr-accent)]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-[11px]">
                Glass Blur ({activeStyle.backdropBlurPx ?? 0}px)
              </label>
              <input
                type="range"
                min={0}
                max={24}
                step={2}
                disabled={locked}
                value={activeStyle.backdropBlurPx ?? 0}
                onChange={(e) => onUpdateStyle({ backdropBlurPx: Number(e.target.value) })}
                className="w-full accent-[var(--dhr-accent)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--dhr-border)]">
            <div>
              <label className="block font-semibold mb-1 text-[11px]">Hover Effect</label>
              <select
                disabled={locked}
                value={activeStyle.hoverEffect || 'none'}
                onChange={(e) =>
                  onUpdateStyle({
                    hoverEffect: e.target.value as VisualElementStyleProps['hoverEffect'],
                  })
                }
                className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
              >
                <option value="none">None</option>
                <option value="lift">Float Lift</option>
                <option value="scale">Subtle Scale</option>
                <option value="glow">Soft Glow</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1 text-[11px]">Entrance Motion</label>
              <select
                disabled={locked}
                value={activeStyle.entranceAnimation || 'none'}
                onChange={(e) =>
                  onUpdateStyle({
                    entranceAnimation: e.target.value as VisualElementStyleProps['entranceAnimation'],
                  })
                }
                className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)]"
              >
                <option value="none">None</option>
                <option value="fade-up">Fade Up</option>
                <option value="fade-in">Fade In</option>
                <option value="zoom-in">Zoom In</option>
                <option value="slide-left">Slide Left</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold mb-1 text-[11px]">Duration (ms)</label>
              <input
                type="number"
                min={80}
                max={1600}
                step={40}
                disabled={locked}
                value={activeStyle.transitionDurationMs ?? 260}
                onChange={(e) =>
                  onUpdateStyle({
                    transitionDurationMs: clampVisualNumber(e.target.value, 80, 1600) ?? 260,
                  })
                }
                className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-[11px]">Z-Index Layer</label>
              <input
                type="number"
                min={-10}
                max={999}
                disabled={locked}
                value={activeStyle.zIndex ?? ''}
                placeholder="Auto"
                onChange={(e) =>
                  onUpdateStyle({ zIndex: clampVisualNumber(e.target.value, -10, 999) })
                }
                className="w-full h-8 px-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] tabular-nums"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
