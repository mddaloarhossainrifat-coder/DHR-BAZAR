import React, { useEffect, useState } from 'react';
import { CalendarClock, Lock, MapPin, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { STATUS_LABELS, useT } from '../i18n/translations';
import { lookupOrderTracking } from '../services/firestoreService';
import { TrackingLookup } from '../types';
import {
  BoxOpenAnim,
  DeliveryTruckAnim,
  OrderDeliveredAnim,
  OrderProgressTrack,
  SearchLottieAnim,
} from '../components/Animations';
import { TrackingStepIcon } from '../components/TrackingIcon';
import { Breadcrumbs } from '../components/Breadcrumbs';

export const OrderTrackingPage: React.FC = () => {
  const {
    lang,
    queryParams,
    settings,
    interactiveExperience,
    setPipLiveReaction,
    clearPipLiveReaction,
  } = useStore();
  const t = useT(lang);

  const [trackingId, setTrackingId] = useState(queryParams.get('id') || '');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<TrackingLookup | null>(null);
  const [trackBtnKey, setTrackBtnKey] = useState(0);

  useEffect(() => {
    return () => clearPipLiveReaction('tracking');
  }, [clearPipLiveReaction]);

  const performLookup = async (rawId: string) => {
    const cleanTrack = rawId.trim().toUpperCase();
    setErrorMsg('');
    setResult(null);
    if (!cleanTrack || cleanTrack.length < 4) {
      setErrorMsg(t.tracking.notFound);
      if (interactiveExperience.pipEnabled) {
        setPipLiveReaction({
          source: 'tracking',
          expression: 'cross',
          headMotion: 'shake',
          motionNonce: Date.now(),
          messageBn: 'সঠিক ট্র্যাকিং আইডি দিন (যেমন: TRK-123456)!',
          messageEn: 'Please enter a valid Tracking ID (e.g. TRK-123456)!',
          tone: 'error',
        });
      }
      return;
    }

    setLoading(true);
    if (interactiveExperience.pipEnabled) {
      setPipLiveReaction({
        source: 'tracking',
        expression: 'thinking',
        headMotion: 'rise',
        motionNonce: Date.now(),
        messageBn: 'অর্ডার তথ্য খুঁজে দেখছি...',
        messageEn: 'Looking up your parcel status...',
        tone: 'neutral',
      });
    }
    try {
      const found = await lookupOrderTracking(cleanTrack);
      if (!found) {
        setErrorMsg(t.tracking.notFound);
        if (interactiveExperience.pipEnabled) {
          setPipLiveReaction({
            source: 'tracking',
            expression: 'cross',
            headMotion: 'shake',
            motionNonce: Date.now(),
            messageBn: 'দুঃখিত! এই ট্র্যাকিং আইডিতে অর্ডার পাওয়া যায়নি।',
            messageEn: 'Tracking ID not found. Please check and retry!',
            tone: 'error',
          });
        }
      } else {
        setResult(found);
        if (interactiveExperience.pipEnabled) {
          if (found.status === 'Delivered') {
            setPipLiveReaction({
              source: 'tracking',
              expression: 'love',
              headMotion: 'rise',
              motionNonce: Date.now(),
              messageBn: 'অভিনন্দন! আপনার পার্সেল ডেলিভারি সম্পন্ন ♥',
              messageEn: 'Your parcel has been delivered ♥',
              tone: 'success',
            });
          } else if (found.status === 'Shipped to Courier') {
            setPipLiveReaction({
              source: 'tracking',
              expression: 'star',
              headMotion: 'rise',
              motionNonce: Date.now(),
              messageBn: 'পার্সেল কুরিয়ারে পৌঁছে গেছে ★',
              messageEn: 'Shipped! Parcel is with courier ★',
              tone: 'success',
            });
          } else if (found.status === 'Confirmed') {
            setPipLiveReaction({
              source: 'tracking',
              expression: 'happy',
              headMotion: 'nod',
              motionNonce: Date.now(),
              messageBn: 'আপনার অর্ডার কনফার্ম হয়েছে ✓',
              messageEn: 'Order confirmed & scheduled ✓',
              tone: 'success',
            });
          } else if (found.status === 'Cancelled' || found.status === 'Returned') {
            setPipLiveReaction({
              source: 'tracking',
              expression: 'worried',
              headMotion: 'none',
              motionNonce: Date.now(),
              messageBn: 'অর্ডারটি রিটার্ন বা বাতিল হয়েছে।',
              messageEn: 'This order was returned or cancelled.',
              tone: 'error',
            });
          } else {
            setPipLiveReaction({
              source: 'tracking',
              expression: 'thinking',
              headMotion: 'nod',
              motionNonce: Date.now(),
              messageBn: 'আপনার পার্সেল প্যাক ও প্রসেস হচ্ছে!',
              messageEn: 'Order received — preparing parcel!',
              tone: 'neutral',
            });
          }
        }
      }
    } catch {
      setErrorMsg(t.tracking.notFound);
      if (interactiveExperience.pipEnabled) {
        setPipLiveReaction({
          source: 'tracking',
          expression: 'cross',
          headMotion: 'shake',
          motionNonce: Date.now(),
          messageBn: 'তথ্য খুঁজতে সমস্যা হয়েছে — আবার চেষ্টা করুন!',
          messageEn: 'Lookup failed — please try again!',
          tone: 'error',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const paramId = queryParams.get('id');
    if (paramId && paramId.trim()) {
      setTrackingId(paramId);
      void performLookup(paramId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryParams]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackBtnKey((k) => k + 1);
    await performLookup(trackingId);
  };

  const getStatusLabel = (statusKey: string, customEn?: string, customBn?: string) => {
    if (lang === 'bn' && customBn) return customBn;
    if (lang === 'en' && customEn) return customEn;
    const tpl = settings.trackingStatuses?.find((s) => s.key === statusKey);
    if (tpl) return lang === 'bn' ? tpl.labelBn : tpl.labelEn;
    return STATUS_LABELS[statusKey]?.[lang] || statusKey;
  };

  const activeDestination = result
    ? lang === 'bn'
      ? result.destinationBn || result.destinationEn || result.division
      : result.destinationEn || result.destinationBn || result.division
    : '';

  return (
    <main className="max-w-3xl mx-auto px-4 md:px-6 py-8 md:py-12 space-y-6">
      <Breadcrumbs items={[{ label: t.nav.track }]} />
      <div className="space-y-2 text-center">
        <h1 className="font-display text-2xl md:text-3xl font-bold">{t.tracking.title}</h1>
        <p className="text-sm text-[var(--dhr-muted)] max-w-lg mx-auto">
          {t.tracking.subtitle}
        </p>
      </div>

      {/* Tracking ID Only Form */}
      <form
        onSubmit={handleTrack}
        className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 md:p-6 space-y-4"
      >
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold">
            {t.tracking.trackingIdLabel} *
          </label>
          <div className="flex flex-col sm:flex-row gap-3 min-w-0">
            <input
              type="text"
              required
              value={trackingId}
              onFocus={() => {
                if (interactiveExperience.pipEnabled && !result) {
                  setPipLiveReaction({
                    source: 'tracking',
                    expression: 'read',
                    gazeX: Math.max(-0.9, Math.min(0.9, (trackingId.length / 12) * 1.8 - 0.9)),
                    messageBn: 'আপনার TRK-... কোড লিখুন!',
                    messageEn: 'Enter your TRK-... code!',
                    tone: 'neutral',
                  });
                }
              }}
              onChange={(e) => {
                const v = e.target.value;
                setTrackingId(v);
                if (errorMsg) setErrorMsg('');
                if (interactiveExperience.pipEnabled) {
                  setPipLiveReaction({
                    source: 'tracking',
                    expression: 'read',
                    gazeX: Math.max(-0.9, Math.min(0.9, (v.length / 12) * 1.8 - 0.9)),
                    messageBn: v.trim()
                      ? `ট্র্যাকিং কোড পড়া হচ্ছে: ${v.trim().toUpperCase()}`
                      : 'আপনার TRK-... কোড লিখুন!',
                    messageEn: v.trim()
                      ? `Reading code: ${v.trim().toUpperCase()}`
                      : 'Enter your TRK-... code!',
                    tone: 'neutral',
                  });
                }
              }}
              placeholder={t.tracking.trackingIdPlaceholder}
              className="flex-1 min-w-0 h-12 px-4 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-sm font-mono-tabular uppercase focus:outline-none focus:border-[var(--dhr-accent)]"
            />
            <button
              type="submit"
              disabled={loading}
              onMouseEnter={() => {
                if (!loading && trackingId.trim().length >= 4 && interactiveExperience.pipEnabled) {
                  setPipLiveReaction({
                    source: 'tracking',
                    expression: 'star',
                    headMotion: 'rise',
                    messageBn: 'অর্ডার খুঁজতে ক্লিক করুন ★',
                    messageEn: 'Click to verify parcel status ★',
                    tone: 'success',
                  });
                }
              }}
              className="h-12 px-6 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50 cursor-pointer shrink-0"
            >
              <SearchLottieAnim
                className="w-5 h-5 shrink-0"
                inverted
                triggerKey={trackBtnKey}
                playOnClick={false}
                label={t.tracking.verifyBtn}
              />
              <span>{loading ? t.common.loading : t.tracking.verifyBtn}</span>
            </button>
          </div>
        </div>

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
              <div className="text-sm font-bold text-[var(--dhr-accent)] inline-flex items-center gap-1.5">
                <TrackingStepIcon iconKey={result.iconKey} className="w-4 h-4" />
                <span>
                  {getStatusLabel(
                    result.status,
                    result.customStatusLabelEn,
                    result.customStatusLabelBn
                  )}
                </span>
              </div>
            </div>
          </div>

          {(result.status === 'Order Received' ||
            result.status === 'Confirmed' ||
            result.status === 'Packaging in Progress') && (
            <div className="p-4 rounded-xl bg-[var(--dhr-surface)]/75 border border-[var(--dhr-border)] flex items-center gap-3.5">
              <BoxOpenAnim
                className="w-12 h-12 shrink-0"
                label={getStatusLabel(
                  result.status,
                  result.customStatusLabelEn,
                  result.customStatusLabelBn
                )}
              />
              <div>
                <p className="text-sm font-semibold text-[var(--dhr-ink)]">
                  {getStatusLabel(
                    result.status,
                    result.customStatusLabelEn,
                    result.customStatusLabelBn
                  )}
                </p>
                <p className="text-xs text-[var(--dhr-muted)] mt-0.5">
                  {activeDestination
                    ? `${lang === 'bn' ? 'বর্তমান অবস্থান:' : 'Current Hub / Location:'} ${activeDestination}`
                    : lang === 'bn'
                    ? 'আপনার পার্সেলটি সযত্নে প্যাক ও যাচাই করা হচ্ছে।'
                    : 'Your parcel is being prepared and packed for dispatch.'}
                </p>
              </div>
            </div>
          )}

          {result.status === 'Shipped to Courier' && (
            <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/75 border border-[var(--dhr-border)] flex flex-col items-center gap-1">
              <DeliveryTruckAnim />
              {activeDestination && (
                <p className="text-xs font-semibold text-[var(--dhr-accent)] flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{activeDestination}</span>
                </p>
              )}
            </div>
          )}

          {result.status === 'Delivered' && (
            <OrderDeliveredAnim label={t.tracking.deliveredCelebration} />
          )}

          <div className="space-y-3">
            <h2 className="text-sm font-semibold">{t.tracking.timelineTitle}</h2>
            <OrderProgressTrack
              status={result.status}
              lang={lang}
              customLabelEn={result.customStatusLabelEn}
              customLabelBn={result.customStatusLabelBn}
              iconKey={result.iconKey}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[var(--dhr-border)] text-xs">
            <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/60">
              <div className="text-[var(--dhr-muted)] flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                <span>{t.tracking.divisionLabel}</span>
              </div>
              <div className="font-semibold mt-0.5">{activeDestination}</div>
            </div>
            <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/60">
              <div className="text-[var(--dhr-muted)]">{t.tracking.itemsLabel}</div>
              <div className="font-semibold tabular-nums mt-0.5">{result.itemCount}</div>
            </div>
            <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/60">
              <div className="text-[var(--dhr-muted)]">{t.cart.total}</div>
              <div className="font-semibold tabular-nums mt-0.5">
                ৳{result.total.toLocaleString()}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/60">
              <div className="text-[var(--dhr-muted)] flex items-center gap-1">
                {result.carrierName ? <Truck className="w-3 h-3" /> : <CalendarClock className="w-3 h-3" />}
                <span>{lang === 'bn' ? 'কুরিয়ার / সময়' : 'Courier / ETA'}</span>
              </div>
              <div className="font-semibold mt-0.5 truncate">
                {result.estimatedDelivery || result.carrierName || result.division}
              </div>
            </div>
          </div>

          {result.statusHistory && result.statusHistory.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-[var(--dhr-border)]">
              {[...result.statusHistory].reverse().map((step, i) => {
                const stepDest =
                  lang === 'bn'
                    ? step.destinationBn || step.destinationEn
                    : step.destinationEn || step.destinationBn;
                return (
                  <div
                    key={i}
                    className="flex items-start justify-between gap-4 text-xs py-2 border-b last:border-b-0 border-[var(--dhr-border)]/50"
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-lg bg-[var(--dhr-surface)] text-[var(--dhr-accent)] flex items-center justify-center shrink-0 mt-0.5">
                        <TrackingStepIcon iconKey={step.iconKey} className="w-3.5 h-3.5" />
                      </span>
                      <div>
                        <div className="font-semibold flex flex-wrap items-center gap-1.5">
                          <span>{getStatusLabel(step.status)}</span>
                          {stepDest && (
                            <span className="px-1.5 py-0.5 rounded bg-[var(--dhr-surface)] text-[10px] font-medium text-[var(--dhr-accent)]">
                              {stepDest}
                            </span>
                          )}
                        </div>
                        {(lang === 'bn' ? step.noteBn : step.noteEn) && (
                          <p className="text-[var(--dhr-muted)] mt-0.5">
                            {lang === 'bn' ? step.noteBn : step.noteEn}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="text-[var(--dhr-muted)] tabular-nums shrink-0">
                      {new Date(step.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </main>
  );
};
