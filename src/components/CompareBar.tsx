import React from 'react';
import { Scale, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const CompareBar: React.FC = () => {
  const { lang, compareIds, clearCompare, navigate, currentPath } = useStore();
  if (compareIds.length === 0 || currentPath === '/compare') return null;

  return (
    <div className="fixed bottom-20 md:bottom-5 left-4 z-40 flex items-center gap-2 rounded-full bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] px-4 py-2 text-xs shadow-xl border border-white/15">
      <Scale className="w-4 h-4 shrink-0" />
      <button
        type="button"
        onClick={() => navigate('/compare')}
        className="font-semibold hover:underline cursor-pointer whitespace-nowrap"
      >
        {lang === 'bn'
          ? `তুলনা করুন (${compareIds.length})`
          : `Compare (${compareIds.length})`}
      </button>
      <button
        type="button"
        onClick={clearCompare}
        aria-label="Clear comparison"
        className="p-0.5 opacity-75 hover:opacity-100 cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
