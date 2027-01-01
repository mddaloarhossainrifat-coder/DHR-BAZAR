import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { PipExpression } from '../types';

export interface PipRobotCompanionProps {
  expression?: PipExpression;
  /** Normalized gaze direction (-1 = left/up, +1 = right/down) pointing toward active field */
  gazeX?: number;
  gazeY?: number;
  /** Optional custom status text rendered neatly beside or below the robot */
  statusMessage?: string;
  statusTone?: 'neutral' | 'error' | 'success' | 'warning';
  /** Head/body motion trigger */
  headMotion?: 'none' | 'nod' | 'shake' | 'rise' | 'jump' | 'wave';
  /** Incrementing nonce to re-trigger motion cleanly */
  motionNonce?: number;
  /** Size preset */
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** Semantic antenna/accent indicator color */
  antennaState?: 'neutral' | 'error' | 'success' | 'active';
  /** Allow autonomous idle blinking, glances, tilts & micro-expressions */
  autoCycle?: boolean;
  /** Smooth desktop mouse gaze tracking (automatically disabled on touch devices) */
  trackCursor?: boolean;
  className?: string;
  onClick?: () => void;
  ariaLabel?: string;
}

type CanonicalExpression =
  | 'idle'
  | 'greeting'
  | 'wink'
  | 'curious'
  | 'looking'
  | 'happy'
  | 'sad'
  | 'angry'
  | 'excited'
  | 'waving'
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
    case 'greeting':
    case 'wink':
    case 'curious':
    case 'happy':
    case 'sad':
    case 'angry':
    case 'excited':
    case 'waving':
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
  greeting: { en: 'Welcome Greeting', bn: 'স্বাগতম অভিবাদন', badge: 'HELLO' },
  wink: { en: 'Playful Wink', bn: 'কিউট উইঙ্ক', badge: 'WINK' },
  curious: { en: 'Curious Look', bn: 'কৌতূহলী দৃষ্টি', badge: 'CURIOUS' },
  looking: { en: 'Looking at Field', bn: 'ইনপুট ফিল্ড দেখছে', badge: 'LOOKING' },
  read: { en: 'Reading Input', bn: 'তথ্য পড়ছে', badge: 'READING' },
  happy: { en: 'Validated & Happy', bn: 'তথ্য সঠিক — খুশি', badge: 'VALID' },
  sad: { en: 'Feeling Sad', bn: 'মন খারাপ', badge: 'SAD' },
  angry: { en: 'Playfully Grumpy', bn: 'কিউট রাগী', badge: 'GRUMPY' },
  excited: { en: 'Super Excited!', bn: 'দারুণ উচ্ছ্বসিত!', badge: 'EXCITED' },
  waving: { en: 'Hello! Waving', bn: 'হ্যালো! হাত নাড়ছে', badge: 'WAVE' },
  success: { en: 'Verified Success', bn: 'সফলভাবে সম্পন্ন', badge: 'SUCCESS' },
  love: { en: 'Order Confirmed', bn: 'অর্ডার কনফার্মড', badge: 'CONFIRMED' },
  heart: { en: 'Completed with Joy', bn: 'সফল সমাপ্তি', badge: 'DONE' },
  surprised: { en: 'Noticed Change', bn: 'অবাক হয়েছে', badge: 'WHOA' },
  thinking: { en: 'Checking Details', bn: 'চিন্তা ও যাচাই করছে', badge: 'THINKING' },
  confused: { en: 'Missing Info', bn: 'প্রয়োজনীয় তথ্য বাকি', badge: 'MISSING' },
  error: { en: 'Action Failed', bn: 'ব্যর্থ হয়েছে', badge: 'ERROR' },
  worried: { en: 'Error Detected', bn: 'সমস্যা পাওয়া গেছে', badge: 'ERROR' },
  'cross-eyed': { en: 'Invalid Format', bn: 'ভুল তথ্য — চোখ বাঁকা', badge: 'INVALID' },
  cross: { en: 'Invalid Input', bn: 'ভুল ইনপুট — চোখ বাঁকা', badge: 'INVALID' },
  'covering-eyes': { en: 'Privacy Shield', bn: 'পাসওয়ার্ড সুরক্ষা', badge: 'PRIVACY' },
  shy: { en: 'Hiding Eyes', bn: 'পাসওয়ার্ড গোপন করছে', badge: 'PRIVACY' },
  star: { en: 'Highlighted', bn: 'হাইলাইট করা', badge: 'STAR' },
  loading: { en: 'Processing Request', bn: 'প্রসেসিং চলছে', badge: 'LOADING' },
  sleepy: { en: 'Resting', bn: 'ঘুম ঘুম ভাব', badge: 'SLEEPY' },
};

const SIZE_CLASSES: Record<NonNullable<PipRobotCompanionProps['size']>, string> = {
  xs: 'w-14 h-[52px]',
  sm: 'w-[72px] h-[68px]',
  md: 'w-[92px] h-[86px]',
  lg: 'w-[128px] h-[120px]',
};

const TAP_REACTIONS: CanonicalExpression[] = ['greeting', 'wink', 'excited', 'curious', 'happy'];

interface MoodPalette {
  bright: string;
  main: string;
  deep: string;
  glow: string;
  ambient: string;
  mouth: string;
  earLed: string;
}

