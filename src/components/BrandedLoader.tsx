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

function speedTo3dSpinDuration(speed: LoadingSpeed): string {
  if (speed === 'slow') return '8.4s';
  if (speed === 'fast') return '4.2s';
  return '6.2s';
}

const RIM_DEPTH_OFFSETS = [-4.5, -3, -1.5, 0, 1.5, 3, 4.5];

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

  const customBg = (config.backgroundColor || '').trim();
  const isDefaultCreamBg =
    !customBg ||
    customBg.toUpperCase() === '#FFFDF8' ||
    customBg.toUpperCase() === '#F3EBDD';

  const bgColor = customBg || (isMidnight ? '#0E223D' : isGlass ? '#F4F8FD' : '#FFFDF8');
  const textColor =
    config.textColor || (isMidnight ? '#F8FAFC' : '#1F1A16');
  const accentColor =
    config.accentColor || (isMidnight ? '#38BDF8' : '#7A4E2D');

  const rawTitleEn = (config.brandTitleEn || '').trim();
  const normalizedTitleEn =
    !rawTitleEn || rawTitleEn.toLowerCase() === 'dhr bazar' ? 'DHR BAZAR' : rawTitleEn;
  const rawTitleBn = (config.brandTitleBn || '').trim();
  const normalizedTitleBn =
    !rawTitleBn || rawTitleBn === 'ডিএইচআর বাজার' ? 'DHR BAZAR' : rawTitleBn;

  const title = lang === 'bn' ? normalizedTitleBn : normalizedTitleEn;

  const rawTaglineEn = (config.taglineEn || '').trim();
  const normalizedTaglineEn =
    !rawTaglineEn || rawTaglineEn === 'Modern Bangladeshi Online Store'
      ? 'Preparing Your Experience...'
      : rawTaglineEn;
  const rawTaglineBn = (config.taglineBn || '').trim();
  const normalizedTaglineBn =
    !rawTaglineBn || rawTaglineBn === 'আধুনিক বাংলাদেশি অনলাইন স্টোর'
      ? 'আপনার অভিজ্ঞতা প্রস্তুত হচ্ছে...'
      : rawTaglineBn;

  const tagline = lang === 'bn' ? normalizedTaglineBn : normalizedTaglineEn;

  const durationCss = speedToDuration(config.speed || 'normal');
  const spinDurationCss = speedTo3dSpinDuration(config.speed || 'normal');

  const canvasBackdrop = isMidnight
    ? `radial-gradient(circle at 50% 42%, #17345A 0%, ${bgColor} 58%, #071426 100%)`
    : isGlass
    ? `radial-gradient(circle at 50% 42%, #FFFFFF 0%, ${bgColor} 52%, #E5EEF9 100%)`
    : isDefaultCreamBg
    ? 'radial-gradient(circle at 50% 41%, #FFFDF8 0%, #FAF3E6 48%, #F3EBDD 100%)'
    : `radial-gradient(circle at 50% 41%, #FFFDF8 0%, ${bgColor} 55%, #F3EBDD 100%)`;

  const metallicRimGradient = isMidnight
    ? 'linear-gradient(135deg, #475569 0%, #CBD5E1 26%, #1E293B 50%, #94A3B8 74%, #334155 100%)'
    : 'linear-gradient(135deg, #CBB186 0%, #FFFDF8 24%, #9A7847 48%, #EFE2CB 74%, #B08E59 100%)';

  const bezelConicGradient = isMidnight
    ? 'conic-gradient(from 32deg, #64748B, #F8FAFC, #334155, #BAE6FD, #1E293B, #E2E8F0, #64748B)'
    : 'conic-gradient(from 32deg, #D8C29C, #FFFDF8, #A88652, #F3EBDD, #8E6D3D, #FFF9EE, #D8C29C)';

  const glassLensGradient = isMidnight
    ? 'linear-gradient(148deg, rgba(22, 46, 80, 0.94) 0%, rgba(10, 25, 48, 0.9) 54%, rgba(30, 62, 104, 0.92) 100%)'
    : 'linear-gradient(148deg, rgba(255, 255, 255, 0.96) 0%, rgba(255, 253, 248, 0.84) 48%, rgba(243, 235, 221, 0.9) 100%)';

  const emblemSizeClass = compact
    ? 'w-28 h-28'
    : 'w-36 h-36 sm:w-44 sm:h-44';

  const renderMedallionFace = (isBack: boolean) => (
    <div
      style={{
        transform: isBack
          ? 'rotateY(180deg) translateZ(5.5px)'
          : 'translateZ(5.5px)',
        background: bezelConicGradient,
        boxShadow: isMidnight
          ? '0 12px 32px rgba(0, 0, 0, 0.45), inset 0 1px 2px rgba(255, 255, 255, 0.55)'
          : '0 14px 34px rgba(122, 78, 45, 0.16), inset 0 1px 2px rgba(255, 255, 255, 0.9)',
      }}
      className="dhr-3d-face absolute inset-0 rounded-full p-[5px] sm:p-[6px] flex items-center justify-center"
    >
      {/* Inner Metallic Chamfer Lip */}
      <div
        style={{
          background: glassLensGradient,
          boxShadow: isMidnight
            ? 'inset 0 2px 10px rgba(0, 0, 0, 0.55), inset 0 -1px 4px rgba(186, 230, 253, 0.3)'
            : 'inset 0 2px 10px rgba(122, 78, 45, 0.12), inset 0 -2px 8px rgba(255, 255, 255, 0.95)',
        }}
        className={`relative w-full h-full rounded-full overflow-hidden flex items-center justify-center border ${
          isMidnight ? 'border-sky-200/30' : 'border-white/90'
        }`}
      >
        {/* Subtle Glass Dome Upper Arc Reflection */}
        <div
          aria-hidden="true"
          style={{
            background: isMidnight
              ? 'radial-gradient(ellipse at 50% -10%, rgba(255, 255, 255, 0.28) 0%, rgba(186, 230, 253, 0.08) 46%, transparent 66%)'
              : 'radial-gradient(ellipse at 50% -8%, rgba(255, 255, 255, 0.95) 0%, rgba(255, 253, 248, 0.45) 44%, transparent 68%)',
          }}
          className="absolute inset-0 pointer-events-none rounded-full"
        />

        {/* Delicate Inner Hairline Frame */}
        <div
          aria-hidden="true"
          className={`absolute inset-[5px] rounded-full border pointer-events-none ${
            isMidnight ? 'border-white/15' : 'border-[#9A7847]/20'
          }`}
        />

        {/* Official DHR Bazar Logo (Preserved Authentic Proportions) */}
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
          className={`relative z-10 w-[80%] h-auto max-h-[58%] object-contain select-none ${
            isMidnight
              ? 'drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]'
              : 'drop-shadow-[0_1px_1px_rgba(255,255,255,0.85)]'
          }`}
        />

        {/* Specular Crystal Glass Sheen Sweep */}
        <div
          aria-hidden="true"
          style={{
            background: isMidnight
              ? 'linear-gradient(105deg, transparent 15%, rgba(255, 255, 255, 0.34) 50%, transparent 85%)'
              : 'linear-gradient(105deg, transparent 15%, rgba(255, 255, 255, 0.78) 50%, transparent 85%)',
          }}
          className="dhr-3d-sheen-glide absolute inset-y-0 w-[62%] left-0 z-20 pointer-events-none"
        />
      </div>
    </div>
  );

  return (
    <div
      style={
        {
          backgroundColor: bgColor,
          backgroundImage: canvasBackdrop,
          color: textColor,
          '--dhr-loader-dur': durationCss,
          '--dhr-3d-spin-dur': spinDurationCss,
        } as React.CSSProperties
      }
      className={`relative flex flex-col items-center justify-center text-center select-none overflow-hidden ${
        compact ? 'w-full h-full min-h-[270px] rounded-2xl p-5' : 'w-full h-full p-6'
      }`}
    >
      {/* Subtle Circular Ambient Light Halo Behind the 3D Object */}
      <div
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center pointer-events-none"
      >
        <div
          style={{
            background: isMidnight
              ? `radial-gradient(circle, ${accentColor}38 0%, rgba(56,189,248,0.08) 42%, transparent 70%)`
              : 'radial-gradient(circle, rgba(255,255,255,0.96) 0%, rgba(236,219,189,0.52) 38%, rgba(243,235,221,0.16) 62%, transparent 75%)',
          }}
          className={`dhr-3d-aura-breathe rounded-full -translate-y-8 ${
            compact ? 'w-56 h-56' : 'w-72 h-72 sm:w-96 sm:h-96'
          }`}
        />
      </div>

      {/* Main Centered Stage */}
      <div
        className={`dhr-3d-stage-enter relative z-10 flex flex-col items-center ${
          compact ? 'gap-3.5 px-5 py-4' : 'gap-5 sm:gap-6 px-6 py-8'
        } ${
          isGlass
            ? 'rounded-3xl bg-white/65 backdrop-blur-xl border border-white/90 shadow-[0_20px_50px_rgba(31,26,22,0.08)]'
            : isMidnight
            ? 'rounded-3xl bg-white/[0.03] border border-white/10 shadow-[0_24px_60px_rgba(0,0,0,0.4)]'
            : ''
        }`}
      >
        {/* 3D Medallion Stage + Circular Light Effect */}
        <div className="relative flex flex-col items-center justify-center">
          {/* Subtle Circular Halo Ring Framing the Rotating Emblem */}
          <div
            aria-hidden="true"
            style={{
              borderColor: isMidnight ? `${accentColor}40` : 'rgba(154, 120, 71, 0.22)',
              boxShadow: isMidnight
                ? `0 0 36px ${accentColor}26`
                : '0 0 42px rgba(216, 194, 156, 0.35), inset 0 0 24px rgba(255, 255, 255, 0.75)',
            }}
            className={`absolute rounded-full border pointer-events-none ${
              compact ? 'w-36 h-36' : 'w-44 h-44 sm:w-52 sm:h-52'
            }`}
          />

          {/* Optional Accent Motion Ring / Orbit Pearls */}
          {config.animationStyle === 'pulse_ring' && (
            <span
              aria-hidden="true"
              style={{ borderColor: isMidnight ? `${accentColor}66` : 'rgba(154, 120, 71, 0.32)' }}
              className={`dhr-pulse-ring absolute rounded-full border pointer-events-none ${
                compact ? 'w-36 h-36' : 'w-44 h-44 sm:w-52 sm:h-52'
              }`}
            />
          )}

          {config.animationStyle === 'orbit_dots' && (
            <div
              aria-hidden="true"
              className={`dhr-orbit-spin absolute pointer-events-none ${
                compact ? 'w-36 h-36' : 'w-44 h-44 sm:w-52 sm:h-52'
              }`}
            >
              <span
                style={{ backgroundColor: isMidnight ? accentColor : '#9A7847' }}
                className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full shadow-sm"
              />
              <span
                style={{ backgroundColor: isMidnight ? accentColor : '#CBB186' }}
                className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full opacity-75"
              />
            </div>
          )}

          {/* Floating Levitation Wrapper + 3D Perspective Turntable */}
          <div className="dhr-3d-float dhr-3d-perspective relative z-10 flex items-center justify-center">
            <div className={`dhr-3d-turntable relative ${emblemSizeClass}`}>
              {/* Extruded 3D Metallic Rim Thickness Layers */}
              {RIM_DEPTH_OFFSETS.map((zOffset) => (
                <div
                  key={zOffset}
                  aria-hidden="true"
                  style={{
                    transform: `translateZ(${zOffset}px)`,
                    background: metallicRimGradient,
                  }}
                  className="absolute inset-0 rounded-full opacity-95 pointer-events-none"
                />
              ))}

              {/* Front & Back Crystal Glass + Official Logo Plates */}
              {renderMedallionFace(false)}
              {renderMedallionFace(true)}
            </div>
          </div>

          {/* Soft Studio Contact Shadow Beneath Floating 3D Emblem */}
          <div
            aria-hidden="true"
            style={{
              background: isMidnight
                ? 'radial-gradient(ellipse at center, rgba(0,0,0,0.65) 0%, transparent 72%)'
                : 'radial-gradient(ellipse at center, rgba(122,78,45,0.24) 0%, rgba(122,78,45,0.08) 46%, transparent 74%)',
            }}
            className={`dhr-3d-shadow-pulse rounded-full pointer-events-none ${
              compact ? 'w-20 h-3 mt-2' : 'w-28 sm:w-32 h-3.5 mt-3.5'
            }`}
          />
        </div>

        {/* Brand Display Title & Subtitle */}
        <div className="space-y-1.5 max-w-xs">
          <div
            style={{ color: textColor }}
            className={`font-display font-bold tracking-[0.2em] ${
              compact ? 'text-sm' : 'text-lg sm:text-xl'
            }`}
          >
            {title}
          </div>
          {tagline && (
            <div
              style={{ color: textColor }}
              className={`opacity-70 font-medium tracking-[0.04em] leading-snug ${
                compact ? 'text-[11px]' : 'text-xs sm:text-[13px]'
              }`}
            >
              {tagline}
            </div>
          )}
        </div>

        {/* Minimal Sleek Animated Progress Bar */}
        <div
          style={{
            backgroundColor: isMidnight
              ? 'rgba(248, 250, 252, 0.14)'
              : 'rgba(122, 78, 45, 0.13)',
          }}
          className={`${compact ? 'w-36' : 'w-44 sm:w-52'} h-[3px] rounded-full overflow-hidden relative`}
        >
          <div
            style={{
              background: isMidnight
                ? `linear-gradient(90deg, transparent, ${accentColor}, #E0F2FE, transparent)`
                : `linear-gradient(90deg, ${accentColor}, #B08E59, ${accentColor})`,
            }}
            className="dhr-luxury-progress h-full rounded-full"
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
    const minMs = Math.min(2400, Math.max(0, Number(cfg.minDurationMs) || 650));
    const t = window.setTimeout(() => setMinElapsed(true), minMs);
    // Hard safety cap so splash never hangs even on degraded offline connections
    const maxCap = window.setTimeout(() => setMinElapsed(true), 2800);
    // Ultimate failsafe dismissal in case upstream hydration signals stall
    const forceDismiss = window.setTimeout(() => {
      setFadingOut(true);
    }, 4200);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(maxCap);
      window.clearTimeout(forceDismiss);
    };
  }, [shouldSkip, cfg.minDurationMs]);

  useEffect(() => {
    if (dismissed || shouldSkip) return;
    if ((initialDataReady && minElapsed) || fadingOut) {
      setFadingOut(true);
      const t = window.setTimeout(() => setDismissed(true), 400);
      return () => window.clearTimeout(t);
    }
  }, [initialDataReady, minElapsed, fadingOut, dismissed, shouldSkip]);

  if (dismissed || shouldSkip) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={lang === 'bn' ? 'ডিএইচআর বাজার লোড হচ্ছে' : 'Loading DHR Bazar'}
      className={`fixed inset-0 z-[100] transition-[opacity,transform] duration-400 ease-out ${
        fadingOut ? 'opacity-0 scale-[1.015] pointer-events-none' : 'opacity-100 scale-100'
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
