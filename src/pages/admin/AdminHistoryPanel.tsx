import React, { useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  Clock,
  History,
  Redo2,
  RotateCcw,
  Undo2,
  UserCheck,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { recordGlobalVersion, restoreVersionById } from '../../services/versionHistoryService';
import { SiteVersionSnapshot } from '../../types';

const MODULE_LABELS_BN: Record<string, string> = {
  builder: 'ওয়েবসাইট এডিটর',
  theme: 'থিম ও রঙ',
  logo: 'লোগো ও ব্র্যান্ডিং',
  website: 'ওয়েবসাইট তথ্য',
  footer: 'ফুটার',
  contact: 'যোগাযোগ ও সোশ্যাল',
  sections: 'হোমপেজ ও মেনু',
  animations: 'অ্যানিমেশন স্টুডিও',
  history: 'ইতিহাস থেকে পুনরুদ্ধার',
  manual: 'ম্যানুয়াল চেকপয়েন্ট',
};

export const AdminHistoryPanel: React.FC = () => {
  const {
    settings,
    adminAccount,
    siteVersions,
    canGlobalUndo,
    canGlobalRedo,
    isUndoRedoBusy,
    globalUndo,
    globalRedo,
    showToast,
  } = useStore();

  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [confirmRestoreTarget, setConfirmRestoreTarget] = useState<SiteVersionSnapshot | null>(null);
  const [savingCheckpoint, setSavingCheckpoint] = useState(false);

  const activeVersionId = settings.versionControl?.activeVersionId;
  const orderedVersions = [...siteVersions].sort((a, b) => (b.orderIndex || 0) - (a.orderIndex || 0));

  const handleSaveCheckpoint = async () => {
    setSavingCheckpoint(true);
    try {
      await recordGlobalVersion({
        nextSettings: settings,
        previousSettings: settings,
        actor: adminAccount,
        actionLabelBn: 'ম্যানুয়াল স্ন্যাপশট সংরক্ষণ',
        actionLabelEn: 'Manual checkpoint saved',
        module: 'manual',
      });
      showToast('বর্তমান ওয়েবসাইট ডিজাইনের একটি নিরাপদ চেকপয়েন্ট সেভ হয়েছে!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'চেকপয়েন্ট সংরক্ষণ ব্যর্থ হয়েছে', 'error');
    } finally {
      setSavingCheckpoint(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!confirmRestoreTarget) return;
    setRestoringId(confirmRestoreTarget.id);
    try {
      await restoreVersionById({
        targetVersion: confirmRestoreTarget,
        currentSettings: settings,
        actor: adminAccount,
      });
      showToast(
        `সফলভাবে "${confirmRestoreTarget.actionLabelBn}" অবস্থায় ফিরিয়ে আনা হয়েছে!`,
        'success'
      );
      setConfirmRestoreTarget(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'পুনরুদ্ধার করতে সমস্যা হয়েছে', 'error');
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header + Quick Undo/Redo + Checkpoint */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <History className="w-5 h-5 text-[var(--dhr-accent)]" />
            <span>পরিবর্তনের ইতিহাস ও রিস্টোর (Version History)</span>
          </h2>
          <p className="text-xs text-[var(--dhr-muted)]">
            লোগো, রঙ, ফন্ট, ব্যানার, ফুটার ও লেআউট পরিবর্তনের প্রতিটি ধাপ ডাটাবেজে স্থায়ীভাবে সংরক্ষিত থাকে — রিফ্রেশ বা লগআউট করলেও হারায় না।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!canGlobalUndo || isUndoRedoBusy}
            onClick={() => void globalUndo()}
            className="min-h-[40px] px-3.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] hover:bg-[var(--dhr-surface)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Undo2 className="w-4 h-4" />
            <span>পূর্বাবস্থায় ফেরান (Undo)</span>
          </button>

          <button
            type="button"
            disabled={!canGlobalRedo || isUndoRedoBusy}
            onClick={() => void globalRedo()}
            className="min-h-[40px] px-3.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] hover:bg-[var(--dhr-surface)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Redo2 className="w-4 h-4" />
            <span>পুনরায় করুন (Redo)</span>
          </button>

          <button
            type="button"
            disabled={savingCheckpoint}
            onClick={handleSaveCheckpoint}
            className="min-h-[40px] px-4 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <BookmarkPlus className="w-4 h-4" />
            <span>{savingCheckpoint ? 'সংরক্ষণ হচ্ছে...' : 'বর্তমান অবস্থার চেকপয়েন্ট সেভ করুন'}</span>
          </button>
        </div>
      </div>

      {/* Version Timeline List */}
      {orderedVersions.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-center space-y-3">
          <History className="w-9 h-9 mx-auto text-[var(--dhr-muted)]" />
          <div className="text-sm font-bold">এখনও কোনো পরিবর্তনের ইতিহাস সংরক্ষিত হয়নি</div>
          <p className="text-xs text-[var(--dhr-muted)] max-w-md mx-auto">
            লাইভ ওয়েবসাইট এডিটর, থিম, লোগো বা ফুটারে কোনো পরিবর্তন করলেই স্বয়ংক্রিয়ভাবে এখানে একটি ভার্সন সেভ হয়ে যাবে। চাইলে ওপরের বোতামে ক্লিক করে এখনই একটি চেকপয়েন্ট সেভ করতে পারেন।
          </p>
        </div>
      ) : (
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl divide-y divide-[var(--dhr-border)]">
          {orderedVersions.map((ver, idx) => {
            const isActive =
              activeVersionId ? ver.id === activeVersionId : idx === 0;
            const modLabel = MODULE_LABELS_BN[ver.module] || ver.module;
            const sectionCount = ver.snapshot?.builderPublished?.sections?.length || 0;

            return (
              <div
                key={ver.id}
                className={`p-4 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                  isActive ? 'bg-[var(--dhr-surface)]/55' : 'hover:bg-[var(--dhr-surface)]/25'
                }`}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[var(--dhr-ink)]">
                      {ver.actionLabelBn || ver.actionLabelEn}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[var(--dhr-surface)] border border-[var(--dhr-border)] text-[10px] font-semibold">
                      {modLabel}
                    </span>
                    {isActive && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        বর্তমান সক্রিয় অবস্থা
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--dhr-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5" />
                      {ver.actorName || 'অ্যাডমিন'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {new Date(ver.createdAtIso).toLocaleString('bn-BD')}
                    </span>
                    <span>{sectionCount}টি সেকশন</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={restoringId === ver.id}
                    onClick={() => setConfirmRestoreTarget(ver)}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                      isActive
                        ? 'border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] hover:bg-[var(--dhr-surface)]'
                        : 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] hover:opacity-95'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>
                      {restoringId === ver.id ? 'ফিরিয়ে আনা হচ্ছে...' : 'এই সংস্করণে ফিরুন'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Restore Confirmation Modal */}
      {confirmRestoreTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="space-y-1.5">
              <h3 className="font-display text-base font-bold">
                পূর্বের সংস্করণ পুনরুদ্ধার করবেন?
              </h3>
              <p className="text-xs text-[var(--dhr-muted)] leading-relaxed">
                আপনি কি নিশ্চিতভাবে{' '}
                <strong className="text-[var(--dhr-ink)]">
                  "{confirmRestoreTarget.actionLabelBn}"
                </strong>{' '}
                অবস্থায় ওয়েবসাইটের ডিজাইন ও সেটিংস ফিরিয়ে নিতে চান? (পণ্য, অর্ডার ও ক্রেতাদের কোনো তথ্য মুছবে না।)
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={Boolean(restoringId)}
                onClick={() => setConfirmRestoreTarget(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={Boolean(restoringId)}
                onClick={handleConfirmRestore}
                className="min-h-[40px] px-4 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {restoringId ? 'ফিরিয়ে আনা হচ্ছে...' : 'নিশ্চিত পুনরুদ্ধার করুন'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
