import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Bike,
  CalendarClock,
  CheckCircle2,
  Lock,
  MapPin,
  MessageSquareText,
  Package,
  Phone,
  Smartphone,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import {
  disableOrderPushSubscriptionClient,
  lookupOrderTracking,
  saveOrderPushSubscriptionClient,
  subscribeCustomOrderStatuses,
  subscribeTrackingLookup,
  toEpochMs,
} from '../services/firestoreService';
import { CustomOrderStatus, TrackingLookup } from '../types';
import {
  isCancelledStatus,
  isTerminalDeliveredStatus,
  resolveHistoryStepMeta,
  resolveOrderStatusMeta,
} from '../data/orderStatuses';
import {
  detectPushEnvironment,
  fetchServerPushConfig,
  getLocalOrderSubActive,
  getOrCreatePushDeviceId,
  PushEnvironmentInfo,
  setLocalOrderSubActive,
  subscribeBrowserToWebPush,
} from '../utils/webPushClient';
import {
  DeliveryTruckAnim,
  OrderDeliveredAnim,
  SearchLottieAnim,
} from '../components/Animations';
import { BrandLogo } from '../components/BrandLogo';
import { TrackingStepIcon } from '../components/TrackingIcon';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { ActionButtonLoader, InlineLoader } from '../components/BrandedLoader';

interface OrderTrackingPageProps {
  tokenParam?: string;
}

function formatDateTime(val: unknown, lang: 'en' | 'bn'): { date: string; time: string } {
  const ms = toEpochMs(val);
  if (!ms) return { date: '—', time: '' };
  const d = new Date(ms);
  return {
    date: d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }),
    time: d.toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}

