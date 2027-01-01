import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Headset,
  LayoutGrid,
  Mail,
  Megaphone,
  MessageCircle,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Star,
  Truck,
  Wallet,
  Zap,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { ProductCard } from '../components/ProductCard';
import { FlashSaleSection } from '../components/FlashSaleSection';
import { BoxOpenAnim } from '../components/Animations';
import { FadeImage, HeroSkeleton, ProductGridSkeleton, RevealSection } from '../components/MotionPrimitives';
import { ActionButtonLoader, CategoryGridSkeleton } from '../components/BrandedLoader';
import { subscribeNewsletter } from '../services/firestoreService';
import { BuilderSectionBlock } from '../types';
import { isExternalHref, sanitizeHref } from '../utils/urlSafety';
import {
  aspectRatioToCss,
  BANNER_FALLBACK_IMAGE,
  buildBannerOverlayGradient,
  isLightColorHex,
  normalizeBannerImageUrl,
} from '../utils/heroBannerUtils';

import { MarketplaceHome } from '../components/themes/marketplace/MarketplaceHome';
import { PremiumHome } from '../components/themes/premium/PremiumHome';

type HomeTab = 'featured' | 'specialOffers' | 'newArrivals' | 'bestSellers' | 'recommended';

const ClassicHomePage: React.FC = () => {
  const {
    lang,
    navigate,
    banners,
    categories,
    products,
    reviews,
    settings,
    productsLoaded,
    categoriesLoaded,
    bannersLoaded,
    initialDataReady,
    loadingExperience,
    activeBuilderConfig,
    isCustomerPreview,
    highlightSectionId,
    setHighlightSectionId,
    selectedPreviewElement,
    selectPreviewTarget,
    showToast,
  } = useStore();
  const t = useT(lang);
  const showHomeSkeletons =
    Boolean(loadingExperience?.enabled) &&
    Boolean(loadingExperience?.skeletonEnabled) &&
    Boolean(loadingExperience?.pageToggles?.homepage);

  const activeBanners = useMemo(
    () => banners.filter((b) => b.isActive).sort((a, b) => a.order - b.order),
    [banners]
  );

  const [slideIdx, setSlideIdx] = useState(0);
  const [isBannerPaused, setIsBannerPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const bannerCount = activeBanners.length;
  const safeSlideIdx = bannerCount > 0 ? slideIdx % bannerCount : 0;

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
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [submittingNewsletter, setSubmittingNewsletter] = useState(false);
  const [newsletterDone, setNewsletterDone] = useState(false);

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
    () =>
      categories
        .filter((c) => c.isActive && !c.parentId)
        .sort((a, b) => a.order - b.order),
    [categories]
  );

  const categoryTiles = useMemo(() => {
    const fallbackImg =
      publishedProducts[0]?.images?.[0] || '/src/assets/images/product_parka_jacket_1795759784851.jpg';
    const baseTiles = activeCategories.map((cat) => ({
      id: cat.id,
      title: lang === 'bn' ? cat.nameBn : cat.nameEn,
      image: cat.image || fallbackImg,
      kind: 'image' as const,
      onClick: () => navigate(cat.slug ? `/category/${cat.slug}` : `/shop?category=${encodeURIComponent(cat.id)}`),
    }));

    const quickShortcuts = [
      {
        id: 'shortcut-offers',
        title: lang === 'bn' ? 'বিশেষ অফার' : 'Special Offers',
        image:
          publishedProducts.find((p) => p.isSpecialOffer)?.images?.[0] ||
          '/src/assets/images/product_cable_sweater_1795759785637.jpg',
        kind: 'image' as const,
        onClick: () => navigate('/shop?filter=offers'),
      },
      {
        id: 'shortcut-new',
        title: lang === 'bn' ? 'নতুন কালেকশন' : 'New Arrivals',
        image:
          publishedProducts.find((p) => p.isNewArrival)?.images?.[0] ||
          '/src/assets/images/hero_fleece_collection_1795759784506.jpg',
        kind: 'image' as const,
        onClick: () => navigate('/shop?filter=new'),
      },
      {
        id: 'shortcut-best',
        title: lang === 'bn' ? 'সেরা বিক্রিত' : 'Best Sellers',
        image:
          publishedProducts.find((p) => p.isBestSeller)?.images?.[0] ||
          '/src/assets/images/hero_winter_editorial_1795759784860.jpg',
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
  }, [activeCategories, lang, navigate, publishedProducts]);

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
            ? 'পণ্যের মান এবং প্যাকেজিং অসাধারণ। সাভার থেকে ১ দিনেই হাতে পেয়েছি।'
            : 'Outstanding product quality and careful packaging. Arrived in Dhaka within 24 hours.',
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
            ? 'ছবির সাথে হুবহু মিল আছে এবং ক্যাশ অন ডেলিভারি সুবিধা খুবই সহজ।'
            : 'Matches the studio photos accurately. Smooth Cash on Delivery to Chattogram.',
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
            ? 'সার্ভিস ও ডেলিভারি স্পিড চমৎকার। আবারও অর্ডার করবো।'
            : 'Fast nationwide dispatch and responsive WhatsApp support desk.',
        isApproved: true,
      },
    ];
  }, [reviews, lang]);

  const orderedBuilderSections = useMemo(
    () =>
      (activeBuilderConfig.sections || [])
        .filter((s) => s.enabled && s.type !== 'footer')
        .sort((a, b) => a.order - b.order),
    [activeBuilderConfig.sections]
  );

  const design = activeBuilderConfig.design;
  const spacingClass =
    design.sectionSpacing === 'compact'
      ? 'space-y-4 md:space-y-6'
      : design.sectionSpacing === 'airy'
      ? 'space-y-8 md:space-y-14'
      : 'space-y-6 md:space-y-10';

  const cardRadiusClass =
    design.borderRadius === 'sharp'
      ? 'rounded-lg'
      : design.borderRadius === 'pill'
      ? 'rounded-3xl'
      : 'rounded-2xl';

  const openHref = (rawLink?: string) => {
    const safe = sanitizeHref(rawLink, '/shop');
    if (isExternalHref(safe)) {
      window.open(safe, '_blank', 'noopener,noreferrer');
    } else {
      navigate(safe);
    }
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newsletterEmail.trim();
    if (!cleaned || !cleaned.includes('@') || submittingNewsletter) return;
    setSubmittingNewsletter(true);
    try {
      await subscribeNewsletter(cleaned, lang);
      setNewsletterEmail('');
      setNewsletterDone(true);
      showToast(t.newsletter.success, 'success');
    } catch {
      showToast(lang === 'bn' ? 'সাবস্ক্রাইব করা যায়নি, আবার চেষ্টা করুন' : 'Could not subscribe right now', 'error');
    } finally {
      setSubmittingNewsletter(false);
    }
  };

  const wrapPreviewSelectable = (sec: BuilderSectionBlock, content: React.ReactNode) => {
    if (!content) return null;
    const cfg = sec.settings || {};
    const outerStyle: React.CSSProperties = {
      marginTop: cfg.marginYpx !== undefined ? `${cfg.marginYpx}px` : undefined,
      marginBottom: cfg.marginYpx !== undefined ? `${cfg.marginYpx}px` : undefined,
      maxWidth: cfg.maxWidthPx ? `${cfg.maxWidthPx}px` : undefined,
      marginLeft: cfg.maxWidthPx ? 'auto' : undefined,
      marginRight: cfg.maxWidthPx ? 'auto' : undefined,
      fontFamily:
        cfg.fontFamilyOverride === 'editorial'
          ? 'var(--font-display)'
          : cfg.fontFamilyOverride === 'modern'
          ? 'var(--font-sans)'
          : cfg.fontFamilyOverride === 'classic'
          ? 'Georgia, serif'
          : undefined,
    };

    if (!isCustomerPreview) {
      return (
        <div
          key={sec.id}
          data-builder-section={sec.id}
          style={outerStyle}
          className="min-w-0 w-full"
        >
          {content}
        </div>
      );
    }
    const isHighlighted = highlightSectionId === sec.id;
    return (
      <div
        key={sec.id}
        data-builder-section={sec.id}
        style={outerStyle}
        onClick={() => selectPreviewTarget(sec.id, '')}
        className={`relative min-w-0 w-full group/builder transition-all rounded-2xl ${
          isHighlighted
            ? 'ring-2 ring-[var(--dhr-accent)] ring-offset-4 ring-offset-[var(--dhr-canvas)]'
            : 'hover:ring-1 hover:ring-[var(--dhr-accent)]/45 hover:ring-offset-2 hover:ring-offset-[var(--dhr-canvas)]'
        }`}
      >
        {content}
        {isHighlighted && (
          <div
            data-dhr-vis-overlay="true"
            className="absolute -top-3 left-3 z-20 px-2.5 py-0.5 rounded-md bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-[10px] font-bold shadow-sm pointer-events-none"
          >
            {lang === 'bn' ? sec.titleBn : sec.titleEn}
          </div>
        )}
      </div>
    );
  };

  const getElRing = (secId: string, elKey: string) => {
    if (!isCustomerPreview) return '';
    const active = selectedPreviewElement === `${secId}:${elKey}`;
    return active
      ? 'ring-2 ring-[#1677FF] ring-offset-2 rounded-lg'
      : 'hover:ring-1 hover:ring-[#1677FF]/60 rounded-lg cursor-pointer';
  };

  const renderBuilderSection = (sec: BuilderSectionBlock): React.ReactNode => {
    const promo = settings.promotions;
    const cfg = sec.settings || {};
    const hidden = new Set(cfg.hiddenElements || []);
    const boxStyle: React.CSSProperties = {
      backgroundColor: cfg.bgColor || undefined,
      color: cfg.textColor || undefined,
      borderColor: cfg.borderColor || undefined,
      borderWidth: cfg.borderWidthPx !== undefined ? `${cfg.borderWidthPx}px` : undefined,
      borderStyle: cfg.borderWidthPx ? 'solid' : undefined,
      borderRadius: cfg.borderRadiusPx !== undefined ? `${cfg.borderRadiusPx}px` : undefined,
      paddingLeft: cfg.paddingXpx !== undefined ? `${cfg.paddingXpx}px` : undefined,
      paddingRight: cfg.paddingXpx !== undefined ? `${cfg.paddingXpx}px` : undefined,
      paddingTop: cfg.paddingYpx !== undefined ? `${cfg.paddingYpx}px` : undefined,
      paddingBottom: cfg.paddingYpx !== undefined ? `${cfg.paddingYpx}px` : undefined,
      textAlign: cfg.textAlign || undefined,
    };
    const btnStyle: React.CSSProperties = {
      backgroundColor: cfg.buttonBgColor || undefined,
      color: cfg.buttonTextColor || undefined,
    };

    switch (sec.type) {
      case 'promoBanner': {
        if (!promo?.enabled || (!promo.titleEn && !promo.titleBn)) return null;
        return (
          <div
            data-dhr-size-target="promoBanner"
            onClick={() => openHref(promo.ctaLink || '/shop')}
            className={`${cardRadiusClass} bg-[var(--dhr-surface)] border border-[var(--dhr-accent)]/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3 cursor-pointer hover:border-[var(--dhr-accent)] transition-colors`}
          >
            <div className="flex flex-wrap items-center gap-2.5">
              {(promo.badgeEn || promo.badgeBn) && (
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-[11px] font-bold">
                  {lang === 'bn' ? promo.badgeBn : promo.badgeEn}
                </span>
              )}
              <span className="text-xs sm:text-sm font-bold text-[var(--dhr-ink)]">
                {lang === 'bn' ? promo.titleBn : promo.titleEn}
              </span>
              {(promo.subtitleEn || promo.subtitleBn) && (
                <span className="text-xs text-[var(--dhr-muted)] hidden sm:inline">
                  · {lang === 'bn' ? promo.subtitleBn : promo.subtitleEn}
                </span>
              )}
            </div>
            {(promo.ctaTextEn || promo.ctaTextBn) && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--dhr-accent)]">
                <span>{lang === 'bn' ? promo.ctaTextBn : promo.ctaTextEn}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            )}
          </div>
        );
      }

      case 'announcement': {
        const ann = settings.announcement;
        if (!ann || (!ann.textEn && !ann.textBn)) return null;
        return (
          <div
            style={{
              backgroundColor: cfg.bgColor || ann.bgColor || '#1F1A16',
              color: cfg.textColor || ann.textColor || '#FFFDF8',
            }}
            onClick={() => ann.link && openHref(ann.link)}
            className={`${cardRadiusClass} px-4 py-3 flex items-center justify-center gap-2.5 text-xs sm:text-sm font-semibold ${
              ann.link ? 'cursor-pointer hover:opacity-95' : ''
            }`}
          >
            <Megaphone className="w-4 h-4 shrink-0" />
            <span>{lang === 'bn' ? ann.textBn : ann.textEn}</span>
          </div>
        );
      }

      case 'hero': {
        const HERO_WINTER_IMG = '/src/assets/images/hero_winter_icy_hoodies_1795938218451.jpg';
        const trustStripItems = [
          {
            icon: ShieldCheck,
            title: '100% Trusted Store',
            subtitle: 'Shop with Confidence',
          },
          {
            icon: Truck,
            title: 'Fast Delivery',
            subtitle: 'Across Bangladesh',
          },
          {
            icon: Wallet,
            title: 'Cash on Delivery',
            subtitle: 'Pay at Your Doorstep',
          },
          {
            icon: Headset,
            title: '24/7 Support',
            subtitle: 'Always Here for You',
          },
        ];

        return (
          <section aria-label="DHR Bazar Hero Showcase" className="space-y-2.5">
            <div
              data-dhr-size-target="hero"
              onMouseEnter={() => setIsBannerPaused(true)}
              onMouseLeave={() => setIsBannerPaused(false)}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-br from-[#EEF5FC] via-[#DCEAF8] to-[#CBE0F5] border border-[#D4E5F7] shadow-[0_14px_38px_rgba(22,119,255,0.09)] group"
            >
              {(!bannersLoaded && !initialDataReady && showHomeSkeletons) ? (
                <HeroSkeleton />
              ) : bannerCount > 0 ? (
                <div
                  className="flex transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
                  style={{ transform: `translateX(-${safeSlideIdx * 100}%)` }}
                >
                  {activeBanners.map((banner, idx) => {
                    const isWinterPreset =
                      idx === 0 &&
                      !cfg.customImageUrl &&
                      (!banner.image ||
                        banner.image.includes('hero_winter_icy_hoodies') ||
                        banner.image.includes('hero_winter_editorial'));
                    const rawDesktopImg =
                      idx === 0 && cfg.customImageUrl
                        ? cfg.customImageUrl
                        : isWinterPreset
                        ? HERO_WINTER_IMG
                        : banner.image || HERO_WINTER_IMG;
                    const slideDesktopImg = normalizeBannerImageUrl(rawDesktopImg, BANNER_FALLBACK_IMAGE);
                    const slideMobileImg = banner.mobileImage
                      ? normalizeBannerImageUrl(banner.mobileImage, slideDesktopImg)
                      : slideDesktopImg;
                    const hasSeparateMobileImg = Boolean(
                      banner.mobileImage && slideMobileImg !== slideDesktopImg
                    );

                    const desktopPos = banner.imagePosition || (isWinterPreset ? '76% 18%' : 'center');
                    const mobilePos = banner.mobileImagePosition || desktopPos;
                    const imgFitClass =
                      banner.imageFit === 'contain' ? 'object-contain' : 'object-cover';
                    const aspectCss = aspectRatioToCss(banner.aspectRatio);

                    const effectiveOverlayColor =
                      banner.overlayColor || (isWinterPreset ? '#EEF5FC' : '#0F1E33');
                    const cfgOpacityPct =
                      cfg.heroOverlayOpacity !== undefined
                        ? cfg.heroOverlayOpacity <= 1
                          ? Math.round(cfg.heroOverlayOpacity * 100)
                          : Math.round(cfg.heroOverlayOpacity)
                        : undefined;
                    const effectiveOverlayOpacity =
                      typeof banner.overlayOpacity === 'number'
                        ? banner.overlayOpacity
                        : cfgOpacityPct !== undefined
                        ? cfgOpacityPct
                        : isWinterPreset
                        ? 85
                        : 82;
                    const isLightSurface =
                      effectiveOverlayOpacity >= 15
                        ? isLightColorHex(effectiveOverlayColor)
                        : isWinterPreset;

                    const overrideTitle =
                      idx === 0
                        ? lang === 'bn'
                          ? cfg.customHeadingBn || cfg.customHeadingEn
                          : cfg.customHeadingEn || cfg.customHeadingBn
                        : undefined;
                    const rawTitle =
                      overrideTitle ||
                      (lang === 'bn'
                        ? banner.titleBn || 'শীতের প্রস্তুতি\nশুরু হোক স্টাইলে'
                        : banner.titleEn || 'Winter Prep\nStarts With Style');
                    const titleParts = rawTitle.includes('\n')
                      ? rawTitle.split('\n')
                      : isWinterPreset
                      ? lang === 'bn'
                        ? ['শীতের প্রস্তুতি', 'শুরু হোক স্টাইলে']
                        : ['Winter Prep', 'Starts With Style']
                      : [rawTitle, ''];

                    const overrideSubtitle =
                      idx === 0
                        ? lang === 'bn'
                          ? cfg.customBodyBn || cfg.customBodyEn
                          : cfg.customBodyEn || cfg.customBodyBn
                        : undefined;
                    const subtitleText =
                      overrideSubtitle ||
                      (lang === 'bn'
                        ? banner.subtitleBn ||
                          (isWinterPreset ? 'প্রিমিয়াম কোয়ালিটির শীতের পোশাক এখন আপনার হাতের নাগালে!' : '')
                        : banner.subtitleEn ||
                          (isWinterPreset ? 'Premium quality winter apparel now within your reach!' : ''));

                    const overrideCta =
                      idx === 0
                        ? lang === 'bn'
                          ? cfg.customCtaTextBn || cfg.customCtaTextEn
                          : cfg.customCtaTextEn || cfg.customCtaTextBn
                        : undefined;
                    const ctaLabel =
                      overrideCta ||
                      (lang === 'bn'
                        ? banner.ctaTextBn || (isWinterPreset ? 'এখনই কিনুন' : '')
                        : banner.ctaTextEn || (isWinterPreset ? 'Shop Now' : ''));

                    const eyebrowLabel =
                      (lang === 'bn' ? cfg.customEyebrowBn : cfg.customEyebrowEn) ||
                      'D H R   B A Z A R';
                    const heroAlignCenter = cfg.heroAlignment === 'center' || cfg.textAlign === 'center';

                    return (
                      <div
                        key={banner.id}
                        data-dhr-size-target="hero-slide"
                        style={{
                          minHeight: cfg.heroDesktopHeightPx ? `${cfg.heroDesktopHeightPx}px` : undefined,
                          aspectRatio: aspectCss,
                          backgroundColor: cfg.bgColor || effectiveOverlayColor || undefined,
                          borderRadius: cfg.borderRadiusPx !== undefined ? `${cfg.borderRadiusPx}px` : undefined,
                        }}
                        onClick={() => {
                          if (isCustomerPreview) {
                            selectPreviewTarget(sec.id, 'image');
                            return;
                          }
                          openHref((idx === 0 && cfg.customCtaLink) || banner.ctaLink || '/shop');
                        }}
                        className="w-full shrink-0 relative min-h-[300px] sm:min-h-[420px] lg:min-h-[470px] flex flex-col justify-between cursor-pointer overflow-hidden"
                      >
                        {/* Background Artwork (Responsive Desktop & Mobile Crops) */}
                        {!hidden.has('image') && (
                          <>
                            {hasSeparateMobileImg ? (
                              <>
                                <FadeImage
                                  data-dhr-size-img="hero"
                                  src={slideDesktopImg}
                                  alt={titleParts.join(' ')}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    if (!e.currentTarget.src.endsWith(BANNER_FALLBACK_IMAGE)) {
                                      e.currentTarget.src = BANNER_FALLBACK_IMAGE;
                                    }
                                  }}
                                  style={{ objectPosition: desktopPos }}
                                  className={`hidden sm:block absolute inset-0 w-full h-full ${imgFitClass}`}
                                />
                                <FadeImage
                                  data-dhr-size-img="hero"
                                  src={slideMobileImg}
                                  alt={titleParts.join(' ')}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    if (!e.currentTarget.src.endsWith(BANNER_FALLBACK_IMAGE)) {
                                      e.currentTarget.src = BANNER_FALLBACK_IMAGE;
                                    }
                                  }}
                                  style={{ objectPosition: mobilePos }}
                                  className={`block sm:hidden absolute inset-0 w-full h-full ${imgFitClass}`}
                                />
                              </>
                            ) : (
                              <>
                                <FadeImage
                                  data-dhr-size-img="hero"
                                  src={slideDesktopImg}
                                  alt={titleParts.join(' ')}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    if (!e.currentTarget.src.endsWith(BANNER_FALLBACK_IMAGE)) {
                                      e.currentTarget.src = BANNER_FALLBACK_IMAGE;
                                    }
                                  }}
                                  style={{ objectPosition: desktopPos }}
                                  className={`hidden sm:block absolute inset-0 w-full h-full ${imgFitClass}`}
                                />
                                <FadeImage
                                  data-dhr-size-img="hero"
                                  src={slideDesktopImg}
                                  alt={titleParts.join(' ')}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    if (!e.currentTarget.src.endsWith(BANNER_FALLBACK_IMAGE)) {
                                      e.currentTarget.src = BANNER_FALLBACK_IMAGE;
                                    }
                                  }}
                                  style={{ objectPosition: mobilePos }}
                                  className={`block sm:hidden absolute inset-0 w-full h-full ${imgFitClass}`}
                                />
                              </>
                            )}
                            {isWinterPreset && (
                              <div
                                aria-hidden="true"
                                className="hidden md:block absolute right-[12%] top-1/2 -translate-y-1/2 w-[340px] h-[340px] rounded-full bg-white/35 blur-2xl pointer-events-none"
                              />
                            )}
                            <div
                              aria-hidden="true"
                              style={{
                                background: buildBannerOverlayGradient(
                                  effectiveOverlayColor,
                                  effectiveOverlayOpacity
                                ),
                              }}
                              className="absolute inset-0 pointer-events-none"
                            />
                          </>
                        )}

                        {/* Hero Main Content Row */}
                        <div
                          className={`relative z-10 px-4 sm:px-9 lg:px-12 pt-6 sm:pt-11 pb-4 flex items-end justify-between gap-4 my-auto min-w-0 ${
                            heroAlignCenter ? 'justify-center text-center' : ''
                          }`}
                        >
                          <div className={`max-w-xl min-w-0 space-y-2.5 sm:space-y-3.5 ${heroAlignCenter ? 'mx-auto' : ''}`}>
                            {!hidden.has('eyebrow') && (
                              <div
                                onClick={(e) => {
                                  if (isCustomerPreview) {
                                    e.stopPropagation();
                                    selectPreviewTarget(sec.id, `${sec.id}:eyebrow`);
                                  }
                                }}
                                style={{ color: cfg.textColor || undefined }}
                                className={`text-[10px] sm:text-xs font-bold uppercase tracking-[0.28em] sm:tracking-[0.38em] ${
                                  isLightSurface ? 'text-[#1E3A5F]' : 'text-white/85'
                                } ${getElRing(sec.id, 'eyebrow')}`}
                              >
                                {eyebrowLabel}
                              </div>
                            )}

                            {!hidden.has('heading') && (titleParts[1] ? (
                              <h1
                                onClick={(e) => {
                                  if (isCustomerPreview) {
                                    e.stopPropagation();
                                    selectPreviewTarget(sec.id, `${sec.id}:heading`);
                                  }
                                }}
                                style={{
                                  fontSize: cfg.headingSizePx ? `${cfg.headingSizePx}px` : undefined,
                                  color: cfg.textColor || undefined,
                                }}
                                className={`font-display text-[26px] sm:text-4xl lg:text-[46px] font-extrabold leading-[1.14] tracking-tight text-balance ${getElRing(sec.id, 'heading')}`}
                              >
                                <span
                                  className={`block ${isLightSurface ? 'text-[#0F1E33]' : 'text-white drop-shadow-xs'}`}
                                  style={cfg.textColor ? { color: cfg.textColor } : undefined}
                                >
                                  {titleParts[0]}
                                </span>
                                <span
                                  className={`relative inline-block mt-0.5 pb-2 ${
                                    isLightSurface ? 'text-[#1677FF]' : 'text-[#7DD3FC]'
                                  }`}
                                >
                                  <span>{titleParts[1]}</span>
                                  <svg
                                    viewBox="0 0 280 16"
                                    fill="none"
                                    aria-hidden="true"
                                    className="absolute left-0 -bottom-0.5 w-full h-3 sm:h-3.5"
                                    preserveAspectRatio="none"
                                  >
                                    <path
                                      d="M3 12C68 3 196 2 277 10"
                                      stroke="currentColor"
                                      strokeWidth="3.5"
                                      strokeLinecap="round"
                                    />
                                  </svg>
                                </span>
                              </h1>
                            ) : (
                              <h1
                                onClick={(e) => {
                                  if (isCustomerPreview) {
                                    e.stopPropagation();
                                    selectPreviewTarget(sec.id, `${sec.id}:heading`);
                                  }
                                }}
                                style={{
                                  fontSize: cfg.headingSizePx ? `${cfg.headingSizePx}px` : undefined,
                                  color: cfg.textColor || undefined,
                                }}
                                className={`font-display text-2xl sm:text-4xl font-bold leading-snug text-balance ${
                                  isLightSurface ? 'text-[#0F1E33]' : 'text-white drop-shadow-xs'
                                } ${getElRing(sec.id, 'heading')}`}
                              >
                                {rawTitle}
                              </h1>
                            ))}

                            {!hidden.has('body') && subtitleText && (
                              <p
                                onClick={(e) => {
                                  if (isCustomerPreview) {
                                    e.stopPropagation();
                                    selectPreviewTarget(sec.id, `${sec.id}:body`);
                                  }
                                }}
                                style={{
                                  fontSize: cfg.fontSizePx ? `${cfg.fontSizePx}px` : undefined,
                                  color: cfg.textColor || undefined,
                                }}
                                className={`text-xs sm:text-sm lg:text-[15px] leading-relaxed max-w-md ${
                                  heroAlignCenter ? 'mx-auto' : ''
                                } ${isLightSurface ? 'text-[#334155]' : 'text-white/90'} ${getElRing(sec.id, 'body')}`}
                              >
                                {subtitleText}
                              </p>
                            )}

                            {!hidden.has('cta') && ctaLabel && (
                              <div className="pt-1 sm:pt-2">
                                <button
                                  type="button"
                                  style={btnStyle}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (isCustomerPreview) {
                                      selectPreviewTarget(sec.id, `${sec.id}:cta`);
                                      return;
                                    }
                                    openHref((idx === 0 && cfg.customCtaLink) || banner.ctaLink || '/shop');
                                  }}
                                  className={`h-10 sm:h-11 px-5 sm:px-6 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2 active:scale-95 transition-all cursor-pointer ${
                                    isLightSurface
                                      ? 'bg-[#0E223D] hover:bg-[#16345C] text-white shadow-[0_8px_20px_rgba(14,34,61,0.22)]'
                                      : 'bg-white hover:bg-slate-50 text-[#0E223D] shadow-md'
                                  } ${getElRing(sec.id, 'cta')}`}
                                >
                                  <ShoppingCart className="w-4 h-4" />
                                  <span>{ctaLabel}</span>
                                  <ArrowRight className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Subtle Editorial Cursive Accent on Right */}
                          {isWinterPreset && !heroAlignCenter && (
                            <div className="hidden md:flex flex-col items-end text-right pr-2 pb-2 select-none pointer-events-none">
                              <span
                                style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                                className={`italic font-semibold text-lg lg:text-xl leading-tight ${
                                  isLightSurface ? 'text-[#0F1E33]/90' : 'text-white/90'
                                }`}
                              >
                                Stay Warm
                                <br />
                                Stay Stylish
                              </span>
                              <svg
                                viewBox="0 0 120 12"
                                fill="none"
                                aria-hidden="true"
                                className={`w-24 h-2.5 mt-1 ${
                                  isLightSurface ? 'text-[#1677FF]' : 'text-[#7DD3FC]'
                                }`}
                              >
                                <path
                                  d="M3 9C36 3 84 2 117 6"
                                  stroke="currentColor"
                                  strokeWidth="2.8"
                                  strokeLinecap="round"
                                />
                              </svg>
                            </div>
                          )}
                        </div>

                        {/* Integrated Frosted Glass 4-Column Trust & Service Information Strip */}
                        {!hidden.has('trustStrip') && (
                          <div
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isCustomerPreview) {
                                selectPreviewTarget(sec.id, `${sec.id}:trustStrip`);
                              }
                            }}
                            className={`relative z-10 mx-2.5 sm:mx-6 lg:mx-9 mb-2.5 sm:mb-5 rounded-2xl bg-white/85 backdrop-blur-md border border-white/95 shadow-[0_8px_26px_rgba(14,34,61,0.08)] px-2.5 sm:px-5 py-2.5 sm:py-3.5 ${getElRing(sec.id, 'trustStrip')}`}
                          >
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 lg:gap-0 lg:divide-x lg:divide-slate-200/90">
                              {trustStripItems.map((item, tIdx) => {
                                const Icon = item.icon;
                                return (
                                  <div
                                    key={tIdx}
                                    className="flex items-center gap-2 sm:gap-3 lg:px-4 first:lg:pl-1 last:lg:pr-1 min-w-0"
                                  >
                                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#EEF5FC] text-[#0E223D] flex items-center justify-center shrink-0">
                                      <Icon className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="text-[11px] sm:text-xs font-bold text-[#0F1E33] leading-tight truncate">
                                        {item.title}
                                      </div>
                                      <div className="text-[10px] sm:text-[11px] text-[#5A6B82] leading-tight truncate mt-0.5">
                                        {item.subtitle}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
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
                    className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/85 text-[#0F1E33] shadow-md items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-white transition-opacity cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next banner"
                    onClick={() => setSlideIdx((i) => (i + 1) % bannerCount)}
                    className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/85 text-[#0F1E33] shadow-md items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-white transition-opacity cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>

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
                          ? 'w-6 bg-[#1677FF]'
                          : 'w-1.5 bg-[#0F1E33]/20 hover:bg-[#0F1E33]/40'
                      }`}
                    />
                  );
                })}
              </div>
            )}
          </section>
        );
      }

      case 'categories':
        return (
          <RevealSection
            enabled={cfg.animationEnabled}
            styleVariant={cfg.animationStyle}
            delayMs={cfg.animationDelayMs}
          >
            <section
              data-dhr-size-target="categories"
              style={boxStyle}
              aria-label={lang === 'bn' ? sec.titleBn : sec.titleEn}
              className={`min-w-0 w-full overflow-hidden ${cfg.bgColor || cfg.borderWidthPx ? cardRadiusClass : ''}`}
            >
              {!categoriesLoaded && !initialDataReady && showHomeSkeletons ? (
                <CategoryGridSkeleton />
              ) : (
                <div
                  data-dhr-size-grid="categories"
                  className="grid grid-rows-2 grid-flow-col auto-cols-[80px] sm:auto-cols-[98px] gap-x-3 gap-y-3.5 overflow-x-auto no-scrollbar pb-1 md:grid-rows-1 md:grid-flow-row md:grid-cols-5 lg:grid-cols-10 md:gap-3.5 md:overflow-visible md:pb-0"
                >
                  {categoryTiles.map((tile) => (
                    <button
                      key={tile.id}
                      type="button"
                      onClick={tile.onClick}
                      className="group flex flex-col items-center gap-1.5 text-center active:scale-95 transition-transform cursor-pointer"
                    >
                      <div
                        className={`w-full aspect-square ${cardRadiusClass} bg-[var(--dhr-card)] border border-[var(--dhr-border)] shadow-xs p-1.5 overflow-hidden flex items-center justify-center group-hover:border-[var(--dhr-accent)] group-hover:-translate-y-0.5 transition-all`}
                      >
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
              )}
            </section>
          </RevealSection>
        );

      case 'flashSale':
        return (
          <RevealSection
            enabled={cfg.animationEnabled}
            styleVariant={cfg.animationStyle}
            delayMs={cfg.animationDelayMs}
          >
            <FlashSaleSection />
          </RevealSection>
        );

      case 'quickDeal': {
        const limit = Math.max(2, Math.min(20, Number(cfg.itemLimit) || 8));
        const items = (tabProducts.length > 0 ? tabProducts : publishedProducts).slice(0, limit);
        const qdHeading =
          lang === 'bn'
            ? cfg.customHeadingBn || sec.titleBn || 'কুইক ডিল'
            : cfg.customHeadingEn || sec.titleEn || 'Quick Deal';
        return (
          <RevealSection
            enabled={cfg.animationEnabled}
            styleVariant={cfg.animationStyle}
            delayMs={cfg.animationDelayMs ?? 40}
          >
            <section
              data-dhr-size-target="quickDeal"
              style={boxStyle}
              className={`min-w-0 w-full ${cardRadiusClass} overflow-hidden bg-gradient-to-br from-[#231710] via-[#3A2519] to-[#6B4226] shadow-sm`}
            >
              <div className="px-4 sm:px-6 pt-4 sm:pt-5">
                <div className="flex items-center justify-between gap-3">
                  {!hidden.has('heading') && (
                    <div
                      onClick={(e) => {
                        if (isCustomerPreview) {
                          e.stopPropagation();
                          selectPreviewTarget(sec.id, `${sec.id}:heading`);
                        }
                      }}
                      className={`flex items-center gap-2 text-white ${getElRing(sec.id, 'heading')}`}
                    >
                      <h2
                        style={{
                          fontSize: cfg.headingSizePx ? `${cfg.headingSizePx}px` : undefined,
                          color: cfg.textColor || undefined,
                        }}
                        className="font-display text-lg sm:text-2xl font-bold tracking-tight"
                      >
                        {qdHeading}
                      </h2>
                      <Zap className="w-5 h-5 text-amber-400 fill-amber-400 shrink-0" />
                    </div>
                  )}

                  {!hidden.has('cta') && (
                    <button
                      type="button"
                      style={btnStyle}
                      onClick={(e) => {
                        if (isCustomerPreview) {
                          e.stopPropagation();
                          selectPreviewTarget(sec.id, `${sec.id}:cta`);
                          return;
                        }
                        openHref(cfg.customCtaLink || '/shop');
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-white/90 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{(lang === 'bn' ? cfg.customCtaTextBn : cfg.customCtaTextEn) || t.home.viewAllProducts}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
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
                        label: lang === 'bn' ? 'বিশেষ অফার' : 'Special Offers',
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

              <div className="bg-[var(--dhr-canvas)] p-3 sm:p-5 border-t border-black/5">
                <div
                  data-dhr-size-grid="quickDeal"
                  className="flex md:grid md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 md:gap-4 overflow-x-auto md:overflow-visible no-scrollbar pb-1 md:pb-0 snap-x snap-mandatory"
                >
                  {items.map((product) => (
                    <div
                      key={product.id}
                      className="w-[66vw] sm:w-[42vw] md:w-auto shrink-0 snap-start"
                    >
                      <ProductCard product={product} />
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </RevealSection>
        );
      }

      case 'productCollection': {
        const limit = Math.max(2, Math.min(24, Number(cfg.itemLimit) || 8));
        const src = cfg.collectionSource || 'featured';
        let list = publishedProducts;
        if (src === 'featured') list = publishedProducts.filter((p) => p.isFeatured);
        else if (src === 'newArrivals') list = publishedProducts.filter((p) => p.isNewArrival);
        else if (src === 'bestSellers') list = publishedProducts.filter((p) => p.isBestSeller);
        else if (src === 'specialOffers')
          list = publishedProducts.filter(
            (p) => p.isSpecialOffer || (p.discountPrice !== undefined && p.discountPrice < p.price)
          );
        else if (src === 'category' && cfg.categoryId)
          list = publishedProducts.filter((p) => p.categoryId === cfg.categoryId);

        const displayItems = (list.length > 0 ? list : publishedProducts).slice(0, limit);
        const isCarousel = cfg.cardLayout === 'carousel';
        const colHeading =
          lang === 'bn' ? cfg.customHeadingBn || sec.titleBn : cfg.customHeadingEn || sec.titleEn;

        return (
          <RevealSection
            enabled={cfg.animationEnabled}
            styleVariant={cfg.animationStyle}
            delayMs={cfg.animationDelayMs ?? 40}
          >
            <section
              data-dhr-size-target="productCollections"
              style={boxStyle}
              className={`min-w-0 w-full overflow-hidden space-y-4 ${cfg.bgColor || cfg.borderWidthPx ? `${cardRadiusClass} p-4` : ''}`}
            >
              <div className="flex items-center justify-between gap-3">
                {!hidden.has('heading') && (
                  <h2
                    onClick={(e) => {
                      if (isCustomerPreview) {
                        e.stopPropagation();
                        selectPreviewTarget(sec.id, `${sec.id}:heading`);
                      }
                    }}
                    style={{
                      fontSize: cfg.headingSizePx ? `${cfg.headingSizePx}px` : undefined,
                      color: cfg.textColor || undefined,
                    }}
                    className={`font-display text-lg sm:text-2xl font-bold text-[var(--dhr-ink)] min-w-0 ${getElRing(sec.id, 'heading')}`}
                  >
                    {colHeading}
                  </h2>
                )}
                {!hidden.has('cta') && (
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        cfg.customCtaLink ||
                          (src === 'category' && cfg.categoryId
                            ? `/shop?category=${encodeURIComponent(cfg.categoryId)}`
                            : '/shop')
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--dhr-accent)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{(lang === 'bn' ? cfg.customCtaTextBn : cfg.customCtaTextEn) || t.home.viewAllProducts}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {!productsLoaded && !initialDataReady && showHomeSkeletons ? (
                <ProductGridSkeleton count={Math.min(4, limit)} />
              ) : (
                <div
                  data-dhr-size-grid="productCollections"
                  className={
                    isCarousel
                      ? 'flex gap-3 sm:gap-3.5 overflow-x-auto no-scrollbar pb-1 snap-x snap-mandatory'
                      : 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3.5 md:gap-4'
                  }
                >
                  {displayItems.map((product) => (
                    <div
                      key={product.id}
                      className={
                        isCarousel ? 'w-[66vw] sm:w-[42vw] md:w-[240px] shrink-0 snap-start' : ''
                      }
                    >
                      <ProductCard product={product} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </RevealSection>
        );
      }

      case 'reviews':
        return (
          <RevealSection
            enabled={cfg.animationEnabled}
            styleVariant={cfg.animationStyle}
            delayMs={cfg.animationDelayMs ?? 70}
          >
            <section
              id="reviews"
              data-dhr-size-target="reviews"
              style={boxStyle}
              className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
            >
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
                      className={`p-4 ${cardRadiusClass} bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex flex-col justify-between gap-2`}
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

              <div
                className={`lg:col-span-7 bg-[var(--dhr-card)] border border-[var(--dhr-border)] ${cardRadiusClass} p-5 flex flex-col justify-between gap-4`}
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold">
                    {lang === 'bn' ? sec.titleBn || t.home.reviewsTitle : sec.titleEn || t.home.reviewsTitle}
                  </h2>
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
                        &ldquo;{rev.comment}&rdquo;
                      </p>
                      <p className="text-[11px] font-semibold text-[var(--dhr-muted)]">
                        {rev.authorName}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </RevealSection>
        );

      case 'newsletter': {
        const nlEyebrow = (lang === 'bn' ? cfg.customEyebrowBn : cfg.customEyebrowEn) || t.newsletter.eyebrow;
        const nlHeading =
          lang === 'bn'
            ? cfg.customHeadingBn || sec.titleBn || t.newsletter.title
            : cfg.customHeadingEn || sec.titleEn || t.newsletter.title;
        const nlBody = (lang === 'bn' ? cfg.customBodyBn : cfg.customBodyEn) || t.newsletter.subtitle;
        const nlCta = (lang === 'bn' ? cfg.customCtaTextBn : cfg.customCtaTextEn) || t.newsletter.subscribe;
        return (
          <RevealSection
            enabled={cfg.animationEnabled}
            styleVariant={cfg.animationStyle}
            delayMs={cfg.animationDelayMs ?? 80}
          >
            <section
              data-dhr-size-target="newsletter"
              style={boxStyle}
              className={`${cardRadiusClass} bg-[var(--dhr-surface)]/80 border border-[var(--dhr-border)] p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5`}
            >
              <div className="space-y-1.5 max-w-xl">
                {!hidden.has('eyebrow') && (
                  <div
                    onClick={(e) => {
                      if (isCustomerPreview) {
                        e.stopPropagation();
                        selectPreviewTarget(sec.id, `${sec.id}:eyebrow`);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 text-xs font-bold text-[var(--dhr-accent)] ${getElRing(sec.id, 'eyebrow')}`}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>{nlEyebrow}</span>
                  </div>
                )}
                {!hidden.has('heading') && (
                  <h2
                    onClick={(e) => {
                      if (isCustomerPreview) {
                        e.stopPropagation();
                        selectPreviewTarget(sec.id, `${sec.id}:heading`);
                      }
                    }}
                    style={{
                      fontSize: cfg.headingSizePx ? `${cfg.headingSizePx}px` : undefined,
                      color: cfg.textColor || undefined,
                    }}
                    className={`font-display text-xl sm:text-2xl font-bold text-[var(--dhr-ink)] ${getElRing(sec.id, 'heading')}`}
                  >
                    {nlHeading}
                  </h2>
                )}
                {!hidden.has('body') && (
                  <p
                    onClick={(e) => {
                      if (isCustomerPreview) {
                        e.stopPropagation();
                        selectPreviewTarget(sec.id, `${sec.id}:body`);
                      }
                    }}
                    style={{
                      fontSize: cfg.fontSizePx ? `${cfg.fontSizePx}px` : undefined,
                      color: cfg.textColor || undefined,
                    }}
                    className={`text-xs sm:text-sm text-[var(--dhr-muted)] leading-relaxed ${getElRing(sec.id, 'body')}`}
                  >
                    {nlBody}
                  </p>
                )}
              </div>

              {newsletterDone ? (
                <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                  {t.newsletter.success}
                </div>
              ) : (
                <form
                  onSubmit={handleNewsletterSubmit}
                  className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto lg:min-w-[380px]"
                >
                  <input
                    type="email"
                    required
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder={t.newsletter.placeholder}
                    className="flex-1 min-w-0 h-11 px-4 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-sm focus:outline-none focus:border-[var(--dhr-accent)]"
                  />
                  {!hidden.has('cta') && (
                    <button
                      type="submit"
                      style={btnStyle}
                      disabled={submittingNewsletter}
                      className="h-11 px-5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs sm:text-sm font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      {submittingNewsletter ? (
                        <ActionButtonLoader inverted label={t.common.loading} />
                      ) : (
                        nlCta
                      )}
                    </button>
                  )}
                </form>
              )}
            </section>
          </RevealSection>
        );
      }

      case 'customBlock': {
        const eyebrow = lang === 'bn' ? cfg.customEyebrowBn || cfg.customEyebrowEn : cfg.customEyebrowEn || cfg.customEyebrowBn;
        const heading = lang === 'bn' ? cfg.customHeadingBn || sec.titleBn : cfg.customHeadingEn || sec.titleEn;
        const body = lang === 'bn' ? cfg.customBodyBn || cfg.customBodyEn : cfg.customBodyEn || cfg.customBodyBn;
        const ctaText = lang === 'bn' ? cfg.customCtaTextBn || cfg.customCtaTextEn : cfg.customCtaTextEn || cfg.customCtaTextBn;
        const padClass = cfg.paddingY === 'sm' ? 'p-4 sm:p-5' : cfg.paddingY === 'lg' ? 'p-7 sm:p-10' : 'p-5 sm:p-7';

        return (
          <RevealSection
            enabled={cfg.animationEnabled}
            styleVariant={cfg.animationStyle}
            delayMs={cfg.animationDelayMs ?? 50}
          >
            <section
              style={boxStyle}
              className={`${cardRadiusClass} border border-[var(--dhr-border)] ${padClass} ${
                !cfg.bgColor ? 'bg-[var(--dhr-card)]' : ''
              }`}
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className={cfg.customImageUrl && !hidden.has('image') ? 'md:col-span-7 space-y-3' : 'md:col-span-12 space-y-3'}>
                  {!hidden.has('eyebrow') && eyebrow && (
                    <div
                      onClick={(e) => {
                        if (isCustomerPreview) {
                          e.stopPropagation();
                          selectPreviewTarget(sec.id, `${sec.id}:eyebrow`);
                        }
                      }}
                      className={`text-xs font-bold uppercase tracking-wider text-[var(--dhr-accent)] ${getElRing(sec.id, 'eyebrow')}`}
                    >
                      {eyebrow}
                    </div>
                  )}
                  {!hidden.has('heading') && heading && (
                    <h2
                      onClick={(e) => {
                        if (isCustomerPreview) {
                          e.stopPropagation();
                          selectPreviewTarget(sec.id, `${sec.id}:heading`);
                        }
                      }}
                      style={{
                        fontSize: cfg.headingSizePx ? `${cfg.headingSizePx}px` : undefined,
                        color: cfg.textColor || undefined,
                      }}
                      className={`font-display text-xl sm:text-2xl font-bold leading-snug ${getElRing(sec.id, 'heading')}`}
                    >
                      {heading}
                    </h2>
                  )}
                  {!hidden.has('body') && body && (
                    <p
                      onClick={(e) => {
                        if (isCustomerPreview) {
                          e.stopPropagation();
                          selectPreviewTarget(sec.id, `${sec.id}:body`);
                        }
                      }}
                      style={{
                        fontSize: cfg.fontSizePx ? `${cfg.fontSizePx}px` : undefined,
                        color: cfg.textColor || undefined,
                      }}
                      className={`text-sm opacity-85 leading-relaxed whitespace-pre-line ${getElRing(sec.id, 'body')}`}
                    >
                      {body}
                    </p>
                  )}
                  {!hidden.has('cta') && ctaText && (
                    <div className="pt-1">
                      <button
                        type="button"
                        style={btnStyle}
                        onClick={(e) => {
                          if (isCustomerPreview) {
                            e.stopPropagation();
                            selectPreviewTarget(sec.id, `${sec.id}:cta`);
                            return;
                          }
                          openHref(cfg.customCtaLink || '/shop');
                        }}
                        className={`min-h-[40px] px-5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer ${getElRing(sec.id, 'cta')}`}
                      >
                        <span>{ctaText}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
                {!hidden.has('image') && cfg.customImageUrl && (
                  <div
                    onClick={(e) => {
                      if (isCustomerPreview) {
                        e.stopPropagation();
                        selectPreviewTarget(sec.id, `${sec.id}:image`);
                      }
                    }}
                    className={`md:col-span-5 ${getElRing(sec.id, 'image')}`}
                  >
                    <FadeImage
                      src={cfg.customImageUrl}
                      alt={heading || 'Promotional showcase'}
                      referrerPolicy="no-referrer"
                      className="w-full h-52 sm:h-64 object-cover rounded-xl border border-black/10"
                    />
                  </div>
                )}
              </div>
            </section>
          </RevealSection>
        );
      }

      default:
        return null;
    }
  };

  return (
    <main className={`min-w-0 dhr-container px-3 sm:px-4 md:px-6 pt-3 sm:pt-4 md:pt-6 pb-8 overflow-x-clip ${spacingClass}`}>
      {orderedBuilderSections.map((sec) => wrapPreviewSelectable(sec, renderBuilderSection(sec)))}
    </main>
  );
};

export const HomePage: React.FC = () => {
  const { effectiveStorefrontTheme } = useStore();
  if (effectiveStorefrontTheme === 'marketplace') return <MarketplaceHome />;
  if (effectiveStorefrontTheme === 'premium') return <PremiumHome />;
  return <ClassicHomePage />;
};
