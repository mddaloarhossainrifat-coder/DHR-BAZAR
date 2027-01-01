import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Mail, ShieldCheck, Star, Truck } from 'lucide-react';
import { useStore } from '../../../context/StoreContext';
import { ProductCard } from '../../ProductCard';
import { subscribeNewsletter } from '../../../services/firestoreService';
import { BANNER_FALLBACK_IMAGE, normalizeBannerImageUrl } from '../../../utils/heroBannerUtils';

type EditorialTab = 'all' | 'featured' | 'bestSellers' | 'specialOffers';

export const PremiumHome: React.FC = () => {
  const {
    lang,
    navigate,
    banners,
    categories,
    products,
    reviews,
    settings,
    showToast,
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
  const [activeTab, setActiveTab] = useState<EditorialTab>('all');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSubmitting, setNewsletterSubmitting] = useState(false);
  const [newsletterDone, setNewsletterDone] = useState(false);

  const bannerCount = activeBanners.length;
  const safeIdx = bannerCount > 0 ? slideIdx % bannerCount : 0;
  const heroBanner = activeBanners[safeIdx];

  useEffect(() => {
    if (bannerCount <= 1) return;
    const t = window.setInterval(() => setSlideIdx((p) => (p + 1) % bannerCount), 6500);
    return () => window.clearInterval(t);
  }, [bannerCount]);

  const curatedProducts = useMemo(() => {
    switch (activeTab) {
      case 'featured': {
        const list = publishedProducts.filter((p) => p.isFeatured);
        return list.length > 0 ? list : publishedProducts;
      }
      case 'bestSellers': {
        const list = publishedProducts.filter((p) => p.isBestSeller);
        return list.length > 0 ? list : publishedProducts;
      }
      case 'specialOffers': {
        const list = publishedProducts.filter(
          (p) => p.isSpecialOffer || (p.discountPrice !== undefined && p.discountPrice < p.price)
        );
        return list.length > 0 ? list : publishedProducts;
      }
      default:
        return publishedProducts;
    }
  }, [activeTab, publishedProducts]);

  const newArrivals = useMemo(() => {
    const tagged = publishedProducts.filter((p) => p.isNewArrival);
    return (tagged.length > 0 ? tagged : publishedProducts).slice(0, 4);
  }, [publishedProducts]);

  const avgRating = useMemo(() => {
    if (reviews.length > 0) {
      const sum = reviews.reduce((s, r) => s + (r.rating || 5), 0);
      return (sum / reviews.length).toFixed(1);
    }
    const rated = publishedProducts.filter((p) => p.rating > 0);
    if (rated.length === 0) return null;
    return (rated.reduce((s, p) => s + p.rating, 0) / rated.length).toFixed(1);
  }, [reviews, publishedProducts]);

  const heroTitle = heroBanner
    ? lang === 'bn'
      ? heroBanner.titleBn || settings.website.storeNameBn
      : heroBanner.titleEn || settings.website.storeNameEn
    : lang === 'bn'
    ? settings.website.storeNameBn
    : settings.website.storeNameEn;

  const heroSubtitle = heroBanner
    ? lang === 'bn'
      ? heroBanner.subtitleBn || settings.footer.bioBn
      : heroBanner.subtitleEn || settings.footer.bioEn
    : lang === 'bn'
    ? settings.footer.bioBn
    : settings.footer.bioEn;

  const heroCtaLabel = heroBanner
    ? lang === 'bn'
      ? heroBanner.ctaTextBn || 'কালেকশন দেখুন'
      : heroBanner.ctaTextEn || 'Explore Collection'
    : lang === 'bn'
    ? 'কালেকশন দেখুন'
    : 'Explore Collection';

  const heroCtaLink = heroBanner?.ctaLink || '/shop';
  const heroImage = heroBanner
    ? normalizeBannerImageUrl(heroBanner.image) || BANNER_FALLBACK_IMAGE
    : publishedProducts[0]?.images[0] || BANNER_FALLBACK_IMAGE;

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newsletterEmail.trim();
    if (!clean || !clean.includes('@')) {
      showToast(
        lang === 'bn' ? 'সঠিক ইমেইল ঠিকানা লিখুন' : 'Please enter a valid email address',
        'error'
      );
      return;
    }
    setNewsletterSubmitting(true);
    try {
      await subscribeNewsletter(clean, lang);
      setNewsletterDone(true);
      setNewsletterEmail('');
      showToast(
        lang === 'bn' ? 'সফলভাবে সাবস্ক্রাইব হয়েছে' : 'Subscribed successfully',
        'success'
      );
    } catch {
      showToast(
        lang === 'bn' ? 'সাবস্ক্রাইব করা যায়নি, আবার চেষ্টা করুন' : 'Could not subscribe right now',
        'error'
      );
    } finally {
      setNewsletterSubmitting(false);
    }
  };

  return (
    <main className="min-w-0 w-full bg-[var(--dhr-canvas)] text-[var(--dhr-ink)] overflow-x-clip">
      {/* 1. Asymmetric Full-Width Editorial Split Hero */}
      <section className="w-full border-b border-[var(--dhr-border)]">
        <div className="w-full max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[440px] lg:min-h-[560px]">
          <div className="lg:col-span-5 px-6 sm:px-10 lg:px-14 py-12 lg:py-16 flex flex-col justify-between bg-[var(--dhr-canvas)]">
            <div className="text-[11px] uppercase tracking-[0.2em] text-[var(--dhr-muted)]">
              {lang === 'bn' ? 'নির্বাচিত সংগ্রহ' : 'Curated Storefront'}
            </div>

            <div className="space-y-5 my-8 max-w-md">
              <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-semibold tracking-tight leading-[1.12] text-[var(--dhr-ink)]">
                {heroTitle}
              </h1>
              <p className="text-sm sm:text-[15px] text-[var(--dhr-muted)] leading-relaxed line-clamp-3">
                {heroSubtitle}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => navigate(heroCtaLink)}
                  className="inline-flex items-center gap-2.5 bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] px-7 py-3.5 text-xs uppercase tracking-[0.14em] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <span>{heroCtaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/categories')}
                  className="text-xs uppercase tracking-[0.14em] font-medium text-[var(--dhr-ink)] border-b border-[var(--dhr-ink)]/40 hover:border-[var(--dhr-ink)] pb-1 transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'সকল ক্যাটাগরি' : 'View Categories'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[var(--dhr-border)]/70">
              <span className="text-xs text-[var(--dhr-muted)] tabular-nums">
                {bannerCount > 0
                  ? `${String(safeIdx + 1).padStart(2, '0')} / ${String(bannerCount).padStart(2, '0')}`
                  : `${publishedProducts.length} ${lang === 'bn' ? 'টি পণ্য' : 'items'}`}
              </span>
              {bannerCount > 1 && (
                <div className="flex items-center gap-2">
                  {activeBanners.map((b, idx) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSlideIdx(idx)}
                      aria-label={`Slide ${idx + 1}`}
                      className={`h-1 transition-all cursor-pointer ${
                        idx === safeIdx ? 'w-7 bg-[var(--dhr-ink)]' : 'w-2.5 bg-[var(--dhr-border)] hover:bg-[var(--dhr-muted)]'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 relative min-h-[300px] sm:min-h-[380px] lg:min-h-full bg-[var(--dhr-surface)] overflow-hidden">
            <img
              src={heroImage}
              alt={heroTitle}
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.src = BANNER_FALLBACK_IMAGE;
              }}
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* 2. Curated Collections (3-Column Architectural Frames) */}
      {activeCategories.length > 0 && (
        <section className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-16 md:py-20">
          <div className="flex items-end justify-between gap-4 pb-8 border-b border-[var(--dhr-border)]">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--dhr-muted)]">
                {lang === 'bn' ? 'বিভাগসমূহ' : 'Departments'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight mt-1">
                {lang === 'bn' ? 'কিউরেটেড কালেকশন' : 'Curated Collections'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/categories')}
              className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-[var(--dhr-ink)] hover:opacity-70 transition-opacity cursor-pointer shrink-0"
            >
              <span>{lang === 'bn' ? 'সব দেখুন' : 'All'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {activeCategories.slice(0, 3).map((cat) => {
              const catName = lang === 'bn' ? cat.nameBn : cat.nameEn;
              const catSampleImg =
                cat.image ||
                publishedProducts.find(
                  (p) => p.categoryId === cat.id || p.categoryEn === cat.nameEn
                )?.images[0] ||
                BANNER_FALLBACK_IMAGE;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigate(`/category/${encodeURIComponent(cat.slug || cat.id)}`)}
                  className="group text-left cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[var(--dhr-surface)]">
                    <img
                      src={catSampleImg}
                      alt={catName}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="pt-4 pb-2 border-b border-[var(--dhr-border)] flex items-center justify-between gap-2">
                    <span className="text-base font-medium text-[var(--dhr-ink)] truncate">{catName}</span>
                    <ArrowRight className="w-4 h-4 text-[var(--dhr-muted)] transition-transform group-hover:translate-x-1 group-hover:text-[var(--dhr-ink)] shrink-0" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Signature Selection (Spacious 3-Column Boutique Gallery) */}
      <section className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 pb-16 md:pb-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-7 border-b border-[var(--dhr-border)]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--dhr-muted)]">
              {lang === 'bn' ? 'আমাদের সংগ্রহ' : 'The Collection'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight mt-1">
              {lang === 'bn' ? 'সিগনেচার সিলেকশন' : 'Signature Selection'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs uppercase tracking-[0.14em]">
            {(
              [
                { id: 'all', label: lang === 'bn' ? 'সব' : 'All' },
                { id: 'featured', label: lang === 'bn' ? 'ফিচারড' : 'Featured' },
                { id: 'bestSellers', label: lang === 'bn' ? 'জনপ্রিয়' : 'Best Sellers' },
                { id: 'specialOffers', label: lang === 'bn' ? 'অফার' : 'Offers' },
              ] as Array<{ id: EditorialTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`pb-1.5 border-b transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'border-[var(--dhr-ink)] text-[var(--dhr-ink)] font-semibold'
                    : 'border-transparent text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
          {curatedProducts.slice(0, 6).map((product) => (
            <ProductCard key={product.id} product={product} variant="premium" />
          ))}
        </div>

        <div className="mt-12 flex justify-center">
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="inline-flex items-center gap-2.5 border border-[var(--dhr-ink)] px-8 py-3.5 text-xs uppercase tracking-[0.16em] font-semibold text-[var(--dhr-ink)] hover:bg-[var(--dhr-ink)] hover:text-[var(--dhr-canvas)] transition-colors cursor-pointer"
          >
            <span>{lang === 'bn' ? 'সম্পূর্ণ সংগ্রহ দেখুন' : 'View Entire Collection'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* 4. Refined Trust & Craft Band */}
      <section className="w-full border-y border-[var(--dhr-border)] bg-[var(--dhr-surface)]/55">
        <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-2">
            <Truck className="w-5 h-5 text-[var(--dhr-ink)]" strokeWidth={1.5} />
            <h3 className="text-sm font-semibold">
              {lang === 'bn' ? 'সারা বাংলাদেশে ডেলিভারি' : 'Nationwide Delivery'}
            </h3>
            <p className="text-xs text-[var(--dhr-muted)] leading-relaxed">
              {lang === 'bn'
                ? 'লাইভ অর্ডার ট্র্যাকিংসহ দ্রুত ও নির্ভরযোগ্য ডেলিভারি।'
                : 'Reliable doorstep delivery with live order tracking links.'}
            </p>
          </div>
          <div className="space-y-2">
            <ShieldCheck className="w-5 h-5 text-[var(--dhr-ink)]" strokeWidth={1.5} />
            <h3 className="text-sm font-semibold">
              {lang === 'bn' ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery'}
            </h3>
            <p className="text-xs text-[var(--dhr-muted)] leading-relaxed">
              {lang === 'bn'
                ? 'পণ্য হাতে পেয়ে নিশ্চিন্তে মূল্য পরিশোধ করার সুবিধা।'
                : 'Inspect your order comfortably before paying on arrival.'}
            </p>
          </div>
          <div className="space-y-2">
            <Star className="w-5 h-5 text-[var(--dhr-ink)]" strokeWidth={1.5} />
            <h3 className="text-sm font-semibold tabular-nums">
              {avgRating
                ? lang === 'bn'
                  ? `গড় রেটিং ${avgRating} / ৫`
                  : `${avgRating} / 5 Store Rating`
                : lang === 'bn'
                ? 'মানসম্মত পণ্য'
                : 'Quality Assured'}
            </h3>
            <p className="text-xs text-[var(--dhr-muted)] leading-relaxed">
              {lang === 'bn'
                ? `${publishedProducts.length}টি বাছাইকৃত পণ্য স্টকে প্রস্তুত।`
                : `${publishedProducts.length} curated items ready to ship.`}
            </p>
          </div>
          <div className="space-y-2">
            <CheckCircle2 className="w-5 h-5 text-[var(--dhr-ink)]" strokeWidth={1.5} />
            <h3 className="text-sm font-semibold">
              {lang === 'bn' ? 'সহজ রিটার্ন ও সাপোর্ট' : 'Dedicated Support'}
            </h3>
            <p className="text-xs text-[var(--dhr-muted)] leading-relaxed">
              {lang === 'bn'
                ? 'যেকোনো প্রয়োজনে আমাদের টিম সরাসরি পাশে আছে।'
                : 'Direct customer care whenever you need sizing or order help.'}
            </p>
          </div>
        </div>
      </section>

      {/* 5. New Arrivals Editorial Row */}
      {newArrivals.length > 0 && (
        <section className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-16 md:py-20">
          <div className="flex items-end justify-between gap-4 pb-7 border-b border-[var(--dhr-border)]">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--dhr-muted)]">
                {lang === 'bn' ? 'সর্বশেষ সংযোজন' : 'Just Arrived'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight mt-1">
                {lang === 'bn' ? 'নতুন আগমন' : 'New Arrivals'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/shop?sort=newest')}
              className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] hover:opacity-70 transition-opacity cursor-pointer"
            >
              <span>{lang === 'bn' ? 'আরও দেখুন' : 'Shop New'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} variant="premium" />
            ))}
          </div>
        </section>
      )}

      {/* 6. Quiet Newsletter Strip */}
      <section className="w-full border-t border-[var(--dhr-border)]">
        <div className="w-full max-w-[760px] mx-auto px-5 sm:px-8 py-14 text-center space-y-5">
          <Mail className="w-5 h-5 mx-auto text-[var(--dhr-muted)]" strokeWidth={1.5} />
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
            {lang === 'bn' ? 'নতুন সংগ্রহ ও অফার পান সবার আগে' : 'Receive New Releases & Private Offers'}
          </h2>
          {newsletterDone ? (
            <p className="text-sm text-emerald-700 font-medium">
              {lang === 'bn'
                ? 'ধন্যবাদ! আপনি সফলভাবে যুক্ত হয়েছেন।'
                : 'Thank you for joining the DHR Bazar dispatch.'}
            </p>
          ) : (
            <form
              onSubmit={handleNewsletter}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 max-w-md mx-auto pt-1"
            >
              <input
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder={lang === 'bn' ? 'আপনার ইমেইল লিখুন' : 'Enter your email'}
                className="flex-1 bg-transparent border-b border-[var(--dhr-ink)]/40 focus:border-[var(--dhr-ink)] px-1 py-2.5 text-sm focus:outline-none text-center sm:text-left"
              />
              <button
                type="submit"
                disabled={newsletterSubmitting}
                className="bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] px-6 py-2.5 text-xs uppercase tracking-[0.14em] font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer shrink-0"
              >
                {newsletterSubmitting
                  ? lang === 'bn'
                    ? 'অপেক্ষা...'
                    : 'Joining...'
                  : lang === 'bn'
                  ? 'যুক্ত হোন'
                  : 'Subscribe'}
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
};
