import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Globe,
  Heart,
  Home,
  Info,
  Mail,
  Menu,
  Package,
  Search as SearchIcon,
  ShoppingCart,
  Star,
  Tag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { BrandLogo } from './BrandLogo';
import { AnnouncementBar } from './AnnouncementBar';
import { CartLottieAnim, SearchLottieAnim, ShoppingBagAnim } from './Animations';
import { isExternalHref, sanitizeHref } from '../utils/urlSafety';

function getNavIcon(path: string, label: string) {
  const p = path.toLowerCase();
  const l = label.toLowerCase();
  if (p === '/') return <Home className="w-3.5 h-3.5 shrink-0" />;
  if (p.includes('offers') || l.includes('offer') || l.includes('অফার')) {
    return <Tag className="w-3.5 h-3.5 shrink-0" />;
  }
  if (p.includes('review') || l.includes('review') || l.includes('রিভিউ')) {
    return <Star className="w-3.5 h-3.5 shrink-0" />;
  }
  if (p.includes('about') || l.includes('about') || l.includes('সম্পর্কে')) {
    return <Info className="w-3.5 h-3.5 shrink-0" />;
  }
  if (p.includes('contact') || l.includes('contact') || l.includes('যোগাযোগ')) {
    return <Mail className="w-3.5 h-3.5 shrink-0" />;
  }
  return <Package className="w-3.5 h-3.5 shrink-0" />;
}

export interface GlassPillMenuProps {
  variant?: 'glass_pill' | 'future_dock';
  /** Optional preview-only override when displayed inside Admin preview cards */
  previewOnly?: boolean;
  onPreviewNavigate?: (path: string) => void;
}

