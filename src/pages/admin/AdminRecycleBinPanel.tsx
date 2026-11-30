import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  RotateCcw,
  ShieldAlert,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  permanentlyDeleteRecycleBinItem,
  restoreRecycleBinItem,
} from '../../services/versionHistoryService';
import { RecycleBinItem, RecycleBinItemType } from '../../types';

const TYPE_META: Record<
  RecycleBinItemType,
  { labelBn: string; badgeClass: string }
> = {
  banner: {
    labelBn: 'ব্যানার',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  category: {
    labelBn: 'ক্যাটাগরি',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  coupon: {
    labelBn: 'কুপন',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  popup: {
    labelBn: 'পপআপ',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
  },
  builderSection: {
    labelBn: 'সেকশন',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
  },
  siteSnapshot: {
    labelBn: 'স্ন্যাপশট',
    badgeClass: 'bg-stone-100 text-stone-800 border-stone-300',
  },
};

export const AdminRecycleBinPanel: React.FC = () => {
  const { settings, recycleBin, showToast } = useStore();
  const [filterType, setFilterType] = useState<'all' | RecycleBinItemType>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmPermanentItem, setConfirmPermanentItem] = useState<RecycleBinItem | null>(null);

  const filteredItems = useMemo(() => {
    if (filterType === 'all') return recycleBin;
    return recycleBin.filter((item) => item.itemType === filterType);
  }, [recycleBin, filterType]);

  const handleRestore = async (item: RecycleBinItem) => {
    setBusyId(item.id);
    try {
      await restoreRecycleBinItem(item, settings);
      showToast(
        `"${item.titleBn || item.titleEn}" সফলভাবে পুনরুদ্ধার করা হয়েছে!`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'পুনরুদ্ধার ব্যর্থ হয়েছে', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handlePermanentDelete = async () => {
    if (!confirmPermanentItem) return;
    setBusyId(confirmPermanentItem.id);
    try {
      await permanentlyDeleteRecycleBinItem(confirmPermanentItem.id);
      showToast(
        `"${confirmPermanentItem.titleBn || confirmPermanentItem.titleEn}" স্থায়ীভাবে মুছে ফেলা হয়েছে।`,
        'info'
      );
      setConfirmPermanentItem(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'স্থায়ীভাবে মুছতে সমস্যা হয়েছে', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const filterTabs: { key: 'all' | RecycleBinItemType; label: string }[] = [
    { key: 'all', label: `সব (${recycleBin.length})` },
    { key: 'banner', label: 'ব্যানার' },
    { key: 'category', label: 'ক্যাটাগরি' },
    { key: 'coupon', label: 'কুপন' },
    { key: 'popup', label: 'পপআপ' },
    { key: 'builderSection', label: 'সেকশন' },
  ];

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-[var(--dhr-accent)]" />
              <span>রিসাইকেল বিন ও পুনরুদ্ধার (Recycle Bin)</span>
            </h2>
            <p className="text-xs text-[var(--dhr-muted)]">
              মুছে ফেলা ব্যানার, ক্যাটাগরি, কুপন, প্রোমো পপআপ এবং ওয়েবসাইট সেকশন এখানে নিরাপদ থাকে। যেকোনো সময় এক ক্লিকে পুনরুদ্ধার করতে পারবেন।
            </p>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-[var(--dhr-accent)]" />
            <span>ক্রেতার অর্ডার ও অ্যাকাউন্ট সম্পূর্ণ আলাদা ও সুরক্ষিত</span>
          </span>
        </div>

        {/* Type Filters */}
        <div className="flex flex-wrap gap-2">
          {filterTabs.map((tab) => {
            const active = filterType === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterType(tab.key)}
                className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                    : 'bg-[var(--dhr-surface)] text-[var(--dhr-ink)] hover:opacity-85'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Items List */}
      {filteredItems.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-center space-y-2.5">
          <Trash2 className="w-9 h-9 mx-auto text-[var(--dhr-muted)]" />
          <div className="text-sm font-bold">রিসাইকেল বিন খালি রয়েছে</div>
          <p className="text-xs text-[var(--dhr-muted)] max-w-md mx-auto">
            অ্যাডমিন প্যানেল থেকে কোনো ব্যানার, ক্যাটাগরি, কুপন, পপআপ বা ওয়েবসাইট সেকশন মুছলে তা প্রথমে এখানে জমা হবে।
          </p>
        </div>
      ) : (
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl divide-y divide-[var(--dhr-border)]">
          {filteredItems.map((item) => {
            const meta = TYPE_META[item.itemType] || TYPE_META.siteSnapshot;
            const isBusy = busyId === item.id;
            return (
              <div
                key={item.id}
                className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--dhr-surface)]/25 transition-colors"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${meta.badgeClass}`}
                    >
                      {meta.labelBn}
                    </span>
                    <span className="text-sm font-bold truncate">
                      {item.titleBn || item.titleEn}
                    </span>
                    {item.titleEn && item.titleBn && item.titleEn !== item.titleBn && (
                      <span className="text-xs text-[var(--dhr-muted)] truncate">
                        ({item.titleEn})
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--dhr-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5" />
                      মুছেছেন: {item.deletedBy || 'অ্যাডমিন'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {new Date(item.deletedAtIso).toLocaleString('bn-BD')}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleRestore(item)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isBusy ? 'পুনরুদ্ধার হচ্ছে...' : 'পুনরুদ্ধার করুন'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setConfirmPermanentItem(item)}
                    className="min-h-[38px] px-3.5 rounded-xl border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>স্থায়ীভাবে মুছুন</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Permanent Delete Confirmation Modal */}
      {confirmPermanentItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold">
                  স্থায়ীভাবে মুছে ফেলবেন?
                </h3>
                <p className="text-xs text-[var(--dhr-muted)] leading-relaxed">
                  &quot;{confirmPermanentItem.titleBn || confirmPermanentItem.titleEn}&quot; স্থায়ীভাবে মুছে ফেললে এটি আর কখনোই পুনরুদ্ধার করা যাবে না।
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={Boolean(busyId)}
                onClick={() => setConfirmPermanentItem(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={Boolean(busyId)}
                onClick={() => void handlePermanentDelete()}
                className="min-h-[40px] px-4 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {busyId ? 'মুছে ফেলা হচ্ছে...' : 'স্থায়ীভাবে মুছুন'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
