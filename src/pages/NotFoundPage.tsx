import React from 'react';
import { ArrowLeft, Compass, Home, PackageSearch, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';

export const NotFoundPage: React.FC = () => {
  const { lang, navigate, categories } = useStore();
  const t = useT(lang);
  const activeCategories = categories.filter((c) => c.isActive).slice(0, 6);

  return (
    <main className="max-w-3xl mx-auto px-4 md:px-6 py-14 md:py-20 text-center space-y-6">
      <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-[var(--dhr-surface)] text-[var(--dhr-accent)] font-display text-3xl font-bold">
        {t.notFound.code}
      </div>

      <div className="space-y-2">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--dhr-ink)]">
          {t.notFound.title}
        </h1>
        <p className="text-sm text-[var(--dhr-muted)] max-w-md mx-auto">
          {t.notFound.subtitle}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="min-h-[44px] px-5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 cursor-pointer"
        >
          <Home className="w-4 h-4" />
          <span>{t.notFound.goHome}</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="min-h-[44px] px-5 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-sm font-semibold inline-flex items-center gap-2 hover:border-[var(--dhr-accent)] cursor-pointer"
        >
          <ShoppingBag className="w-4 h-4" />
          <span>{t.notFound.browseShop}</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('/track')}
          className="min-h-[44px] px-5 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-sm font-semibold inline-flex items-center gap-2 hover:border-[var(--dhr-accent)] cursor-pointer"
        >
          <PackageSearch className="w-4 h-4" />
          <span>{t.notFound.trackOrder}</span>
        </button>
      </div>

      {activeCategories.length > 0 && (
        <div className="pt-6 border-t border-[var(--dhr-border)] space-y-3">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--dhr-muted)]">
            <Compass className="w-3.5 h-3.5" />
            <span>{t.home.featuredCategories}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {activeCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate(`/category/${cat.slug}`)}
                className="px-3.5 py-2 rounded-xl bg-[var(--dhr-surface)] hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)] text-xs font-semibold transition-colors cursor-pointer"
              >
                {lang === 'bn' ? cat.nameBn : cat.nameEn}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="pt-2">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="text-xs text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)] inline-flex items-center gap-1 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{lang === 'bn' ? 'আগের পৃষ্ঠায় ফিরে যান' : 'Go Back'}</span>
        </button>
      </div>
    </main>
  );
};
