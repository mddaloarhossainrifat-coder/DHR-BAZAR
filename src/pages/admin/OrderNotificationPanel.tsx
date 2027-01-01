import React, { useEffect, useState } from 'react';
import { Bell, BellOff, Clock, RefreshCw, Send } from 'lucide-react';
import { Language, Order, OrderPushLog } from '../../types';
import {
  fetchOrderPushLogsAdmin,
  fetchOrderPushSubscriberStatsAdmin,
  sendOrderPushNotificationAdmin,
} from '../../services/firestoreService';

interface OrderNotificationPanelProps {
  order: Order;
  lang: Language;
  defaultTitle: string;
  defaultMessage: string;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const OrderNotificationPanel: React.FC<OrderNotificationPanelProps> = ({
  order,
  lang,
  defaultTitle,
  defaultMessage,
  onToast,
}) => {
  const [title, setTitle] = useState(defaultTitle);
  const [message, setMessage] = useState(defaultMessage);
  const [activeSubs, setActiveSubs] = useState<number>(0);
  const [totalSubs, setTotalSubs] = useState<number>(0);
  const [logs, setLogs] = useState<OrderPushLog[]>([]);
  const [loadingStats, setLoadingStats] = useState(false);
  const [sending, setSending] = useState(false);
  const [lastResult, setLastResult] = useState<string | null>(null);
  const [configWarning, setConfigWarning] = useState<string | null>(null);

  useEffect(() => {
    setTitle(defaultTitle);
    setMessage(defaultMessage);
  }, [defaultTitle, defaultMessage]);

  const loadMeta = async () => {
    setLoadingStats(true);
    try {
      const [stats, history] = await Promise.all([
        fetchOrderPushSubscriberStatsAdmin(order.id),
        fetchOrderPushLogsAdmin(order.id),
      ]);
      setActiveSubs(stats.activeCount);
      setTotalSubs(stats.totalCount);
      setLogs(history);
    } finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    void loadMeta();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.id]);

