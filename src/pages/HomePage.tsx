import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { ProductCard } from '../components/ProductCard';
import { BoxOpenAnim } from '../components/Animations';
import { FadeImage, HeroSkeleton, RevealSection } from '../components/MotionPrimitives';

type HomeTab = 'featured' | 'specialOffers' | 'newArrivals' | 'bestSellers' | 'recommended';

export const HomePage: React.FC = () => {
  const { lang, navigate, banners, categories, products, reviews, settings } = useStore();
  const t = useT(lang);

  const activeBanners = useMemo(
    () => banners.filter((b) => b.isActive).sort((a, b) => a.order - b.order),
    [banners]
  );

  const [slideIdx, setSlideIdx] = useState(0);
  const [isBannerPaused, setIsBannerPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const bannerCount = activeBanners.length;
  const safeSlideIdx = bannerCount > 0 ? slideIdx % bannerCount : 0;

  // Auto-scroll hero banners smoothly every 5.5 seconds (5-6s interval)
  useEffect(() => {
    if (bannerCount <= 1 || isBannerPaused) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % bannerCount);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [bannerCount, isBannerPaused]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    setIsBannerPaused(true);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current !== null && bannerCount > 1) {
      const deltaX = e.changedTouches[0].clientX - touchStartX.current;
      if (Math.abs(deltaX) > 40) {
        if (deltaX < 0) {
          setSlideIdx((prev) => (prev + 1) % bannerCount);
        } else {
          setSlideIdx((prev) => (prev - 1 + bannerCount) % bannerCount);
        }
      }
    }
    touchStartX.current = null;
    setIsBannerPaused(false);
  };

  const [activeTab, setActiveTab] = useState<HomeTab>('featured');

  const publishedProducts = useMemo(
    () => products.filter((p) => p.isPublished),
    [products]
  );

  const tabProducts = useMemo(() => {
    switch (activeTab) {
      case 'featured':
        return publishedProducts.filter((p) => p.isFeatured);
      case 'specialOffers':
        return publishedProducts.filter(
          (p) => p.isSpecialOffer || (p.discountPrice !== undefined && p.discountPrice < p.price)
        );
      case 'newArrivals':
        return publishedProducts.filter((p) => p.isNewArrival);
      case 'bestSellers':
        return publishedProducts.filter((p) => p.isBestSeller);
      case 'recommended':
        return [...publishedProducts].sort((a, b) => b.rating - a.rating);
      default:
        return publishedProducts;
    }
  }, [activeTab, publishedProducts]);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.isActive).sort((a, b) => a.order - b.order),
    [categories]
  );

  // Build 2-row visual category showcase tiles (real categories + direct storefront tiles)
  const categoryTiles = useMemo(() => {
    const baseTiles = activeCategories.map((cat) => ({
      id: cat.id,
      title: lang === 'bn' ? cat.nameBn : cat.nameEn,
      image: cat.image || '/src/assets/images/product_parka_jacket_1795759784851.jpg',
      kind: 'image' as const,
      onClick: () => navigate(`/shop?category=${encodeURIComponent(cat.id)}`),
    }));

    const quickShortcuts = [
      {
        id: 'shortcut-offers',
        title: lang === 'bn' ? 'বিশেষ অফার' : 'Special Offers',
        image: '/src/assets/images/product_cable_sweater_1795759785637.jpg',
        kind: 'image' as const,
        onClick: () => navigate('/shop?filter=offers'),
      },
      {
        id: 'shortcut-new',
        title: lang === 'bn' ? 'নতুন কালেকশন' : 'New Arrivals',
        image: '/src/assets/images/hero_fleece_collection_1795759784506.jpg',
        kind: 'image' as const,
        onClick: () => navigate('/shop?filter=new'),
      },
      {
        id: 'shortcut-best',
        title: lang === 'bn' ? 'সেরা বিক্রিত' : 'Best Sellers',
        image: '/src/assets/images/hero_winter_editorial_1795759784860.jpg',
        kind: 'image' as const,
        onClick: () => navigate('/shop?filter=bestseller'),
      },
      {
        id: 'shortcut-track',
        title: lang === 'bn' ? 'অর্ডার ট্র্যাক' : 'Track Order',
        image: '',
        kind: 'track' as const,
        onClick: () => navigate('/track'),
      },
      {
        id: 'shortcut-all',
        title: lang === 'bn' ? 'সব পণ্য' : 'All Products',
        image: '',
        kind: 'all' as const,
        onClick: () => navigate('/categories'),
      },
    ];

    return [...baseTiles, ...quickShortcuts];
  }, [activeCategories, lang, navigate]);

  const approvedReviews = useMemo(() => {
    const list = reviews.filter((r) => r.isApproved);
    if (list.length > 0) return list.slice(0, 3);
    return [
      {
        id: 'sample-r1',
        productId: 'prod-savoy-parka',
        userId: 'sample',
        authorName: lang === 'bn' ? 'তানভীর আহমেদ · ঢাকা' : 'Tanvir Ahmed · Dhaka',
        rating: 5,
        comment:
          lang === 'bn'
            ? 'পার্কা জ্যাকেটটির ফিনিশিং ও উষ্ণতা অসাধারণ। সাভার থেকে ১ দিনেই হাতে পেয়েছি।'
            : 'Outstanding stitch quality and warmth on the Savoy Parka. Arrived in Dhanmondi within 24 hours.',
        isApproved: true,
      },
      {
        id: 'sample-r2',
        productId: 'prod-heritage-hoodie',
        userId: 'sample',
        authorName: lang === 'bn' ? 'সাদিয়া ইসলাম · চট্টগ্রাম' : 'Sadia Islam · Chattogram',
        rating: 5,
        comment:
          lang === 'bn'
            ? '৪২০ জিএসএম ফ্লিস হুডি অনেক ভারী এবং নরম। ক্যাশ অন ডেলিভারি খুবই সুবিধাজনক।'
            : 'The 420GSM fleece hoodie feels substantial and cozy. Smooth COD delivery to GEC Circle.',
        isApproved: true,
      },
      {
        id: 'sample-r3',
        productId: 'prod-nordic-sweater',
        userId: 'sample',
        authorName: lang === 'bn' ? 'রাফিউল করিম · সিলেট' : 'Rafiul Karim · Sylhet',
        rating: 5,
        comment:
          lang === 'bn'
            ? 'মিল্ক ক্রিম কেবল সোয়েটারটির রঙ ও বুনন ছবির মতোই সুন্দর।'
            : 'The Milk Cream cable sweater texture matches the studio photos perfectly.',
        isApproved: true,
      },
    ];
  }, [reviews, lang]);

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 pt-3 sm:pt-4 md:pt-6 pb-8 space-y-6 md:space-y-10">
      {/* 1. Full-Width Auto-Scrolling Hero Banner Carousel (5.5s interval) + Centered Dots Below */}
      <section aria-label="Promotional Banners" className="space-y-2.5">
        <div
          onMouseEnter={() => setIsBannerPaused(true)}
          onMouseLeave={() => setIsBannerPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="relative rounded-2xl overflow-hidden bg-[var(--dhr-surface)] border border-[var(--dhr-border)] shadow-xs group"
        >
          {bannerCount > 0 ? (
            <div
              className="flex transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
              style={{ transform: `translateX(-${safeSlideIdx * 100}%)` }}
            >
              {activeBanners.map((banner) => (
                <div
                  key={banner.id}
                  onClick={() => navigate(banner.ctaLink || '/shop')}
                  className="w-full shrink-0 relative h-[205px] sm:h-[280px] md:h-[360px] lg:h-[400px] flex flex-col justify-between cursor-pointer"
                >
                  <FadeImage
                    src={banner.image}
                    alt={lang === 'bn' ? banner.titleBn : banner.titleEn}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover object-center"
                  />
                  {/* Balanced editorial gradient scrim for sharp legibility */}
                  <div className="absolute inset-0 bg-gradient-to-r from-[#17110D]/90 via-[#17110D]/50 to-[#17110D]/15" />

                  <div className="relative z-10 px-4 py-3 sm:p-7 md:p-10 max-w-2xl my-auto space-y-2 sm:space-y-3 text-white">
                    <h1 className="font-display text-lg sm:text-3xl lg:text-4xl font-bold leading-snug line-clamp-2 text-balance drop-shadow-xs">
                      {lang === 'bn' ? banner.titleBn : banner.titleEn}
                    </h1>
                    <p className="hidden sm:block text-xs sm:text-sm text-white/88 leading-relaxed line-clamp-2 max-w-lg">
                      {lang === 'bn' ? banner.subtitleBn : banner.subtitleEn}
                    </p>
                    <div className="pt-0.5 sm:pt-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(banner.ctaLink || '/shop');
                        }}
                        className="px-4 py-1.5 sm:px-5 sm:py-2.5 rounded-full bg-[#FFFDF8] text-[#1F1A16] text-[11px] sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:opacity-95 active:scale-95 transition-all shadow-sm cursor-pointer"
                      >
                        <span>{lang === 'bn' ? banner.ctaTextBn : banner.ctaTextEn}</span>
                        <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Slim Bottom Banner Feature Bar */}
                  <div className="relative z-10 bg-black/48 backdrop-blur-xs px-4 sm:px-8 py-1.5 flex items-center justify-between gap-2 text-[10px] sm:text-xs text-white/92 font-medium">
                    <span className="truncate">{lang === 'bn' ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery'}</span>
                    <span aria-hidden="true" className="text-white/40">·</span>
                    <span className="truncate">{lang === 'bn' ? '৬৪ জেলায় দ্রুত ডেলিভারি' : '64-District Shipping'}</span>
                    <span aria-hidden="true" className="text-white/40">·</span>
                    <span className="truncate">
                      {lang === 'bn'
                        ? `ঢাকা ৳${settings.delivery.insideDhakaCharge}`
                        : `Dhaka ৳${settings.delivery.insideDhakaCharge}`}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <HeroSkeleton />
          )}

          {bannerCount > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous banner"
                onClick={() => setSlideIdx((i) => (i - 1 + bannerCount) % bannerCount)}
                className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-black/45 text-white items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-black/65 transition-opacity cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next banner"
                onClick={() => setSlideIdx((i) => (i + 1) % bannerCount)}
                className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-black/45 text-white items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-black/65 transition-opacity cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}
        </div>

        {/* Centered Pagination Dots Directly Below Hero Banner */}
        {bannerCount > 1 && (
          <div className="flex items-center justify-center gap-1.5 pt-0.5">
            {activeBanners.map((b, idx) => {
              const active = idx === safeSlideIdx;
              return (
                <button
                  key={b.id}
                  type="button"
                  aria-label={`Banner slide ${idx + 1}`}
                  onClick={() => setSlideIdx(idx)}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    active
                      ? 'w-6 bg-[var(--dhr-accent)]'
                      : 'w-1.5 bg-[var(--dhr-ink)]/20 hover:bg-[var(--dhr-ink)]/40'
                  }`}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* 2. 2-Row Visual Category Icon Grid */}
      <RevealSection>
        <section aria-label={t.home.featuredCategories}>
          <div className="grid grid-rows-2 grid-flow-col auto-cols-[80px] sm:auto-cols-[98px] gap-x-3 gap-y-3.5 overflow-x-auto no-scrollbar pb-1 md:grid-rows-1 md:grid-flow-row md:grid-cols-5 lg:grid-cols-10 md:gap-3.5 md:overflow-visible md:pb-0">
            {categoryTiles.map((tile) => (
              <button
                key={tile.id}
                type="button"
                onClick={tile.onClick}
                className="group flex flex-col items-center gap-1.5 text-center active:scale-95 transition-transform cursor-pointer"
              >
                <div className="w-full aspect-square rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] shadow-xs p-1.5 overflow-hidden flex items-center justify-center group-hover:border-[var(--dhr-accent)] group-hover:-translate-y-0.5 transition-all">
                  {tile.kind === 'track' ? (
                    <BoxOpenAnim className="w-11 h-11" playOnClick={false} label={tile.title} />
                  ) : tile.kind === 'all' ? (
                    <div className="w-full h-full rounded-xl bg-[var(--dhr-surface)]/80 flex items-center justify-center text-[var(--dhr-accent)]">
                      <LayoutGrid className="w-7 h-7" />
                    </div>
                  ) : (
                    <FadeImage
                      src={tile.image}
                      alt={tile.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover rounded-xl group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                </div>
                <span className="text-[11px] sm:text-xs font-medium text-[var(--dhr-ink)] leading-tight line-clamp-2 px-0.5">
                  {tile.title}
                </span>
              </button>
            ))}
          </div>
        </section>
      </RevealSection>

      {/* 3. Rich Gradient "Quick Deal" Tabbed Product Showcase */}
      <RevealSection delayMs={40}>
        <section className="rounded-2xl overflow-hidden bg-gradient-to-br from-[#231710] via-[#3A2519] to-[#6B4226] shadow-sm">
        {/* Header & White Active Tab Strip */}
        <div className="px-4 sm:px-6 pt-4 sm:pt-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-white">
              <h2 className="font-display text-lg sm:text-2xl font-bold tracking-tight">
                {lang === 'bn' ? 'কুইক ডিল' : 'Quick Deal'}
              </h2>
              <Zap className="w-5 h-5 text-amber-400 fill-amber-400 shrink-0" />
            </div>

            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-white/90 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t.home.viewAllProducts}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-end gap-1 sm:gap-2 overflow-x-auto no-scrollbar mt-3.5">
            {(
              [
                {
                  key: 'featured',
                  label: lang === 'bn' ? 'আজকের ডিল' : "Today's Deal",
                },
                {
                  key: 'specialOffers',
                  label: lang === 'bn' ? 'ক্লিয়ারেন্স সেল' : 'Clearance Sale',
                },
                {
                  key: 'newArrivals',
                  label: t.home.tabs.newArrivals,
                },
                {
                  key: 'bestSellers',
                  label: t.home.tabs.bestSellers,
                },
                {
                  key: 'recommended',
                  label: t.home.tabs.recommended,
                },
              ] as { key: HomeTab; label: string }[]
            ).map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-t-xl text-xs sm:text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--dhr-canvas)] text-[var(--dhr-ink)] font-bold'
                      : 'text-white/85 hover:text-white hover:bg-white/10 font-medium'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Connected Product Shelf Tray */}
        <div className="bg-[var(--dhr-canvas)] p-3 sm:p-5 border-t border-black/5">
          <div className="flex md:grid md:grid-cols-3 lg:grid-cols-4 gap-3.5 md:gap-4 overflow-x-auto md:overflow-visible no-scrollbar pb-1 md:pb-0 snap-x snap-mandatory">
            {(tabProducts.length > 0 ? tabProducts : publishedProducts).slice(0, 8).map((product) => (
              <div key={product.id} className="w-[66vw] sm:w-[42vw] md:w-auto shrink-0 snap-start">
                <ProductCard product={product} />
              </div>
            ))}
          </div>
        </div>
      </section>
      </RevealSection>

      {/* 4. Compact 4-Column Trust Strip + Customer Voices */}
      <RevealSection delayMs={70}>
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 grid grid-cols-2 gap-3">
          {[
            { icon: ShieldCheck, title: t.home.trust.codTitle, desc: t.home.trust.codDesc },
            { icon: Truck, title: t.home.trust.nationwideTitle, desc: t.home.trust.nationwideDesc },
            { icon: Sparkles, title: t.home.trust.qualityTitle, desc: t.home.trust.qualityDesc },
            { icon: MessageCircle, title: t.home.trust.supportTitle, desc: t.home.trust.supportDesc },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex flex-col justify-between gap-2"
              >
                <Icon className="w-5 h-5 text-[var(--dhr-accent)]" />
                <div>
                  <h3 className="text-xs sm:text-sm font-semibold">{item.title}</h3>
                  <p className="text-[11px] sm:text-xs text-[var(--dhr-muted)] mt-0.5 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-7 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">{t.home.reviewsTitle}</h2>
            <span className="text-xs text-[var(--dhr-muted)]">{t.home.promoEyebrow}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {approvedReviews.map((rev) => (
              <div
                key={rev.id}
                className="p-3.5 rounded-xl bg-[var(--dhr-surface)]/55 border border-[var(--dhr-border)] flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-center gap-0.5 text-amber-500">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-current" />
                  ))}
                </div>
                <p className="text-xs text-[var(--dhr-ink)] leading-relaxed line-clamp-3">
                  "{rev.comment}"
                </p>
                <p className="text-[11px] font-semibold text-[var(--dhr-muted)]">{rev.authorName}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      </RevealSection>
    </main>
  );
};
