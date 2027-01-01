import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Printer,
  Truck,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { Language, Order, OrderStatus } from '../../types';
import { toEpochMs } from '../../services/firestoreService';

interface AdminOrderDetailsDrawerProps {
  order: Order;
  lang: Language;
  onClose: () => void;
  onChangeStatus: (order: Order, nextStatus: OrderStatus) => Promise<void> | void;
  onPrintInvoice: (order: Order) => void;
  onEditOrder: (order: Order) => void;
  onOpenTrackingModal: (order: Order) => void;
  onCopyText: (value: string, label: string) => void;
}

function formatFullDateTime(val: unknown, lang: Language): string {
  const ms = toEpochMs(val);
  if (!ms) return '—';
  return new Date(ms).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function getStatusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case 'Delivered':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Cancelled':
    case 'Returned':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'Shipped to Courier':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'Packaging in Progress':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Confirmed':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    default:
      return 'bg-[var(--dhr-surface)] text-[var(--dhr-ink)] border-[var(--dhr-border)]';
  }
}

export const AdminOrderDetailsDrawer: React.FC<AdminOrderDetailsDrawerProps> = ({
  order,
  lang,
  onClose,
  onChangeStatus,
  onPrintInvoice,
  onEditOrder,
  onOpenTrackingModal,
  onCopyText,
}) => {
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);

  const digitsPhone = (order.phone || '').replace(/\D/g, '');
  const waNumber = digitsPhone.startsWith('880')
    ? digitsPhone
    : digitsPhone.startsWith('0')
    ? `88${digitsPhone}`
    : digitsPhone;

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

  const handleActionStatus = async (status: OrderStatus) => {
    if (updatingStatus) return;
    setUpdatingStatus(status);
    try {
      await onChangeStatus(order, status);
    } finally {
      setUpdatingStatus(null);
    }
  };

  const quickActions: {
    status: OrderStatus;
    labelEn: string;
    labelBn: string;
    icon: React.ReactNode;
    className: string;
  }[] = [
    {
      status: 'Confirmed',
      labelEn: 'Confirm Order',
      labelBn: 'কনফার্ম করুন',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
      className: 'bg-indigo-600 text-white hover:bg-indigo-700',
    },
    {
      status: 'Packaging in Progress',
      labelEn: 'Processing',
      labelBn: 'প্রসেসিং',
      icon: <Package className="w-3.5 h-3.5" />,
      className: 'bg-amber-600 text-white hover:bg-amber-700',
    },
    {
      status: 'Shipped to Courier',
      labelEn: 'Mark as Shipped',
      labelBn: 'শিপড করুন',
      icon: <Truck className="w-3.5 h-3.5" />,
      className: 'bg-sky-600 text-white hover:bg-sky-700',
    },
    {
      status: 'Delivered',
      labelEn: 'Mark as Delivered',
      labelBn: 'ডেলিভার্ড',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
      className: 'bg-emerald-600 text-white hover:bg-emerald-700',
    },
    {
      status: 'Cancelled',
      labelEn: 'Cancel Order',
      labelBn: 'বাতিল করুন',
      icon: <XCircle className="w-3.5 h-3.5" />,
      className: 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100',
    },
  ];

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
        className="w-full max-w-2xl h-full bg-[var(--dhr-canvas)] border-l border-[var(--dhr-border)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Sticky Header */}
        <div className="px-5 py-4 border-b border-[var(--dhr-border)] bg-[var(--dhr-card)] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold font-mono-tabular">#{order.id}</h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getStatusBadgeClass(
                  order.status
                )}`}
              >
                {lang === 'bn' && order.customStatusLabelBn
                  ? order.customStatusLabelBn
                  : order.customStatusLabelEn || order.status}
              </span>
            </div>
            <div className="text-xs text-[var(--dhr-muted)] flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <span className="font-mono-tabular">Tracking: {order.trackingId}</span>
              <span>{formatFullDateTime(order.createdAt, lang)}</span>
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
          {/* D. ORDER ACTIONS */}
          <section className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--dhr-muted)]">
              {lang === 'bn' ? 'অর্ডার অ্যাকশনসমূহ' : 'Order Actions'}
            </h3>
            <div className="flex flex-wrap gap-2">
              {quickActions.map((act) => {
                const isCurrent = order.status === act.status;
                return (
                  <button
                    key={act.status}
                    type="button"
                    disabled={isCurrent || Boolean(updatingStatus)}
                    onClick={() => handleActionStatus(act.status)}
                    className={`h-9 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-opacity disabled:opacity-45 cursor-pointer ${act.className}`}
                  >
                    {act.icon}
                    <span>
                      {updatingStatus === act.status
                        ? lang === 'bn'
                          ? 'আপডেট হচ্ছে...'
                          : 'Updating...'
                        : lang === 'bn'
                        ? act.labelBn
                        : act.labelEn}
                    </span>
                  </button>
                );
              })}
            </div>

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
                <span>{lang === 'bn' ? 'নম্বর কপি' : 'Copy Customer Number'}</span>
              </button>
              <a
                href={`tel:${order.phone}`}
                className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)]"
              >
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span>{lang === 'bn' ? 'কল করুন' : 'Call Customer'}</span>
              </a>
              <a
                href={`https://wa.me/${waNumber}?text=${encodeURIComponent(
                  `Hello ${order.customerName}, regarding your DHR Bazar order #${order.id} (Tracking: ${order.trackingId}).`
                )}`}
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
                <span>{lang === 'bn' ? 'ট্র্যাকিং আপডেট' : 'Tracking Studio'}</span>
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

          {/* A. CUSTOMER INFORMATION */}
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

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div>
                  <span className="text-[var(--dhr-muted)] block">{lang === 'bn' ? 'দেশ' : 'Country'}</span>
                  <span className="font-medium">{order.country || 'Bangladesh'}</span>
                </div>
                <div>
                  <span className="text-[var(--dhr-muted)] block">{lang === 'bn' ? 'বিভাগ' : 'Division'}</span>
                  <span className="font-medium">{order.division || '—'}</span>
                </div>
                <div>
                  <span className="text-[var(--dhr-muted)] block">{lang === 'bn' ? 'জেলা' : 'District'}</span>
                  <span className="font-medium">{order.district || '—'}</span>
                </div>
                <div>
                  <span className="text-[var(--dhr-muted)] block">
                    {lang === 'bn' ? 'উপজেলা / থানা' : 'Upazila / Thana'}
                  </span>
                  <span className="font-medium">
                    {order.upazila || '—'}
                    {order.upazilaType ? ` (${order.upazilaType === 'thana' ? 'Thana' : 'Upazila'})` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--dhr-muted)] block">
                    {lang === 'bn' ? 'ইউনিয়ন / সিটি কর্পো. / পৌরসভা' : 'Union / City Corp / Municipality'}
                  </span>
                  <span className="font-medium">{order.unionOrMunicipality || '—'}</span>
                </div>
                <div>
                  <span className="text-[var(--dhr-muted)] block">{lang === 'bn' ? 'ওয়ার্ড' : 'Ward'}</span>
                  <span className="font-medium">{order.ward || '—'}</span>
                </div>
                <div>
                  <span className="text-[var(--dhr-muted)] block">
                    {lang === 'bn' ? 'গ্রাম / এলাকা / মহল্লা' : 'Village / Area / Mohalla'}
                  </span>
                  <span className="font-medium">{order.area || '—'}</span>
                </div>
                <div>
                  <span className="text-[var(--dhr-muted)] block">
                    {lang === 'bn' ? 'পোস্টাল কোড' : 'Postal Code'}
                  </span>
                  <span className="font-medium font-mono-tabular">{order.postalCode || '—'}</span>
                </div>
                <div>
                  <span className="text-[var(--dhr-muted)] block">
                    {lang === 'bn' ? 'অ্যাকাউন্ট ধরন' : 'Customer Type'}
                  </span>
                  <span className="font-medium">{order.isGuest ? 'Guest Checkout' : 'Registered Account'}</span>
                </div>
              </div>

              {(order.instructions || order.adminNotes) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[var(--dhr-border)] text-xs">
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

          {/* B. ORDER INFORMATION */}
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
                <span className="text-[var(--dhr-muted)] block">{lang === 'bn' ? 'তারিখ ও সময়' : 'Order Date & Time'}</span>
                <span className="font-medium">{formatFullDateTime(order.createdAt, lang)}</span>
              </div>
              <div>
                <span className="text-[var(--dhr-muted)] block">{lang === 'bn' ? 'পেমেন্ট পদ্ধতি' : 'Payment Method'}</span>
                <span className="font-semibold">{order.paymentMethod}</span>
              </div>
              <div>
                <span className="text-[var(--dhr-muted)] block">{lang === 'bn' ? 'পেমেন্ট স্ট্যাটাস' : 'Payment Status'}</span>
                <span className="font-semibold">{order.paymentStatus || 'Pending'}</span>
              </div>
              <div>
                <span className="text-[var(--dhr-muted)] block">{lang === 'bn' ? 'ডেলিভারি পদ্ধতি' : 'Delivery Method'}</span>
                <span className="font-medium">
                  {order.deliveryMethod ||
                    (order.division?.toLowerCase() === 'dhaka' && order.district?.toLowerCase() === 'dhaka'
                      ? 'Inside Dhaka Standard'
                      : 'Outside Dhaka Courier')}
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
                  <span className="text-[var(--dhr-muted)] block">{lang === 'bn' ? 'কুপন কোড' : 'Coupon'}</span>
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

          {/* C. ORDERED PRODUCTS */}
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

          {/* E. ORDER STATUS HISTORY TIMELINE */}
          <section className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--dhr-muted)] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'অর্ডার স্ট্যাটাস হিস্ট্রি' : 'Order Status History'}</span>
            </h3>

            <div className="space-y-3 pl-2">
              {[...(order.statusHistory || [])].reverse().map((step, idx) => (
                <div key={idx} className="relative pl-5 pb-3 border-l-2 border-[var(--dhr-border)] last:border-l-transparent last:pb-0">
                  <span
                    className={`w-3 h-3 rounded-full absolute -left-[7px] top-0.5 ${
                      idx === 0 ? 'bg-[var(--dhr-accent)] ring-4 ring-[var(--dhr-accent)]/15' : 'bg-[var(--dhr-muted)]/50'
                    }`}
                  />
                  <div className="text-xs space-y-0.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold">{step.status}</span>
                      <span className="text-[11px] text-[var(--dhr-muted)] tabular-nums">
                        {formatFullDateTime(step.timestamp, lang)}
                      </span>
                    </div>
                    {(step.noteEn || step.noteBn) && (
                      <p className="text-[var(--dhr-muted)]">
                        {lang === 'bn' ? step.noteBn || step.noteEn : step.noteEn || step.noteBn}
                      </p>
                    )}
                    {(step.destinationEn || step.destinationBn) && (
                      <p className="text-[11px] text-[var(--dhr-accent)]">
                        {lang === 'bn'
                          ? step.destinationBn || step.destinationEn
                          : step.destinationEn || step.destinationBn}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
