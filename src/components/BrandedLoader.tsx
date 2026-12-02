import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { DEFAULT_LOADING_EXPERIENCE } from '../data/initialData';
import { Language, LoadingExperienceSettings, LoadingSpeed } from '../types';
import { isValidBannerImageUrl } from '../utils/heroBannerUtils';

const OFFICIAL_LOGO_DARK = '/brand/dhr-bazar-logo.png';
const OFFICIAL_LOGO_LIGHT = '/brand/dhr-bazar-logo-light.png';

function speedToDuration(speed: LoadingSpeed): string {
  if (speed === 'slow') return '1.9s';
  if (speed === 'fast') return '0.85s';
  return '1.3s';
}

interface BrandedSplashCardProps {
  config: LoadingExperienceSettings;
  lang: Language;
  compact?: boolean;
}

export const BrandedSplashCard: React.FC<BrandedSplashCardProps> = ({
  config,
  lang,
  compact = false,
}) => {
  const isMidnight = config.style === 'midnight_crest';
  const isGlass = config.style === 'glass_minimal';

  const rawLogo = (config.logoUrl || '').trim();
  const safeLogo = isValidBannerImageUrl(rawLogo) ? rawLogo : OFFICIAL_LOGO_DARK;
  const effectiveLogo =
    isMidnight && safeLogo === OFFICIAL_LOGO_DARK ? OFFICIAL_LOGO_LIGHT : safeLogo;

  const bgColor =
    config.backgroundColor || (isMidnight ? '#0E223D' : isGlass ? '#F4F8FD' : '#FFFDF8');
  const textColor =
    config.textColor || (isMidnight ? '#F8FAFC' : '#0F1E33');
  const accentColor =
    config.accentColor || (isMidnight ? '#38BDF8' : '#1677FF');

  const title =
    lang === 'bn'
      ? config.brandTitleBn || config.brandTitleEn || 'ডিএইচআর বাজার'
      : config.brandTitleEn || 'DHR Bazar';
  const tagline =
    lang === 'bn'
      ? config.taglineBn || config.taglineEn || 'আধুনিক বাংলাদেশি অনলাইন স্টোর'
      : config.taglineEn || 'Modern Bangladeshi Online Store';

  const durationCss = speedToDuration(config.speed || 'normal');

  return (
    <div
      style={
        {
          backgroundColor: bgColor,
          color: textColor,
          '--dhr-loader-dur': durationCss,
        } as React.CSSProperties
      }
      className={`relative flex flex-col items-center justify-center text-center select-none overflow-hidden ${
        compact ? 'w-full h-full min-h-[250px] rounded-2xl p-6' : 'w-full h-full p-6'
      }`}
    >
      {/* Subtle Ambient Radial Glow */}
      <div
        aria-hidden="true"
        style={{
          background: `radial-gradient(circle at 50% 44%, ${accentColor}1f 0%, transparent 64%)`,
        }}
        className="absolute inset-0 pointer-events-none"
      />

      <div
        className={`relative z-10 flex flex-col items-center ${
          compact ? 'gap-3.5 px-6 py-5' : 'gap-5 px-8 py-8'
        } ${
          isGlass
            ? 'rounded-3xl bg-white/75 backdrop-blur-xl border border-white/90 shadow-[0_18px_45px_rgba(14,34,61,0.1)]'
            : isMidnight
            ? 'rounded-3xl bg-white/5 border border-white/10 shadow-[0_22px_50px_rgba(0,0,0,0.35)]'
            : ''
        }`}
      >
        {/* Logo Emblem + Selected Motion Effect */}
        <div className={`relative flex items-center justify-center ${compact ? 'w-28 h-20' : 'w-36 h-24'}`}>
          {config.animationStyle === 'pulse_ring' && (
            <>
              <span
                aria-hidden="true"
                style={{ borderColor: accentColor }}
                className="dhr-pulse-ring absolute inset-0 rounded-full border-2 pointer-events-none"
              />
              <span
                aria-hidden="true"
                style={{ borderColor: accentColor, animationDelay: '0.45s' }}
                className="dhr-pulse-ring absolute inset-2 rounded-full border opacity-60 pointer-events-none"
              />
            </>
          )}

          {config.animationStyle === 'orbit_dots' && (
            <div
              aria-hidden="true"
              className="dhr-orbit-spin absolute inset-0 pointer-events-none"
            >
              <span
                style={{ backgroundColor: accentColor }}
                className="absolute top-0 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full shadow-sm"
              />
              <span
                style={{ backgroundColor: accentColor }}
                className="absolute bottom-0 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full opacity-55"
              />
            </div>
          )}

          <div
            className={`relative overflow-hidden rounded-2xl flex items-center justify-center ${
              compact ? 'px-3 py-2' : 'px-4 py-3'
            }`}
          >
            <img
              src={effectiveLogo}
              alt={title}
              referrerPolicy="no-referrer"
              onError={(e) => {
                const fallback = isMidnight ? OFFICIAL_LOGO_LIGHT : OFFICIAL_LOGO_DARK;
                if (!e.currentTarget.src.endsWith(fallback)) {
                  e.currentTarget.src = fallback;
                }
              }}
              className={`${compact ? 'h-10' : 'h-12 sm:h-14'} w-auto max-w-[160px] object-contain relative z-10`}
            />

            {config.animationStyle === 'shimmer_sweep' && (
              <div
                aria-hidden="true"
                style={{
                  background: `linear-gradient(105deg, transparent 20%, ${accentColor}33 50%, transparent 80%)`,
                }}
                className="dhr-shimmer-sweep absolute inset-0 z-20 pointer-events-none"
              />
            )}
          </div>
        </div>

        {/* Brand Title & Tagline */}
        <div className="space-y-1 max-w-xs">
          <div
            style={{ color: textColor }}
            className={`font-display font-bold tracking-tight ${
              compact ? 'text-base' : 'text-lg sm:text-xl'
            }`}
          >
            {title}
          </div>
          {tagline && (
            <div
              style={{ color: textColor }}
              className="text-[11px] sm:text-xs opacity-70 leading-snug"
            >
              {tagline}
            </div>
          )}
        </div>

        {/* Sleek Progress Track */}
        <div
          style={{ backgroundColor: `${accentColor}24` }}
          className="w-36 sm:w-44 h-1 rounded-full overflow-hidden"
        >
          <div
            style={{ backgroundColor: accentColor }}
            className="dhr-route-progress h-full rounded-full"
          />
        </div>
      </div>
    </div>
  );
};

