import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PipExpression } from '../types';

export interface PipRobotCompanionProps {
  expression?: PipExpression;
  /** Horizontal eye/gaze shift in range -1..1 */
  gazeX?: number;
  /** Vertical eye/gaze shift in range -1..1 */
  gazeY?: number;
  antennaState?: 'neutral' | 'error' | 'success' | 'active';
  headMotion?: 'none' | 'nod' | 'shake' | 'rise';
  /** Trigger key to replay nod/shake motion cleanly */
  motionNonce?: number;
  /** Run 14-second idle choreography & cursor tracking when expression === 'idle' */
  autoCycle?: boolean;
  /** Track pointer subtly around Pip */
  trackCursor?: boolean;
  /** Size preset */
  size?: 'xs' | 'sm' | 'md' | 'lg';
  statusMessage?: string;
  statusTone?: 'neutral' | 'error' | 'success';
  className?: string;
  onClick?: () => void;
}

const COLS = 19;
const ROWS = 14;

type LedColor = string;

interface DotGridCell {
  color: LedColor;
  glow?: boolean;
}

const EYE_CYAN = '#67E8F9';
const EYE_SOFT = '#BAE6FD';
const EYE_GREEN = '#34D399';
const EYE_RED = '#FF4D4F';
const EYE_ROSE = '#FB7185';
const EYE_GOLD = '#FBBF24';
const EYE_SLEEP = '#93C5FD';

const STAR_5X5: [number, number][] = [
  [0, 2],
  [1, 2],
  [2, 0], [2, 1], [2, 2], [2, 3], [2, 4],
  [3, 1], [3, 2], [3, 3],
  [4, 0], [4, 4],
];

const HEART_5X5: [number, number][] = [
  [0, 1], [0, 3],
  [1, 0], [1, 1], [1, 2], [1, 3], [1, 4],
  [2, 0], [2, 1], [2, 2], [2, 3], [2, 4],
  [3, 1], [3, 2], [3, 3],
  [4, 2],
];

const CROSS_5X5: [number, number][] = [
  [0, 0], [0, 4],
  [1, 1], [1, 3],
  [2, 2],
  [3, 1], [3, 3],
  [4, 0], [4, 4],
];

const RING_8: [number, number][] = [
  [-2, 0], [-1, 1], [0, 2], [1, 1],
  [2, 0], [1, -1], [0, -2], [-1, -1],
];

