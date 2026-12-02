import React, { useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import {
  DeviceBreakpoint,
  LayoutSizeTargetKey,
  ResponsiveBoxSize,
} from '../types';

const MEDIA_QUERIES: Record<DeviceBreakpoint, string> = {
  desktop: '@media (min-width: 1024px)',
  tablet: '@media (min-width: 768px) and (max-width: 1023px)',
  mobile: '@media (max-width: 767px)',
};

const TARGET_KEYS: LayoutSizeTargetKey[] = [
  'header',
  'navigation',
  'hero',
  'promoBanner',
  'categories',
  'flashSale',
  'quickDeal',
  'productCollections',
  'productCards',
  'reviews',
  'newsletter',
  'footer',
];

function validNum(val: number | null | undefined, min: number, max: number): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function buildTargetRules(target: LayoutSizeTargetKey, box: ResponsiveBoxSize | undefined): string {
  if (!box) return '';
  const rules: string[] = [];
  const mainSel = `[data-dhr-size-target="${target}"]`;

  const heightPx = validNum(box.heightPx, 24, 2400);
  const minHeightPx = validNum(box.minHeightPx, 24, 2400);
  const maxHeightPx = validNum(box.maxHeightPx, 40, 3000);
  const widthPct = validNum(box.widthPct, 15, 100);
  const widthPx = validNum(box.widthPx, 120, 2600);
  const maxWidthPx = validNum(box.maxWidthPx, 180, 2600);
  const marginTopPx = validNum(box.marginTopPx, -120, 320);
  const marginBottomPx = validNum(box.marginBottomPx, -120, 320);
  const paddingXpx = validNum(box.paddingXpx, 0, 240);
  const paddingYpx = validNum(box.paddingYpx, 0, 240);
  const gapPx = validNum(box.gapPx, 0, 120);
  const imageSizePct = validNum(box.imageSizePct, 20, 200);
  const imageHeightPx = validNum(box.imageHeightPx, 36, 1400);

  const mainProps: string[] = [];
  if (heightPx !== null) mainProps.push(`height: ${heightPx}px !important;`);
  if (minHeightPx !== null) mainProps.push(`min-height: ${minHeightPx}px !important;`);
  if (maxHeightPx !== null) {
    mainProps.push(`max-height: ${maxHeightPx}px !important;`);
    if (target === 'hero' || target === 'productCards' || target === 'footer') {
      mainProps.push('overflow: hidden !important;');
    }
  }
  if (widthPct !== null) {
    mainProps.push(`width: ${widthPct}% !important;`);
    mainProps.push('margin-left: auto !important;');
    mainProps.push('margin-right: auto !important;');
  }
  if (widthPx !== null) {
    mainProps.push(`width: ${widthPx}px !important;`);
    mainProps.push('max-width: 100% !important;');
    mainProps.push('margin-left: auto !important;');
    mainProps.push('margin-right: auto !important;');
  }
  if (maxWidthPx !== null) {
    mainProps.push(`max-width: ${maxWidthPx}px !important;`);
    mainProps.push('margin-left: auto !important;');
    mainProps.push('margin-right: auto !important;');
  }
  if (marginTopPx !== null) mainProps.push(`margin-top: ${marginTopPx}px !important;`);
  if (marginBottomPx !== null) mainProps.push(`margin-bottom: ${marginBottomPx}px !important;`);
  if (paddingXpx !== null) {
    mainProps.push(`padding-left: ${paddingXpx}px !important;`);
    mainProps.push(`padding-right: ${paddingXpx}px !important;`);
  }
  if (paddingYpx !== null) {
    mainProps.push(`padding-top: ${paddingYpx}px !important;`);
    mainProps.push(`padding-bottom: ${paddingYpx}px !important;`);
  }

  if (mainProps.length > 0) {
    rules.push(`${mainSel} { ${mainProps.join(' ')} }`);
  }

  // Hero slides carry their own min-height classes; sync height overrides onto each slide
  if (target === 'hero') {
    const heroSlideProps: string[] = [];
    if (heightPx !== null) {
      heroSlideProps.push(`height: ${heightPx}px !important;`);
      heroSlideProps.push(`min-height: ${heightPx}px !important;`);
    }
    if (minHeightPx !== null) heroSlideProps.push(`min-height: ${minHeightPx}px !important;`);
    if (maxHeightPx !== null) heroSlideProps.push(`max-height: ${maxHeightPx}px !important;`);
    if (heroSlideProps.length > 0) {
      rules.push(`[data-dhr-size-target="hero-slide"] { ${heroSlideProps.join(' ')} }`);
    }
  }

  // Header inner row sets fixed h-14 / md:h-[70px]; propagate header height adjustments cleanly
  if (target === 'header') {
    const headerInnerProps: string[] = [];
    if (heightPx !== null) {
      headerInnerProps.push(`height: ${heightPx}px !important;`);
      headerInnerProps.push(`min-height: ${heightPx}px !important;`);
    }
    if (minHeightPx !== null) headerInnerProps.push(`min-height: ${minHeightPx}px !important;`);
    if (maxWidthPx !== null) headerInnerProps.push(`max-width: ${maxWidthPx}px !important;`);
    if (paddingXpx !== null) {
      headerInnerProps.push(`padding-left: ${paddingXpx}px !important;`);
      headerInnerProps.push(`padding-right: ${paddingXpx}px !important;`);
    }
    if (headerInnerProps.length > 0) {
      rules.push(`[data-dhr-size-target="header-inner"] { ${headerInnerProps.join(' ')} }`);
    }
  }

  if (gapPx !== null) {
    rules.push(
      `${mainSel}, [data-dhr-size-grid="${target}"] { gap: ${gapPx}px !important; }`
    );
  }

  if (imageSizePct !== null || imageHeightPx !== null) {
    const imgProps: string[] = [];
    if (target === 'hero') {
      if (imageSizePct !== null) {
        const scaleVal = (imageSizePct / 100).toFixed(3);
        imgProps.push(`transform: scale(${scaleVal}) !important; transform-origin: center center !important;`);
      }
      if (imageHeightPx !== null) {
        imgProps.push(`height: ${imageHeightPx}px !important; top: auto !important;`);
      }
    } else {
      if (imageSizePct !== null) {
        imgProps.push(`width: ${imageSizePct}% !important; margin-left: auto !important; margin-right: auto !important;`);
      }
      if (imageHeightPx !== null) {
        imgProps.push(`height: ${imageHeightPx}px !important; aspect-ratio: auto !important;`);
      }
    }
    if (imgProps.length > 0) {
      rules.push(`[data-dhr-size-img="${target}"] { ${imgProps.join(' ')} }`);
    }
  }

  return rules.join('\n');
}

export const LayoutSizeStyleInjector: React.FC = () => {
  const { layoutSize } = useStore();

  const cssText = useMemo(() => {
    if (!layoutSize?.enabled || !layoutSize.targets) return '';

    const blocks: string[] = [];
    (['desktop', 'tablet', 'mobile'] as DeviceBreakpoint[]).forEach((bp) => {
      const innerRules: string[] = [];
      for (const target of TARGET_KEYS) {
        const ruleStr = buildTargetRules(target, layoutSize.targets?.[target]?.[bp]);
        if (ruleStr) innerRules.push(ruleStr);
      }
      if (innerRules.length > 0) {
        blocks.push(`${MEDIA_QUERIES[bp]} {\n${innerRules.join('\n')}\n}`);
      }
    });

    return blocks.join('\n\n');
  }, [layoutSize]);

  if (!cssText) return null;

  return <style id="dhr-responsive-layout-size-styles">{cssText}</style>;
};
