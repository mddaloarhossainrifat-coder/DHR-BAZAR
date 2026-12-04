import React, { useEffect, useId, useMemo, useState } from 'react';
import { PipExpression } from '../types';

export interface PipRobotCompanionProps {
  expression?: PipExpression;
  /** Normalized gaze direction (-1 = left/up, +1 = right/down) pointing toward active field */
  gazeX?: number;
  gazeY?: number;
  /** Optional custom status text rendered neatly beside or below Pip */
  statusMessage?: string;
  statusTone?: 'neutral' | 'error' | 'success' | 'warning';
  /** Head motion trigger */
  headMotion?: 'none' | 'nod' | 'shake' | 'rise';
  /** Incrementing nonce to re-trigger head motion cleanly */
  motionNonce?: number;
  /** Size preset */
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** Semantic antenna indicator color */
  antennaState?: 'neutral' | 'error' | 'success' | 'active';
  /** Kept optional for backwards-compatible prop calls; no random/auto cycling occurs */
  autoCycle?: boolean;
  /** Kept optional for backwards-compatible prop calls; gaze uses explicit event coordinates */
  trackCursor?: boolean;
  className?: string;
  onClick?: () => void;
  ariaLabel?: string;
}

type CanonicalExpression =
  | 'idle'
  | 'looking'
  | 'happy'
  | 'success'
  | 'confused'
  | 'cross-eyed'
  | 'covering-eyes'
  | 'thinking'
  | 'loading'
  | 'error'
  | 'star'
  | 'surprised'
  | 'sleepy';

function canonicalizeExpression(expr: PipExpression): CanonicalExpression {
  switch (expr) {
    case 'read':
    case 'looking':
      return 'looking';
    case 'cross':
    case 'cross-eyed':
      return 'cross-eyed';
    case 'shy':
    case 'covering-eyes':
      return 'covering-eyes';
    case 'love':
    case 'heart':
    case 'success':
      return 'success';
    case 'worried':
    case 'error':
      return 'error';
    case 'blink':
      return 'idle';
    case 'happy':
    case 'confused':
    case 'thinking':
    case 'loading':
    case 'star':
    case 'surprised':
    case 'sleepy':
    case 'idle':
    default:
      return expr;
  }
}

export const PIP_EXPRESSION_LABELS: Record<
  PipExpression,
  { en: string; bn: string; badge: string }
> = {
  idle: { en: 'Ready & Attentive', bn: 'প্রস্তুত ও মনোযোগী', badge: 'READY' },
  blink: { en: 'Natural Blink', bn: 'স্বাভাবিক পলক', badge: 'BLINK' },
  looking: { en: 'Looking at Field', bn: 'ইনপুট ফিল্ড দেখছে', badge: 'LOOKING' },
  read: { en: 'Reading Input', bn: 'তথ্য পড়ছে', badge: 'READING' },
  happy: { en: 'Validated & Happy', bn: 'তথ্য সঠিক — খুশি', badge: 'VALID' },
  success: { en: 'Verified Success', bn: 'সফলভাবে সম্পন্ন', badge: 'SUCCESS' },
  love: { en: 'Order Confirmed', bn: 'অর্ডার কনফার্মড', badge: 'CONFIRMED' },
  heart: { en: 'Completed with Joy', bn: 'সফল সমাপ্তি', badge: 'DONE' },
  surprised: { en: 'Noticed Change', bn: 'পরিবর্তন লক্ষ্য করেছে', badge: 'ALERT' },
  thinking: { en: 'Checking Details', bn: 'তথ্য যাচাই করছে', badge: 'CHECKING' },
  confused: { en: 'Missing Info', bn: 'প্রয়োজনীয় তথ্য বাকি', badge: 'MISSING' },
  error: { en: 'Action Failed', bn: 'ব্যর্থ হয়েছে', badge: 'ERROR' },
  worried: { en: 'Error Detected', bn: 'সমস্যা পাওয়া গেছে', badge: 'ERROR' },
  'cross-eyed': { en: 'Invalid Format (Cross-Eyed)', bn: 'ভুল তথ্য — চোখ বাঁকা', badge: 'INVALID' },
  cross: { en: 'Invalid Input (Cross-Eyed)', bn: 'ভুল ইনপুট — চোখ বাঁকা', badge: 'INVALID' },
  'covering-eyes': { en: 'Privacy Shield (Password)', bn: 'পাসওয়ার্ড সুরক্ষা — চোখ ঢাকা', badge: 'PRIVACY' },
  shy: { en: 'Hiding Eyes (Password)', bn: 'পাসওয়ার্ড গোপন করছে', badge: 'PRIVACY' },
  star: { en: 'Highlighted', bn: 'হাইলাইট করা', badge: 'STAR' },
  loading: { en: 'Processing Request', bn: 'প্রসেসিং চলছে', badge: 'LOADING' },
  sleepy: { en: 'Resting', bn: 'বিশ্রামে আছে', badge: 'REST' },
};