function buildDotMatrix(
  expr: PipExpression,
  gazeX: number,
  gazeY: number,
  tick: number,
  reducedMotion: boolean
): (DotGridCell | null)[][] {
  const grid: (DotGridCell | null)[][] = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => null)
  );

  const setDot = (r: number, c: number, color: LedColor, glow = true) => {
    if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
      grid[r][c] = { color, glow };
    }
  };

  const dx = reducedMotion ? 0 : Math.max(-2, Math.min(2, Math.round(gazeX * 1.6)));
  const dy = reducedMotion ? 0 : Math.max(-1, Math.min(1, Math.round(gazeY * 1.1)));

  const leftCx = 5 + dx;
  const rightCx = 13 + dx;
  const cy = 6 + dy;

  if (expr === 'blink') {
    for (let c = leftCx - 2; c <= leftCx + 2; c++) setDot(6, c, EYE_SOFT);
    for (let c = rightCx - 2; c <= rightCx + 2; c++) setDot(6, c, EYE_SOFT);
    return grid;
  }

  if (expr === 'idle' || expr === 'read') {
    const color = expr === 'read' ? '#38BDF8' : EYE_CYAN;
    // Rounded 3x5 / 3x4 robot eyes
    const eyeRows = expr === 'read' ? [-1, 0, 1] : [-2, -1, 0, 1, 2];
    [leftCx, rightCx].forEach((cx) => {
      eyeRows.forEach((dr) => {
        [-1, 0, 1].forEach((dc) => {
          // Round corners slightly for 5-row tall eye
          if (Math.abs(dr) === 2 && Math.abs(dc) === 1) return;
          setDot(cy + dr, cx + dc, color);
        });
      });
      // Highlight sparkle pixel
      setDot(cy - 1, cx - 1, '#FFFFFF', true);
    });
    if (expr === 'read') {
      // Subtle scanning indicator bar under screen
      const scanC = 6 + (tick % 7);
      setDot(11, scanC, '#38BDF8', true);
      setDot(11, scanC + 1, EYE_SOFT, false);
    }
    return grid;
  }

  if (expr === 'happy') {
    // Cheerful ^^ arches + emerald cheek accents
    [5, 13].forEach((cx) => {
      setDot(4, cx, EYE_GREEN);
      setDot(5, cx - 1, EYE_GREEN);
      setDot(5, cx + 1, EYE_GREEN);
      setDot(6, cx - 2, EYE_GREEN);
      setDot(6, cx + 2, EYE_GREEN);
    });
    // Happy rosy/mint cheeks
    setDot(9, 2, EYE_CYAN, false);
    setDot(9, 3, EYE_CYAN, false);
    setDot(9, 15, EYE_CYAN, false);
    setDot(9, 16, EYE_CYAN, false);
    // Cute tiny smile curve
    setDot(10, 8, EYE_GREEN);
    setDot(10, 9, EYE_GREEN);
    setDot(10, 10, EYE_GREEN);
    return grid;
  }

  if (expr === 'cross') {
    CROSS_5X5.forEach(([dr, dc]) => {
      setDot(4 + dr, 3 + dc, EYE_RED);
      setDot(4 + dr, 11 + dc, EYE_RED);
    });
    // Frown dots
    setDot(11, 8, EYE_RED, false);
    setDot(10, 9, EYE_RED, false);
    setDot(11, 10, EYE_RED, false);
    return grid;
  }

  if (expr === 'shy') {
    // Shy curved eyes peeking + warm blush cheeks
    [5, 13].forEach((cx) => {
      setDot(5, cx - 1, EYE_GOLD);
      setDot(5, cx, EYE_GOLD);
      setDot(5, cx + 1, EYE_GOLD);
      setDot(6, cx - 2, EYE_GOLD);
      setDot(6, cx + 2, EYE_GOLD);
    });
    setDot(8, 2, EYE_ROSE);
    setDot(8, 3, EYE_ROSE);
    setDot(9, 2, EYE_ROSE, false);
    setDot(8, 15, EYE_ROSE);
    setDot(8, 16, EYE_ROSE);
    setDot(9, 16, EYE_ROSE, false);
    return grid;
  }

  if (expr === 'star') {
    const pulse = tick % 2 === 0 ? EYE_GOLD : '#FDE68A';
    STAR_5X5.forEach(([dr, dc]) => {
      setDot(4 + dr, 3 + dc, pulse);
      setDot(4 + dr, 11 + dc, pulse);
    });
    setDot(11, 9, EYE_CYAN, false);
    return grid;
  }

  if (expr === 'heart') {
    const pulse = tick % 2 === 0 ? EYE_ROSE : '#F43F5E';
    HEART_5X5.forEach(([dr, dc]) => {
      setDot(4 + dr, 3 + dc, pulse);
      setDot(4 + dr, 11 + dc, pulse);
    });
    // Tiny corner sparkles
    if (tick % 2 === 0) {
      setDot(2, 9, EYE_GOLD, true);
      setDot(11, 1, EYE_ROSE, false);
      setDot(11, 17, EYE_ROSE, false);
    } else {
      setDot(3, 9, EYE_GOLD, true);
    }
    return grid;
  }

  if (expr === 'loading') {
    const headIdx = reducedMotion ? 0 : tick % RING_8.length;
    [5, 13].forEach((cx) => {
      RING_8.forEach(([dr, dc], idx) => {
        const dist = (idx - headIdx + RING_8.length) % RING_8.length;
        if (dist === 0) setDot(6 + dr, cx + dc, '#FFFFFF', true);
        else if (dist === 1 || dist === 7) setDot(6 + dr, cx + dc, '#38BDF8', true);
        else if (dist === 2 || dist === 6) setDot(6 + dr, cx + dc, '#0284C7', false);
      });
    });
    return grid;
  }

  // sleepy
  for (let c = 3; c <= 7; c++) setDot(7, c, EYE_SLEEP, false);
  for (let c = 11; c <= 15; c++) setDot(7, c, EYE_SLEEP, false);
  setDot(8, 4, EYE_SLEEP, false);
  setDot(8, 5, EYE_SLEEP, false);
  setDot(8, 6, EYE_SLEEP, false);
  setDot(8, 12, EYE_SLEEP, false);
  setDot(8, 13, EYE_SLEEP, false);
  setDot(8, 14, EYE_SLEEP, false);
  // Floating Z dot cue
  const zOffset = reducedMotion ? 0 : tick % 2;
  setDot(2 - zOffset, 16, EYE_SOFT, true);
  setDot(2 - zOffset, 17, EYE_SOFT, true);
  setDot(3 - zOffset, 16, EYE_SOFT, false);
  return grid;
}