export const GlassPillMenu: React.FC<GlassPillMenuProps> = ({
  variant = 'glass_pill',
  previewOnly = false,
  onPreviewNavigate,
}) => {
  const {
    lang,
    toggleLang,
    navigate,
    currentPath,
    products,
    categories,
    cart,
    setIsCartOpen,
    isSearchOpen,
    setIsSearchOpen,
    wishlistIds,
    user,
    customerProfile,
    isCustomerPreview,
    selectPreviewTarget,
    selectedPreviewElement,
    settings,
  } = useStore();
  const t = useT(lang);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bagBounceKey, setBagBounceKey] = useState(0);
  const [cartTapKey, setCartTapKey] = useState(0);
  const [previewActivePath, setPreviewActivePath] = useState('/');
  const [hoveredNavId, setHoveredNavId] = useState<string | null>(null);
  const [spotlightRect, setSpotlightRect] = useState<{ left: number; width: number; opacity: number }>({
    left: 0,
    width: 0,
    opacity: 0,
  });

  const navCapsuleRef = useRef<HTMLElement>(null);
  const navBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const catMenuRef = useRef<HTMLDivElement>(null);

  const cartCount = useMemo(() => cart.reduce((sum, i) => sum + i.quantity, 0), [cart]);
  const prevCartCount = useRef(cartCount);
  const isDarkDock = variant === 'future_dock';

  useEffect(() => {
    if (cartCount > prevCartCount.current) {
      setBagBounceKey((k) => k + 1);
    }
    prevCartCount.current = cartCount;
  }, [cartCount]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (catMenuRef.current && !catMenuRef.current.contains(e.target as Node)) {
        setCategoriesOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const activeCategories = useMemo(
    () =>
      categories
        .filter((c) => c.isActive && !c.parentId)
        .sort((a, b) => a.order - b.order),
    [categories]
  );

  const matchedProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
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
          (p.subcategoryEn || '').toLowerCase().includes(q) ||
          (p.brand || '').toLowerCase().includes(q) ||
          (p.tags || []).some((tg) => tg.toLowerCase().includes(q))
      );
  }, [products, searchQuery]);

  const headerNavLinks = useMemo(() => {
    if (settings.navigation?.headerLinks?.length) {
      return settings.navigation.headerLinks
        .filter((l) => l.enabled)
        .sort((a, b) => a.order - b.order)
        .map((l) => ({
          id: l.id,
          path: l.path,
          label: lang === 'bn' ? l.labelBn : l.labelEn,
        }));
    }
    return [
      { id: 'nav-home', path: '/', label: t.nav.home },
      { id: 'nav-shop', path: '/shop', label: lang === 'bn' ? 'পণ্যসমূহ' : 'Products' },
      { id: 'nav-offers', path: '/shop?filter=offers', label: lang === 'bn' ? 'অফার' : 'Offers' },
      { id: 'nav-reviews', path: '/#reviews', label: lang === 'bn' ? 'রিভিউ' : 'Reviews' },
      { id: 'nav-about', path: '/about', label: t.nav.about },
      { id: 'nav-contact', path: '/contact', label: t.nav.contact },
    ];
  }, [settings.navigation, lang, t.nav.home, t.nav.about, t.nav.contact]);

  const effectivePath = previewOnly ? previewActivePath : currentPath;

  const isNavItemActive = (path: string) => {
    if (path === '/') return effectivePath === '/';
    if (path.startsWith('/#')) return effectivePath === '/#reviews';
    const base = path.split('?')[0];
    return previewOnly
      ? effectivePath === path
      : effectivePath === base && !path.includes('?');
  };

  const activeNavId = useMemo(() => {
    const found = headerNavLinks.find((item) => isNavItemActive(sanitizeHref(item.path, '/')));
    return found?.id || headerNavLinks[0]?.id || null;
  }, [headerNavLinks, effectivePath]);

  const targetSpotlightId = hoveredNavId || activeNavId;

  const updateSpotlightPosition = () => {
    if (!navCapsuleRef.current || !targetSpotlightId) {
      setSpotlightRect((r) => (r.opacity === 0 ? r : { ...r, opacity: 0 }));
      return;
    }
    const btn = navBtnRefs.current[targetSpotlightId];
    if (!btn) {
      setSpotlightRect((r) => (r.opacity === 0 ? r : { ...r, opacity: 0 }));
      return;
    }
    const navRect = navCapsuleRef.current.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    setSpotlightRect({
      left: btnRect.left - navRect.left,
      width: btnRect.width,
      opacity: 1,
    });
  };

  useLayoutEffect(() => {
    updateSpotlightPosition();
  }, [targetSpotlightId, headerNavLinks, lang]);

  useEffect(() => {
    const onResize = () => updateSpotlightPosition();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [targetSpotlightId]);

  const handleNavClick = (rawPath: string) => {
    const safePath = sanitizeHref(rawPath, '/');
    if (previewOnly) {
      setPreviewActivePath(safePath);
      onPreviewNavigate?.(safePath);
      return;
    }
    if (isExternalHref(safePath)) {
      window.open(safePath, '_blank', 'noopener,noreferrer');
      return;
    }
    if (safePath === '/#reviews') {
      if (currentPath !== '/') {
        navigate('/');
        setTimeout(() => {
          document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 160);
      } else {
        document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }
    navigate(safePath);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (previewOnly) return;
    const q = searchQuery.trim();
    if (!q) {
      searchInputRef.current?.focus();
      return;
    }
    setSearchFocused(false);
    navigate(`/shop?q=${encodeURIComponent(q)}`);
  };

  const storeName = lang === 'bn' ? settings.website.storeNameBn : settings.website.storeNameEn;
  const showSearchBar =
    !previewOnly &&
    !currentPath.startsWith('/admin') &&
    currentPath !== '/checkout' &&
    currentPath !== '/cart';
  const isCenteredLogo = settings.logo?.alignment === 'center';

  return (
    <>
      {!previewOnly && <AnnouncementBar />}

      {/* Glass Pill Header Wrapper */}
      <header
        data-dhr-size-target="header"
        className={`${
          previewOnly ? 'relative' : 'sticky top-0 z-40'
        } transition-all duration-300 ${
          isDarkDock
            ? 'bg-[#091220]/90 backdrop-blur-2xl border-b border-white/10 shadow-[0_10px_32px_rgba(2,8,20,0.35)] text-white'
            : 'bg-white/75 backdrop-blur-2xl border-b border-white/70 shadow-[0_6px_28px_rgba(15,30,51,0.06)] text-[#0F1E33]'
        }`}
      >
        <div
          data-dhr-size-target="header-inner"
          className="dhr-container px-2.5 sm:px-4 md:px-6 h-14 md:h-[70px] flex items-center justify-between gap-1 sm:gap-2 md:gap-3 relative"
        >
          {/* Zone 1: Mobile Hamburger + DHR Bazar BrandLogo */}
          <div className="flex items-center gap-1 sm:gap-2 min-w-0 flex-1 lg:flex-initial">
            {!previewOnly && (
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label={t.nav.menu}
                className={`lg:hidden min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-full border active:scale-95 transition-all shrink-0 cursor-pointer ${
                  isDarkDock
                    ? 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                    : 'border-slate-200/80 bg-white/80 text-[#0F1E33] hover:bg-[#EFF6FF]'
                }`}
              >
                <Menu className="w-5 h-5 dhr-icon dhr-icon-menu" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (previewOnly) {
                  setPreviewActivePath('/');
                  return;
                }
                if (isCustomerPreview) {
                  selectPreviewTarget('header-brand', 'brandLogo');
                  return;
                }
                navigate('/');
              }}
              aria-label={storeName}
              className={`flex items-center min-w-0 max-w-full cursor-pointer active:scale-[0.98] transition-transform rounded-xl ${
                isCenteredLogo ? 'lg:hidden' : ''
              } ${
                isCustomerPreview && selectedPreviewElement === 'brandLogo'
                  ? 'ring-2 ring-[#1677FF] ring-offset-2 px-1'
                  : isCustomerPreview
                  ? 'hover:ring-1 hover:ring-[#1677FF]/50 px-1'
                  : ''
              }`}
            >
              <div className={isDarkDock ? 'px-2 py-0.5 rounded-xl bg-white/95' : ''}>
                <BrandLogo
                  lang={lang}
                  storeNameEn={settings.website.storeNameEn}
                  storeNameBn={settings.website.storeNameBn}
                  logoSettings={settings.logo}
                  size="md"
                />
              </div>
            </button>
          </div>

          {isCenteredLogo && (
            <button
              type="button"
              onClick={() => {
                if (previewOnly) {
                  setPreviewActivePath('/');
                  return;
                }
                if (isCustomerPreview) {
                  selectPreviewTarget('header-brand', 'brandLogo');
                  return;
                }
                navigate('/');
              }}
              aria-label={storeName}
              className={`hidden lg:flex items-center whitespace-nowrap shrink-0 cursor-pointer rounded-xl ${
                isDarkDock ? 'px-2 py-0.5 bg-white/95' : ''
              }`}
            >
              <BrandLogo
                lang={lang}
                storeNameEn={settings.website.storeNameEn}
                storeNameBn={settings.website.storeNameBn}
                logoSettings={settings.logo}
                size="md"
              />
            </button>
          )}

          {/* Zone 2: Glassmorphism Capsule Navigation with Dot-Matrix Spotlight */}
          <nav
            ref={navCapsuleRef}
            data-dhr-size-target="navigation"
            aria-label="Primary Glass Pill Navigation"
            onMouseLeave={() => setHoveredNavId(null)}
            className={`hidden lg:flex items-center relative p-1 rounded-full border backdrop-blur-xl transition-all ${
              isDarkDock
                ? 'bg-white/8 border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.18),0_8px_24px_rgba(0,0,0,0.3)]'
                : 'bg-white/75 border-slate-200/80 ring-1 ring-white/80 shadow-[0_6px_22px_rgba(15,30,51,0.07),inset_0_1px_1px_rgba(255,255,255,0.9)]'
            }`}
          >
            {/* Animated Dot-Matrix Spotlight Pill */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute top-1 bottom-1 rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] overflow-hidden ${
                isDarkDock
                  ? 'bg-gradient-to-r from-sky-500/35 via-blue-500/40 to-cyan-400/35 border border-sky-300/35 shadow-[0_0_18px_rgba(56,189,248,0.35)]'
                  : 'bg-gradient-to-r from-[#1677FF] via-[#2563EB] to-[#0EA5E9] shadow-[0_4px_14px_rgba(22,119,255,0.32)]'
              }`}
              style={{
                left: spotlightRect.left,
                width: spotlightRect.width,
                opacity: spotlightRect.opacity,
              }}
            >
              <div
                className={`w-full h-full opacity-55 ${
                  isDarkDock ? 'glass-pill-dot-matrix-dark' : 'glass-pill-dot-matrix'
                }`}
              />
            </div>

            {headerNavLinks.map((item) => {
              const safePath = sanitizeHref(item.path, '/');
              const active = isNavItemActive(safePath);
              const isSpotlightTarget = targetSpotlightId === item.id;
              const isProductsDropdown =
                !previewOnly && safePath === '/shop' && activeCategories.length > 0;

              if (isProductsDropdown) {
                return (
                  <div
                    key={item.id}
                    ref={catMenuRef}
                    className="relative"
                    onMouseEnter={() => {
                      setHoveredNavId(item.id);
                      setCategoriesOpen(true);
                    }}
                    onMouseLeave={() => setCategoriesOpen(false)}
                  >
                    <button
                      ref={(el) => {
                        navBtnRefs.current[item.id] = el;
                      }}
                      type="button"
                      onClick={() => handleNavClick(safePath)}
                      className={`relative z-10 px-3 xl:px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer ${
                        isSpotlightTarget
                          ? 'text-white'
                          : isDarkDock
                          ? 'text-slate-200 hover:text-white'
                          : 'text-[#334155] hover:text-[#0F1E33]'
                      }`}
                    >
                      {getNavIcon(safePath, item.label)}
                      <span>{item.label}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 opacity-80 transition-transform duration-200 ${
                          categoriesOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {/* Expanding Glass Categories Popover */}
                    {categoriesOpen && (
                      <div className="absolute left-0 top-full pt-2 z-50">
                        <div className="w-60 rounded-2xl bg-white/92 backdrop-blur-2xl border border-slate-200/80 ring-1 ring-white/70 shadow-[0_18px_42px_rgba(15,30,51,0.14)] py-2 overflow-hidden animate-page-enter text-[#0F1E33]">
                          <button
                            type="button"
                            onClick={() => {
                              setCategoriesOpen(false);
                              navigate('/shop');
                            }}
                            className="w-full px-4 py-2 text-left text-xs font-bold text-[#0F1E33] hover:bg-[#EFF6FF] hover:text-[#1677FF] transition-colors cursor-pointer"
                          >
                            {lang === 'bn' ? 'সকল পণ্য দেখুন' : 'View All Products'}
                          </button>
                          <div className="my-1 border-t border-slate-100" />
                          {activeCategories.slice(0, 8).map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => {
                                setCategoriesOpen(false);
                                navigate(
                                  cat.slug
                                    ? `/category/${cat.slug}`
                                    : `/shop?category=${encodeURIComponent(cat.id)}`
                                );
                              }}
                              className="w-full px-4 py-2 text-left text-xs font-medium text-[#334155] hover:bg-[#EFF6FF] hover:text-[#1677FF] flex items-center justify-between transition-colors cursor-pointer"
                            >
                              <span className="truncate">
                                {lang === 'bn' ? cat.nameBn : cat.nameEn}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    navBtnRefs.current[item.id] = el;
                  }}
                  type="button"
                  onMouseEnter={() => setHoveredNavId(item.id)}
                  onFocus={() => setHoveredNavId(item.id)}
                  onBlur={() => setHoveredNavId(null)}
                  onClick={() => handleNavClick(safePath)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative z-10 px-3 xl:px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer ${
                    isSpotlightTarget
                      ? 'text-white'
                      : isDarkDock
                      ? 'text-slate-200 hover:text-white'
                      : 'text-[#334155] hover:text-[#0F1E33]'
                  }`}
                >
                  {getNavIcon(safePath, item.label)}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Inline Glass Search + Compact Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {showSearchBar && (
              <div ref={searchBoxRef} className="hidden md:block relative w-40 lg:w-44 xl:w-52">
                <form
                  onSubmit={handleSearchSubmit}
                  className={`h-9 flex items-center gap-1.5 rounded-full border px-3 backdrop-blur-md transition-all ${
                    isDarkDock
                      ? 'border-white/15 bg-white/10 text-white focus-within:bg-white/15 focus-within:border-sky-400'
                      : 'border-slate-200/90 bg-white/75 text-[#0F1E33] focus-within:bg-white focus-within:border-[#1677FF] focus-within:ring-2 focus-within:ring-[#1677FF]/15'
                  }`}
                >
                  <SearchIcon className={`w-3.5 h-3.5 shrink-0 ${isDarkDock ? 'text-slate-300' : 'text-[#64748B]'}`} />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onFocus={() => setSearchFocused(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchFocused(true);
                    }}
                    placeholder={lang === 'bn' ? 'পণ্য খুঁজুন...' : 'Search products...'}
                    className={`w-full min-w-0 bg-transparent text-xs focus:outline-none ${
                      isDarkDock
                        ? 'text-white placeholder:text-slate-300'
                        : 'text-[#0F1E33] placeholder:text-[#64748B]'
                    }`}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        searchInputRef.current?.focus();
                      }}
                      className="p-0.5 text-[#64748B] hover:text-[#0F1E33] shrink-0 cursor-pointer"
                      aria-label="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </form>

                {searchFocused && searchQuery.trim().length > 0 && (
                  <div className="absolute right-0 top-full mt-2 w-80 z-50 bg-white/95 backdrop-blur-xl border border-slate-200 rounded-2xl shadow-xl overflow-hidden max-h-80 overflow-y-auto animate-page-enter text-[#0F1E33]">
                    {matchedProducts.length > 0 ? (
                      <div className="divide-y divide-slate-100">
                        {matchedProducts.slice(0, 6).map((p) => {
                          const effectivePrice = p.discountPrice ?? p.price;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                setSearchFocused(false);
                                navigate(`/product/${p.slug || p.id}`);
                              }}
                              className="w-full flex items-center gap-3 p-3 text-left hover:bg-[#F4F8FC] transition-colors cursor-pointer"
                            >
                              <img
                                src={p.images[0]}
                                alt={lang === 'bn' ? p.nameBn : p.nameEn}
                                referrerPolicy="no-referrer"
                                className="w-11 h-11 rounded-lg object-cover bg-slate-100 shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-[#0F1E33] truncate">
                                  {lang === 'bn' ? p.nameBn : p.nameEn}
                                </p>
                                <p className="text-[11px] text-[#64748B] truncate">
                                  {lang === 'bn' ? p.categoryBn : p.categoryEn} · {p.sku}
                                </p>
                              </div>
                              <div className="text-xs font-bold text-[#0F1E33] tabular-nums shrink-0">
                                ৳{effectivePrice.toLocaleString()}
                              </div>
                            </button>
                          );
                        })}
                        {matchedProducts.length > 6 && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchFocused(false);
                              navigate(`/shop?q=${encodeURIComponent(searchQuery.trim())}`);
                            }}
                            className="w-full py-2.5 text-center text-xs font-semibold text-[#1677FF] hover:bg-[#F4F8FC] cursor-pointer"
                          >
                            {t.search.viewAll} ({matchedProducts.length})
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="p-5 text-center space-y-1.5">
                        <SearchLottieAnim
                          className="w-9 h-9 mx-auto"
                          triggerKey={1}
                          label={t.search.noResults}
                        />
                        <p className="text-xs font-semibold text-[#0F1E33]">
                          {t.search.noResults}
                        </p>
                        <p className="text-[11px] text-[#64748B]">{t.search.noResultsHint}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {showSearchBar && (
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                aria-label={t.searchModal.title}
                className={`md:hidden h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center rounded-full border active:scale-95 transition-all shrink-0 cursor-pointer ${
                  isDarkDock
                    ? 'border-white/15 bg-white/10 text-white'
                    : 'border-slate-200/80 bg-white/80 text-[#0F1E33] hover:bg-[#EFF6FF]'
                }`}
              >
                <SearchIcon className="w-4 h-4" />
              </button>
            )}

            {settings.language.showSwitcher && !previewOnly && (
              <button
                type="button"
                onClick={toggleLang}
                aria-label="Switch language"
                className={`h-8 sm:h-9 px-2 sm:px-2.5 flex items-center gap-1 rounded-full border text-[10px] sm:text-[11px] font-semibold active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  isDarkDock
                    ? 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                    : 'border-slate-200/85 bg-white/85 text-[#0F1E33] hover:bg-[#F4F8FC]'
                }`}
              >
                <Globe className={`w-3.5 h-3.5 shrink-0 dhr-icon dhr-icon-globe ${isDarkDock ? 'text-sky-300' : 'text-[#1677FF]'}`} />
                <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => !previewOnly && navigate('/account')}
              aria-label={t.nav.account}
              title={
                !isCustomerPreview && user
                  ? customerProfile?.name || user.displayName || t.nav.account
                  : t.nav.account
              }
              className={`relative h-8 w-8 sm:h-9 sm:w-auto sm:px-2.5 flex items-center justify-center gap-1.5 rounded-full border active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                isDarkDock
                  ? 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                  : 'border-slate-200/85 bg-white/85 text-[#0F1E33] hover:border-[#1677FF] hover:bg-[#F4F8FC]'
              }`}
            >
              <UserIcon className="w-4 h-4 dhr-icon dhr-icon-user" />
              {!previewOnly && !isCustomerPreview && user ? (
                <span className="hidden xl:inline text-xs font-semibold max-w-[76px] truncate">
                  {(customerProfile?.name || user.displayName || t.nav.account).split(' ')[0]}
                </span>
              ) : null}
              {!previewOnly && !isCustomerPreview && user && (
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (previewOnly) return;
                setBagBounceKey((k) => k + 1);
                setIsCartOpen(true);
              }}
              aria-label={t.nav.cart}
              className={`relative h-8 w-8 sm:h-9 sm:w-10 flex items-center justify-center rounded-full border active:scale-95 transition-all shrink-0 cursor-pointer ${
                isDarkDock
                  ? 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                  : 'border-slate-200/85 bg-white/85 text-[#0F1E33] hover:border-[#1677FF] hover:bg-[#F4F8FC]'
              }`}
            >
              <span className="sr-only">
                <ShoppingBagAnim bounceKey={bagBounceKey} count={cartCount} />
              </span>
              <span
                key={`glass-cart-bump-${bagBounceKey}`}
                className={`inline-flex items-center justify-center ${
                  bagBounceKey > 0 ? 'dhr-anim-cart-bump' : ''
                }`}
              >
                <ShoppingCart className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px] dhr-icon dhr-icon-cart" />
              </span>
              <span className="absolute -top-1 -right-1 min-w-[16px] sm:min-w-[17px] h-[16px] sm:h-[17px] px-1 rounded-full bg-[#EF4444] text-white text-[9px] sm:text-[10px] font-bold flex items-center justify-center tabular-nums shadow-xs">
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Glass Drawer */}
      {!previewOnly && mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] h-full bg-white/92 backdrop-blur-2xl border-r border-white/60 p-5 flex flex-col justify-between z-10 overflow-y-auto shadow-2xl">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <BrandLogo
                  lang={lang}
                  storeNameEn={settings.website.storeNameEn}
                  storeNameBn={settings.website.storeNameBn}
                  logoSettings={settings.logo}
                  size="sm"
                />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex flex-col gap-1 text-sm font-medium">
                {[
                  { path: '/', label: t.nav.home },
                  { path: '/shop', label: lang === 'bn' ? 'পণ্যসমূহ' : t.nav.shop },
                  { path: '/categories', label: t.nav.categories },
                  { path: '/shop?filter=offers', label: lang === 'bn' ? 'অফার' : 'Offers' },
                  { path: '/#reviews', label: lang === 'bn' ? 'রিভিউ' : 'Reviews' },
                  { path: '/wishlist', label: `${t.nav.wishlist}${wishlistIds.length > 0 ? ` (${wishlistIds.length})` : ''}` },
                  { path: '/track', label: t.nav.track },
                  { path: '/about', label: t.nav.about },
                  { path: '/contact', label: t.nav.contact },
                  { path: '/privacy', label: t.pages.privacyTitle },
                  { path: '/refund', label: t.pages.refundTitle },
                  { path: '/terms', label: t.pages.termsTitle },
                ].map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleNavClick(item.path);
                    }}
                    className={`min-h-[42px] px-3.5 rounded-full text-left transition-all ${
                      currentPath === item.path
                        ? 'bg-gradient-to-r from-[#1677FF] to-[#0EA5E9] font-semibold text-white shadow-sm'
                        : 'text-[#334155] hover:bg-[#EFF6FF]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>

            <div className="pt-4 border-t border-slate-200 text-xs text-[#64748B]">
              <p className="font-semibold text-[#0F1E33]">{storeName}</p>
              <p className="mt-0.5">{lang === 'bn' ? settings.contact.addressBn : settings.contact.addressEn}</p>
            </div>
          </aside>
        </div>
      )}

      {/* Floating Glass Pill Mobile Bottom Bar (strictly 5 compact items) */}
      {!previewOnly && (
        <nav
          aria-label="Mobile Glass Pill Navigation"
          className={`md:hidden fixed bottom-[calc(0.625rem+env(safe-area-inset-bottom))] left-3 right-3 z-40 h-[58px] rounded-full backdrop-blur-2xl border grid grid-cols-5 items-center px-1.5 ${
            isDarkDock
              ? 'bg-[#091220]/90 border-white/15 shadow-[0_12px_32px_rgba(0,0,0,0.45)]'
              : 'bg-white/82 border-white/75 ring-1 ring-black/8 shadow-[0_12px_32px_rgba(15,30,51,0.14)]'
          }`}
        >
          {[
            { path: '/', label: t.nav.home, icon: Home },
            { path: '__search__', label: lang === 'bn' ? 'খুঁজুন' : 'Search', icon: SearchIcon },
            { path: '/wishlist', label: t.nav.wishlist, icon: Heart, badge: wishlistIds.length },
            { path: '__cart__', label: t.nav.cart, icon: Home, badge: cartCount },
            { path: '/account', label: t.nav.account, icon: UserIcon },
          ].map((tab) => {
            const Icon = tab.icon;
            const active =
              (tab.path === '__search__' && isSearchOpen) ||
              (tab.path !== '__cart__' && tab.path !== '__search__' && currentPath === tab.path);
            return (
              <button
                key={tab.path}
                type="button"
                onClick={() => {
                  if (tab.path === '__cart__') {
                    setCartTapKey((k) => k + 1);
                    setIsCartOpen(true);
                  } else if (tab.path === '__search__') {
                    setIsSearchOpen(true);
                  } else {
                    navigate(tab.path);
                  }
                }}
                className={`group h-[44px] mx-0.5 rounded-full flex flex-col items-center justify-center gap-0.5 relative transition-all duration-200 active:scale-92 cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#1677FF] to-[#0EA5E9] text-white shadow-[0_4px_12px_rgba(22,119,255,0.28)]'
                    : isDarkDock
                    ? 'text-slate-300 hover:text-white'
                    : 'text-[#64748B] hover:text-[#0F1E33]'
                }`}
              >
                <span className="relative flex items-center justify-center">
                  {tab.path === '__cart__' ? (
                    <CartLottieAnim
                      className="w-5 h-5"
                      inverted={active}
                      triggerKey={cartTapKey + bagBounceKey}
                      playOnClick={false}
                      label={t.nav.cart}
                    />
                  ) : (
                    <Icon
                      className={`w-[18px] h-[18px] dhr-icon ${
                        tab.path === '/'
                          ? 'dhr-icon-home'
                          : tab.path === '__search__'
                          ? 'dhr-icon-search'
                          : tab.path === '/wishlist'
                          ? 'dhr-icon-heart'
                          : tab.path === '/account'
                          ? 'dhr-icon-user'
                          : ''
                      }`}
                      strokeWidth={active ? 2.3 : 1.8}
                    />
                  )}
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums shadow-xs">
                      {tab.badge}
                    </span>
                  )}
                </span>
                <span className="text-[10px] tracking-tight truncate max-w-[56px] font-semibold">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </nav>
      )}
    </>
  );
};
