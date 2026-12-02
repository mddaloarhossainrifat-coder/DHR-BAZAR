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

const COLS = 21;
const ROWS = 15;

type LedColor = string;

interface DotGridCell {
  color: LedColor;
  glow?: boolean;
  dim?: boolean;
}

const EYE_CYAN = '#67E8F9';
const EYE_SOFT = '#BAE6FD';
const EYE_WHITE = '#FFFFFF';
const EYE_GREEN = '#34D399';
const EYE_RED = '#FF4D4F';
const EYE_AMBER = '#FBBF24';
const EYE_ROSE = '#FB7185';
const EYE_SLEEP = '#93C5FD';
const EYE_PUPIL = '#0B1324';

const STAR_5X5: [number, number][] = [
  [0, 2],
  [1, 1], [1, 2], [1, 3],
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

const RING_8: [number, number][] = [
  [-2, 0], [-2, 1], [-1, 2], [0, 2],
  [1, 2], [2, 1], [2, 0], [2, -1],
  [1, -2], [0, -2], [-1, -2], [-2, -1],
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

  const setDot = (r: number, c: number, color: LedColor, glow = true, dim = false) => {
    if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
      grid[r][c] = { color, glow, dim };
    }
  };

  const dx = reducedMotion ? 0 : Math.max(-2, Math.min(2, Math.round(gazeX * 1.6)));
  const dy = reducedMotion ? 0 : Math.max(-1, Math.min(1, Math.round(gazeY * 1.1)));

  // Symmetric center columns on 21-col grid (center col = 10)
  const leftBase = 5;
  const rightBase = 15;
  const leftCx = leftBase + dx;
  const rightCx = rightBase + dx;
  const cy = 6 + dy;

  const drawCuteSmile = (row: number, color: LedColor, wide = false, open = false) => {
    if (wide) {
      setDot(row - 1, 7, color, true);
      setDot(row, 8, color, true);
      setDot(row, 9, color, true);
      setDot(row, 10, color, true);
      setDot(row, 11, color, true);
      setDot(row, 12, color, true);
      setDot(row - 1, 13, color, true);
      if (open) {
        setDot(row + 1, 9, EYE_ROSE, false);
        setDot(row + 1, 10, EYE_ROSE, false);
        setDot(row + 1, 11, EYE_ROSE, false);
      }
    } else {
      setDot(row - 1, 8, color, false);
      setDot(row, 9, color, true);
      setDot(row, 10, color, true);
      setDot(row, 11, color, true);
      setDot(row - 1, 12, color, false);
    }
  };

  // BLINK
  if (expr === 'blink') {
    [leftCx, rightCx].forEach((cx) => {
      setDot(6, cx - 2, EYE_SOFT, false);
      setDot(6, cx - 1, EYE_CYAN, true);
      setDot(6, cx, EYE_CYAN, true);
      setDot(6, cx + 1, EYE_CYAN, true);
      setDot(6, cx + 2, EYE_SOFT, false);
    });
    drawCuteSmile(11, EYE_SOFT);
    return grid;
  }

  // IDLE & READ (Expressive luminous eyes + cute gentle mouth)
  if (expr === 'idle' || expr === 'read') {
    const color = expr === 'read' ? '#38BDF8' : EYE_CYAN;
    const eyeRows = expr === 'read' ? [-1, 0, 1] : [-2, -1, 0, 1, 2];
    [leftCx, rightCx].forEach((cx) => {
      eyeRows.forEach((dr) => {
        [-1, 0, 1].forEach((dc) => {
          if (Math.abs(dr) === 2 && Math.abs(dc) === 1) return;
          setDot(cy + dr, cx + dc, color, true);
        });
      });
      // Soft side glow on middle rows
      setDot(cy, cx - 2, EYE_SOFT, false, true);
      setDot(cy, cx + 2, EYE_SOFT, false, true);
      // Specular sparkle highlight
      setDot(cy - 1, cx - 1, EYE_WHITE, true);
    });

    if (expr === 'read') {
      // Focused tiny mouth + reading progress cue
      setDot(11, 9, EYE_SOFT, false);
      setDot(11, 10, '#38BDF8', true);
      setDot(11, 11, EYE_SOFT, false);
      const scanC = 6 + (tick % 9);
      setDot(13, scanC, '#38BDF8', true);
      setDot(13, Math.min(14, scanC + 1), EYE_SOFT, false);
    } else {
      const smilePulse = tick % 8 === 0;
      drawCuteSmile(11, smilePulse ? EYE_GREEN : EYE_CYAN);
    }
    return grid;
  }

  // HAPPY (Warm joyful curved eyes + rosy cheeks + animated cheerful smile)
  if (expr === 'happy') {
    const bounce = !reducedMotion && tick % 4 === 0 ? -1 : 0;
    [leftBase, rightBase].forEach((cx) => {
      setDot(4 + bounce, cx - 1, EYE_GREEN, true);
      setDot(4 + bounce, cx, EYE_GREEN, true);
      setDot(4 + bounce, cx + 1, EYE_GREEN, true);
      setDot(5 + bounce, cx - 2, EYE_GREEN, true);
      setDot(5 + bounce, cx + 2, EYE_GREEN, true);
      setDot(6 + bounce, cx - 3, EYE_CYAN, false);
      setDot(6 + bounce, cx + 3, EYE_CYAN, false);
    });
    // Soft rosy cheeks
    setDot(8, 2, EYE_ROSE, false);
    setDot(8, 3, EYE_ROSE, false);
    setDot(8, 17, EYE_ROSE, false);
    setDot(8, 18, EYE_ROSE, false);
    // Joyful smile
    drawCuteSmile(11, EYE_GREEN, true, tick % 3 !== 0);
    return grid;
  }

  // LOVE / HEART (Vibrant pulsing heart eyes + sweet blushing mouth + floating sparkles)
  if (expr === 'love' || expr === 'heart') {
    const pulse = !reducedMotion && tick % 2 === 0 ? EYE_ROSE : '#F43F5E';
    HEART_5X5.forEach(([dr, dc]) => {
      setDot(3 + dr, 3 + dc, pulse, true);
      setDot(3 + dr, 13 + dc, pulse, true);
    });
    // Tiny specular twinkle inside hearts
    setDot(4, 4, EYE_WHITE, true);
    setDot(4, 14, EYE_WHITE, true);
    // Floating sparkles
    if (reducedMotion || tick % 2 === 0) {
      setDot(2, 10, EYE_AMBER, true);
      setDot(9, 1, EYE_ROSE, false);
      setDot(9, 19, EYE_ROSE, false);
    } else {
      setDot(1, 10, EYE_AMBER, true);
      setDot(10, 1, EYE_AMBER, false);
      setDot(10, 19, EYE_AMBER, false);
    }
    drawCuteSmile(11, EYE_ROSE, true, true);
    return grid;
  }

  // SURPRISED (Wide expressive O-shaped eyes + raised eyebrows + cute O-mouth)
  if (expr === 'surprised') {
    // Raised eyebrows
    [leftBase, rightBase].forEach((cx) => {
      setDot(2, cx - 1, EYE_AMBER, true);
      setDot(2, cx, EYE_AMBER, true);
      setDot(2, cx + 1, EYE_AMBER, true);
    });
    // Wide round O eyes
    [leftBase, rightBase].forEach((cx) => {
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.abs(dr) + Math.abs(dc);
          if (dist === 2 || dist === 3) {
            setDot(6 + dr, cx + dc, EYE_CYAN, true);
          } else if (dr === 0 && dc === 0) {
            setDot(6, cx, EYE_WHITE, true);
          }
        }
      }
    });
    // Cute small O mouth
    const oPulse = !reducedMotion && tick % 2 === 0;
    setDot(10, 10, EYE_AMBER, true);
    setDot(11, 9, EYE_AMBER, true);
    setDot(11, 11, EYE_AMBER, true);
    setDot(12, 10, EYE_AMBER, true);
    if (oPulse) {
      setDot(11, 10, EYE_ROSE, false);
    }
    return grid;
  }

  // THINKING (Upward-looking thoughtful eyes + tilted brow + pondering mouth + glowing thought dot)
  if (expr === 'thinking') {
    const lookUp = -1;
    // Left eye relaxed, right eyebrow lifted inquisitively
    setDot(2, 13, EYE_AMBER, false);
    setDot(2, 14, EYE_AMBER, true);
    setDot(2, 15, EYE_AMBER, true);
    setDot(3, 16, EYE_AMBER, false);

    [leftBase + 1, rightBase + 1].forEach((cx) => {
      [-1, 0, 1].forEach((dr) => {
        [-1, 0, 1].forEach((dc) => {
          setDot(5 + lookUp + dr, cx + dc, EYE_CYAN, true);
        });
      });
      setDot(4 + lookUp, cx + 1, EYE_WHITE, true);
    });

    // Small offset flat/pondering mouth
    setDot(11, 8, EYE_SOFT, false);
    setDot(11, 9, EYE_CYAN, true);
    setDot(11, 10, EYE_CYAN, true);
    setDot(11, 11, EYE_SOFT, false);

    // Animated thinking sparkles at top right
    const phase = reducedMotion ? 0 : tick % 3;
    setDot(1, 18, phase === 2 ? EYE_AMBER : EYE_SOFT, phase === 2);
    setDot(2, 19, phase === 1 ? EYE_AMBER : EYE_CYAN, phase === 1);
    return grid;
  }

  // CONFUSED (Asymmetrical eyes — one wide, one squinted — + slanted brows + crooked wavy mouth)
  if (expr === 'confused') {
    // Left brow raised, right brow lowered/tilted
    setDot(2, 4, EYE_AMBER, true);
    setDot(2, 5, EYE_AMBER, true);
    setDot(3, 6, EYE_AMBER, false);
    setDot(4, 14, EYE_AMBER, false);
    setDot(4, 15, EYE_AMBER, true);
    setDot(4, 16, EYE_AMBER, true);

    // Left eye wide
    for (let dr = -1; dr <= 2; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        setDot(5 + dr, leftBase + dc, EYE_CYAN, true);
      }
    }
    setDot(5, leftBase - 1, EYE_WHITE, true);

    // Right eye half-squinted
    for (let dc = -2; dc <= 2; dc++) {
      setDot(6, rightBase + dc, EYE_CYAN, true);
      if (Math.abs(dc) <= 1) setDot(7, rightBase + dc, EYE_SOFT, false);
    }

    // Crooked wavy mouth
    setDot(11, 7, EYE_AMBER, false);
    setDot(10, 8, EYE_AMBER, true);
    setDot(11, 9, EYE_AMBER, true);
    setDot(12, 10, EYE_AMBER, true);
    setDot(11, 11, EYE_AMBER, true);
    setDot(10, 12, EYE_AMBER, false);
    return grid;
  }

  // WORRIED (Lowered gentle eyes with upturned inner worried brows + small sad/worried mouth)
  if (expr === 'worried') {
    // Upturned inner worried brows
    setDot(3, 3, EYE_SOFT, false);
    setDot(3, 4, EYE_AMBER, true);
    setDot(2, 5, EYE_AMBER, true);
    setDot(2, 15, EYE_AMBER, true);
    setDot(3, 16, EYE_AMBER, true);
    setDot(3, 17, EYE_SOFT, false);

    [leftBase, rightBase].forEach((cx) => {
      for (let dr = 0; dr <= 2; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          setDot(6 + dr, cx + dc, EYE_SLEEP, true);
        }
      }
      setDot(6, cx - 1, EYE_WHITE, true);
    });

    // Subtle worried downward curve
    setDot(12, 8, EYE_AMBER, false);
    setDot(11, 9, EYE_AMBER, true);
    setDot(11, 10, EYE_AMBER, true);
    setDot(11, 11, EYE_AMBER, true);
    setDot(12, 12, EYE_AMBER, false);
    return grid;
  }

  // CROSS — TRUE INWARD CROSSED EYES (Universal Wrong-Information Reaction)
  // Both eyes show actual sclera + pupils visibly pulled sharply inward toward center nose bridge,
  // paired with worried tilted brows and a crooked error mouth (NO generic X icons!).
  if (expr === 'cross') {
    const jitter = !reducedMotion && tick % 2 === 0 ? 0 : 0;
    // Worried inward-slanted eyebrows
    setDot(2, 3, EYE_RED, true);
    setDot(2, 4, EYE_RED, true);
    setDot(3, 5, EYE_RED, true);
    setDot(3, 6, EYE_AMBER, false);

    setDot(3, 14, EYE_AMBER, false);
    setDot(3, 15, EYE_RED, true);
    setDot(2, 16, EYE_RED, true);
    setDot(2, 17, EYE_RED, true);

    // Left eye outer whites/glowing ring (cols 3..7, rows 4..8) with pupil pulled RIGHT (cols 6..7)
    for (let r = 4; r <= 8; r++) {
      for (let c = 3; c <= 7; c++) {
        const isCorner = (r === 4 || r === 8) && (c === 3 || c === 7);
        if (isCorner) continue;
        // Pupil visibly anchored inward on right edge of left eye
        const isPupil = r >= 5 && r <= 7 && c >= 6 && c <= 7;
        if (isPupil) {
          setDot(r + jitter, c, c === 6 && r === 5 ? EYE_RED : EYE_PUPIL, false);
        } else {
          setDot(r + jitter, c, EYE_WHITE, true);
        }
      }
    }
    // Sharp inward iris rim dot so cross-eyed convergence reads instantly at any size
    setDot(6, 7, EYE_RED, true);

    // Right eye outer whites/glowing ring (cols 13..17, rows 4..8) with pupil pulled LEFT (cols 13..14)
    for (let r = 4; r <= 8; r++) {
      for (let c = 13; c <= 17; c++) {
        const isCorner = (r === 4 || r === 8) && (c === 13 || c === 17);
        if (isCorner) continue;
        // Pupil visibly anchored inward on left edge of right eye
        const isPupil = r >= 5 && r <= 7 && c >= 13 && c <= 14;
        if (isPupil) {
          setDot(r + jitter, c, c === 14 && r === 5 ? EYE_RED : EYE_PUPIL, false);
        } else {
          setDot(r + jitter, c, EYE_WHITE, true);
        }
      }
    }
    setDot(6, 13, EYE_RED, true);

    // Crooked dizzy error mouth
    setDot(11, 7, EYE_RED, false);
    setDot(12, 8, EYE_RED, true);
    setDot(11, 9, EYE_RED, true);
    setDot(12, 10, EYE_RED, true);
    setDot(11, 11, EYE_RED, true);
    setDot(12, 12, EYE_RED, true);
    setDot(11, 13, EYE_RED, false);
    return grid;
  }

  // SHY (Peeking curved eyes + warm rose blush + tiny bashful mouth)
  if (expr === 'shy') {
    [leftBase, rightBase].forEach((cx) => {
      setDot(5, cx - 1, EYE_AMBER, true);
      setDot(5, cx, EYE_AMBER, true);
      setDot(5, cx + 1, EYE_AMBER, true);
      setDot(6, cx - 2, EYE_AMBER, true);
      setDot(6, cx + 2, EYE_AMBER, true);
    });
    // Warm blush cheeks
    setDot(8, 2, EYE_ROSE, true);
    setDot(8, 3, EYE_ROSE, true);
    setDot(9, 2, EYE_ROSE, false);
    setDot(8, 17, EYE_ROSE, true);
    setDot(8, 18, EYE_ROSE, true);
    setDot(9, 18, EYE_ROSE, false);
    // Tiny bashful `w` mouth
    setDot(11, 8, EYE_AMBER, false);
    setDot(12, 9, EYE_AMBER, true);
    setDot(11, 10, EYE_AMBER, true);
    setDot(12, 11, EYE_AMBER, true);
    setDot(11, 12, EYE_AMBER, false);
    return grid;
  }

  // STAR (Sparkling golden star eyes + excited smile)
  if (expr === 'star') {
    const pulse = !reducedMotion && tick % 2 === 0 ? EYE_AMBER : '#FDE68A';
    STAR_5X5.forEach(([dr, dc]) => {
      setDot(3 + dr, 3 + dc, pulse, true);
      setDot(3 + dr, 13 + dc, pulse, true);
    });
    setDot(5, 5, EYE_WHITE, true);
    setDot(5, 15, EYE_WHITE, true);
    drawCuteSmile(11, EYE_AMBER, true, true);
    return grid;
  }

  // LOADING (Synchronized animated rotating rings + attentive dot mouth)
  if (expr === 'loading') {
    const headIdx = reducedMotion ? 0 : tick % RING_8.length;
    [leftBase, rightBase].forEach((cx) => {
      RING_8.forEach(([dr, dc], idx) => {
        const dist = (idx - headIdx + RING_8.length) % RING_8.length;
        if (dist === 0) setDot(6 + dr, cx + dc, EYE_WHITE, true);
        else if (dist === 1 || dist === 11) setDot(6 + dr, cx + dc, '#38BDF8', true);
        else if (dist === 2 || dist === 10) setDot(6 + dr, cx + dc, '#0284C7', false);
      });
    });
    const dotCol = 9 + (reducedMotion ? 1 : tick % 3);
    setDot(11, dotCol, EYE_CYAN, true);
    return grid;
  }

  // SLEEPY (Peaceful closed curved eyes + calm tiny mouth + animated Z)
  [leftBase, rightBase].forEach((cx) => {
    setDot(6, cx - 2, EYE_SLEEP, false);
    setDot(7, cx - 1, EYE_SLEEP, true);
    setDot(7, cx, EYE_SLEEP, true);
    setDot(7, cx + 1, EYE_SLEEP, true);
    setDot(6, cx + 2, EYE_SLEEP, false);
  });
  setDot(11, 9, EYE_SLEEP, false);
  setDot(11, 10, EYE_SLEEP, true);
  setDot(11, 11, EYE_SLEEP, false);
  const zOffset = reducedMotion ? 0 : tick % 2;
  setDot(2 - zOffset, 17, EYE_SOFT, true);
  setDot(2 - zOffset, 18, EYE_SOFT, true);
  setDot(3 - zOffset, 17, EYE_SOFT, false);
  setDot(4 - zOffset, 17, EYE_SOFT, true);
  setDot(4 - zOffset, 18, EYE_SOFT, true);
  return grid;
}

