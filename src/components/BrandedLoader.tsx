import React, { useEffect, useId, useRef, useState } from 'react';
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

function speedToTrailDuration(speed: LoadingSpeed): { primary: string; secondary: string } {
  if (speed === 'slow') return { primary: '6.2s', secondary: '7.8s' };
  if (speed === 'fast') return { primary: '3.1s', secondary: '4.1s' };
  return { primary: '4.4s', secondary: '5.8s' };
}

const AMBIENT_PARTICLES: {
  top: string;
  left: string;
  size: number;
  delay: string;
  duration: string;
}[] = [
  { top: '22%', left: '20%', size: 4, delay: '0s', duration: '6.4s' },
  { top: '30%', left: '78%', size: 3, delay: '1.1s', duration: '5.6s' },
  { top: '58%', left: '16%', size: 3, delay: '0.6s', duration: '7.1s' },
  { top: '64%', left: '82%', size: 4, delay: '1.9s', duration: '6.0s' },
  { top: '18%', left: '54%', size: 3, delay: '2.4s', duration: '6.8s' },
  { top: '72%', left: '34%', size: 3, delay: '0.9s', duration: '5.4s' },
  { top: '42%', left: '88%', size: 2.5, delay: '1.5s', duration: '6.6s' },
];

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
  const uid = useId().replace(/:/g, '');
  const gradAId = `dhr-trail-grad-a-${uid}`;
  const gradBId = `dhr-trail-grad-b-${uid}`;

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
  const trailDurations = speedToTrailDuration(config.speed || 'normal');

  const canvasBackdrop = isMidnight
    ? `radial-gradient(ellipse 85% 75% at 50% 42%, #17345A 0%, ${bgColor} 58%, #071426 100%)`
    : isGlass
    ? `radial-gradient(ellipse 85% 75% at 50% 42%, #FFFFFF 0%, ${bgColor} 52%, #E5EEF9 100%)`
    : isDefaultCreamBg
    ? 'radial-gradient(ellipse 85% 75% at 50% 42%, #FFFDF8 0%, #FAF4EA 50%, #F3EBDD 100%)'
    : `radial-gradient(ellipse 85% 75% at 50% 42%, #FFFDF8 0%, ${bgColor} 55%, #F3EBDD 100%)`;

  return (
    <div
      style={
        {
          backgroundColor: bgColor,
          backgroundImage: canvasBackdrop,
          color: textColor,
          '--dhr-loader-dur': durationCss,
          '--dhr-trail-dur': trailDurations.primary,
          '--dhr-trail-dur-b': trailDurations.secondary,
        } as React.CSSProperties
      }
      className={`relative flex flex-col items-center justify-center text-center select-none overflow-hidden ${
        compact ? 'w-full h-full min-h-[270px] rounded-2xl p-5' : 'w-full h-full p-6'
      }`}
    >
      {/* 1. Soft Cinematic Overhead Spotlight & Warm Stage Illumination */}
      <div
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center pointer-events-none"
      >
        <div
          style={{
            background: isMidnight
              ? `radial-gradient(ellipse 68% 58% at 50% 42%, ${accentColor}2e 0%, rgba(56, 189, 248, 0.08) 46%, transparent 74%)`
              : 'radial-gradient(ellipse 68% 58% at 50% 42%, rgba(255, 255, 255, 0.98) 0%, rgba(232, 212, 178, 0.42) 40%, rgba(243, 235, 221, 0.14) 64%, transparent 78%)',
          }}
          className={`dhr-cinematic-light-bloom ${
            compact ? 'w-64 h-48' : 'w-[340px] sm:w-[480px] h-64 sm:h-80'
          }`}
        />
      </div>

      {/* 5. Subtle Atmospheric Depth Particles */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
        {AMBIENT_PARTICLES.map((particle, idx) => (
          <span
            key={idx}
            style={{
              top: particle.top,
              left: particle.left,
              width: `${particle.size}px`,
              height: `${particle.size}px`,
              animationDelay: particle.delay,
              animationDuration: particle.duration,
              backgroundColor: isMidnight
                ? 'rgba(186, 230, 253, 0.55)'
                : 'rgba(154, 120, 71, 0.34)',
              boxShadow: isMidnight
                ? '0 0 8px rgba(56, 189, 248, 0.45)'
                : '0 0 8px rgba(216, 194, 156, 0.55)',
            }}
            className="dhr-particle-drift absolute rounded-full"
          />
        ))}
      </div>

      {/* Main Centered Reveal Stage */}
      <div
        className={`relative z-10 flex flex-col items-center ${
          compact ? 'gap-3.5 px-4 py-4' : 'gap-5 sm:gap-6 px-5 py-7'
        } ${
          isGlass
            ? 'rounded-3xl bg-white/60 backdrop-blur-xl border border-white/85 shadow-[0_20px_50px_rgba(31,26,22,0.07)]'
            : isMidnight
            ? 'rounded-3xl bg-white/[0.02] border border-white/10 shadow-[0_24px_60px_rgba(0,0,0,0.35)]'
            : ''
        }`}
      >
        {/* Logo Depth Reveal + 3D Orbital Light Trails (Behind/Around) + Surface Reflection */}
        <div className="dhr-3d-perspective relative flex flex-col items-center justify-center">
          {/* 3. Elegant 3D Elliptical Light Trails Sweeping Behind & Around Logo */}
          <svg
            aria-hidden="true"
            viewBox="0 0 380 150"
            fill="none"
            className={`absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 pointer-events-none z-[2] ${
              compact ? 'w-[245px] h-[96px]' : 'w-[290px] sm:w-[390px] h-[115px] sm:h-[150px]'
            }`}
          >
            <defs>
              <linearGradient id={gradAId} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop
                  offset="0%"
                  stopColor={isMidnight ? '#38BDF8' : '#C8A977'}
                  stopOpacity="0.1"
                />
                <stop
                  offset="50%"
                  stopColor={isMidnight ? '#E0F2FE' : '#9A7847'}
                  stopOpacity="0.85"
                />
                <stop
                  offset="100%"
                  stopColor={isMidnight ? '#38BDF8' : '#FFFDF8'}
                  stopOpacity="0.95"
                />
              </linearGradient>
              <linearGradient id={gradBId} x1="100%" y1="0%" x2="0%" y2="100%">
                <stop
                  offset="0%"
                  stopColor={isMidnight ? '#7DD3FC' : '#D9C096'}
                  stopOpacity="0.15"
                />
                <stop
                  offset="55%"
                  stopColor={isMidnight ? '#BAE6FD' : '#B5925B'}
                  stopOpacity="0.65"
                />
                <stop
                  offset="100%"
                  stopColor={isMidnight ? '#F8FAFC' : '#FFFDF8'}
                  stopOpacity="0.8"
                />
              </linearGradient>
            </defs>

            {/* Ambient Soft Under-Glow Trail A */}
            <ellipse
              cx="190"
              cy="75"
              rx="168"
              ry="28"
              pathLength={760}
              transform="rotate(-9 190 75)"
              stroke={isMidnight ? '#38BDF8' : '#C8A977'}
              strokeOpacity="0.22"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray="130 630"
              className="dhr-light-trail-a"
            />
            {/* Crisp Primary 3D Light Ribbon A */}
            <ellipse
              cx="190"
              cy="75"
              rx="168"
              ry="28"
              pathLength={760}
              transform="rotate(-9 190 75)"
              stroke={`url(#${gradAId})`}
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeDasharray="130 630"
              className="dhr-light-trail-a"
            />

            {/* Secondary Counter-Angled 3D Light Ribbon B */}
            <ellipse
              cx="190"
              cy="75"
              rx="154"
              ry="24"
              pathLength={760}
              transform="rotate(8 190 75)"
              stroke={`url(#${gradBId})`}
              strokeWidth="1.25"
              strokeLinecap="round"
              strokeDasharray="95 665"
              className="dhr-light-trail-b"
            />
          </svg>

          {/* 2 & 6. Official Unframed Logo Reveal + Gentle Floating Depth */}
          <div className="dhr-logo-cinematic-reveal relative z-10">
            <div className="dhr-logo-gentle-float relative">
              <div
                className={`relative ${
                  compact ? 'w-40' : 'w-48 sm:w-64 md:w-[272px]'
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
                  className={`block w-full h-auto object-contain select-none ${
                    isMidnight
                      ? 'drop-shadow-[0_12px_22px_rgba(0,0,0,0.48)]'
                      : 'drop-shadow-[0_10px_18px_rgba(31,26,22,0.11)]'
                  }`}
                />

                {/* 4. Sophisticated Moving Light Reflection Masked Strictly Across Logo Strokes */}
                <div
                  aria-hidden="true"
                  style={{
                    WebkitMaskImage: `url(${effectiveLogo})`,
                    maskImage: `url(${effectiveLogo})`,
                    WebkitMaskSize: 'contain',
                    maskSize: 'contain',
                    WebkitMaskRepeat: 'no-repeat',
                    maskRepeat: 'no-repeat',
                    WebkitMaskPosition: 'center',
                    maskPosition: 'center',
                  }}
                  className="dhr-logo-masked-overlay absolute inset-0 z-10 pointer-events-none overflow-hidden"
                >
                  <div
                    style={{
                      background: isMidnight
                        ? 'linear-gradient(108deg, transparent 18%, rgba(255, 255, 255, 0.72) 48%, rgba(186, 230, 253, 0.45) 56%, transparent 80%)'
                        : 'linear-gradient(108deg, transparent 18%, rgba(255, 253, 248, 0.85) 48%, rgba(216, 194, 156, 0.62) 56%, transparent 80%)',
                    }}
                    className="dhr-logo-surface-sheen absolute inset-y-0 left-0 w-[56%]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 6. Realistic Soft Contact Shadow Beneath Floating Logo */}
          <div
            aria-hidden="true"
            style={{
              background: isMidnight
                ? 'radial-gradient(ellipse at center, rgba(0,0,0,0.58) 0%, transparent 72%)'
                : 'radial-gradient(ellipse at center, rgba(122,78,45,0.19) 0%, rgba(122,78,45,0.06) 48%, transparent 74%)',
            }}
            className={`dhr-3d-shadow-pulse rounded-full pointer-events-none relative z-[5] ${
              compact ? 'w-32 h-2.5 mt-3' : 'w-44 sm:w-56 h-3 mt-4'
            }`}
          />
        </div>

        {/* 7 & 8. Staggered Reveal Typography & Subtle Loading Indicator */}
        <div className="space-y-1.5 max-w-xs">
          <div
            style={{ color: textColor, animationDelay: '220ms' }}
            className={`dhr-text-reveal font-display font-bold tracking-[0.22em] ${
              compact ? 'text-sm' : 'text-lg sm:text-xl'
            }`}
          >
            {title}
          </div>
          {tagline && (
            <div
              style={{ color: textColor, animationDelay: '340ms' }}
              className={`dhr-text-reveal opacity-70 font-medium tracking-[0.04em] leading-snug ${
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
            animationDelay: '420ms',
          }}
          className={`dhr-text-reveal ${
            compact ? 'w-36' : 'w-44 sm:w-52'
          } h-[2.5px] rounded-full overflow-hidden relative`}
        >
          <div
            style={{
              background: isMidnight
                ? `linear-gradient(90deg, transparent, ${accentColor}, #E0F2FE, transparent)`
                : `linear-gradient(90deg, ${accentColor}, #C8A977, ${accentColor})`,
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
    const minMs = Math.min(2400, Math.max(0, Number(cfg.minDurationMs) || 950));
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
