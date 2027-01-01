import React, { useEffect, useState } from 'react';
import { Bell, Send, Trash2, Users, User } from 'lucide-react';
import { CustomerNotification, CustomerProfile, Language } from '../../types';
import {
  createCustomerNotificationAdmin,
  deleteCustomerNotificationAdmin,
  subscribeAllCustomerNotificationsAdmin,
  toEpochMs,
} from '../../services/firestoreService';

interface CustomerNotificationsTabProps {
  lang: Language;
  customers: CustomerProfile[];
  actorName: string;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const CustomerNotificationsTab: React.FC<CustomerNotificationsTabProps> = ({
  lang,
  customers,
  actorName,
  onNotify,
}) => {
  const [sent, setSent] = useState<CustomerNotification[]>([]);
  const [target, setTarget] = useState<string>('all');
  const [type, setType] = useState<CustomerNotification['type']>('promo');
  const [titleEn, setTitleEn] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [messageEn, setMessageEn] = useState('');
  const [messageBn, setMessageBn] = useState('');
  const [link, setLink] = useState('/shop');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    return subscribeAllCustomerNotificationsAdmin(setSent);
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const te = (titleEn.trim() || titleBn.trim()).slice(0, 160);
    const tb = (titleBn.trim() || titleEn.trim()).slice(0, 160);
    const me = (messageEn.trim() || messageBn.trim()).slice(0, 600);
    const mb = (messageBn.trim() || messageEn.trim()).slice(0, 600);
    if (!te || !me) {
      onNotify(
        lang === 'bn' ? 'শিরোনাম ও বার্তা লিখুন' : 'Please enter a title and message',
        'error'
      );
      return;
    }

    setSending(true);
    try {
      await createCustomerNotificationAdmin({
        userId: target,
        titleEn: te,
        titleBn: tb,
        messageEn: me,
        messageBn: mb,
        type,
        link: link.trim() || undefined,
        createdBy: actorName,
      });
      setTitleEn('');
      setTitleBn('');
      setMessageEn('');
      setMessageBn('');
      onNotify(
        lang === 'bn' ? 'গ্রাহক নোটিফিকেশন পাঠানো হয়েছে' : 'Customer notification sent live',
        'success'
      );
    } catch {
      onNotify(lang === 'bn' ? 'পাঠাতে সমস্যা হয়েছে' : 'Failed to send notification', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleSend}
        className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-[var(--dhr-accent)]" />
          <h3 className="text-sm sm:text-base font-bold text-[var(--dhr-ink)]">
            {lang === 'bn' ? 'গ্রাহকদের নতুন নোটিফিকেশন পাঠান' : 'Send Customer Notification'}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--dhr-muted)]">
              {lang === 'bn' ? 'প্রাপক' : 'Recipient'}
            </span>
            <select
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm"
            >
              <option value="all">
                {lang === 'bn' ? 'সকল গ্রাহক (Broadcast)' : 'All Customers (Broadcast)'}
              </option>
              {customers.map((c) => (
                <option key={c.uid} value={c.uid}>
                  {c.name} ({c.phone || c.email || c.uid.slice(0, 6)})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--dhr-muted)]">
              {lang === 'bn' ? 'ধরণ' : 'Type'}
            </span>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as CustomerNotification['type'])}
              className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm"
            >
              <option value="promo">Promo / Offer</option>
              <option value="order_update">Order Update</option>
              <option value="reward">Reward Points</option>
              <option value="system">System Announcement</option>
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--dhr-muted)]">
              {lang === 'bn' ? 'লিংক (ঐচ্ছিক)' : 'Link (Optional)'}
            </span>
            <input
              type="text"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="/shop"
              className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--dhr-muted)]">Title (English)</span>
            <input
              type="text"
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              placeholder="Weekend Flash Sale is Live!"
              className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--dhr-muted)]">শিরোনাম (বাংলা)</span>
            <input
              type="text"
              value={titleBn}
              onChange={(e) => setTitleBn(e.target.value)}
              placeholder="ফ্ল্যাশ সেল শুরু হয়েছে!"
              className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--dhr-muted)]">Message (English)</span>
            <textarea
              rows={2}
              value={messageEn}
              onChange={(e) => setMessageEn(e.target.value)}
              placeholder="Save up to 30% on selected items today."
              className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--dhr-muted)]">বার্তা (বাংলা)</span>
            <textarea
              rows={2}
              value={messageBn}
              onChange={(e) => setMessageBn(e.target.value)}
              placeholder="নির্বাচিত পণ্যে ৩০% পর্যন্ত ছাড় চলছে।"
              className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sending ? '...' : lang === 'bn' ? 'নোটিফিকেশন পাঠান' : 'Send Notification'}</span>
          </button>
        </div>
      </form>

      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
        <h3 className="text-sm sm:text-base font-bold text-[var(--dhr-ink)]">
          {lang === 'bn' ? 'প্রেরিত গ্রাহক নোটিফিকেশন' : 'Sent Customer Notifications'} ({sent.length})
        </h3>
        {sent.length === 0 ? (
          <p className="text-xs text-[var(--dhr-muted)] py-5 text-center">
            {lang === 'bn' ? 'এখনো কোনো গ্রাহক নোটিফিকেশন পাঠানো হয়নি।' : 'No customer notifications sent yet.'}
          </p>
        ) : (
          <div className="divide-y divide-[var(--dhr-border)]/70">
            {sent.map((n) => (
              <div key={n.id} className="py-3 flex items-start justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[var(--dhr-ink)]">
                      {lang === 'bn' ? n.titleBn : n.titleEn}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--dhr-surface)] text-[var(--dhr-muted)] border border-[var(--dhr-border)]">
                      {n.userId === 'all' ? (
                        <>
                          <Users className="w-3 h-3" /> All Customers
                        </>
                      ) : (
                        <>
                          <User className="w-3 h-3" /> Targeted
                        </>
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--dhr-muted)]">
                    {lang === 'bn' ? n.messageBn : n.messageEn}
                  </p>
                  <div className="text-[11px] text-[var(--dhr-muted)]">
                    {toEpochMs(n.createdAt) ? new Date(toEpochMs(n.createdAt)).toLocaleString() : 'Just now'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteCustomerNotificationAdmin(n.id);
                    onNotify(lang === 'bn' ? 'মুছে ফেলা হয়েছে' : 'Deleted', 'info');
                  }}
                  aria-label="Delete notification"
                  className="p-1.5 text-[var(--dhr-muted)] hover:text-red-600 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
