import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useRobotCompanion } from '../context/RobotCompanionContext';
import { PipRobotCompanion } from './PipRobotCompanion';
import { PipExpression } from '../types';

/**
 * Fixed floating DHR Bot AI Desktop Pet.
 * Strict Page Visibility Control:
 *   - Visible ONLY on Login Page (/account when logged out, /admin/login)
 *     and Order Page (/checkout, /cart).
 *   - Completely hidden & unmounted on Home Page (/) and every other route.
 */
export const FloatingRobotOverlay: React.FC = () => {
  const { currentPath, user, isCustomerPreview, lang, interactiveExperience } = useStore();
  const { robotState } = useRobotCompanion();

  const normalizedPath = (currentPath || '/').replace(/\/+$/, '') || '/';
  const isLoginPage =
    (normalizedPath === '/account' && (isCustomerPreview || !user)) ||
    (normalizedPath === '/admin/login' && !isCustomerPreview);
  const isOrderPage = normalizedPath === '/checkout' || normalizedPath === '/cart';
  const shouldShow = (interactiveExperience?.pipEnabled ?? true) && (isLoginPage || isOrderPage);

  // Entry greeting state
  const [greetingActive, setGreetingActive] = useState(false);
  const [greetingNonce, setGreetingNonce] = useState(0);
  const [bubbleDismissedMsg, setBubbleDismissedMsg] = useState<string>('');
  const [hideGreetingBubble, setHideGreetingBubble] = useState(false);

  // Scroll-linked subtle rotation & vertical offset (GPU transform only)
  const petWrapRef = useRef<HTMLDivElement>(null);
  const scrollStateRef = useRef({
    lastY: 0,
    targetTilt: 0,
    currentTilt: 0,
    targetShiftY: 0,
    currentShiftY: 0,
    rafId: 0,
    settleTimer: 0,
  });

  // Trigger friendly Welcome Greeting whenever entering Login Page or Order Page
  useEffect(() => {
    if (!shouldShow) {
      setGreetingActive(false);
      setHideGreetingBubble(true);
      return;
    }

    setGreetingActive(true);
    setHideGreetingBubble(false);
    setBubbleDismissedMsg('');
    setGreetingNonce((n) => n + 1);

    const endExprTimer = window.setTimeout(() => {
      setGreetingActive(false);
    }, 2400);

    const hideBubbleTimer = window.setTimeout(() => {
      setHideGreetingBubble(true);
    }, 4200);

    return () => {
      window.clearTimeout(endExprTimer);
      window.clearTimeout(hideBubbleTimer);
    };
  }, [shouldShow, isLoginPage, isOrderPage, currentPath]);

  // Smooth scroll-linked body rotation & natural lean (zero React re-renders per scroll frame!)
  useEffect(() => {
    if (!shouldShow || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const st = scrollStateRef.current;
    st.lastY = window.scrollY || 0;
    st.targetTilt = 0;
    st.currentTilt = 0;
    st.targetShiftY = 0;
    st.currentShiftY = 0;

    const animate = () => {
      st.currentTilt += (st.targetTilt - st.currentTilt) * 0.14;
      st.currentShiftY += (st.targetShiftY - st.currentShiftY) * 0.16;

      if (petWrapRef.current) {
        petWrapRef.current.style.transform = `translate3d(0, ${st.currentShiftY.toFixed(
          2
        )}px, 0) rotate(${st.currentTilt.toFixed(2)}deg)`;
      }

      if (
        Math.abs(st.targetTilt - st.currentTilt) > 0.04 ||
        Math.abs(st.targetShiftY - st.currentShiftY) > 0.04
      ) {
        st.rafId = window.requestAnimationFrame(animate);
      } else {
        st.rafId = 0;
      }
    };

    const kick = () => {
      if (!st.rafId) {
        st.rafId = window.requestAnimationFrame(animate);
      }
    };

    const onScroll = () => {
      const y = window.scrollY || 0;
      const delta = y - st.lastY;
      st.lastY = y;

      // Subtle lean proportional to scroll velocity, capped gently at ±9 deg
      st.targetTilt = Math.max(-9, Math.min(9, delta * 0.22));
      st.targetShiftY = Math.max(-7, Math.min(7, delta * -0.14));
      kick();

      if (st.settleTimer) window.clearTimeout(st.settleTimer);
      st.settleTimer = window.setTimeout(() => {
        st.targetTilt = 0;
        st.targetShiftY = 0;
        kick();
      }, 150);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (st.rafId) window.cancelAnimationFrame(st.rafId);
      if (st.settleTimer) window.clearTimeout(st.settleTimer);
    };
  }, [shouldShow]);

  if (!shouldShow) return null;

  const pageMessage =
    robotState.active && robotState.message ? robotState.message : '';
  const greetingMessage = isLoginPage
    ? lang === 'bn'
      ? 'হ্যালো! স্বাগতম — আমি আপনার সাথে আছি।'
      : 'Hi! Welcome — I am right here to help.'
    : lang === 'bn'
    ? 'অর্ডার করতে সাহায্য করতে প্রস্তুত!'
    : 'Ready to help complete your order!';

  const displayMessage =
    pageMessage && pageMessage !== bubbleDismissedMsg
      ? pageMessage
      : !hideGreetingBubble && !pageMessage
      ? greetingMessage
      : '';

  // Effective expression prioritizes live page events (password shield, validation, loading, errors)
  const resolvedExpression: PipExpression =
    robotState.active && robotState.expression !== 'idle'
      ? robotState.expression
      : greetingActive
      ? 'greeting'
      : 'idle';

  const resolvedMotion =
    robotState.active && robotState.headMotion !== 'none'
      ? robotState.headMotion
      : greetingActive
      ? 'wave'
      : 'none';

  const resolvedNonce =
    robotState.active && robotState.motionNonce > 0
      ? robotState.motionNonce
      : greetingNonce;

  const tone = robotState.active ? robotState.tone : 'neutral';
  const bubbleToneClasses =
    tone === 'error'
      ? 'bg-rose-50/95 border-rose-200 text-rose-800'
      : tone === 'success'
      ? 'bg-emerald-50/95 border-emerald-200 text-emerald-900'
      : tone === 'warning'
      ? 'bg-amber-50/95 border-amber-200 text-amber-900'
      : 'bg-white/95 border-sky-200/90 text-slate-800';

  return (
    <div
      className="fixed z-30 left-3 sm:left-5 md:left-6 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-6 pointer-events-none flex flex-col items-start gap-1.5"
      aria-live="polite"
    >
      {/* Compact Dismissible Speech Bubble (shown only during greeting or live validation/status tip) */}
      {displayMessage && (
        <div
          key={displayMessage}
          className={`pointer-events-auto relative max-w-[188px] sm:max-w-[225px] rounded-2xl rounded-bl-sm border backdrop-blur-md shadow-[0_8px_24px_rgba(15,23,42,0.12)] px-3 py-2 text-[11px] sm:text-xs font-medium leading-snug animate-pip-bubble-in flex items-start gap-1.5 ${bubbleToneClasses}`}
        >
          <span className="flex-1 min-w-0 break-words">{displayMessage}</span>
          <button
            type="button"
            aria-label={lang === 'bn' ? 'বার্তা লুকান' : 'Dismiss message'}
            onClick={() => {
              if (pageMessage) {
                setBubbleDismissedMsg(pageMessage);
              } else {
                setHideGreetingBubble(true);
              }
            }}
            className="shrink-0 p-0.5 rounded-full opacity-55 hover:opacity-100 cursor-pointer transition-opacity"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Scroll-Reactive Floating Pet Anchor */}
      <div
        ref={petWrapRef}
        className="pointer-events-auto will-change-transform"
        style={{ transformOrigin: '50% 80%' }}
      >
        <div className="animate-pip-float-bob">
          <div className="relative rounded-full p-1 drop-shadow-[0_12px_20px_rgba(14,165,233,0.18)]">
            {/* Mobile compact size vs Desktop expressive size */}
            <div className="sm:hidden">
              <PipRobotCompanion
                expression={resolvedExpression}
                gazeX={robotState.active ? robotState.gazeX : 0}
                gazeY={robotState.active ? robotState.gazeY : 0}
                headMotion={resolvedMotion}
                motionNonce={resolvedNonce}
                antennaState={robotState.active ? robotState.antennaState : undefined}
                size="sm"
                autoCycle
                trackCursor={false}
                onClick={robotState.onTap}
                ariaLabel={lang === 'bn' ? 'DHR Bot সহায়ক রোবট' : 'DHR Bot AI companion'}
              />
            </div>
            <div className="hidden sm:block">
              <PipRobotCompanion
                expression={resolvedExpression}
                gazeX={robotState.active ? robotState.gazeX : 0}
                gazeY={robotState.active ? robotState.gazeY : 0}
                headMotion={resolvedMotion}
                motionNonce={resolvedNonce}
                antennaState={robotState.active ? robotState.antennaState : undefined}
                size="md"
                autoCycle
                trackCursor
                onClick={robotState.onTap}
                ariaLabel={lang === 'bn' ? 'DHR Bot সহায়ক রোবট' : 'DHR Bot AI companion'}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
