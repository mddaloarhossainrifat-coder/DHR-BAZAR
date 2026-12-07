import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  EyeOff,
  Lock,
  Move,
  Unlock,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  VisualBreakpointKey,
  VisualCustomElement,
  VisualElementStyleProps,
} from '../types';
import { isValidBannerImageUrl } from '../utils/heroBannerUtils';
import { sanitizeHref, isExternalHref } from '../utils/urlSafety';
import {
  buildSanitizedVisualCss,
  computeDomElementDescriptor,
  elementMatchesRoute,
  findOverrideTargetElement,
  isProtectedBusinessNode,
  sanitizeVisId,
} from '../utils/visualCustomizerUtils';

interface OverlayRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

type ResizeHandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

const HANDLE_CURSORS: Record<ResizeHandleDir, string> = {
  nw: 'nwse-resize',
  n: 'ns-resize',
  ne: 'nesw-resize',
  e: 'ew-resize',
  se: 'nwse-resize',
  s: 'ns-resize',
  sw: 'nesw-resize',
  w: 'ew-resize',
};

function rgbStringToHex(rgb: string): string {
  const m = rgb.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (!m) return '';
  const toHex = (n: string) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
  return `#${toHex(m[1])}${toHex(m[2])}${toHex(m[3])}`;
}

