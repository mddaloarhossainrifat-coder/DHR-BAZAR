import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Bike,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Link2,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquarePlus,
  Package,
  Phone,
  Plus,
  Printer,
  Send,
  Share2,
  Truck,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { CustomOrderStatus, Language, Order, OrderStatus } from '../../types';
import {
  buildTrackingShareTemplates,
  buildTrackingUrl,
  ORDER_STATUS_CATALOG,
  ORDER_STATUS_CATEGORY_LABELS,
  OrderStatusCategory,
  OrderStatusDefinition,
  resolveHistoryStepMeta,
  resolveOrderStatusMeta,
} from '../../data/orderStatuses';
import {
  ensureOrderTrackingLinkAdmin,
  sendOrderCustomMessageAdmin,
  sendOrderPushNotificationAdmin,
  subscribeCustomOrderStatuses,
  toEpochMs,
  updateOrderRiderAdmin,
  updateOrderStatusAdmin,
} from '../../services/firestoreService';
import { TrackingStepIcon } from '../../components/TrackingIcon';
import { CustomStatusModal } from './CustomStatusModal';
import { OrderNotificationPanel } from './OrderNotificationPanel';

interface AdminOrderDetailsDrawerProps {
  order: Order;
  lang: Language;
  adminName?: string;
  onClose: () => void;
  onChangeStatus: (order: Order, nextStatus: OrderStatus) => Promise<void> | void;
  onPrintInvoice: (order: Order) => void;
  onEditOrder: (order: Order) => void;
  onOpenTrackingModal: (order: Order) => void;
  onCopyText: (value: string, label: string) => void;
  onToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

function formatFullDateTime(val: unknown, lang: Language): string {
  const ms = toEpochMs(val);
  if (!ms) return '—';
  return new Date(ms).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export const AdminOrderDetailsDrawer: React.FC<AdminOrderDetailsDrawerProps> = ({
  order,
  lang,
  adminName = 'Store Admin',
  onClose,
  onPrintInvoice,
  onEditOrder,
  onOpenTrackingModal,
  onCopyText,
  onToast,
}) => {
  const notify = (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    if (onToast) onToast(msg, type);
    else onCopyText(msg, type);
  };

  const [customStatuses, setCustomStatuses] = useState<CustomOrderStatus[]>([]);
  const [showAllStatuses, setShowAllStatuses] = useState(false);
  const [showCustomStatusModal, setShowCustomStatusModal] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);
  const [sendPushOnUpdate, setSendPushOnUpdate] = useState(false);

  // Custom Order Update Message
  const [customMessageInput, setCustomMessageInput] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);

  // Rider Info
  const [riderName, setRiderName] = useState(order.riderInfo?.name || '');
  const [riderPhone, setRiderPhone] = useState(order.riderInfo?.phone || '');
  const [riderNote, setRiderNote] = useState(order.riderInfo?.note || '');
  const [savingRider, setSavingRider] = useState(false);

  // Tracking Token (live state so legacy backfill updates immediately)
  const [liveToken, setLiveToken] = useState(order.trackingToken || '');
  const [generatingLink, setGeneratingLink] = useState(false);

  useEffect(() => {
    setRiderName(order.riderInfo?.name || '');
    setRiderPhone(order.riderInfo?.phone || '');
    setRiderNote(order.riderInfo?.note || '');
    setLiveToken(order.trackingToken || '');
  }, [order.id, order.trackingToken, order.riderInfo?.name, order.riderInfo?.phone, order.riderInfo?.note]);

  useEffect(() => {
    const unsub = subscribeCustomOrderStatuses(setCustomStatuses);
    return () => unsub();
  }, []);

  const currentMeta = useMemo(
    () =>
      resolveOrderStatusMeta(order.status, customStatuses, {
        labelEn: order.customStatusLabelEn,
        labelBn: order.customStatusLabelBn,
        descriptionEn: order.statusDescriptionEn,
        descriptionBn: order.statusDescriptionBn,
        color: order.statusColor,
        iconKey: order.iconKey,
      }),
    [
      order.status,
      order.customStatusLabelEn,
      order.customStatusLabelBn,
      order.statusDescriptionEn,
      order.statusDescriptionBn,
      order.statusColor,
      order.iconKey,
      customStatuses,
    ]
  );

  const digitsPhone = (order.phone || '').replace(/\D/g, '');
  const waNumber = digitsPhone.startsWith('880')
    ? digitsPhone
    : digitsPhone.startsWith('0')
    ? `88${digitsPhone}`
    : digitsPhone;

  const activeTrackingUrl = liveToken
    ? buildTrackingUrl(liveToken)
    : `${typeof window !== 'undefined' ? window.location.origin : 'https://dhr-bazar.vercel.app'}/track?id=${encodeURIComponent(order.trackingId)}`;