const SIZE_CLASSES: Record<NonNullable<PipRobotCompanionProps['size']>, string> = {
  xs: 'w-12 h-11',
  sm: 'w-16 h-[58px]',
  md: 'w-24 h-[86px]',
  lg: 'w-28 h-[100px]',
};

export const PipRobotCompanion: React.FC<PipRobotCompanionProps> = ({
  expression = 'idle',
  gazeX = 0,
  gazeY = 0,
  statusMessage,
  statusTone = 'neutral',
  headMotion = 'none',
  motionNonce = 0,
  size = 'md',
  antennaState,
  className = '',
  onClick,
  ariaLabel = 'Pip assistant companion',
}) => {
  const uid = useId().replace(/:/g, '');
  const canonical = canonicalizeExpression(expression);

  const [isBlinking, setIsBlinking] = useState(false);
  const [motionClass, setMotionClass] = useState('');

  // Subtle natural blink ONLY in calm states (never changes expression or creates random mood loops)
  useEffect(() => {
    if (canonical !== 'idle' && canonical !== 'looking' && canonical !== 'happy') {
      setIsBlinking(false);
      return;
    }
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    let blinkTimer: number | undefined;
    let openTimer: number | undefined;

    const scheduleBlink = () => {
      blinkTimer = window.setTimeout(() => {
        setIsBlinking(true);
        openTimer = window.setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 140);
      }, 4600);
    };

    scheduleBlink();
    return () => {
      if (blinkTimer) window.clearTimeout(blinkTimer);
      if (openTimer) window.clearTimeout(openTimer);
    };
  }, [canonical]);

  // Head motion impulse from real user/validation events
  useEffect(() => {
    if (headMotion === 'none' || !motionNonce) {
      setMotionClass('');
      return;
    }
    const cls =
      headMotion === 'nod'
        ? 'animate-pip-nod'
        : headMotion === 'shake'
        ? 'animate-pip-shake'
        : headMotion === 'rise'
        ? 'animate-pip-rise'
        : '';
    setMotionClass('');
    const raf = window.requestAnimationFrame(() => setMotionClass(cls));
    const timer = window.setTimeout(() => setMotionClass(''), 640);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [headMotion, motionNonce]);

  const resolvedAntenna: 'neutral' | 'error' | 'success' | 'active' | 'warning' = useMemo(() => {
    if (antennaState) return antennaState;
    if (canonical === 'cross-eyed' || canonical === 'error') return 'error';
    if (canonical === 'confused') return 'warning';
    if (canonical === 'success' || canonical === 'happy' || canonical === 'star') return 'success';
    if (canonical === 'loading' || canonical === 'looking' || canonical === 'thinking') {
      return 'active';
    }
    return 'neutral';
  }, [antennaState, canonical]);

  const orbColors = {
    neutral: { core: '#38BDF8', halo: 'rgba(56, 189, 248, 0.45)' },
    active: { core: '#0EA5E9', halo: 'rgba(14, 165, 233, 0.55)' },
    success: { core: '#10B981', halo: 'rgba(16, 185, 129, 0.52)' },
    warning: { core: '#F59E0B', halo: 'rgba(245, 158, 11, 0.52)' },
    error: { core: '#F43F5E', halo: 'rgba(244, 63, 94, 0.58)' },
  }[resolvedAntenna];

  const clampedGx = Math.max(-1, Math.min(1, gazeX));
  const clampedGy = Math.max(-1, Math.min(1, gazeY));

  const gxShift =
    canonical === 'looking'
      ? clampedGx * 4.5
      : canonical === 'thinking'
      ? 3.2
      : canonical === 'confused'
      ? -2.2
      : 0;

  const gyShift =
    canonical === 'looking'
      ? clampedGy * 3.2
      : canonical === 'thinking'
      ? -2.8
      : canonical === 'error'
      ? 2.2
      : 0;

  // Eye socket centers: Left (62, 57), Right (98, 57) in viewBox 0 0 160 144
  const leftCx = 61;
  const rightCx = 99;
  const eyeCy = 57;

  const showHandsCovering = canonical === 'covering-eyes';
  const showBlush =
    canonical === 'happy' || canonical === 'success' || canonical === 'covering-eyes';

  const eyePrimaryColor =
    canonical === 'error'
      ? '#FB7185'
      : canonical === 'confused'
      ? '#FBBF24'
      : canonical === 'success'
      ? '#34D399'
      : '#38BDF8';

  const statusToneClasses =
    statusTone === 'error'
      ? 'bg-rose-50/95 border-rose-200 text-rose-800'
      : statusTone === 'success'
      ? 'bg-emerald-50/95 border-emerald-200 text-emerald-900'
      : statusTone === 'warning'
      ? 'bg-amber-50/95 border-amber-200 text-amber-900'
      : 'bg-[#F0F7FF]/95 border-[#D7E6FA] text-[#1E3A5F]';

  return (
    <div
      className={`inline-flex items-center gap-2.5 select-none ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
      onClick={onClick}
      role={onClick ? 'button' : 'img'}
      aria-label={ariaLabel}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <div className={`relative shrink-0 ${SIZE_CLASSES[size]} ${motionClass}`}>
        <svg
          viewBox="0 0 160 144"
          className="w-full h-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            {/* 3D Ceramic Shell Gradient */}
            <linearGradient id={`shell-${uid}`} x1="20%" y1="5%" x2="80%" y2="95%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor="#EFF4FA" />
              <stop offset="100%" stopColor="#D3DFEE" />
            </linearGradient>

            {/* Shell Rim Highlight */}
            <linearGradient id={`rim-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#B8C8DD" stopOpacity="0.85" />
            </linearGradient>

            {/* Ear Pod 3D Metallic Gradient */}
            <linearGradient id={`ear-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#E2ECF8" />
              <stop offset="50%" stopColor="#BACAE0" />
              <stop offset="100%" stopColor="#8CA2C0" />
            </linearGradient>

            {/* Deep Glossy OLED Visor */}
            <linearGradient id={`visor-${uid}`} x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stopColor="#13223D" />
              <stop offset="50%" stopColor="#091326" />
              <stop offset="100%" stopColor="#050A15" />
            </linearGradient>

            {/* Visor Top Glass Sheen */}
            <linearGradient id={`sheen-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>

            {/* 3D Hand Shading */}
            <linearGradient id={`hand-${uid}`} x1="10%" y1="0%" x2="90%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="65%" stopColor="#E5EEF8" />
              <stop offset="100%" stopColor="#C1D1E5" />
            </linearGradient>

            {/* Soft Floor Drop Shadow */}
            <radialGradient id={`shadow-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#0F172A" stopOpacity="0.22" />
              <stop offset="70%" stopColor="#0F172A" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
            </radialGradient>

            {/* Soft Eye Glow Filter */}
            <filter id={`glow-${uid}`} x="-35%" y="-35%" width="170%" height="170%">
              <feGaussianBlur stdDeviation="2.4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Ground Contact Shadow */}
          <ellipse cx="80" cy="133" rx="44" ry="7.5" fill={`url(#shadow-${uid})`} />

          {/* Antenna Stem & Responsive Glow Orb */}
          <g>
            <path
              d="M80 24 L80 12"
              stroke="#9FB3CC"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <circle
              cx="80"
              cy="10"
              r="9.5"
              fill={orbColors.halo}
              style={{ transition: 'fill 220ms ease' }}
            />
            <circle
              cx="80"
              cy="10"
              r="5.6"
              fill={orbColors.core}
              stroke="#FFFFFF"
              strokeWidth="1.4"
              style={{ transition: 'fill 220ms ease' }}
            />
            <circle cx="78.3" cy="8.2" r="1.6" fill="#FFFFFF" opacity="0.85" />
          </g>

          {/* Left & Right 3D Acoustic Ear Pods */}
          <g>
            <rect
              x="12"
              y="50"
              width="15"
              height="36"
              rx="7.5"
              fill={`url(#ear-${uid})`}
              stroke="#93A8C6"
              strokeWidth="1.5"
            />
            <rect
              x="16.2"
              y="57"
              width="4.5"
              height="22"
              rx="2.2"
              fill={orbColors.core}
              opacity="0.72"
              style={{ transition: 'fill 220ms ease' }}
            />

            <rect
              x="133"
              y="50"
              width="15"
              height="36"
              rx="7.5"
              fill={`url(#ear-${uid})`}
              stroke="#93A8C6"
              strokeWidth="1.5"
            />
            <rect
              x="139.3"
              y="57"
              width="4.5"
              height="22"
              rx="2.2"
              fill={orbColors.core}
              opacity="0.72"
              style={{ transition: 'fill 220ms ease' }}
            />
          </g>

          {/* Main Sculpted 3D Head Shell */}
          <rect
            x="22"
            y="22"
            width="116"
            height="92"
            rx="34"
            fill={`url(#shell-${uid})`}
            stroke={`url(#rim-${uid})`}
            strokeWidth="2.5"
          />
          {/* Subtle top specular arch on white ceramic chassis */}
          <path
            d="M46 27 Q80 23 114 27"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
            opacity="0.9"
          />

          {/* Compact Neck Collar + Mini Torso Base Accent */}
          <rect x="64" y="112" width="32" height="9" rx="4.5" fill="#BACAE0" />
          <path
            d="M52 121 C52 117 108 117 108 121 L104 128 C98 131 62 131 56 128 Z"
            fill={`url(#shell-${uid})`}
            stroke="#C2D2E6"
            strokeWidth="1.6"
          />
          <circle
            cx="80"
            cy="124"
            r="2.8"
            fill={orbColors.core}
            style={{ transition: 'fill 220ms ease' }}
          />

          {/* Curved Glossy OLED Face Visor */}
          <rect
            x="32"
            y="34"
            width="96"
            height="68"
            rx="24"
            fill={`url(#visor-${uid})`}
            stroke={
              canonical === 'cross-eyed' || canonical === 'error'
                ? '#F43F5E'
                : canonical === 'success'
                ? '#10B981'
                : '#1E3A5F'
            }
            strokeWidth="2.2"
            style={{ transition: 'stroke 220ms ease' }}
          />
          {/* Visor Top Glass Reflection */}
          <path
            d="M44 37.5 L116 37.5 C121 37.5 124 41 124 46 L124 50 C102 44 58 44 36 50 L36 46 C36 41 39 37.5 44 37.5 Z"
            fill={`url(#sheen-${uid})`}
          />

          {/* Soft Rosy Cheek Glow when Happy / Verified / Shy */}
          <g
            style={{
              opacity: showBlush ? 0.72 : 0,
              transition: 'opacity 200ms ease',
            }}
          >
            <ellipse cx="47" cy="74" rx="7" ry="4" fill="#FB7185" opacity="0.45" />
            <ellipse cx="113" cy="74" rx="7" ry="4" fill="#FB7185" opacity="0.45" />
          </g>

          {/* ================= EXPRESSIVE EYEBROWS ================= */}
          {canonical === 'confused' && (
            <g stroke="#FBBF24" strokeWidth="2.6" strokeLinecap="round" fill="none">
              <path d="M51 42 Q61 36 70 41" />
              <path d="M90 45 L108 44" />
            </g>
          )}
          {(canonical === 'cross-eyed' || canonical === 'error') && (
            <g
              stroke={canonical === 'cross-eyed' ? '#FDA4AF' : '#FB7185'}
              strokeWidth="2.6"
              strokeLinecap="round"
              fill="none"
            >
              <path d="M51 45 L69 41" />
              <path d="M109 45 L91 41" />
            </g>
          )}
          {canonical === 'thinking' && (
            <g stroke="#7DD3FC" strokeWidth="2.4" strokeLinecap="round" fill="none">
              <path d="M52 44 L69 44" />
              <path d="M91 40 Q100 36 108 41" />
            </g>
          )}
          {canonical === 'looking' && (
            <g stroke="#7DD3FC" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.75">
              <path d="M53 42 Q61 39 69 42" />
              <path d="M91 42 Q99 39 107 42" />
            </g>
          )}

          {/* ================= EXPRESSIVE EYES LAYER ================= */}
          <g filter={`url(#glow-${uid})`}>
            {/* 1. NATURAL BLINK OVERRIDE (Only for idle/looking/happy) */}
            {isBlinking ? (
              <g stroke={eyePrimaryColor} strokeWidth="3.4" strokeLinecap="round" fill="none">
                <path d="M49 58 Q61 62 73 58" />
                <path d="M87 58 Q99 62 111 58" />
              </g>
            ) : canonical === 'happy' ? (
              /* HAPPY: Joyful upturned crescent eyes */
              <g stroke="#38BDF8" strokeWidth="4.2" strokeLinecap="round" fill="none">
                <path d="M49 62 Q61 46 73 62" />
                <path d="M87 62 Q99 46 111 62" />
              </g>
            ) : canonical === 'success' ? (
              /* SUCCESS: Vibrant emerald/rose stylized heart eyes */
              <g>
                <path
                  d="M61 69 C61 69 48 60.5 48 52.8 C48 48.2 51.8 45.2 55.6 45.2 C58.2 45.2 60.1 46.8 61 48.8 C61.9 46.8 63.8 45.2 66.4 45.2 C70.2 45.2 74 48.2 74 52.8 C74 60.5 61 69 61 69 Z"
                  fill="#34D399"
                />
                <circle cx="54.2" cy="51.2" r="2.2" fill="#FFFFFF" opacity="0.9" />
                <path
                  d="M99 69 C99 69 86 60.5 86 52.8 C86 48.2 89.8 45.2 93.6 45.2 C96.2 45.2 98.1 46.8 99 48.8 C99.9 46.8 101.8 45.2 104.4 45.2 C108.2 45.2 112 48.2 112 52.8 C112 60.5 99 69 99 69 Z"
                  fill="#34D399"
                />
                <circle cx="92.2" cy="51.2" r="2.2" fill="#FFFFFF" opacity="0.9" />
              </g>
            ) : canonical === 'cross-eyed' ? (
              /* CROSS-EYED: Bright clear scleras with pupils sharply converged INWARD toward center */
              <g>
                {/* Left Eye Sclera */}
                <circle cx={leftCx} cy={eyeCy + 1} r="13" fill="#F8FAFC" stroke="#FDA4AF" strokeWidth="1.6" />
                {/* Right Eye Sclera */}
                <circle cx={rightCx} cy={eyeCy + 1} r="13" fill="#F8FAFC" stroke="#FDA4AF" strokeWidth="1.6" />

                {/* Left Pupil pulled sharply RIGHT (inward toward bridge x=80) */}
                <circle cx={leftCx + 5.8} cy={eyeCy + 1.5} r="5.8" fill="#0F172A" />
                <circle cx={leftCx + 4.4} cy={eyeCy - 0.5} r="2" fill="#FFFFFF" />
                <circle cx={leftCx + 7.2} cy={eyeCy + 3.2} r="1" fill="#F43F5E" />

                {/* Right Pupil pulled sharply LEFT (inward toward bridge x=80) */}
                <circle cx={rightCx - 5.8} cy={eyeCy + 1.5} r="5.8" fill="#0F172A" />
                <circle cx={rightCx - 7.2} cy={eyeCy - 0.5} r="2" fill="#FFFFFF" />
                <circle cx={rightCx - 4.4} cy={eyeCy + 3.2} r="1" fill="#F43F5E" />
              </g>
            ) : canonical === 'covering-eyes' ? (
              /* COVERING EYES: Gently closed bashful eyes beneath hands */
              <g stroke="#7DD3FC" strokeWidth="2.8" strokeLinecap="round" fill="none" opacity="0.75">
                <path d="M51 58 Q61 63 71 58" />
                <path d="M89 58 Q99 63 109 58" />
              </g>
            ) : canonical === 'loading' ? (
              /* LOADING: Dual glowing orbital loader rings inside eyes */
              <g>
                <circle cx={leftCx} cy={eyeCy} r="11" stroke="#1E3A5F" strokeWidth="3.2" fill="none" />
                <path
                  d={`M ${leftCx} ${eyeCy - 11} A 11 11 0 0 1 ${leftCx + 11} ${eyeCy}`}
                  stroke="#38BDF8"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                  fill="none"
                >
                  <animateTransform
                    attributeName="transform"
                    type="rotate"
                    from={`0 ${leftCx} ${eyeCy}`}
                    to={`360 ${leftCx} ${eyeCy}`}
                    dur="0.85s"
                    repeatCount="indefinite"
                  />
                </path>

                <circle cx={rightCx} cy={eyeCy} r="11" stroke="#1E3A5F" strokeWidth="3.2" fill="none" />
                <path
                  d={`M ${rightCx} ${eyeCy - 11} A 11 11 0 0 1 ${rightCx + 11} ${eyeCy}`}
                  stroke="#38BDF8"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                  fill="none"
                >
                  <animateTransform
                    attributeName="transform"
                    type="rotate"
                    from={`0 ${rightCx} ${eyeCy}`}
                    to={`360 ${rightCx} ${eyeCy}`}
                    dur="0.85s"
                    repeatCount="indefinite"
                  />
                </path>
              </g>
            ) : canonical === 'star' ? (
              /* STAR: Crisp 4-point luminous star eyes */
              <g fill="#FBBF24">
                <path d="M61 44 L64.8 53.2 L74 57 L64.8 60.8 L61 70 L57.2 60.8 L48 57 L57.2 53.2 Z" />
                <path d="M99 44 L102.8 53.2 L112 57 L102.8 60.8 L99 70 L95.2 60.8 L86 57 L95.2 53.2 Z" />
              </g>
            ) : canonical === 'sleepy' ? (
              /* SLEEPY: Calm half-lidded rest */
              <g stroke="#7DD3FC" strokeWidth="3.2" strokeLinecap="round" fill="none">
                <path d="M50 58 Q61 63 72 58" />
                <path d="M88 58 Q99 63 110 58" />
              </g>
            ) : (
              /* IDLE / LOOKING / CONFUSED / THINKING / ERROR / SURPRISED: Layered sclera + iris + pupil + catchlights */
              <g>
                {/* Left Eye Outer Luminous Sclera */}
                <ellipse
                  cx={leftCx}
                  cy={eyeCy}
                  rx={canonical === 'surprised' ? 12.5 : 11.5}
                  ry={canonical === 'confused' ? 13 : canonical === 'surprised' ? 13.5 : 12.2}
                  fill="#E0F2FE"
                  stroke={eyePrimaryColor}
                  strokeWidth="2.2"
                />
                {/* Right Eye Outer Luminous Sclera */}
                <ellipse
                  cx={rightCx}
                  cy={canonical === 'confused' ? eyeCy + 1.5 : eyeCy}
                  rx={canonical === 'surprised' ? 12.5 : 11.5}
                  ry={canonical === 'confused' ? 10 : canonical === 'surprised' ? 13.5 : 12.2}
                  fill="#E0F2FE"
                  stroke={eyePrimaryColor}
                  strokeWidth="2.2"
                />

                {/* Tracking Pupils + Iris */}
                <g
                  style={{
                    transform: `translate(${gxShift}px, ${gyShift}px)`,
                    transition: 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  {/* Left Iris + Pupil */}
                  <circle
                    cx={leftCx}
                    cy={eyeCy}
                    r={canonical === 'surprised' ? 5.2 : 6.4}
                    fill="#091C36"
                  />
                  <circle cx={leftCx - 2.2} cy={eyeCy - 2.4} r="2.1" fill="#FFFFFF" />
                  <circle cx={leftCx + 2.3} cy={eyeCy + 2.4} r="1" fill="#7DD3FC" opacity="0.9" />

                  {/* Right Iris + Pupil */}
                  <circle
                    cx={rightCx}
                    cy={canonical === 'confused' ? eyeCy + 1.5 : eyeCy}
                    r={canonical === 'surprised' ? 5.2 : canonical === 'confused' ? 5.3 : 6.4}
                    fill="#091C36"
                  />
                  <circle
                    cx={rightCx - 2.2}
                    cy={(canonical === 'confused' ? eyeCy + 1.5 : eyeCy) - 2.4}
                    r="2.1"
                    fill="#FFFFFF"
                  />
                  <circle
                    cx={rightCx + 2.3}
                    cy={(canonical === 'confused' ? eyeCy + 1.5 : eyeCy) + 2.4}
                    r="1"
                    fill="#7DD3FC"
                    opacity="0.9"
                  />
                </g>
              </g>
            )}
          </g>

          {/* ================= EXPRESSIVE MOUTH ================= */}
          <g filter={`url(#glow-${uid})`}>
            {canonical === 'happy' || canonical === 'success' || canonical === 'star' ? (
              <path
                d="M70 81 Q80 91 90 81"
                stroke={canonical === 'success' ? '#34D399' : '#38BDF8'}
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
              />
            ) : canonical === 'cross-eyed' ? (
              <path
                d="M67 84 Q71 79 75.5 84 T84.5 84 T93 84"
                stroke="#FDA4AF"
                strokeWidth="2.8"
                strokeLinecap="round"
                fill="none"
              />
            ) : canonical === 'confused' ? (
              <path
                d="M70 84 Q75 80 80 84 T90 83"
                stroke="#FBBF24"
                strokeWidth="2.8"
                strokeLinecap="round"
                fill="none"
              />
            ) : canonical === 'error' ? (
              <path
                d="M70 87 Q80 79 90 87"
                stroke="#FB7185"
                strokeWidth="3"
                strokeLinecap="round"
                fill="none"
              />
            ) : canonical === 'surprised' ? (
              <ellipse
                cx="80"
                cy="84"
                rx="4.2"
                ry="5"
                fill="#091C36"
                stroke="#38BDF8"
                strokeWidth="2.4"
              />
            ) : canonical === 'thinking' || canonical === 'loading' ? (
              <path
                d="M73 83 L87 83"
                stroke="#7DD3FC"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            ) : canonical === 'covering-eyes' ? (
              <path
                d="M74 82 Q80 86.5 86 82"
                stroke="#7DD3FC"
                strokeWidth="2.6"
                strokeLinecap="round"
                fill="none"
              />
            ) : canonical === 'sleepy' ? (
              <circle cx="80" cy="83.5" r="2.8" stroke="#7DD3FC" strokeWidth="2.2" fill="none" />
            ) : (
              /* IDLE / LOOKING: Cute gentle smile */
              <path
                d="M72 81.5 Q80 87.5 88 81.5"
                stroke="#38BDF8"
                strokeWidth="2.8"
                strokeLinecap="round"
                fill="none"
              />
            )}
          </g>

          {/* ================= ARTICULATED 3D HANDS (Cover Eyes for Password) ================= */}
          <g
            style={{
              transform: showHandsCovering
                ? 'translateY(0px) scale(1)'
                : 'translateY(42px) scale(0.86)',
              opacity: showHandsCovering ? 1 : 0,
              transformOrigin: '80px 85px',
              transition:
                'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease',
              pointerEvents: 'none',
            }}
          >
            {/* Left Hand covering left eye */}
            <g transform="rotate(-10 59 59)">
              <rect
                x="41"
                y="45"
                width="34"
                height="27"
                rx="13.5"
                fill={`url(#hand-${uid})`}
                stroke="#9FB4CF"
                strokeWidth="1.8"
              />
              {/* Subtle finger creases */}
              <path
                d="M52 46 L52 57 M60 45.5 L60 57 M68 46.5 L68 57"
                stroke="#B6C7DE"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </g>

            {/* Right Hand covering right eye */}
            <g transform="rotate(10 101 59)">
              <rect
                x="85"
                y="45"
                width="34"
                height="27"
                rx="13.5"
                fill={`url(#hand-${uid})`}
                stroke="#9FB4CF"
                strokeWidth="1.8"
              />
              <path
                d="M92 46.5 L92 57 M100 45.5 L100 57 M108 46 L108 57"
                stroke="#B6C7DE"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </g>
          </g>
        </svg>
      </div>

      {statusMessage && (
        <div
          className={`text-xs font-medium leading-snug px-3 py-1.5 rounded-xl border transition-colors ${statusToneClasses}`}
        >
          {statusMessage}
        </div>
      )}
    </div>
  );
};
