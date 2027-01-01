import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Globe,
  Heart,
  Menu,
  Search as SearchIcon,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useStore } from '../../../context/StoreContext';
import { useT } from '../../../i18n/translations';
import { BrandLogo } from '../../BrandLogo';

export const PremiumHeader: React.FC = () => {
  const {
    lang,
    toggleLang,
    navigate,
    currentPath,
    products,
    categories,
    cart,
    setIsCartOpen,
    wishlistIds,
    user,
    customerProfile,
    settings,
  } = useStore();
  const t = useT(lang);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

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
    if (searchOpen) {
      const id = window.setTimeout(() => searchInputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
  }, [searchOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    if (!q) {
      navigate('/shop');
      return;
    }
    navigate(`/shop?q=${encodeURIComponent(q)}`);
  };

  const navItems = [
    { label: lang === 'bn' ? 'কালেকশন' : 'Shop', path: '/shop' },
    { label: lang === 'bn' ? 'ক্যাটাগরি' : 'Categories', path: '/categories' },
    { label: lang === 'bn' ? 'অফার' : 'Offers', path: '/shop?filter=offers' },
    { label: lang === 'bn' ? 'ট্র্যাক' : 'Track', path: '/track' },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-[var(--dhr-canvas)]/95 backdrop-blur-md border-b border-[var(--dhr-border)]">
      {/* Main Minimal Flagship Bar */}
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 h-16 md:h-20 grid grid-cols-3 items-center gap-3">
        {/* Left: Navigation (Desktop) / Menu Trigger (Mobile) */}
        <div className="flex items-center gap-6 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label={lang === 'bn' ? 'মেনু খুলুন' : 'Open menu'}
            className="lg:hidden p-2 -ml-2 text-[var(--dhr-ink)] hover:opacity-70 transition-opacity cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <nav className="hidden lg:flex items-center gap-6 text-[13px] tracking-wide">
            {navItems.map((item) => {
              const isActive =
                currentPath === item.path ||
                (item.path !== '/' && currentPath.startsWith(item.path.split('?')[0]) && !item.path.includes('?'));
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className={`py-1 border-b transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'border-[var(--dhr-ink)] text-[var(--dhr-ink)] font-semibold'
                      : 'border-transparent text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Center: Official Brand Logo */}
        <div className="flex items-center justify-center min-w-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label={settings.website.storeNameEn}
            className="inline-flex items-center justify-center cursor-pointer hover:opacity-85 transition-opacity"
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

        {/* Right: Quiet Utility Icons */}
        <div className="flex items-center justify-end gap-1 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleLang}
            aria-label="Toggle language"
            className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 text-xs tracking-wide text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)] transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'EN' : 'বাং'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label={lang === 'bn' ? 'পণ্য খুঁজুন' : 'Search products'}
            className="p-2 text-[var(--dhr-ink)] hover:opacity-65 transition-opacity cursor-pointer"
          >
            {searchOpen ? <X className="w-5 h-5" /> : <SearchIcon className="w-[18px] h-[18px]" />}
          </button>

          <button
            type="button"
            onClick={() => navigate('/wishlist')}
            aria-label={t.nav.wishlist}
            className="relative hidden sm:inline-flex p-2 text-[var(--dhr-ink)] hover:opacity-65 transition-opacity cursor-pointer"
          >
            <Heart className="w-[18px] h-[18px]" />
            {wishlistIds.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[var(--dhr-ink)]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => navigate('/account')}
            aria-label={customerProfile?.name || user?.email || t.nav.account}
            className="hidden sm:inline-flex p-2 text-[var(--dhr-ink)] hover:opacity-65 transition-opacity cursor-pointer"
          >
            <UserIcon className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label={t.nav.cart}
            className="relative inline-flex items-center gap-1.5 p-2 text-[var(--dhr-ink)] hover:opacity-65 transition-opacity cursor-pointer"
          >
            <ShoppingBag className="w-[18px] h-[18px]" />
            <span className="text-xs tabular-nums font-medium">{cartCount}</span>
          </button>
        </div>
      </div>

      {/* Expandable Editorial Search Overlay */}
      {searchOpen && (
        <div className="border-t border-[var(--dhr-border)] bg-[var(--dhr-canvas)]">
          <div className="w-full max-w-[920px] mx-auto px-4 sm:px-8 py-5">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-3 border-b border-[var(--dhr-ink)] pb-2.5">
              <SearchIcon className="w-4 h-4 text-[var(--dhr-muted)] shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'পণ্য, ক্যাটাগরি বা SKU খুঁজুন...'
                    : 'Search pieces, categories, or SKU...'
                }
                className="w-full bg-transparent text-sm sm:text-base text-[var(--dhr-ink)] placeholder:text-[var(--dhr-muted)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-xs text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)] cursor-pointer"
                >
                  {lang === 'bn' ? 'মুছুন' : 'Clear'}
                </button>
              )}
              <button
                type="submit"
                className="text-xs font-semibold uppercase tracking-widest text-[var(--dhr-ink)] hover:opacity-70 cursor-pointer shrink-0"
              >
                {lang === 'bn' ? 'খুঁজুন' : 'Search'}
              </button>
            </form>

            {matchedProducts.length > 0 && (
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {matchedProducts.map((p) => {
                  const pName = lang === 'bn' ? p.nameBn : p.nameEn;
                  const pPrice = p.discountPrice ?? p.price;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate(`/product/${p.slug || p.id}`);
                      }}
                      className="flex items-center gap-3 p-2 text-left hover:bg-[var(--dhr-surface)] transition-colors cursor-pointer"
                    >
                      <img
                        src={p.images[0] || '/brand/dhr-bazar-logo.png'}
                        alt={pName}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 object-cover bg-[var(--dhr-surface)] shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[var(--dhr-ink)] truncate">{pName}</div>
                        <div className="text-xs text-[var(--dhr-muted)] tabular-nums mt-0.5">
                          ৳{pPrice.toLocaleString()}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Slide-out Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[82%] max-w-xs h-full bg-[var(--dhr-canvas)] border-r border-[var(--dhr-border)] flex flex-col">
            <div className="h-16 px-5 border-b border-[var(--dhr-border)] flex items-center justify-between">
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
                className="p-1.5 text-[var(--dhr-ink)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-6 space-y-6">
              <div className="space-y-3">
                {navItems.map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate(item.path);
                    }}
                    className="block w-full text-left text-base font-medium text-[var(--dhr-ink)] py-1 border-b border-[var(--dhr-border)]/60 cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate('/about');
                  }}
                  className="block w-full text-left text-base font-medium text-[var(--dhr-ink)] py-1 border-b border-[var(--dhr-border)]/60 cursor-pointer"
                >
                  {lang === 'bn' ? 'আমাদের সম্পর্কে' : 'About'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate('/contact');
                  }}
                  className="block w-full text-left text-base font-medium text-[var(--dhr-ink)] py-1 border-b border-[var(--dhr-border)]/60 cursor-pointer"
                >
                  {lang === 'bn' ? 'যোগাযোগ' : 'Contact'}
                </button>
              </div>

              {activeCategories.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] uppercase tracking-widest text-[var(--dhr-muted)]">
                    {lang === 'bn' ? 'ক্যাটাগরি' : 'Collections'}
                  </div>
                  <div className="space-y-1.5">
                    {activeCategories.slice(0, 10).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          navigate(`/category/${encodeURIComponent(cat.slug || cat.id)}`);
                        }}
                        className="block w-full text-left text-sm text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)] py-1 cursor-pointer"
                      >
                        {lang === 'bn' ? cat.nameBn : cat.nameEn}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="p-5 border-t border-[var(--dhr-border)] flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('/account');
                }}
                className="inline-flex items-center gap-1.5 font-medium text-[var(--dhr-ink)] cursor-pointer"
              >
                <UserIcon className="w-4 h-4" />
                <span>{t.nav.account}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('/wishlist');
                }}
                className="inline-flex items-center gap-1.5 font-medium text-[var(--dhr-ink)] cursor-pointer"
              >
                <Heart className="w-4 h-4" />
                <span>{t.nav.wishlist}</span>
              </button>
              <button
                type="button"
                onClick={toggleLang}
                className="inline-flex items-center gap-1 font-semibold text-[var(--dhr-ink)] cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'EN' : 'বাং'}</span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </header>
  );
};
