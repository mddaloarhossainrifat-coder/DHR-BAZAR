import React, { useState } from 'react';
import { Edit3, Plus, Trash2, X } from 'lucide-react';
import { CustomOrderStatus, Language, TrackingIconKey } from '../../types';
import { ORDER_STATUS_COLOR_PRESETS } from '../../data/orderStatuses';
import { TRACKING_ICON_OPTIONS, TrackingStepIcon } from '../../components/TrackingIcon';
import {
  deleteCustomOrderStatusAdmin,
  saveCustomOrderStatusAdmin,
} from '../../services/firestoreService';

interface CustomStatusModalProps {
  lang: Language;
  customStatuses: CustomOrderStatus[];
  onClose: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const CustomStatusModal: React.FC<CustomStatusModalProps> = ({
  lang,
  customStatuses,
  onClose,
  onToast,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameEn, setNameEn] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [descriptionBn, setDescriptionBn] = useState('');
  const [color, setColor] = useState('#7C3AED');
  const [iconKey, setIconKey] = useState<TrackingIconKey>('sparkles');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setNameEn('');
    setNameBn('');
    setDescriptionEn('');
    setDescriptionBn('');
    setColor('#7C3AED');
    setIconKey('sparkles');
    setIsActive(true);
  };

  const handleEdit = (status: CustomOrderStatus) => {
    setEditingId(status.id);
    setNameEn(status.nameEn);
    setNameBn(status.nameBn || '');
    setDescriptionEn(status.descriptionEn || '');
    setDescriptionBn(status.descriptionBn || '');
    setColor(status.color || '#7C3AED');
    setIconKey(status.iconKey || 'sparkles');
    setIsActive(status.isActive);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEn = nameEn.trim();
    const cleanBn = (nameBn || nameEn).trim();
    if (!cleanEn) {
      onToast(
        lang === 'bn' ? 'স্ট্যাটাসের নাম লিখুন।' : 'Please enter a status name.',
        'error'
      );
      return;
    }

    setSaving(true);
    try {
      const id =
        editingId ||
        `cs_${cleanEn
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 32)}_${Date.now().toString(36)}`;
      const key = editingId
        ? customStatuses.find((c) => c.id === editingId)?.key || cleanEn
        : cleanEn;

      await saveCustomOrderStatusAdmin(
        {
          id,
          key,
          nameEn: cleanEn,
          nameBn: cleanBn,
          descriptionEn: descriptionEn.trim(),
          descriptionBn: descriptionBn.trim(),
          color,
          iconKey,
          isActive,
        },
        !editingId
      );
      onToast(
        editingId
          ? lang === 'bn'
            ? 'কাস্টম স্ট্যাটাস আপডেট হয়েছে।'
            : 'Custom status updated.'
          : lang === 'bn'
          ? 'নতুন কাস্টম স্ট্যাটাস যুক্ত হয়েছে।'
          : 'Custom status created.',
        'success'
      );
      resetForm();
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'Failed to save custom status.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (status: CustomOrderStatus) => {
    try {
      await saveCustomOrderStatusAdmin(
        {
          id: status.id,
          key: status.key,
          nameEn: status.nameEn,
          nameBn: status.nameBn,
          descriptionEn: status.descriptionEn,
          descriptionBn: status.descriptionBn,
          color: status.color,
          iconKey: status.iconKey,
          isActive: !status.isActive,
        },
        false
      );
      onToast(
        !status.isActive
          ? lang === 'bn'
            ? 'স্ট্যাটাস চালু হয়েছে।'
            : 'Status enabled.'
          : lang === 'bn'
          ? 'স্ট্যাটাস বন্ধ করা হয়েছে।'
          : 'Status disabled.',
        'info'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update status.', 'error');
    }
  };

  const handleDelete = async (status: CustomOrderStatus) => {
    setDeletingId(status.id);
    try {
      await deleteCustomOrderStatusAdmin(status.id);
      if (editingId === status.id) resetForm();
      onToast(
        lang === 'bn'
          ? 'স্ট্যাটাসটি তালিকা থেকে মুছে ফেলা হয়েছে। পুরনো অর্ডারের টাইমলাইন অক্ষত থাকবে।'
          : 'Status deleted. Existing order timeline snapshots remain intact.',
        'success'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to delete status.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Custom Status Creator"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[var(--dhr-border)] bg-[var(--dhr-card)] flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold">
              {lang === 'bn' ? 'কাস্টম অর্ডার স্ট্যাটাস তৈরি ও পরিচালনা' : 'Create & Manage Custom Statuses'}
            </h3>
            <p className="text-[11px] text-[var(--dhr-muted)] mt-0.5">
              {lang === 'bn'
                ? 'কাস্টম স্ট্যাটাস ডিলিট করলেও পুরনো অর্ডারের টাইমলাইন থেকে মুছবে না।'
                : 'Deleting a custom status never removes it from past order timelines.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-xl border border-[var(--dhr-border)] flex items-center justify-center hover:bg-[var(--dhr-surface)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <form
            onSubmit={handleSave}
            className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--dhr-muted)]">
                {editingId
                  ? lang === 'bn'
                    ? 'স্ট্যাটাস এডিট করুন'
                    : 'Edit Custom Status'
                  : lang === 'bn'
                  ? 'নতুন স্ট্যাটাস'
                  : 'New Custom Status'}
              </span>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs text-[var(--dhr-muted)] hover:underline cursor-pointer"
                >
                  {lang === 'bn' ? 'নতুন তৈরি করুন' : 'Cancel edit'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold block">
                  {lang === 'bn' ? 'স্ট্যাটাসের নাম (English) *' : 'Status Name (English) *'}
                </label>
                <input
                  type="text"
                  required
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  placeholder="e.g. Waiting for Stock"
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] focus:outline-none focus:border-[var(--dhr-accent)]"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold block">
                  {lang === 'bn' ? 'স্ট্যাটাসের নাম (বাংলা)' : 'Status Name (Bangla)'}
                </label>
                <input
                  type="text"
                  value={nameBn}
                  onChange={(e) => setNameBn(e.target.value)}
                  placeholder="যেমন: স্টকের অপেক্ষায়"
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] focus:outline-none focus:border-[var(--dhr-accent)]"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold block">
                  {lang === 'bn' ? 'বিবরণ (English)' : 'Description (English)'}
                </label>
                <input
                  type="text"
                  value={descriptionEn}
                  onChange={(e) => setDescriptionEn(e.target.value)}
                  placeholder="Shown on customer tracking timeline"
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] focus:outline-none focus:border-[var(--dhr-accent)]"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold block">
                  {lang === 'bn' ? 'বিবরণ (বাংলা)' : 'Description (Bangla)'}
                </label>
                <input
                  type="text"
                  value={descriptionBn}
                  onChange={(e) => setDescriptionBn(e.target.value)}
                  placeholder="ট্র্যাকিং পেজে গ্রাহক দেখবেন"
                  className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] focus:outline-none focus:border-[var(--dhr-accent)]"
                />
              </div>
            </div>

            {/* Color Picker */}
            <div className="space-y-1.5 text-xs">
              <label className="font-semibold block">
                {lang === 'bn' ? 'স্ট্যাটাস কালার' : 'Status Color'}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {ORDER_STATUS_COLOR_PRESETS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                      color.toLowerCase() === hex.toLowerCase()
                        ? 'border-[var(--dhr-ink)] scale-110'
                        : 'border-white shadow-xs'
                    }`}
                    aria-label={hex}
                  />
                ))}
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-8 h-8 rounded-lg border border-[var(--dhr-border)] cursor-pointer bg-transparent"
                />
                <span className="font-mono-tabular text-[11px] text-[var(--dhr-muted)]">
                  {color.toUpperCase()}
                </span>
              </div>
            </div>

            {/* Icon Selector */}
            <div className="space-y-1.5 text-xs">
              <label className="font-semibold block">
                {lang === 'bn' ? 'আইকন নির্বাচন করুন' : 'Select Icon'}
              </label>
              <div className="grid grid-cols-6 sm:grid-cols-9 gap-1.5 max-h-32 overflow-y-auto p-1 border border-[var(--dhr-border)] rounded-xl bg-[var(--dhr-canvas)]">
                {TRACKING_ICON_OPTIONS.map((opt) => {
                  const selected = iconKey === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      title={opt.label}
                      onClick={() => setIconKey(opt.key)}
                      style={
                        selected
                          ? { backgroundColor: `${color}1A`, borderColor: color, color }
                          : undefined
                      }
                      className={`h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                        selected ? 'font-bold' : 'border-transparent hover:bg-[var(--dhr-surface)] text-[var(--dhr-muted)]'
                      }`}
                    >
                      <TrackingStepIcon iconKey={opt.key} className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Preview + Enable/Save */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--dhr-border)]">
              <div className="flex items-center gap-3">
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border"
                  style={{
                    backgroundColor: `${color}14`,
                    borderColor: `${color}55`,
                    color,
                  }}
                >
                  <TrackingStepIcon iconKey={iconKey} className="w-3.5 h-3.5" />
                  <span>{(lang === 'bn' ? nameBn || nameEn : nameEn) || 'Preview'}</span>
                </span>
                <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="rounded"
                  />
                  <span>{lang === 'bn' ? 'সক্রিয়' : 'Enabled'}</span>
                </label>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {saving
                    ? lang === 'bn'
                      ? 'সংরক্ষণ হচ্ছে...'
                      : 'Saving...'
                    : editingId
                    ? lang === 'bn'
                      ? 'আপডেট করুন'
                      : 'Update Status'
                    : lang === 'bn'
                    ? 'স্ট্যাটাস সেভ করুন'
                    : 'Save Status'}
                </span>
              </button>
            </div>
          </form>

          {/* Existing Custom Statuses List */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--dhr-muted)]">
              {lang === 'bn'
                ? `সংরক্ষিত কাস্টম স্ট্যাটাস (${customStatuses.length})`
                : `Saved Custom Statuses (${customStatuses.length})`}
            </h4>
            {customStatuses.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-[var(--dhr-border)] text-center text-xs text-[var(--dhr-muted)]">
                {lang === 'bn'
                  ? 'এখনো কোনো কাস্টম স্ট্যাটাস তৈরি করা হয়নি।'
                  : 'No custom statuses created yet.'}
              </div>
            ) : (
              <div className="space-y-2">
                {customStatuses.map((st) => (
                  <div
                    key={st.id}
                    className="p-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border"
                        style={{
                          backgroundColor: `${st.color}18`,
                          borderColor: `${st.color}50`,
                          color: st.color,
                        }}
                      >
                        <TrackingStepIcon iconKey={st.iconKey} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold flex items-center gap-1.5 flex-wrap">
                          <span>{st.nameEn}</span>
                          {st.nameBn && st.nameBn !== st.nameEn && (
                            <span className="text-[var(--dhr-muted)] font-medium">({st.nameBn})</span>
                          )}
                          {!st.isActive && (
                            <span className="px-1.5 py-0.5 rounded bg-[var(--dhr-surface)] text-[10px] text-[var(--dhr-muted)]">
                              {lang === 'bn' ? 'বন্ধ' : 'Disabled'}
                            </span>
                          )}
                        </div>
                        {(st.descriptionBn || st.descriptionEn) && (
                          <div className="text-[11px] text-[var(--dhr-muted)] truncate max-w-sm">
                            {lang === 'bn' ? st.descriptionBn || st.descriptionEn : st.descriptionEn || st.descriptionBn}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(st)}
                        className="h-8 px-2.5 rounded-lg border border-[var(--dhr-border)] text-[11px] font-semibold hover:bg-[var(--dhr-surface)] cursor-pointer"
                      >
                        {st.isActive
                          ? lang === 'bn'
                            ? 'বন্ধ'
                            : 'Disable'
                          : lang === 'bn'
                          ? 'চালু'
                          : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEdit(st)}
                        aria-label="Edit"
                        className="w-8 h-8 rounded-lg border border-[var(--dhr-border)] flex items-center justify-center hover:bg-[var(--dhr-surface)] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === st.id}
                        onClick={() => handleDelete(st)}
                        aria-label="Delete"
                        className="w-8 h-8 rounded-lg border border-red-200 bg-red-50 text-red-700 flex items-center justify-center hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
