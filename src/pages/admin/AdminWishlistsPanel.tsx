import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Heart,
  Package,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { CustomerProfile, Language, Product } from '../../types';
import { updateCustomerWishlistAdmin } from '../../services/firestoreService';

interface AdminWishlistsPanelProps {
  lang: Language;
  customers: CustomerProfile[];
  products: Product[];
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminWishlistsPanel: React.FC<AdminWishlistsPanelProps> = ({
  lang,
  customers,
  products,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  const customersWithWishlist = useMemo(
    () => customers.filter((c) => Array.isArray(c.wishlistIds) && c.wishlistIds.length > 0),
    [customers]
  );

  const totalSavedItems = useMemo(
    () => customersWithWishlist.reduce((sum, c) => sum + (c.wishlistIds?.length || 0), 0),
    [customersWithWishlist]
  );

  const popularProducts = useMemo(() => {
    const counts = new Map<string, number>();
    customersWithWishlist.forEach((c) => {
      c.wishlistIds.forEach((pid) => {
        counts.set(pid, (counts.get(pid) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .map(([productId, count]) => ({ product: productMap.get(productId), productId, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  }, [customersWithWishlist, productMap]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customersWithWishlist;
    return customersWithWishlist.filter((c) => {
      const base = `${c.name} ${c.email || ''} ${c.phone || ''}`.toLowerCase();
      if (base.includes(q)) return true;
      return c.wishlistIds.some((pid) => {
        const p = productMap.get(pid);
        return p && `${p.nameEn} ${p.nameBn} ${p.sku}`.toLowerCase().includes(q);
      });
    });
  }, [customersWithWishlist, productMap, search]);

  const handleRemoveItem = async (customer: CustomerProfile, productId: string) => {
    const key = `${customer.uid}_${productId}`;
    setBusyKey(key);
    try {
      const nextIds = (customer.wishlistIds || []).filter((id) => id !== productId);
      await updateCustomerWishlistAdmin(customer.uid, nextIds);
      onNotify(
        lang === 'bn' ? 'উইশলিস্ট থেকে পণ্য সরানো হয়েছে' : 'Removed item from customer wishlist',
        'success'
      );
    } catch {
      onNotify(lang === 'bn' ? 'আপডেট করতে সমস্যা হয়েছে' : 'Failed to update wishlist', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleClearCustomerWishlist = async (customer: CustomerProfile) => {
    setBusyKey(`clear_${customer.uid}`);
    try {
      await updateCustomerWishlistAdmin(customer.uid, []);
      onNotify(
        lang === 'bn' ? 'গ্রাহকের সম্পূর্ণ উইশলিস্ট খালি করা হয়েছে' : 'Cleared customer wishlist',
        'success'
      );
    } catch {
      onNotify(lang === 'bn' ? 'খালি করা যায়নি' : 'Failed to clear wishlist', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
              <Heart className="w-5 h-5" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[var(--dhr-ink)]">
              {lang === 'bn' ? 'উইশলিস্ট ম্যানেজমেন্ট' : 'Wishlist Management'}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[var(--dhr-muted)]">
            {lang === 'bn'
              ? 'Firestore গ্রাহকদের সংরক্ষিত বাস্তব উইশলিস্ট ডেটা, জনপ্রিয় পণ্য এবং স্টক চাহিদা দেখুন।'
              : 'Live wishlist demand aggregated directly from customer records in Firestore.'}
          </p>
        </div>
      </div>

      {/* Live KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-xl p-4 flex items-center gap-3">
          <Heart className="w-5 h-5 text-rose-600 shrink-0" />
          <div>
            <div className="text-xs text-[var(--dhr-muted)]">
              {lang === 'bn' ? 'মোট সংরক্ষিত পণ্য' : 'Total Saved Items'}
            </div>
            <div className="text-2xl font-bold tabular-nums">{totalSavedItems}</div>
          </div>
        </div>
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-xl p-4 flex items-center gap-3">
          <Users className="w-5 h-5 text-blue-600 shrink-0" />
          <div>
            <div className="text-xs text-[var(--dhr-muted)]">
              {lang === 'bn' ? 'সক্রিয় উইশলিস্ট গ্রাহক' : 'Customers With Wishlists'}
            </div>
            <div className="text-2xl font-bold tabular-nums">{customersWithWishlist.length}</div>
          </div>
        </div>
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-xl p-4 flex items-center gap-3">
          <Package className="w-5 h-5 text-amber-600 shrink-0" />
          <div>
            <div className="text-xs text-[var(--dhr-muted)]">
              {lang === 'bn' ? 'অনন্য জনপ্রিয় পণ্য' : 'Unique Wishlisted Products'}
            </div>
            <div className="text-2xl font-bold tabular-nums">{popularProducts.length}</div>
          </div>
        </div>
      </div>

      {/* Most Wishlisted Products */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4">
        <h3 className="text-sm sm:text-base font-bold text-[var(--dhr-ink)]">
          {lang === 'bn' ? 'সর্বাধিক পছন্দের পণ্যসমূহ' : 'Most Wishlisted Products'}
        </h3>
        {popularProducts.length === 0 ? (
          <p className="text-xs sm:text-sm text-[var(--dhr-muted)] py-6 text-center">
            {lang === 'bn'
              ? 'এখনো কোনো গ্রাহক উইশলিস্টে পণ্য যোগ করেননি।'
              : 'No customers have saved wishlist items yet.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--dhr-border)] text-left text-[var(--dhr-muted)]">
                  <th className="py-2 pr-3 font-semibold">{lang === 'bn' ? 'পণ্য' : 'Product'}</th>
                  <th className="py-2 px-3 font-semibold">{lang === 'bn' ? 'মূল্য' : 'Price'}</th>
                  <th className="py-2 px-3 font-semibold">{lang === 'bn' ? 'স্টক' : 'Stock'}</th>
                  <th className="py-2 pl-3 text-right font-semibold">{lang === 'bn' ? 'সেভ সংখ্যা' : 'Saves'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--dhr-border)]/70">
                {popularProducts.map(({ product, productId, count }) => (
                  <tr key={productId}>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {product?.images?.[0] && (
                          <img
                            src={product.images[0]}
                            alt={product.nameEn}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-lg object-cover bg-[var(--dhr-surface)] shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold text-[var(--dhr-ink)] truncate max-w-[240px]">
                            {product ? (lang === 'bn' ? product.nameBn : product.nameEn) : productId}
                          </div>
                          {product && (
                            <div className="text-[11px] text-[var(--dhr-muted)] font-mono-tabular">
                              {product.sku}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 tabular-nums">
                      {product ? `৳${(product.discountPrice ?? product.price).toLocaleString()}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums">
                      {product ? (
                        product.totalStock <= 5 ? (
                          <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {product.totalStock}
                          </span>
                        ) : (
                          <span>{product.totalStock}</span>
                        )
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-800 px-2.5 py-0.5 text-xs font-bold tabular-nums">
                        <Heart className="w-3 h-3 fill-rose-600 text-rose-600" />
                        {count}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Customer Wishlists */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm sm:text-base font-bold text-[var(--dhr-ink)]">
            {lang === 'bn' ? 'গ্রাহকভিত্তিক উইশলিস্ট' : 'Customer Wishlists'}
          </h3>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[var(--dhr-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'bn' ? 'নাম, ফোন বা পণ্য খুঁজুন...' : 'Search customer or product...'}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] focus:outline-none"
            />
          </div>
        </div>

        {filteredCustomers.length === 0 ? (
          <p className="text-xs sm:text-sm text-[var(--dhr-muted)] py-6 text-center">
            {lang === 'bn' ? 'কোনো গ্রাহকের উইশলিস্ট পাওয়া যায়নি।' : 'No matching wishlists found.'}
          </p>
        ) : (
          <div className="space-y-3">
            {filteredCustomers.map((customer) => (
              <div
                key={customer.uid}
                className="rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)]/50 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-[var(--dhr-ink)]">{customer.name}</div>
                    <div className="text-xs text-[var(--dhr-muted)]">
                      {customer.phone || customer.email || customer.uid} ·{' '}
                      <span className="tabular-nums font-semibold">
                        {customer.wishlistIds.length} {lang === 'bn' ? 'টি পণ্য' : 'item(s)'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyKey === `clear_${customer.uid}`}
                    onClick={() => handleClearCustomerWishlist(customer)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'সব মুছুন' : 'Clear All'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {customer.wishlistIds.map((pid) => {
                    const p = productMap.get(pid);
                    const bKey = `${customer.uid}_${pid}`;
                    return (
                      <div
                        key={pid}
                        className="inline-flex items-center gap-2 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)] pl-1.5 pr-2 py-1 text-xs"
                      >
                        {p?.images?.[0] && (
                          <img
                            src={p.images[0]}
                            alt={p.nameEn}
                            referrerPolicy="no-referrer"
                            className="w-6 h-6 rounded object-cover"
                          />
                        )}
                        <span className="max-w-[180px] truncate font-medium">
                          {p ? (lang === 'bn' ? p.nameBn : p.nameEn) : pid}
                        </span>
                        <button
                          type="button"
                          disabled={busyKey === bKey}
                          onClick={() => handleRemoveItem(customer, pid)}
                          aria-label="Remove item"
                          className="p-0.5 text-[var(--dhr-muted)] hover:text-red-600 cursor-pointer disabled:opacity-40"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
