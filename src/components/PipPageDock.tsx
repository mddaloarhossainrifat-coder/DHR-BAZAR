import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { PipRobotCompanion } from './PipRobotCompanion';
import { PipExpression } from '../types';

export const PipPageDock: React.FC = () => {
  const { currentPath, lang, interactiveExperience, isCartOpen, isCustomerPreview } = useStore();
  const [dismissed, setDismissed] = useState(false);
  const [expr, setExpr] = useState<PipExpression>('idle');

  const isHome = currentPath === '/' || currentPath === '';
  const isProductPage =
    currentPath === '/shop' ||
    currentPath === '/categories' ||
    currentPath.startsWith('/category/') ||
    currentPath.startsWith('/product/');

  const shouldShowOnPage =
    interactiveExperience.pipEnabled &&
    !isCartOpen &&
    !isCustomerPreview &&
    ((isHome && interactiveExperience.pageVisibility.homepage) ||
      (isProductPage && interactiveExperience.pageVisibility.productPages));

  useEffect(() => {
    // Brief happy greeting on route entry for product pages
    if (!shouldShowOnPage) return;
    setExpr(isProductPage ? 'happy' : 'idle');
    const timer = window.setTimeout(() => setExpr('idle'), 2600);
    return () => window.clearTimeout(timer);
  }, [currentPath, shouldShowOnPage, isProductPage]);

  if (!shouldShowOnPage || dismissed) return null;

  const greetingText = isProductPage
    ? lang === 'bn'
      ? 'পণ্য পছন্দ করতে সাহায্য লাগলে আমি আছি!'
      : 'Browse freely — COD nationwide!'
    : lang === 'bn'
    ? 'স্বাগতম DHR Bazar-এ!'
    : 'Welcome to DHR Bazar!';

  return (
    <div className="hidden sm:flex fixed bottom-5 left-4 z-30 items-end gap-2 pointer-events-auto animate-page-enter">
      <div className="relative flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-2xl bg-white/82 backdrop-blur-xl border border-white/80 ring-1 ring-black/6 shadow-[0_10px_28px_rgba(15,30,51,0.12)]">
        <PipRobotCompanion
          expression={expr}
          size="xs"
          autoCycle
          trackCursor
          onClick={() => {
            setExpr('heart');
            window.setTimeout(() => setExpr('idle'), 2200);
          }}
        />
        <div className="max-w-[165px]">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#1677FF]">
            Pip · DHR Guide
          </div>
          <div className="text-[11px] font-medium text-[#334155] leading-snug">
            {greetingText}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Hide Pip assistant"
          className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