export const VisualCustomizerBridge: React.FC = () => {
  const {
    activeVisualOverrides,
    currentPath,
    lang,
    isCustomerPreview,
    queryParams,
    navigate,
  } = useStore();

  const [editorMode, setEditorMode] = useState<boolean>(
    () => isCustomerPreview && queryParams.get('visualEditorMode') === '1'
  );
  const [activeBreakpoint, setActiveBreakpoint] = useState<VisualBreakpointKey>('desktop');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [hoverRect, setHoverRect] = useState<OverlayRect | null>(null);
  const [hoverLabel, setHoverLabel] = useState<string>('');
  const [selectedRect, setSelectedRect] = useState<OverlayRect | null>(null);
  const [selectedMeta, setSelectedMeta] = useState<{
    isCustom: boolean;
    locked: boolean;
    label: string;
    isProtected: boolean;
  } | null>(null);

  const hoveredElRef = useRef<HTMLElement | null>(null);
  const selectedElRef = useRef<HTMLElement | null>(null);
  const dragSessionRef = useRef<{
    kind: 'move' | 'resize';
    dir?: ResizeHandleDir;
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
    origWidth: number;
    origHeight: number;
    targetEl: HTMLElement;
    key: string;
    isCustom: boolean;
  } | null>(null);

  useEffect(() => {
    const paramOn = isCustomerPreview && queryParams.get('visualEditorMode') === '1';
    setEditorMode(paramOn);
  }, [isCustomerPreview, queryParams]);

  // Listen to parent editor messages (mode switch, highlight element by key/selector, breakpoint hint)
  useEffect(() => {
    if (!isCustomerPreview) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'DHR_VISUAL_MODE_CHANGE') {
        setEditorMode(Boolean(data.enabled));
        if (!data.enabled) {
          setHoverRect(null);
          setSelectedRect(null);
          setSelectedKey(null);
        }
      } else if (data.type === 'DHR_VISUAL_BREAKPOINT_SYNC') {
        const bp = data.breakpoint;
        if (bp === 'desktop' || bp === 'tablet' || bp === 'mobile') {
          setActiveBreakpoint(bp);
        }
      } else if (data.type === 'DHR_VISUAL_HIGHLIGHT_KEY') {
        const targetKey = typeof data.key === 'string' ? data.key : '';
        if (!targetKey) {
          setSelectedKey(null);
          selectedElRef.current = null;
          setSelectedRect(null);
          return;
        }
        const safeId = sanitizeVisId(targetKey);
        let el = document.querySelector<HTMLElement>(`[data-dhr-vis-id="${safeId}"]`);
        if (!el && typeof data.selector === 'string') {
          try {
            el = document.querySelector<HTMLElement>(data.selector);
          } catch {
            el = null;
          }
        }
        if (el) {
          el.setAttribute('data-dhr-vis-id', safeId);
          selectedElRef.current = el;
          setSelectedKey(safeId);
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          window.setTimeout(() => {
            const r = el?.getBoundingClientRect();
            if (r) {
              setSelectedRect({ top: r.top, left: r.left, width: r.width, height: r.height });
            }
          }, 180);
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [isCustomerPreview]);

  // Build sanitized CSS string
  const cssText = useMemo(
    () => buildSanitizedVisualCss(activeVisualOverrides, currentPath, editorMode),
    [activeVisualOverrides, currentPath, editorMode]
  );

  // Sync DOM attributes, safe text/image/link overrides, and cleanup reset targets
  const applyDomOverrides = useCallback(() => {
    const elementsMap = activeVisualOverrides?.elements || {};
    const activeVisIds = new Set<string>();

    (activeVisualOverrides?.addedElements || []).forEach((customEl) => {
      if (elementMatchesRoute(customEl.pagePath, currentPath)) {
        activeVisIds.add(sanitizeVisId(customEl.id));
      }
    });

    Object.entries(elementsMap).forEach(([rawKey, ov]) => {
      if (!ov || !elementMatchesRoute(ov.pageScope, currentPath)) return;
      const safeId = sanitizeVisId(rawKey);
      const target =
        document.querySelector<HTMLElement>(`[data-dhr-vis-id="${safeId}"]`) ||
        findOverrideTargetElement(ov);
      if (!target) return;

      activeVisIds.add(safeId);
      if (target.getAttribute('data-dhr-vis-id') !== safeId) {
        target.setAttribute('data-dhr-vis-id', safeId);
      }

      const isProtected = isProtectedBusinessNode(target);

      // Safe text replacement (never touch protected nodes, never use innerHTML)
      const desiredText = lang === 'bn' ? ov.textBn || ov.textEn : ov.textEn || ov.textBn;
      if (!isProtected && desiredText !== undefined && desiredText !== '') {
        if (!target.hasAttribute('data-dhr-orig-text')) {
          target.setAttribute('data-dhr-orig-text', target.textContent || '');
        }
        if (target.textContent !== desiredText) {
          target.textContent = desiredText;
        }
      } else if (target.hasAttribute('data-dhr-orig-text')) {
        const origText = target.getAttribute('data-dhr-orig-text') || '';
        target.textContent = origText;
        target.removeAttribute('data-dhr-orig-text');
      }

      // Safe image replacement
      if (target.tagName === 'IMG' && ov.imageUrl && isValidBannerImageUrl(ov.imageUrl)) {
        const img = target as HTMLImageElement;
        if (!img.hasAttribute('data-dhr-orig-src')) {
          img.setAttribute('data-dhr-orig-src', img.getAttribute('src') || '');
        }
        if (img.getAttribute('src') !== ov.imageUrl) {
          img.setAttribute('src', ov.imageUrl);
        }
      } else if (target.tagName === 'IMG' && target.hasAttribute('data-dhr-orig-src')) {
        const origSrc = target.getAttribute('data-dhr-orig-src') || '';
        if (origSrc) target.setAttribute('src', origSrc);
        target.removeAttribute('data-dhr-orig-src');
      }

      // Safe link href replacement
      if (target.tagName === 'A' && !isProtected && ov.linkHref) {
        const safeUrl = sanitizeHref(ov.linkHref, '/');
        if (!target.hasAttribute('data-dhr-orig-href')) {
          target.setAttribute('data-dhr-orig-href', target.getAttribute('href') || '/');
        }
        if (target.getAttribute('href') !== safeUrl) {
          target.setAttribute('href', safeUrl);
        }
      } else if (target.tagName === 'A' && target.hasAttribute('data-dhr-orig-href')) {
        const origHref = target.getAttribute('data-dhr-orig-href') || '';
        if (origHref) target.setAttribute('href', origHref);
        target.removeAttribute('data-dhr-orig-href');
      }
    });

    // Clean up stale overrides (e.g. after Reset or Discard)
    document.querySelectorAll<HTMLElement>('[data-dhr-vis-id]').forEach((node) => {
      const id = node.getAttribute('data-dhr-vis-id') || '';
      if (!activeVisIds.has(id) && node !== selectedElRef.current) {
        if (node.hasAttribute('data-dhr-orig-text')) {
          node.textContent = node.getAttribute('data-dhr-orig-text') || '';
          node.removeAttribute('data-dhr-orig-text');
        }
        if (node.hasAttribute('data-dhr-orig-src')) {
          const origSrc = node.getAttribute('data-dhr-orig-src') || '';
          if (origSrc) node.setAttribute('src', origSrc);
          node.removeAttribute('data-dhr-orig-src');
        }
        if (node.hasAttribute('data-dhr-orig-href')) {
          const origHref = node.getAttribute('data-dhr-orig-href') || '';
          if (origHref) node.setAttribute('href', origHref);
          node.removeAttribute('data-dhr-orig-href');
        }
        node.removeAttribute('data-dhr-vis-id');
      }
    });
  }, [activeVisualOverrides, currentPath, lang]);

  useEffect(() => {
    let rafId = 0;
    const scheduleApply = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => applyDomOverrides());
    };
    scheduleApply();

    const observer = new MutationObserver(() => {
      scheduleApply();
    });
    const root = document.getElementById('root') || document.body;
    observer.observe(root, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [applyDomOverrides]);

  // Scan key visible elements on the active page for the Left Panel Layers Tree
  const publishPageScan = useCallback(() => {
    if (!isCustomerPreview || !window.parent || window.parent === window) return;
    const candidates = Array.from(
      document.querySelectorAll<HTMLElement>(
        'header, header a, header button, [data-builder-section], main h1, main h2, main p, main button, main a, main img, footer, footer a, [data-dhr-custom-id]'
      )
    );
    const seen = new Set<string>();
    const items: {
      key: string;
      selector: string;
      label: string;
      tagName: string;
      isCustom: boolean;
      isProtectedBusiness: boolean;
    }[] = [];

    for (const el of candidates) {
      if (items.length >= 60) break;
      if (el.closest('[data-dhr-vis-overlay="true"]')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) continue;
      const desc = computeDomElementDescriptor(el);
      if (seen.has(desc.key)) continue;
      seen.add(desc.key);
      el.setAttribute('data-dhr-vis-id', desc.key);
      items.push({
        key: desc.key,
        selector: desc.selector,
        label: desc.label,
        tagName: desc.tagName,
        isCustom: el.hasAttribute('data-dhr-custom-id'),
        isProtectedBusiness: desc.isProtectedBusiness,
      });
    }

    window.parent.postMessage(
      {
        type: 'DHR_VISUAL_PAGE_SCAN',
        path: currentPath || '/',
        items,
      },
      window.location.origin
    );
  }, [isCustomerPreview, currentPath]);

  useEffect(() => {
    if (!isCustomerPreview) return;
    const t = window.setTimeout(publishPageScan, 350);
    return () => window.clearTimeout(t);
  }, [isCustomerPreview, currentPath, activeVisualOverrides.addedElements.length, publishPageScan]);

  // Update selection overlay rect on scroll/resize/style changes
  const refreshSelectedRect = useCallback(() => {
    if (!editorMode || !selectedElRef.current) {
      setSelectedRect(null);
      return;
    }
    const el = selectedElRef.current;
    if (!document.body.contains(el)) {
      setSelectedRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setSelectedRect({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [editorMode]);

  useEffect(() => {
    if (!editorMode) return;
    refreshSelectedRect();
    const onScrollOrResize = () => refreshSelectedRect();
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    const interval = window.setInterval(refreshSelectedRect, 220);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
      window.clearInterval(interval);
    };
  }, [editorMode, activeVisualOverrides, refreshSelectedRect]);

  // Update selectedMeta whenever selectedKey or overrides change
  useEffect(() => {
    if (!selectedKey) {
      setSelectedMeta(null);
      return;
    }
    const customEl = (activeVisualOverrides?.addedElements || []).find((c) => c.id === selectedKey);
    if (customEl) {
      setSelectedMeta({
        isCustom: true,
        locked: Boolean(customEl.locked),
        label: customEl.label,
        isProtected: false,
      });
      return;
    }
    const existingOv = activeVisualOverrides?.elements?.[selectedKey];
    const el = selectedElRef.current;
    const label = existingOv?.label || (el ? computeDomElementDescriptor(el).label : selectedKey);
    setSelectedMeta({
      isCustom: false,
      locked: Boolean(existingOv?.locked),
      label,
      isProtected: el ? isProtectedBusinessNode(el) : false,
    });
  }, [selectedKey, activeVisualOverrides]);

  // Interactive hover & click-to-select inside preview iframe
  useEffect(() => {
    if (!editorMode || !isCustomerPreview) return;

    const isIgnoredElement = (node: HTMLElement): boolean => {
      if (node.closest('[data-dhr-vis-overlay="true"]')) return true;
      if (node === document.body || node === document.documentElement || node.id === 'root') {
        return true;
      }
      return false;
    };

    const resolveMeaningfulTarget = (rawEl: HTMLElement): HTMLElement => {
      // Unwrap SVG paths / tiny icon children up to their button/link/container
      if (
        rawEl.tagName.toLowerCase() === 'path' ||
        rawEl.tagName.toLowerCase() === 'svg' ||
        rawEl.tagName.toLowerCase() === 'circle' ||
        rawEl.tagName.toLowerCase() === 'rect' ||
        rawEl.tagName.toLowerCase() === 'polygon'
      ) {
        const parentInteractive = rawEl.closest<HTMLElement>('button, a, [data-dhr-custom-id], div');
        if (parentInteractive) return parentInteractive;
      }
      return rawEl;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (dragSessionRef.current) return;
      if (!(e.target instanceof HTMLElement) || isIgnoredElement(e.target)) {
        hoveredElRef.current = null;
        setHoverRect(null);
        return;
      }
      const target = resolveMeaningfulTarget(e.target);
      if (target === hoveredElRef.current) return;
      hoveredElRef.current = target;
      const r = target.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) {
        setHoverRect(null);
        return;
      }
      const desc = computeDomElementDescriptor(target);
      setHoverLabel(desc.label);
      setHoverRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    };

    const onClickCapture = (e: MouseEvent) => {
      if (dragSessionRef.current) return;
      if (!(e.target instanceof HTMLElement) || isIgnoredElement(e.target)) return;

      // Prevent navigation or accidental clicks during Visual Editing
      e.preventDefault();
      e.stopPropagation();

      const target = resolveMeaningfulTarget(e.target);
      const desc = computeDomElementDescriptor(target);
      const safeId = sanitizeVisId(desc.key);
      target.setAttribute('data-dhr-vis-id', safeId);

      selectedElRef.current = target;
      setSelectedKey(safeId);
      const r = target.getBoundingClientRect();
      setSelectedRect({ top: r.top, left: r.left, width: r.width, height: r.height });

      const cs = window.getComputedStyle(target);
      const secEl = target.closest<HTMLElement>('[data-builder-section]');
      const sectionId = secEl?.getAttribute('data-builder-section') || '';

      window.parent?.postMessage(
        {
          type: 'DHR_VISUAL_ELEMENT_SELECTED',
          payload: {
            key: safeId,
            selector: desc.selector,
            label: desc.label,
            tagName: desc.tagName,
            sectionId,
            pageScope: currentPath || '/',
            isCustom: target.hasAttribute('data-dhr-custom-id'),
            isImage: desc.isImage,
            isLinkOrButton: desc.isLinkOrButton,
            isTextEditable: desc.isTextEditable,
            isProtectedBusiness: desc.isProtectedBusiness,
            textSample: (target.textContent || '').trim().slice(0, 240),
            imageUrlSample:
              target.tagName === 'IMG' ? (target as HTMLImageElement).getAttribute('src') || '' : '',
            linkHrefSample:
              target.tagName === 'A' ? (target as HTMLAnchorElement).getAttribute('href') || '' : '',
            computed: {
              fontSizePx: Math.round(parseFloat(cs.fontSize) || 14),
              fontWeight: cs.fontWeight || '400',
              color: rgbStringToHex(cs.color),
              backgroundColor: rgbStringToHex(cs.backgroundColor),
              borderRadiusPx: Math.round(parseFloat(cs.borderRadius) || 0),
              textAlign: (cs.textAlign as VisualElementStyleProps['textAlign']) || 'left',
              widthPx: Math.round(r.width),
              heightPx: Math.round(r.height),
            },
          },
        },
        window.location.origin
      );
    };

    document.addEventListener('mousemove', onMouseMove, true);
    document.addEventListener('click', onClickCapture, true);
    return () => {
      document.removeEventListener('mousemove', onMouseMove, true);
      document.removeEventListener('click', onClickCapture, true);
    };
  }, [editorMode, isCustomerPreview, currentPath]);

  // Direct Drag-to-Move & 8-Point Resize Pointer Handling
  const startTransformDrag = (
    e: React.PointerEvent,
    kind: 'move' | 'resize',
    dir?: ResizeHandleDir
  ) => {
    if (!selectedElRef.current || !selectedKey || selectedMeta?.locked) return;
    e.preventDefault();
    e.stopPropagation();

    const target = selectedElRef.current;
    const isCustom = Boolean(selectedMeta?.isCustom);
    const existingStyles = isCustom
      ? (activeVisualOverrides?.addedElements || []).find((c) => c.id === selectedKey)?.styles?.[
          activeBreakpoint
        ]
      : activeVisualOverrides?.elements?.[selectedKey]?.styles?.[activeBreakpoint];

    const r = target.getBoundingClientRect();
    dragSessionRef.current = {
      kind,
      dir,
      startX: e.clientX,
      startY: e.clientY,
      origOffsetX: existingStyles?.offsetX || 0,
      origOffsetY: existingStyles?.offsetY || 0,
      origWidth: existingStyles?.widthPx || Math.round(r.width),
      origHeight: existingStyles?.heightPx || Math.round(r.height),
      targetEl: target,
      key: selectedKey,
      isCustom,
    };
  };

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const sess = dragSessionRef.current;
      if (!sess) return;
      const dx = Math.round(e.clientX - sess.startX);
      const dy = Math.round(e.clientY - sess.startY);

      if (sess.kind === 'move') {
        const nx = sess.origOffsetX + dx;
        const ny = sess.origOffsetY + dy;
        sess.targetEl.style.transform = `translate3d(${nx}px, ${ny}px, 0)`;
      } else if (sess.kind === 'resize' && sess.dir) {
        let nextW = sess.origWidth;
        let nextH = sess.origHeight;
        let nextX = sess.origOffsetX;
        let nextY = sess.origOffsetY;

        if (sess.dir.includes('e')) nextW = Math.max(24, sess.origWidth + dx);
        if (sess.dir.includes('s')) nextH = Math.max(16, sess.origHeight + dy);
        if (sess.dir.includes('w')) {
          const w = Math.max(24, sess.origWidth - dx);
          nextX = sess.origOffsetX + (sess.origWidth - w);
          nextW = w;
        }
        if (sess.dir.includes('n')) {
          const h = Math.max(16, sess.origHeight - dy);
          nextY = sess.origOffsetY + (sess.origHeight - h);
          nextH = h;
        }
        sess.targetEl.style.width = `${nextW}px`;
        sess.targetEl.style.height = `${nextH}px`;
        sess.targetEl.style.transform = `translate3d(${nextX}px, ${nextY}px, 0)`;
      }
      refreshSelectedRect();
    };

    const onPointerUp = (e: PointerEvent) => {
      const sess = dragSessionRef.current;
      if (!sess) return;
      dragSessionRef.current = null;

      // Clear temporary inline preview styles once committed to store
      sess.targetEl.style.transform = '';
      sess.targetEl.style.width = '';
      sess.targetEl.style.height = '';

      const dx = Math.round(e.clientX - sess.startX);
      const dy = Math.round(e.clientY - sess.startY);
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;

      const patch: Partial<VisualElementStyleProps> = {};
      if (sess.kind === 'move') {
        patch.offsetX = sess.origOffsetX + dx;
        patch.offsetY = sess.origOffsetY + dy;
      } else if (sess.kind === 'resize' && sess.dir) {
        let nextW = sess.origWidth;
        let nextH = sess.origHeight;
        let nextX = sess.origOffsetX;
        let nextY = sess.origOffsetY;
        if (sess.dir.includes('e')) nextW = Math.max(24, sess.origWidth + dx);
        if (sess.dir.includes('s')) nextH = Math.max(16, sess.origHeight + dy);
        if (sess.dir.includes('w')) {
          const w = Math.max(24, sess.origWidth - dx);
          nextX = sess.origOffsetX + (sess.origWidth - w);
          nextW = w;
        }
        if (sess.dir.includes('n')) {
          const h = Math.max(16, sess.origHeight - dy);
          nextY = sess.origOffsetY + (sess.origHeight - h);
          nextH = h;
        }
        patch.widthPx = nextW;
        patch.heightPx = nextH;
        if (nextX !== sess.origOffsetX) patch.offsetX = nextX;
        if (nextY !== sess.origOffsetY) patch.offsetY = nextY;
      }

      window.parent?.postMessage(
        {
          type: 'DHR_VISUAL_ELEMENT_TRANSFORM',
          key: sess.key,
          isCustom: sess.isCustom,
          breakpoint: activeBreakpoint,
          patch,
        },
        window.location.origin
      );
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [activeBreakpoint, refreshSelectedRect]);

  const postQuickAction = (action: 'front' | 'back' | 'duplicate' | 'hide' | 'lock') => {
    if (!selectedKey) return;
    window.parent?.postMessage(
      {
        type: 'DHR_VISUAL_QUICK_ACTION',
        key: selectedKey,
        isCustom: Boolean(selectedMeta?.isCustom),
        breakpoint: activeBreakpoint,
        action,
      },
      window.location.origin
    );
  };

  // Render custom added elements belonging to the active route or global
  const routeCustomElements = useMemo(
    () =>
      (activeVisualOverrides?.addedElements || []).filter((el) =>
        elementMatchesRoute(el.pagePath, currentPath)
      ),
    [activeVisualOverrides?.addedElements, currentPath]
  );

  const flowCustomElements = routeCustomElements.filter((el) => el.positionMode === 'flow');
  const floatingCustomElements = routeCustomElements.filter((el) => el.positionMode === 'floating');

  const renderCustomElement = (item: VisualCustomElement) => {
    const safeId = sanitizeVisId(item.id);
    const labelText = lang === 'bn' ? item.textBn || item.textEn || '' : item.textEn || item.textBn || '';
    const commonAttrs = {
      'data-dhr-custom-id': safeId,
      'data-dhr-vis-id': safeId,
      'data-dhr-label': item.label,
    };

    const floatingWrapperClass =
      item.positionMode === 'floating' ? 'pointer-events-auto' : '';

    if (item.type === 'heading') {
      return (
        <h2
          key={item.id}
          {...commonAttrs}
          className={`font-display text-2xl sm:text-3xl font-bold text-[var(--dhr-ink)] ${floatingWrapperClass}`}
        >
          {labelText || 'Custom Heading'}
        </h2>
      );
    }

    if (item.type === 'text') {
      return (
        <p
          key={item.id}
          {...commonAttrs}
          className={`text-sm sm:text-base leading-relaxed text-[var(--dhr-muted)] ${floatingWrapperClass}`}
        >
          {labelText || 'Editable custom paragraph block.'}
        </p>
      );
    }

    if (item.type === 'button') {
      const safeUrl = sanitizeHref(item.linkHref, '/shop');
      const external = isExternalHref(safeUrl);
      return (
        <a
          key={item.id}
          {...commonAttrs}
          href={safeUrl}
          target={external ? '_blank' : undefined}
          rel={external ? 'noopener noreferrer' : undefined}
          onClick={(e) => {
            if (editorMode) {
              e.preventDefault();
              return;
            }
            if (!external) {
              e.preventDefault();
              navigate(safeUrl);
            }
          }}
          className={`inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-sm font-semibold shadow-sm hover:opacity-95 transition-opacity ${floatingWrapperClass}`}
        >
          {labelText || 'Explore Now'}
        </a>
      );
    }

    if (item.type === 'image') {
      const imgUrl = isValidBannerImageUrl(item.imageUrl)
        ? item.imageUrl!
        : '/brand/dhr-bazar-og.png';
      return (
        <img
          key={item.id}
          {...commonAttrs}
          src={imgUrl}
          alt={item.label || 'Custom visual image'}
          className={`max-w-full w-[320px] h-[200px] object-cover rounded-2xl border border-[var(--dhr-border)] ${floatingWrapperClass}`}
        />
      );
    }

    if (item.type === 'divider') {
      return (
        <hr
          key={item.id}
          {...commonAttrs}
          className={`w-full border-t border-[var(--dhr-border)] my-3 ${floatingWrapperClass}`}
        />
      );
    }

    return (
      <div
        key={item.id}
        {...commonAttrs}
        className={`w-36 h-24 rounded-2xl bg-[var(--dhr-accent)]/15 border border-[var(--dhr-accent)]/30 ${floatingWrapperClass}`}
      />
    );
  };

  return (
    <>
      {cssText && <style id="dhr-visual-customizer-styles">{cssText}</style>}

      {/* Flow custom elements (inserted cleanly inside page flow container) */}
      {flowCustomElements.length > 0 && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-4">
          {flowCustomElements.map(renderCustomElement)}
        </div>
      )}

      {/* Floating custom elements layer */}
      {floatingCustomElements.length > 0 && (
        <div className="pointer-events-none fixed sm:absolute inset-x-0 top-24 z-30 flex flex-col items-start gap-3 px-6">
          {floatingCustomElements.map(renderCustomElement)}
        </div>
      )}

      {/* Interactive Editor Selection + 8-Point Resize Handles Overlay */}
      {editorMode &&
        isCustomerPreview &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-dhr-vis-overlay="true"
            className="fixed inset-0 pointer-events-none z-[9990]"
          >
            {/* Hover Highlight Box */}
            {hoverRect && (
              <div
                data-dhr-vis-overlay="true"
                style={{
                  top: hoverRect.top,
                  left: hoverRect.left,
                  width: hoverRect.width,
                  height: hoverRect.height,
                }}
                className="fixed border border-dashed border-sky-500/80 bg-sky-500/5 transition-all duration-75"
              >
                <span className="absolute -top-5 left-0 px-1.5 py-0.5 rounded bg-sky-600 text-white text-[10px] font-semibold whitespace-nowrap shadow">
                  {hoverLabel}
                </span>
              </div>
            )}

            {/* Active Selection Box + 8 Resize Handles + Quick Floating Actions */}
            {selectedRect && selectedKey && (
              <div
                data-dhr-vis-overlay="true"
                style={{
                  top: selectedRect.top,
                  left: selectedRect.left,
                  width: selectedRect.width,
                  height: selectedRect.height,
                }}
                className={`fixed border-2 ${
                  selectedMeta?.locked ? 'border-amber-500' : 'border-emerald-500'
                } shadow-[0_0_0_1px_rgba(255,255,255,0.85)]`}
              >
                {/* Floating Action Strip */}
                <div
                  data-dhr-vis-overlay="true"
                  className="pointer-events-auto absolute -top-9 left-0 flex items-center gap-1 bg-neutral-900 text-white px-2 py-1 rounded-lg shadow-lg text-[10px] font-semibold whitespace-nowrap"
                >
                  {!selectedMeta?.locked && (
                    <button
                      type="button"
                      onPointerDown={(e) => startTransformDrag(e, 'move')}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 cursor-grab active:cursor-grabbing"
                      title="Drag to move (offset X/Y)"
                    >
                      <Move className="w-3 h-3" />
                      <span>Move</span>
                    </button>
                  )}
                  <span className="max-w-[140px] truncate text-neutral-300 px-1">
                    {selectedMeta?.label || selectedKey}
                  </span>
                  <button
                    type="button"
                    onClick={() => postQuickAction('front')}
                    className="p-1 rounded hover:bg-neutral-700 cursor-pointer"
                    title="Bring to Front"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => postQuickAction('back')}
                    className="p-1 rounded hover:bg-neutral-700 cursor-pointer"
                    title="Send Backward"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  {selectedMeta?.isCustom && (
                    <button
                      type="button"
                      onClick={() => postQuickAction('duplicate')}
                      className="p-1 rounded hover:bg-neutral-700 cursor-pointer"
                      title="Duplicate Element"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  )}
                  {!selectedMeta?.isProtected && (
                    <button
                      type="button"
                      onClick={() => postQuickAction('hide')}
                      className="p-1 rounded hover:bg-red-600/80 cursor-pointer"
                      title={selectedMeta?.isCustom ? 'Delete Element' : 'Hide Element'}
                    >
                      <EyeOff className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => postQuickAction('lock')}
                    className={`p-1 rounded cursor-pointer ${
                      selectedMeta?.locked ? 'bg-amber-600 text-white' : 'hover:bg-neutral-700'
                    }`}
                    title={selectedMeta?.locked ? 'Unlock Element' : 'Lock Position/Size'}
                  >
                    {selectedMeta?.locked ? (
                      <Lock className="w-3 h-3" />
                    ) : (
                      <Unlock className="w-3 h-3" />
                    )}
                  </button>
                </div>

                {/* 8-Point Drag Resize Handles */}
                {!selectedMeta?.locked &&
                  (['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as ResizeHandleDir[]).map((dir) => {
                    const posClass =
                      dir === 'nw'
                        ? '-top-1.5 -left-1.5'
                        : dir === 'n'
                        ? '-top-1.5 left-1/2 -translate-x-1/2'
                        : dir === 'ne'
                        ? '-top-1.5 -right-1.5'
                        : dir === 'e'
                        ? 'top-1/2 -translate-y-1/2 -right-1.5'
                        : dir === 'se'
                        ? '-bottom-1.5 -right-1.5'
                        : dir === 's'
                        ? '-bottom-1.5 left-1/2 -translate-x-1/2'
                        : dir === 'sw'
                        ? '-bottom-1.5 -left-1.5'
                        : 'top-1/2 -translate-y-1/2 -left-1.5';
                    return (
                      <div
                        key={dir}
                        data-dhr-vis-overlay="true"
                        onPointerDown={(e) => startTransformDrag(e, 'resize', dir)}
                        style={{ cursor: HANDLE_CURSORS[dir] }}
                        className={`pointer-events-auto absolute w-3 h-3 rounded-xs bg-white border-2 border-emerald-600 shadow ${posClass}`}
                      />
                    );
                  })}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
