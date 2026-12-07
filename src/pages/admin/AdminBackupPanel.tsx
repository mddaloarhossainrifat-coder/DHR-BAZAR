import React, { useState } from 'react';
import {
  Clock,
  Database,
  Download,
  HardDriveDownload,
  History,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { ActionButtonLoader } from '../../components/BrandedLoader';
import { useStore } from '../../context/StoreContext';
import { fetchFullDatabaseBackupAdmin } from '../../services/firestoreService';
import { restoreVersionById } from '../../services/versionHistoryService';
import { SiteVersionSnapshot } from '../../types';

export const AdminBackupPanel: React.FC = () => {
  const { settings, adminAccount, siteVersions, showToast } = useStore();
  const [loading, setLoading] = useState(false);
  const [restoringVerId, setRestoringVerId] = useState<string | null>(null);
  const [confirmSnap, setConfirmSnap] = useState<SiteVersionSnapshot | null>(null);
  const [snapshot, setSnapshot] = useState<Awaited<
    ReturnType<typeof fetchFullDatabaseBackupAdmin>
  > | null>(null);

  const recentSnapshots = [...siteVersions]
    .sort((a, b) => (b.orderIndex || 0) - (a.orderIndex || 0))
    .slice(0, 8);

  const loadSnapshot = async () => {
    setLoading(true);
    try {
      const data = await fetchFullDatabaseBackupAdmin();
      setSnapshot(data);
      showToast('ডাটাবেজের সম্পূর্ণ ব্যাকআপ সফলভাবে প্রস্তুত হয়েছে!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ব্যাকআপ তৈরি করতে সমস্যা হয়েছে', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRestoreSnapshot = async () => {
    if (!confirmSnap) return;
    setRestoringVerId(confirmSnap.id);
    try {
      await restoreVersionById({
        targetVersion: confirmSnap,
        currentSettings: settings,
        actor: adminAccount,
      });
      showToast(
        `"${confirmSnap.actionLabelBn}" ব্যাকআপ থেকে ওয়েবসাইট ডিজাইন পুনরুদ্ধার হয়েছে!`,
        'success'
      );
      setConfirmSnap(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'পুনরুদ্ধার ব্যর্থ হয়েছে', 'error');
    } finally {
      setRestoringVerId(null);
    }
  };

  const downloadJson = (filename: string, payload: unknown) => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const collections: { key: keyof NonNullable<typeof snapshot>['collections']; label: string }[] = [
    { key: 'products', label: 'পণ্যসমূহ (Products)' },
    { key: 'categories', label: 'ক্যাটাগরি (Categories)' },
    { key: 'orders', label: 'অর্ডার তালিকা (Orders)' },
    { key: 'customers', label: 'ক্রেতা প্রোফাইল (Customers)' },
    { key: 'reviews', label: 'ক্রেতা রিভিউ (Reviews)' },
    { key: 'banners', label: 'হিরো ব্যানার (Banners)' },
    { key: 'coupons', label: 'ডিসকাউন্ট কুপন (Coupons)' },
    { key: 'locations', label: 'বাংলাদেশ লোকেশন' },
    { key: 'settings', label: 'ওয়েবসাইট ও ডিজাইন সেটিংস' },
    { key: 'newsletterSubscribers', label: 'নিউজলেটার সাবস্ক্রাইবার' },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <Database className="w-5 h-5 text-[var(--dhr-accent)]" />
            <span>ব্যাকআপ ও রিস্টোর সেন্টার (Backup &amp; Restore)</span>
          </h2>
          <p className="text-xs text-[var(--dhr-muted)]">
            সম্পূর্ণ ডাটাবেজ JSON ফাইল হিসেবে ডাউনলোড করুন অথবা সংরক্ষিত ওয়েবসাইট ডিজাইন স্ন্যাপশট এক ক্লিকে পুনরুদ্ধার করুন।
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={loadSnapshot}
          className="min-h-[40px] px-4 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {loading ? <ActionButtonLoader inverted /> : <RefreshCw className="w-4 h-4" />}
          <span>
            {loading
              ? 'ডাটাবেজ পড়া হচ্ছে...'
              : snapshot
              ? 'নতুন করে ব্যাকআপ তৈরি করুন'
              : 'সম্পূর্ণ JSON ব্যাকআপ প্রস্তুত করুন'}
          </span>
        </button>
      </div>

      {/* One-Click Saved Website Design Snapshot Restore */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              <History className="w-4 h-4 text-[var(--dhr-accent)]" />
              <span>এক-ক্লিকে পূর্বের ওয়েবসাইট ডিজাইন পুনরুদ্ধার (Snapshot Restore)</span>
            </h3>
            <p className="text-[11px] text-[var(--dhr-muted)] mt-0.5">
              এতে আপনার পণ্য, অর্ডার বা ক্রেতাদের কোনো ক্ষতি হবে না — শুধুমাত্র ডিজাইন, লোগো, রঙ, ব্যানার ও সেকশন আগের অবস্থায় ফিরবে।
            </p>
          </div>
        </div>

        {recentSnapshots.length === 0 ? (
          <div className="p-4 rounded-xl bg-[var(--dhr-surface)]/50 text-xs text-[var(--dhr-muted)]">
            এখনও কোনো ডিজাইন স্ন্যাপশট তৈরি হয়নি। &quot;লাইভ ওয়েবসাইট এডিটর&quot; বা &quot;পরিবর্তনের ইতিহাস&quot; থেকে প্রকাশ বা চেকপয়েন্ট সেভ করলে এখানে দেখা যাবে।
          </div>
        ) : (
          <div className="divide-y divide-[var(--dhr-border)]">
            {recentSnapshots.map((ver) => (
              <div
                key={ver.id}
                className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold truncate">{ver.actionLabelBn || ver.actionLabelEn}</div>
                  <div className="text-[11px] text-[var(--dhr-muted)] inline-flex items-center gap-2">
                    <Clock className="w-3 h-3" />
                    <span>{new Date(ver.createdAtIso).toLocaleString('bn-BD')}</span>
                    <span>· {ver.actorName}</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={restoringVerId === ver.id}
                  onClick={() => setConfirmSnap(ver)}
                  className="min-h-[36px] px-3 rounded-xl bg-[var(--dhr-surface)] hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{restoringVerId === ver.id ? 'রিস্টোর হচ্ছে...' : 'রিস্টোর করুন'}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {snapshot && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-sm font-bold">সম্পূর্ণ DHR Bazar Firestore আর্কাইভ</div>
              <div className="text-xs text-[var(--dhr-muted)]">
                প্রস্তুত হয়েছে: {new Date(snapshot.exportedAt).toLocaleString('bn-BD')}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                downloadJson(
                  `dhr-bazar-full-backup-${new Date().toISOString().slice(0, 10)}.json`,
                  snapshot
                )
              }
              className="min-h-[40px] px-5 rounded-xl bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <HardDriveDownload className="w-4 h-4" />
              <span>সম্পূর্ণ JSON ডাউনলোড করুন</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {collections.map((col) => {
              const items = snapshot.collections[col.key] || [];
              return (
                <div
                  key={String(col.key)}
                  className="p-4 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs text-[var(--dhr-muted)]">{col.label}</div>
                    <div className="text-xl font-bold tabular-nums">{items.length}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      downloadJson(
                        `dhr-bazar-${String(col.key)}-${new Date().toISOString().slice(0, 10)}.json`,
                        items
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-[var(--dhr-surface)] hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>JSON</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Restore Confirmation Modal */}
      {confirmSnap && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl">
            <div className="space-y-1">
              <h3 className="font-display text-base font-bold">স্ন্যাপশট রিস্টোর করবেন?</h3>
              <p className="text-xs text-[var(--dhr-muted)] leading-relaxed">
                &quot;{confirmSnap.actionLabelBn}&quot; স্ন্যাপশট থেকে ওয়েবসাইটের ডিজাইন ও কনফিগারেশন রিস্টোর হবে।
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={Boolean(restoringVerId)}
                onClick={() => setConfirmSnap(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={Boolean(restoringVerId)}
                onClick={() => void handleRestoreSnapshot()}
                className="min-h-[40px] px-4 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {restoringVerId ? 'রিস্টোর হচ্ছে...' : 'রিস্টোর নিশ্চিত করুন'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
