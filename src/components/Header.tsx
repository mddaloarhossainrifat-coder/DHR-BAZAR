import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Globe,
  Heart,
  Home,
  Menu,
  Search as SearchIcon,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { BrandLogo } from './BrandLogo';
import { AnnouncementBar } from './AnnouncementBar';
import { CartLottieAnim, SearchLottieAnim, SearchStateIcon, ShoppingBagAnim } from './Animations';
import { isExternalHref, sanitizeHref } from '../utils/urlSafety';

export const Header: React.FC = () => {
  const {
    lang,
    toggleLang,
    navigate,
    currentPath,
    products,
    cart,
    setIsCartOpen,
    isSearchOpen,
    setIsSearchOpen,
    wishlistIds,
    user,
    isCustomerPreview,
    settings,
  } = useStore();
  const t = useT(lang);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchIconState, setSearchIconState] = useState<'idle' | 'found' | 'not_found'>('idle');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bagBounceKey, setBagBounceKey] = useState(0);
  const [cartTapKey, setCartTapKey] = useState(0);
  const [searchTapKey, setSearchTapKey] = useState(0);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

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
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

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

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchIconState('idle');
      return;
    }
    const timer = setTimeout(() => {
      setSearchIconState(matchedProducts.length > 0 ? 'found' : 'not_found');
      const resetTimer = setTimeout(() => setSearchIconState('idle'), 1600);
      return () => clearTimeout(resetTimer);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchQuery, matchedProducts.length]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchTapKey((k) => k + 1);
    const q = searchQuery.trim();
    if (!q) {
      searchInputRef.current?.focus();
      return;
    }
    if (matchedProducts.length > 0) {
      setSearchIconState('found');
      setTimeout(() => {
        setSearchFocused(false);
        navigate(`/shop?q=${encodeURIComponent(q)}`);
      }, 280);
    } else {
      setSearchIconState('not_found');
      setSearchFocused(true);
    }
  };

  const storeName = lang === 'bn' ? settings.website.storeNameBn : settings.website.storeNameEn;
  const showSearchBar =
    !currentPath.startsWith('/admin') &&
    currentPath !== '/checkout' &&
    currentPath !== '/cart';
  const isCenteredLogo = settings.logo?.alignment === 'center';

  return (
    <>
      <AnnouncementBar />

      {/* Main Sticky Header Bar */}
      <header className="sticky top-0 z-40 bg-[var(--dhr-canvas)]/92 backdrop-blur-md border-b border-[var(--dhr-border)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 h-14 md:h-16 flex items-center justify-between gap-2.5 md:gap-8 relative">
          {/* Zone 1: Mobile Menu + Brand Logo */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t.nav.menu}
              className="md:hidden min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-[var(--dhr-surface)] active:scale-95 transition-all cursor-pointer"
            >
              <Menu className="w-5 h-5 text-[var(--dhr-ink)]" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label={storeName}
              className={`flex items-center whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] transition-transform ${
                isCenteredLogo ? 'md:hidden' : ''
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

          {/* Optional Centered Logo on Desktop */}
          {isCenteredLogo && (
            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label={storeName}
              className="hidden md:flex items-center whitespace-nowrap shrink-0 cursor-pointer"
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

          {/* Zone 2: Desktop Single-Line Navigation */}
          <nav className="hidden md:flex items-center gap-5 lg:gap-6 text-sm font-medium text-[var(--dhr-muted)]">
            {(settings.navigation?.headerLinks?.length
              ? settings.navigation.headerLinks
                  .filter((l) => l.enabled)
                  .sort((a, b) => a.order - b.order)
                  .map((l) => ({
                    path: l.path,
                    label: lang === 'bn' ? l.labelBn : l.labelEn,
                  }))
              : [
                  { path: '/', label: t.nav.home },
                  { path: '/shop', label: t.nav.shop },
                  { path: '/categories', label: t.nav.categories },
                  { path: '/track', label: t.nav.track },
                  { path: '/about', label: t.nav.about },
                ]
            ).map((item) => {
              const safePath = sanitizeHref(item.path, '/');
              const active = currentPath === safePath;
              return (
                <button
                  key={`${safePath}-${item.label}`}
                  type="button"
                  onClick={() => {
                    if (isExternalHref(safePath)) {
                      window.open(safePath, '_blank', 'noopener,noreferrer');
                    } else {
                      navigate(safePath);
                    }
                  }}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'text-[var(--dhr-ink)] border-[var(--dhr-accent)]'
                      : 'border-transparent hover:text-[var(--dhr-ink)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Compact Language Switcher, Wishlist, Bag, Login/Account */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {settings.language.showSwitcher && (
              <button
                type="button"
                onClick={toggleLang}
                aria-label="Switch language"
                className="h-7 sm:h-8 px-2 sm:px-2.5 flex items-center gap-1 rounded-full border border-[var(--dhr-border)] bg-[var(--dhr-card)]/90 text-[11px] font-semibold hover:bg-[var(--dhr-surface)] active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Globe className="w-3 h-3 text-[var(--dhr-accent)] shrink-0" />
                <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('/wishlist')}
              aria-label={t.nav.wishlist}
              className="hidden md:flex relative min-h-[38px] min-w-[38px] items-center justify-center rounded-lg hover:bg-[var(--dhr-surface)] active:scale-95 transition-all cursor-pointer"
            >
              <Heart className="w-[19px] h-[19px]" />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {wishlistIds.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setBagBounceKey((k) => k + 1);
                setIsCartOpen(true);
              }}
              aria-label={t.nav.cart}
              className="hidden sm:flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg hover:bg-[var(--dhr-surface)] active:scale-95 transition-all cursor-pointer"
            >
              <ShoppingBagAnim bounceKey={bagBounceKey} count={cartCount} />
            </button>

            <button
              type="button"
              onClick={() => navigate('/account')}
              aria-label={t.nav.account}
              className="flex items-center gap-1.5 h-8 md:h-9 px-2.5 md:px-3 rounded-full border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-[11px] sm:text-xs font-semibold text-[var(--dhr-ink)] hover:border-[var(--dhr-accent)] active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserIcon className="w-3.5 h-3.5 text-[var(--dhr-accent)]" />
              <span>
                {!isCustomerPreview && user
                  ? user.displayName?.split(' ')[0] || t.nav.account
                  : lang === 'bn'
                  ? 'লগইন'
                  : 'Login'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Prominent Rounded Search Bar (Below Sticky Header, Non-Sticky) */}
      {showSearchBar && (
        <div className="bg-[var(--dhr-canvas)] border-b border-[var(--dhr-border)]/60 py-2.5 px-3 sm:px-4 md:px-6">
          <div ref={searchBoxRef} className="max-w-4xl mx-auto relative">
            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center gap-2 rounded-full border-2 border-[var(--dhr-accent)]/85 bg-[var(--dhr-card)] p-1 pl-4 shadow-xs focus-within:border-[var(--dhr-accent)] transition-colors"
            >
              <span className="text-[var(--dhr-muted)] flex items-center shrink-0">
                <SearchStateIcon state={searchIconState} triggerKey={searchTapKey} className="w-4 h-4" />
              </span>
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder={t.search.placeholder}
                className="w-full min-w-0 bg-transparent text-xs sm:text-sm text-[var(--dhr-ink)] placeholder:text-[var(--dhr-muted)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchIconState('idle');
                    searchInputRef.current?.focus();
                  }}
                  className="p-1.5 text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)] shrink-0 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                className="h-9 sm:h-10 px-4 sm:px-6 rounded-full bg-[var(--dhr-accent)] hover:bg-[var(--dhr-accent-hover)] text-[var(--dhr-accent-fg)] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition-all cursor-pointer"
              >
                <SearchLottieAnim
                  className="w-4 h-4"
                  inverted
                  triggerKey={searchTapKey}
                  playOnClick={false}
                  label={lang === 'bn' ? 'খুঁজুন' : 'Search'}
                />
                <span>{lang === 'bn' ? 'খুঁজুন' : 'Search'}</span>
              </button>
            </form>

            {/* Live Search Suggestions Dropdown */}
            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-2 z-50 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl shadow-xl overflow-hidden max-h-80 overflow-y-auto animate-page-enter">
                {matchedProducts.length > 0 ? (
                  <div className="divide-y divide-[var(--dhr-border)]">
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
                          className="w-full flex items-center gap-3 p-3 text-left hover:bg-[var(--dhr-surface)]/50 transition-colors cursor-pointer"
                        >
                          <img
                            src={p.images[0]}
                            alt={lang === 'bn' ? p.nameBn : p.nameEn}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-lg object-cover bg-[var(--dhr-surface)] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-[var(--dhr-ink)] truncate">
                              {lang === 'bn' ? p.nameBn : p.nameEn}
                            </p>
                            <p className="text-xs text-[var(--dhr-muted)] truncate">
                              {lang === 'bn' ? p.categoryBn : p.categoryEn} · {p.sku}
                            </p>
                          </div>
                          <div className="text-sm font-semibold text-[var(--dhr-ink)] tabular-nums shrink-0">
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
                        className="w-full py-2.5 text-center text-xs font-semibold text-[var(--dhr-accent)] hover:bg-[var(--dhr-surface)]/50 cursor-pointer"
                      >
                        {t.search.viewAll} ({matchedProducts.length})
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="p-6 text-center space-y-2">
                    <SearchLottieAnim
                      className="w-10 h-10 mx-auto"
                      triggerKey={1}
                      label={t.search.noResults}
                    />
                    <p className="text-sm font-semibold text-[var(--dhr-ink)]">{t.search.noResults}</p>
                    <p className="text-xs text-[var(--dhr-muted)]">{t.search.noResultsHint}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile Collapsible Drawer (Zero Admin Links) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] h-full bg-[var(--dhr-canvas)] border-r border-[var(--dhr-border)] p-5 flex flex-col justify-between z-10 overflow-y-auto">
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
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-[var(--dhr-surface)]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex flex-col gap-1 text-sm font-medium">
                {[
                  { path: '/', label: t.nav.home },
                  { path: '/shop', label: t.nav.shop },
                  { path: '/categories', label: t.nav.categories },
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
                      navigate(item.path);
                    }}
                    className={`min-h-[44px] px-3 rounded-lg text-left transition-colors ${
                      currentPath === item.path
                        ? 'bg-[var(--dhr-surface)] font-semibold text-[var(--dhr-ink)]'
                        : 'text-[var(--dhr-muted)] hover:bg-[var(--dhr-surface)]/50'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>

            <div className="pt-4 border-t border-[var(--dhr-border)] text-xs text-[var(--dhr-muted)]">
              <p className="font-semibold text-[var(--dhr-ink)]">{storeName}</p>
              <p className="mt-0.5">{lang === 'bn' ? settings.contact.addressBn : settings.contact.addressEn}</p>
            </div>
          </aside>
        </div>
      )}

      {/* Premium Floating Glassmorphism Mobile Bottom Navigation: strictly 5 tabs */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-[calc(0.625rem+env(safe-area-inset-bottom))] left-3 right-3 z-40 h-[60px] rounded-2xl bg-[var(--dhr-canvas)]/82 backdrop-blur-xl border border-white/55 ring-1 ring-black/8 shadow-[0_10px_30px_rgba(31,26,22,0.12)] grid grid-cols-5 items-center px-1"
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
              className={`group h-[48px] mx-0.5 rounded-xl flex flex-col items-center justify-center gap-0.5 relative transition-all duration-200 active:scale-92 cursor-pointer ${
                active
                  ? 'text-[var(--dhr-accent)] bg-[var(--dhr-accent)]/10'
                  : 'text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)]'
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
                    className={`w-[19px] h-[19px] transition-transform duration-200 ${
                      active ? 'scale-105' : ''
                    }`}
                    strokeWidth={active ? 2.3 : 1.8}
                  />
                )}
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-[10px] font-semibold flex items-center justify-center tabular-nums shadow-xs">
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
