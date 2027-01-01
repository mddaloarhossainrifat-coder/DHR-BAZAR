import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  ImagePlus,
  PlayCircle,
  Star,
  X,
  ZoomIn,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { submitProductReview, uploadProductMedia } from '../services/firestoreService';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { BagArrowAnim, CheckboxAnim } from '../components/Animations';
import { ActionButtonLoader, ProductDetailSkeleton } from '../components/BrandedLoader';

export const ProductDetailPage: React.FC<{ productId: string }> = ({ productId }) => {
  const {
    lang,
    products,
    categories,
    reviews,
    navigate,
    addToCart,
    setIsCartOpen,
    wishlistIds,
    toggleWishlist,
    user,
    signInCustomerGoogle,
    showToast,
    productsLoaded,
    initialDataReady,
    loadingExperience,
  } = useStore();
  const t = useT(lang);
  const showDetailSkeleton =
    Boolean(loadingExperience?.enabled) &&
    Boolean(loadingExperience?.skeletonEnabled) &&
    Boolean(loadingExperience?.pageToggles?.productDetail);

  const product = useMemo(
    () => products.find((p) => p.id === productId || p.slug === productId),
    [products, productId]
  );

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [selectedSize, setSelectedSize] = useState<string>(product?.sizes?.[0] || 'Standard');
  const [selectedColor, setSelectedColor] = useState<string>(
    product?.colors?.[0]?.nameEn || 'Default'
  );
  const [qty, setQty] = useState(1);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewImages, setReviewImages] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [addBagKey, setAddBagKey] = useState(0);
  const [buyNowKey, setBuyNowKey] = useState(0);
  const [reviewKey, setReviewKey] = useState(0);

  if (!product) {
    if (!productsLoaded && !initialDataReady && showDetailSkeleton) {
      return <ProductDetailSkeleton />;
    }
    return (
      <main className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold">{t.search.noResults}</h1>
        <p className="text-sm text-[var(--dhr-muted)]">{t.search.noResultsHint}</p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-sm font-semibold cursor-pointer"
          >
            {t.cart.continueShopping}
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-5 py-2.5 rounded-xl border border-[var(--dhr-border)] text-sm font-semibold cursor-pointer"
          >
            {t.nav.home}
          </button>
        </div>
      </main>
    );
  }

  const hasSizes = product.sizes && product.sizes.length > 0;
  const effectiveSize = hasSizes
    ? product.sizes.includes(selectedSize)
      ? selectedSize
      : product.sizes[0]
    : 'Standard';

  const colorObj =
    product.colors.find((c) => c.nameEn === selectedColor) ||
    product.colors[0] || { nameEn: 'Default', nameBn: 'ডিফল্ট', hex: '#1F1A16' };

  const stockKey = `${effectiveSize}_${colorObj.nameEn}`;
  const variantStock =
    product.variantStock && stockKey in product.variantStock
      ? product.variantStock[stockKey]
      : product.variantStock && `Standard_${colorObj.nameEn}` in product.variantStock
      ? product.variantStock[`Standard_${colorObj.nameEn}`]
      : product.variantStock && colorObj.nameEn in product.variantStock
      ? product.variantStock[colorObj.nameEn]
      : product.totalStock;

  const variantOverridePrice =
    product.variantPrices?.[stockKey] ?? product.variantPrices?.[effectiveSize];
  const baseEffectivePrice = product.discountPrice ?? product.price;
  const effectivePrice =
    typeof variantOverridePrice === 'number' && variantOverridePrice > 0
      ? variantOverridePrice
      : baseEffectivePrice;

  const hasDiscount = effectivePrice < product.price;
  const isWishlisted = wishlistIds.includes(product.id);
  const productVideos = Array.from(
    new Set([...(product.videoUrl ? [product.videoUrl] : []), ...(product.videos || [])].filter(Boolean))
  );

  const productReviews = reviews.filter((r) => r.productId === product.id && r.isApproved);
  const matchedCat = categories.find((c) => c.id === product.categoryId);

  const handleAdd = (goCheckout: boolean) => {
    if (variantStock <= 0) return;
    if (!goCheckout) {
      setAddBagKey((k) => k + 1);
    } else {
      setBuyNowKey((k) => k + 1);
    }
    addToCart({
      key: `${product.id}_${effectiveSize}_${colorObj.nameEn}`,
      productId: product.id,
      sku: product.sku,
      nameEn: product.nameEn,
      nameBn: product.nameBn,
      image: product.images[0] || '',
      size: effectiveSize,
      color: colorObj.nameEn,
      colorHex: colorObj.hex,
      unitPrice: effectivePrice,
      quantity: qty,
      maxStock: variantStock,
    });
    if (goCheckout) {
      navigate('/checkout');
    } else {
      showToast(t.product.addedToBag, 'success');
      setIsCartOpen(true);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null || product.images.length <= 1) return;
    const diff = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(diff) > 40) {
      if (diff < 0) {
        setActiveImageIdx((i) => (i + 1) % product.images.length);
      } else {
        setActiveImageIdx((i) => (i - 1 + product.images.length) % product.images.length);
      }
    }
    setTouchStartX(null);
  };

  const handleReviewPhotoUpload = async (file?: File) => {
    if (!file || reviewImages.length >= 3) return;
    setUploadingPhoto(true);
    try {
      const url = await uploadProductMedia(file, 'reviews');
      setReviewImages((prev) => [...prev, url].slice(0, 3));
      showToast(lang === 'bn' ? 'ছবি যুক্ত হয়েছে' : 'Photo attached!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Photo upload unavailable', 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !reviewComment.trim()) return;
    setSubmittingReview(true);
    try {
      await submitProductReview({
        id: `rev-${Date.now()}`,
        productId: product.id,
        userId: user.uid,
        authorName: user.displayName || 'Verified Customer',
        rating: reviewRating,
        comment: reviewComment.trim(),
        images: reviewImages,
        isApproved: true,
      });
      setReviewComment('');
      setReviewImages([]);
      setReviewKey((k) => k + 1);
      showToast(lang === 'bn' ? 'রিভিউ প্রকাশিত হয়েছে' : 'Review submitted!', 'success');
    } catch {
      showToast('Failed to submit review', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <main className="dhr-container px-3 sm:px-4 md:px-6 py-5 md:py-10 space-y-8 min-w-0 overflow-x-clip">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumbs
          items={[
            { label: t.nav.shop, path: '/shop' },
            {
              label: lang === 'bn' ? product.categoryBn : product.categoryEn,
              path: matchedCat?.slug
                ? `/category/${matchedCat.slug}`
                : `/shop?category=${encodeURIComponent(product.categoryId)}`,
            },
            { label: lang === 'bn' ? product.nameBn : product.nameEn },
          ]}
        />
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t.nav.shop}</span>
        </button>
      </div>

      {/* Contiguous Purchase Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Left: Interactive Gallery with Zoom & Mobile Swipe */}
        <div className="lg:col-span-7 space-y-3 min-w-0">
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onClick={() => setZoomed((z) => !z)}
            className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[var(--dhr-surface)] border border-[var(--dhr-border)] cursor-zoom-in"
          >
            {product.images[activeImageIdx] || product.images[0] ? (
              <img
                src={product.images[activeImageIdx] || product.images[0]}
                alt={lang === 'bn' ? product.nameBn : product.nameEn}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover transition-transform duration-300 ${
                  zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100'
                }`}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-[var(--dhr-muted)]">
                No image available
              </div>
            )}
            <span className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-lg bg-[var(--dhr-canvas)]/85 text-[11px] font-medium inline-flex items-center gap-1 border border-[var(--dhr-border)]">
              <ZoomIn className="w-3.5 h-3.5" />
              <span>{zoomed ? '1.5x' : 'Zoom'}</span>
            </span>
          </div>

          {product.images.length > 1 && (
            <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setActiveImageIdx(idx);
                    setZoomed(false);
                  }}
                  className={`w-20 h-16 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${
                    idx === activeImageIdx
                      ? 'border-[var(--dhr-accent)]'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img}
                    alt={`View ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {productVideos.length > 0 && (
            <div className="p-4 rounded-2xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <PlayCircle className="w-4 h-4 text-[var(--dhr-accent)]" />
                <span>{t.product.videoTitle}</span>
              </div>
              <div className="grid grid-cols-1 gap-3">
                {productVideos.map((vUrl, vIdx) => (
                  <video
                    key={`${vUrl}-${vIdx}`}
                    src={vUrl}
                    controls
                    playsInline
                    className="w-full rounded-xl max-h-72 bg-black"
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Sticky Contiguous Purchase Controls */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 md:p-6 space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--dhr-muted)]">
              <span>{lang === 'bn' ? product.categoryBn : product.categoryEn}</span>
              {(product.subcategoryEn || product.subcategoryBn) && (
                <>
                  <span aria-hidden="true">›</span>
                  <span>{lang === 'bn' ? product.subcategoryBn : product.subcategoryEn}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {t.product.sku}: {product.sku}
              </span>
              {product.isDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{t.product.demoNotice}</span>
                </>
              )}
            </div>

            <h1 className="font-display text-2xl md:text-3xl font-bold leading-snug">
              {lang === 'bn' ? product.nameBn : product.nameEn}
            </h1>

            {(product.shortDescriptionEn || product.shortDescriptionBn) && (
              <p className="text-xs sm:text-sm text-[var(--dhr-muted)] leading-relaxed">
                {lang === 'bn'
                  ? product.shortDescriptionBn || product.shortDescriptionEn
                  : product.shortDescriptionEn || product.shortDescriptionBn}
              </p>
            )}

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-baseline gap-2.5 tabular-nums">
                <span className="text-2xl font-bold text-[var(--dhr-ink)]">
                  ৳{effectivePrice.toLocaleString()}
                </span>
                {hasDiscount && (
                  <span className="text-base text-[var(--dhr-muted)] line-through">
                    ৳{product.price.toLocaleString()}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 text-xs font-medium tabular-nums">
                <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                <span>{product.rating.toFixed(1)}</span>
                <span className="text-[var(--dhr-muted)]">({product.reviewCount})</span>
              </div>
            </div>
          </div>

          {/* Color / Variant Selector */}
          {product.colors.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold">
                {t.product.selectColor}:{' '}
                <span className="text-[var(--dhr-muted)]">
                  {lang === 'bn' ? colorObj.nameBn : colorObj.nameEn}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((c) => {
                  const active = c.nameEn === colorObj.nameEn;
                  return (
                    <button
                      key={c.nameEn}
                      type="button"
                      onClick={() => setSelectedColor(c.nameEn)}
                      className={`h-10 px-3 rounded-xl border flex items-center gap-2 text-xs font-medium cursor-pointer ${
                        active
                          ? 'border-[var(--dhr-accent)] bg-[var(--dhr-surface)]'
                          : 'border-[var(--dhr-border)] bg-[var(--dhr-card)]'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{lang === 'bn' ? c.nameBn : c.nameEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Size / Option Variants + Stock Badge */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>{hasSizes ? t.product.selectSize : t.common.status}</span>
              <span
                className={`tabular-nums ${
                  variantStock > 0 ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {variantStock > 0
                  ? `${t.product.inStock} (${variantStock})`
                  : t.product.outOfStock}
              </span>
            </div>
            {hasSizes && (
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((sz) => {
                  const active = sz === effectiveSize;
                  const szStock =
                    product.variantStock?.[`${sz}_${colorObj.nameEn}`] ?? product.totalStock;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        setSelectedSize(sz);
                        setQty(1);
                      }}
                      className={`min-w-[48px] h-11 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] border-transparent'
                          : 'bg-[var(--dhr-card)] border-[var(--dhr-border)] hover:bg-[var(--dhr-surface)]'
                      } ${szStock <= 0 ? 'opacity-45' : ''}`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quantity & Action Buttons */}
          <div className="flex items-center gap-3 pt-1">
            <div className="flex items-center border border-[var(--dhr-border)] rounded-xl h-12 bg-[var(--dhr-canvas)]">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="w-10 h-full text-base font-semibold cursor-pointer"
              >
                -
              </button>
              <span className="w-8 text-center text-sm font-semibold tabular-nums">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(Math.max(1, variantStock), q + 1))}
                className="w-10 h-full text-base font-semibold cursor-pointer"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-label="Save to wishlist"
              className="h-12 px-4 rounded-xl border border-[var(--dhr-border)] flex items-center gap-1.5 text-xs font-semibold hover:bg-[var(--dhr-surface)] cursor-pointer"
            >
              <Heart
                className={`w-4 h-4 dhr-icon dhr-icon-heart ${
                  isWishlisted ? 'fill-red-600 text-red-600 dhr-anim-heart-pop' : ''
                }`}
              />
              <span>{isWishlisted ? t.product.saved : t.product.save}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              disabled={variantStock <= 0}
              onClick={() => handleAdd(false)}
              className="h-12 px-2 sm:px-4 rounded-xl border border-[var(--dhr-accent)] text-[var(--dhr-accent)] font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 sm:gap-2 min-w-0 hover:bg-[var(--dhr-surface)] disabled:opacity-40 cursor-pointer"
            >
              <BagArrowAnim
                className="w-4 h-4 sm:w-5 sm:h-5 shrink-0"
                triggerKey={addBagKey}
                playOnClick={false}
              />
              <span className="truncate">{t.product.addToCart}</span>
            </button>
            <button
              type="button"
              disabled={variantStock <= 0}
              onClick={() => handleAdd(true)}
              className="h-12 px-2 sm:px-4 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 sm:gap-2 min-w-0 hover:opacity-95 disabled:opacity-40 cursor-pointer"
            >
              <CheckboxAnim
                className="w-4 h-4 sm:w-5 sm:h-5 shrink-0"
                inverted
                triggerKey={buyNowKey}
                playOnClick={false}
                label={t.product.buyNow}
              />
              <span className="truncate">{t.product.buyNow}</span>
            </button>
          </div>

          {/* Description + Brand/Material/Attributes */}
          <div className="pt-3 border-t border-[var(--dhr-border)] space-y-3">
            <div className="space-y-1.5">
              <h2 className="text-xs font-semibold text-[var(--dhr-muted)]">
                {t.product.description}
              </h2>
              <p className="text-sm leading-relaxed text-[var(--dhr-ink)] whitespace-pre-line break-words">
                {lang === 'bn' ? product.descriptionBn : product.descriptionEn}
              </p>
            </div>

            {(product.brand || product.material || (product.attributes && product.attributes.length > 0)) && (
              <div className="rounded-xl bg-[var(--dhr-surface)]/50 border border-[var(--dhr-border)] divide-y divide-[var(--dhr-border)] text-xs">
                {product.brand && (
                  <div className="px-3 py-2 flex justify-between gap-3 min-w-0">
                    <span className="text-[var(--dhr-muted)] shrink-0">
                      {lang === 'bn' ? 'ব্র্যান্ড' : 'Brand'}
                    </span>
                    <span className="font-semibold text-right break-words min-w-0">{product.brand}</span>
                  </div>
                )}
                {product.material && (
                  <div className="px-3 py-2 flex justify-between gap-3 min-w-0">
                    <span className="text-[var(--dhr-muted)] shrink-0">
                      {lang === 'bn' ? 'মেটেরিয়াল / স্পেসিফিকেশন' : 'Material / Spec'}
                    </span>
                    <span className="font-semibold text-right break-words min-w-0">{product.material}</span>
                  </div>
                )}
                {(product.attributes || []).map((attr, idx) => (
                  <div key={idx} className="px-3 py-2 flex justify-between gap-3 min-w-0">
                    <span className="text-[var(--dhr-muted)] shrink-0">
                      {lang === 'bn' ? attr.nameBn : attr.nameEn}
                    </span>
                    <span className="font-semibold text-right break-words min-w-0">
                      {lang === 'bn' ? attr.valueBn : attr.valueEn}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4 border-t border-[var(--dhr-border)]">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-xl font-bold">
            {t.product.reviews} ({productReviews.length})
          </h2>
          {productReviews.length === 0 ? (
            <p className="text-sm text-[var(--dhr-muted)]">{t.product.noReviews}</p>
          ) : (
            <div className="space-y-3">
              {productReviews.map((r) => (
                <div
                  key={r.id}
                  className="p-4 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{r.authorName}</span>
                    <div className="flex items-center gap-0.5 text-amber-500">
                      {Array.from({ length: r.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-[var(--dhr-muted)]">{r.comment}</p>
                  {r.images && r.images.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {r.images.map((url, idx) => (
                        <img
                          key={`${url}-${idx}`}
                          src={url}
                          alt="Customer review"
                          className="w-16 h-16 rounded-lg object-cover border border-[var(--dhr-border)]"
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4">
          <h3 className="font-display text-lg font-bold">{t.product.writeReview}</h3>
          {!user ? (
            <div className="space-y-3">
              <p className="text-xs text-[var(--dhr-muted)]">{t.product.signInToReview}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={signInCustomerGoogle}
                  className="px-4 py-2.5 rounded-xl bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-xs font-semibold cursor-pointer"
                >
                  {t.account.googleBtn}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/account?redirect=${encodeURIComponent(`/product/${product.slug || product.id}`)}`
                    )
                  }
                  className="px-4 py-2.5 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
                >
                  {t.nav.account}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleReviewSubmit} className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold">{t.product.yourRating}:</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setReviewRating(num)}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          num <= reviewRating ? 'fill-amber-500 text-amber-500' : 'text-black/20'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder={t.product.yourComment}
                required
                className="w-full p-3 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-sm focus:outline-none focus:border-[var(--dhr-accent)]"
              />
              <div className="flex flex-wrap items-center gap-2">
                {reviewImages.length < 3 && (
                  <label className="px-3 py-1.5 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--dhr-surface)]">
                    {uploadingPhoto ? (
                      <ActionButtonLoader label={lang === 'bn' ? 'আপলোড হচ্ছে...' : 'Uploading...'} />
                    ) : (
                      <>
                        <ImagePlus className="w-3.5 h-3.5 text-[var(--dhr-accent)]" />
                        <span>{lang === 'bn' ? 'ছবি যোগ করুন' : 'Add Photo'}</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingPhoto}
                      onChange={(e) => {
                        void handleReviewPhotoUpload(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                )}
                {reviewImages.map((img, idx) => (
                  <div key={img} className="relative w-11 h-11 rounded-lg overflow-hidden border">
                    <img src={img} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setReviewImages((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-0 right-0 bg-black/70 text-white w-4 h-4 flex items-center justify-center"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="submit"
                disabled={submittingReview || uploadingPhoto}
                className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                {submittingReview ? (
                  <ActionButtonLoader inverted label={t.common.loading} />
                ) : (
                  <>
                    <CheckboxAnim
                      className="w-4 h-4 shrink-0"
                      inverted
                      triggerKey={reviewKey}
                      playOnClick={false}
                      label={t.product.submitReview}
                    />
                    <span>{t.product.submitReview}</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
};
