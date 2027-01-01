import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Globe,
  Heart,
  Menu,
  Search as SearchIcon,
  ShoppingCart,
  Truck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useStore } from '../../../context/StoreContext';
import { useT } from '../../../i18n/translations';
import { BrandLogo } from '../../BrandLogo';

export const MarketplaceHeader: React.FC = () => {
  const {
    lang,
    toggleLang,
    navigate,
    currentPath,
    products,
    categories,
    cart,
    cartSubtotal,
    setIsCartOpen,
    wishlistIds,
    user,
    customerProfile,
    settings,
  } = useStore();
  const t = useT(lang);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const cartCount = useMemo(() => cart.reduce((s, i) => s + i.quantity, 0), [cart]);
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
          (p.brand || '').toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [products, searchQuery]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchFocused(false);
    if (!q) {
      navigate('/shop');
      return;
    }
    navigate(`/shop?q=${encodeURIComponent(q)}`);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[var(--dhr-canvas)] border-b border-[var(--dhr-border)] shadow-xs">
      {/* Slim Utility Strip */}
      <div className="bg-[var(--dhr-surface)] border-b border-[var(--dhr-border)]/70">
        <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 h-8 flex items-center justify-between text-[11px] text-[var(--dhr-muted)]">
          <div className="flex items-center gap-3 min-w-0 truncate">
            <span className="truncate font-medium">
              {lang === 'bn'
                ? 'সারা বাংলাদেশে দ্রুত ক্যাশ অন ডেলিভারি'
                : 'Fast Cash on Delivery Across Bangladesh'}
            </span>
          </div>
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/track')}
              className="hidden sm:inline-flex items-center gap-1 hover:text-[var(--dhr-ink)] cursor-pointer whitespace-nowrap"
            >
              <Truck className="w-3.5 h-3.5" />
              <span>{t.nav.track}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="hidden md:inline hover:text-[var(--dhr-ink)] cursor-pointer whitespace-nowrap"
            >
              {lang === 'bn' ? 'সাহায্য ও সাপোর্ট' : 'Help & Support'}
            </button>
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1 font-semibold text-[var(--dhr-ink)] hover:opacity-80 cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'EN' : 'বাংলা'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Search-First Marketplace Bar */}
      <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 py-2.5 sm:py-3 flex items-center gap-3 lg:gap-6">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open menu"
          className="lg:hidden p-2 -ml-1 rounded-lg hover:bg-[var(--dhr-surface)] text-[var(--dhr-ink)] cursor-pointer shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/')}
          className="shrink-0 cursor-pointer flex items-center"
        >
          <BrandLogo
            lang={lang}
            storeNameEn={settings.website.storeNameEn}
            storeNameBn={settings.website.storeNameBn}
            logoSettings={settings.logo}
            size="md"
          />
        </button>

        {/* Prominent Marketplace Search Bar */}
        <div ref={searchBoxRef} className="relative flex-1 max-w-2xl hidden sm:block">
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-stretch rounded-xl border-2 border-[#EA580C] bg-[var(--dhr-card)] overflow-hidden focus-within:ring-2 focus-within:ring-[#EA580C]/20"
          >
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder={
                lang === 'bn'
                  ? 'DHR Bazar-এ পণ্য, ক্যাটাগরি বা ব্র্যান্ড খুঁজুন...'
                  : 'Search products, categories, or brands in DHR Bazar...'
              }
              className="flex-1 min-w-0 px-3.5 py-2 text-sm bg-transparent outline-none text-[var(--dhr-ink)] placeholder:text-[var(--dhr-muted)]"
            />
            <button
              type="submit"
              aria-label={lang === 'bn' ? 'পণ্য খুঁজুন' : 'Search products'}
              className="px-4 sm:px-5 bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
            >
              <SearchIcon className="w-4 h-4" />
              <span className="hidden md:inline">{lang === 'bn' ? 'খুঁজুন' : 'Search'}</span>
            </button>
          </form>

          {searchFocused && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-xl shadow-xl z-50 overflow-hidden">
              {matchedProducts.length === 0 ? (
                <div className="px-4 py-3 text-xs text-[var(--dhr-muted)]">
                  {lang === 'bn' ? 'কোনো পণ্য পাওয়া যায়নি।' : 'No matching products found.'}
                </div>
              ) : (
                <div className="divide-y divide-[var(--dhr-border)]/70">
                  {matchedProducts.map((p) => {
                    const price = p.discountPrice ?? p.price;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSearchFocused(false);
                          navigate(`/product/${p.slug || p.id}`);
                        }}
                        className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-[var(--dhr-surface)] text-left cursor-pointer"
                      >
                        {p.images[0] && (
                          <img
                            src={p.images[0]}
                            alt={lang === 'bn' ? p.nameBn : p.nameEn}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-lg object-cover bg-[var(--dhr-surface)] shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate text-[var(--dhr-ink)]">
                            {lang === 'bn' ? p.nameBn : p.nameEn}
                          </div>
                          <div className="text-[11px] text-[var(--dhr-muted)] truncate">
                            {lang === 'bn' ? p.categoryBn : p.categoryEn}
                          </div>
                        </div>
                        <div className="text-xs font-bold text-[#EA580C] tabular-nums shrink-0">
                          ৳{price.toLocaleString('en-US')}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Utility Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 ml-auto shrink-0">
          <button
            type="button"
            onClick={() => navigate('/wishlist')}
            aria-label={t.nav.wishlist}
            className="relative p-2 rounded-xl hover:bg-[var(--dhr-surface)] text-[var(--dhr-ink)] cursor-pointer"
          >
            <Heart className="w-5 h-5" />
            {wishlistIds.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#EA580C] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {wishlistIds.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navigate('/account')}
            className="p-2 rounded-xl hover:bg-[var(--dhr-surface)] text-[var(--dhr-ink)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <UserIcon className="w-5 h-5" />
            <span className="hidden xl:inline text-xs font-semibold max-w-[90px] truncate">
              {user
                ? customerProfile?.name || t.nav.account
                : lang === 'bn'
                ? 'লগইন'
                : 'Sign In'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="px-2.5 sm:px-3.5 py-2 rounded-xl bg-[#EA580C]/10 hover:bg-[#EA580C]/15 text-[#C2410C] inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <span className="relative">
              <ShoppingCart className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[17px] h-[17px] px-1 rounded-full bg-[#EA580C] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              )}
            </span>
            <span className="hidden md:inline text-xs font-bold tabular-nums whitespace-nowrap">
              ৳{cartSubtotal.toLocaleString('en-US')}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Compact Search Bar */}
      <div className="sm:hidden px-3 pb-2.5">
        <form
          onSubmit={handleSearchSubmit}
          className="flex items-stretch rounded-xl border border-[#EA580C] bg-[var(--dhr-card)] overflow-hidden"
        >
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'bn' ? 'পণ্য খুঁজুন...' : 'Search products...'}
            className="flex-1 min-w-0 px-3 py-1.5 text-sm bg-transparent outline-none"
          />
          <button
            type="submit"
            aria-label={lang === 'bn' ? 'পণ্য খুঁজুন' : 'Search products'}
            className="px-3.5 bg-[#EA580C] text-white flex items-center justify-center cursor-pointer"
          >
            <SearchIcon className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Desktop Category Navigation Strip */}
      <nav className="hidden lg:block border-t border-[var(--dhr-border)] bg-[var(--dhr-card)]">
        <div className="w-full max-w-[1440px] mx-auto px-8 h-10 flex items-center gap-6 text-xs font-semibold overflow-x-auto">
          <button
            type="button"
            onClick={() => navigate('/categories')}
            className="inline-flex items-center gap-1 text-[#EA580C] shrink-0 whitespace-nowrap cursor-pointer"
          >
            <span>{lang === 'bn' ? 'সব ক্যাটাগরি' : 'All Categories'}</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className={`shrink-0 whitespace-nowrap cursor-pointer hover:text-[#EA580C] ${
              currentPath === '/' ? 'text-[#EA580C]' : 'text-[var(--dhr-ink)]'
            }`}
          >
            {t.nav.home}
          </button>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className={`shrink-0 whitespace-nowrap cursor-pointer hover:text-[#EA580C] ${
              currentPath === '/shop' ? 'text-[#EA580C]' : 'text-[var(--dhr-ink)]'
            }`}
          >
            {t.nav.shop}
          </button>
          {activeCategories.slice(0, 7).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate(`/category/${cat.slug}`)}
              className="shrink-0 whitespace-nowrap cursor-pointer text-[var(--dhr-muted)] hover:text-[#EA580C] transition-colors"
            >
              {lang === 'bn' ? cat.nameBn : cat.nameEn}
            </button>
          ))}
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[82vw] h-full bg-[var(--dhr-canvas)] border-r border-[var(--dhr-border)] flex flex-col shadow-2xl">
            <div className="px-4 h-14 border-b border-[var(--dhr-border)] flex items-center justify-between">
              <span className="font-bold text-sm">
                {lang === 'bn' ? settings.website.storeNameBn : settings.website.storeNameEn}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1 text-sm">
              {[
                { label: t.nav.home, path: '/' },
                { label: t.nav.shop, path: '/shop' },
                { label: t.nav.categories, path: '/categories' },
                { label: t.nav.track, path: '/track' },
                { label: t.nav.account, path: '/account' },
                { label: t.nav.contact, path: '/contact' },
              ].map((link) => (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate(link.path);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl font-medium hover:bg-[var(--dhr-surface)] cursor-pointer"
                >
                  {link.label}
                </button>
              ))}
              {activeCategories.length > 0 && (
                <div className="pt-3 mt-2 border-t border-[var(--dhr-border)]">
                  <div className="px-3 pb-1.5 text-[11px] font-bold text-[var(--dhr-muted)]">
                    {lang === 'bn' ? 'ক্যাটাগরি' : 'Categories'}
                  </div>
                  {activeCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        navigate(`/category/${cat.slug}`);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-xs hover:bg-[var(--dhr-surface)] cursor-pointer"
                    >
                      {lang === 'bn' ? cat.nameBn : cat.nameEn}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </header>
  );
};