export const BrandedSplashScreen: React.FC = () => {
  const {
    lang,
    loadingExperience,
    initialDataReady,
    currentPath,
    isCustomerPreview,
  } = useStore();

  const cfg = loadingExperience || DEFAULT_LOADING_EXPERIENCE;
  const isAdminRoute = currentPath.startsWith('/admin');
  const shouldSkip = !cfg.enabled || !cfg.showInitialSplash || isAdminRoute || isCustomerPreview;

  const [minElapsed, setMinElapsed] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (shouldSkip) {
      setDismissed(true);
      return;
    }
    const minMs = Math.min(2400, Math.max(0, Number(cfg.minDurationMs) || 450));
    const t = window.setTimeout(() => setMinElapsed(true), minMs);
    // Hard safety cap so splash never hangs even on degraded offline connections
    const maxCap = window.setTimeout(() => setMinElapsed(true), 2800);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(maxCap);
    };
  }, [shouldSkip, cfg.minDurationMs]);

  useEffect(() => {
    if (dismissed || shouldSkip) return;
    if (initialDataReady && minElapsed) {
      setFadingOut(true);
      const t = window.setTimeout(() => setDismissed(true), 300);
      return () => window.clearTimeout(t);
    }
  }, [initialDataReady, minElapsed, dismissed, shouldSkip]);

  if (dismissed || shouldSkip) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={lang === 'bn' ? 'ডিএইচআর বাজার লোড হচ্ছে' : 'Loading DHR Bazar'}
      className={`fixed inset-0 z-[100] transition-opacity duration-300 ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <BrandedSplashCard config={cfg} lang={lang} />
    </div>
  );
};

export const RouteTransitionBar: React.FC = () => {
  const { currentPath, loadingExperience, isCustomerPreview } = useStore();
  const cfg = loadingExperience || DEFAULT_LOADING_EXPERIENCE;
  const firstRenderRef = useRef(true);
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    if (!cfg.enabled || !cfg.routeBarEnabled || isCustomerPreview) return;

    setVisible(true);
    setProgress(28);
    const t1 = window.setTimeout(() => setProgress(78), 70);
    const t2 = window.setTimeout(() => setProgress(100), 210);
    const t3 = window.setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 390);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [currentPath, cfg.enabled, cfg.routeBarEnabled, isCustomerPreview]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-[95] h-[3px] bg-transparent pointer-events-none"
    >
      <div
        style={{
          width: `${progress}%`,
          backgroundColor: cfg.accentColor || '#1677FF',
        }}
        className="h-full transition-[width,opacity] duration-200 ease-out shadow-[0_0_8px_rgba(22,119,255,0.45)]"
      />
    </div>
  );
};

export const LocalizedLoader: React.FC<{ label?: string; className?: string }> = ({
  label,
  className = '',
}) => {
  const { loadingExperience } = useStore();
  const cfg = loadingExperience || DEFAULT_LOADING_EXPERIENCE;
  const accent = cfg.accentColor || '#1677FF';

  return (
    <div className={`flex flex-col items-center justify-center py-8 gap-3 ${className}`}>
      <div className="relative flex items-center justify-center w-14 h-12">
        <span
          aria-hidden="true"
          style={{ borderColor: accent }}
          className="dhr-pulse-ring absolute inset-0 rounded-2xl border-2"
        />
        <img
          src={OFFICIAL_LOGO_DARK}
          alt="DHR Bazar"
          className="h-7 w-auto object-contain relative z-10"
        />
      </div>
      {label && <span className="text-xs font-medium text-[var(--dhr-muted)]">{label}</span>}
    </div>
  );
};

export const CategoryGridSkeleton: React.FC = () => (
  <div
    className="grid grid-rows-2 grid-flow-col auto-cols-[80px] sm:auto-cols-[98px] gap-x-3 gap-y-3.5 overflow-hidden md:grid-rows-1 md:grid-flow-row md:grid-cols-5 lg:grid-cols-10 md:gap-3.5"
    aria-hidden="true"
  >
    {Array.from({ length: 10 }).map((_, idx) => (
      <div key={idx} className="flex flex-col items-center gap-1.5">
        <div className="w-full aspect-square rounded-2xl skeleton-shimmer border border-[var(--dhr-border)]" />
        <div className="h-3 w-14 rounded skeleton-shimmer" />
      </div>
    ))}
  </div>
);

export const ProductDetailSkeleton: React.FC = () => (
  <main className="max-w-7xl mx-auto px-3 sm:px-4 py-6 sm:py-8 space-y-6" aria-hidden="true">
    <div className="h-4 w-48 rounded skeleton-shimmer" />
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
      <div className="lg:col-span-6 space-y-3">
        <div className="aspect-[4/5] rounded-2xl skeleton-shimmer border border-[var(--dhr-border)]" />
        <div className="flex gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="w-16 h-16 rounded-xl skeleton-shimmer" />
          ))}
        </div>
      </div>
      <div className="lg:col-span-6 space-y-4">
        <div className="h-5 w-28 rounded-full skeleton-shimmer" />
        <div className="h-8 w-4/5 rounded skeleton-shimmer" />
        <div className="h-7 w-36 rounded skeleton-shimmer" />
        <div className="space-y-2 pt-2">
          <div className="h-4 w-full rounded skeleton-shimmer" />
          <div className="h-4 w-5/6 rounded skeleton-shimmer" />
          <div className="h-4 w-2/3 rounded skeleton-shimmer" />
        </div>
        <div className="grid grid-cols-2 gap-3 pt-4">
          <div className="h-12 rounded-xl skeleton-shimmer" />
          <div className="h-12 rounded-xl skeleton-shimmer" />
        </div>
      </div>
    </div>
  </main>
);

export const CartPageSkeleton: React.FC = () => (
  <main className="max-w-7xl mx-auto px-3 sm:px-4 py-6 sm:py-8 space-y-6" aria-hidden="true">
    <div className="h-7 w-52 rounded skeleton-shimmer" />
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 space-y-4">
        <div className="h-64 rounded-2xl skeleton-shimmer border border-[var(--dhr-border)]" />
        <div className="h-44 rounded-2xl skeleton-shimmer border border-[var(--dhr-border)]" />
      </div>
      <div className="lg:col-span-5">
        <div className="h-80 rounded-2xl skeleton-shimmer border border-[var(--dhr-border)]" />
      </div>
    </div>
  </main>
);

export const OrderListSkeleton: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <div className="space-y-3" aria-hidden="true">
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className="p-4 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-xl skeleton-shimmer shrink-0" />
          <div className="space-y-2 flex-1 max-w-xs">
            <div className="h-4 w-36 rounded skeleton-shimmer" />
            <div className="h-3 w-48 rounded skeleton-shimmer" />
          </div>
        </div>
        <div className="h-8 w-24 rounded-lg skeleton-shimmer shrink-0" />
      </div>
    ))}
  </div>
);
