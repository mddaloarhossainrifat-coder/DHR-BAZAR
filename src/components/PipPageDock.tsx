import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GripHorizontal, Maximize2, MessageSquareHeart, Sparkles, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { PipRobotCompanion } from './PipRobotCompanion';
import { PipExpression } from '../types';

type PipDockState = 'expanded' | 'minimized' | 'hidden';
const PIP_DOCK_STORAGE_KEY = 'dhr_pip_dock_state_v1';

function readInitialDockState(): PipDockState {
  try {
    const raw = localStorage.getItem(PIP_DOCK_STORAGE_KEY);
    if (raw === 'minimized' || raw === 'hidden' || raw === 'expanded') {
      return raw;
    }
  } catch {
    // ignore storage failures
  }
  return 'expanded';
}

export const PipPageDock: React.FC = () => {
  const {
    currentPath,
    lang,
    interactiveExperience,
    isCartOpen,
    isSearchOpen,
    isCustomerPreview,
    pipLiveReaction,
    navigate,
  } = useStore();

  const [dockState, setDockState] = useState<PipDockState>(readInitialDockState);
  const [localExpr, setLocalExpr] = useState<PipExpression>('idle');
  const [localMotion, setLocalMotion] = useState<'none' | 'nod' | 'shake' | 'rise'>('none');
  const [localNonce, setLocalNonce] = useState(0);
  const [tipIndex, setTipIndex] = useState(0);

  // Messenger-style drag-to-minimize state
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; active: boolean; moved: boolean }>({
    x: 0,
    y: 0,
    active: false,
    moved: false,
  });

  useEffect(() => {
    try {
      localStorage.setItem(PIP_DOCK_STORAGE_KEY, dockState);
    } catch {
      // ignore storage failures
    }
  }, [dockState]);

  const isAdminRoute = currentPath.startsWith('/admin');
  const isHome = currentPath === '/' || currentPath === '';
  const isProductPage =
    currentPath === '/shop' ||
    currentPath === '/categories' ||
    currentPath.startsWith('/category/') ||
    currentPath.startsWith('/product/');
  const isCheckoutPage = currentPath === '/checkout' || currentPath === '/cart';
  const isConfirmationPage = currentPath === '/order-confirmation';
  const isAccountPage = currentPath === '/account';
  const isTrackPage = currentPath === '/track';

  const pageAllowed = useMemo(() => {
    if (isAdminRoute || isCustomerPreview || isCartOpen || isSearchOpen) return false;
    if (!interactiveExperience.pipEnabled) return false;
    if (isHome) return Boolean(interactiveExperience.pageVisibility.homepage);
    if (isProductPage) return Boolean(interactiveExperience.pageVisibility.productPages);
    if (isCheckoutPage) return Boolean(interactiveExperience.pageVisibility.checkout);
    if (isConfirmationPage) return Boolean(interactiveExperience.pageVisibility.orderConfirmation);
    // Keep Pip available on Login/Signup, Order Tracking, and info pages whenever Pip is globally enabled
    if (isAccountPage || isTrackPage) return true;
    return Boolean(interactiveExperience.pageVisibility.homepage);
  }, [
    isAdminRoute,
    isCustomerPreview,
    isCartOpen,
    isSearchOpen,
    interactiveExperience,
    isHome,
    isProductPage,
    isCheckoutPage,
    isConfirmationPage,
    isAccountPage,
    isTrackPage,
  ]);

  // Brief friendly reaction on route change when no live form override is active
  useEffect(() => {
    if (!pageAllowed || pipLiveReaction) return;
    if (isConfirmationPage) {
      setLocalExpr('love');
      setLocalMotion('rise');
    } else if (isProductPage) {
      setLocalExpr('happy');
      setLocalMotion('nod');
    } else if (isTrackPage) {
      setLocalExpr('thinking');
      setLocalMotion('none');
    } else {
      setLocalExpr('idle');
      setLocalMotion('none');
    }
    setLocalNonce((n) => n + 1);
    const timer = window.setTimeout(() => {
      setLocalExpr('idle');
      setLocalMotion('none');
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [currentPath, pageAllowed, isConfirmationPage, isProductPage, isTrackPage, pipLiveReaction]);

  // If a critical form validation error ('cross') or success ('heart'/'love') occurs while minimized, gently restore or highlight
  useEffect(() => {
    if (pipLiveReaction?.expression === 'cross' && dockState === 'minimized') {
      setDockState('expanded');
    }
  }, [pipLiveReaction?.expression, pipLiveReaction?.updatedAt, dockState]);

  if (!pageAllowed) return null;

  // Compute active expression, gaze, and speech message
  const activeExpr: PipExpression = pipLiveReaction?.expression || localExpr;
  const activeGazeX = pipLiveReaction?.gazeX ?? 0;
  const activeGazeY = pipLiveReaction?.gazeY ?? 0;
  const activeAntenna = pipLiveReaction?.antennaState;
  const activeMotion = pipLiveReaction?.headMotion || localMotion;
  const activeNonce = pipLiveReaction?.motionNonce ?? localNonce;
  const activeTone = pipLiveReaction?.tone || 'neutral';

  const defaultRouteTip = (() => {
    if (isCheckoutPage) {
      return lang === 'bn'
        ? 'তথ্য দিন — আমি সাথে সাথে যাচাই করছি!'
        : 'Type your details — verifying live!';
    }
    if (isAccountPage) {
      return lang === 'bn'
        ? 'নিরাপদ সাইন ইন সহায়তায় আছি!'
        : 'Here to help you sign in safely!';
    }
    if (isTrackPage) {
      return lang === 'bn'
        ? 'ট্র্যাকিং আইডি দিন, স্টেপ দেখাচ্ছি!'
        : 'Enter your Tracking ID to inspect status!';
    }
    if (isConfirmationPage) {
      return lang === 'bn'
        ? 'অর্ডার সফল! আমাদের সাথে থাকার জন্য ধন্যবাদ ♥'
        : 'Order confirmed! Thank you for shopping ♥';
    }
    if (isProductPage) {
      return tipIndex % 2 === 0
        ? lang === 'bn'
          ? 'সারা দেশে ক্যাশ অন ডেলিভারি সুবিধা!'
          : 'Nationwide Cash on Delivery!'
        : lang === 'bn'
        ? 'সঠিক সাইজ বেছে দ্রুত অর্ডার করুন ★'
        : 'Pick your size for quick COD!';
    }
    return tipIndex % 2 === 0
      ? lang === 'bn'
        ? 'হ্যালো! আমি Pip — DHR Bazar গাইড!'
        : 'Hi! I am Pip · DHR Bazar Guide'
      : lang === 'bn'
      ? 'সাহায্য লাগলে আমাকে ট্যাপ করুন!'
      : 'Tap me anytime for quick help!';
  })();

  const liveMessage =
    pipLiveReaction && (lang === 'bn' ? pipLiveReaction.messageBn : pipLiveReaction.messageEn);
  const displayMessage = liveMessage || defaultRouteTip;

  // Pointer drag handlers ONLY attached to the floating Pip widget / minimized pill
  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    // Do not start drag from interactive buttons like (X) or quick links
    if ((e.target as HTMLElement).closest('button[data-pip-no-drag="true"]')) return;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      active: true,
      moved: false,
    };
    setIsDragging(true);
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore capture unavailability
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragStartRef.current.active) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.hypot(dx, dy) > 6) {
      dragStartRef.current.moved = true;
    }
    // Clamp drag movement softly so Pip stays on screen
    const clampedX = Math.max(-24, Math.min(44, dx * 0.45));
    const clampedY = Math.max(-20, Math.min(96, dy));
    setDragOffset({ x: clampedX, y: clampedY });
  };

  const finishDrag = (isMinimizeDropEligible: boolean) => {
    if (!dragStartRef.current.active) return;
    const wasMoved = dragStartRef.current.moved;
    const droppedDown = dragOffset.y >= 46;
    dragStartRef.current.active = false;
    setIsDragging(false);
    setDragOffset({ x: 0, y: 0 });

    if (isMinimizeDropEligible && wasMoved && droppedDown) {
      setDockState('minimized');
      return;
    }

    // If it was a gentle tap (not a drag), trigger cute interactive reaction
    if (!wasMoved) {
      if (dockState === 'minimized') {
        setDockState('expanded');
        setLocalExpr('happy');
        setLocalMotion('nod');
        setLocalNonce((n) => n + 1);
      } else {
        const tapCycle: PipExpression[] = ['love', 'happy', 'star', 'surprised'];
        const nextExpr = tapCycle[tipIndex % tapCycle.length];
        setTipIndex((i) => i + 1);
        setLocalExpr(nextExpr);
        setLocalMotion('rise');
        setLocalNonce((n) => n + 1);
        window.setTimeout(() => {
          setLocalExpr('idle');
          setLocalMotion('none');
        }, 2400);
      }
    }
  };

  const draggingTowardMinimize = isDragging && dragOffset.y >= 32;

  // HIDDEN STATE: Compact floating Restore Pill
  if (dockState === 'hidden') {
    return (
      <div className="fixed left-3 sm:left-5 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-5 z-30 pointer-events-auto animate-page-enter">
        <button
          type="button"
          onClick={() => {
            setDockState('expanded');
            setLocalExpr('happy');
            setLocalMotion('rise');
            setLocalNonce((n) => n + 1);
            window.setTimeout(() => {
              setLocalExpr('idle');
              setLocalMotion('none');
            }, 2200);
          }}
          aria-label={lang === 'bn' ? 'Pip রোবট আবার দেখান' : 'Restore Pip AI Robot'}
          className="group inline-flex items-center gap-2 pl-2.5 pr-3.5 py-2 rounded-full bg-white/92 backdrop-blur-xl border border-slate-200/90 shadow-[0_10px_26px_rgba(15,30,51,0.14)] hover:shadow-[0_14px_32px_rgba(22,119,255,0.22)] hover:-translate-y-0.5 active:scale-95 transition-all cursor-pointer"
        >
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              activeExpr === 'cross'
                ? 'bg-red-500 animate-ping'
                : 'bg-[#1677FF] shadow-[0_0_8px_rgba(22,119,255,0.75)]'
            }`}
          />
          <MessageSquareHeart className="w-4 h-4 text-[#1677FF]" />
          <span className="text-xs font-bold text-[#0F1E33]">
            {lang === 'bn' ? 'Pip দেখান' : 'Show Pip'}
          </span>
        </button>
      </div>
    );
  }

  // MINIMIZED STATE: Compact floating circular Messenger-style robot head + (X) close button
  if (dockState === 'minimized') {
    return (
      <div
        className="fixed left-3 sm:left-5 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-5 z-30 pointer-events-auto animate-pop-in"
        style={{ touchAction: 'none' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={() => finishDrag(false)}
        onPointerCancel={() => finishDrag(false)}
      >
        <div className="relative group flex items-center gap-2">
          <div
            role="button"
            tabIndex={0}
            aria-label={lang === 'bn' ? 'Pip রোবট বড় করুন' : 'Expand Pip robot'}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setDockState('expanded');
              }
            }}
            className="w-[68px] h-[68px] rounded-full bg-white/92 backdrop-blur-xl border-2 border-white shadow-[0_12px_30px_rgba(15,30,51,0.18)] ring-1 ring-slate-900/8 flex items-center justify-center overflow-hidden cursor-pointer hover:scale-105 active:scale-95 transition-transform"
          >
            <div className="scale-[0.68] -mt-1 pointer-events-none">
              <PipRobotCompanion
                expression={activeExpr}
                gazeX={activeGazeX}
                gazeY={activeGazeY}
                antennaState={activeAntenna}
                headMotion={activeMotion}
                motionNonce={activeNonce}
                size="xs"
                autoCycle={!pipLiveReaction}
                trackCursor={false}
              />
            </div>
          </div>

          {/* Small (X) close button */}
          <button
            type="button"
            data-pip-no-drag="true"
            onClick={(e) => {
              e.stopPropagation();
              setDockState('hidden');
            }}
            aria-label={lang === 'bn' ? 'Pip বন্ধ করুন' : 'Close Pip'}
            className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#0F1E33] text-white border-2 border-white shadow-md flex items-center justify-center hover:bg-red-600 transition-colors cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>

          {/* Subtle expand hint on desktop hover */}
          <button
            type="button"
            data-pip-no-drag="true"
            onClick={() => setDockState('expanded')}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 border border-slate-200/90 text-[11px] font-semibold text-[#0F1E33] shadow-sm opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
          >
            <Maximize2 className="w-3 h-3 text-[#1677FF]" />
            <span>Pip</span>
          </button>
        </div>
      </div>
    );
  }

  // EXPANDED STATE: Floating Animated Robot + Contextual Glass Bubble + Drag Handle to Minimize
  return (
    <div className="fixed left-3 sm:left-5 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-5 z-30 pointer-events-none flex flex-col items-start gap-2 max-w-[270px] sm:max-w-[300px]">
      {/* Drag-down Drop Zone Visual Cue */}
      {isDragging && (
        <div
          className={`pointer-events-none px-3 py-1 rounded-full text-[10px] font-bold tracking-wide shadow-sm border transition-all ${
            draggingTowardMinimize
              ? 'bg-[#1677FF] text-white border-[#1677FF] scale-105'
              : 'bg-white/95 text-[#334155] border-slate-200'
          }`}
        >
          {draggingTowardMinimize
            ? lang === 'bn'
              ? 'ছেড়ে দিন মিনিমাইজ করতে ↓'
              : 'Release to minimize ↓'
            : lang === 'bn'
            ? 'নিচে টেনে মিনিমাইজ করুন ↓'
            : 'Drag down to minimize ↓'}
        </div>
      )}

      <div
        className="pointer-events-auto relative flex items-center gap-2.5 pl-2 pr-2.5 py-2 rounded-2xl bg-white/90 backdrop-blur-xl border border-white/90 ring-1 ring-slate-900/8 shadow-[0_14px_34px_rgba(15,30,51,0.15)] select-none"
        style={{
          touchAction: 'none',
          transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) scale(${
            draggingTowardMinimize ? 0.92 : 1
          })`,
          transition: isDragging
            ? 'none'
            : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={() => finishDrag(true)}
        onPointerCancel={() => finishDrag(false)}
      >
        {/* Top subtle Messenger drag handle + minimize/close controls */}
        <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-white border border-slate-200 shadow-xs text-slate-400 flex items-center gap-1 cursor-grab active:cursor-grabbing">
          <GripHorizontal className="w-3 h-3" />
        </div>

        {/* Expressive Pip Head */}
        <div className="shrink-0">
          <PipRobotCompanion
            expression={activeExpr}
            gazeX={activeGazeX}
            gazeY={activeGazeY}
            antennaState={activeAntenna}
            headMotion={activeMotion}
            motionNonce={activeNonce}
            size="xs"
            autoCycle={!pipLiveReaction}
            trackCursor
          />
        </div>

        {/* Contextual Live Message Bubble */}
        <div className="min-w-0 flex-1 pr-1">
          <div className="flex items-center justify-between gap-1.5">
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${
                activeTone === 'error'
                  ? 'text-red-600'
                  : activeTone === 'success'
                  ? 'text-emerald-700'
                  : 'text-[#1677FF]'
              }`}
            >
              <Sparkles className="w-2.5 h-2.5 shrink-0" />
              <span>Pip · Guide</span>
            </span>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                data-pip-no-drag="true"
                onClick={(e) => {
                  e.stopPropagation();
                  setDockState('minimized');
                }}
                aria-label={lang === 'bn' ? 'Pip মিনিমাইজ করুন' : 'Minimize Pip'}
                title={lang === 'bn' ? 'মিনিমাইজ করুন' : 'Minimize'}
                className="p-1 rounded-full text-slate-400 hover:text-[#1677FF] hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <span className="block w-2.5 h-0.5 bg-current rounded-full my-1" />
              </button>
              <button
                type="button"
                data-pip-no-drag="true"
                onClick={(e) => {
                  e.stopPropagation();
                  setDockState('hidden');
                }}
                aria-label={lang === 'bn' ? 'Pip বন্ধ করুন' : 'Hide Pip'}
                title={lang === 'bn' ? 'লুকান' : 'Hide'}
                className="p-1 rounded-full text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>

          <p
            className={`text-[11px] font-medium leading-snug mt-0.5 break-words ${
              activeTone === 'error'
                ? 'text-red-700'
                : activeTone === 'success'
                ? 'text-emerald-800'
                : 'text-[#334155]'
            }`}
          >
            {displayMessage}
          </p>

          {/* Subtle quick navigation shortcuts when idle on home/product */}
          {!pipLiveReaction && (isHome || isProductPage) && (
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <button
                type="button"
                data-pip-no-drag="true"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate('/track');
                }}
                className="text-[10px] font-semibold text-[#1677FF] hover:underline cursor-pointer"
              >
                {lang === 'bn' ? 'অর্ডার ট্র্যাক' : 'Track Order'}
              </button>
              <span className="text-slate-300 text-[10px]">·</span>
              <button
                type="button"
                data-pip-no-drag="true"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate('/shop');
                }}
                className="text-[10px] font-semibold text-[#0F1E33] hover:underline cursor-pointer"
              >
                {lang === 'bn' ? 'সব পণ্য' : 'Shop All'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
