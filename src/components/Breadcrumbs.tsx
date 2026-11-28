import React from 'react';
import { ChevronRight, Home } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';

export interface BreadcrumbItem {
  label: string;
  path?: string;
}

export const Breadcrumbs: React.FC<{ items: BreadcrumbItem[]; className?: string }> = ({
  items,
  className = '',
}) => {
  const { lang, navigate } = useStore();
  const t = useT(lang);

  return (
    <nav aria-label="Breadcrumb" className={`flex items-center flex-wrap gap-1.5 text-xs text-[var(--dhr-muted)] ${className}`}>
      <button
        type="button"
        onClick={() => navigate('/')}
        className="inline-flex items-center gap-1 hover:text-[var(--dhr-ink)] transition-colors cursor-pointer"
      >
        <Home className="w-3.5 h-3.5" />
        <span>{t.nav.home}</span>
      </button>
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <React.Fragment key={`${item.label}-${idx}`}>
            <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
            {item.path && !isLast ? (
              <button
                type="button"
                onClick={() => navigate(item.path!)}
                className="hover:text-[var(--dhr-ink)] transition-colors truncate max-w-[160px] cursor-pointer"
              >
                {item.label}
              </button>
            ) : (
              <span className="font-semibold text-[var(--dhr-ink)] truncate max-w-[220px]">
                {item.label}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};
