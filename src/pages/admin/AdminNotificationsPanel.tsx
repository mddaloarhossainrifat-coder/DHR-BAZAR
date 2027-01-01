import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  Eye,
  Mail,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { AdminNotification, Language, Order } from '../../types';
import { toEpochMs } from '../../services/firestoreService';

interface AdminNotificationsPanelProps {
  lang: Language;
  notifications: AdminNotification[];
  orders: Order[];
  realtimeHealthy: boolean;
  soundEnabled: boolean;
  loading?: boolean;
  onToggleSound: () => void;
  onRefresh: () => void;
  onMarkRead: (notifId: string) => Promise<void> | void;
  onMarkAllRead: () => Promise<void> | void;
  onDelete: (notifId: string) => Promise<void> | void;
  onClearRead: () => Promise<void> | void;
  onOpenOrder: (orderId: string, notifId?: string) => void;
}

function formatNotifTimestamp(val: unknown, lang: Language): string {
  const ms = toEpochMs(val);
  if (!ms) return lang === 'bn' ? 'এইমাত্র' : 'Just now';
  const diffSec = Math.floor((Date.now() - ms) / 1000);
  if (diffSec < 60) return lang === 'bn' ? 'এইমাত্র' : 'Just now';
  if (diffSec < 3600) {
    const mins = Math.floor(diffSec / 60);
    return lang === 'bn' ? `${mins} মিনিট আগে` : `${mins}m ago`;
  }
  if (diffSec < 86400) {
    const hrs = Math.floor(diffSec / 3600);
    return lang === 'bn' ? `${hrs} ঘন্টা আগে` : `${hrs}h ago`;
  }
  return new Date(ms).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export const AdminNotificationsPanel: React.FC<AdminNotificationsPanelProps> = ({
  lang,
  notifications,
  orders,
  realtimeHealthy,
  soundEnabled,
  loading = false,
  onToggleSound,
  onRefresh,
  onMarkRead,
  onMarkAllRead,
  onDelete,
  onClearRead,
  onOpenOrder,
}) => {
  const [filter, setFilter] = useState<'all' | 'unread' | 'new_order' | 'system'>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [emailConfigStatus, setEmailConfigStatus] = useState<{
    loaded: boolean;
    emailConfigured: boolean;
    emailWarning: string | null;
    adminAlertEmailMasked: string | null;
    missingEmailEnvVars: string[];
  }>({
    loaded: false,
    emailConfigured: true,
    emailWarning: null,
    adminAlertEmailMasked: null,
    missingEmailEnvVars: [],
  });

  useEffect(() => {
    let active = true;
    fetch('/api/push/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setEmailConfigStatus({
          loaded: true,
          emailConfigured: Boolean(data.emailConfigured),
          emailWarning: typeof data.emailWarning === 'string' ? data.emailWarning : null,
          adminAlertEmailMasked:
            typeof data.adminAlertEmailMasked === 'string' ? data.adminAlertEmailMasked : null,
          missingEmailEnvVars: Array.isArray(data.missingEmailEnvVars)
            ? data.missingEmailEnvVars
            : [],
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const ordersById = useMemo(() => {
    const map = new Map<string, Order>();
    orders.forEach((o) => map.set(o.id, o));
    return map;
  }, [orders]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const readCount = notifications.length - unreadCount;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notifications.filter((n) => {
      if (filter === 'unread' && n.read) return false;
      if (filter === 'new_order' && n.type !== 'new_order') return false;
      if (filter === 'system' && n.type === 'new_order') return false;
      if (!q) return true;
      const target = [
        n.id,
        n.titleEn,
        n.titleBn,
        n.messageEn,
        n.messageBn,
        n.relatedId,
        n.orderId,
        n.trackingId,
        n.customerName,
        n.orderStatus,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return target.includes(q);
    });
  }, [notifications, filter, search]);

  const handleMarkAll = async () => {
    if (unreadCount === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      await onMarkAllRead();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleClearRead = async () => {
    if (readCount === 0 || bulkBusy) return;
    setBulkBusy(true);
    try {
      await onClearRead();
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Bell className="w-5 h-5 text-[var(--dhr-accent)]" />
              <span>{lang === 'bn' ? 'অর্ডার ও সিস্টেম নোটিফিকেশন' : 'Order & System Notifications'}</span>
            </h2>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[11px] font-bold tabular-nums">
                {unreadCount} {lang === 'bn' ? 'নতুন' : 'unread'}
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                realtimeHealthy
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              {realtimeHealthy ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              <span>
                {realtimeHealthy
                  ? lang === 'bn'
                    ? 'লাইভ সিঙ্ক চালু'
                    : 'Live Sync'
                  : lang === 'bn'
                  ? 'ফলব্যাক সিঙ্ক'
                  : 'Fallback Sync'}
              </span>
            </span>
          </div>
          <p className="text-xs text-[var(--dhr-muted)]">
            {lang === 'bn'
              ? 'যেকোনো অর্ডার নোটিফিকেশনে ক্লিক করলে সম্পূর্ণ অর্ডার বিবরণী খুলে যাবে।'
              : 'Click any order notification to immediately open the full customer order details drawer.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-[var(--dhr-muted)]" />
            )}
            <span>
              {soundEnabled
                ? lang === 'bn'
                  ? 'সাউন্ড চালু'
                  : 'Sound On'
                : lang === 'bn'
                ? 'সাউন্ড বন্ধ'
                : 'Sound Off'}
            </span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            disabled={unreadCount === 0 || bulkBusy}
            onClick={handleMarkAll}
            className="h-9 px-3.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'সব পঠিত করুন' : 'Mark All Read'}</span>
          </button>

          {readCount > 0 && (
            <button
              type="button"
              disabled={bulkBusy}
              onClick={handleClearRead}
              className="h-9 px-3 rounded-xl border border-red-200 text-red-600 bg-red-50/40 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-red-50 disabled:opacity-45 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'পঠিত মুছুন' : 'Clear Read'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Email Configuration Warning (Graceful Disable) */}
      {emailConfigStatus.loaded && !emailConfigStatus.emailConfigured && (
        <div
          role="status"
          className="rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 flex items-start gap-3 text-amber-900"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span>
                {lang === 'bn'
                  ? 'ইমেইল অ্যালার্ট কনফিগারেশন অসম্পূর্ণ (ইমেইল সাময়িকভাবে বন্ধ)'
                  : 'Email Alert Configuration Incomplete (Gracefully Disabled)'}
              </span>
              {emailConfigStatus.missingEmailEnvVars.length > 0 && (
                <span className="font-mono text-[11px] font-medium text-amber-800/90">
                  {emailConfigStatus.missingEmailEnvVars.join(', ')}
                </span>
              )}
            </div>
            <p className="text-xs leading-relaxed text-amber-800">
              {lang === 'bn'
                ? 'সার্ভারে যাচাইকৃত EMAIL_FROM অথবা RESEND_API_KEY সেট না থাকায় অর্ডার ইমেইল পাঠানো বন্ধ রাখা হয়েছে। এতে অর্ডার প্লেসমেন্ট বা লাইভ অর্ডার নোটিফিকেশনে কোনো সমস্যা হবে না।'
                : emailConfigStatus.emailWarning ||
                  'Order alert emails are gracefully disabled until a verified EMAIL_FROM sender and RESEND_API_KEY are configured. Order placement and live notifications continue normally.'}
            </p>
            {emailConfigStatus.adminAlertEmailMasked && (
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-900/90">
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {lang === 'bn'
                    ? `ভবিষ্যতের সেটআপের জন্য ADMIN_ALERT_EMAIL সংরক্ষিত আছে: ${emailConfigStatus.adminAlertEmailMasked}`
                    : `ADMIN_ALERT_EMAIL saved for future setup: ${emailConfigStatus.adminAlertEmailMasked}`}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', labelEn: `All (${notifications.length})`, labelBn: `সব (${notifications.length})` },
              { id: 'unread', labelEn: `Unread (${unreadCount})`, labelBn: `অপঠিত (${unreadCount})` },
              {
                id: 'new_order',
                labelEn: `New Orders (${notifications.filter((n) => n.type === 'new_order').length})`,
                labelBn: `নতুন অর্ডার (${notifications.filter((n) => n.type === 'new_order').length})`,
              },
              {
                id: 'system',
                labelEn: `System (${notifications.filter((n) => n.type !== 'new_order').length})`,
                labelBn: `সিস্টেম (${notifications.filter((n) => n.type !== 'new_order').length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] border-[var(--dhr-ink)]'
                  : 'bg-[var(--dhr-card)] border-[var(--dhr-border)] text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)]'
              }`}
            >
              {lang === 'bn' ? tab.labelBn : tab.labelEn}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="w-4 h-4 text-[var(--dhr-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'bn' ? 'অর্ডার আইডি বা গ্রাহক খুঁজুন...' : 'Search order ID or customer...'}
            className="w-full h-9 pl-9 pr-3 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-xs focus:outline-none focus:border-[var(--dhr-accent)]"
          />
        </div>
      </div>

      {/* Notification List */}
      <div className="space-y-2.5">
        {loading && notifications.length === 0 ? (
          <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-10 text-center text-sm text-[var(--dhr-muted)]">
            {lang === 'bn' ? 'নোটিফিকেশন লোড হচ্ছে...' : 'Loading notifications...'}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-12 text-center space-y-2">
            <Bell className="w-8 h-8 text-[var(--dhr-muted)] mx-auto opacity-60" />
            <p className="text-sm font-semibold">
              {lang === 'bn' ? 'কোনো নোটিফিকেশন পাওয়া যায়নি' : 'No notifications found'}
            </p>
            <p className="text-xs text-[var(--dhr-muted)]">
              {lang === 'bn'
                ? 'গ্রাহক নতুন অর্ডার করলে তা সাথে সাথে এখানে দেখা যাবে।'
                : 'New customer orders will appear here in real time.'}
            </p>
          </div>
        ) : (
          filtered.map((notif) => {
            const linkedOrderId = notif.orderId || notif.relatedId || '';
            const linkedOrder = linkedOrderId ? ordersById.get(linkedOrderId) : undefined;
            const itemCount =
              notif.itemCount ??
              (linkedOrder
                ? linkedOrder.items.reduce((sum, i) => sum + (i.quantity || 1), 0)
                : undefined);
            const totalAmount = notif.total ?? linkedOrder?.total;
            const customerName = notif.customerName || linkedOrder?.customerName;
            const statusText = notif.orderStatus || linkedOrder?.status || (notif.type === 'new_order' ? 'Order Received' : undefined);
            const isOrderNotif = notif.type === 'new_order' && Boolean(linkedOrderId);

            return (
              <div
                key={notif.id}
                onClick={() => {
                  if (isOrderNotif) {
                    onOpenOrder(linkedOrderId, notif.id);
                  } else if (!notif.read) {
                    onMarkRead(notif.id);
                  }
                }}
                className={`rounded-2xl border p-4 transition-all ${
                  isOrderNotif ? 'cursor-pointer hover:border-[var(--dhr-accent)]' : ''
                } ${
                  !notif.read
                    ? 'bg-[var(--dhr-card)] border-[var(--dhr-accent)]/50 shadow-xs'
                    : 'bg-[var(--dhr-card)]/75 border-[var(--dhr-border)]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        notif.type === 'new_order'
                          ? !notif.read
                            ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                            : 'bg-[var(--dhr-surface)] text-[var(--dhr-accent)]'
                          : 'bg-[var(--dhr-surface)] text-[var(--dhr-muted)]'
                      }`}
                    >
                      {notif.type === 'new_order' ? (
                        <ShoppingBag className="w-5 h-5" />
                      ) : (
                        <Bell className="w-5 h-5" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {notif.type === 'new_order' && (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--dhr-accent)]/10 text-[var(--dhr-accent)]">
                            {lang === 'bn' ? 'নতুন অর্ডার এসেছে' : 'NEW ORDER RECEIVED'}
                          </span>
                        )}
                        {!notif.read && (
                          <span className="w-2 h-2 rounded-full bg-red-600 shrink-0" aria-label="Unread" />
                        )}
                        <span className="text-xs text-[var(--dhr-muted)] inline-flex items-center gap-1 ml-auto sm:ml-0">
                          <Clock className="w-3 h-3" />
                          <span>{formatNotifTimestamp(notif.createdAt, lang)}</span>
                        </span>
                      </div>

                      {isOrderNotif ? (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1 pt-1 text-xs">
                          <div>
                            <span className="text-[var(--dhr-muted)] block text-[10px]">
                              {lang === 'bn' ? 'অর্ডার আইডি' : 'Order ID'}
                            </span>
                            <span className="font-mono-tabular font-bold text-[var(--dhr-ink)]">
                              #{linkedOrderId}
                            </span>
                          </div>
                          <div>
                            <span className="text-[var(--dhr-muted)] block text-[10px]">
                              {lang === 'bn' ? 'গ্রাহক' : 'Customer'}
                            </span>
                            <span className="font-semibold truncate block">
                              {customerName || (lang === 'bn' ? 'গ্রাহক' : 'Customer')}
                            </span>
                          </div>
                          <div>
                            <span className="text-[var(--dhr-muted)] block text-[10px]">
                              {lang === 'bn' ? 'পণ্য ও মোট' : 'Items / Total'}
                            </span>
                            <span className="font-semibold tabular-nums">
                              {itemCount !== undefined ? `${itemCount} ${lang === 'bn' ? 'টি' : 'item(s)'} · ` : ''}
                              {totalAmount !== undefined ? `৳${Number(totalAmount).toLocaleString()}` : '—'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[var(--dhr-muted)] block text-[10px]">
                              {lang === 'bn' ? 'অবস্থা' : 'Status'}
                            </span>
                            <span className="font-semibold text-[var(--dhr-accent)]">
                              {statusText || 'Order Received'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="text-sm font-bold">
                            {lang === 'bn' ? notif.titleBn : notif.titleEn}
                          </div>
                          <p className="text-xs text-[var(--dhr-muted)]">
                            {lang === 'bn' ? notif.messageBn : notif.messageEn}
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div
                    className="flex items-center gap-1.5 shrink-0 self-end sm:self-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {isOrderNotif && (
                      <button
                        type="button"
                        onClick={() => onOpenOrder(linkedOrderId, notif.id)}
                        className="h-8 px-3 rounded-lg bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'অর্ডার দেখুন' : 'VIEW ORDER'}</span>
                      </button>
                    )}

                    {!notif.read && (
                      <button
                        type="button"
                        disabled={busyId === notif.id}
                        title={lang === 'bn' ? 'পঠিত করুন' : 'Mark as Read'}
                        onClick={async () => {
                          setBusyId(notif.id);
                          try {
                            await onMarkRead(notif.id);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="h-8 px-2.5 rounded-lg border border-[var(--dhr-border)] text-xs font-semibold hover:bg-[var(--dhr-surface)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="hidden md:inline">
                          {lang === 'bn' ? 'পঠিত' : 'Read'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busyId === notif.id}
                      title={lang === 'bn' ? 'মুছুন' : 'Delete'}
                      onClick={async () => {
                        setBusyId(notif.id);
                        try {
                          await onDelete(notif.id);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="h-8 w-8 rounded-lg border border-[var(--dhr-border)] text-[var(--dhr-muted)] hover:text-red-600 hover:border-red-200 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
