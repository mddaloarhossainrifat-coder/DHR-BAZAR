import React, { useState } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { CartLottieAnim } from './Animations';
import { PipRobotCompanion } from './PipRobotCompanion';

export const CartDrawer: React.FC = () => {
  const {
    lang,
    cart,
    isCartOpen,
    setIsCartOpen,
    updateCartQty,
    removeFromCart,
    cartSubtotal,
    cartDiscount,
    appliedCoupon,
    applyCouponCode,
    removeCoupon,
    navigate,
    showToast,
    interactiveExperience,
  } = useStore();
  const t = useT(lang);
  const [couponInput, setCouponInput] = useState('');

  if (!isCartOpen) return null;

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const res = applyCouponCode(couponInput);
    showToast(lang === 'bn' ? res.messageBn : res.messageEn, res.ok ? 'success' : 'error');
    if (res.ok) setCouponInput('');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs"
        onClick={() => setIsCartOpen(false)}
      />
      <aside className="relative w-full max-w-md h-full bg-[var(--dhr-canvas)] border-l border-[var(--dhr-border)] flex flex-col z-10 shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--dhr-border)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CartLottieAnim className="w-6 h-6" label={t.cart.title} />
            <h2 className="font-display text-lg font-bold">{t.cart.title}</h2>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-[var(--dhr-surface)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Optional Pip Cart Companion Strip */}
        {interactiveExperience.pipEnabled && interactiveExperience.pageVisibility.cart && (
          <div className="px-5 py-2.5 bg-gradient-to-r from-[#F0F7FF] to-[#F8FAFC] border-b border-[var(--dhr-border)] flex items-center gap-3">
            <PipRobotCompanion
              expression={cart.length > 0 ? 'happy' : 'idle'}
              size="xs"
              autoCycle
              trackCursor={false}
            />
            <div className="text-xs leading-snug text-[#334155]">
              {cart.length > 0
                ? lang === 'bn'
                  ? 'দারুণ পছন্দ! দ্রুত ক্যাশ অন ডেলিভারিতে অর্ডার করতে চেকআউট করুন।'
                  : 'Great pick! Proceed to checkout for nationwide Cash on Delivery.'
                : lang === 'bn'
                ? 'আপনার পছন্দের পণ্য কার্টে যোগ করুন।'
                : 'Add your favorite items to your bag.'}
            </div>
          </div>
        )}

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-12">
              <div className="w-16 h-16 rounded-2xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] flex items-center justify-center">
                <CartLottieAnim className="w-10 h-10" label={t.cart.empty} />
              </div>
              <p className="text-base font-semibold">{t.cart.empty}</p>
              <p className="text-xs text-[var(--dhr-muted)] max-w-xs">{t.cart.emptyHint}</p>
              <button
                type="button"
                onClick={() => {
                  setIsCartOpen(false);
                  navigate('/shop');
                }}
                className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer"
              >
                {t.cart.continueShopping}
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.key}
                className="flex gap-3 p-3 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)]"
              >
                <img
                  src={item.image}
                  alt={lang === 'bn' ? item.nameBn : item.nameEn}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 rounded-lg object-cover bg-[var(--dhr-surface)] shrink-0"
                />
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold line-clamp-1">
                        {lang === 'bn' ? item.nameBn : item.nameEn}
                      </h3>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.key)}
                        aria-label={t.cart.remove}
                        className="text-[var(--dhr-muted)] hover:text-red-600 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[var(--dhr-muted)]">
                      {item.size && item.size !== 'Standard'
                        ? `${t.cart.size}: ${item.size} · `
                        : ''}
                      {t.cart.color}: {item.color}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <div className="inline-flex items-center border border-[var(--dhr-border)] rounded-lg bg-[var(--dhr-canvas)]">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.key, item.quantity - 1)}
                        className="w-8 h-8 flex items-center justify-center hover:bg-[var(--dhr-surface)] cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.key, item.quantity + 1)}
                        className="w-8 h-8 flex items-center justify-center hover:bg-[var(--dhr-surface)] cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-bold tabular-nums">
                      ৳{(item.unitPrice * item.quantity).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Totals */}
        {cart.length > 0 && (
          <div className="p-5 border-t border-[var(--dhr-border)] bg-[var(--dhr-surface)]/50 space-y-3">
            {!appliedCoupon ? (
              <form onSubmit={handleApplyCoupon} className="flex gap-2 min-w-0">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder={t.cart.couponPlaceholder}
                  className="flex-1 min-w-0 h-10 px-3 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-xs focus:outline-none focus:border-[var(--dhr-accent)]"
                />
                <button
                  type="submit"
                  className="px-3.5 sm:px-4 h-10 rounded-lg bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-xs font-semibold shrink-0 cursor-pointer"
                >
                  {t.cart.applyCoupon}
                </button>
              </form>
            ) : (
              <div className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                <span>
                  Coupon <strong>{appliedCoupon.code}</strong> (-৳{cartDiscount.toLocaleString()})
                </span>
                <button
                  type="button"
                  onClick={removeCoupon}
                  className="underline font-semibold cursor-pointer"
                >
                  {t.cart.removeCoupon}
                </button>
              </div>
            )}

            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[var(--dhr-muted)]">{t.cart.subtotal}</span>
                <span className="font-semibold tabular-nums">৳{cartSubtotal.toLocaleString()}</span>
              </div>
              {cartDiscount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>{t.cart.discount}</span>
                  <span className="font-semibold tabular-nums">-৳{cartDiscount.toLocaleString()}</span>
                </div>
              )}
              <p className="text-[11px] text-[var(--dhr-muted)]">{t.cart.insideDhakaNote}</p>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsCartOpen(false);
                navigate('/checkout');
              }}
              className="w-full h-12 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] font-semibold text-sm hover:opacity-95 transition-opacity cursor-pointer"
            >
              {t.cart.proceedCheckout}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
