import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  Plus,
  RotateCcw,
  Trash2,
  Truck,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_TRACKING_STATUSES } from '../../data/initialData';
import { recordAdminAuditLog, saveSettingsSectionAdmin } from '../../services/firestoreService';
import { TrackingIconKey, TrackingStatusTemplate } from '../../types';
import { TRACKING_ICON_OPTIONS, TrackingStepIcon } from '../../components/TrackingIcon';

export const AdminTrackingPanel: React.FC = () => {
  const { settings, adminAccount, showToast, lang } = useStore();
  const [statuses, setStatuses] = useState<TrackingStatusTemplate[]>(
    settings.trackingStatuses || DEFAULT_TRACKING_STATUSES
  );
  const [editing, setEditing] = useState<TrackingStatusTemplate | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings.trackingStatuses?.length) {
      setStatuses([...settings.trackingStatuses].sort((a, b) => a.order - b.order));
    }
  }, [settings.trackingStatuses]);

  const persist = async (nextList: TrackingStatusTemplate[], toastMsg: string) => {
    setSaving(true);
    try {
      const normalized = nextList.map((item, idx) => ({ ...item, order: idx + 1 }));
      setStatuses(normalized);
      await saveSettingsSectionAdmin('trackingStatuses', normalized);
      if (adminAccount) {
        await recordAdminAuditLog(
          adminAccount,
          'tracking_statuses_updated',
          'settings',
          `Updated custom tracking timeline (${normalized.length} steps)`,
          'trackingStatuses'
        );
      }
      showToast(toastMsg, 'success');
    } finally {
      setSaving(false);
    }
  };

  const startNewStatus = () => {
    setEditing({
      id: `trk-${Date.now()}`,
      key: '',
      labelEn: '',
      labelBn: '',
      defaultNoteEn: '',
      defaultNoteBn: '',
      defaultDestinationEn: '',
      defaultDestinationBn: '',
      iconKey: 'truck',
      order: statuses.length + 1,
      isActive: true,
    });
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.labelEn.trim()) return;
    const cleanKey = (editing.key || editing.labelEn).trim();
    const updatedItem: TrackingStatusTemplate = {
      ...editing,
      key: cleanKey,
      labelEn: editing.labelEn.trim(),
      labelBn: editing.labelBn.trim() || editing.labelEn.trim(),
    };
    const exists = statuses.some((s) => s.id === updatedItem.id);
    const nextList = exists
      ? statuses.map((s) => (s.id === updatedItem.id ? updatedItem : s))
      : [...statuses, updatedItem];

    setEditing(null);
    await persist(
      nextList,
      lang === 'bn' ? 'ট্র্যাকিং স্ট্যাটাস সংরক্ষিত হয়েছে' : 'Tracking step saved!'
    );
  };

  const moveStep = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= statuses.length) return;
    const next = [...statuses];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    await persist(next, 'Tracking step order updated');
  };

  const handleDelete = async (id: string) => {
    const next = statuses.filter((s) => s.id !== id);
    await persist(next, 'Tracking step removed');
  };

  const handleRestoreDefaults = async () => {
    await persist(DEFAULT_TRACKING_STATUSES, 'Restored default tracking steps');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <Truck className="w-5 h-5 text-[var(--dhr-accent)]" />
            <span>
              {lang === 'bn'
                ? 'কাস্টম অর্ডার ট্র্যাকিং স্টুডিও'
                : 'Custom Order Tracking Studio'}
            </span>
          </h2>
          <p className="text-xs text-[var(--dhr-muted)] mt-0.5">
            {lang === 'bn'
              ? 'আনলিমিটেড ট্র্যাকিং স্টেপ তৈরি, এডিট, আইকন সেট এবং রি-অর্ডার করুন। ক্রেতারা শুধু Tracking ID দিয়েই অর্ডার দেখতে পারবেন।'
              : 'Create, edit, reorder unlimited tracking statuses with live icons and default destinations. Customers track via Tracking ID only.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRestoreDefaults}
            disabled={saving}
            className="px-3.5 py-2 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Defaults</span>
          </button>
          <button
            type="button"
            onClick={startNewStatus}
            className="px-4 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'bn' ? '+ নতুন ট্র্যাকিং স্টেপ' : '+ Add Tracking Step'}</span>
          </button>
        </div>
      </div>

      {editing && (
        <form
          onSubmit={handleSaveItem}
          className="bg-[var(--dhr-card)] border border-[var(--dhr-accent)]/40 rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm">
              {statuses.some((s) => s.id === editing.id)
                ? `Edit Step: ${editing.labelEn}`
                : 'New Custom Tracking Step'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs underline text-[var(--dhr-muted)]"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1">Step Label (English) *</label>
              <input
                required
                value={editing.labelEn}
                onChange={(e) => setEditing({ ...editing, labelEn: e.target.value })}
                placeholder="e.g. Arrived at Savar Hub"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">স্ট্যাটাস নাম (বাংলা)</label>
              <input
                value={editing.labelBn}
                onChange={(e) => setEditing({ ...editing, labelBn: e.target.value })}
                placeholder="যেমন: সাভার হাবে পৌঁছেছে"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Status Key (ID)</label>
              <input
                value={editing.key}
                onChange={(e) => setEditing({ ...editing, key: e.target.value })}
                placeholder="Auto from English Label if empty"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1">
                Default Destination (EN — Editable per Order)
              </label>
              <input
                value={editing.defaultDestinationEn || ''}
                onChange={(e) =>
                  setEditing({ ...editing, defaultDestinationEn: e.target.value })
                }
                placeholder="e.g. Dhaka Central Hub / Savar / Nabinagar"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">
                ডিফল্ট গন্তব্য (বাংলা)
              </label>
              <input
                value={editing.defaultDestinationBn || ''}
                onChange={(e) =>
                  setEditing({ ...editing, defaultDestinationBn: e.target.value })
                }
                placeholder="যেমন: সাভার / নবীনগর / ঢাকা হাব"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Default Note (EN)</label>
              <input
                value={editing.defaultNoteEn || ''}
                onChange={(e) => setEditing({ ...editing, defaultNoteEn: e.target.value })}
                placeholder="Parcel arrived at sorting facility"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">ডিফল্ট বার্তা (বাংলা)</label>
              <input
                value={editing.defaultNoteBn || ''}
                onChange={(e) => setEditing({ ...editing, defaultNoteBn: e.target.value })}
                placeholder="পার্সেলটি সর্টিং হাবে পৌঁছেছে"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold">Live Tracking Icon</label>
            <div className="flex flex-wrap gap-2">
              {TRACKING_ICON_OPTIONS.map((opt) => {
                const selected = editing.iconKey === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setEditing({ ...editing, iconKey: opt.key as TrackingIconKey })}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      selected
                        ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] border-transparent'
                        : 'bg-[var(--dhr-canvas)] border-[var(--dhr-border)]'
                    }`}
                  >
                    <TrackingStepIcon iconKey={opt.key} className="w-3.5 h-3.5" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Save Tracking Step</span>
          </button>
        </form>
      )}

      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl divide-y divide-[var(--dhr-border)]">
        {statuses.map((step, idx) => (
          <div
            key={step.id}
            className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[var(--dhr-surface)] text-[var(--dhr-accent)] flex items-center justify-center shrink-0">
                <TrackingStepIcon iconKey={step.iconKey} className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-bold flex items-center gap-2">
                  <span>
                    #{idx + 1} · {step.labelEn}
                  </span>
                  <span className="text-xs font-normal text-[var(--dhr-muted)]">
                    ({step.labelBn})
                  </span>
                </div>
                <div className="text-xs text-[var(--dhr-muted)] truncate">
                  Key: <span className="font-mono-tabular">{step.key}</span>
                  {step.defaultDestinationEn ? ` · Hub: ${step.defaultDestinationEn}` : ''}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={idx === 0 || saving}
                onClick={() => moveStep(idx, -1)}
                className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] disabled:opacity-30 cursor-pointer"
                title="Move Up"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={idx === statuses.length - 1 || saving}
                onClick={() => moveStep(idx, 1)}
                className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] disabled:opacity-30 cursor-pointer"
                title="Move Down"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  persist(
                    statuses.map((s) =>
                      s.id === step.id ? { ...s, isActive: !s.isActive } : s
                    ),
                    'Tracking step visibility updated'
                  )
                }
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  step.isActive
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                {step.isActive ? 'Active' : 'Hidden'}
              </button>
              <button
                type="button"
                onClick={() => setEditing(step)}
                className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] cursor-pointer"
                title="Edit"
              >
                <Edit3 className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={statuses.length <= 2 || saving}
                onClick={() => handleDelete(step.id)}
                className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-30 cursor-pointer"
                title="Delete"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
