import {
  VisualBreakpointKey,
  VisualCustomElement,
  VisualElementOverride,
  VisualElementStyleProps,
  VisualOverridesConfig,
} from '../types';

export const EMPTY_VISUAL_OVERRIDES: VisualOverridesConfig = {
  elements: {},
  addedElements: [],
};

export function createEmptyVisualOverrides(): VisualOverridesConfig {
  return {
    elements: {},
    addedElements: [],
  };
}

export function sanitizeVisId(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 96);
  return cleaned || 'el';
}

export function sanitizeCssColor(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed === 'transparent') return 'transparent';
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) {
    return trimmed;
  }
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(\s*,\s*(0|1|0?\.\d+))?\s*\)$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function sanitizeCssGradient(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 260) return null;
  const lower = trimmed.toLowerCase();
  if (
    lower.includes(';') ||
    lower.includes('{') ||
    lower.includes('}') ||
    lower.includes('<') ||
    lower.includes('>') ||
    lower.includes('url(') ||
    lower.includes('expression(') ||
    lower.includes('javascript:') ||
    lower.includes('@')
  ) {
    return null;
  }
  if (!/^(linear-gradient|radial-gradient)\([a-zA-Z0-9#(),.%-\s]+\)$/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

function clampNum(val: number | null | undefined, min: number, max: number): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function clampFloat(val: number | null | undefined, min: number, max: number): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  return Math.max(min, Math.min(max, Number(val.toFixed(2))));
}

const FONT_FAMILY_CSS: Record<NonNullable<VisualElementStyleProps['fontFamily']>, string> = {
  inherit: 'inherit',
  editorial: "'Playfair Display', 'Noto Serif Bengali', Georgia, serif",
  modern: "'Plus Jakarta Sans', 'Hind Siliguri', system-ui, sans-serif",
  classic: "Georgia, 'Noto Serif Bengali', serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
};

const VALID_FONT_WEIGHTS = new Set(['300', '400', '500', '600', '700', '800']);
const VALID_TEXT_ALIGNS = new Set(['left', 'center', 'right', 'justify']);
const VALID_BORDER_STYLES = new Set(['solid', 'dashed', 'dotted', 'none']);
const VALID_OBJECT_FITS = new Set(['cover', 'contain', 'fill', 'none']);

function resolveShadowCss(
  preset: VisualElementStyleProps['boxShadowPreset'],
  customColor?: string
): string | null {
  if (!preset) return null;
  const safeGlow = sanitizeCssColor(customColor) || 'rgba(122, 78, 45, 0.36)';
  switch (preset) {
    case 'none':
      return 'none';
    case 'subtle':
      return '0 2px 10px -2px rgba(20, 16, 12, 0.09)';
    case 'medium':
      return '0 10px 26px -6px rgba(20, 16, 12, 0.16)';
    case 'elevated':
      return '0 22px 46px -12px rgba(20, 16, 12, 0.25)';
    case 'glow':
      return `0 0 28px 2px ${safeGlow}`;
    default:
      return null;
  }
}

export function buildElementDeclarations(
  style: VisualElementStyleProps | undefined,
  options?: { isFloatingCustom?: boolean }
): { baseRules: string[]; hoverRules: string[] } {
  const baseRules: string[] = [];
  const hoverRules: string[] = [];
  if (!style) return { baseRules, hoverRules };

  const offsetX = clampNum(style.offsetX, -1200, 1200);
  const offsetY = clampNum(style.offsetY, -1200, 1200);
  const widthPx = clampNum(style.widthPx, 8, 2400);
  const heightPx = clampNum(style.heightPx, 4, 2400);
  const zIndex = clampNum(style.zIndex, -10, 999);

  if (options?.isFloatingCustom) {
    baseRules.push('position: relative !important;');
  } else if (offsetX !== null || offsetY !== null || zIndex !== null) {
    baseRules.push('position: relative !important;');
  }

  if ((offsetX !== null && offsetX !== 0) || (offsetY !== null && offsetY !== 0)) {
    baseRules.push(`transform: translate3d(${offsetX ?? 0}px, ${offsetY ?? 0}px, 0) !important;`);
  }

  if (widthPx !== null) {
    baseRules.push(`width: ${widthPx}px !important;`);
    baseRules.push('max-width: 100% !important;');
  }
  if (heightPx !== null) {
    baseRules.push(`height: ${heightPx}px !important;`);
  }

  const mt = clampNum(style.marginTopPx, -240, 320);
  const mr = clampNum(style.marginRightPx, -240, 320);
  const mb = clampNum(style.marginBottomPx, -240, 320);
  const ml = clampNum(style.marginLeftPx, -240, 320);
  if (mt !== null) baseRules.push(`margin-top: ${mt}px !important;`);
  if (mr !== null) baseRules.push(`margin-right: ${mr}px !important;`);
  if (mb !== null) baseRules.push(`margin-bottom: ${mb}px !important;`);
  if (ml !== null) baseRules.push(`margin-left: ${ml}px !important;`);

  const pt = clampNum(style.paddingTopPx, 0, 200);
  const pr = clampNum(style.paddingRightPx, 0, 200);
  const pb = clampNum(style.paddingBottomPx, 0, 200);
  const pl = clampNum(style.paddingLeftPx, 0, 200);
  if (pt !== null) baseRules.push(`padding-top: ${pt}px !important;`);
  if (pr !== null) baseRules.push(`padding-right: ${pr}px !important;`);
  if (pb !== null) baseRules.push(`padding-bottom: ${pb}px !important;`);
  if (pl !== null) baseRules.push(`padding-left: ${pl}px !important;`);

  if (zIndex !== null) baseRules.push(`z-index: ${zIndex} !important;`);
  if (style.displayMode && style.displayMode !== 'default') {
    if (['block', 'flex', 'inline-flex', 'none'].includes(style.displayMode)) {
      baseRules.push(`display: ${style.displayMode} !important;`);
    }
  }

  if (style.fontFamily && FONT_FAMILY_CSS[style.fontFamily] && style.fontFamily !== 'inherit') {
    baseRules.push(`font-family: ${FONT_FAMILY_CSS[style.fontFamily]} !important;`);
  }
  const fontSize = clampNum(style.fontSizePx, 9, 128);
  if (fontSize !== null) baseRules.push(`font-size: ${fontSize}px !important;`);
  if (style.fontWeight && VALID_FONT_WEIGHTS.has(style.fontWeight)) {
    baseRules.push(`font-weight: ${style.fontWeight} !important;`);
  }
  const lineHeight = clampFloat(style.lineHeight, 0.8, 3);
  if (lineHeight !== null) baseRules.push(`line-height: ${lineHeight} !important;`);
  const letterSpacing = clampFloat(style.letterSpacingEm, -0.1, 0.5);
  if (letterSpacing !== null) baseRules.push(`letter-spacing: ${letterSpacing}em !important;`);
  if (style.textAlign && VALID_TEXT_ALIGNS.has(style.textAlign)) {
    baseRules.push(`text-align: ${style.textAlign} !important;`);
  }

  const color = sanitizeCssColor(style.color);
  if (color) baseRules.push(`color: ${color} !important;`);

  const opacity = clampFloat(style.opacity, 0, 1);
  if (opacity !== null) baseRules.push(`opacity: ${opacity} !important;`);

  const bgColor = sanitizeCssColor(style.backgroundColor);
  if (bgColor) baseRules.push(`background-color: ${bgColor} !important;`);

  const gradient = sanitizeCssGradient(style.gradientBg);
  if (gradient) baseRules.push(`background-image: ${gradient} !important;`);

  const borderWidth = clampNum(style.borderWidthPx, 0, 24);
  if (borderWidth !== null) baseRules.push(`border-width: ${borderWidth}px !important;`);
  if (style.borderStyle && VALID_BORDER_STYLES.has(style.borderStyle)) {
    baseRules.push(`border-style: ${style.borderStyle} !important;`);
  }
  const borderColor = sanitizeCssColor(style.borderColor);
  if (borderColor) baseRules.push(`border-color: ${borderColor} !important;`);

  const radius = clampNum(style.borderRadiusPx, 0, 200);
  if (radius !== null) baseRules.push(`border-radius: ${radius}px !important;`);

  if (style.objectFit && VALID_OBJECT_FITS.has(style.objectFit)) {
    baseRules.push(`object-fit: ${style.objectFit} !important;`);
  }

  const shadow = resolveShadowCss(style.boxShadowPreset, style.customShadowColor);
  if (shadow) baseRules.push(`box-shadow: ${shadow} !important;`);

  const blurPx = clampNum(style.backdropBlurPx, 0, 32);
  if (blurPx !== null && blurPx > 0) {
    baseRules.push(`backdrop-filter: blur(${blurPx}px) !important;`);
    baseRules.push(`-webkit-backdrop-filter: blur(${blurPx}px) !important;`);
  }

  const dur = clampNum(style.transitionDurationMs, 80, 1600) ?? 260;
  if (style.hoverEffect && style.hoverEffect !== 'none') {
    baseRules.push(`transition: transform ${dur}ms ease, box-shadow ${dur}ms ease, opacity ${dur}ms ease !important;`);
    const tx = offsetX ?? 0;
    const ty = offsetY ?? 0;
    if (style.hoverEffect === 'lift') {
      hoverRules.push(`transform: translate3d(${tx}px, ${ty - 4}px, 0) !important;`);
    } else if (style.hoverEffect === 'scale') {
      hoverRules.push(`transform: translate3d(${tx}px, ${ty}px, 0) scale(1.03) !important;`);
    } else if (style.hoverEffect === 'glow') {
      const glowClr = sanitizeCssColor(style.customShadowColor) || 'rgba(122, 78, 45, 0.35)';
      hoverRules.push(`box-shadow: 0 0 24px 3px ${glowClr} !important;`);
    }
  }

  if (style.entranceAnimation && style.entranceAnimation !== 'none') {
    const animNameMap: Record<string, string> = {
      'fade-up': 'dhrVisFadeUp',
      'fade-in': 'dhrVisFadeIn',
      'zoom-in': 'dhrVisZoomIn',
      'slide-left': 'dhrVisSlideLeft',
    };
    const animName = animNameMap[style.entranceAnimation];
    if (animName) {
      baseRules.push(`animation: ${animName} ${dur}ms cubic-bezier(0.22, 1, 0.36, 1) both !important;`);
    }
  }

  return { baseRules, hoverRules };
}

const BREAKPOINT_QUERIES: Record<VisualBreakpointKey, string> = {
  desktop: '@media (min-width: 1024px)',
  tablet: '@media (min-width: 768px) and (max-width: 1023px)',
  mobile: '@media (max-width: 767px)',
};

export function elementMatchesRoute(pageScope: string, currentPath: string): boolean {
  if (!pageScope || pageScope === 'global') return true;
  const cleanScope = pageScope.split('?')[0] || '/';
  const cleanCurrent = (currentPath || '/').split('?')[0] || '/';
  return cleanScope === cleanCurrent;
}

export function buildSanitizedVisualCss(
  overrides: VisualOverridesConfig | undefined,
  currentPath: string,
  isVisualEditorMode: boolean
): string {
  if (!overrides) return '';

  const keyframes = `
@keyframes dhrVisFadeUp { from { opacity: 0; transform: translate3d(0, 14px, 0); } to { opacity: 1; transform: translate3d(0, 0, 0); } }
@keyframes dhrVisFadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes dhrVisZoomIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
@keyframes dhrVisSlideLeft { from { opacity: 0; transform: translate3d(18px, 0, 0); } to { opacity: 1; transform: translate3d(0, 0, 0); } }
  `.trim();

  const globalRules: string[] = [];
  const bpBuckets: Record<VisualBreakpointKey, string[]> = {
    desktop: [],
    tablet: [],
    mobile: [],
  };

  const processItem = (
    rawId: string,
    styles: Partial<Record<VisualBreakpointKey, VisualElementStyleProps>> | undefined,
    hidden?: boolean,
    isFloatingCustom?: boolean
  ) => {
    const safeId = sanitizeVisId(rawId);
    const attrSelector = `[data-dhr-vis-id="${safeId}"]`;

    if (hidden) {
      if (isVisualEditorMode) {
        globalRules.push(
          `${attrSelector} { opacity: 0.25 !important; outline: 1px dashed rgba(220, 38, 38, 0.7) !important; }`
        );
      } else {
        globalRules.push(`${attrSelector} { display: none !important; }`);
      }
    }

    if (!styles) return;
    (['desktop', 'tablet', 'mobile'] as VisualBreakpointKey[]).forEach((bp) => {
      const { baseRules, hoverRules } = buildElementDeclarations(styles[bp], {
        isFloatingCustom,
      });
      if (baseRules.length > 0) {
        bpBuckets[bp].push(`${attrSelector} { ${baseRules.join(' ')} }`);
      }
      if (hoverRules.length > 0) {
        bpBuckets[bp].push(`${attrSelector}:hover { ${hoverRules.join(' ')} }`);
      }
    });
  };

  Object.entries(overrides.elements || {}).forEach(([key, ov]) => {
    if (!ov || !elementMatchesRoute(ov.pageScope, currentPath)) return;
    processItem(key, ov.styles, ov.hidden, false);
  });

  (overrides.addedElements || []).forEach((el) => {
    if (!el || !elementMatchesRoute(el.pagePath, currentPath)) return;
    processItem(el.id, el.styles, el.hidden, el.positionMode === 'floating');
  });

  const blocks: string[] = [];
  if (globalRules.length > 0 || bpBuckets.desktop.length > 0 || bpBuckets.tablet.length > 0 || bpBuckets.mobile.length > 0) {
    blocks.push(keyframes);
  }
  if (globalRules.length > 0) {
    blocks.push(globalRules.join('\n'));
  }
  (['desktop', 'tablet', 'mobile'] as VisualBreakpointKey[]).forEach((bp) => {
    if (bpBuckets[bp].length > 0) {
      blocks.push(`${BREAKPOINT_QUERIES[bp]} {\n${bpBuckets[bp].join('\n')}\n}`);
    }
  });

  return blocks.join('\n\n');
}

/**
 * Protects business-critical e-commerce elements (prices, stock, cart math, checkout forms, payment amounts)
 * from accidental text replacement, link hijacking, or deletion in the visual editor.
 */
export function isProtectedBusinessNode(el: HTMLElement): boolean {
  const tag = el.tagName.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'OPTION' || tag === 'FORM') {
    return true;
  }
  if (el.closest('[data-dhr-locked-business="true"]') || el.closest('[data-dhr-price]') || el.closest('[data-dhr-total]')) {
    return true;
  }
  const text = (el.textContent || '').trim();
  // Pure currency / price / stock badge string (e.g. "৳1,450", "৳ 500")
  if (/^৳\s*[\d,০-৯.]+(\s*\/\s*৳\s*[\d,০-৯.]+)?$/.test(text)) {
    return true;
  }
  // Order tracking / cart count badges
  if (el.closest('form') && (tag === 'BUTTON' && (el as HTMLButtonElement).type === 'submit')) {
    return true;
  }
  return false;
}

export interface ComputedDomDescriptor {
  key: string;
  selector: string;
  label: string;
  tagName: string;
  isImage: boolean;
  isLinkOrButton: boolean;
  isTextEditable: boolean;
  isProtectedBusiness: boolean;
}

export function computeDomElementDescriptor(el: HTMLElement): ComputedDomDescriptor {
  const tag = el.tagName.toLowerCase();

  // If element already carries a custom element ID
  const customId = el.getAttribute('data-dhr-custom-id');
  if (customId) {
    const safe = sanitizeVisId(customId);
    return {
      key: safe,
      selector: `[data-dhr-custom-id="${safe}"]`,
      label: el.getAttribute('data-dhr-label') || `Custom ${tag}`,
      tagName: tag,
      isImage: tag === 'img',
      isLinkOrButton: tag === 'a' || tag === 'button',
      isTextEditable: tag !== 'img' && tag !== 'hr',
      isProtectedBusiness: false,
    };
  }

  // Deterministic structural path relative to nearest section landmark or root
  const parts: string[] = [];
  let cursor: HTMLElement | null = el;
  let landmarkHint = '';
  let steps = 0;

  while (cursor && cursor !== document.body && steps < 7) {
    const secAttr = cursor.getAttribute('data-builder-section');
    const elAttr = cursor.getAttribute('data-dhr-el');
    if (elAttr && secAttr) {
      landmarkHint = `${secAttr}-${elAttr}`;
      parts.unshift(`${secAttr}__${elAttr}`);
      break;
    }
    if (secAttr) {
      landmarkHint = secAttr;
      parts.unshift(`sec-${secAttr}`);
      break;
    }
    if (cursor.tagName.toLowerCase() === 'header') {
      landmarkHint = landmarkHint || 'Header';
      parts.unshift('header');
      break;
    }
    if (cursor.tagName.toLowerCase() === 'footer') {
      landmarkHint = landmarkHint || 'Footer';
      parts.unshift('footer');
      break;
    }

    const parent: HTMLElement | null = cursor.parentElement;
    let idx = 0;
    if (parent) {
      const sameTagSiblings = Array.from(parent.children).filter(
        (c) => c.tagName === cursor!.tagName
      );
      idx = Math.max(0, sameTagSiblings.indexOf(cursor));
    }
    parts.unshift(`${cursor.tagName.toLowerCase()}${idx}`);
    cursor = parent;
    steps += 1;
  }

  const rawKey = `vis-${parts.join('-')}`;
  const key = sanitizeVisId(rawKey);
  const selector = buildExactCssPath(el);

  const previewText = (el.getAttribute('aria-label') || el.getAttribute('alt') || el.textContent || '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 26);

  const friendlyTag =
    tag === 'h1' || tag === 'h2' || tag === 'h3'
      ? 'Heading'
      : tag === 'img'
      ? 'Image'
      : tag === 'button'
      ? 'Button'
      : tag === 'a'
      ? 'Link'
      : tag === 'p' || tag === 'span'
      ? 'Text'
      : tag === 'section'
      ? 'Section'
      : tag.toUpperCase();

  const prefix = landmarkHint ? `${landmarkHint.replace(/^sec-/, '')} · ` : '';
  const label = previewText ? `${prefix}${friendlyTag}: "${previewText}"` : `${prefix}${friendlyTag}`;

  const protectedNode = isProtectedBusinessNode(el);
  const hasDirectText =
    !protectedNode &&
    tag !== 'img' &&
    tag !== 'svg' &&
    tag !== 'path' &&
    tag !== 'hr' &&
    el.children.length <= 2 &&
    Boolean((el.textContent || '').trim());

  return {
    key,
    selector,
    label,
    tagName: tag,
    isImage: tag === 'img',
    isLinkOrButton: tag === 'a' || tag === 'button',
    isTextEditable: hasDirectText,
    isProtectedBusiness: protectedNode,
  };
}

function buildExactCssPath(el: HTMLElement): string {
  if (el.id && /^[a-zA-Z][a-zA-Z0-9_-]*$/.test(el.id)) {
    return `#${el.id}`;
  }
  const secAttr = el.getAttribute('data-builder-section');
  const elAttr = el.getAttribute('data-dhr-el');
  if (secAttr && elAttr && /^[a-zA-Z0-9_-]+$/.test(secAttr) && /^[a-zA-Z0-9_-]+$/.test(elAttr)) {
    return `[data-builder-section="${secAttr}"][data-dhr-el="${elAttr}"]`;
  }

  const segments: string[] = [];
  let current: HTMLElement | null = el;
  let depth = 0;

  while (current && current !== document.body && depth < 8) {
    const tag = current.tagName.toLowerCase();
    if (current.id && /^[a-zA-Z][a-zA-Z0-9_-]*$/.test(current.id)) {
      segments.unshift(`#${current.id}`);
      break;
    }
    const sec = current.getAttribute('data-builder-section');
    if (sec && /^[a-zA-Z0-9_-]+$/.test(sec)) {
      segments.unshift(`[data-builder-section="${sec}"]`);
      break;
    }
    const parent: HTMLElement | null = current.parentElement;
    if (!parent) {
      segments.unshift(tag);
      break;
    }
    const index = Array.from(parent.children).indexOf(current) + 1;
    segments.unshift(`${tag}:nth-child(${Math.max(1, index)})`);
    current = parent;
    depth += 1;
  }

  return segments.join(' > ') || el.tagName.toLowerCase();
}

export function findOverrideTargetElement(ov: VisualElementOverride): HTMLElement | null {
  try {
    // Prefer already tagged element
    const tagged = document.querySelector<HTMLElement>(`[data-dhr-vis-id="${sanitizeVisId(ov.selector.startsWith('[data-dhr-vis-id') ? ov.selector : '')}"]`);
    if (tagged) return tagged;
  } catch {
    // ignore
  }
  if (!ov.selector || ov.selector.length > 260) return null;
  try {
    return document.querySelector<HTMLElement>(ov.selector);
  } catch {
    return null;
  }
}

export function clampVisualNumber(
  raw: string | number,
  min: number,
  max: number
): number | null {
  if (raw === '' || raw === null || raw === undefined) return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  return Math.max(min, Math.min(max, Math.round(n)));
}