  const handleSend = async () => {
    const cleanTitle = title.trim();
    const cleanMessage = message.trim();
    if (!cleanTitle || !cleanMessage) {
      onToast(
        lang === 'bn'
          ? 'নোটিফিকেশনের শিরোনাম ও মেসেজ লিখুন।'
          : 'Please enter both title and message.',
        'error'
      );
      return;
    }

    setSending(true);
    setLastResult(null);
    setConfigWarning(null);
    try {
      const res = await sendOrderPushNotificationAdmin({
        orderId: order.id,
        trackingId: order.trackingId,
        trackingToken: order.trackingToken,
        title: cleanTitle,
        message: cleanMessage,
      });

      if (!res.configured) {
        setConfigWarning(
          res.reason ||
            'VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY are not configured on the server yet.'
        );
        onToast(
          lang === 'bn'
            ? 'Push নোটিফিকেশন সার্ভিস কনফিগার করা হয়নি (VAPID key প্রয়োজন)।'
            : 'Push service not configured yet (VAPID keys required).',
          'info'
        );
        return;
      }

      if (res.totalSubscribers === 0) {
        const msg =
          lang === 'bn'
            ? 'এই অর্ডারে কোনো সক্রিয় নোটিফিকেশন সাবস্ক্রাইবার নেই।'
            : 'No active notification subscribers for this order yet.';
        setLastResult(msg);
        onToast(msg, 'info');
      } else {
        const msg =
          lang === 'bn'
            ? `পাঠানো হয়েছে: ${res.sentCount}টি ডিভাইসে (ব্যর্থ: ${res.failedCount}, মেয়াদোত্তীর্ণ সরানো: ${res.expiredRemoved})`
            : `Sent to ${res.sentCount} device(s) (failed: ${res.failedCount}, expired removed: ${res.expiredRemoved})`;
        setLastResult(msg);
        onToast(msg, res.sentCount > 0 ? 'success' : 'info');
      }
      await loadMeta();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to send push notification.';
      onToast(msg, 'error');
      setLastResult(msg);
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--dhr-muted)] flex items-center gap-1.5">
          <Bell className="w-3.5 h-3.5" />
          <span>{lang === 'bn' ? 'কাস্টমার পুশ নোটিফিকেশন' : 'Customer Push Notification'}</span>
        </h3>
        <div className="flex items-center gap-2">
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1 ${
              activeSubs > 0
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-[var(--dhr-surface)] text-[var(--dhr-muted)] border-[var(--dhr-border)]'
            }`}
          >
            {activeSubs > 0 ? <Bell className="w-3 h-3" /> : <BellOff className="w-3 h-3" />}
            <span>
              {activeSubs} {lang === 'bn' ? 'সক্রিয় ডিভাইস' : 'active'}
              {totalSubs > activeSubs ? ` / ${totalSubs}` : ''}
            </span>
          </span>
          <button
            type="button"
            onClick={() => void loadMeta()}
            disabled={loadingStats}
            aria-label="Refresh subscriber count"
            className="w-7 h-7 rounded-lg border border-[var(--dhr-border)] flex items-center justify-center hover:bg-[var(--dhr-surface)] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingStats ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {configWarning && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
          {configWarning}
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 text-xs">
        <div className="space-y-1">
          <label className="font-semibold block">
            {lang === 'bn' ? 'নোটিফিকেশন শিরোনাম' : 'Notification Title'}
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
            className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] focus:outline-none focus:border-[var(--dhr-accent)]"
          />
        </div>
        <div className="space-y-1">
          <label className="font-semibold block">
            {lang === 'bn' ? 'নোটিফিকেশন মেসেজ' : 'Notification Message'}
          </label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={2}
            maxLength={500}
            className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] focus:outline-none focus:border-[var(--dhr-accent)] resize-none"
          />
        </div>
      </div>

      {/* Live Preview */}
      <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/80 border border-[var(--dhr-border)] space-y-1.5">
        <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--dhr-muted)]">
          {lang === 'bn' ? 'লাইভ প্রিভিউ' : 'Live Preview'}
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-3 flex items-start gap-2.5 shadow-xs">
          <img
            src="/android-chrome-192x192.png"
            alt="DHR Bazar"
            className="w-8 h-8 rounded-lg shrink-0 object-cover border border-neutral-100"
          />
          <div className="min-w-0 flex-1 text-left">
            <div className="text-xs font-bold text-neutral-900 truncate">
              {title || 'DHR Bazar Order Update'}
            </div>
            <div className="text-[11px] text-neutral-600 line-clamp-2 mt-0.5">
              {message || 'Your order update message will appear here.'}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-[var(--dhr-muted)]">
          {lastResult ||
            (activeSubs === 0
              ? lang === 'bn'
                ? 'গ্রাহক ট্র্যাকিং পেজে "Allow Notifications" চাপলে সাবস্ক্রাইব হবে।'
                : 'Customers subscribe via "Allow Notifications" on the Tracking Page.'
              : lang === 'bn'
              ? 'পাঠালে গ্রাহকের মোবাইলে/ডেস্কটপে সরাসরি যাবে।'
              : 'Ready to deliver directly to subscribed devices.')}
        </span>
        <button
          type="button"
          disabled={sending}
          onClick={() => void handleSend()}
          className="h-9 px-4 rounded-xl bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 cursor-pointer shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>
            {sending
              ? lang === 'bn'
                ? 'পাঠানো হচ্ছে...'
                : 'Sending...'
              : lang === 'bn'
              ? 'Send Notification'
              : 'Send Notification'}
          </span>
        </button>
      </div>

      {logs.length > 0 && (
        <div className="pt-2 border-t border-[var(--dhr-border)] space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--dhr-muted)] flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>{lang === 'bn' ? 'পাঠানোর ইতিহাস' : 'Notification History'}</span>
          </div>
          <div className="space-y-1.5 max-h-36 overflow-y-auto">
            {logs.slice(0, 6).map((log) => (
              <div
                key={log.id}
                className="text-[11px] p-2 rounded-lg bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{log.title}</div>
                  <div className="text-[var(--dhr-muted)] truncate">{log.message}</div>
                </div>
                <div className="text-right shrink-0 tabular-nums text-[10px] text-[var(--dhr-muted)]">
                  <div className="font-semibold text-emerald-700">
                    {log.sentCount}/{log.totalSubscribers} sent
                  </div>
                  <div>
                    {new Date(log.createdAtIso).toLocaleDateString(
                      lang === 'bn' ? 'bn-BD' : 'en-GB'
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