function getMoodPalette(expr: CanonicalExpression, antennaOverride?: string): MoodPalette {
  if (expr === 'error' || expr === 'cross-eyed' || expr === 'angry' || antennaOverride === 'error') {
    return {
      bright: '#FECDD3',
      main: '#FB7185',
      deep: '#E11D48',
      glow: 'rgba(251, 113, 133, 0.58)',
      ambient: 'rgba(244, 63, 94, 0.22)',
      mouth: '#FDA4AF',
      earLed: '#FB7185',
    };
  }
  if (expr === 'confused') {
    return {
      bright: '#FEF08A',
      main: '#38BDF8',
      deep: '#0284C7',
      glow: 'rgba(56, 189, 248, 0.58)',
      ambient: 'rgba(251, 191, 36, 0.16)',
      mouth: '#FCD34D',
      earLed: '#FBBF24',
    };
  }
  if (expr === 'sad') {
    return {
      bright: '#BAE6FD',
      main: '#60A5FA',
      deep: '#2563EB',
      glow: 'rgba(96, 165, 250, 0.52)',
      ambient: 'rgba(59, 130, 246, 0.22)',
      mouth: '#93C5FD',
      earLed: '#60A5FA',
    };
  }
  if (expr === 'success') {
    return {
      bright: '#A7F3D0',
      main: '#2DD4BF',
      deep: '#059669',
      glow: 'rgba(45, 212, 191, 0.6)',
      ambient: 'rgba(16, 185, 129, 0.24)',
      mouth: '#5EEAD4',
      earLed: '#34D399',
    };
  }
  if (expr === 'star') {
    return {
      bright: '#FEF08A',
      main: '#FBBF24',
      deep: '#D97706',
      glow: 'rgba(251, 191, 36, 0.58)',
      ambient: 'rgba(245, 158, 11, 0.22)',
      mouth: '#FDE047',
      earLed: '#FBBF24',
    };
  }
  if (expr === 'excited' || expr === 'happy' || expr === 'greeting' || expr === 'waving') {
    return {
      bright: '#C8FBFF',
      main: '#00E5FF',
      deep: '#0284C7',
      glow: 'rgba(0, 229, 255, 0.68)',
      ambient: 'rgba(0, 210, 255, 0.28)',
      mouth: '#7CF7FF',
      earLed: '#00E5FF',
    };
  }
  return {
    bright: '#C4F7FF',
    main: '#19DCFF',
    deep: '#0284C7',
    glow: 'rgba(25, 220, 255, 0.6)',
    ambient: 'rgba(14, 165, 233, 0.24)',
    mouth: '#67E8F9',
    earLed: '#22D3EE',
  };
}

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
  autoCycle = true,
  trackCursor = true,
  className = '',
  onClick,
  ariaLabel = 'DHR Bot AI companion',
}) => {
  const uid = useId().replace(/:/g, '');
  const rootRef = useRef<HTMLDivElement>(null);

  const propCanonical = canonicalizeExpression(expression);

  // Local playful micro-state (only active during calm idle, never overrides validation/loading/password)
  const [idleOverride, setIdleOverride] = useState<CanonicalExpression | null>(null);
  const [tapOverride, setTapOverride] = useState<CanonicalExpression | null>(null);
  const [tapIdx, setTapIdx] = useState(0);

  const [isBlinking, setIsBlinking] = useState(false);
  const [idleGaze, setIdleGaze] = useState<{ x: number; y: number; tilt: number }>({
    x: 0,
    y: 0,
    tilt: 0,
  });
  const [cursorGaze, setCursorGaze] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const [motionClass, setMotionClass] = useState('');
  const [waveTick, setWaveTick] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  const tapTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  // Clear temporary overrides whenever parent drives a specific non-idle state
  useEffect(() => {
    if (propCanonical !== 'idle') {
      setIdleOverride(null);
      setTapOverride(null);
      if (tapTimerRef.current) {
        window.clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
      }
    }
  }, [propCanonical]);

  const effectiveExpr: CanonicalExpression =
    propCanonical === 'idle' ? tapOverride || idleOverride || 'idle' : propCanonical;

  // Natural blinking (single + occasional double-blink!)
  useEffect(() => {
    if (reducedMotion) {
      setIsBlinking(false);
      return;
    }
    const blinkAllowed =
      effectiveExpr === 'idle' ||
      effectiveExpr === 'looking' ||
      effectiveExpr === 'curious' ||
      effectiveExpr === 'thinking';
    if (!blinkAllowed) {
      setIsBlinking(false);
      return;
    }

    let t1: number | undefined;
    let t2: number | undefined;
    let t3: number | undefined;
    let t4: number | undefined;
    let cycle = 0;

    const schedule = () => {
      const delay = 2600 + ((cycle * 1371) % 2400);
      t1 = window.setTimeout(() => {
        setIsBlinking(true);
        t2 = window.setTimeout(() => {
          setIsBlinking(false);
          cycle += 1;
          // Every 4th blink, do a super cute rapid double-blink!
          if (cycle % 4 === 0) {
            t3 = window.setTimeout(() => {
              setIsBlinking(true);
              t4 = window.setTimeout(() => {
                setIsBlinking(false);
                schedule();
              }, 110);
            }, 130);
          } else {
            schedule();
          }
        }, 130);
      }, delay);
    };

    schedule();
    return () => {
      if (t1) window.clearTimeout(t1);
      if (t2) window.clearTimeout(t2);
      if (t3) window.clearTimeout(t3);
      if (t4) window.clearTimeout(t4);
    };
  }, [effectiveExpr, reducedMotion]);

  // Autonomous EMO-like natural glances, subtle head tilts & occasional cute micro-expressions
  useEffect(() => {
    if (!autoCycle || reducedMotion || propCanonical !== 'idle' || tapOverride) {
      setIdleGaze({ x: 0, y: 0, tilt: 0 });
      return;
    }

    const lookScript = [
      { x: 0, y: 0, tilt: 0, expr: null as CanonicalExpression | null, wait: 2200 },
      { x: -5.5, y: -0.8, tilt: -3.5, expr: null, wait: 1900 },
      { x: 0, y: 0.4, tilt: 0, expr: null, wait: 1400 },
      { x: 5.5, y: -1.0, tilt: 3.8, expr: null, wait: 1900 },
      { x: 0, y: 0, tilt: -5.5, expr: 'wink' as CanonicalExpression, wait: 1300 },
      { x: 0, y: 0, tilt: 0, expr: null, wait: 2400 },
      { x: 2.5, y: -3.5, tilt: 7.5, expr: 'curious' as CanonicalExpression, wait: 2100 },
      { x: 0, y: 0, tilt: 0, expr: 'happy' as CanonicalExpression, wait: 1600 },
      { x: -4.2, y: 1.6, tilt: -2.2, expr: null, wait: 1900 },
      { x: 0, y: 0, tilt: 0, expr: null, wait: 2400 },
      { x: 0, y: 1.2, tilt: 1.5, expr: 'sleepy' as CanonicalExpression, wait: 2300 },
    ];

    let step = 0;
    let timer: number | undefined;
    const runStep = () => {
      const s = lookScript[step % lookScript.length];
      setIdleGaze({ x: s.x, y: s.y, tilt: s.tilt });
      setIdleOverride(s.expr);
      step += 1;
      timer = window.setTimeout(runStep, s.wait);
    };

    timer = window.setTimeout(runStep, 1600);
    return () => {
      if (timer) window.clearTimeout(timer);
      setIdleOverride(null);
    };
  }, [autoCycle, reducedMotion, propCanonical, tapOverride]);

  // Smooth desktop mouse gaze tracking (fine pointers only, rAF-throttled)
  useEffect(() => {
    if (
      !trackCursor ||
      reducedMotion ||
      typeof window === 'undefined' ||
      !window.matchMedia?.('(hover: hover) and (pointer: fine)').matches
    ) {
      return;
    }

    let rafId = 0;
    let leaveTimer: number | undefined;
    const handleMove = (e: MouseEvent) => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const el = rootRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        const normX = Math.max(-1, Math.min(1, dx / 260));
        const normY = Math.max(-1, Math.min(1, dy / 220));
        setCursorGaze({ x: normX, y: normY, active: true });
        if (leaveTimer) window.clearTimeout(leaveTimer);
        leaveTimer = window.setTimeout(() => {
          setCursorGaze((prev) => ({ ...prev, active: false }));
        }, 2800);
      });
    };

    const handleLeave = () => {
      setCursorGaze((prev) => ({ ...prev, active: false }));
    };

    window.addEventListener('mousemove', handleMove, { passive: true });
    document.addEventListener('mouseleave', handleLeave);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseleave', handleLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (leaveTimer) window.clearTimeout(leaveTimer);
    };
  }, [trackCursor, reducedMotion]);

  // Impulse head/body motions from parent events
  useEffect(() => {
    if (headMotion === 'wave' && motionNonce) {
      setWaveTick((n) => n + 1);
      setMotionClass('');
      return;
    }
    if (headMotion === 'none' || !motionNonce) {
      setMotionClass('');
      return;
    }
    const cls =
      headMotion === 'nod'
        ? 'animate-pip-nod'
        : headMotion === 'shake'
        ? 'animate-pip-shake'
        : headMotion === 'jump'
        ? 'animate-pip-jump'
        : headMotion === 'rise'
        ? 'animate-pip-rise'
        : '';
    setMotionClass('');
    const raf = window.requestAnimationFrame(() => setMotionClass(cls));
    const timer = window.setTimeout(() => setMotionClass(''), 900);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [headMotion, motionNonce]);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
    };
  }, []);

  const palette = useMemo(
    () => getMoodPalette(effectiveExpr, antennaState),
    [effectiveExpr, antennaState]
  );

  // Compute smooth eye shift & subtle head tilt
  const clampedGx = Math.max(-1, Math.min(1, gazeX));
  const clampedGy = Math.max(-1, Math.min(1, gazeY));

  let eyeShiftX = 0;
  let eyeShiftY = 0;
  let headTiltDeg = 0;

  if (effectiveExpr === 'looking') {
    eyeShiftX = clampedGx * 7.2;
    eyeShiftY = clampedGy * 4.5;
    headTiltDeg = clampedGx * 4.5;
  } else if (effectiveExpr === 'thinking') {
    eyeShiftX = 4.6;
    eyeShiftY = -5.0;
    headTiltDeg = -4;
  } else if (effectiveExpr === 'curious') {
    eyeShiftX = cursorGaze.active ? cursorGaze.x * 4.5 : 2.6;
    eyeShiftY = cursorGaze.active ? cursorGaze.y * 3.0 : -1.5;
    headTiltDeg = 8;
  } else if (effectiveExpr === 'confused') {
    eyeShiftX = -3.0;
    eyeShiftY = 0.5;
    headTiltDeg = -6;
  } else if (effectiveExpr === 'sad') {
    eyeShiftX = 0;
    eyeShiftY = 3.2;
    headTiltDeg = -3;
  } else if (effectiveExpr === 'wink') {
    eyeShiftX = 0.8;
    eyeShiftY = -0.4;
    headTiltDeg = -6;
  } else if (effectiveExpr === 'idle') {
    if (cursorGaze.active) {
      eyeShiftX = cursorGaze.x * 7.0;
      eyeShiftY = cursorGaze.y * 4.4;
      headTiltDeg = cursorGaze.x * 5.0;
    } else {
      eyeShiftX = idleGaze.x;
      eyeShiftY = idleGaze.y;
      headTiltDeg = idleGaze.tilt;
    }
  } else if (cursorGaze.active && (effectiveExpr === 'greeting' || effectiveExpr === 'happy')) {
    eyeShiftX = cursorGaze.x * 3.2;
    eyeShiftY = cursorGaze.y * 2.0;
    headTiltDeg = cursorGaze.x * 2.5;
  }

  const showHandsCovering = effectiveExpr === 'covering-eyes';
  const isWaving =
    effectiveExpr === 'waving' || effectiveExpr === 'greeting' || headMotion === 'wave';
  const isCheering =
    effectiveExpr === 'excited' || effectiveExpr === 'success' || headMotion === 'jump';
  const showBlush =
    effectiveExpr === 'happy' ||
    effectiveExpr === 'excited' ||
    effectiveExpr === 'success' ||
    effectiveExpr === 'greeting' ||
    effectiveExpr === 'waving' ||
    effectiveExpr === 'wink' ||
    effectiveExpr === 'angry' ||
    effectiveExpr === 'covering-eyes';

  // Eye socket centers inside curved visor (viewBox 0 0 180 170)
  const leftCx = 66;
  const rightCx = 114;
  const eyeCy = 66;

  // Mood-specific head idle/expression animation class
  const headStateClass =
    motionClass ||
    (effectiveExpr === 'greeting'
      ? 'animate-pip-greeting-bounce'
      : effectiveExpr === 'curious'
      ? 'animate-pip-curious-tilt'
      : effectiveExpr === 'wink'
      ? 'animate-pip-wink-tilt'
      : effectiveExpr === 'idle'
      ? 'animate-pip-head-idle'
      : '');

  const statusToneClasses =
    statusTone === 'error'
      ? 'bg-rose-50/95 border-rose-200 text-rose-800'
      : statusTone === 'success'
      ? 'bg-emerald-50/95 border-emerald-200 text-emerald-900'
      : statusTone === 'warning'
      ? 'bg-amber-50/95 border-amber-200 text-amber-900'
      : 'bg-white/95 border-sky-200/80 text-slate-800';

  const handleInteractiveClick = () => {
    setWaveTick((n) => n + 1);
    if (propCanonical === 'idle') {
      const next = TAP_REACTIONS[tapIdx % TAP_REACTIONS.length];
      setTapIdx((i) => i + 1);
      setTapOverride(next);
      if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
      tapTimerRef.current = window.setTimeout(() => {
        setTapOverride(null);
      }, 2100);
    }
    onClick?.();
  };

  // Helper to render sleek luminous EMO-style squircle eye with inner reflection
  const renderGlowSquircleEye = (
    cx: number,
    cy: number,
    w: number,
    h: number,
    rx: number,
    opts?: { tiltDeg?: number; brightSpark?: boolean; scale?: number }
  ) => {
    const tilt = opts?.tiltDeg || 0;
    const x = cx - w / 2;
    const y = cy - h / 2;
    return (
      <g transform={`rotate(${tilt} ${cx} ${cy})`}>
        {/* Soft outer bloom */}
        <rect
          x={x - 2.5}
          y={y - 2.5}
          width={w + 5}
          height={h + 5}
          rx={rx + 2}
          fill={palette.glow}
          opacity="0.34"
        />
        {/* Saturated luminous OLED body */}
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={rx}
          fill={`url(#eye-${uid})`}
        />
        {/* Subtle inner bright vertical sheen */}
        <rect
          x={x + w * 0.16}
          y={y + h * 0.12}
          width={w * 0.24}
          height={h * 0.42}
          rx={Math.max(2, rx * 0.35)}
          fill="#FFFFFF"
          opacity="0.46"
        />
        {opts?.brightSpark && (
          <>
            <circle cx={cx - w * 0.2} cy={cy - h * 0.22} r="3.4" fill="#FFFFFF" opacity="0.96" />
            <circle cx={cx + w * 0.22} cy={cy + h * 0.18} r="1.8" fill="#FFFFFF" opacity="0.82" />
          </>
        )}
      </g>
    );
  };

  return (
    <div
      ref={rootRef}
      className={`inline-flex items-center gap-2.5 select-none cursor-pointer ${className}`}
      onClick={handleInteractiveClick}
      role="button"
      aria-label={ariaLabel}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleInteractiveClick();
        }
      }}
    >
      <div
        className={`relative shrink-0 ${SIZE_CLASSES[size]} ${headStateClass}`}
        style={{
          transformOrigin: '50% 82%',
          transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <svg
          viewBox="0 0 180 170"
          className="w-full h-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            {/* Dark Anodized Titanium Head Shell */}
            <linearGradient id={`chassis-${uid}`} x1="18%" y1="0%" x2="82%" y2="100%">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="38%" stopColor="#1E293B" />
              <stop offset="82%" stopColor="#0F172A" />
              <stop offset="100%" stopColor="#090E18" />
            </linearGradient>

            {/* Pearl-Silver Ear Pod & Body Shell */}
            <linearGradient id={`silver-${uid}`} x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="52%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>

            {/* Metallic Rim Highlight */}
            <linearGradient id={`rim-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#CBD5E1" stopOpacity="0.92" />
              <stop offset="50%" stopColor="#475569" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#0F172A" stopOpacity="0.95" />
            </linearGradient>

            {/* Deep Glossy Obsidian OLED Visor */}
            <linearGradient id={`visor-${uid}`} x1="20%" y1="0%" x2="80%" y2="100%">
              <stop offset="0%" stopColor="#091322" />
              <stop offset="45%" stopColor="#040811" />
              <stop offset="100%" stopColor="#02050B" />
            </linearGradient>

            {/* Subtle OLED Micro Dot-Matrix Texture */}
            <pattern
              id={`oled-${uid}`}
              width="4"
              height="4"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="1.2" cy="1.2" r="0.55" fill="#38BDF8" opacity="0.065" />
            </pattern>

            {/* Ambient Inner Screen Glow */}
            <radialGradient id={`ambient-${uid}`} cx="50%" cy="48%" r="54%">
              <stop offset="0%" stopColor={palette.ambient} stopOpacity="1" />
              <stop offset="72%" stopColor={palette.ambient} stopOpacity="0.24" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </radialGradient>

            {/* Visor Top Curved Glass Sheen */}
            <linearGradient id={`sheen-${uid}`} x1="15%" y1="0%" x2="65%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.24" />
              <stop offset="55%" stopColor="#E0F2FE" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>

            {/* Signature Luminous EMO Eye Gradient */}
            <linearGradient id={`eye-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={palette.bright} />
              <stop offset="48%" stopColor={palette.main} />
              <stop offset="100%" stopColor={palette.deep} />
            </linearGradient>

            {/* Ground Hover Shadow */}
            <radialGradient id={`shadow-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#0F172A" stopOpacity="0.28" />
              <stop offset="65%" stopColor="#0F172A" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
            </radialGradient>

            {/* Subtle OLED Bloom Filter (lightweight blur) */}
            <filter id={`glow-${uid}`} x="-35%" y="-35%" width="170%" height="170%">
              <feGaussianBlur stdDeviation="2.4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            {/* Clip Path for OLED Screen Interior */}
            <clipPath id={`visorClip-${uid}`}>
              <rect x="36" y="34" width="108" height="74" rx="26" />
            </clipPath>
          </defs>

          {/* Soft Ground Contact Shadow */}
          <ellipse
            cx="90"
            cy="159"
            rx="44"
            ry="6.5"
            fill={`url(#shadow-${uid})`}
            className="animate-pip-shadow-breathe"
            style={{ transformOrigin: '90px 159px' }}
          />

          {/* ================= MINI HOVER FEET PODS ================= */}
          <g>
            <ellipse cx="76" cy="149" rx="10.5" ry="5.2" fill="#1E293B" stroke="#475569" strokeWidth="1.2" />
            <ellipse cx="104" cy="149" rx="10.5" ry="5.2" fill="#1E293B" stroke="#475569" strokeWidth="1.2" />
            <ellipse cx="76" cy="147.8" rx="6" ry="1.8" fill={palette.earLed} opacity="0.55" />
            <ellipse cx="104" cy="147.8" rx="6" ry="1.8" fill={palette.earLed} opacity="0.55" />
          </g>

          {/* ================= ARTICULATED MINI ARMS ================= */}
          <g
            style={{
              opacity: showHandsCovering ? 0 : 1,
              transition: 'opacity 180ms ease',
            }}
          >
            {/* Left Resting / Cheering Arm */}
            <g
              key={`arm-l-${isCheering ? motionNonce : 0}`}
              className={isCheering ? 'animate-pip-cheer-l' : ''}
              style={{ transformOrigin: '58px 131px' }}
            >
              <rect
                x="44"
                y="124"
                width="16"
                height="24"
                rx="8"
                transform="rotate(24 52 136)"
                fill={`url(#silver-${uid})`}
                stroke="#64748B"
                strokeWidth="1.3"
              />
              <circle cx="47.5" cy="143" r="2.8" fill={palette.earLed} opacity="0.9" />
            </g>

            {/* Right Resting / Waving / Greeting / Cheering Arm */}
            <g
              key={`arm-r-${isWaving ? waveTick : isCheering ? motionNonce : 0}`}
              className={
                isWaving
                  ? 'animate-pip-wave-arm'
                  : isCheering
                  ? 'animate-pip-cheer-r'
                  : ''
              }
              style={{ transformOrigin: '122px 131px' }}
            >
              <rect
                x="120"
                y={isWaving ? '106' : '124'}
                width="16"
                height="26"
                rx="8"
                transform={isWaving ? 'rotate(-36 128 122)' : 'rotate(-24 128 136)'}
                fill={`url(#silver-${uid})`}
                stroke="#64748B"
                strokeWidth="1.3"
                style={{ transition: 'y 220ms ease, transform 220ms ease' }}
              />
              <circle
                cx={isWaving ? '139' : '132.5'}
                cy={isWaving ? '105.5' : '143'}
                r="2.8"
                fill={palette.earLed}
                opacity="0.92"
                style={{ transition: 'cx 220ms ease, cy 220ms ease' }}
              />
            </g>
          </g>

          {/* ================= SCULPTED MINI TORSO & NECK ================= */}
          <rect x="75" y="117" width="30" height="8" rx="4" fill="#0F172A" stroke="#475569" strokeWidth="1" />
          <path
            d="M60 126 C60 120.5 120 120.5 120 126 L116 141 C111 147 69 147 64 141 Z"
            fill={`url(#silver-${uid})`}
            stroke="#94A3B8"
            strokeWidth="1.4"
          />
          {/* Subtle glowing chest core light strip */}
          <rect x="75" y="129.5" width="30" height="8.5" rx="4.25" fill="#0B1320" />
          <rect
            x="80"
            y="132.4"
            width="20"
            height="2.7"
            rx="1.35"
            fill={palette.earLed}
            className="animate-pip-ear-pulse"
            style={{ transition: 'fill 240ms ease' }}
          />

          {/* ================= TILTED HEAD ASSEMBLY ================= */}
          <g
            style={{
              transform: `rotate(${headTiltDeg}deg)`,
              transformOrigin: '90px 116px',
              transition: 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {/* Top Subtle Twin-Node Headband Accent (Original DHR Pet Silhouette) */}
            <path
              d="M36 48 C48 16 132 16 144 48"
              fill="none"
              stroke={`url(#silver-${uid})`}
              strokeWidth="6.5"
              strokeLinecap="round"
            />
            <path
              d="M52 33 C72 20 108 20 128 33"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.72"
            />

            {/* Tiny Expressive Top Crown LED Indicator */}
            <rect x="82" y="16.5" width="16" height="4.8" rx="2.4" fill="#0F172A" />
            <rect
              x="85"
              y="17.8"
              width="10"
              height="2.2"
              rx="1.1"
              fill={palette.earLed}
              className="animate-pip-ear-pulse"
              style={{ transition: 'fill 220ms ease' }}
            />

            {/* Left & Right Sculpted Acoustic Headphone Ear Cups */}
            <g>
              {/* Left Cup */}
              <rect
                x="13"
                y="49"
                width="17"
                height="44"
                rx="8.5"
                fill={`url(#silver-${uid})`}
                stroke="#64748B"
                strokeWidth="1.4"
              />
              <rect
                x="17"
                y="57"
                width="4.5"
                height="28"
                rx="2.25"
                fill="#0B1320"
              />
              <rect
                x="18.1"
                y="60"
                width="2.3"
                height="22"
                rx="1.15"
                fill={palette.earLed}
                className="animate-pip-ear-pulse"
                style={{ transition: 'fill 240ms ease' }}
              />

              {/* Right Cup */}
              <rect
                x="150"
                y="49"
                width="17"
                height="44"
                rx="8.5"
                fill={`url(#silver-${uid})`}
                stroke="#64748B"
                strokeWidth="1.4"
              />
              <rect
                x="158.5"
                y="57"
                width="4.5"
                height="28"
                rx="2.25"
                fill="#0B1320"
              />
              <rect
                x="159.6"
                y="60"
                width="2.3"
                height="22"
                rx="1.15"
                fill={palette.earLed}
                className="animate-pip-ear-pulse"
                style={{ transition: 'fill 240ms ease' }}
              />
            </g>

            {/* Main Dark Anodized Titanium Head Shell */}
            <rect
              x="25"
              y="24"
              width="130"
              height="94"
              rx="34"
              fill={`url(#chassis-${uid})`}
              stroke={`url(#rim-${uid})`}
              strokeWidth="2.4"
            />

            {/* Subtle Top Specular Chassis Reflection */}
            <path
              d="M52 28.5 Q90 24.5 128 28.5"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
              fill="none"
              opacity="0.34"
            />

            {/* Curved Glossy Obsidian OLED Face Visor */}
            <rect
              x="36"
              y="34"
              width="108"
              height="74"
              rx="26"
              fill={`url(#visor-${uid})`}
              stroke={palette.earLed}
              strokeOpacity="0.45"
              strokeWidth="1.5"
              style={{ transition: 'stroke 240ms ease' }}
            />

            {/* Clipped Interior OLED Layer */}
            <g clipPath={`url(#visorClip-${uid})`}>
              {/* Subtle OLED Pixel Dot Matrix */}
              <rect x="36" y="34" width="108" height="74" fill={`url(#oled-${uid})`} />

              {/* Ambient Mood Backlight */}
              <rect x="36" y="34" width="108" height="74" fill={`url(#ambient-${uid})`} />

              {/* Soft Rosy Cheek Glow */}
              <g
                style={{
                  opacity: showBlush ? 0.78 : 0,
                  transition: 'opacity 220ms ease',
                }}
              >
                <ellipse cx="50" cy="84" rx="9" ry="4.5" fill="#FB7185" opacity="0.44" />
                <ellipse cx="130" cy="84" rx="9" ry="4.5" fill="#FB7185" opacity="0.44" />
                {/* Cute slanted blush dashes */}
                <path
                  d="M46 84.5 L48.5 82 M50.5 85 L53 82.5 M127 82.5 L129.5 85 M131.5 82 L134 84.5"
                  stroke="#FDA4AF"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  opacity="0.7"
                />
              </g>

              {/* ================= EXPRESSIVE EYEBROWS (When Emotion Calls For Them) ================= */}
              <g filter={`url(#glow-${uid})`}>
                {effectiveExpr === 'curious' && (
                  <path
                    d="M54 45 Q66 39 78 44"
                    stroke={palette.bright}
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    fill="none"
                    opacity="0.92"
                  />
                )}
                {effectiveExpr === 'confused' && (
                  <g stroke="#FCD34D" strokeWidth="2.8" strokeLinecap="round" fill="none">
                    <path d="M53 46 Q65 39 77 45" />
                    <path d="M103 49 L126 47" />
                  </g>
                )}
                {effectiveExpr === 'thinking' && (
                  <g stroke={palette.bright} strokeWidth="2.4" strokeLinecap="round" fill="none" opacity="0.88">
                    <path d="M55 47 L76 47" />
                    <path d="M103 43 Q114 38 125 43" />
                  </g>
                )}
                {effectiveExpr === 'sad' && (
                  <g stroke={palette.bright} strokeWidth="2.6" strokeLinecap="round" fill="none" opacity="0.9">
                    <path d="M54 49 Q66 42 78 46" />
                    <path d="M126 49 Q114 42 102 46" />
                  </g>
                )}
                {effectiveExpr === 'angry' && (
                  <g stroke={palette.bright} strokeWidth="3.2" strokeLinecap="round" fill="none">
                    <path d="M52 43 L79 52" />
                    <path d="M128 43 L101 52" />
                  </g>
                )}
                {effectiveExpr === 'surprised' && (
                  <g stroke={palette.bright} strokeWidth="2.4" strokeLinecap="round" fill="none" opacity="0.9">
                    <path d="M55 43 Q66 37 77 43" />
                    <path d="M103 43 Q114 37 125 43" />
                  </g>
                )}
                {effectiveExpr === 'error' && (
                  <g stroke={palette.bright} strokeWidth="2.6" strokeLinecap="round" fill="none">
                    <path d="M54 50 L77 45" />
                    <path d="M126 50 L103 45" />
                  </g>
                )}
              </g>

              {/* ================= GLOWING DIGITAL EYES LAYER ================= */}
              <g
                filter={`url(#glow-${uid})`}
                style={{
                  transform: `translate(${eyeShiftX}px, ${eyeShiftY}px)`,
                  transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                {isBlinking ? (
                  /* Crisp natural blink */
                  <g fill={`url(#eye-${uid})`}>
                    <rect x={leftCx - 15} y={eyeCy - 2.6} width="30" height="5.2" rx="2.6" />
                    <rect x={rightCx - 15} y={eyeCy - 2.6} width="30" height="5.2" rx="2.6" />
                  </g>
                ) : effectiveExpr === 'happy' ? (
                  /* JOYFUL HAPPY: Thick EMO luminous upturned arches */
                  <g fill="none" stroke={`url(#eye-${uid})`} strokeWidth="7.5" strokeLinecap="round">
                    <path d={`M ${leftCx - 14} ${eyeCy + 7} Q ${leftCx} ${eyeCy - 16} ${leftCx + 14} ${eyeCy + 7}`} />
                    <path d={`M ${rightCx - 14} ${eyeCy + 7} Q ${rightCx} ${eyeCy - 16} ${rightCx + 14} ${eyeCy + 7}`} />
                  </g>
                ) : effectiveExpr === 'greeting' || effectiveExpr === 'waving' ? (
                  /* GREETING / WELCOME: Warm wide friendly smiling arches */
                  <g>
                    <path
                      d={`M ${leftCx - 14} ${eyeCy + 6} Q ${leftCx} ${eyeCy - 17} ${leftCx + 14} ${eyeCy + 6}`}
                      fill="none"
                      stroke={`url(#eye-${uid})`}
                      strokeWidth="7.2"
                      strokeLinecap="round"
                    />
                    <path
                      d={`M ${rightCx - 14} ${eyeCy + 6} Q ${rightCx} ${eyeCy - 17} ${rightCx + 14} ${eyeCy + 6}`}
                      fill="none"
                      stroke={`url(#eye-${uid})`}
                      strokeWidth="7.2"
                      strokeLinecap="round"
                    />
                    <circle cx="90" cy="49" r="1.9" fill="#FFFFFF" className="animate-pip-sparkle" />
                  </g>
                ) : effectiveExpr === 'wink' ? (
                  /* PLAYFUL WINK: Bright left eye + cute cheeky chevron right eye */
                  <g>
                    {renderGlowSquircleEye(leftCx, eyeCy, 28, 29, 10.5, { brightSpark: true })}
                    <path
                      d={`M ${rightCx + 12} ${eyeCy - 8} L ${rightCx - 10} ${eyeCy + 1} L ${rightCx + 12} ${eyeCy + 10}`}
                      fill="none"
                      stroke={`url(#eye-${uid})`}
                      strokeWidth="6.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                ) : effectiveExpr === 'excited' ? (
                  /* EXCITED: Enlarged sparkling cyan eyes with tiny floating twinkle stars */
                  <g>
                    {renderGlowSquircleEye(leftCx, eyeCy, 31, 32, 11.5, { brightSpark: true })}
                    {renderGlowSquircleEye(rightCx, eyeCy, 31, 32, 11.5, { brightSpark: true })}
                    <path
                      d="M90 44 L91.8 48.2 L96 50 L91.8 51.8 L90 56 L88.2 51.8 L84 50 L88.2 48.2 Z"
                      fill="#FFFFFF"
                      className="animate-pip-sparkle"
                      style={{ transformOrigin: '90px 50px' }}
                    />
                  </g>
                ) : effectiveExpr === 'curious' ? (
                  /* CURIOUS: One eye slightly larger & rounder for adorable inquisitive tilt */
                  <g>
                    {renderGlowSquircleEye(leftCx, eyeCy - 1.5, 30, 31, 13, { brightSpark: true })}
                    {renderGlowSquircleEye(rightCx, eyeCy + 2, 24, 22, 9.5, { brightSpark: true })}
                  </g>
                ) : effectiveExpr === 'surprised' ? (
                  /* SURPRISED: Tall wide enlarged bright eyes */
                  <g>
                    {renderGlowSquircleEye(leftCx, eyeCy + 1, 28, 34, 13.5, { brightSpark: true })}
                    {renderGlowSquircleEye(rightCx, eyeCy + 1, 28, 34, 13.5, { brightSpark: true })}
                  </g>
                ) : effectiveExpr === 'thinking' ? (
                  /* THINKING: Slightly narrowed focused eyes glancing up */
                  <g>
                    {renderGlowSquircleEye(leftCx, eyeCy - 1, 27, 20, 8.5)}
                    {renderGlowSquircleEye(rightCx, eyeCy - 1, 27, 20, 8.5)}
                  </g>
                ) : effectiveExpr === 'sleepy' ? (
                  /* SLEEPY: Heavy drooping half-lidded horizontal glowing eyes */
                  <g
                    className="animate-pip-sleepy-droop"
                    style={{ transformOrigin: `90px ${eyeCy + 3}px` }}
                  >
                    <path
                      d={`M ${leftCx - 14} ${eyeCy + 2} Q ${leftCx} ${eyeCy + 9.5} ${leftCx + 14} ${eyeCy + 2}`}
                      fill="none"
                      stroke={`url(#eye-${uid})`}
                      strokeWidth="5.8"
                      strokeLinecap="round"
                      opacity="0.88"
                    />
                    <path
                      d={`M ${rightCx - 14} ${eyeCy + 2} Q ${rightCx} ${eyeCy + 9.5} ${rightCx + 14} ${eyeCy + 2}`}
                      fill="none"
                      stroke={`url(#eye-${uid})`}
                      strokeWidth="5.8"
                      strokeLinecap="round"
                      opacity="0.88"
                    />
                  </g>
                ) : effectiveExpr === 'sad' ? (
                  /* SAD: Soft drooping tilted periwinkle-blue eyes + animated teardrop */
                  <g>
                    {renderGlowSquircleEye(leftCx, eyeCy + 2, 26, 22, 9.5, { tiltDeg: -14 })}
                    {renderGlowSquircleEye(rightCx, eyeCy + 2, 26, 22, 9.5, { tiltDeg: 14 })}
                    {/* Delicate glowing teardrop */}
                    <path
                      d={`M ${leftCx - 10} ${eyeCy + 14} Q ${leftCx - 5.5} ${eyeCy + 21} ${leftCx - 10} ${eyeCy + 25} Q ${leftCx - 14.5} ${eyeCy + 21} ${leftCx - 10} ${eyeCy + 14} Z`}
                      fill="#7DD3FC"
                      className="animate-pip-tear-drop"
                      style={{ transformOrigin: `${leftCx - 10}px ${eyeCy + 18}px` }}
                    />
                  </g>
                ) : effectiveExpr === 'angry' ? (
                  /* PLAYFULLY GRUMPY: Sharply slanted glowing determined eyes */
                  <g fill={`url(#eye-${uid})`}>
                    <path d={`M ${leftCx - 15} ${eyeCy - 9} L ${leftCx + 14} ${eyeCy + 1} L ${leftCx + 11} ${eyeCy + 12} Q ${leftCx - 4} ${eyeCy + 15} ${leftCx - 14} ${eyeCy + 5} Z`} />
                    <path d={`M ${rightCx + 15} ${eyeCy - 9} L ${rightCx - 14} ${eyeCy + 1} L ${rightCx - 11} ${eyeCy + 12} Q ${rightCx + 4} ${eyeCy + 15} ${rightCx + 14} ${eyeCy + 5} Z`} />
                    <circle cx={leftCx - 5} cy={eyeCy + 1} r="2.1" fill="#FFFFFF" opacity="0.88" />
                    <circle cx={rightCx + 5} cy={eyeCy + 1} r="2.1" fill="#FFFFFF" opacity="0.88" />
                  </g>
                ) : effectiveExpr === 'confused' ? (
                  /* CONFUSED: Asymmetric squished & wide glowing eyes */
                  <g>
                    {renderGlowSquircleEye(leftCx, eyeCy - 2, 28, 30, 11.5, { brightSpark: true })}
                    {renderGlowSquircleEye(rightCx, eyeCy + 3, 25, 16, 7.5)}
                  </g>
                ) : effectiveExpr === 'cross-eyed' ? (
                  /* CROSS-EYED: Cute goofy inward-converged eyes */
                  <g>
                    {renderGlowSquircleEye(leftCx + 5.5, eyeCy + 1, 23, 25, 11)}
                    {renderGlowSquircleEye(rightCx - 5.5, eyeCy + 1, 23, 25, 11)}
                    <circle cx={leftCx + 10.5} cy={eyeCy + 1.5} r="4.5" fill="#0F172A" />
                    <circle cx={rightCx - 10.5} cy={eyeCy + 1.5} r="4.5" fill="#0F172A" />
                    <circle cx={leftCx + 9.2} cy={eyeCy - 0.3} r="1.7" fill="#FFFFFF" />
                    <circle cx={rightCx - 11.8} cy={eyeCy - 0.3} r="1.7" fill="#FFFFFF" />
                  </g>
                ) : effectiveExpr === 'error' ? (
                  /* ERROR / WORRIED: Concerned drooping coral eyes */
                  <g>
                    {renderGlowSquircleEye(leftCx, eyeCy + 2, 26, 22, 9, { tiltDeg: -10 })}
                    {renderGlowSquircleEye(rightCx, eyeCy + 2, 26, 22, 9, { tiltDeg: 10 })}
                  </g>
                ) : effectiveExpr === 'success' ? (
                  /* SUCCESS / LOVE: Vibrant glowing emerald-aqua heart eyes */
                  <g fill={`url(#eye-${uid})`}>
                    <path
                      d={`M ${leftCx} ${eyeCy + 13} C ${leftCx} ${eyeCy + 13} ${leftCx - 15} ${eyeCy + 3.5} ${leftCx - 15} ${eyeCy - 5} C ${leftCx - 15} ${eyeCy - 10.5} ${leftCx - 10.5} ${eyeCy - 14} ${leftCx - 6} ${eyeCy - 14} C ${leftCx - 3} ${eyeCy - 14} ${leftCx - 0.8} ${eyeCy - 12} ${leftCx} ${eyeCy - 9.8} C ${leftCx + 0.8} ${eyeCy - 12} ${leftCx + 3} ${eyeCy - 14} ${leftCx + 6} ${eyeCy - 14} C ${leftCx + 10.5} ${eyeCy - 14} ${leftCx + 15} ${eyeCy - 10.5} ${leftCx + 15} ${eyeCy - 5} C ${leftCx + 15} ${eyeCy + 3.5} ${leftCx} ${eyeCy + 13} ${leftCx} ${eyeCy + 13} Z`}
                    />
                    <circle cx={leftCx - 6.5} cy={eyeCy - 6} r="2.4" fill="#FFFFFF" opacity="0.92" />
                    <path
                      d={`M ${rightCx} ${eyeCy + 13} C ${rightCx} ${eyeCy + 13} ${rightCx - 15} ${eyeCy + 3.5} ${rightCx - 15} ${eyeCy - 5} C ${rightCx - 15} ${eyeCy - 10.5} ${rightCx - 10.5} ${eyeCy - 14} ${rightCx - 6} ${eyeCy - 14} C ${rightCx - 3} ${eyeCy - 14} ${rightCx - 0.8} ${eyeCy - 12} ${rightCx} ${eyeCy - 9.8} C ${rightCx + 0.8} ${eyeCy - 12} ${rightCx + 3} ${eyeCy - 14} ${rightCx + 6} ${eyeCy - 14} C ${rightCx + 10.5} ${eyeCy - 14} ${rightCx + 15} ${eyeCy - 10.5} ${rightCx + 15} ${eyeCy - 5} C ${rightCx + 15} ${eyeCy + 3.5} ${rightCx} ${eyeCy + 13} ${rightCx} ${eyeCy + 13} Z`}
                    />
                    <circle cx={rightCx - 6.5} cy={eyeCy - 6} r="2.4" fill="#FFFFFF" opacity="0.92" />
                  </g>
                ) : effectiveExpr === 'star' ? (
                  /* STAR: Luminous 4-point star eyes */
                  <g fill={`url(#eye-${uid})`}>
                    <path
                      d={`M ${leftCx} ${eyeCy - 15} L ${leftCx + 4.8} ${eyeCy - 4.8} L ${leftCx + 15} ${eyeCy} L ${leftCx + 4.8} ${eyeCy + 4.8} L ${leftCx} ${eyeCy + 15} L ${leftCx - 4.8} ${eyeCy + 4.8} L ${leftCx - 15} ${eyeCy} L ${leftCx - 4.8} ${eyeCy - 4.8} Z`}
                    />
                    <path
                      d={`M ${rightCx} ${eyeCy - 15} L ${rightCx + 4.8} ${eyeCy - 4.8} L ${rightCx + 15} ${eyeCy} L ${rightCx + 4.8} ${eyeCy + 4.8} L ${rightCx} ${eyeCy + 15} L ${rightCx - 4.8} ${eyeCy + 4.8} L ${rightCx - 15} ${eyeCy} L ${rightCx - 4.8} ${eyeCy - 4.8} Z`}
                    />
                    <circle cx={leftCx} cy={eyeCy} r="3" fill="#FFFFFF" opacity="0.88" />
                    <circle cx={rightCx} cy={eyeCy} r="3" fill="#FFFFFF" opacity="0.88" />
                  </g>
                ) : effectiveExpr === 'loading' ? (
                  /* LOADING: Dual orbital cyan scanner rings */
                  <g>
                    <g className="animate-pip-spin" style={{ transformOrigin: `${leftCx}px ${eyeCy}px` }}>
                      <circle cx={leftCx} cy={eyeCy} r="12" stroke="#1E3A5F" strokeWidth="3.5" fill="none" />
                      <path
                        d={`M ${leftCx} ${eyeCy - 12} A 12 12 0 0 1 ${leftCx + 12} ${eyeCy}`}
                        stroke={palette.bright}
                        strokeWidth="4"
                        strokeLinecap="round"
                        fill="none"
                      />
                    </g>
                    <g className="animate-pip-spin" style={{ transformOrigin: `${rightCx}px ${eyeCy}px` }}>
                      <circle cx={rightCx} cy={eyeCy} r="12" stroke="#1E3A5F" strokeWidth="3.5" fill="none" />
                      <path
                        d={`M ${rightCx} ${eyeCy - 12} A 12 12 0 0 1 ${rightCx + 12} ${eyeCy}`}
                        stroke={palette.bright}
                        strokeWidth="4"
                        strokeLinecap="round"
                        fill="none"
                      />
                    </g>
                  </g>
                ) : effectiveExpr === 'covering-eyes' ? (
                  /* COVERING EYES: Soft bashful closed arcs peeking behind hands */
                  <g fill="none" stroke={palette.main} strokeWidth="3.5" strokeLinecap="round" opacity="0.8">
                    <path d={`M ${leftCx - 10} ${eyeCy + 2} Q ${leftCx} ${eyeCy + 8} ${leftCx + 10} ${eyeCy + 2}`} />
                    <path d={`M ${rightCx - 10} ${eyeCy + 2} Q ${rightCx} ${eyeCy + 8} ${rightCx + 10} ${eyeCy + 2}`} />
                  </g>
                ) : (
                  /* IDLE / LOOKING: Iconic luminous EMO rounded-squircle glowing cyan eyes */
                  <g>
                    {renderGlowSquircleEye(leftCx, eyeCy, 28, 28, 10.5, { brightSpark: true })}
                    {renderGlowSquircleEye(rightCx, eyeCy, 28, 28, 10.5, { brightSpark: true })}
                  </g>
                )}
              </g>

              {/* Thinking Animated Dots inside Upper Visor */}
              {effectiveExpr === 'thinking' && (
                <g fill={palette.bright}>
                  <circle cx="80" cy="41.5" r="2.1" className="animate-pip-think-dot-1" />
                  <circle cx="90" cy="41.5" r="2.1" className="animate-pip-think-dot-2" />
                  <circle cx="100" cy="41.5" r="2.1" className="animate-pip-think-dot-3" />
                </g>
              )}

              {/* ================= EXPRESSIVE DIGITAL MOUTH ================= */}
              <g filter={`url(#glow-${uid})`}>
                {effectiveExpr === 'excited' || effectiveExpr === 'greeting' ? (
                  <path
                    d="M78 88 Q90 101 102 88 Z"
                    fill={`url(#eye-${uid})`}
                    stroke={palette.bright}
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                ) : effectiveExpr === 'happy' || effectiveExpr === 'success' || effectiveExpr === 'waving' ? (
                  <path
                    d="M79 88 Q90 98 101 88"
                    stroke={palette.mouth}
                    strokeWidth="3.6"
                    strokeLinecap="round"
                    fill="none"
                  />
                ) : effectiveExpr === 'wink' ? (
                  <path
                    d="M80 91 Q90 96.5 101 87.5"
                    stroke={palette.mouth}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    fill="none"
                  />
                ) : effectiveExpr === 'curious' ? (
                  <ellipse
                    cx="92"
                    cy="91"
                    rx="3.8"
                    ry="4.2"
                    fill="none"
                    stroke={palette.mouth}
                    strokeWidth="2.8"
                  />
                ) : effectiveExpr === 'surprised' ? (
                  <ellipse
                    cx="90"
                    cy="92"
                    rx="4.8"
                    ry="5.8"
                    fill="none"
                    stroke={palette.mouth}
                    strokeWidth="2.9"
                  />
                ) : effectiveExpr === 'confused' ? (
                  <path
                    d="M79 92 Q84.5 88 90 92 T101 91"
                    stroke={palette.mouth}
                    strokeWidth="3"
                    strokeLinecap="round"
                    fill="none"
                  />
                ) : effectiveExpr === 'cross-eyed' ? (
                  <path
                    d="M76 92 Q80.5 87 85 92 T94 92 T103 92"
                    stroke={palette.mouth}
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    fill="none"
                  />
                ) : effectiveExpr === 'sad' || effectiveExpr === 'error' ? (
                  <path
                    d="M80 96 Q90 86.5 100 96"
                    stroke={palette.mouth}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    fill="none"
                  />
                ) : effectiveExpr === 'angry' ? (
                  <path
                    d="M82 94 Q90 88.5 98 94"
                    stroke={palette.mouth}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    fill="none"
                  />
                ) : effectiveExpr === 'thinking' || effectiveExpr === 'loading' ? (
                  <path
                    d="M83 91 L97 91"
                    stroke={palette.mouth}
                    strokeWidth="2.9"
                    strokeLinecap="round"
                  />
                ) : effectiveExpr === 'sleepy' ? (
                  <circle cx="90" cy="91.5" r="3" stroke={palette.mouth} strokeWidth="2.3" fill="none" />
                ) : effectiveExpr === 'covering-eyes' ? (
                  <path
                    d="M84 90 Q90 95 96 90"
                    stroke={palette.mouth}
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    fill="none"
                  />
                ) : effectiveExpr === 'star' ? (
                  <path
                    d="M80 88 Q90 97.5 100 88"
                    stroke={palette.mouth}
                    strokeWidth="3.4"
                    strokeLinecap="round"
                    fill="none"
                  />
                ) : (
                  /* IDLE: Cute gentle confident smile arc */
                  <path
                    d="M82 88.5 Q90 95 98 88.5"
                    stroke={palette.mouth}
                    strokeWidth="3"
                    strokeLinecap="round"
                    fill="none"
                  />
                )}
              </g>

              {/* Diagonal Curved Glossy Visor Glass Reflection */}
              <path
                d="M42 36 L112 36 C96 50 76 58 40 72 L40 48 C40 41 41 37 42 36 Z"
                fill={`url(#sheen-${uid})`}
              />
              {/* Bottom Subtle Horizontal Rim Highlight */}
              <path
                d="M52 105 Q90 108 128 105"
                stroke={palette.earLed}
                strokeWidth="1.2"
                fill="none"
                opacity="0.34"
              />
            </g>

            {/* ================= FLOATING MICRO-REACTION ACCENTS (Outside Visor) ================= */}
            {effectiveExpr === 'sleepy' && (
              <g fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800" fill="#7DD3FC">
                <text x="134" y="34" fontSize="11" className="animate-pip-zzz-float">
                  z
                </text>
                <text
                  x="144"
                  y="24"
                  fontSize="14"
                  className="animate-pip-zzz-float"
                  style={{ animationDelay: '0.8s' }}
                >
                  Z
                </text>
              </g>
            )}

            {(effectiveExpr === 'curious' || effectiveExpr === 'confused') && (
              <text
                x="139"
                y="34"
                fill={effectiveExpr === 'confused' ? '#FCD34D' : palette.bright}
                fontSize="20"
                fontWeight="800"
                fontFamily="Plus Jakarta Sans, sans-serif"
                className="animate-pip-question"
                style={{ transformOrigin: '144px 28px' }}
              >
                ?
              </text>
            )}

            {effectiveExpr === 'surprised' && (
              <g stroke={palette.bright} strokeWidth="2.6" strokeLinecap="round">
                <line x1="142" y1="22" x2="147" y2="14" />
                <line x1="149" y1="30" x2="157" y2="27" />
                <line x1="38" y1="22" x2="33" y2="14" />
              </g>
            )}

            {effectiveExpr === 'excited' && (
              <g fill="#7CF7FF">
                <path
                  d="M144 20 L146 25 L151 27 L146 29 L144 34 L142 29 L137 27 L142 25 Z"
                  className="animate-pip-sparkle"
                  style={{ transformOrigin: '144px 27px' }}
                />
                <path
                  d="M35 24 L36.6 27.6 L40.2 29.2 L36.6 30.8 L35 34.4 L33.4 30.8 L29.8 29.2 L33.4 27.6 Z"
                  className="animate-pip-sparkle"
                  style={{ transformOrigin: '35px 29.2px', animationDelay: '0.4s' }}
                />
              </g>
            )}

            {/* ================= ARTICULATED HANDS COVERING EYES (Password Privacy Shield) ================= */}
            <g
              style={{
                transform: showHandsCovering
                  ? 'translateY(0px) scale(1)'
                  : 'translateY(56px) scale(0.84)',
                opacity: showHandsCovering ? 1 : 0,
                transformOrigin: '90px 92px',
                transition:
                  'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease',
                pointerEvents: 'none',
              }}
            >
              {/* Left Hand */}
              <g transform="rotate(-11 66 67)">
                <rect
                  x="46"
                  y="51"
                  width="38"
                  height="30"
                  rx="15"
                  fill={`url(#silver-${uid})`}
                  stroke="#64748B"
                  strokeWidth="1.6"
                />
                <path
                  d="M58 53 L58 65 M66 52.5 L66 65 M74 53 L74 65"
                  stroke="#94A3B8"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
                <circle cx="66" cy="73" r="2.6" fill={palette.earLed} opacity="0.82" />
              </g>
              {/* Right Hand */}
              <g transform="rotate(11 114 67)">
                <rect
                  x="96"
                  y="51"
                  width="38"
                  height="30"
                  rx="15"
                  fill={`url(#silver-${uid})`}
                  stroke="#64748B"
                  strokeWidth="1.6"
                />
                <path
                  d="M106 53 L106 65 M114 52.5 L114 65 M122 53 L122 65"
                  stroke="#94A3B8"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
                <circle cx="114" cy="73" r="2.6" fill={palette.earLed} opacity="0.82" />
              </g>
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