const SIZE_MAP = {
  xs: { headW: 72, headH: 56, scale: 'text-[10px]' },
  sm: { headW: 96, headH: 74, scale: 'text-[11px]' },
  md: { headW: 124, headH: 94, scale: 'text-xs' },
  lg: { headW: 152, headH: 114, scale: 'text-xs' },
};

export const PipRobotCompanion: React.FC<PipRobotCompanionProps> = ({
  expression = 'idle',
  gazeX = 0,
  gazeY = 0,
  antennaState,
  headMotion = 'none',
  motionNonce = 0,
  autoCycle = true,
  trackCursor = true,
  size = 'md',
  statusMessage,
  statusTone = 'neutral',
  className = '',
  onClick,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [cursorGaze, setCursorGaze] = useState({ x: 0, y: 0 });
  const [cycleTick, setCycleTick] = useState(0);
  const [blinkActive, setBlinkActive] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Single lightweight interval driving loading spinner, natural blink, and 14-second idle cycle
  useEffect(() => {
    if (reducedMotion) return;
    const intervalMs = expression === 'loading' ? 110 : 420;
    const timer = window.setInterval(() => {
      setCycleTick((t) => (t + 1) % 34); // ~14.28s loop at 420ms/tick
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [expression, reducedMotion]);

  // Natural automatic blink every ~4.5s when idle/happy
  useEffect(() => {
    if (reducedMotion) return;
    if (expression !== 'idle' && expression !== 'happy') {
      setBlinkActive(false);
      return;
    }
    const blinkInterval = window.setInterval(() => {
      setBlinkActive(true);
      window.setTimeout(() => setBlinkActive(false), 180);
    }, 4600);
    return () => window.clearInterval(blinkInterval);
  }, [expression, reducedMotion]);

  // Subtle lightweight cursor gaze tracking
  useEffect(() => {
    if (!trackCursor || reducedMotion) return;
    let rafId: number | null = null;
    let latestEvent: PointerEvent | null = null;

    const flush = () => {
      rafId = null;
      if (!latestEvent || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const nx = Math.max(-1, Math.min(1, (latestEvent.clientX - cx) / 260));
      const ny = Math.max(-1, Math.min(1, (latestEvent.clientY - cy) / 220));
      setCursorGaze({ x: nx, y: ny });
    };

    const onPointerMove = (e: PointerEvent) => {
      latestEvent = e;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(flush);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [trackCursor, reducedMotion]);

  // Resolve active visual expression (incorporating 14-second idle choreography when idle)
  const resolvedExpression: PipExpression = useMemo(() => {
    if (blinkActive && expression === 'idle') return 'blink';
    if (!autoCycle || reducedMotion || expression !== 'idle') return expression;

    // 14-second choreography across 34 ticks (~420ms each)
    if (cycleTick >= 10 && cycleTick <= 15) return 'read';
    if (cycleTick === 16) return 'blink';
    if (cycleTick >= 17 && cycleTick <= 22) return 'happy';
    if (cycleTick >= 25 && cycleTick <= 29) return 'star';
    if (cycleTick === 30) return 'blink';
    return 'idle';
  }, [autoCycle, blinkActive, cycleTick, expression, reducedMotion]);

  const resolvedGaze = useMemo(() => {
    if (Math.abs(gazeX) > 0.01 || Math.abs(gazeY) > 0.01) {
      return { x: gazeX, y: gazeY };
    }
    if (autoCycle && expression === 'idle' && resolvedExpression === 'read' && Math.abs(cursorGaze.x) < 0.15) {
      // Gentle look left-right during 14s idle choreography
      const swing = Math.sin((cycleTick - 10) * 0.9) * 0.85;
      return { x: swing, y: 0 };
    }
    return cursorGaze;
  }, [autoCycle, cursorGaze, cycleTick, expression, gazeX, gazeY, resolvedExpression]);

  const resolvedAntenna: 'neutral' | 'error' | 'success' | 'active' = useMemo(() => {
    if (antennaState) return antennaState;
    if (resolvedExpression === 'cross') return 'error';
    if (resolvedExpression === 'happy' || resolvedExpression === 'star' || resolvedExpression === 'heart') {
      return 'success';
    }
    if (resolvedExpression === 'read' || resolvedExpression === 'loading') return 'active';
    return 'neutral';
  }, [antennaState, resolvedExpression]);

  const ledPalette = useMemo(() => {
    if (resolvedAntenna === 'error') {
      return {
        core: '#EF4444',
        glow: 'rgba(239, 68, 68, 0.7)',
        ring: 'rgba(239, 68, 68, 0.25)',
      };
    }
    if (resolvedAntenna === 'success') {
      return {
        core: '#10B981',
        glow: 'rgba(16, 185, 129, 0.72)',
        ring: 'rgba(16, 185, 129, 0.25)',
      };
    }
    if (resolvedAntenna === 'active') {
      return {
        core: '#1677FF',
        glow: 'rgba(22, 119, 255, 0.7)',
        ring: 'rgba(22, 119, 255, 0.24)',
      };
    }
    return {
      core: '#38BDF8',
      glow: 'rgba(56, 189, 248, 0.55)',
      ring: 'rgba(56, 189, 248, 0.18)',
    };
  }, [resolvedAntenna]);

  const dotMatrix = useMemo(
    () => buildDotMatrix(resolvedExpression, resolvedGaze.x, resolvedGaze.y, cycleTick, reducedMotion),
    [resolvedExpression, resolvedGaze.x, resolvedGaze.y, cycleTick, reducedMotion]
  );

  const dims = SIZE_MAP[size];
  const motionClass =
    headMotion === 'shake'
      ? 'animate-pip-shake'
      : headMotion === 'nod'
      ? 'animate-pip-nod'
      : headMotion === 'rise'
      ? 'animate-pip-rise'
      : !reducedMotion
      ? 'animate-pip-float'
      : '';

  // Hand poses for expressive interactivity
  const isShy = resolvedExpression === 'shy';
  const isCelebrating =
    resolvedExpression === 'happy' ||
    resolvedExpression === 'heart' ||
    resolvedExpression === 'star';
  const isWaving = autoCycle && expression === 'idle' && cycleTick >= 18 && cycleTick <= 22;

  return (
    <div
      ref={containerRef}
      onClick={onClick}
      className={`inline-flex flex-col items-center select-none ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      {/* Head + Antenna + Ear Lights + Articulated Hands */}
      <div
        key={`${headMotion}-${motionNonce}`}
        className={`relative flex flex-col items-center ${motionClass}`}
        style={{
          transform: !reducedMotion
            ? `perspective(420px) rotateY(${(resolvedGaze.x * 5).toFixed(1)}deg) rotateX(${(-resolvedGaze.y * 4).toFixed(1)}deg)`
            : undefined,
          transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {/* Top Glowing Antenna */}
        <div className="flex flex-col items-center -mb-1 z-10">
          <div
            className="w-3.5 h-3.5 rounded-full border border-white/80 transition-colors duration-250"
            style={{
              backgroundColor: ledPalette.core,
              boxShadow: `0 0 12px ${ledPalette.glow}, 0 0 22px ${ledPalette.ring}`,
            }}
          />
          <div className="w-1 h-2.5 rounded-full bg-gradient-to-b from-slate-300 to-slate-400" />
        </div>

        {/* Robot Chassis Row with Ear Lights + Screen */}
        <div className="relative flex items-center justify-center">
          {/* Left Ear Light Pod */}
          <div
            className="w-2.5 h-7 -mr-1 rounded-l-full bg-white border border-slate-200/90 shadow-xs flex items-center justify-center z-0"
            aria-hidden="true"
          >
            <span
              className="w-1.5 h-4 rounded-full transition-colors duration-250"
              style={{
                backgroundColor: ledPalette.core,
                boxShadow: `0 0 8px ${ledPalette.glow}`,
              }}
            />
          </div>

          {/* Main White Rounded Robot Head */}
          <div
            className="relative rounded-[24px] p-2 bg-gradient-to-b from-white via-[#F8FAFC] to-[#E6EEF7] border border-slate-200/90 shadow-[0_12px_28px_rgba(15,30,51,0.13),inset_0_2px_4px_rgba(255,255,255,0.9)] z-10 flex items-center justify-center"
            style={{ width: dims.headW, height: dims.headH }}
          >
            {/* Dark LED Bezel + True 19x14 Dot Matrix SVG */}
            <div className="w-full h-full rounded-[17px] bg-[#09111E] border border-slate-800/90 shadow-[inset_0_2px_8px_rgba(0,0,0,0.8)] relative overflow-hidden flex items-center justify-center p-1.5">
              {/* Top subtle glass sheen */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-1 top-0.5 h-2.5 rounded-full bg-gradient-to-b from-white/12 to-transparent"
              />
              <svg
                viewBox={`0 0 ${COLS * 10} ${ROWS * 10}`}
                className="w-full h-full overflow-visible"
                role="img"
                aria-label={`Pip robot companion expression: ${resolvedExpression}`}
              >
                {dotMatrix.map((row, rIdx) =>
                  row.map((cell, cIdx) => {
                    const cx = cIdx * 10 + 5;
                    const cyPos = rIdx * 10 + 5;
                    if (!cell) {
                      return (
                        <circle
                          key={`${rIdx}-${cIdx}`}
                          cx={cx}
                          cy={cyPos}
                          r={1.7}
                          fill="rgba(148, 163, 184, 0.08)"
                        />
                      );
                    }
                    return (
                      <g key={`${rIdx}-${cIdx}`}>
                        {cell.glow && (
                          <circle
                            cx={cx}
                            cy={cyPos}
                            r={4.2}
                            fill={cell.color}
                            opacity={0.28}
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={cyPos}
                          r={2.9}
                          fill={cell.color}
                        />
                      </g>
                    );
                  })
                )}
              </svg>
            </div>
          </div>

          {/* Right Ear Light Pod */}
          <div
            className="w-2.5 h-7 -ml-1 rounded-r-full bg-white border border-slate-200/90 shadow-xs flex items-center justify-center z-0"
            aria-hidden="true"
          >
            <span
              className="w-1.5 h-4 rounded-full transition-colors duration-250"
              style={{
                backgroundColor: ledPalette.core,
                boxShadow: `0 0 8px ${ledPalette.glow}`,
              }}
            />
          </div>

          {/* Left Articulated Hand */}
          <div
            aria-hidden="true"
            className="absolute -left-3.5 bottom-0 w-4 h-5 rounded-full bg-gradient-to-b from-white to-[#E2EAF4] border border-slate-200/90 shadow-md z-20 transition-all duration-300"
            style={{
              transform: isShy
                ? 'translate(18px, -22px) rotate(22deg) scale(1.08)'
                : isCelebrating
                ? 'translate(-2px, -8px) rotate(-18deg)'
                : resolvedExpression === 'cross'
                ? 'translate(-1px, 3px) rotate(8deg)'
                : 'translate(0px, 2px) rotate(0deg)',
            }}
          />

          {/* Right Articulated Hand */}
          <div
            aria-hidden="true"
            className="absolute -right-3.5 bottom-0 w-4 h-5 rounded-full bg-gradient-to-b from-white to-[#E2EAF4] border border-slate-200/90 shadow-md z-20 transition-all duration-300"
            style={{
              transform: isShy
                ? 'translate(-18px, -22px) rotate(-22deg) scale(1.08)'
                : isWaving || isCelebrating
                ? 'translate(3px, -11px) rotate(22deg)'
                : resolvedExpression === 'cross'
                ? 'translate(1px, 3px) rotate(-8deg)'
                : 'translate(0px, 2px) rotate(0deg)',
            }}
          />
        </div>

        {/* Subtle Hardware Shadow Pill */}
        <div
          aria-hidden="true"
          className="mt-1.5 h-1.5 w-14 rounded-full bg-[#0F1E33]/12 blur-[2px]"
        />
      </div>

      {/* Optional Compact Speech / Validation Status Chip */}
      {statusMessage && (
        <div
          className={`mt-2 px-3 py-1 rounded-xl border text-center font-medium leading-snug max-w-[240px] transition-all duration-200 ${dims.scale} ${
            statusTone === 'error'
              ? 'bg-red-50 border-red-200 text-red-700 shadow-xs'
              : statusTone === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 shadow-xs'
              : 'bg-white/90 border-slate-200/90 text-[#334155] shadow-xs'
          }`}
        >
          {statusMessage}
        </div>
      )}
    </div>
  );
};
