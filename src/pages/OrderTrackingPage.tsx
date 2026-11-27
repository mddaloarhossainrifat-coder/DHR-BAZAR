import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { STATUS_LABELS, useT } from '../i18n/translations';
import { lookupOrderTracking } from '../services/firestoreService';
import { TrackingLookup } from '../types';
import { BoxOpenAnim, DeliveryTruckAnim, OrderDeliveredAnim, OrderProgressTrack, SearchLottieAnim } from '../components/Animations';

export const OrderTrackingPage: React.FC = () => {
  const { lang, queryParams } = useStore();
  const t = useT(lang);

  const [trackingId, setTrackingId] = useState(queryParams.get('id') || '');
  const [phoneLast4, setPhoneLast4] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<TrackingLookup | null>(null);
  const [trackBtnKey, setTrackBtnKey] = useState(0);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackBtnKey((k) => k + 1);
    setErrorMsg('');
    setResult(null);

    const cleanTrack = trackingId.trim().toUpperCase();
    const cleanLast4 = phoneLast4.replace(/[^0-9]/g, '');
    if (!cleanTrack || cleanLast4.length !== 4) {
      setErrorMsg(t.tracking.notFound);
      return;
    }

    setLoading(true);
    try {
      const found = await lookupOrderTracking(cleanTrack, cleanLast4);
      if (!found) {
        setErrorMsg(t.tracking.notFound);
      } else {
        setResult(found);
      }
    } catch {
      setErrorMsg(t.tracking.notFound);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="max-w-3xl mx-auto px-4 md:px-6 py-8 md:py-12 space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="font-display text-2xl md:text-3xl font-bold">{t.tracking.title}</h1>
        <p className="text-sm text-[var(--dhr-muted)] max-w-lg mx-auto">{t.tracking.subtitle}</p>
      </div>

      {/* Verification Form */}
      <form
        onSubmit={handleTrack}
        className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 md:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold">{t.tracking.trackingIdLabel} *</label>
            <input
              type="text"
              required
              value={trackingId}
              onChange={(e) => setTrackingId(e.target.value)}
              placeholder={t.tracking.trackingIdPlaceholder}
              className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-sm font-mono-tabular uppercase focus:outline-none focus:border-[var(--dhr-accent)]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold">{t.tracking.phoneLast4Label} *</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              required
              value={phoneLast4}
              onChange={(e) => setPhoneLast4(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
              placeholder={t.tracking.phoneLast4Placeholder}
              className="w-full h-11 px-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-sm font-mono-tabular focus:outline-none focus:border-[var(--dhr-accent)]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full h-11 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50 cursor-pointer"
        >
          <SearchLottieAnim className="w-5 h-5 shrink-0" inverted triggerKey={trackBtnKey} playOnClick={false} label={t.tracking.verifyBtn} />
          <span>{loading ? t.common.loading : t.tracking.verifyBtn}</span>
        </button>

        <div className="flex items-center gap-2 text-xs text-[var(--dhr-muted)] pt-1">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>{t.tracking.privacyNote}</span>
        </div>
      </form>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 text-center">
          {errorMsg}
        </div>
      )}

      {/* Tracking Result */}
      {result && (
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 md:p-6 space-y-6 animate-pop-in">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--dhr-border)]">
            <div>
              <div className="text-xs text-[var(--dhr-muted)]">{t.tracking.trackingIdLabel}</div>
              <div className="font-mono-tabular text-lg font-bold">{result.trackingId}</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-[var(--dhr-muted)]">{t.common.status}</div>
              <div className="text-sm font-bold text-[var(--dhr-accent)]">
                {STATUS_LABELS[result.status][lang]}
              </div>
            </div>
          </div>

          {(result.status === 'Order Received' ||
            result.status === 'Confirmed' ||
            result.status === 'Packaging in Progress') && (
            <div className="p-4 rounded-xl bg-[var(--dhr-surface)]/75 border border-[var(--dhr-border)] flex items-center gap-3.5">
              <BoxOpenAnim className="w-12 h-12 shrink-0" label={STATUS_LABELS[result.status][lang]} />
              <div>
                <p className="text-sm font-semibold text-[var(--dhr-ink)]">
                  {STATUS_LABELS[result.status][lang]}
                </p>
                <p className="text-xs text-[var(--dhr-muted)] mt-0.5">
                  {lang === 'bn'
                    ? 'আপনার পার্সেলটি সযত্নে প্যাক ও যাচাই করা হচ্ছে।'
                    : 'Your winter parcel is being prepared and packed for dispatch.'}
                </p>
              </div>
            </div>
          )}

          {result.status === 'Shipped to Courier' && (
            <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/75 border border-[var(--dhr-border)] flex justify-center">
              <DeliveryTruckAnim />
            </div>
          )}

          {result.status === 'Delivered' && (
            <OrderDeliveredAnim label={t.tracking.deliveredCelebration} />
          )}

          <div className="space-y-3">
            <h2 className="text-sm font-semibold">{t.tracking.timelineTitle}</h2>
            <OrderProgressTrack status={result.status} lang={lang} />
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[var(--dhr-border)] text-xs">
            <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/60">
              <div className="text-[var(--dhr-muted)]">{t.tracking.divisionLabel}</div>
              <div className="font-semibold mt-0.5">{result.division}</div>
            </div>
            <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/60">
              <div className="text-[var(--dhr-muted)]">{t.tracking.itemsLabel}</div>
              <div className="font-semibold tabular-nums mt-0.5">{result.itemCount}</div>
            </div>
            <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/60">
              <div className="text-[var(--dhr-muted)]">{t.cart.total}</div>
              <div className="font-semibold tabular-nums mt-0.5">৳{result.total.toLocaleString()}</div>
            </div>
          </div>

          {result.statusHistory && result.statusHistory.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[var(--dhr-border)]">
              {[...result.statusHistory].reverse().map((step, i) => (
                <div key={i} className="flex items-start justify-between gap-4 text-xs py-1.5">
                  <div>
                    <span className="font-semibold">{STATUS_LABELS[step.status][lang]}</span>
                    {(lang === 'bn' ? step.noteBn : step.noteEn) && (
                      <p className="text-[var(--dhr-muted)]">
                        {lang === 'bn' ? step.noteBn : step.noteEn}
                      </p>
                    )}
                  </div>
                  <span className="text-[var(--dhr-muted)] tabular-nums shrink-0">
                    {new Date(step.timestamp).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
};
