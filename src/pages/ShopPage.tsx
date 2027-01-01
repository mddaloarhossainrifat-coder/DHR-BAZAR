import React, { useEffect, useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { ProductCard } from '../components/ProductCard';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { SearchLottieAnim } from '../components/Animations';
import { ProductGridSkeleton, RevealSection } from '../components/MotionPrimitives';

export const ShopPage: React.FC<{
  mode?: 'shop' | 'categories' | 'wishlist';
  categorySlug?: string;
}> = ({ mode = 'shop', categorySlug }) => {
  const {
    lang,
    products,
    categories,
    wishlistIds,
    queryParams,
    navigate,
    productsLoaded,
    initialDataReady,
    loadingExperience,
  } = useStore();
  const t = useT(lang);
  const showShopSkeleton =
    Boolean(loadingExperience?.enabled) &&
    Boolean(loadingExperience?.skeletonEnabled) &&
    Boolean(loadingExperience?.pageToggles?.shop);

  const initialCat = queryParams.get('category') || 'all';
  const initialSubcat = queryParams.get('subcategory') || 'all';
  const searchQuery = queryParams.get('q') || '';
  const specialFilter = queryParams.get('filter') || '';

  const matchedSlugCategory = useMemo(() => {
    if (!categorySlug) return undefined;
    return categories.find((c) => c.slug === categorySlug || c.id === categorySlug);
  }, [categories, categorySlug]);

  const [selectedCategory, setSelectedCategory] = useState(
    matchedSlugCategory?.id || initialCat
  );
  const [selectedSubcategory, setSelectedSubcategory] = useState(initialSubcat);
  const [selectedSize, setSelectedSize] = useState('all');
  const [selectedColor, setSelectedColor] = useState('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');

  useEffect(() => {
    if (matchedSlugCategory) {
      setSelectedCategory(matchedSlugCategory.id);
      setSelectedSubcategory('all');
    } else {
      setSelectedCategory(queryParams.get('category') || 'all');
      setSelectedSubcategory(queryParams.get('subcategory') || 'all');
    }
  }, [queryParams, matchedSlugCategory]);

  const activeCategories = useMemo(
    () =>
      categories
        .filter((c) => c.isActive && !c.parentId)
        .sort((a, b) => a.order - b.order),
    [categories]
  );

  const activeSubcategories = useMemo(
    () =>
      selectedCategory === 'all'
        ? []
        : categories
            .filter((c) => c.isActive && c.parentId === selectedCategory)
            .sort((a, b) => a.order - b.order),
    [categories, selectedCategory]
  );

  // Derive sizes strictly from published products so universal categories don't show forced apparel sizes
  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    products
      .filter((p) => p.isPublished)
      .forEach((p) => (p.sizes || []).forEach((s) => s && set.add(s)));
    return Array.from(set);
  }, [products]);

  const availableColors = useMemo(() => {
    const set = new Set<string>();
    products
      .filter((p) => p.isPublished)
      .forEach((p) => (p.colors || []).forEach((c) => c.nameEn && set.add(c.nameEn)));
    return Array.from(set);
  }, [products]);

  const filteredProducts = useMemo(() => {
    let list = products.filter((p) => p.isPublished);
    if (mode === 'wishlist') {
      list = list.filter((p) => wishlistIds.includes(p.id));
    }
    if (selectedCategory !== 'all') {
      list = list.filter(
        (p) => p.categoryId === selectedCategory || p.subcategoryId === selectedCategory
      );
    }
    if (selectedSubcategory !== 'all') {
      list = list.filter((p) => p.subcategoryId === selectedSubcategory);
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
    if (selectedColor !== 'all') {
      list = list.filter((p) => p.colors.some((c) => c.nameEn === selectedColor));
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.nameEn.toLowerCase().includes(q) ||
          p.nameBn.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.categoryEn.toLowerCase().includes(q) ||
          p.categoryBn.toLowerCase().includes(q) ||
          (p.subcategoryEn || '').toLowerCase().includes(q) ||
          (p.brand || '').toLowerCase().includes(q) ||
          (p.material || '').toLowerCase().includes(q) ||
          (p.tags || []).some((tg) => tg.toLowerCase().includes(q))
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
  }, [
    products,
    mode,
    wishlistIds,
    selectedCategory,
    selectedSubcategory,
    specialFilter,
    selectedSize,
    selectedColor,
    searchQuery,
    sortBy,
  ]);

  const activeCategoryObj = categories.find((c) => c.id === selectedCategory);

  const pageTitle =
    mode === 'wishlist'
      ? t.nav.wishlist
      : mode === 'categories'
      ? t.nav.categories
      : activeCategoryObj
      ? lang === 'bn'
        ? activeCategoryObj.nameBn
        : activeCategoryObj.nameEn
      : searchQuery
      ? `"${searchQuery}"`
      : t.nav.shop;

  const breadcrumbItems = useMemo(() => {
    const items: { label: string; path?: string }[] = [];
    if (mode === 'wishlist') {
      items.push({ label: t.nav.wishlist });
    } else if (mode === 'categories') {
      items.push({ label: t.nav.categories });
    } else {
      items.push({ label: t.nav.shop, path: '/shop' });
      if (activeCategoryObj) {
        items.push({
          label: lang === 'bn' ? activeCategoryObj.nameBn : activeCategoryObj.nameEn,
        });
      }
    }
    return items;
  }, [mode, activeCategoryObj, lang, t.nav.categories, t.nav.shop, t.nav.wishlist]);

  return (
    <main className="dhr-container px-3 sm:px-4 md:px-6 py-6 md:py-10 space-y-6 min-w-0">
      <Breadcrumbs items={breadcrumbItems} />

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--dhr-border)] pb-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl md:text-3xl font-bold break-words">{pageTitle}</h1>
          <p className="text-xs sm:text-sm text-[var(--dhr-muted)] mt-1 tabular-nums">
            {filteredProducts.length} {lang === 'bn' ? 'টি পণ্য পাওয়া গেছে' : 'products available'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-[var(--dhr-muted)] shrink-0">
            <SlidersHorizontal className="w-3.5 h-3.5 dhr-icon dhr-icon-filter" />
          </div>
          {availableSizes.length > 0 && (
            <select
              value={selectedSize}
              onChange={(e) => setSelectedSize(e.target.value)}
              aria-label="Filter by size"
              className="h-9 px-2.5 sm:px-3 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-xs font-medium max-w-full min-w-0"
            >
              <option value="all">{lang === 'bn' ? 'সব সাইজ / অপশন' : 'All Options'}</option>
              {availableSizes.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          )}

          {availableColors.length > 0 && (
            <select
              value={selectedColor}
              onChange={(e) => setSelectedColor(e.target.value)}
              aria-label="Filter by color"
              className="h-9 px-2.5 sm:px-3 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-xs font-medium max-w-full min-w-0"
            >
              <option value="all">{lang === 'bn' ? 'সব রং' : 'All Colors'}</option>
              {availableColors.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
          )}

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc')}
            aria-label="Sort products"
            className="h-9 px-2.5 sm:px-3 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-xs font-medium max-w-full min-w-0"
          >
            <option value="featured">{lang === 'bn' ? 'সাজানো: ফিচার্ড' : 'Sort: Featured'}</option>
            <option value="price_asc">{lang === 'bn' ? 'দাম: কম থেকে বেশি' : 'Price: Low to High'}</option>
            <option value="price_desc">{lang === 'bn' ? 'দাম: বেশি থেকে কম' : 'Price: High to Low'}</option>
          </select>
        </div>
      </div>

      {/* Category & Subcategory Horizontal Tabs */}
      {mode !== 'wishlist' && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSelectedSubcategory('all');
                if (categorySlug) navigate('/shop');
              }}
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
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setSelectedSubcategory('all');
                }}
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

          {activeSubcategories.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={() => setSelectedSubcategory('all')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap border cursor-pointer ${
                  selectedSubcategory === 'all'
                    ? 'bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] border-transparent'
                    : 'bg-[var(--dhr-surface)] border-[var(--dhr-border)] text-[var(--dhr-ink)]'
                }`}
              >
                {lang === 'bn' ? 'সব সাব-ক্যাটাগরি' : 'All Subcategories'}
              </button>
              {activeSubcategories.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSelectedSubcategory(sub.id)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap border cursor-pointer ${
                    selectedSubcategory === sub.id
                      ? 'bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] border-transparent'
                      : 'bg-[var(--dhr-surface)] border-[var(--dhr-border)] text-[var(--dhr-ink)]'
                  }`}
                >
                  {lang === 'bn' ? sub.nameBn : sub.nameEn}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Product Grid */}
      {((!productsLoaded && !initialDataReady && showShopSkeleton) || products.length === 0) ? (
        <ProductGridSkeleton count={8} />
      ) : filteredProducts.length === 0 ? (
        <div className="py-16 text-center bg-[var(--dhr-surface)]/50 rounded-2xl border border-[var(--dhr-border)] space-y-3">
          <SearchLottieAnim
            className="w-12 h-12 mx-auto"
            triggerKey={searchQuery ? 1 : 0}
            label={t.search.noResults}
          />
          <p className="font-display text-lg font-bold">
            {mode === 'wishlist' ? t.account.noWishlist : t.search.noResults}
          </p>
          <p className="text-xs text-[var(--dhr-muted)]">{t.search.noResultsHint}</p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setSelectedSubcategory('all');
              setSelectedSize('all');
              setSelectedColor('all');
              navigate('/shop');
            }}
            className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer"
          >
            {t.cart.continueShopping}
          </button>
        </div>
      ) : (
        <RevealSection>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3.5 md:gap-5">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </RevealSection>
      )}
    </main>
  );
};