  const shareTemplates = useMemo(
    () => buildTrackingShareTemplates(order, activeTrackingUrl),
    [order, activeTrackingUrl]
  );

  const fullAddressParts = [
    order.detailedAddress,
    order.area,
    order.ward ? (lang === 'bn' ? `ওয়ার্ড ${order.ward}` : `Ward ${order.ward}`) : '',
    order.unionOrMunicipality,
    order.upazila
      ? `${order.upazila}${
          order.upazilaType === 'thana' ? (lang === 'bn' ? ' (থানা)' : ' (Thana)') : ''
        }`
      : '',
    order.district,
    order.division,
    order.postalCode ? `PC ${order.postalCode}` : '',
    order.country || 'Bangladesh',
  ].filter(Boolean);

  const handleApplyStatus = async (params: {
    key: OrderStatus;
    labelEn: string;
    labelBn: string;
    descriptionEn?: string;
    descriptionBn?: string;
    color: string;
    iconKey: Order['iconKey'];
    defaultHubEn?: string;
    defaultHubBn?: string;
  }) => {
    if (updatingStatus) return;
    setUpdatingStatus(params.key);
    try {
      const attachedMsg = customMessageInput.trim();
      await updateOrderStatusAdmin(order, params.key, {
        customStatusLabelEn: params.labelEn,
        customStatusLabelBn: params.labelBn,
        statusColor: params.color,
        statusDescriptionEn: params.descriptionEn || '',
        statusDescriptionBn: params.descriptionBn || params.descriptionEn || '',
        iconKey: params.iconKey,
        destinationEn: params.defaultHubEn || order.destinationEn,
        destinationBn: params.defaultHubBn || order.destinationBn,
        customMessage: attachedMsg || undefined,
        updatedBy: adminName,
      });

      if (attachedMsg) setCustomMessageInput('');
      notify(
        lang === 'bn'
          ? `অর্ডার #${order.id} আপডেট হয়েছে: ${params.labelBn || params.labelEn}`
          : `Order #${order.id} updated to ${params.labelEn}`,
        'success'
      );

      if (sendPushOnUpdate) {
        try {
          const pushRes = await sendOrderPushNotificationAdmin({
            orderId: order.id,
            trackingId: order.trackingId,
            trackingToken: liveToken || order.trackingToken,
            title: `Order #${order.id} — ${params.labelBn || params.labelEn}`,
            message:
              attachedMsg ||
              params.descriptionBn ||
              params.descriptionEn ||
              `Your order status is now ${params.labelEn}.`,
            eventId: `status_${params.key}_${Date.now()}`,
          });
          if (!pushRes.configured) {
            notify(
              lang === 'bn'
                ? 'স্ট্যাটাস সেভ হয়েছে, তবে Push কনফিগার করা হয়নি (VAPID key নেই)।'
                : 'Status saved, but Push is not configured yet (VAPID keys missing).',
              'info'
            );
          } else if (pushRes.sentCount > 0) {
            notify(
              lang === 'bn'
                ? `${pushRes.sentCount}টি ডিভাইসে Push পাঠানো হয়েছে।`
                : `Push sent to ${pushRes.sentCount} device(s).`,
              'success'
            );
          }
        } catch {
          notify(
            lang === 'bn'
              ? 'স্ট্যাটাস সেভ হয়েছে, তবে Push পাঠানো যায়নি।'
              : 'Status saved, but Push notification failed.',
            'info'
          );
        }
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update status.', 'error');
    } finally {
      setUpdatingStatus(null);
    }
  };

  const handleSendCustomMessage = async () => {
    const clean = customMessageInput.trim();
    if (!clean || sendingMessage) return;
    setSendingMessage(true);
    try {
      await sendOrderCustomMessageAdmin(order, clean, {
        attachToTimeline: true,
        updatedBy: adminName,
      });
      setCustomMessageInput('');
      notify(
        lang === 'bn'
          ? 'কাস্টম মেসেজ ট্র্যাকিং পেজে যুক্ত হয়েছে।'
          : 'Custom update message published to Tracking Page.',
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to send message.', 'error');
    } finally {
      setSendingMessage(false);
    }
  };

  const handleSaveRider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRider) return;
    setSavingRider(true);
    try {
      await updateOrderRiderAdmin(order, {
        name: riderName,
        phone: riderPhone,
        note: riderNote,
      });
      notify(
        lang === 'bn'
          ? 'রাইডারের তথ্য সংরক্ষিত হয়েছে এবং ট্র্যাকিং পেজে দেখানো হবে।'
          : 'Rider information saved and synced to Tracking Page.',
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save rider info.', 'error');
    } finally {
      setSavingRider(false);
    }
  };

  const handleGenerateTrackingLink = async () => {
    if (generatingLink) return;
    setGeneratingLink(true);
    try {
      const res = await ensureOrderTrackingLinkAdmin(order);
      setLiveToken(res.trackingToken);
      onCopyText(res.trackingUrl, lang === 'bn' ? 'ইউনিক ট্র্যাকিং লিংক' : 'Unique tracking link');
      notify(
        lang === 'bn'
          ? 'ইউনিক সিকিউর ট্র্যাকিং লিংক তৈরি ও কপি হয়েছে!'
          : 'Unique secure tracking link generated and copied!',
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to generate tracking link.', 'error');
    } finally {
      setGeneratingLink(false);
    }
  };

  const handleShareNative = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `DHR Bazar Order #${order.id}`,
          text: shareTemplates.smsBn,
          url: activeTrackingUrl,
        });
        return;
      } catch {
        // User cancelled or share unsupported; fall back to copy
      }
    }
    onCopyText(activeTrackingUrl, lang === 'bn' ? 'ট্র্যাকিং লিংক' : 'Tracking link');
  };

  // Core 5 quick actions preserving EXACT screenshot colors:
  // Confirm: Purple, Processing: Orange, Shipped: Sky Blue, Delivered: Green, Cancelled: Light Red
  const quickActionDefs: OrderStatusDefinition[] = ORDER_STATUS_CATALOG.filter(
    (s) => s.isQuickAction
  );

  const groupedStatuses = useMemo(() => {
    const orderCats: OrderStatusCategory[] = ['fulfillment', 'transit', 'delay', 'exception'];
    return orderCats.map((cat) => ({
      cat,
      items: ORDER_STATUS_CATALOG.filter((s) => s.category === cat),
    }));
  }, []);

  const activeCustomStatuses = customStatuses.filter((c) => c.isActive);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Order ${order.id} Details`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl h-full bg-[var(--dhr-canvas)] border-l border-[var(--dhr-border)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Sticky Header */}
        <div className="px-5 py-4 border-b border-[var(--dhr-border)] bg-[var(--dhr-card)] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold font-mono-tabular">#{order.id}</h2>
              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1"
                style={{
                  backgroundColor: currentMeta.bgColor,
                  borderColor: currentMeta.borderColor,
                  color: currentMeta.textColor,
                }}
              >
                <TrackingStepIcon iconKey={currentMeta.iconKey} className="w-3 h-3" />
                <span>{lang === 'bn' ? currentMeta.labelBn : currentMeta.labelEn}</span>
              </span>
            </div>

            <div className="text-xs text-[var(--dhr-muted)] flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <span className="font-mono-tabular">Tracking: {order.trackingId}</span>
              <span>{formatFullDateTime(order.createdAt, lang)}</span>
            </div>

            {/* Compact "অর্ডার ট্র্যাক করুন" link directly under Tracking ID */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <a
                href={activeTrackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-semibold text-violet-700 hover:text-violet-900 hover:underline inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3 h-3" />
                <span>{lang === 'bn' ? 'অর্ডার ট্র্যাক করুন' : 'Track Order Live'}</span>
              </a>
              {!liveToken && (
                <button
                  type="button"
                  disabled={generatingLink}
                  onClick={() => void handleGenerateTrackingLink()}
                  className="text-[11px] font-semibold text-sky-700 hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Link2 className="w-3 h-3" />
                  <span>
                    {generatingLink
                      ? lang === 'bn'
                        ? 'তৈরি হচ্ছে...'
                        : 'Generating...'
                      : lang === 'bn'
                      ? 'ইউনিক সিকিউর লিংক তৈরি করুন'
                      : 'Generate Unique Link'}
                  </span>
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close order details"
            className="w-9 h-9 rounded-xl border border-[var(--dhr-border)] flex items-center justify-center hover:bg-[var(--dhr-surface)] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* 1. ORDER ACTIONS (Core 5 + All 26 Statuses + Custom Creator + Custom Message) */}
          <section className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--dhr-muted)]">
                {lang === 'bn' ? 'অর্ডার অ্যাকশনসমূহ' : 'Order Actions'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCustomStatusModal(true)}
                className="h-8 px-2.5 rounded-lg border border-violet-200 bg-violet-50 text-violet-800 text-[11px] font-bold inline-flex items-center gap-1 hover:bg-violet-100 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Create Custom Status</span>
              </button>
            </div>

            {/* Preserved Core 5 Quick Buttons */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
              {quickActionDefs.map((act) => {
                const isCancelled = act.key === 'Cancelled';
                const isCurrent =
                  order.status === act.key ||
                  (act.aliases && act.aliases.includes(order.status));
                const shortBn =
                  act.key === 'Order Confirmed'
                    ? 'কনফার্ম করুন'
                    : act.key === 'Processing'
                    ? 'প্রসেসিং'
                    : act.key === 'Shipped'
                    ? 'শিপড করুন'
                    : act.key === 'Successfully Delivered'
                    ? 'ডেলিভার্ড'
                    : 'বাতিল করুন';
                const shortEn =
                  act.key === 'Order Confirmed'
                    ? 'Confirm'
                    : act.key === 'Processing'
                    ? 'Processing'
                    : act.key === 'Shipped'
                    ? 'Shipped'
                    : act.key === 'Successfully Delivered'
                    ? 'Delivered'
                    : 'Cancelled';

                return (
                  <button
                    key={act.key}
                    type="button"
                    disabled={Boolean(updatingStatus)}
                    onClick={() =>
                      void handleApplyStatus({
                        key: act.key,
                        labelEn: act.labelEn,
                        labelBn: act.labelBn,
                        descriptionEn: act.descriptionEn,
                        descriptionBn: act.descriptionBn,
                        color: act.color,
                        iconKey: act.iconKey,
                        defaultHubEn: act.defaultHubEn,
                        defaultHubBn: act.defaultHubBn,
                      })
                    }
                    style={
                      isCancelled
                        ? {
                            backgroundColor: '#FEF2F2',
                            borderColor: '#FECACA',
                            color: '#DC2626',
                          }
                        : {
                            backgroundColor: act.color,
                            borderColor: act.color,
                            color: '#FFFFFF',
                          }
                    }
                    className={`h-9 px-3 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer ${
                      isCurrent ? 'ring-2 ring-offset-1 ring-black/25' : ''
                    }`}
                  >
                    {act.key === 'Cancelled' ? (
                      <XCircle className="w-3.5 h-3.5" />
                    ) : act.key === 'Order Confirmed' || act.key === 'Successfully Delivered' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : act.key === 'Processing' ? (
                      <Package className="w-3.5 h-3.5" />
                    ) : (
                      <Truck className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {updatingStatus === act.key
                        ? lang === 'bn'
                          ? 'আপডেট...'
                          : 'Updating...'
                        : lang === 'bn'
                        ? shortBn
                        : shortEn}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Optional Auto Push Toggle + Expand All 26 Statuses */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAllStatuses((v) => !v)}
                className="h-8 px-3 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer"
              >
                {showAllStatuses ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
                <span>
                  {lang === 'bn'
                    ? `সব অর্ডার স্ট্যাটাস দেখুন (২৬টি${activeCustomStatuses.length > 0 ? ` + ${activeCustomStatuses.length} কাস্টম` : ''})`
                    : `All Order Statuses (26${activeCustomStatuses.length > 0 ? ` + ${activeCustomStatuses.length} Custom` : ''})`}
                </span>
              </button>

              <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--dhr-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendPushOnUpdate}
                  onChange={(e) => setSendPushOnUpdate(e.target.checked)}
                  className="rounded"
                />
                <Bell className="w-3 h-3" />
                <span>
                  {lang === 'bn'
                    ? 'আপডেটের সাথে Push পাঠান'
                    : 'Auto-send Push on update'}
                </span>
              </label>
            </div>

            {/* Expanded Full 26 Status Grid + Custom Statuses */}
            {showAllStatuses && (
              <div className="space-y-3 pt-2 border-t border-[var(--dhr-border)]">
                {groupedStatuses.map(({ cat, items }) => (
                  <div key={cat} className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--dhr-muted)]">
                      {lang === 'bn'
                        ? ORDER_STATUS_CATEGORY_LABELS[cat].bn
                        : ORDER_STATUS_CATEGORY_LABELS[cat].en}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                      {items.map((st) => {
                        const isActive =
                          order.status === st.key ||
                          (st.aliases && st.aliases.includes(order.status));
                        return (
                          <button
                            key={st.key}
                            type="button"
                            disabled={Boolean(updatingStatus)}
                            onClick={() =>
                              void handleApplyStatus({
                                key: st.key,
                                labelEn: st.labelEn,
                                labelBn: st.labelBn,
                                descriptionEn: st.descriptionEn,
                                descriptionBn: st.descriptionBn,
                                color: st.color,
                                iconKey: st.iconKey,
                                defaultHubEn: st.defaultHubEn,
                                defaultHubBn: st.defaultHubBn,
                              })
                            }
                            style={{
                              backgroundColor: st.bgColor,
                              borderColor: isActive ? st.color : st.borderColor,
                              color: st.textColor,
                            }}
                            className={`px-2.5 py-2 rounded-xl border text-left text-[11px] font-semibold flex items-center gap-2 transition-all hover:brightness-95 disabled:opacity-50 cursor-pointer ${
                              isActive ? 'ring-2 ring-offset-1 ring-black/15' : ''
                            }`}
                          >
                            <TrackingStepIcon
                              iconKey={st.iconKey}
                              className="w-3.5 h-3.5 shrink-0"
                            />
                            <span className="truncate">
                              {updatingStatus === st.key
                                ? '...'
                                : lang === 'bn'
                                ? st.labelBn
                                : st.labelEn}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {activeCustomStatuses.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-dashed border-[var(--dhr-border)]">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-violet-700">
                      {lang === 'bn' ? 'আপনার কাস্টম স্ট্যাটাসসমূহ' : 'Custom Statuses'}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                      {activeCustomStatuses.map((cst) => (
                        <button
                          key={cst.id}
                          type="button"
                          disabled={Boolean(updatingStatus)}
                          onClick={() =>
                            void handleApplyStatus({
                              key: cst.key,
                              labelEn: cst.nameEn,
                              labelBn: cst.nameBn || cst.nameEn,
                              descriptionEn: cst.descriptionEn,
                              descriptionBn: cst.descriptionBn || cst.descriptionEn,
                              color: cst.color,
                              iconKey: cst.iconKey,
                            })
                          }
                          style={{
                            backgroundColor: `${cst.color}14`,
                            borderColor: `${cst.color}55`,
                            color: cst.color,
                          }}
                          className="px-2.5 py-2 rounded-xl border text-left text-[11px] font-semibold flex items-center gap-2 hover:brightness-95 disabled:opacity-50 cursor-pointer"
                        >
                          <TrackingStepIcon
                            iconKey={cst.iconKey}
                            className="w-3.5 h-3.5 shrink-0"
                          />
                          <span className="truncate">
                            {lang === 'bn' ? cst.nameBn || cst.nameEn : cst.nameEn}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Custom Order Update Message Composer */}
            <div className="pt-3 border-t border-[var(--dhr-border)] space-y-2">
              <label className="text-[11px] font-bold text-[var(--dhr-muted)] flex items-center gap-1.5">
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>
                  {lang === 'bn'
                    ? 'কাস্টমারের জন্য কাস্টম আপডেট মেসেজ (ঐচ্ছিক)'
                    : 'Custom Order Update Message (Optional)'}
                </span>
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={customMessageInput}
                  onChange={(e) => setCustomMessageInput(e.target.value)}
                  maxLength={600}
                  placeholder={
                    lang === 'bn'
                      ? 'যেমন: বৃষ্টির কারণে ডেলিভারি আগামীকাল সকালে হবে...'
                      : 'e.g. Delayed briefly due to rain, arriving tomorrow morning...'
                  }
                  className="flex-1 h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs focus:outline-none focus:border-[var(--dhr-accent)]"
                />
                <button
                  type="button"
                  disabled={!customMessageInput.trim() || sendingMessage}
                  onClick={() => void handleSendCustomMessage()}
                  className="h-9 px-3.5 rounded-xl bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {sendingMessage
                      ? lang === 'bn'
                        ? 'পাঠানো হচ্ছে...'
                        : 'Saving...'
                      : lang === 'bn'
                      ? 'মেসেজ পাঠান'
                      : 'Post Message'}
                  </span>
                </button>
              </div>
              {order.customMessage && (
                <div className="text-[11px] p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                  <strong>{lang === 'bn' ? 'সর্বশেষ মেসেজ:' : 'Latest shown to customer:'}</strong>{' '}
                  {order.customMessage}
                </div>
              )}
            </div>

            {/* Utility Action Row */}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--dhr-border)]">
              <button
                type="button"
                onClick={() => onPrintInvoice(order)}
                className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'ইনভয়েস প্রিন্ট' : 'Print Invoice'}</span>
              </button>
              <button
                type="button"
                onClick={() => onCopyText(order.phone, lang === 'bn' ? 'মোবাইল নম্বর' : 'Mobile number')}
                className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'নম্বর কপি' : 'Copy Number'}</span>
              </button>
              <a
                href={`tel:${order.phone}`}
                className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)]"
              >
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span>{lang === 'bn' ? 'কল করুন' : 'Call Customer'}</span>
              </a>
              <a
                href={`https://wa.me/${waNumber}?text=${encodeURIComponent(shareTemplates.whatsappText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-emerald-100"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() => onOpenTrackingModal(order)}
                className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer"
              >
                <Truck className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'ট্র্যাকিং স্টুডিও' : 'Tracking Studio'}</span>
              </button>
              <button
                type="button"
                onClick={() => onEditOrder(order)}
                className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'এডিট' : 'Edit Order'}</span>
              </button>
            </div>
          </section>

          {/* 2. TRACKING LINK SHARE SYSTEM */}
          <section className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--dhr-muted)] flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5" />
                <span>
                  {lang === 'bn' ? 'ইউনিক ট্র্যাকিং লিংক ও শেয়ার' : 'Unique Tracking Link & Share'}
                </span>
              </h3>
              {liveToken ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {lang === 'bn' ? 'সিকিউর টোকেন সক্রিয়' : 'Secure Token Active'}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={generatingLink}
                  onClick={() => void handleGenerateTrackingLink()}
                  className="text-[11px] font-bold text-sky-700 hover:underline cursor-pointer"
                >
                  {lang === 'bn' ? 'সিকিউর লিংক তৈরি করুন' : 'Generate Secure Token'}
                </button>
              )}
            </div>

            <div className="p-2.5 rounded-xl bg-[var(--dhr-surface)]/75 border border-[var(--dhr-border)] text-[11px] font-mono-tabular break-all text-[var(--dhr-ink)]">
              {activeTrackingUrl}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              <button
                type="button"
                onClick={() =>
                  onCopyText(activeTrackingUrl, lang === 'bn' ? 'ট্র্যাকিং লিংক' : 'Tracking link')
                }
                className="h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-[11px] font-semibold inline-flex items-center justify-center gap-1 hover:bg-[var(--dhr-surface)] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{lang === 'bn' ? 'লিংক কপি' : 'Copy Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleShareNative()}
                className="h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-[11px] font-semibold inline-flex items-center justify-center gap-1 hover:bg-[var(--dhr-surface)] cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{lang === 'bn' ? 'শেয়ার করুন' : 'Share Link'}</span>
              </button>
              <a
                href={`https://wa.me/${waNumber}?text=${encodeURIComponent(shareTemplates.whatsappText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-[11px] font-semibold inline-flex items-center justify-center gap-1 hover:bg-emerald-100"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() =>
                  onCopyText(
                    shareTemplates.smsBn,
                    lang === 'bn' ? 'বাংলা SMS মেসেজ' : 'Bangla SMS template'
                  )
                }
                className="h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-[11px] font-semibold inline-flex items-center justify-center gap-1 hover:bg-[var(--dhr-surface)] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">SMS (বাংলা)</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onCopyText(
                    shareTemplates.smsEn,
                    lang === 'bn' ? 'ইংরেজি SMS মেসেজ' : 'English SMS template'
                  )
                }
                className="h-9 px-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-[11px] font-semibold inline-flex items-center justify-center gap-1 hover:bg-[var(--dhr-surface)] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">SMS (EN)</span>
              </button>
            </div>
          </section>

          {/* 3. RIDER INFORMATION SYSTEM */}
          <form
            onSubmit={(e) => void handleSaveRider(e)}
            className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-3"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--dhr-muted)] flex items-center gap-1.5">
              <Bike className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'রাইডারের তথ্য (ট্র্যাকিং পেজে দেখাবে)' : 'Delivery Rider Information'}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="space-y-1">
                <label className="font-semibold block">
                  {lang === 'bn' ? 'রাইডারের নাম' : 'Rider Name'}
                </label>
                <input
                  type="text"
                  value={riderName}
                  onChange={(e) => setRiderName(e.target.value)}
                  maxLength={120}
                  placeholder={lang === 'bn' ? 'যেমন: করিম হোসেন' : 'e.g. Karim Hossain'}
                  className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] focus:outline-none focus:border-[var(--dhr-accent)]"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold block">
                  {lang === 'bn' ? 'রাইডারের ফোন নম্বর' : 'Rider Phone Number'}
                </label>
                <input
                  type="tel"
                  value={riderPhone}
                  onChange={(e) => setRiderPhone(e.target.value)}
                  maxLength={32}
                  placeholder="01XXXXXXXXX"
                  className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] font-mono-tabular focus:outline-none focus:border-[var(--dhr-accent)]"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="font-semibold block">
                  {lang === 'bn' ? 'রাইডার নোট (ঐচ্ছিক)' : 'Rider Note (Optional)'}
                </label>
                <input
                  type="text"
                  value={riderNote}
                  onChange={(e) => setRiderNote(e.target.value)}
                  maxLength={300}
                  placeholder={
                    lang === 'bn'
                      ? 'যেমন: দুপুর ৩টার মধ্যে ফোন দিয়ে ডেলিভারি করবেন'
                      : 'e.g. Will call 15 min before arrival'
                  }
                  className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] focus:outline-none focus:border-[var(--dhr-accent)]"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingRider}
                className="h-9 px-4 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {savingRider
                  ? lang === 'bn'
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Saving...'
                  : lang === 'bn'
                  ? 'রাইডার তথ্য সেভ করুন'
                  : 'Save Rider Info'}
              </button>
            </div>
          </form>

          {/* 4. PUSH NOTIFICATION CONTROL PANEL */}
          <OrderNotificationPanel
            order={{ ...order, trackingToken: liveToken || order.trackingToken }}
            lang={lang}
            defaultTitle={`Order #${order.id} — ${currentMeta.labelBn || currentMeta.labelEn}`}
            defaultMessage={
              order.customMessage ||
              currentMeta.descriptionBn ||
              currentMeta.descriptionEn ||
              `Your order status is now ${currentMeta.labelEn}.`
            }
            onToast={notify}
          />

          {/* 5. CUSTOMER INFORMATION */}
          <section className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--dhr-muted)] flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'গ্রাহকের তথ্য' : 'Customer Information'}</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[var(--dhr-muted)] block">
                  {lang === 'bn' ? 'গ্রাহকের নাম' : 'Full Name'}
                </span>
                <span className="font-semibold text-sm">{order.customerName}</span>
              </div>
              <div>
                <span className="text-[var(--dhr-muted)] block">
                  {lang === 'bn' ? 'মোবাইল নম্বর' : 'Mobile Number'}
                </span>
                <span className="font-semibold text-sm font-mono-tabular">{order.phone}</span>
              </div>
              {order.altPhone && (
                <div>
                  <span className="text-[var(--dhr-muted)] block">
                    {lang === 'bn' ? 'বিকল্প মোবাইল' : 'Alternative Mobile'}
                  </span>
                  <span className="font-semibold font-mono-tabular">{order.altPhone}</span>
                </div>
              )}
              {order.email && (
                <div>
                  <span className="text-[var(--dhr-muted)] block flex items-center gap-1">
                    <Mail className="w-3 h-3" />
                    <span>{lang === 'bn' ? 'ইমেইল' : 'Email'}</span>
                  </span>
                  <span className="font-semibold break-all">{order.email}</span>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[var(--dhr-border)] space-y-2.5">
              <div className="flex items-start gap-2 text-xs bg-[var(--dhr-surface)]/65 p-3 rounded-xl border border-[var(--dhr-border)]">
                <MapPin className="w-4 h-4 text-[var(--dhr-accent)] shrink-0 mt-0.5" />
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="font-semibold text-[var(--dhr-ink)]">
                    {lang === 'bn' ? 'সম্পূর্ণ ডেলিভারি ঠিকানা' : 'Complete Delivery Address'}
                  </div>
                  <p className="text-[var(--dhr-muted)] leading-relaxed break-words">
                    {fullAddressParts.join(', ')}
                  </p>
                </div>
              </div>

              {(order.instructions || order.adminNotes) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {order.instructions && (
                    <div className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-200">
                      <span className="font-semibold text-amber-900 block">
                        {lang === 'bn' ? 'গ্রাহকের নির্দেশনা' : 'Address Instructions'}
                      </span>
                      <span className="text-amber-800">{order.instructions}</span>
                    </div>
                  )}
                  {order.adminNotes && (
                    <div className="p-2.5 rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)]">
                      <span className="font-semibold block">
                        {lang === 'bn' ? 'অ্যাডমিন নোট' : 'Admin Notes'}
                      </span>
                      <span className="text-[var(--dhr-muted)]">{order.adminNotes}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* 6. ORDER INFORMATION */}
          <section className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--dhr-muted)]">
              {lang === 'bn' ? 'অর্ডারের তথ্য' : 'Order Information'}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-[var(--dhr-muted)] block">{lang === 'bn' ? 'অর্ডার আইডি' : 'Order ID'}</span>
                <span className="font-mono-tabular font-bold">#{order.id}</span>
              </div>
              <div>
                <span className="text-[var(--dhr-muted)] block">{lang === 'bn' ? 'ট্র্যাকিং আইডি' : 'Tracking ID'}</span>
                <span className="font-mono-tabular font-bold">{order.trackingId}</span>
              </div>
              <div>
                <span className="text-[var(--dhr-muted)] block">{lang === 'bn' ? 'পেমেন্ট' : 'Payment'}</span>
                <span className="font-semibold">
                  {order.paymentMethod} ({order.paymentStatus || 'Pending'})
                </span>
              </div>
              {order.carrierName && (
                <div>
                  <span className="text-[var(--dhr-muted)] block">{lang === 'bn' ? 'কুরিয়ার' : 'Carrier'}</span>
                  <span className="font-medium">{order.carrierName}</span>
                </div>
              )}
              {order.estimatedDelivery && (
                <div>
                  <span className="text-[var(--dhr-muted)] block">{lang === 'bn' ? 'সম্ভাব্য ডেলিভারি' : 'Est. Delivery'}</span>
                  <span className="font-medium">{order.estimatedDelivery}</span>
                </div>
              )}
              {order.couponCode && (
                <div>
                  <span className="text-[var(--dhr-muted)] block">{lang === 'bn' ? 'কুপন' : 'Coupon'}</span>
                  <span className="font-mono-tabular font-semibold text-emerald-700">
                    {order.couponCode}
                  </span>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[var(--dhr-border)] space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-[var(--dhr-muted)]">{lang === 'bn' ? 'সাবটোটাল' : 'Subtotal'}</span>
                <span className="font-semibold">৳{Number(order.subtotal || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--dhr-muted)]">{lang === 'bn' ? 'ডিসকাউন্ট' : 'Discount'}</span>
                <span className="font-semibold text-emerald-700">
                  -৳{Number(order.discount || 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--dhr-muted)]">{lang === 'bn' ? 'ডেলিভারি চার্জ' : 'Delivery Charge'}</span>
                <span className="font-semibold">
                  ৳{Number(order.deliveryCharge || 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold pt-2 border-t border-[var(--dhr-border)]">
                <span>{lang === 'bn' ? 'সর্বমোট প্রদেয়' : 'Final Payable Amount'}</span>
                <span className="text-[var(--dhr-accent)]">
                  ৳{Number(order.total || 0).toLocaleString()}
                </span>
              </div>
            </div>
          </section>

          {/* 7. ORDERED PRODUCTS */}
          <section className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--dhr-muted)] flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn' ? 'অর্ডারকৃত পণ্যসমূহ' : 'Ordered Products'} (
                {order.items.reduce((sum, item) => sum + (item.quantity || 1), 0)})
              </span>
            </h3>

            <div className="divide-y divide-[var(--dhr-border)]">
              {order.items.map((item, idx) => (
                <div key={`${item.productId}-${idx}`} className="py-3 first:pt-0 last:pb-0 flex items-center gap-3">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={lang === 'bn' ? item.nameBn : item.nameEn}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-xl object-cover bg-[var(--dhr-surface)] border border-[var(--dhr-border)] shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] flex items-center justify-center shrink-0">
                      <Package className="w-6 h-6 text-[var(--dhr-muted)]" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                    <div className="font-bold text-sm truncate">
                      {lang === 'bn' ? item.nameBn || item.nameEn : item.nameEn}
                    </div>
                    <div className="text-[var(--dhr-muted)] font-mono-tabular">SKU: {item.sku || '—'}</div>
                    <div className="flex flex-wrap gap-2 text-[var(--dhr-muted)]">
                      <span>
                        {lang === 'bn' ? 'সাইজ' : 'Size'}: <strong className="text-[var(--dhr-ink)]">{item.size || 'Standard'}</strong>
                      </span>
                      <span>
                        {lang === 'bn' ? 'কালার' : 'Color'}: <strong className="text-[var(--dhr-ink)]">{item.color || '—'}</strong>
                      </span>
                      <span>
                        {lang === 'bn' ? 'পরিমাণ' : 'Qty'}: <strong className="text-[var(--dhr-ink)]">{item.quantity}</strong>
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums text-xs">
                    <div className="text-[var(--dhr-muted)]">
                      ৳{Number(item.unitPrice || 0).toLocaleString()} × {item.quantity}
                    </div>
                    <div className="text-sm font-bold">
                      ৳{(Number(item.unitPrice || 0) * Number(item.quantity || 1)).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 8. ORDER STATUS HISTORY TIMELINE */}
          <section className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--dhr-muted)] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'অর্ডার স্ট্যাটাস হিস্ট্রি' : 'Order Status History'}</span>
            </h3>

            <div className="space-y-3 pl-2">
              {[...(order.statusHistory || [])].reverse().map((step, idx) => {
                const meta = resolveHistoryStepMeta(step, customStatuses);
                return (
                  <div
                    key={idx}
                    className="relative pl-6 pb-3 border-l-2 border-[var(--dhr-border)] last:border-l-transparent last:pb-0"
                  >
                    <span
                      className="w-5 h-5 rounded-full absolute -left-[11px] top-0.5 flex items-center justify-center border-2 border-white shadow-xs"
                      style={{ backgroundColor: meta.color, color: '#FFFFFF' }}
                    >
                      <TrackingStepIcon iconKey={meta.iconKey} className="w-2.5 h-2.5" />
                    </span>
                    <div className="text-xs space-y-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold" style={{ color: meta.textColor }}>
                          {lang === 'bn' ? meta.labelBn : meta.labelEn}
                        </span>
                        <span className="text-[11px] text-[var(--dhr-muted)] tabular-nums">
                          {formatFullDateTime(step.timestamp, lang)}
                        </span>
                      </div>
                      {(step.descriptionBn || step.descriptionEn || step.noteBn || step.noteEn) && (
                        <p className="text-[var(--dhr-muted)]">
                          {lang === 'bn'
                            ? step.descriptionBn || step.noteBn || step.descriptionEn || step.noteEn
                            : step.descriptionEn || step.noteEn || step.descriptionBn || step.noteBn}
                        </p>
                      )}
                      {step.customMessage && (
                        <p className="text-[11px] p-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                          {step.customMessage}
                        </p>
                      )}
                      {(step.destinationEn || step.destinationBn) && (
                        <p className="text-[11px] text-[var(--dhr-muted)]">
                          📍{' '}
                          {lang === 'bn'
                            ? step.destinationBn || step.destinationEn
                            : step.destinationEn || step.destinationBn}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {showCustomStatusModal && (
        <CustomStatusModal
          lang={lang}
          customStatuses={customStatuses}
          onClose={() => setShowCustomStatusModal(false)}
          onToast={notify}
        />
      )}
    </div>
  );
};
