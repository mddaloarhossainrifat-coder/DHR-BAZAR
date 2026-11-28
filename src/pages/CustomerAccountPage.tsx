import React, { useEffect, useState } from 'react';
import { Gift, Heart, LogOut, MapPin, Package } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { STATUS_LABELS, useT } from '../i18n/translations';
import { fetchCustomerOrders, saveCustomerAddress } from '../services/firestoreService';
import { isSuperAdminEmail } from '../firebase';
import { Order } from '../types';
import { ProductCard } from '../components/ProductCard';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { BoxDelAnim, BoxOpenAnim, CheckboxAnim } from '../components/Animations';

export const CustomerAccountPage: React.FC = () => {
  const {
    lang,
    user,
    authReady,
    isCustomerPreview,
    customerProfile,
    adminAccount,
    signInCustomerGoogle,
    refreshAdminSession,
    logout,
    products,
    wishlistIds,
    queryParams,
    navigate,
    showToast,
  } = useStore();
  const t = useT(lang);

  const rawRedirect = queryParams.get('redirect') || '';
  const safeRedirect =
    rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '';

  const [tab, setTab] = useState<'orders' | 'wishlist' | 'addresses' | 'benefits'>('orders');
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const [newLabel, setNewLabel] = useState('Home');
  const [newPhone, setNewPhone] = useState('');
  const [newAddressText, setNewAddressText] = useState('');

  useEffect(() => {
    if (isCustomerPreview || !authReady) return;
    if (adminAccount?.role === 'super_admin' || isSuperAdminEmail(user?.email)) {
      navigate('/admin');
    }
  }, [isCustomerPreview, authReady, adminAccount, user, navigate]);

  useEffect(() => {
    if (isCustomerPreview || !user || isSuperAdminEmail(user.email)) return;
    setLoadingOrders(true);
    fetchCustomerOrders(user.uid)
      .then((list) => setMyOrders(list))
      .catch(() => {})
      .finally(() => setLoadingOrders(false));
  }, [isCustomerPreview, user]);

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));

  const handleGoogleSignIn = async () => {
    try {
      const signedUser = await signInCustomerGoogle();
      if (signedUser && isSuperAdminEmail(signedUser.email) && !isCustomerPreview) {
        await refreshAdminSession(signedUser);
        navigate('/admin');
        return;
      }
      if (signedUser && safeRedirect) {
        navigate(safeRedirect);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed';
      if (!msg.includes('popup-closed-by-user')) {
        showToast(msg, 'error');
      }
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !customerProfile || !newAddressText.trim()) return;
    const updated = {
      ...customerProfile,
      phone: newPhone.trim() || customerProfile.phone,
      savedAddresses: [
        ...(customerProfile.savedAddresses || []),
        {
          id: `addr-${Date.now()}`,
          label: newLabel.trim() || 'Home',
          customerName: customerProfile.name,
          phone: newPhone.trim() || customerProfile.phone || '',
          division: 'Dhaka',
          district: 'Dhaka',
          upazila: 'Savar',
          area: 'Custom',
          detailedAddress: newAddressText.trim(),
        },
      ],
    };
    await saveCustomerAddress(user.uid, updated);
    setNewAddressText('');
    showToast(lang === 'bn' ? 'ঠিকানা সংরক্ষিত হয়েছে' : 'Address saved', 'success');
  };

  if (isCustomerPreview || !user) {
    return (
      <main className="max-w-md mx-auto px-4 py-14 space-y-5">
        <Breadcrumbs items={[{ label: t.account.title }]} />
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-6 md:p-8 text-center space-y-5">
          <h1 className="font-display text-2xl font-bold">{t.account.signInTitle}</h1>
          <p className="text-sm text-[var(--dhr-muted)] leading-relaxed">{t.account.signInDesc}</p>
          <button
            type="button"
            onClick={isCustomerPreview ? undefined : handleGoogleSignIn}
            className="w-full h-12 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-sm font-semibold hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
          >
            {t.account.googleBtn}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-4 md:px-6 py-6 md:py-10 space-y-6">
      <Breadcrumbs items={[{ label: t.account.title }]} />
      {/* Header Profile Card */}
      <div className="bg-[var(--dhr-surface)] border border-[var(--dhr-border)] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl md:text-2xl font-bold">
            {user.displayName || customerProfile?.name || t.account.title}
          </h1>
          <p className="text-xs text-[var(--dhr-muted)]">{user.email}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-red-50 hover:text-red-700 active:scale-95 transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.account.signOut}</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[var(--dhr-surface)] rounded-xl overflow-x-auto no-scrollbar">
        {[
          { key: 'orders', label: t.account.ordersTab, icon: Package },
          { key: 'wishlist', label: `${t.account.wishlistTab} (${wishlistProducts.length})`, icon: Heart },
          { key: 'addresses', label: t.account.addressesTab, icon: MapPin },
          { key: 'benefits', label: t.account.benefitsTab, icon: Gift },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as typeof tab)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.key
                  ? 'bg-[var(--dhr-card)] text-[var(--dhr-ink)] shadow-xs'
                  : 'text-[var(--dhr-muted)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'orders' && (
        <div className="space-y-3">
          {loadingOrders ? (
            <p className="text-sm text-[var(--dhr-muted)]">{t.common.loading}</p>
          ) : myOrders.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] space-y-3">
              <BoxOpenAnim className="w-14 h-14 mx-auto" label="No orders yet" />
              <p className="text-sm text-[var(--dhr-muted)]">{t.account.noOrders}</p>
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="px-5 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer"
              >
                {t.cart.continueShopping}
              </button>
            </div>
          ) : (
            myOrders.map((ord) => (
              <div
                key={ord.id}
                className="p-4 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  {ord.status === 'Cancelled' ? (
                    <BoxDelAnim className="w-10 h-10 shrink-0" label={`Order ${ord.id} cancelled`} />
                  ) : ord.status === 'Delivered' ? (
                    <CheckboxAnim className="w-10 h-10 shrink-0" label={`Order ${ord.id} delivered`} />
                  ) : (
                    <BoxOpenAnim className="w-10 h-10 shrink-0" label={`Order ${ord.id}`} />
                  )}
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[var(--dhr-muted)]">
                      <span className="font-mono-tabular font-bold text-[var(--dhr-ink)]">{ord.id}</span>
                      <span>·</span>
                      <span className="font-mono-tabular">{ord.trackingId}</span>
                    </div>
                    <div className="text-sm font-semibold">
                      {STATUS_LABELS[ord.status][lang]} · ৳{ord.total.toLocaleString()}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/track?id=${encodeURIComponent(ord.trackingId)}`)}
                  className="px-4 py-2 rounded-xl bg-[var(--dhr-surface)] text-xs font-semibold hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)] transition-colors cursor-pointer"
                >
                  {t.nav.track}
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'wishlist' && (
        <div>
          {wishlistProducts.length === 0 ? (
            <p className="text-sm text-[var(--dhr-muted)]">{t.account.noWishlist}</p>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {wishlistProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'addresses' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            {(customerProfile?.savedAddresses || []).length === 0 ? (
              <p className="text-sm text-[var(--dhr-muted)]">{t.account.noAddresses}</p>
            ) : (
              customerProfile?.savedAddresses.map((addr) => (
                <div
                  key={addr.id}
                  className="p-4 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] space-y-1 text-sm"
                >
                  <div className="font-semibold">{addr.label}</div>
                  <div className="text-xs text-[var(--dhr-muted)]">{addr.detailedAddress}</div>
                  <div className="text-xs tabular-nums">{addr.phone}</div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSaveAddress}
            className="p-5 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] space-y-3"
          >
            <h3 className="font-semibold text-sm">{t.account.addAddress}</h3>
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Label (Home / Office)"
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
            <input
              type="tel"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
            <textarea
              rows={2}
              value={newAddressText}
              onChange={(e) => setNewAddressText(e.target.value)}
              placeholder={t.checkout.detailedAddress}
              required
              className="w-full p-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer"
            >
              {t.common.saveChanges}
            </button>
          </form>
        </div>
      )}

      {tab === 'benefits' && (
        <div className="p-6 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] space-y-2">
          <h2 className="font-display text-lg font-bold">{t.account.benefitsTab}</h2>
          <p className="text-sm text-[var(--dhr-muted)] leading-relaxed">{t.account.benefitsDesc}</p>
        </div>
      )}
    </main>
  );
};
