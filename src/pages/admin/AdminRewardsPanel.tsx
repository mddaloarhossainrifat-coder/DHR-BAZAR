import React, { useEffect, useMemo, useState } from 'react';
import { Award, Coins, Plus, Minus, Save, Search, History } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  adjustCustomerRewardPointsAdmin,
  saveSettingsSectionAdmin,
  subscribeAllRewardTransactionsAdmin,
  toEpochMs,
} from '../../services/firestoreService';
import { CustomerProfile, Language, RewardSettings, RewardTransaction } from '../../types';

export const DEFAULT_REWARD_SETTINGS: RewardSettings = {
  enabled: true,
  pointsPer100Bdt: 5,
  pointValueBdt: 1,
  minRedeemPoints: 50,
  maxRedeemPercent: 25,
  welcomeBonusPoints: 0,
};

interface AdminRewardsPanelProps {
  lang: Language;
  customers: CustomerProfile[];
  onDirtyChange?: (dirty: boolean) => void;
}

export const AdminRewardsPanel: React.FC<AdminRewardsPanelProps> = ({
  lang,
  customers,
  onDirtyChange,
}) => {
  const { settings, adminAccount, showToast } = useStore();
  const [cfg, setCfg] = useState<RewardSettings>(settings.rewardSettings || DEFAULT_REWARD_SETTINGS);
  const [savingCfg, setSavingCfg] = useState(false);
  const [transactions, setTransactions] = useState<RewardTransaction[]>([]);
  const [search, setSearch] = useState('');

  const [selectedCustomer, setSelectedCustomer] = useState<CustomerProfile | null>(null);
  const [adjustDelta, setAdjustDelta] = useState<string>('50');
  const [adjustMode, setAdjustMode] = useState<'add' | 'deduct'>('add');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  useEffect(() => {
    setCfg(settings.rewardSettings || DEFAULT_REWARD_SETTINGS);
    onDirtyChange?.(false);
  }, [settings.rewardSettings, onDirtyChange]);

  useEffect(() => {
    return subscribeAllRewardTransactionsAdmin(setTransactions);
  }, []);

  const totalPointsInCirculation = useMemo(
    () => customers.reduce((sum, c) => sum + Math.max(0, Number(c.rewardPoints || 0)), 0),
    [customers]
  );

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = [...customers].sort(
      (a, b) => Number(b.rewardPoints || 0) - Number(a.rewardPoints || 0)
    );
    if (!q) return list;
    return list.filter((c) => `${c.name} ${c.phone || ''} ${c.email || ''}`.toLowerCase().includes(q));
  }, [customers, search]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCfg(true);
    try {
      await saveSettingsSectionAdmin('rewardSettings', {
        enabled: Boolean(cfg.enabled),
        pointsPer100Bdt: Math.max(0, Number(cfg.pointsPer100Bdt) || 0),
        pointValueBdt: Math.max(0.1, Number(cfg.pointValueBdt) || 1),
        minRedeemPoints: Math.max(0, Math.floor(Number(cfg.minRedeemPoints) || 0)),
        maxRedeemPercent: Math.min(100, Math.max(1, Number(cfg.maxRedeemPercent) || 25)),
        welcomeBonusPoints: Math.max(0, Math.floor(Number(cfg.welcomeBonusPoints) || 0)),
      });
      onDirtyChange?.(false);
      showToast(
        lang === 'bn' ? 'রিওয়ার্ড পয়েন্ট সেটিংস সংরক্ষিত হয়েছে' : 'Reward settings saved to Firestore',
        'success'
      );
    } catch {
      showToast(lang === 'bn' ? 'সংরক্ষণ করা যায়নি' : 'Failed to save reward settings', 'error');
    } finally {
      setSavingCfg(false);
    }
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    const rawAmt = Math.floor(Math.abs(Number(adjustDelta) || 0));
    if (rawAmt <= 0) {
      showToast(lang === 'bn' ? 'সঠিক পয়েন্ট সংখ্যা দিন' : 'Enter a valid points amount', 'error');
      return;
    }
    const delta = adjustMode === 'add' ? rawAmt : -rawAmt;
    setAdjusting(true);
    try {
      const next = await adjustCustomerRewardPointsAdmin({
        customer: selectedCustomer,
        delta,
        type: 'admin_adjust',
        reason:
          adjustReason.trim() ||
          (adjustMode === 'add' ? 'Bonus points granted by admin' : 'Points adjusted by admin'),
        createdBy: adminAccount?.name || adminAccount?.email || 'Admin',
      });
      setSelectedCustomer(null);
      setAdjustReason('');
      setAdjustDelta('50');
      showToast(
        lang === 'bn'
          ? `আপডেট সফল — নতুন ব্যালেন্স: ${next} পয়েন্ট`
          : `Updated balance to ${next} points`,
        'success'
      );
    } catch {
      showToast(lang === 'bn' ? 'পয়েন্ট আপডেট করা যায়নি' : 'Failed to adjust points', 'error');
    } finally {
      setAdjusting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[var(--dhr-ink)]">
              {lang === 'bn' ? 'রিওয়ার্ড পয়েন্ট ম্যানেজমেন্ট' : 'Reward Points'}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[var(--dhr-muted)]">
            {lang === 'bn'
              ? 'পয়েন্ট অর্জনের নিয়ম নির্ধারণ করুন, গ্রাহকের ব্যালেন্স আপডেট করুন এবং সকল লেনদেনের ইতিহাস দেখুন।'
              : 'Configure live earning/redemption rules, manage customer point balances, and inspect the Firestore ledger.'}
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-amber-900 shrink-0">
          <div className="text-[11px] font-semibold">
            {lang === 'bn' ? 'মোট সক্রিয় পয়েন্ট' : 'Total Points Balance'}
          </div>
          <div className="text-xl font-bold tabular-nums flex items-center gap-1.5">
            <Coins className="w-4 h-4" />
            {totalPointsInCirculation.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Reward Rules Form */}
      <form
        onSubmit={handleSaveConfig}
        className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm sm:text-base font-bold text-[var(--dhr-ink)]">
            {lang === 'bn' ? 'পয়েন্ট সিস্টেম নিয়মাবলী' : 'Program Rules'}
          </h3>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.enabled}
              onChange={(e) => {
                setCfg({ ...cfg, enabled: e.target.checked });
                onDirtyChange?.(true);
              }}
              className="w-4 h-4 rounded accent-[var(--dhr-accent)]"
            />
            <span>{lang === 'bn' ? 'সক্রিয়' : 'Enabled'}</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--dhr-muted)]">
              {lang === 'bn' ? 'প্রতি ৳১০০ অর্ডারে পয়েন্ট' : 'Points per ৳100'}
            </span>
            <input
              type="number"
              min={0}
              value={cfg.pointsPer100Bdt}
              onChange={(e) => {
                setCfg({ ...cfg, pointsPer100Bdt: Number(e.target.value) });
                onDirtyChange?.(true);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm tabular-nums"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--dhr-muted)]">
              {lang === 'bn' ? '১ পয়েন্টের মূল্য (৳)' : 'Value per Point (৳)'}
            </span>
            <input
              type="number"
              step="0.1"
              min={0.1}
              value={cfg.pointValueBdt}
              onChange={(e) => {
                setCfg({ ...cfg, pointValueBdt: Number(e.target.value) });
                onDirtyChange?.(true);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm tabular-nums"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--dhr-muted)]">
              {lang === 'bn' ? 'ন্যূনতম রিডিম পয়েন্ট' : 'Min Redeem Points'}
            </span>
            <input
              type="number"
              min={0}
              value={cfg.minRedeemPoints}
              onChange={(e) => {
                setCfg({ ...cfg, minRedeemPoints: Number(e.target.value) });
                onDirtyChange?.(true);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm tabular-nums"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--dhr-muted)]">
              {lang === 'bn' ? 'সর্বোচ্চ রিডিম (% সাবটোটাল)' : 'Max Redeem (% of Subtotal)'}
            </span>
            <input
              type="number"
              min={1}
              max={100}
              value={cfg.maxRedeemPercent}
              onChange={(e) => {
                setCfg({ ...cfg, maxRedeemPercent: Number(e.target.value) });
                onDirtyChange?.(true);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm tabular-nums"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingCfg}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{savingCfg ? (lang === 'bn' ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : lang === 'bn' ? 'নিয়ম সংরক্ষণ করুন' : 'Save Program Rules'}</span>
          </button>
        </div>
      </form>

      {/* Customer Balances */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm sm:text-base font-bold text-[var(--dhr-ink)]">
            {lang === 'bn' ? 'গ্রাহকদের পয়েন্ট ব্যালেন্স' : 'Customer Balances'}
          </h3>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[var(--dhr-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'bn' ? 'গ্রাহক খুঁজুন...' : 'Search customers...'}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[var(--dhr-border)] text-left text-[var(--dhr-muted)]">
                <th className="py-2 pr-3 font-semibold">{lang === 'bn' ? 'গ্রাহক' : 'Customer'}</th>
                <th className="py-2 px-3 font-semibold">{lang === 'bn' ? 'ফোন / ইমেইল' : 'Contact'}</th>
                <th className="py-2 px-3 text-right font-semibold">{lang === 'bn' ? 'পয়েন্ট' : 'Points'}</th>
                <th className="py-2 pl-3 text-right font-semibold">{lang === 'bn' ? 'অ্যাকশন' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--dhr-border)]/70">
              {filteredCustomers.slice(0, 50).map((c) => (
                <tr key={c.uid}>
                  <td className="py-2.5 pr-3 font-semibold">{c.name}</td>
                  <td className="py-2.5 px-3 text-[var(--dhr-muted)]">{c.phone || c.email || '—'}</td>
                  <td className="py-2.5 px-3 text-right font-bold tabular-nums text-amber-700">
                    {Math.max(0, Number(c.rewardPoints || 0)).toLocaleString()}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCustomer(c);
                        setAdjustMode('add');
                        setAdjustDelta('50');
                      }}
                      className="px-3 py-1 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-surface)] hover:bg-[var(--dhr-canvas)] text-xs font-semibold cursor-pointer"
                    >
                      {lang === 'bn' ? 'সমন্বয় করুন' : 'Adjust'}
                    </button>
                  </td>
                </tr>
              ))}
              {filteredCustomers.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-[var(--dhr-muted)]">
                    {lang === 'bn' ? 'কোনো গ্রাহক পাওয়া যায়নি' : 'No customers found'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Ledger */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[var(--dhr-muted)]" />
          <h3 className="text-sm sm:text-base font-bold text-[var(--dhr-ink)]">
            {lang === 'bn' ? 'সাম্প্রতিক পয়েন্ট লেনদেন' : 'Recent Points Ledger'}
          </h3>
        </div>
        {transactions.length === 0 ? (
          <p className="text-xs text-[var(--dhr-muted)] py-4 text-center">
            {lang === 'bn' ? 'এখনো কোনো পয়েন্ট লেনদেন হয়নি।' : 'No reward transactions recorded yet.'}
          </p>
        ) : (
          <div className="divide-y divide-[var(--dhr-border)]/70">
            {transactions.slice(0, 30).map((tx) => (
              <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--dhr-ink)] truncate">
                    {tx.customerName || tx.userId}
                  </div>
                  <div className="text-[11px] text-[var(--dhr-muted)] truncate">
                    {tx.reason} · {toEpochMs(tx.createdAt) ? new Date(toEpochMs(tx.createdAt)).toLocaleString() : 'Just now'}
                  </div>
                </div>
                <span
                  className={`font-bold tabular-nums shrink-0 ${
                    tx.delta >= 0 ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
                  {tx.delta >= 0 ? `+${tx.delta}` : tx.delta} pts
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Adjust Points Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <form
            onSubmit={handleAdjustSubmit}
            className="w-full max-w-md rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] p-5 space-y-4 shadow-2xl"
          >
            <div>
              <h3 className="text-base font-bold text-[var(--dhr-ink)]">
                {lang === 'bn' ? 'পয়েন্ট সমন্বয় করুন' : 'Adjust Customer Points'}
              </h3>
              <p className="text-xs text-[var(--dhr-muted)] mt-0.5">
                {selectedCustomer.name} · {lang === 'bn' ? 'বর্তমান:' : 'Current:'}{' '}
                <strong className="tabular-nums">{Number(selectedCustomer.rewardPoints || 0)}</strong> pts
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAdjustMode('add')}
                className={`h-9 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border cursor-pointer ${
                  adjustMode === 'add'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-[var(--dhr-surface)] border-[var(--dhr-border)]'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'পয়েন্ট যোগ' : 'Award Points'}
              </button>
              <button
                type="button"
                onClick={() => setAdjustMode('deduct')}
                className={`h-9 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border cursor-pointer ${
                  adjustMode === 'deduct'
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-[var(--dhr-surface)] border-[var(--dhr-border)]'
                }`}
              >
                <Minus className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'পয়েন্ট কর্তন' : 'Deduct Points'}
              </button>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--dhr-muted)]">
                {lang === 'bn' ? 'পয়েন্ট সংখ্যা' : 'Points Amount'}
              </span>
              <input
                type="number"
                min={1}
                required
                value={adjustDelta}
                onChange={(e) => setAdjustDelta(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm tabular-nums"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--dhr-muted)]">
                {lang === 'bn' ? 'কারণ / নোট' : 'Reason / Note'}
              </span>
              <input
                type="text"
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: লয়ালটি বোনাস' : 'e.g. Loyalty bonus'}
                className="w-full px-3 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)] text-sm"
              />
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="px-4 py-2 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={adjusting}
                className="px-4 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {adjusting ? '...' : lang === 'bn' ? 'নিশ্চিত করুন' : 'Confirm Update'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
