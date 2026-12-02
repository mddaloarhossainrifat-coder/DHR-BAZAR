import { Banner } from '../types';

export const BANNER_FALLBACK_IMAGE = '/brand/dhr-bazar-og.png';

export const BANNER_POSITION_PRESETS: { label: string; value: string }[] = [
  { label: 'Hero Focal (76% 18%)', value: '76% 18%' },
  { label: 'Center', value: 'center' },
  { label: 'Top', value: 'top' },
  { label: 'Bottom', value: 'bottom' },
  { label: 'Left', value: 'left' },
  { label: 'Right', value: 'right' },
  { label: 'Right Top', value: 'right top' },
];

export const BANNER_ASPECT_RATIO_OPTIONS: {
  label: string;
  value: NonNullable<Banner['aspectRatio']>;
}[] = [
  { label: 'Auto (Adaptive Hero)', value: 'auto' },
  { label: '16:9 (Widescreen)', value: '16/9' },
  { label: '21:9 (Ultrawide)', value: '21/9' },
  { label: '3:1 (Panoramic)', value: '3/1' },
  { label: '3:2 (Editorial)', value: '3/2' },
  { label: '4:3 (Classic)', value: '4/3' },
];

export function isValidBannerImageUrl(raw?: string | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeBannerImageUrl(raw?: string | null, fallback = BANNER_FALLBACK_IMAGE): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return isValidBannerImageUrl(trimmed) ? trimmed : fallback;
}

export function parseHexRgb(hex?: string): { r: number; g: number; b: number } | null {
  if (!hex || typeof hex !== 'string') return null;
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return {
      r: parseInt(cleaned[0] + cleaned[0], 16),
      g: parseInt(cleaned[1] + cleaned[1], 16),
      b: parseInt(cleaned[2] + cleaned[2], 16),
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return {
      r: parseInt(cleaned.slice(0, 2), 16),
      g: parseInt(cleaned.slice(2, 4), 16),
      b: parseInt(cleaned.slice(4, 6), 16),
    };
  }
  return null;
}

export function isLightColorHex(hex?: string): boolean {
  const rgb = parseHexRgb(hex);
  if (!rgb) return false;
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return luminance >= 0.6;
}

export function buildBannerOverlayGradient(colorHex?: string, opacityPercent?: number): string {
  const rgb = parseHexRgb(colorHex) || { r: 15, g: 30, b: 51 };
  const pct =
    typeof opacityPercent === 'number' && !Number.isNaN(opacityPercent)
      ? Math.min(98, Math.max(0, opacityPercent))
      : 82;
  const aStart = Number((pct / 100).toFixed(2));
  const aMid = Number((aStart * 0.68).toFixed(2));
  return `linear-gradient(90deg, rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${aStart}) 0%, rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${aMid}) 52%, rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0) 100%)`;
}

export function aspectRatioToCss(ratio?: Banner['aspectRatio']): string | undefined {
  if (!ratio || ratio === 'auto') return undefined;
  return ratio.replace('/', ' / ');
}
