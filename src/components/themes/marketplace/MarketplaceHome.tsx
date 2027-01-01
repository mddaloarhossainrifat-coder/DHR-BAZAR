import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Headset,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Wallet,
  Zap,
} from 'lucide-react';
import { useStore } from '../../../context/StoreContext';
import { ProductCard } from '../../ProductCard';
import { BANNER_FALLBACK_IMAGE, normalizeBannerImageUrl } from '../../../utils/heroBannerUtils';

type MarketTab = 'all' | 'featured' | 'bestSellers' | 'specialOffers' | 'newArrivals';

export const MarketplaceHome: React.FC = () => {
  const {
    lang,
    navigate,
    banners,
    categories,
    products,
    settings,
    user,
    customerProfile,
  } = useStore();

  const activeBanners = useMemo(
    () => banners.filter((b) => b.isActive).sort((a, b) => a.order - b.order),
    [banners]
  );
  const activeCategories = useMemo(
    () =>
      categories
        .filter((c) => c.isActive && !c.parentId)
        .sort((a, b) => a.order - b.order),
    [categories]
  );
  const publishedProducts = useMemo(
    () => products.filter((p) => p.isPublished),
    [products]
  );

  const [slideIdx, setSlideIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<MarketTab>('all');
  const [visibleLimit, setVisibleLimit] = useState(10);

  const bannerCount = activeBanners.length;
  const safeSlideIdx = bannerCount > 0 ? slideIdx % bannerCount : 0;

  useEffect(() => {
    if (bannerCount <= 1) return;
    const t = window.setInterval(() => setSlideIdx((p) => (p + 1) % bannerCount), 5000);
    return () => window.clearInterval(t);
  }, [bannerCount]);

  // Real flash-sale countdown
  const fs = settings.flashSale;
  const [countdownText, setCountdownText] = useState('');
  useEffect(() => {
    if (!fs?.enabled || !fs?.endAt) {
      setCountdownText('');
      return;
    }
    const tick = () => {
      const diff = Date.parse(fs.endAt!) - Date.now();
      if (Number.isNaN(diff) || diff <= 0) {
        setCountdownText('');
        return;
      }
      const total = Math.floor(diff / 1000);
      const h = String(Math.floor(total / 3600)).padStart(2, '0');
      const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
      const s = String(total % 60).padStart(2, '0');
      setCountdownText(`${h}:${m}:${s}`);
    };
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [fs?.enabled, fs?.endAt]);

  const dealProducts = useMemo(() => {
    if (fs?.productIds?.length) {
      const picked = fs.productIds
        .map((id) => publishedProducts.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p));
      if (picked.length > 0) return picked.slice(0, 5);
    }
    const discounted = publishedProducts.filter(
      (p) => p.isSpecialOffer || (p.discountPrice !== undefined && p.discountPrice < p.price)
    );
    return (discounted.length > 0 ? discounted : publishedProducts).slice(0, 5);
  }, [fs, publishedProducts]);

  const tabProducts = useMemo(() => {
    switch (activeTab) {
      case 'featured':
        return publishedProducts.filter((p) => p.isFeatured);
      case 'bestSellers':
        return publishedProducts.filter((p) => p.isBestSeller);
      case 'specialOffers':
        return publishedProducts.filter(
          (p) => p.isSpecialOffer || (p.discountPrice !== undefined && p.discountPrice < p.price)
        );
      case 'newArrivals':
        return publishedProducts.filter((p) => p.isNewArrival);
      default:
        return publishedProducts;
    }
  }, [activeTab, publishedProducts]);

  const recommendedProducts = useMemo(
    () => [...publishedProducts].sort((a, b) => (b.rating || 0) - (a.rating || 0)),
    [publishedProducts]
  );

  const currentBanner = activeBanners[safeSlideIdx];
  const bannerImage = normalizeBannerImageUrl(currentBanner?.image) || BANNER_FALLBACK_IMAGE;

  return (
    <main className="w-full bg-[#F5F5F5] min-h-screen pb-10">
      <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 pt-3 sm:pt-4 space-y-5 sm:space-y-6">
        {/* Multi-Column Marketplace Hero Row */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          {/* Left Category Rail (Desktop) */}
          <aside className="hidden lg:flex lg:col-span-2 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-2 flex-col justify-between overflow-hidden">
            <div className="space-y-0.5">
              {activeCategories.slice(0, 10).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigate(`/category/${cat.slug}`)}
                  className="w-full px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--dhr-ink)] hover:bg-[#FFF7ED] hover:text-[#EA580C] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                >
                  <span className="truncate">{lang === 'bn' ? cat.nameBn : cat.nameEn}</span>
                  <ChevronRight className="w-3.5 h-3.5 opacity-40 shrink-0" />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => navigate('/categories')}
              className="mt-1 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#EA580C] hover:bg-[#FFF7ED] flex items-center justify-between cursor-pointer"
            >
              <span>{lang === 'bn' ? 'সব ক্যাটাগরি দেখুন' : 'View All'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </aside>

          {/* Wide Hero Banner Carousel */}
          <div className="lg:col-span-8 relative rounded-2xl overflow-hidden bg-slate-900 min-h-[200px] sm:min-h-[280px] lg:min-h-[340px]">
            <img
              src={bannerImage}
              alt={
                currentBanner
                  ? lang === 'bn'
                    ? currentBanner.titleBn
                    : currentBanner.titleEn
                  : 'DHR Bazar'
              }
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/72 via-black/38 to-transparent" />
            <div className="relative z-10 h-full flex flex-col justify-center p-5 sm:p-8 lg:p-10 max-w-lg text-white space-y-2.5 sm:space-y-3.5">
              <div className="text-xs font-semibold text-orange-300">
                {lang === 'bn' ? 'DHR Bazar মার্কেটপ্লেস' : 'DHR Bazar Marketplace'}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight text-balance">
                {currentBanner
                  ? lang === 'bn'
                    ? currentBanner.titleBn
                    : currentBanner.titleEn
                  : lang === 'bn'
                  ? 'প্রতিদিনের সেরা অফার ও মানসম্মত পণ্য'
                  : 'Daily Deals & Verified Quality'}
              </h1>
              {currentBanner && (
                <p className="text-xs sm:text-sm text-white/85 line-clamp-2">
                  {lang === 'bn' ? currentBanner.subtitleBn : currentBanner.subtitleEn}
                </p>
              )}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => navigate(currentBanner?.ctaLink || '/shop')}
                  className="px-5 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>
                    {currentBanner
                      ? lang === 'bn'
                        ? currentBanner.ctaTextBn
                        : currentBanner.ctaTextEn
                      : lang === 'bn'
                      ? 'এখনই কিনুন'
                      : 'Shop Now'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {bannerCount > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous slide"
                  onClick={() => setSlideIdx((p) => (p - 1 + bannerCount) % bannerCount)}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next slide"
                  onClick={() => setSlideIdx((p) => (p + 1) % bannerCount)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                  {activeBanners.map((b, i) => (
                    <button
                      key={b.id}
                      type="button"
                      aria-label={`Slide ${i + 1}`}
                      onClick={() => setSlideIdx(i)}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        i === safeSlideIdx ? 'w-6 bg-[#EA580C]' : 'w-2 bg-white/55'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Right Quick Member & Deal Card (Desktop) */}
          <div className="hidden lg:flex lg:col-span-2 flex-col gap-3">
            <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-2.5">
              <div className="text-xs font-bold text-[var(--dhr-ink)] truncate">
                {user
                  ? `${lang === 'bn' ? 'স্বাগতম' : 'Hello'}, ${customerProfile?.name || 'Member'}`
                  : lang === 'bn'
                  ? 'DHR Bazar-এ স্বাগতম'
                  : 'Welcome to DHR Bazar'}
              </div>
              <p className="text-[11px] text-[var(--dhr-muted)] leading-relaxed">
                {lang === 'bn'
                  ? 'অর্ডার ট্র্যাকিং ও দ্রুত চেকআউটের জন্য অ্যাকাউন্ট ব্যবহার করুন।'
                  : 'Track orders and check out faster with your account.'}
              </p>
              <div className="flex flex-col gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/account')}
                  className="w-full py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer"
                >
                  {user
                    ? lang === 'bn'
                      ? 'আমার অ্যাকাউন্ট'
                      : 'My Account'
                    : lang === 'bn'
                    ? 'লগইন / রেজিস্টার'
                    : 'Sign In / Join'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/track')}
                  className="w-full py-2 rounded-lg border border-[var(--dhr-border)] hover:bg-[var(--dhr-surface)] text-xs font-semibold cursor-pointer"
                >
                  {lang === 'bn' ? 'অর্ডার ট্র্যাক করুন' : 'Track Order'}
                </button>
              </div>
            </div>

            {dealProducts[0] && (
              <button
                type="button"
                onClick={() =>
                  navigate(`/product/${dealProducts[0].slug || dealProducts[0].id}`)
                }
                className="flex-1 bg-gradient-to-br from-[#FFF7ED] to-white border border-orange-200 rounded-2xl p-3 text-left flex flex-col justify-between cursor-pointer hover:border-orange-300 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#EA580C]">
                    {lang === 'bn' ? 'সেরা ডিল' : 'Top Deal'}
                  </span>
                  <Zap className="w-3.5 h-3.5 text-[#EA580C]" />
                </div>
                {dealProducts[0].images[0] && (
                  <img
                    src={dealProducts[0].images[0]}
                    alt={lang === 'bn' ? dealProducts[0].nameBn : dealProducts[0].nameEn}
                    referrerPolicy="no-referrer"
                    className="w-full h-24 object-cover rounded-xl my-2"
                  />
                )}
                <div className="text-xs font-bold text-[#C2410C] tabular-nums">
                  ৳{(dealProducts[0].discountPrice ?? dealProducts[0].price).toLocaleString('en-US')}
                </div>
              </button>
            )}
          </div>
        </section>

        {/* Service Trust Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {[
            {
              icon: Truck,
              title: lang === 'bn' ? 'দ্রুত ডেলিভারি' : 'Fast Delivery',
              sub: lang === 'bn' ? 'সারা বাংলাদেশে হোম ডেলিভারি' : 'Nationwide doorstep delivery',
            },
            {
              icon: Wallet,
              title: lang === 'bn' ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery',
              sub: lang === 'bn' ? 'পণ্য হাতে পেয়ে পেমেন্ট' : 'Pay safely on arrival',
            },
            {
              icon: ShieldCheck,
              title: lang === 'bn' ? 'মানের নিশ্চয়তা' : 'Verified Quality',
              sub: lang === 'bn' ? 'যাচাইকৃত আসল পণ্য' : 'Checked before dispatch',
            },
            {
              icon: Headset,
              title: lang === 'bn' ? 'সাপোর্ট টিম' : 'Customer Support',
              sub: lang === 'bn' ? 'যেকোনো সহায়তায় পাশে আছি' : 'Ready to help daily',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-xl px-3.5 py-3 flex items-center gap-3"
              >
                <div className="w-9 h-9 rounded-lg bg-[#FFF7ED] text-[#EA580C] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{item.title}</div>
                  <div className="text-[11px] text-[var(--dhr-muted)] truncate">{item.sub}</div>
                </div>
              </div>
            );
          })}
        </section>

        {/* Flash Sale Strip */}
        {dealProducts.length > 0 && (
          <section className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl overflow-hidden">
            <div className="px-4 sm:px-5 py-3 border-b border-[var(--dhr-border)] flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-[#FFF7ED] via-white to-white">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 text-sm sm:text-base font-bold text-[#EA580C]">
                  <Zap className="w-4 h-4 fill-current" />
                  <span>{lang === 'bn' ? 'ফ্ল্যাশ সেল' : 'Flash Sale'}</span>
                </span>
                {countdownText && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-white bg-[#EA580C] px-2.5 py-0.5 rounded-md">
                    <Clock className="w-3 h-3" />
                    <span>{countdownText}</span>
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => navigate('/shop?filter=offers')}
                className="text-xs font-semibold text-[#EA580C] border border-[#EA580C] px-3 py-1.5 rounded-lg hover:bg-[#EA580C] hover:text-white transition-colors cursor-pointer"
              >
                {lang === 'bn' ? 'সব অফার দেখুন' : 'Shop All Deals'}
              </button>
            </div>
            <div className="p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3.5">
              {dealProducts.map((p) => (
                <ProductCard key={p.id} product={p} variant="marketplace" />
              ))}
            </div>
          </section>
        )}

        {/* Popular Categories Grid */}
        {activeCategories.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg sm:text-xl font-bold">
                {lang === 'bn' ? 'জনপ্রিয় ক্যাটাগরি' : 'Popular Categories'}
              </h2>
              <button
                type="button"
                onClick={() => navigate('/categories')}
                className="text-xs font-semibold text-[#EA580C] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{lang === 'bn' ? 'সবগুলো' : 'All'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8 gap-2.5">
              {activeCategories.slice(0, 8).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigate(`/category/${cat.slug}`)}
                  className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-xl p-2.5 flex flex-col items-center text-center gap-2 hover:border-[#EA580C]/60 hover:shadow-sm transition-all cursor-pointer"
                >
                  <div className="w-full aspect-square rounded-lg bg-[var(--dhr-surface)] overflow-hidden flex items-center justify-center">
                    {cat.image ? (
                      <img
                        src={cat.image}
                        alt={lang === 'bn' ? cat.nameBn : cat.nameEn}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ShoppingBag className="w-6 h-6 text-[var(--dhr-muted)]" />
                    )}
                  </div>
                  <span className="text-[11px] font-semibold line-clamp-1">
                    {lang === 'bn' ? cat.nameBn : cat.nameEn}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Filterable Marketplace Showcase Tabs */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg sm:text-xl font-bold">
              {lang === 'bn' ? 'নির্বাচিত পণ্যসমূহ' : 'Featured Marketplace'}
            </h2>
            <div className="flex items-center gap-1 p-1 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-xl overflow-x-auto max-w-full">
              {(
                [
                  { id: 'all', bn: 'সব পণ্য', en: 'All' },
                  { id: 'featured', bn: 'ফিচার্ড', en: 'Featured' },
                  { id: 'bestSellers', bn: 'বেস্ট সেলার', en: 'Best Sellers' },
                  { id: 'specialOffers', bn: 'অফার', en: 'Offers' },
                  { id: 'newArrivals', bn: 'নতুন', en: 'New' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activeTab === tab.id
                      ? 'bg-[#EA580C] text-white'
                      : 'text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)]'
                  }`}
                >
                  {lang === 'bn' ? tab.bn : tab.en}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3.5">
            {(tabProducts.length > 0 ? tabProducts : publishedProducts)
              .slice(0, visibleLimit)
              .map((p) => (
                <ProductCard key={p.id} product={p} variant="marketplace" />
              ))}
          </div>

          {tabProducts.length > visibleLimit && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + 10)}
                className="px-8 py-2.5 rounded-xl border border-[#EA580C] text-[#EA580C] hover:bg-[#EA580C] hover:text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                {lang === 'bn' ? 'আরও পণ্য দেখুন' : 'Load More Products'}
              </button>
            </div>
          )}
        </section>

        {/* Recommended Just For You */}
        {recommendedProducts.length > 0 && (
          <section className="space-y-3 pt-2">
            <h2 className="font-display text-lg sm:text-xl font-bold">
              {lang === 'bn' ? 'আপনার জন্য সুপারিশকৃত' : 'Recommended For You'}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3.5">
              {recommendedProducts.slice(0, 5).map((p) => (
                <ProductCard key={`rec-${p.id}`} product={p} variant="marketplace" />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
};
