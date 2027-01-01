import React, { useState } from 'react';
import { Heart, Scale, ShoppingCart, Star } from 'lucide-react';
import { Product, StorefrontThemeId } from '../types';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { BagArrowAnim } from './Animations';
import { FadeImage, RevealSection } from './MotionPrimitives';

export const ProductCard: React.FC<{ product: Product; variant?: StorefrontThemeId }> = ({
  product,
  variant,
}) => {
  const {
    lang,
    navigate,
    wishlistIds,
    toggleWishlist,
    compareIds,
    toggleCompare,
    addToCart,
    showToast,
    effectiveStorefrontTheme,
  } = useStore();
  const t = useT(lang);
  const [imgError, setImgError] = useState(false);
  const [heartAnim, setHeartAnim] = useState(false);
  const [quickAddKey, setQuickAddKey] = useState(0);

  const activeVariant: StorefrontThemeId = variant || effectiveStorefrontTheme || 'classic';
  const isWishlisted = wishlistIds.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  const handleCompare = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleCompare(product.id);
  };
  const effectivePrice = product.discountPrice ?? product.price;
  const hasDiscount = product.discountPrice !== undefined && product.discountPrice < product.price;
  const discountPct = hasDiscount
    ? Math.max(1, Math.round(((product.price - effectivePrice) / product.price) * 100))
    : 0;
  const name = lang === 'bn' ? product.nameBn : product.nameEn;
  const category = lang === 'bn' ? product.categoryBn : product.categoryEn;

  const handleHeart = (e: React.MouseEvent) => {
    e.stopPropagation();
    setHeartAnim(true);
    setTimeout(() => setHeartAnim(false), 380);
    toggleWishlist(product.id);
  };

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    setQuickAddKey((k) => k + 1);
    const defaultSize = product.sizes?.[0] || 'Standard';
    const defaultColor = product.colors?.[0]?.nameEn || 'Default';
    const defaultColorHex = product.colors?.[0]?.hex || '#1F1A16';
    const stockKey = `${defaultSize}_${defaultColor}`;
    const variantAvail =
      product.variantStock?.[stockKey] ??
      product.variantStock?.[`Default_${defaultColor}`] ??
      product.variantStock?.[defaultColor] ??
      product.totalStock ??
      1;

    addToCart({
      key: `${product.id}_${defaultSize}_${defaultColor}`,
      productId: product.id,
      sku: product.sku,
      nameEn: product.nameEn,
      nameBn: product.nameBn,
      image: product.images[0] || '',
      size: defaultSize,
      color: defaultColor,
      colorHex: defaultColorHex,
      unitPrice: effectivePrice,
      quantity: 1,
      maxStock: Math.max(1, variantAvail),
    });
    showToast(t.product.addedToBag, 'success');
  };

  if (activeVariant === 'marketplace') {
    return (
      <article
        onClick={() => navigate(`/product/${product.slug || product.id}`)}
        className="h-full min-w-0 w-full group bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-xl overflow-hidden flex flex-col transition-all duration-150 hover:shadow-md hover:border-orange-400/70 cursor-pointer"
      >
        <div className="relative aspect-square bg-[var(--dhr-surface)] overflow-hidden">
          {!imgError && product.images[0] ? (
            <img
              src={product.images[0]}
              alt={name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-[var(--dhr-surface)] text-[var(--dhr-muted)]">
              <BagArrowAnim className="w-9 h-9 opacity-60" label={name} />
            </div>
          )}

          {hasDiscount && (
            <span className="absolute top-1.5 left-1.5 bg-[#F85606] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-sm tabular-nums shadow-xs">
              -{discountPct}%
            </span>
          )}

          <button
            type="button"
            onClick={handleHeart}
            aria-label="Toggle wishlist"
            className={`absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-white/90 border border-black/10 flex items-center justify-center transition-transform cursor-pointer ${
              heartAnim ? 'scale-125' : 'hover:scale-105'
            }`}
          >
            <Heart
              className={`w-3.5 h-3.5 ${
                isWishlisted ? 'fill-red-600 text-red-600' : 'text-slate-700'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={handleCompare}
            aria-label="Compare product"
            title={lang === 'bn' ? 'তুলনা করুন' : 'Compare'}
            className={`absolute top-9 right-1.5 w-7 h-7 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
              isCompared
                ? 'bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] border-transparent'
                : 'bg-white/90 text-slate-700 border-black/10 hover:border-slate-500'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5">
          <div className="space-y-1 min-w-0">
            <h3 className="text-xs sm:text-[13px] font-medium text-[var(--dhr-ink)] leading-snug line-clamp-2 min-h-[2.4em]">
              {name}
            </h3>
            <div className="flex flex-wrap items-baseline gap-1.5 tabular-nums">
              <span className="text-sm sm:text-[15px] font-bold text-[#F85606]">
                ৳{effectivePrice.toLocaleString()}
              </span>
              {hasDiscount && (
                <span className="text-[11px] text-[var(--dhr-muted)] line-through">
                  ৳{product.price.toLocaleString()}
                </span>
              )}
            </div>
          </div>

          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between gap-1 text-[10px] text-[var(--dhr-muted)] tabular-nums">
              <span className="inline-flex items-center gap-0.5">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
                <span className="font-medium text-[var(--dhr-ink)]">{product.rating.toFixed(1)}</span>
                <span>({product.reviewCount})</span>
              </span>
              <span className="truncate">
                {product.totalStock <= 0
                  ? lang === 'bn'
                    ? 'স্টক শেষ'
                    : 'Out'
                  : lang === 'bn'
                  ? `স্টক ${product.totalStock}`
                  : `${product.totalStock} left`}
              </span>
            </div>

            <button
              type="button"
              onClick={handleQuickAdd}
              disabled={product.totalStock <= 0}
              className="w-full h-8 rounded-md bg-[var(--dhr-surface)] hover:bg-[#F85606] hover:text-white text-[var(--dhr-ink)] disabled:opacity-40 text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {product.totalStock <= 0 ? t.product.outOfStock : t.product.addToCart}
              </span>
            </button>
          </div>
        </div>
      </article>
    );
  }

  if (activeVariant === 'premium') {
    return (
      <RevealSection className="h-full min-w-0">
        <article
          onClick={() => navigate(`/product/${product.slug || product.id}`)}
          className="h-full min-w-0 w-full group flex flex-col cursor-pointer"
        >
          <div className="relative aspect-[4/5] w-full bg-[var(--dhr-surface)] overflow-hidden">
            {!imgError && product.images[0] ? (
              <FadeImage
                src={product.images[0]}
                alt={name}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-[var(--dhr-surface)] text-[var(--dhr-muted)]">
                <BagArrowAnim className="w-10 h-10 opacity-50" label={name} />
              </div>
            )}

            <button
              type="button"
              onClick={handleHeart}
              aria-label="Toggle wishlist"
              className={`absolute top-3 right-3 w-9 h-9 rounded-full bg-[var(--dhr-canvas)]/85 backdrop-blur-xs flex items-center justify-center transition-all cursor-pointer ${
                heartAnim ? 'scale-125' : 'opacity-80 group-hover:opacity-100'
              }`}
            >
              <Heart
                className={`w-4 h-4 ${
                  isWishlisted ? 'fill-[var(--dhr-ink)] text-[var(--dhr-ink)]' : 'text-[var(--dhr-ink)]'
                }`}
                strokeWidth={1.6}
              />
            </button>

            <button
              type="button"
              onClick={handleCompare}
              aria-label="Compare product"
              title={lang === 'bn' ? 'তুলনা করুন' : 'Compare'}
              className={`absolute top-14 right-3 w-9 h-9 rounded-full backdrop-blur-xs flex items-center justify-center transition-all cursor-pointer ${
                isCompared
                  ? 'bg-[var(--dhr-ink)] text-[var(--dhr-canvas)]'
                  : 'bg-[var(--dhr-canvas)]/85 text-[var(--dhr-ink)] opacity-80 group-hover:opacity-100'
              }`}
            >
              <Scale className="w-4 h-4" strokeWidth={1.6} />
            </button>

            <button
              type="button"
              onClick={handleQuickAdd}
              disabled={product.totalStock <= 0}
              className="absolute inset-x-3 bottom-3 h-10 bg-[var(--dhr-canvas)]/95 text-[var(--dhr-ink)] border border-[var(--dhr-border)] text-[11px] uppercase tracking-[0.14em] font-semibold opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:bg-[var(--dhr-ink)] hover:text-[var(--dhr-canvas)] transition-all disabled:opacity-40 cursor-pointer"
            >
              {product.totalStock <= 0 ? t.product.outOfStock : t.product.addToCart}
            </button>
          </div>

          <div className="pt-4 flex-1 flex flex-col justify-between gap-2 text-center sm:text-left">
            <div className="space-y-1 min-w-0">
              <div className="text-[10px] uppercase tracking-[0.16em] text-[var(--dhr-muted)] truncate">
                {category}
              </div>
              <h3 className="text-sm sm:text-[15px] font-medium text-[var(--dhr-ink)] leading-snug line-clamp-2">
                {name}
              </h3>
            </div>
            <div className="flex items-baseline justify-center sm:justify-start gap-2.5 tabular-nums">
              <span className="text-sm font-semibold text-[var(--dhr-ink)]">
                ৳{effectivePrice.toLocaleString()}
              </span>
              {hasDiscount && (
                <span className="text-xs text-[var(--dhr-muted)] line-through">
                  ৳{product.price.toLocaleString()}
                </span>
              )}
            </div>
          </div>
        </article>
      </RevealSection>
    );
  }

  return (
    <RevealSection className="h-full min-w-0">
      <article
        data-dhr-size-target="productCards"
        onClick={() => navigate(`/product/${product.slug || product.id}`)}
        className="h-full min-w-0 w-full group bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.985] cursor-pointer"
      >
      {/* 4:3 Image Container */}
      <div
        data-dhr-size-img="productCards"
        className="relative aspect-[4/3] bg-[var(--dhr-surface)] overflow-hidden"
      >
        {!imgError && product.images[0] ? (
          <FadeImage
            src={product.images[0]}
            alt={name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-[var(--dhr-surface)] text-[var(--dhr-muted)]">
            <BagArrowAnim className="w-10 h-10 mb-1 opacity-60" label={name} />
            <span className="text-xs font-medium line-clamp-1">{name}</span>
          </div>
        )}

        {/* Wishlist Heart Button */}
        <button
          type="button"
          onClick={handleHeart}
          aria-label="Toggle wishlist"
          className={`absolute top-2 right-2 min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] rounded-full bg-[var(--dhr-canvas)]/90 backdrop-blur-xs border border-[var(--dhr-border)] flex items-center justify-center transition-transform cursor-pointer ${
            heartAnim ? 'scale-125' : 'hover:scale-105'
          }`}
        >
          <Heart
            className={`w-4 h-4 dhr-icon dhr-icon-heart ${
              heartAnim ? 'dhr-anim-heart-pop' : ''
            } ${
              isWishlisted ? 'fill-red-600 text-red-600' : 'text-[var(--dhr-ink)]'
            }`}
          />
        </button>

        {/* Compare Button */}
        <button
          type="button"
          onClick={handleCompare}
          aria-label="Compare product"
          title={lang === 'bn' ? 'তুলনা করুন' : 'Compare'}
          className={`absolute top-12 sm:top-13 right-2 min-h-[30px] min-w-[30px] sm:min-h-[34px] sm:min-w-[34px] rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
            isCompared
              ? 'bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] border-transparent'
              : 'bg-[var(--dhr-canvas)]/90 backdrop-blur-xs border-[var(--dhr-border)] text-[var(--dhr-ink)] hover:border-[var(--dhr-accent)]'
          }`}
        >
          <Scale className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Card Body */}
      <div className="p-2.5 sm:p-3.5 md:p-4 flex-1 min-w-0 flex flex-col justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-[var(--dhr-muted)] truncate">
            <span className="truncate">{category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular shrink-0">{product.sku}</span>
            {product.isDemo && (
              <>
                <span aria-hidden="true">·</span>
                <span>Demo</span>
              </>
            )}
          </div>

          <h3 className="text-xs sm:text-sm md:text-[15px] font-semibold text-[var(--dhr-ink)] leading-snug line-clamp-2 break-words">
            {name}
          </h3>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-1.5 pt-1 min-w-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0 tabular-nums">
              <span className="text-[13px] sm:text-sm md:text-base font-bold text-[var(--dhr-ink)]">
                ৳{effectivePrice.toLocaleString()}
              </span>
              {hasDiscount && (
                <span className="text-[11px] sm:text-xs text-[var(--dhr-muted)] line-through">
                  ৳{product.price.toLocaleString()}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-[var(--dhr-muted)] tabular-nums mt-0.5">
              <Star className="w-3 h-3 fill-amber-500 text-amber-500 shrink-0" />
              <span>{product.rating.toFixed(1)}</span>
              <span>({product.reviewCount})</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={product.totalStock <= 0}
            aria-label={t.product.addToCart}
            className="group/add min-h-[34px] sm:min-h-[38px] px-2 sm:px-3 max-w-full rounded-lg bg-[var(--dhr-surface)] text-[var(--dhr-ink)] hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)] disabled:opacity-40 text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors shrink-0 cursor-pointer"
          >
            {product.totalStock > 0 && (
              <span
                key={`add-bag-${quickAddKey}`}
                className={`inline-flex items-center justify-center shrink-0 ${
                  quickAddKey > 0 ? 'dhr-anim-bag-pop' : ''
                }`}
              >
                <BagArrowAnim
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 dhr-icon dhr-icon-bag group-hover/add:brightness-0 group-hover/add:invert"
                  triggerKey={quickAddKey}
                  playOnClick={false}
                  label={t.product.addToCart}
                />
              </span>
            )}
            <span className="truncate">{product.totalStock <= 0 ? t.product.outOfStock : t.product.addToCart}</span>
          </button>
        </div>
      </div>
      </article>
    </RevealSection>
  );
};