const SIZE_MAP = {
  xs: { headW: 72, headH: 56, scale: 'text-[10px]' },
  sm: { headW: 96, headH: 74, scale: 'text-[11px]' },
  md: { headW: 126, headH: 96, scale: 'text-xs' },
  lg: { headW: 156, headH: 118, scale: 'text-xs' },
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

  // Single lightweight interval driving loading spinner, gentle animations, and 14-second idle choreography
  useEffect(() => {
    if (reducedMotion) return;
    const intervalMs = expression === 'loading' ? 95 : 420;
    const timer = window.setInterval(() => {
      setCycleTick((t) => (t + 1) % 34);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [expression, reducedMotion]);

  // Natural blinking across awake expressions
  useEffect(() => {
    if (reducedMotion) return;
    const blinkEligible =
      expression === 'idle' ||
      expression === 'happy' ||
      expression === 'thinking' ||
      expression === 'read';
    if (!blinkEligible) {
      setBlinkActive(false);
      return;
    }
    const blinkInterval = window.setInterval(() => {
      setBlinkActive(true);
      window.setTimeout(() => setBlinkActive(false), 165);
    }, 4400);
    return () => window.clearInterval(blinkInterval);
  }, [expression, reducedMotion]);

  // Subtle cursor gaze tracking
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

  const resolvedExpression: PipExpression = useMemo(() => {
    if (blinkActive && (expression === 'idle' || expression === 'thinking' || expression === 'read')) {
      return 'blink';
    }
    if (!autoCycle || reducedMotion || expression !== 'idle') return expression;

    if (cycleTick >= 9 && cycleTick <= 14) return 'read';
    if (cycleTick === 15) return 'blink';
    if (cycleTick >= 16 && cycleTick <= 21) return 'happy';
    if (cycleTick >= 24 && cycleTick <= 28) return 'star';
    if (cycleTick === 29) return 'blink';
    return 'idle';
  }, [autoCycle, blinkActive, cycleTick, expression, reducedMotion]);

  const resolvedGaze = useMemo(() => {
    if (Math.abs(gazeX) > 0.01 || Math.abs(gazeY) > 0.01) {
      return { x: gazeX, y: gazeY };
    }
    if (
      autoCycle &&
      expression === 'idle' &&
      resolvedExpression === 'read' &&
      Math.abs(cursorGaze.x) < 0.15
    ) {
      const swing = Math.sin((cycleTick - 9) * 0.9) * 0.85;
      return { x: swing, y: 0 };
    }
    return cursorGaze;
  }, [autoCycle, cursorGaze, cycleTick, expression, gazeX, gazeY, resolvedExpression]);

  const resolvedAntenna: 'neutral' | 'error' | 'success' | 'active' = useMemo(() => {
    if (antennaState) return antennaState;
    if (resolvedExpression === 'cross') return 'error';
    if (
      resolvedExpression === 'happy' ||
      resolvedExpression === 'star' ||
      resolvedExpression === 'heart' ||
      resolvedExpression === 'love'
    ) {
      return 'success';
    }
    if (
      resolvedExpression === 'read' ||
      resolvedExpression === 'loading' ||
      resolvedExpression === 'thinking' ||
      resolvedExpression === 'surprised'
    ) {
      return 'active';
    }
    return 'neutral';
  }, [antennaState, resolvedExpression]);

  const ledPalette = useMemo(() => {
    if (resolvedAntenna === 'error') {
      return {
        core: '#EF4444',
        glow: 'rgba(239, 68, 68, 0.72)',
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
        glow: 'rgba(22, 119, 255, 0.72)',
        ring: 'rgba(22, 119, 255, 0.24)',
      };
    }
    return {
      core: '#38BDF8',
      glow: 'rgba(56, 189, 248, 0.58)',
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

  const isShy = resolvedExpression === 'shy';
  const isCelebrating =
    resolvedExpression === 'happy' ||
    resolvedExpression === 'heart' ||
    resolvedExpression === 'love' ||
    resolvedExpression === 'star';
  const isWaving = autoCycle && expression === 'idle' && cycleTick >= 17 && cycleTick <= 21;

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
            {/* Dark LED Bezel + Expressive 21x15 Dot Matrix SVG */}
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
                          r={1.55}
                          fill="rgba(148, 163, 184, 0.08)"
                        />
                      );
                    }
                    return (
                      <g key={`${rIdx}-${cIdx}`} className="transition-opacity duration-150">
                        {cell.glow && (
                          <circle
                            cx={cx}
                            cy={cyPos}
                            r={4.2}
                            fill={cell.color}
                            opacity={cell.dim ? 0.16 : 0.28}
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={cyPos}
                          r={2.85}
                          fill={cell.color}
                          opacity={cell.dim ? 0.65 : 1}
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
                : resolvedExpression === 'thinking'
                ? 'translate(8px, -6px) rotate(-20deg)'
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
