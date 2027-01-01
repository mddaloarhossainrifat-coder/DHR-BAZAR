import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { GlassPillMenu } from './GlassPillMenu';
import { isExternalHref, sanitizeHref } from '../utils/urlSafety';
import { MarketplaceHeader } from './themes/marketplace/MarketplaceHeader';
import { PremiumHeader } from './themes/premium/PremiumHeader';

function getNavIcon(path: string, label: string) {
  const p = path.toLowerCase();
  const l = label.toLowerCase();
  if (p === '/') return <Home className="w-3.5 h-3.5 shrink-0 dhr-icon dhr-icon-home" />;
  if (p.includes('offers') || l.includes('offer') || l.includes('অফার')) {
    return <Tag className="w-3.5 h-3.5 shrink-0 dhr-icon" />;
  }
  if (p.includes('review') || l.includes('review') || l.includes('রিভিউ')) {
    return <Star className="w-3.5 h-3.5 shrink-0 dhr-icon" />;
  }
  if (p.includes('about') || l.includes('about') || l.includes('সম্পর্কে')) {
    return <Info className="w-3.5 h-3.5 shrink-0 dhr-icon" />;
  }
  if (p.includes('contact') || l.includes('contact') || l.includes('যোগাযোগ')) {
    return <Mail className="w-3.5 h-3.5 shrink-0 dhr-icon dhr-icon-chat" />;
  }
  return <Package className="w-3.5 h-3.5 shrink-0 dhr-icon dhr-icon-bag" />;
}

