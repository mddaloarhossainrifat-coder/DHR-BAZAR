import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';

export const SearchOverlayModal: React.FC = () => {
  const { isSearchOpen, setIsSearchOpen, products, categories, lang, navigate } = useStore();
  const t = useT(lang);
  const [queryText, setQueryText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isSearchOpen) {
      setQueryText('');
      const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(timer);
    }
  }, [isSearchOpen]);

  useEffect(() => {
    if (!isSearchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isSearchOpen, setIsSearchOpen]);

  const matchedProducts = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => p.isPublished)
      .filter(
        (p) =>
          p.nameEn.toLowerCase().includes(q) ||
          p.nameBn.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.categoryEn.toLowerCase().includes(q) ||
          p.categoryBn.toLowerCase().includes(q) ||
          (p.brand || '').toLowerCase().includes(q) ||
          (p.tags || []).some((tg) => tg.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [products, queryText]);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.isActive).sort((a, b) => a.order - b.order),
    [categories]
  );

  if (!isSearchOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = queryText.trim();
    setIsSearchOpen(false);
    if (clean) {
      navigate(`/shop?q=${encodeURIComponent(clean)}`);
    } else {
      navigate('/shop');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 pt-12 sm:pt-20">
      <div
        onClick={() => setIsSearchOpen(false)}
        className="fixed inset-0 bg-black/45 backdrop-blur-xs"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.searchModal.title}
        className="relative z-10 w-full max-w-xl rounded-3xl bg-[var(--dhr-canvas)]/92 backdrop-blur-xl border border-white/50 shadow-2xl overflow-hidden animate-pop-in"
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <span className="text-xs font-semibold text-[var(--dhr-muted)]">
            {t.searchModal.title}
          </span>
          <button
            type="button"
            onClick={() => setIsSearchOpen(false)}
            aria-label={t.common.close}
            className="w-8 h-8 rounded-full hover:bg-[var(--dhr-surface)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4 dhr-icon dhr-icon-close" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-4 pb-3">
          <div className="flex items-center gap-2 rounded-2xl border-2 border-[var(--dhr-accent)] bg-[var(--dhr-card)] px-3.5 py-2">
            <Search className="w-4 h-4 text-[var(--dhr-accent)] shrink-0 dhr-icon dhr-icon-search" />
            <input
              ref={inputRef}
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder={t.searchModal.typeToSearch}
              className="w-full bg-transparent text-sm text-[var(--dhr-ink)] placeholder:text-[var(--dhr-muted)] focus:outline-none"
            />
            {queryText && (
              <button
                type="button"
                onClick={() => setQueryText('')}
                className="p-1 text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              className="h-9 px-4 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              {lang === 'bn' ? 'খুঁজুন' : 'Search'}
            </button>
          </div>
        </form>

        <div className="max-h-[60vh] overflow-y-auto px-4 pb-5">
          {queryText.trim() ? (
            matchedProducts.length > 0 ? (
              <div className="divide-y divide-[var(--dhr-border)] bg-[var(--dhr-card)] rounded-2xl border border-[var(--dhr-border)] overflow-hidden">
                {matchedProducts.map((p) => {
                  const eff = p.discountPrice ?? p.price;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setIsSearchOpen(false);
                        navigate(`/product/${p.slug || p.id}`);
                      }}
                      className="w-full flex items-center gap-3 p-3 text-left hover:bg-[var(--dhr-surface)]/50 transition-colors cursor-pointer"
                    >
                      <img
                        src={p.images[0]}
                        alt={lang === 'bn' ? p.nameBn : p.nameEn}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-xl object-cover bg-[var(--dhr-surface)] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[var(--dhr-ink)] truncate">
                          {lang === 'bn' ? p.nameBn : p.nameEn}
                        </p>
                        <p className="text-xs text-[var(--dhr-muted)] truncate">
                          {lang === 'bn' ? p.categoryBn : p.categoryEn} · {p.sku}
                        </p>
                      </div>
                      <span className="text-sm font-bold tabular-nums text-[var(--dhr-ink)]">
                        ৳{eff.toLocaleString()}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="w-full py-2.5 text-center text-xs font-semibold text-[var(--dhr-accent)] hover:bg-[var(--dhr-surface)]/40 inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>{t.search.viewAll}</span>
                  <ArrowRight className="w-3.5 h-3.5 dhr-icon dhr-icon-arrow-r" />
                </button>
              </div>
            ) : (
              <div className="py-8 text-center space-y-1">
                <p className="text-sm font-semibold">{t.search.noResults}</p>
                <p className="text-xs text-[var(--dhr-muted)]">{t.search.noResultsHint}</p>
              </div>
            )
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[var(--dhr-muted)] px-1">
                {t.searchModal.popularCategories}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {activeCategories.slice(0, 9).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setIsSearchOpen(false);
                      navigate(`/category/${cat.slug}`);
                    }}
                    className="flex items-center gap-2.5 p-2 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] hover:border-[var(--dhr-accent)] text-left transition-colors cursor-pointer"
                  >
                    {cat.image && (
                      <img
                        src={cat.image}
                        alt={lang === 'bn' ? cat.nameBn : cat.nameEn}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-lg object-cover bg-[var(--dhr-surface)] shrink-0"
                      />
                    )}
                    <span className="text-xs font-semibold text-[var(--dhr-ink)] truncate">
                      {lang === 'bn' ? cat.nameBn : cat.nameEn}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
