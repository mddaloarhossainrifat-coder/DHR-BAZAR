import React, { useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { BagArrowAnim, BoxOpenAnim, CheckboxAnim, DeliveryTruckAnim, SearchLottieAnim } from '../components/Animations';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { OrderSuccessOverlay } from '../components/OrderSuccessOverlay';
import { PipRobotCompanion } from '../components/PipRobotCompanion';

const ORDER_SUCCESS_ANIM_KEY = 'dhr_order_success_anim_id';

export const OrderConfirmationPage: React.FC = () => {
  const { lang, lastConfirmedOrder, navigate, interactiveExperience } = useStore();
  const t = useT(lang);
  const [copied, setCopied] = useState(false);
  const [showSuccessOverlay, setShowSuccessOverlay] = useState<boolean>(() => {
    try {
      return Boolean(
        lastConfirmedOrder &&
          sessionStorage.getItem(ORDER_SUCCESS_ANIM_KEY) === lastConfirmedOrder.id
      );
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!lastConfirmedOrder) return;
    try {
      const pendingId = sessionStorage.getItem(ORDER_SUCCESS_ANIM_KEY);
      if (pendingId === lastConfirmedOrder.id) {
        setShowSuccessOverlay(true);
        sessionStorage.removeItem(ORDER_SUCCESS_ANIM_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [lastConfirmedOrder]);

  if (!lastConfirmedOrder) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="flex justify-center">
          <Breadcrumbs items={[{ label: t.confirmation.title }]} />
        </div>
        <BoxOpenAnim className="w-16 h-16 mx-auto" label="Order parcel box" />
        <h1 className="font-display text-2xl font-bold">{t.confirmation.title}</h1>
        <p className="text-sm text-[var(--dhr-muted)]">
          {lang === 'bn'
            ? 'আপনার অর্ডার ট্র্যাক করতে ট্র্যাকিং পৃষ্ঠায় যান।'
            : 'Visit the Order Tracking page anytime to check your shipment status.'}
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/track')}
            className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-sm font-semibold cursor-pointer"
          >
            {t.confirmation.trackNow}
          </button>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-5 py-2.5 rounded-xl border border-[var(--dhr-border)] text-sm font-semibold cursor-pointer"
          >
            {t.confirmation.continueShopping}
          </button>
        </div>
      </main>
    );
  }

  const order = lastConfirmedOrder;
  const trackingUrl = `${window.location.origin}/track?id=${encodeURIComponent(order.trackingId)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(order.trackingId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <main className="max-w-3xl mx-auto px-4 md:px-6 py-8 md:py-12 space-y-4">
      {showSuccessOverlay && (
        <OrderSuccessOverlay
          order={order}
          lang={lang}
          onClose={() => setShowSuccessOverlay(false)}
          onTrack={() => {
            setShowSuccessOverlay(false);
            navigate(`/track?id=${encodeURIComponent(order.trackingId)}`);
          }}
        />
      )}
      <Breadcrumbs items={[{ label: t.confirmation.title }]} />
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-6 md:p-8 space-y-6 text-center shadow-sm">
        <div className="flex flex-col items-center gap-3">
          {interactiveExperience.pipEnabled &&
          interactiveExperience.pageVisibility.orderConfirmation ? (
            <div className="flex flex-col items-center gap-2">
              <PipRobotCompanion
                expression="heart"
                antennaState="success"
                headMotion="rise"
                size="md"
                autoCycle={false}
                statusMessage={
                  lang === 'bn'
                    ? 'অর্ডার সফলভাবে কনফার্ম হয়েছে!'
                    : 'Your order is confirmed!'
                }
                statusTone="success"
              />
            </div>
          ) : (
            <>
              <DeliveryTruckAnim />
              <CheckboxAnim className="w-12 h-12" triggerKey={1} label={t.confirmation.title} />
            </>
          )}
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-2xl md:text-3xl font-bold text-[var(--dhr-ink)]">
            {t.confirmation.title}
          </h1>
          <p className="text-sm text-[var(--dhr-muted)] max-w-md mx-auto">
            {t.confirmation.subtitle}
          </p>
        </div>

        {/* Order ID & Tracking ID Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
          <div className="p-4 rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] flex items-center justify-between gap-3">
            <div>
              <div className="text-xs text-[var(--dhr-muted)]">{t.confirmation.orderId}</div>
              <div className="font-mono-tabular text-base font-bold mt-1">{order.id}</div>
            </div>
            <BoxOpenAnim className="w-10 h-10 shrink-0" label="Order parcel box" />
          </div>
          <div className="p-4 rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] flex items-center justify-between gap-2">
            <div>
              <div className="text-xs text-[var(--dhr-muted)]">{t.confirmation.trackingId}</div>
              <div className="font-mono-tabular text-base font-bold mt-1">{order.trackingId}</div>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-2 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--dhr-accent)] cursor-pointer"
            >
              {copied ? (
                <CheckboxAnim className="w-5 h-5 shrink-0" triggerKey={1} playOnClick={false} label={t.confirmation.copied} />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? t.confirmation.copied : t.confirmation.copyTracking}</span>
            </button>
          </div>
        </div>

        {/* Summary + QR */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center text-left pt-2 border-t border-[var(--dhr-border)]">
          <div className="sm:col-span-8 space-y-2 text-sm">
            <div className="font-semibold">
              {order.customerName} · <span className="tabular-nums">{order.phone}</span>
            </div>
            <p className="text-xs text-[var(--dhr-muted)]">
              {order.detailedAddress}, {order.area}, {order.upazila}, {order.district},{' '}
              {order.division}
            </p>
            <div className="pt-2 flex items-center justify-between text-sm font-bold tabular-nums">
              <span>{t.confirmation.codDue}</span>
              <span className="text-lg text-[var(--dhr-accent)]">৳{order.total.toLocaleString()}</span>
            </div>
          </div>

          <div className="sm:col-span-4 flex flex-col items-center justify-center p-3 rounded-xl bg-white border border-[var(--dhr-border)] text-center space-y-1.5">
            <QRCodeSVG value={trackingUrl} size={92} level="M" />
            <span className="text-[10px] text-[#6B5E52] leading-tight">{t.confirmation.qrHint}</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <button
            type="button"
            onClick={() => navigate(`/track?id=${encodeURIComponent(order.trackingId)}`)}
            className="px-6 py-3 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <SearchLottieAnim className="w-5 h-5 shrink-0" inverted playOnClick={false} label={t.confirmation.trackNow} />
            <span>{t.confirmation.trackNow}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-6 py-3 rounded-xl border border-[var(--dhr-border)] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[var(--dhr-surface)] cursor-pointer"
          >
            <BagArrowAnim className="w-5 h-5 shrink-0" playOnClick={false} label={t.confirmation.continueShopping} />
            <span>{t.confirmation.continueShopping}</span>
          </button>
        </div>
      </div>
    </main>
  );
};