export const OrderTrackingPage: React.FC<OrderTrackingPageProps> = ({ tokenParam }) => {
  const { lang, queryParams, settings } = useStore();
  const t = useT(lang);

  const initialKey = (tokenParam || queryParams.get('id') || '').trim();
  const [trackingInput, setTrackingInput] = useState(tokenParam ? '' : initialKey);
  const [activeLookupKey, setActiveLookupKey] = useState(initialKey);
  const [loading, setLoading] = useState(Boolean(initialKey));
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<TrackingLookup | null>(null);
  const [trackBtnKey, setTrackBtnKey] = useState(0);
  const [customStatuses, setCustomStatuses] = useState<CustomOrderStatus[]>([]);

  // Web Push UI State
  const [pushEnv, setPushEnv] = useState<PushEnvironmentInfo>(() => detectPushEnvironment());
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  const unsubDocRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const unsub = subscribeCustomOrderStatuses(setCustomStatuses);
    return () => unsub();
  }, []);

  const attachLiveListener = (resolvedKey: string) => {
    if (unsubDocRef.current) {
      unsubDocRef.current();
      unsubDocRef.current = null;
    }
    unsubDocRef.current = subscribeTrackingLookup(
      resolvedKey,
      (docData) => {
        if (docData) {
          setResult(docData);
          setErrorMsg('');
        }
      },
      () => {
        // Ignore transient offline listener warnings; last known state stays visible
      }
    );
  };

  useEffect(() => {
    return () => {
      if (unsubDocRef.current) {
        unsubDocRef.current();
      }
    };
  }, []);

  const performLookup = async (rawKey: string) => {
    const clean = rawKey.trim();
    setErrorMsg('');
    if (!clean || clean.length < 4) {
      setResult(null);
      setErrorMsg(t.tracking.notFound);
      return;
    }

    setLoading(true);
    try {
      const found = await lookupOrderTracking(clean);
      if (!found) {
        setResult(null);
        setErrorMsg(t.tracking.notFound);
        return;
      }
      setResult(found);
      setActiveLookupKey(found.lookupKey);
      attachLiveListener(found.lookupKey);
    } catch {
      setResult(null);
      setErrorMsg(t.tracking.notFound);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const nextKey = (tokenParam || queryParams.get('id') || '').trim();
    if (nextKey) {
      if (!tokenParam) setTrackingInput(nextKey);
      void performLookup(nextKey);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenParam, queryParams]);

  // Sync local push subscription state whenever the tracked order changes
  useEffect(() => {
    setPushEnv(detectPushEnvironment());
    setPushFeedback(null);
    if (result?.trackingToken) {
      setPushSubscribed(getLocalOrderSubActive(result.trackingToken));
    } else {
      setPushSubscribed(false);
    }
  }, [result?.trackingToken]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackBtnKey((k) => k + 1);
    await performLookup(trackingInput);
  };

  const handleAllowNotifications = async () => {
    if (!result?.trackingToken) {
      setPushFeedback({
        type: 'info',
        text:
          lang === 'bn'
            ? 'এই পুরনো অর্ডারে এখনো সিকিউর ট্র্যাকিং টোকেন তৈরি হয়নি। অ্যাডমিনকে ইউনিক লিংক জেনারেট করতে বলুন।'
            : 'This legacy order does not have a secure tracking link token yet.',
      });
      return;
    }
    setPushBusy(true);
    setPushFeedback(null);
    try {
      const config = await fetchServerPushConfig();
      if (!config.pushConfigured || !config.vapidPublicKey) {
        setPushFeedback({
          type: 'info',
          text:
            lang === 'bn'
              ? 'লাইভ পুশ নোটিফিকেশন সার্ভিস এখনো সার্ভারে চালু করা হয়নি (VAPID key সেট করা নেই)। তবে এই পেজটি রিয়েল-টাইমে আপডেট হতে থাকবে।'
              : 'Live Web Push keys are not configured on the server yet, but this page continues updating in real time.',
        });
        return;
      }

      const sub = await subscribeBrowserToWebPush(config.vapidPublicKey);
      const deviceId = getOrCreatePushDeviceId();
      await saveOrderPushSubscriptionClient({
        orderId: result.orderId,
        trackingId: result.trackingId,
        trackingToken: result.trackingToken,
        deviceId,
        endpoint: sub.endpoint,
        p256dh: sub.p256dh,
        auth: sub.auth,
        platform: sub.platform,
        userAgent: sub.userAgent,
      });

      setLocalOrderSubActive(result.trackingToken, true);
      setPushSubscribed(true);
      setPushEnv(detectPushEnvironment());
      setPushFeedback({
        type: 'success',
        text:
          lang === 'bn'
            ? 'সফলভাবে চালু হয়েছে! আপনার অর্ডারের প্রতিটি আপডেট এই ডিভাইসে সরাসরি পৌঁছে যাবে।'
            : 'Notifications enabled! You will receive live updates for this order on this device.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setPushEnv(detectPushEnvironment());
      if (msg === 'PERMISSION_DENIED') {
        setPushFeedback({
          type: 'error',
          text:
            lang === 'bn'
              ? 'ব্রাউজার নোটিফিকেশন ব্লক করা আছে। ব্রাউজার সেটিংস (Site Settings → Notifications) থেকে Allow করে পুনরায় চেষ্টা করুন।'
              : 'Notifications are blocked by your browser. Enable them in Site Settings → Notifications and try again.',
        });
      } else if (msg === 'PERMISSION_DISMISSED') {
        setPushFeedback({
          type: 'info',
          text:
            lang === 'bn'
              ? 'নোটিফিকেশন অনুমতি দেওয়া হয়নি। প্রয়োজনে আবার চেষ্টা করুন।'
              : 'Notification permission prompt was dismissed. You can try again anytime.',
        });
      } else {
        setPushFeedback({
          type: 'error',
          text:
            lang === 'bn'
              ? 'নোটিফিকেশন চালু করতে সমস্যা হয়েছে। অনুগ্রহ করে পরে আবার চেষ্টা করুন।'
              : 'Unable to enable notifications right now. Please try again later.',
        });
      }
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisableNotifications = async () => {
    if (!result?.trackingToken) return;
    setPushBusy(true);
    setPushFeedback(null);
    try {
      const deviceId = getOrCreatePushDeviceId();
      await disableOrderPushSubscriptionClient(result.trackingToken, deviceId);
      setLocalOrderSubActive(result.trackingToken, false);
      setPushSubscribed(false);
      setPushFeedback({
        type: 'info',
        text:
          lang === 'bn'
            ? 'এই অর্ডারের নোটিফিকেশন বন্ধ করা হয়েছে।'
            : 'Notifications disabled for this order on this device.',
      });
    } catch {
      setLocalOrderSubActive(result.trackingToken, false);
      setPushSubscribed(false);
    } finally {
      setPushBusy(false);
    }
  };

  const currentMeta = useMemo(() => {
    if (!result) return null;
    return resolveOrderStatusMeta(result.status, customStatuses, {
      labelEn: result.customStatusLabelEn,
      labelBn: result.customStatusLabelBn,
      descriptionEn: result.statusDescriptionEn,
      descriptionBn: result.statusDescriptionBn,
      color: result.statusColor,
      iconKey: result.iconKey,
    });
  }, [result, customStatuses]);

  const activeDestination = result
    ? lang === 'bn'
      ? result.destinationBn || result.destinationEn || result.division
      : result.destinationEn || result.destinationBn || result.division
    : '';

  const orderDateParts = result
    ? formatDateTime(result.orderDateIso || result.createdAt, lang)
    : { date: '—', time: '' };

  return (
    <main className="max-w-3xl xl:max-w-4xl mx-auto px-4 md:px-6 py-8 md:py-12 space-y-6">
      <Breadcrumbs items={[{ label: t.nav.track }]} />

      {/* Branded Header */}
      <div className="space-y-3 text-center">
        <div className="flex justify-center">
          <BrandLogo
            lang={lang}
            storeNameEn={settings.website.storeNameEn}
            storeNameBn={settings.website.storeNameBn}
            logoSettings={settings.logo}
            size="md"
          />
        </div>
        <h1 className="font-display text-2xl md:text-3xl font-bold">{t.tracking.title}</h1>
        <p className="text-sm text-[var(--dhr-muted)] max-w-lg mx-auto">
          {tokenParam
            ? lang === 'bn'
              ? 'আপনার অর্ডারের রিয়েল-টাইম আপডেট স্বয়ংক্রিয়ভাবে এখানে প্রদর্শিত হবে।'
              : 'Live real-time order updates appear automatically without refreshing.'
            : t.tracking.subtitle}
        </p>
      </div>

      {/* Manual Lookup Form (hidden when opening direct unique token link unless not found) */}
      {(!tokenParam || errorMsg) && (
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
                value={trackingInput}
                onChange={(e) => {
                  setTrackingInput(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder={t.tracking.trackingIdPlaceholder}
                className="flex-1 min-w-0 h-12 px-4 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-sm font-mono-tabular uppercase focus:outline-none focus:border-[var(--dhr-accent)]"
              />
              <button
                type="submit"
                disabled={loading}
                className="h-12 px-6 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50 cursor-pointer shrink-0"
              >
                {loading ? (
                  <ActionButtonLoader inverted label={t.common.loading} />
                ) : (
                  <>
                    <SearchLottieAnim
                      className="w-5 h-5 shrink-0"
                      inverted
                      triggerKey={trackBtnKey}
                      playOnClick={false}
                      label={t.tracking.verifyBtn}
                    />
                    <span>{t.tracking.verifyBtn}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-[var(--dhr-muted)] pt-1">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>{t.tracking.privacyNote}</span>
          </div>
        </form>
      )}

      {loading && (
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-6">
          <InlineLoader
            size="md"
            label={lang === 'bn' ? 'লাইভ অর্ডার তথ্য লোড হচ্ছে...' : 'Loading live order status...'}
          />
        </div>
      )}

      {errorMsg && !loading && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 text-center">
          {errorMsg}
        </div>
      )}

      {/* Tracking Result */}
      {result && currentMeta && !loading && (
        <div className="space-y-5 animate-pop-in">
          {/* Status Hero Card */}
          <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 md:p-6 space-y-5 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[var(--dhr-border)]">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[11px] text-[var(--dhr-muted)]">
                  <span>{lang === 'bn' ? 'অর্ডার নম্বর' : 'Order Number'}</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>{lang === 'bn' ? 'লাইভ' : 'LIVE'}</span>
                  </span>
                </div>
                <div className="font-mono-tabular text-lg font-bold">#{result.orderId}</div>
                <div className="text-xs text-[var(--dhr-muted)] font-mono-tabular">
                  {t.tracking.trackingIdLabel}: <strong className="text-[var(--dhr-ink)]">{result.trackingId}</strong>
                </div>
              </div>

              {/* Highlighted Status Pill (exact matching color from Admin!) */}
              <div className="sm:text-right space-y-1">
                <div className="text-[11px] text-[var(--dhr-muted)]">{t.common.status}</div>
                <div
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-sm font-bold"
                  style={{
                    backgroundColor: currentMeta.bgColor,
                    borderColor: currentMeta.borderColor,
                    color: currentMeta.textColor,
                  }}
                >
                  <TrackingStepIcon iconKey={currentMeta.iconKey} className="w-4 h-4 shrink-0" />
                  <span>{lang === 'bn' ? currentMeta.labelBn : currentMeta.labelEn}</span>
                </div>
              </div>
            </div>

            {/* Active Status Description */}
            {(currentMeta.descriptionBn || currentMeta.descriptionEn) && (
              <p className="text-sm text-[var(--dhr-ink)] leading-relaxed">
                {lang === 'bn'
                  ? currentMeta.descriptionBn || currentMeta.descriptionEn
                  : currentMeta.descriptionEn || currentMeta.descriptionBn}
              </p>
            )}

            {/* Expressive Contextual Visual */}
            {(result.status === 'Shipped' ||
              result.status === 'Shipped to Courier' ||
              result.status === 'Out for Delivery' ||
              result.status === 'In Transit') && (
              <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/75 border border-[var(--dhr-border)] flex flex-col items-center gap-1">
                <DeliveryTruckAnim />
                {activeDestination && (
                  <p className="text-xs font-semibold flex items-center gap-1" style={{ color: currentMeta.textColor }}>
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{activeDestination}</span>
                  </p>
                )}
              </div>
            )}

            {isTerminalDeliveredStatus(result.status) && (
              <OrderDeliveredAnim label={t.tracking.deliveredCelebration} />
            )}

            {isCancelledStatus(result.status) && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {lang === 'bn'
                  ? 'এই অর্ডারটি বাতিল করা হয়েছে। কোনো প্রশ্ন থাকলে আমাদের সাথে যোগাযোগ করুন।'
                  : 'This order has been cancelled. Please contact support if you have any questions.'}
              </div>
            )}

            {/* Key Order Summary Grid (Zero Customer PII!) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2 border-t border-[var(--dhr-border)]">
              <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/60">
                <div className="text-[var(--dhr-muted)] flex items-center gap-1">
                  <CalendarClock className="w-3 h-3" />
                  <span>{lang === 'bn' ? 'অর্ডারের তারিখ' : 'Order Date'}</span>
                </div>
                <div className="font-semibold mt-0.5">{orderDateParts.date}</div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/60">
                <div className="text-[var(--dhr-muted)] flex items-center gap-1">
                  <Truck className="w-3 h-3" />
                  <span>{lang === 'bn' ? 'সম্ভাব্য ডেলিভারি' : 'Est. Delivery'}</span>
                </div>
                <div className="font-semibold mt-0.5 truncate">
                  {result.estimatedDelivery || result.carrierName || (lang === 'bn' ? 'শীঘ্রই জানানো হবে' : 'To be confirmed')}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/60">
                <div className="text-[var(--dhr-muted)] flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  <span>{lang === 'bn' ? 'ডেলিভারি এলাকা' : 'Delivery Area'}</span>
                </div>
                <div className="font-semibold mt-0.5 truncate">
                  {result.deliveryAreaSummary || result.division}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/60">
                <div className="text-[var(--dhr-muted)]">{t.cart.total} (COD)</div>
                <div className="font-bold tabular-nums mt-0.5 text-[var(--dhr-ink)]">
                  ৳{Number(result.total || 0).toLocaleString()} ({result.itemCount} {lang === 'bn' ? 'টি' : 'items'})
                </div>
              </div>
            </div>
          </div>

          {/* Custom Admin Message Card */}
          {result.customMessage && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <MessageSquareText className="w-4 h-4" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-bold text-amber-900">
                  {lang === 'bn' ? 'DHR Bazar থেকে বিশেষ বার্তা' : 'Message from DHR Bazar'}
                </div>
                <p className="text-sm text-amber-950 leading-relaxed break-words">
                  {result.customMessage}
                </p>
              </div>
            </div>
          )}

          {/* Rider Information Card (with click-to-call tel:) */}
          {(result.riderName || result.riderPhone || result.riderNote) && (
            <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 md:p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <Bike className="w-5 h-5" />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    {lang === 'bn' ? 'ডেলিভারি রাইডারের তথ্য' : 'Delivery Rider'}
                  </div>
                  <div className="text-base font-bold text-[var(--dhr-ink)]">
                    {result.riderName || (lang === 'bn' ? 'নির্ধারিত রাইডার' : 'Assigned Rider')}
                  </div>
                  {result.riderPhone && (
                    <div className="text-xs font-mono-tabular text-[var(--dhr-muted)]">
                      {result.riderPhone}
                    </div>
                  )}
                  {result.riderNote && (
                    <p className="text-xs text-[var(--dhr-muted)] pt-0.5">{result.riderNote}</p>
                  )}
                </div>
              </div>

              {result.riderPhone && (
                <a
                  href={`tel:${result.riderPhone.replace(/[^\d+]/g, '')}`}
                  className="h-10 px-4 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-2 hover:bg-emerald-700 shrink-0"
                >
                  <Phone className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'রাইডারকে কল করুন' : 'Call Rider'}</span>
                </a>
              )}
            </div>
          )}

          {/* Web Push Notification Permission Card */}
          <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 md:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                    pushSubscribed
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-violet-50 border-violet-200 text-violet-700'
                  }`}
                >
                  {pushSubscribed ? <Bell className="w-5 h-5" /> : <Smartphone className="w-5 h-5" />}
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-[var(--dhr-ink)]">
                    {pushSubscribed
                      ? lang === 'bn'
                        ? 'নোটিফিকেশন চালু আছে'
                        : 'Order Notifications Enabled'
                      : lang === 'bn'
                      ? 'লাইভ পুশ নোটিফিকেশন'
                      : 'Live Push Notifications'}
                  </div>
                  <p className="text-xs text-[var(--dhr-muted)] leading-relaxed">
                    আপনার অর্ডারের প্রতিটি আপডেট সরাসরি মোবাইল বা কম্পিউটারে পেতে নোটিফিকেশন চালু করুন।
                  </p>
                </div>
              </div>

              {pushSubscribed ? (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={() => void handleDisableNotifications()}
                  className="h-10 px-4 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[var(--dhr-surface)] disabled:opacity-50 cursor-pointer shrink-0"
                >
                  <BellOff className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'বন্ধ করুন' : 'Disable'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={pushBusy || !pushEnv.supported || !result.trackingToken}
                  onClick={() => void handleAllowNotifications()}
                  className="h-10 px-4 rounded-xl bg-violet-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-violet-700 disabled:opacity-50 cursor-pointer shrink-0"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>
                    {pushBusy
                      ? lang === 'bn'
                        ? 'চালু হচ্ছে...'
                        : 'Enabling...'
                      : 'Allow Notifications'}
                  </span>
                </button>
              )}
            </div>

            {pushEnv.reasonCode === 'ios_safari_tab' && (
              <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-[11px] text-sky-900">
                iPhone/iPad Safari-তে নোটিফিকেশন পেতে নিচের <strong>Share</strong> বাটনে চাপ দিয়ে <strong>Add to Home Screen</strong> নির্বাচন করুন এবং হোম স্ক্রিন অ্যাপ থেকে এই লিংকটি খুলুন।
              </div>
            )}

            {pushEnv.reasonCode === 'denied' && !pushSubscribed && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-[11px] text-red-800">
                আপনার ব্রাউজারে নোটিফিকেশন ব্লক করা আছে। ব্রাউজার সেটিংস (Site Settings → Notifications → Allow) থেকে অনুমতি দিয়ে পেজটি রিফ্রেশ করুন।
              </div>
            )}

            {pushEnv.reasonCode === 'no_api' && (
              <div className="p-2.5 rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] text-[11px] text-[var(--dhr-muted)]">
                এই ব্রাউজারটি Web Push নোটিফিকেশন সমর্থন করে না। তবে এই পেজটি খোলা রাখলে প্রতিটি আপডেট রিয়েল-টাইমে দেখাবে।
              </div>
            )}

            {pushFeedback && (
              <div
                className={`p-2.5 rounded-xl border text-[11px] font-medium ${
                  pushFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : pushFeedback.type === 'error'
                    ? 'bg-red-50 border-red-200 text-red-800'
                    : 'bg-sky-50 border-sky-200 text-sky-900'
                }`}
              >
                {pushFeedback.text}
              </div>
            )}
          </div>

          {/* Product Summary Cards (Non-sensitive) */}
          {result.itemsSummary && result.itemsSummary.length > 0 && (
            <section className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 md:p-5 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--dhr-muted)] flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5" />
                <span>
                  {lang === 'bn' ? 'অর্ডারকৃত পণ্যসমূহ' : 'Ordered Items'} ({result.itemCount})
                </span>
              </h2>
              <div className="divide-y divide-[var(--dhr-border)]">
                {result.itemsSummary.map((item, idx) => (
                  <div
                    key={`${item.productId}-${idx}`}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center gap-3 text-xs"
                  >
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={lang === 'bn' ? item.nameBn : item.nameEn}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-xl object-cover border border-[var(--dhr-border)] shrink-0 bg-[var(--dhr-surface)]"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] flex items-center justify-center shrink-0">
                        <Package className="w-5 h-5 text-[var(--dhr-muted)]" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="font-bold truncate">
                        {lang === 'bn' ? item.nameBn || item.nameEn : item.nameEn}
                      </div>
                      <div className="text-[var(--dhr-muted)]">
                        {item.size} · {item.color} · {lang === 'bn' ? 'পরিমাণ' : 'Qty'}: {item.quantity}
                      </div>
                    </div>
                    <div className="font-bold tabular-nums shrink-0">
                      ৳{(item.unitPrice * item.quantity).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Professional Vertical Order Timeline */}
          <section className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 md:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">{t.tracking.timelineTitle}</h2>
              <span className="text-[11px] text-[var(--dhr-muted)] tabular-nums">
                {result.statusHistory?.length || 0} {lang === 'bn' ? 'টি আপডেট' : 'updates'}
              </span>
            </div>

            {result.statusHistory && result.statusHistory.length > 0 ? (
              <div className="space-y-4 pl-2">
                {[...result.statusHistory].reverse().map((step, idx) => {
                  const meta = resolveHistoryStepMeta(step, customStatuses);
                  const stepDest =
                    lang === 'bn'
                      ? step.destinationBn || step.destinationEn
                      : step.destinationEn || step.destinationBn;
                  const dt = formatDateTime(step.timestamp, lang);
                  const isLatest = idx === 0;

                  return (
                    <div
                      key={`${step.timestamp}-${idx}`}
                      className="relative pl-8 pb-4 border-l-2 last:border-l-transparent last:pb-0"
                      style={{ borderLeftColor: isLatest ? meta.color : 'var(--dhr-border)' }}
                    >
                      <span
                        className={`w-7 h-7 rounded-full absolute -left-[15px] top-0 flex items-center justify-center border-2 border-white shadow-sm ${
                          isLatest ? 'ring-4' : ''
                        }`}
                        style={{
                          backgroundColor: meta.color,
                          color: '#FFFFFF',
                          ...(isLatest ? { boxShadow: `0 0 0 4px ${meta.color}22` } : {}),
                        }}
                      >
                        <TrackingStepIcon iconKey={meta.iconKey} className="w-3.5 h-3.5" />
                      </span>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="text-sm font-bold"
                              style={{ color: isLatest ? meta.textColor : 'var(--dhr-ink)' }}
                            >
                              {lang === 'bn' ? meta.labelBn : meta.labelEn}
                            </span>
                            {isLatest && (
                              <span
                                className="px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1"
                                style={{
                                  backgroundColor: meta.bgColor,
                                  color: meta.textColor,
                                }}
                              >
                                <CheckCircle2 className="w-2.5 h-2.5" />
                                <span>{lang === 'bn' ? 'সর্বশেষ' : 'Current'}</span>
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--dhr-muted)] tabular-nums">
                            {dt.date} {dt.time ? `· ${dt.time}` : ''}
                          </div>
                        </div>

                        {(step.descriptionBn || step.descriptionEn || step.noteBn || step.noteEn) && (
                          <p className="text-xs text-[var(--dhr-muted)] leading-relaxed">
                            {lang === 'bn'
                              ? step.descriptionBn || step.noteBn || step.descriptionEn || step.noteEn
                              : step.descriptionEn || step.noteEn || step.descriptionBn || step.noteBn}
                          </p>
                        )}

                        {step.customMessage && (
                          <div className="text-xs p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
                            {step.customMessage}
                          </div>
                        )}

                        {stepDest && (
                          <div className="text-[11px] text-[var(--dhr-muted)] inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            <span>{stepDest}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-xs text-[var(--dhr-muted)] py-4 text-center">
                {lang === 'bn' ? 'কোনো আপডেট এখনো নেই।' : 'No timeline updates yet.'}
              </div>
            )}
          </section>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--dhr-muted)]">
            <Lock className="w-3 h-3" />
            <span>
              {activeLookupKey.length > 16
                ? lang === 'bn'
                  ? 'এটি আপনার অর্ডারের গোপন ও সুরক্ষিত ট্র্যাকিং লিংক।'
                  : 'Secured with a unique private tracking link token.'
                : t.tracking.privacyNote}
            </span>
          </div>
        </div>
      )}
    </main>
  );
};