const ClassicHeader: React.FC = () => {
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
    activeMenuDesign,
  } = useStore();
  const t = useT(lang);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bagBounceKey, setBagBounceKey] = useState(0);
  const [cartTapKey, setCartTapKey] = useState(0);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const catMenuRef = useRef<HTMLDivElement>(null);

  const cartCount = useMemo(() => cart.reduce((sum, i) => sum + i.quantity, 0), [cart]);
  const prevCartCount = useRef(cartCount);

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

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      searchInputRef.current?.focus();
      return;
    }
    setSearchFocused(false);
    navigate(`/shop?q=${encodeURIComponent(q)}`);
  };

  const handleNavClick = (rawPath: string) => {
    const safePath = sanitizeHref(rawPath, '/');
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

  const storeName = lang === 'bn' ? settings.website.storeNameBn : settings.website.storeNameEn;
  const showSearchBar =
    !currentPath.startsWith('/admin') &&
    currentPath !== '/checkout' &&
    currentPath !== '/cart';
  const isCenteredLogo = settings.logo?.alignment === 'center';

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

  const isNavItemActive = (path: string) => {
    if (path === '/') return currentPath === '/';
    if (path.startsWith('/#')) return false;
    const base = path.split('?')[0];
    return currentPath === base && !path.includes('?');
  };

  if (activeMenuDesign === 'glass_pill' || activeMenuDesign === 'future_dock') {
    return <GlassPillMenu variant={activeMenuDesign} />;
  }

  return (
    <>
      <AnnouncementBar />

      {/* Main Sticky Header Bar — Single Clean White Row */}
      <header
        data-dhr-size-target="header"
        className="sticky top-0 z-40 w-full bg-white/96 backdrop-blur-md border-b border-slate-200/80 shadow-[0_2px_14px_rgba(15,30,51,0.04)]"
      >
        <div
          data-dhr-size-target="header-inner"
          className="dhr-container px-2.5 sm:px-4 md:px-6 h-14 md:h-[68px] flex items-center justify-between gap-1 sm:gap-2 md:gap-4 relative"
        >
          {/* Zone 1: Mobile Hamburger + Preserved DHR Bazar BrandLogo */}
          <div className="flex items-center gap-1 sm:gap-2 min-w-0 flex-1 lg:flex-initial">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t.nav.menu}
              className="lg:hidden min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-xl hover:bg-slate-100 active:scale-95 transition-all shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5 text-[#0F1E33] dhr-icon dhr-icon-menu" />
            </button>

            <button
              type="button"
              onClick={() => {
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
              <BrandLogo
                lang={lang}
                storeNameEn={settings.website.storeNameEn}
                storeNameBn={settings.website.storeNameBn}
                logoSettings={settings.logo}
                size="md"
              />
            </button>
          </div>

          {isCenteredLogo && (
            <button
              type="button"
              onClick={() => {
                if (isCustomerPreview) {
                  selectPreviewTarget('header-brand', 'brandLogo');
                  return;
                }
                navigate('/');
              }}
              aria-label={storeName}
              className={`hidden lg:flex items-center whitespace-nowrap shrink-0 cursor-pointer rounded-xl ${
                isCustomerPreview && selectedPreviewElement === 'brandLogo'
                  ? 'ring-2 ring-[#1677FF] ring-offset-2 px-1'
                  : isCustomerPreview
                  ? 'hover:ring-1 hover:ring-[#1677FF]/50 px-1'
                  : ''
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

          {/* Zone 2: Desktop Single-Line Pill Navigation */}
          <nav
            data-dhr-size-target="navigation"
            aria-label="Primary Store Navigation"
            className="hidden lg:flex items-center gap-1 xl:gap-1.5 text-[13px] font-semibold"
          >
            {headerNavLinks.map((item) => {
              const safePath = sanitizeHref(item.path, '/');
              const active = isNavItemActive(safePath);
              const isProductsDropdown =
                safePath === '/shop' && activeCategories.length > 0;

              if (isProductsDropdown) {
                return (
                  <div
                    key={item.id}
                    ref={catMenuRef}
                    className="relative"
                    onMouseEnter={() => setCategoriesOpen(true)}
                    onMouseLeave={() => setCategoriesOpen(false)}
                  >
                    <button
                      type="button"
                      onClick={() => handleNavClick(safePath)}
                      className={`px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#1677FF] text-white shadow-[0_4px_12px_rgba(22,119,255,0.28)]'
                          : 'text-[#334155] hover:bg-[#EFF6FF] hover:text-[#1677FF]'
                      }`}
                    >
                      {getNavIcon(safePath, item.label)}
                      <span>{item.label}</span>
                      <ChevronDown className="w-3.5 h-3.5 opacity-75 dhr-icon dhr-icon-chevron" />
                    </button>

                    {categoriesOpen && (
                      <div className="absolute left-0 top-full pt-1.5 z-50">
                        <div className="w-56 rounded-2xl bg-white border border-slate-200/90 shadow-xl py-2 overflow-hidden">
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
                  type="button"
                  onClick={() => handleNavClick(safePath)}
                  className={`px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    active
                      ? 'bg-[#1677FF] text-white shadow-[0_4px_12px_rgba(22,119,255,0.28)]'
                      : 'text-[#334155] hover:bg-[#EFF6FF] hover:text-[#1677FF]'
                  }`}
                >
                  {getNavIcon(safePath, item.label)}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Inline Pill Search (Desktop) + Compact Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {showSearchBar && (
              <div ref={searchBoxRef} className="hidden md:block relative w-44 lg:w-48 xl:w-56">
                <form
                  onSubmit={handleSearchSubmit}
                  className="h-9 flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#F4F8FC] px-3 focus-within:bg-white focus-within:border-[#1677FF] focus-within:ring-2 focus-within:ring-[#1677FF]/15 transition-all"
                >
                  <SearchIcon className="w-3.5 h-3.5 text-[#64748B] shrink-0 dhr-icon dhr-icon-search" />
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
                    className="w-full min-w-0 bg-transparent text-xs text-[#0F1E33] placeholder:text-[#64748B] focus:outline-none"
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
                      <X className="w-3.5 h-3.5 dhr-icon dhr-icon-close" />
                    </button>
                  )}
                </form>

                {/* Live Search Suggestions Dropdown */}
                {searchFocused && searchQuery.trim().length > 0 && (
                  <div className="absolute right-0 top-full mt-2 w-80 z-50 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden max-h-80 overflow-y-auto animate-page-enter">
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

            {/* Mobile Compact Search Trigger */}
            {showSearchBar && (
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                aria-label={t.searchModal.title}
                className="md:hidden h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center rounded-full border border-slate-200 bg-[#F4F8FC] text-[#0F1E33] hover:bg-[#EFF6FF] active:scale-95 transition-all shrink-0 cursor-pointer"
              >
                <SearchIcon className="w-4 h-4 dhr-icon dhr-icon-search" />
              </button>
            )}

            {settings.language.showSwitcher && (
              <button
                type="button"
                onClick={toggleLang}
                aria-label="Switch language"
                className="h-8 sm:h-9 px-2 sm:px-2.5 flex items-center gap-1 rounded-full border border-slate-200 bg-white text-[10px] sm:text-[11px] font-semibold text-[#0F1E33] hover:bg-[#F4F8FC] active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 text-[#1677FF] shrink-0 dhr-icon dhr-icon-globe" />
                <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('/account')}
              aria-label={t.nav.account}
              title={
                !isCustomerPreview && user
                  ? customerProfile?.name || user.displayName || t.nav.account
                  : t.nav.account
              }
              className="relative h-8 w-8 sm:h-9 sm:w-auto sm:px-2.5 flex items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white text-[#0F1E33] hover:border-[#1677FF] hover:bg-[#F4F8FC] active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserIcon className="w-4 h-4 text-[#0F1E33] dhr-icon dhr-icon-user" />
              {!isCustomerPreview && user ? (
                <span className="hidden xl:inline text-xs font-semibold max-w-[76px] truncate">
                  {(customerProfile?.name || user.displayName || t.nav.account).split(' ')[0]}
                </span>
              ) : null}
              {!isCustomerPreview && user && (
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setBagBounceKey((k) => k + 1);
                setIsCartOpen(true);
              }}
              aria-label={t.nav.cart}
              className="relative h-8 w-8 sm:h-9 sm:w-10 flex items-center justify-center rounded-full border border-slate-200 bg-white text-[#0F1E33] hover:border-[#1677FF] hover:bg-[#F4F8FC] active:scale-95 transition-all shrink-0 cursor-pointer"
            >
              <span className="sr-only">
                <ShoppingBagAnim bounceKey={bagBounceKey} count={cartCount} />
              </span>
              <span
                key={`cart-bump-${bagBounceKey}`}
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

      {/* Mobile Collapsible Drawer (Zero Admin Links) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] h-full bg-white border-r border-slate-200 p-5 flex flex-col justify-between z-10 overflow-y-auto">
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
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-100"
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
                    className={`min-h-[44px] px-3 rounded-lg text-left transition-colors ${
                      currentPath === item.path
                        ? 'bg-[#EFF6FF] font-semibold text-[#1677FF]'
                        : 'text-[#334155] hover:bg-slate-100/80'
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

      {/* Floating Glassmorphism Mobile Bottom Navigation: strictly 5 tabs */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-[calc(0.625rem+env(safe-area-inset-bottom))] left-3 right-3 z-40 h-[58px] rounded-2xl bg-white/88 backdrop-blur-xl border border-white/60 ring-1 ring-black/8 shadow-[0_10px_30px_rgba(15,30,51,0.12)] grid grid-cols-5 items-center px-1"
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
              className={`group h-[46px] mx-0.5 rounded-xl flex flex-col items-center justify-center gap-0.5 relative transition-all duration-200 active:scale-92 cursor-pointer ${
                active
                  ? 'text-[#1677FF] bg-[#EFF6FF]'
                  : 'text-[#64748B] hover:text-[#0F1E33]'
              }`}
            >
              <span className="relative flex items-center justify-center transition-transform duration-200 group-hover:-translate-y-0.5">
                {tab.path === '__cart__' ? (
                  <CartLottieAnim
                    className="w-6 h-6"
                    triggerKey={cartTapKey + bagBounceKey}
                    playOnClick={false}
                    label={t.nav.cart}
                  />
                ) : (
                  <Icon
                    className={`w-[19px] h-[19px] dhr-icon ${
                      tab.path === '/'
                        ? 'dhr-icon-home'
                        : tab.path === '__search__'
                        ? 'dhr-icon-search'
                        : tab.path === '/wishlist'
                        ? 'dhr-icon-heart'
                        : tab.path === '/account'
                        ? 'dhr-icon-user'
                        : ''
                    } ${active ? 'scale-105' : ''}`}
                    strokeWidth={active ? 2.3 : 1.8}
                  />
                )}
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums shadow-xs">
                    {tab.badge}
                  </span>
                )}
              </span>
              <span
                className={`text-[10px] tracking-tight truncate max-w-[60px] ${
                  active ? 'font-bold' : 'font-medium'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
};

export const Header: React.FC = () => {
  const { effectiveStorefrontTheme } = useStore();
  if (effectiveStorefrontTheme === 'marketplace') return <MarketplaceHeader />;
  if (effectiveStorefrontTheme === 'premium') return <PremiumHeader />;
  return <ClassicHeader />;
};
