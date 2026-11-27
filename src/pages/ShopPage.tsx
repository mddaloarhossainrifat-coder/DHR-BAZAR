import React, { useEffect, useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { ProductCard } from '../components/ProductCard';
import { SearchLottieAnim } from '../components/Animations';
import { ProductGridSkeleton, RevealSection } from '../components/MotionPrimitives';

export const ShopPage: React.FC<{ mode?: 'shop' | 'categories' | 'wishlist' }> = ({
  mode = 'shop',
}) => {
  const { lang, products, categories, wishlistIds, queryParams, navigate } = useStore();
  const t = useT(lang);

  const initialCat = queryParams.get('category') || 'all';
  const searchQuery = queryParams.get('q') || '';
  const specialFilter = queryParams.get('filter') || '';

  const [selectedCategory, setSelectedCategory] = useState(initialCat);
  const [selectedSize, setSelectedSize] = useState('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');

  useEffect(() => {
    setSelectedCategory(queryParams.get('category') || 'all');
  }, [queryParams]);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.isActive).sort((a, b) => a.order - b.order),
    [categories]
  );

  const filteredProducts = useMemo(() => {
    let list = products.filter((p) => p.isPublished);
    if (mode === 'wishlist') {
      list = list.filter((p) => wishlistIds.includes(p.id));
    }
    if (selectedCategory !== 'all') {
      list = list.filter((p) => p.categoryId === selectedCategory);
    }
    if (specialFilter === 'offers') {
      list = list.filter(
        (p) => p.isSpecialOffer || (p.discountPrice !== undefined && p.discountPrice < p.price)
      );
    } else if (specialFilter === 'new') {
      list = list.filter((p) => p.isNewArrival);
    } else if (specialFilter === 'bestseller') {
      list = list.filter((p) => p.isBestSeller);
    }
    if (selectedSize !== 'all') {
      list = list.filter((p) => p.sizes.includes(selectedSize));
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.nameEn.toLowerCase().includes(q) ||
          p.nameBn.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.categoryEn.toLowerCase().includes(q) ||
          p.categoryBn.toLowerCase().includes(q)
      );
    }
    if (sortBy === 'price_asc') {
      list = [...list].sort(
        (a, b) => (a.discountPrice ?? a.price) - (b.discountPrice ?? b.price)
      );
    } else if (sortBy === 'price_desc') {
      list = [...list].sort(
        (a, b) => (b.discountPrice ?? b.price) - (a.discountPrice ?? a.price)
      );
    }
    return list;
  }, [products, mode, wishlistIds, selectedCategory, specialFilter, selectedSize, searchQuery, sortBy]);

  const pageTitle =
    mode === 'wishlist'
      ? t.nav.wishlist
      : mode === 'categories'
      ? t.nav.categories
      : searchQuery
      ? `"${searchQuery}"`
      : t.nav.shop;

  return (
    <main className="max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-10 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--dhr-border)] pb-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold">{pageTitle}</h1>
          <p className="text-xs sm:text-sm text-[var(--dhr-muted)] mt-1 tabular-nums">
            {filteredProducts.length} {lang === 'bn' ? 'টি পণ্য পাওয়া গেছে' : 'products available'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-[var(--dhr-muted)]">
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </div>
          <select
            value={selectedSize}
            onChange={(e) => setSelectedSize(e.target.value)}
            aria-label="Filter by size"
            className="h-9 px-3 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-xs font-medium"
          >
            <option value="all">{lang === 'bn' ? 'সব সাইজ' : 'All Sizes'}</option>
            {['S', 'M', 'L', 'XL', 'XXL'].map((sz) => (
              <option key={sz} value={sz}>
                {sz}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc')}
            aria-label="Sort products"
            className="h-9 px-3 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-xs font-medium"
          >
            <option value="featured">{lang === 'bn' ? 'সাজানো: ফিচার্ড' : 'Sort: Featured'}</option>
            <option value="price_asc">{lang === 'bn' ? 'দাম: কম থেকে বেশি' : 'Price: Low to High'}</option>
            <option value="price_desc">{lang === 'bn' ? 'দাম: বেশি থেকে কম' : 'Price: High to Low'}</option>
          </select>
        </div>
      </div>

      {/* Category Horizontal Tabs */}
      {mode !== 'wishlist' && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] border-transparent'
                : 'bg-[var(--dhr-card)] border-[var(--dhr-border)] text-[var(--dhr-ink)] hover:bg-[var(--dhr-surface)]'
            }`}
          >
            {lang === 'bn' ? 'সব পণ্য' : 'All'}
          </button>
          {activeCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] border-transparent'
                  : 'bg-[var(--dhr-card)] border-[var(--dhr-border)] text-[var(--dhr-ink)] hover:bg-[var(--dhr-surface)]'
              }`}
            >
              {lang === 'bn' ? cat.nameBn : cat.nameEn}
            </button>
          ))}
        </div>
      )}

      {/* Product Grid: 2 columns on mobile, 3-4 columns on tablet/desktop */}
      {products.length === 0 ? (
        <ProductGridSkeleton count={8} />
      ) : filteredProducts.length === 0 ? (
        <div className="py-16 text-center bg-[var(--dhr-surface)]/50 rounded-2xl border border-[var(--dhr-border)] space-y-3">
          <SearchLottieAnim className="w-12 h-12 mx-auto" triggerKey={searchQuery ? 1 : 0} label={t.search.noResults} />
          <p className="font-display text-lg font-bold">
            {mode === 'wishlist' ? t.account.noWishlist : t.search.noResults}
          </p>
          <p className="text-xs text-[var(--dhr-muted)]">{t.search.noResultsHint}</p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setSelectedSize('all');
              navigate('/shop');
            }}
            className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer"
          >
            {t.cart.continueShopping}
          </button>
        </div>
      ) : (
        <RevealSection>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 md:gap-5">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </RevealSection>
      )}
    </main>
  );
};
