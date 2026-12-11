import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Edit3,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ActionButtonLoader } from '../BrandedLoader';
import { Language } from '../../types';
import {
  AiMemoryCategory,
  AiMemoryRecord,
  AiMemoryScope,
  createAiMemory,
  deleteAiMemory,
  subscribeAiMemories,
  updateAiMemory,
} from '../../services/airaService';

interface AiraMemoryPanelProps {
  lang: Language;
  adminUid: string;
  isOwner: boolean;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const CATEGORY_OPTIONS: Array<{ value: AiMemoryCategory; labelBn: string; labelEn: string }> = [
  { value: 'business', labelBn: 'ব্যবসা ও স্টোর', labelEn: 'Business & Store' },
  { value: 'task', labelBn: 'কাজ ও রিমাইন্ডার', labelEn: 'Task & Reminder' },
  { value: 'goal', labelBn: 'লক্ষ্য ও পরিকল্পনা', labelEn: 'Goal & Plan' },
  { value: 'decision', labelBn: 'গুরুত্বপূর্ণ সিদ্ধান্ত', labelEn: 'Decision' },
  { value: 'style', labelBn: 'কথোপকথনের স্টাইল', labelEn: 'Communication Style' },
  { value: 'preference', labelBn: 'পছন্দ-অপছন্দ', labelEn: 'Preference' },
  { value: 'topic', labelBn: 'আলোচনার বিষয়', labelEn: 'Topic & Note' },
];

const IMPORTANCE_LABEL: Record<'high' | 'medium' | 'low', { bn: string; en: string }> = {
  high: { bn: 'উচ্চ গুরুত্ব', en: 'High' },
  medium: { bn: 'মাঝারি', en: 'Medium' },
  low: { bn: 'সাধারণ', en: 'Low' },
};

export const AiraMemoryPanel: React.FC<AiraMemoryPanelProps> = ({
  lang,
  adminUid,
  isOwner,
  showToast,
}) => {
  const [memories, setMemories] = useState<AiMemoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'business' | 'personal'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AiMemoryCategory>('all');

  // Create form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newScope, setNewScope] = useState<AiMemoryScope>('business');
  const [newCategory, setNewCategory] = useState<AiMemoryCategory>('business');
  const [newImportance, setNewImportance] = useState<'high' | 'medium' | 'low'>('medium');
  const [creating, setCreating] = useState(false);

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editScope, setEditScope] = useState<AiMemoryScope>('business');
  const [editCategory, setEditCategory] = useState<AiMemoryCategory>('business');
  const [editImportance, setEditImportance] = useState<'high' | 'medium' | 'low'>('medium');
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete inline confirm
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!adminUid) return;
    setLoading(true);
    const unsub = subscribeAiMemories(
      adminUid,
      isOwner,
      (list) => {
        setMemories(list);
        setSyncError(null);
        setLoading(false);
      },
      (err) => {
        setSyncError(err.message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [adminUid, isOwner]);

  // If user is not owner, lock scopeFilter away from personal
  useEffect(() => {
    if (!isOwner && scopeFilter === 'personal') {
      setScopeFilter('all');
    }
    if (!isOwner && newScope === 'personal') {
      setNewScope('business');
    }
  }, [isOwner, scopeFilter, newScope]);

  const counts = useMemo(() => {
    const active = memories.filter((m) => m.status === 'active').length;
    const completed = memories.filter((m) => m.status === 'completed').length;
    const personal = memories.filter((m) => m.scope === 'personal').length;
    const business = memories.filter((m) => m.scope === 'business').length;
    return { total: memories.length, active, completed, personal, business };
  }, [memories]);

  const filteredMemories = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return memories.filter((m) => {
      if (!isOwner && m.scope === 'personal') return false;
      if (scopeFilter !== 'all' && m.scope !== scopeFilter) return false;
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
      if (q) {
        return (
          m.title.toLowerCase().includes(q) ||
          m.content.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q) ||
          (m.tags || []).some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [memories, isOwner, scopeFilter, statusFilter, categoryFilter, searchTerm]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim() || creating) return;
    setCreating(true);
    try {
      const effectiveScope: AiMemoryScope = isOwner ? newScope : 'business';
      await createAiMemory(adminUid, isOwner, {
        scope: effectiveScope,
        category: newCategory,
        title: newTitle.trim(),
        content: newContent.trim(),
        importance: newImportance,
      });
      setNewTitle('');
      setNewContent('');
      setShowCreateForm(false);
      showToast(
        lang === 'bn' ? 'আয়রার মেমোরিতে সংরক্ষিত হয়েছে' : 'Saved to AIRA memory',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save memory', 'error');
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (mem: AiMemoryRecord) => {
    setEditingId(mem.id);
    setEditTitle(mem.title);
    setEditContent(mem.content);
    setEditScope(isOwner ? mem.scope : 'business');
    setEditCategory(mem.category);
    setEditImportance(mem.importance);
  };

  const handleSaveEdit = async (memoryId: string) => {
    if (!editTitle.trim() || !editContent.trim() || savingEdit) return;
    setSavingEdit(true);
    try {
      await updateAiMemory(memoryId, isOwner, {
        scope: isOwner ? editScope : 'business',
        category: editCategory,
        title: editTitle.trim(),
        content: editContent.trim(),
        importance: editImportance,
      });
      setEditingId(null);
      showToast(lang === 'bn' ? 'মেমোরি আপডেট হয়েছে' : 'Memory updated', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update memory', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleTaskStatus = async (mem: AiMemoryRecord) => {
    setBusyId(mem.id);
    try {
      const nextStatus = mem.status === 'completed' ? 'active' : 'completed';
      await updateAiMemory(mem.id, isOwner, { status: nextStatus });
      showToast(
        nextStatus === 'completed'
          ? lang === 'bn'
            ? 'সম্পন্ন হিসেবে চিহ্নিত হয়েছে'
            : 'Marked completed'
          : lang === 'bn'
          ? 'সক্রিয় অবস্থায় ফেরানো হয়েছে'
          : 'Reopened',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update status', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (memoryId: string) => {
    setBusyId(memoryId);
    try {
      await deleteAiMemory(memoryId);
      setConfirmDeleteId(null);
      showToast(lang === 'bn' ? 'মেমোরি মুছে ফেলা হয়েছে' : 'Memory deleted', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const getCategoryLabel = (cat: AiMemoryCategory) => {
    const found = CATEGORY_OPTIONS.find((c) => c.value === cat);
    return found ? (lang === 'bn' ? found.labelBn : found.labelEn) : cat;
  };

  return (
    <div className="space-y-4">
      {/* Header & Overview Metrics */}
      <div className="rounded-2xl border border-[#7A4E2D]/15 bg-white p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#1F1A16] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#7A4E2D]" />
              <span>
                {lang === 'bn' ? 'আয়রার স্মৃতি ও নোট (Persistent Memory)' : 'AIRA Persistent Memory'}
              </span>
            </h3>
            <p className="text-xs text-[#6B5E52] mt-1 max-w-2xl leading-relaxed">
              {lang === 'bn'
                ? 'আয়রা আপনার স্টাইল, কাজ, লক্ষ্য ও গুরুত্বপূর্ণ ব্যবসার তথ্য বেছে বেছে মনে রাখে। আপনি এখান থেকে যেকোনো মেমোরি যোগ, সম্পাদনা বা মুছে ফেলতে পারবেন।'
                : 'AIRA selectively remembers helpful goals, tasks, preferences, and store context across sessions. Inspect, edit, complete, or remove any memory below.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#7A4E2D] px-3.5 py-2 text-xs font-bold text-[#FFFDF8] hover:bg-[#633D21] transition cursor-pointer shadow-xs"
          >
            {showCreateForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>
              {showCreateForm
                ? lang === 'bn'
                  ? 'ফর্ম বন্ধ করুন'
                  : 'Close Form'
                : lang === 'bn'
                ? 'নতুন মেমোরি যোগ করুন'
                : 'Add Memory'}
            </span>
          </button>
        </div>

        {/* Clean metric summary line */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-xl border border-[#1F1A16]/10 bg-[#FFFDF8] p-3">
            <div className="text-[11px] text-[#6B5E52]">
              {lang === 'bn' ? 'মোট সংরক্ষিত' : 'Total Memories'}
            </div>
            <div className="text-lg font-bold text-[#1F1A16] tabular-nums mt-0.5">
              {counts.total}
            </div>
          </div>
          <div className="rounded-xl border border-[#1F1A16]/10 bg-[#FFFDF8] p-3">
            <div className="text-[11px] text-[#6B5E52]">
              {lang === 'bn' ? 'সক্রিয় / চলমান' : 'Active'}
            </div>
            <div className="text-lg font-bold text-[#7A4E2D] tabular-nums mt-0.5">
              {counts.active}
            </div>
          </div>
          <div className="rounded-xl border border-[#1F1A16]/10 bg-[#FFFDF8] p-3">
            <div className="text-[11px] text-[#6B5E52]">
              {lang === 'bn' ? 'ব্যবসা (Business)' : 'Business Scope'}
            </div>
            <div className="text-lg font-bold text-[#1F1A16] tabular-nums mt-0.5">
              {counts.business}
            </div>
          </div>
          <div className="rounded-xl border border-[#1F1A16]/10 bg-[#FFFDF8] p-3">
            <div className="text-[11px] text-[#6B5E52]">
              {isOwner
                ? lang === 'bn'
                  ? 'ব্যক্তিগত (Owner)'
                  : 'Personal (Owner)'
                : lang === 'bn'
                ? 'সম্পন্ন কাজ'
                : 'Completed'}
            </div>
            <div className="text-lg font-bold text-[#1F1A16] tabular-nums mt-0.5">
              {isOwner ? counts.personal : counts.completed}
            </div>
          </div>
        </div>

        {!isOwner && (
          <div className="rounded-xl border border-[#7A4E2D]/20 bg-[#F3EBDD]/55 p-3 text-xs text-[#1F1A16] flex items-start gap-2">
            <Lock className="w-4 h-4 text-[#7A4E2D] shrink-0 mt-0.5" />
            <span>
              {lang === 'bn'
                ? 'স্টাফ/ম্যানেজার অ্যাকাউন্ট থেকে শুধুমাত্র আপনার নিজস্ব ব্যবসার নোট ও কাজ সংরক্ষণ করা যায়। স্টোর মালিকের ব্যক্তিগত (Personal) মেমোরি কঠোরভাবে সুরক্ষিত এবং এখানে দৃশ্যমান নয়।'
                : 'Staff and manager accounts are scoped to Business memories only. Store owner Personal memories are strictly isolated and inaccessible.'}
            </span>
          </div>
        )}
      </div>

      {/* Add Memory Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-[#7A4E2D]/25 bg-[#FFFDF8] p-4 sm:p-5 space-y-3.5 shadow-xs"
        >
          <div className="text-xs font-bold text-[#7A4E2D] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'আয়রাকে নতুন তথ্য মনে রাখতে বলুন' : 'Save New Memory for AIRA'}</span>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
                {lang === 'bn' ? 'শিরোনাম *' : 'Title *'}
              </label>
              <input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'যেমন: সকাল ১০টায় স্টক চেক করা'
                    : 'e.g. Check low-stock fabrics every morning'
                }
                className="w-full h-9 px-3 rounded-xl border border-[#1F1A16]/15 bg-white text-xs text-[#1F1A16]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
                {lang === 'bn' ? 'গুরুত্ব' : 'Importance'}
              </label>
              <select
                value={newImportance}
                onChange={(e) => setNewImportance(e.target.value as 'high' | 'medium' | 'low')}
                className="w-full h-9 px-3 rounded-xl border border-[#1F1A16]/15 bg-white text-xs text-[#1F1A16]"
              >
                <option value="high">{lang === 'bn' ? 'উচ্চ' : 'High'}</option>
                <option value="medium">{lang === 'bn' ? 'মাঝারি' : 'Medium'}</option>
                <option value="low">{lang === 'bn' ? 'সাধারণ' : 'Low'}</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
                {lang === 'bn' ? 'ক্যাটাগরি' : 'Category'}
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as AiMemoryCategory)}
                className="w-full h-9 px-3 rounded-xl border border-[#1F1A16]/15 bg-white text-xs text-[#1F1A16]"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {lang === 'bn' ? opt.labelBn : opt.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
                {lang === 'bn' ? 'প্রাইভেসি স্কোপ' : 'Privacy Scope'}
              </label>
              {isOwner ? (
                <select
                  value={newScope}
                  onChange={(e) => setNewScope(e.target.value as AiMemoryScope)}
                  className="w-full h-9 px-3 rounded-xl border border-[#1F1A16]/15 bg-white text-xs text-[#1F1A16]"
                >
                  <option value="business">
                    {lang === 'bn' ? 'ব্যবসা (Business)' : 'Business'}
                  </option>
                  <option value="personal">
                    {lang === 'bn' ? 'ব্যক্তিগত (Personal · Owner Only)' : 'Personal (Owner Only)'}
                  </option>
                </select>
              ) : (
                <div className="h-9 px-3 rounded-xl border border-[#1F1A16]/15 bg-[#F3EBDD]/60 text-xs text-[#6B5E52] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#7A4E2D]" />
                  <span>{lang === 'bn' ? 'ব্যবসা (Business Only)' : 'Business Only'}</span>
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#6B5E52] mb-1">
              {lang === 'bn' ? 'বিস্তারিত তথ্য *' : 'Memory Details *'}
            </label>
            <textarea
              required
              rows={3}
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'আয়রা কী মনে রাখবে তা পরিষ্কারভাবে লিখুন...'
                  : 'Write the preference, reminder, goal, or business context...'
              }
              className="w-full p-3 rounded-xl border border-[#1F1A16]/15 bg-white text-xs text-[#1F1A16]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-3.5 py-2 rounded-xl border border-[#1F1A16]/15 text-xs font-semibold text-[#6B5E52] cursor-pointer"
            >
              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 rounded-xl bg-[#7A4E2D] text-xs font-bold text-[#FFFDF8] hover:bg-[#633D21] disabled:opacity-60 cursor-pointer inline-flex items-center gap-1.5"
            >
              {creating ? (
                <ActionButtonLoader inverted label={lang === 'bn' ? 'সংরক্ষণ হচ্ছে...' : 'Saving...'} />
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Memory'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters Bar */}
      <div className="rounded-2xl border border-[#1F1A16]/10 bg-white p-3.5 flex flex-wrap items-center gap-2.5 shadow-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#6B5E52] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={lang === 'bn' ? 'স্মৃতি বা নোট খুঁজুন...' : 'Search memories...'}
            className="w-full h-9 pl-8 pr-3 rounded-xl border border-[#1F1A16]/15 bg-[#FFFDF8] text-xs text-[#1F1A16]"
          />
        </div>

        <div className="inline-flex rounded-xl bg-[#F3EBDD] p-1 text-xs">
          <button
            type="button"
            onClick={() => setScopeFilter('all')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition ${
              scopeFilter === 'all' ? 'bg-[#7A4E2D] text-[#FFFDF8]' : 'text-[#1F1A16]'
            }`}
          >
            {lang === 'bn' ? 'সব' : 'All'}
          </button>
          <button
            type="button"
            onClick={() => setScopeFilter('business')}
            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition ${
              scopeFilter === 'business' ? 'bg-[#7A4E2D] text-[#FFFDF8]' : 'text-[#1F1A16]'
            }`}
          >
            {lang === 'bn' ? 'ব্যবসা' : 'Business'}
          </button>
          {isOwner && (
            <button
              type="button"
              onClick={() => setScopeFilter('personal')}
              className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition ${
                scopeFilter === 'personal' ? 'bg-[#7A4E2D] text-[#FFFDF8]' : 'text-[#1F1A16]'
              }`}
            >
              {lang === 'bn' ? 'ব্যক্তিগত' : 'Personal'}
            </button>
          )}
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'completed')}
          className="h-9 px-2.5 rounded-xl border border-[#1F1A16]/15 bg-[#FFFDF8] text-xs font-medium text-[#1F1A16]"
        >
          <option value="all">{lang === 'bn' ? 'সব অবস্থা' : 'All Status'}</option>
          <option value="active">{lang === 'bn' ? 'সক্রিয়' : 'Active'}</option>
          <option value="completed">{lang === 'bn' ? 'সম্পন্ন' : 'Completed'}</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | AiMemoryCategory)}
          className="h-9 px-2.5 rounded-xl border border-[#1F1A16]/15 bg-[#FFFDF8] text-xs font-medium text-[#1F1A16]"
        >
          <option value="all">{lang === 'bn' ? 'সব ক্যাটাগরি' : 'All Categories'}</option>
          {CATEGORY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {lang === 'bn' ? opt.labelBn : opt.labelEn}
            </option>
          ))}
        </select>
      </div>

      {syncError && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 text-amber-700" />
          <span>{syncError}</span>
        </div>
      )}

      {/* Memories List */}
      {loading ? (
        <div className="rounded-2xl border border-[#1F1A16]/10 bg-white p-8 text-center text-xs text-[#6B5E52]">
          {lang === 'bn' ? 'মেমোরি লোড হচ্ছে...' : 'Loading AIRA memories...'}
        </div>
      ) : filteredMemories.length === 0 ? (
        <div className="rounded-2xl border border-[#1F1A16]/10 bg-white p-8 text-center space-y-2">
          <p className="text-sm font-bold text-[#1F1A16]">
            {lang === 'bn' ? 'কোনো মেমোরি পাওয়া যায়নি' : 'No matching memories found'}
          </p>
          <p className="text-xs text-[#6B5E52] max-w-md mx-auto">
            {lang === 'bn'
              ? 'চ্যাটে আয়রার সাথে কথা বললে সে গুরুত্বপূর্ণ লক্ষ্য, কাজ এবং পছন্দের কথা নিজে থেকেই মনে রাখবে অথবা আপনি উপরের বাটন থেকে যোগ করতে পারেন।'
              : 'Chat naturally with AIRA and she will save useful tasks, goals, and preferences — or click Add Memory above.'}
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-3">
          {filteredMemories.map((mem) => {
            const isEditing = editingId === mem.id;
            const isCompleted = mem.status === 'completed';

            return (
              <div
                key={mem.id}
                className={`rounded-2xl border bg-white p-4 space-y-2.5 shadow-xs transition ${
                  isCompleted ? 'border-[#1F1A16]/10 opacity-75' : 'border-[#7A4E2D]/18'
                }`}
              >
                {isEditing ? (
                  <div className="space-y-2.5">
                    <input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl border border-[#1F1A16]/15 bg-[#FFFDF8] text-xs font-bold text-[#1F1A16]"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value as AiMemoryCategory)}
                        className="h-8 px-2 rounded-lg border border-[#1F1A16]/15 bg-[#FFFDF8] text-[11px]"
                      >
                        {CATEGORY_OPTIONS.map((c) => (
                          <option key={c.value} value={c.value}>
                            {lang === 'bn' ? c.labelBn : c.labelEn}
                          </option>
                        ))}
                      </select>
                      <select
                        value={editImportance}
                        onChange={(e) =>
                          setEditImportance(e.target.value as 'high' | 'medium' | 'low')
                        }
                        className="h-8 px-2 rounded-lg border border-[#1F1A16]/15 bg-[#FFFDF8] text-[11px]"
                      >
                        <option value="high">{lang === 'bn' ? 'উচ্চ' : 'High'}</option>
                        <option value="medium">{lang === 'bn' ? 'মাঝারি' : 'Medium'}</option>
                        <option value="low">{lang === 'bn' ? 'সাধারণ' : 'Low'}</option>
                      </select>
                      {isOwner ? (
                        <select
                          value={editScope}
                          onChange={(e) => setEditScope(e.target.value as AiMemoryScope)}
                          className="h-8 px-2 rounded-lg border border-[#1F1A16]/15 bg-[#FFFDF8] text-[11px]"
                        >
                          <option value="business">Business</option>
                          <option value="personal">Personal</option>
                        </select>
                      ) : (
                        <div className="h-8 px-2 rounded-lg bg-[#F3EBDD] text-[11px] flex items-center text-[#6B5E52]">
                          Business
                        </div>
                      )}
                    </div>
                    <textarea
                      rows={3}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-[#1F1A16]/15 bg-[#FFFDF8] text-xs text-[#1F1A16]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1 rounded-lg border border-[#1F1A16]/15 text-[11px] font-semibold cursor-pointer"
                      >
                        {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                      </button>
                      <button
                        type="button"
                        disabled={savingEdit}
                        onClick={() => handleSaveEdit(mem.id)}
                        className="px-3 py-1 rounded-lg bg-[#7A4E2D] text-[11px] font-bold text-white cursor-pointer"
                      >
                        {savingEdit ? '...' : lang === 'bn' ? 'সেভ' : 'Save'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-bold text-[#1F1A16] break-words ${
                            isCompleted ? 'line-through text-[#6B5E52]' : ''
                          }`}
                        >
                          {mem.title}
                        </div>
                        <div className="text-[11px] text-[#6B5E52] mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[#7A4E2D]">
                            {mem.scope === 'personal'
                              ? lang === 'bn'
                                ? 'ব্যক্তিগত'
                                : 'Personal'
                              : lang === 'bn'
                              ? 'ব্যবসা'
                              : 'Business'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{getCategoryLabel(mem.category)}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {lang === 'bn'
                              ? IMPORTANCE_LABEL[mem.importance]?.bn
                              : IMPORTANCE_LABEL[mem.importance]?.en}
                          </span>
                          {isCompleted && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-emerald-700 font-semibold">
                                {lang === 'bn' ? 'সম্পন্ন' : 'Completed'}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={busyId === mem.id}
                          onClick={() => handleToggleTaskStatus(mem)}
                          title={
                            isCompleted
                              ? lang === 'bn'
                                ? 'সক্রিয় করুন'
                                : 'Reopen'
                              : lang === 'bn'
                              ? 'সম্পন্ন হিসেবে চিহ্নিত করুন'
                              : 'Mark completed'
                          }
                          className={`p-1.5 rounded-lg transition cursor-pointer ${
                            isCompleted
                              ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                              : 'text-[#6B5E52] hover:bg-[#F3EBDD] hover:text-[#7A4E2D]'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(mem)}
                          title={lang === 'bn' ? 'সম্পাদনা' : 'Edit'}
                          className="p-1.5 rounded-lg text-[#6B5E52] hover:bg-[#F3EBDD] hover:text-[#1F1A16] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(mem.id)}
                          title={lang === 'bn' ? 'মুছুন' : 'Delete'}
                          className="p-1.5 rounded-lg text-[#6B5E52] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-[#1F1A16]/85 leading-relaxed whitespace-pre-wrap break-words">
                      {mem.content}
                    </p>

                    {confirmDeleteId === mem.id && (
                      <div className="pt-2 border-t border-red-200 flex items-center justify-between gap-2 text-xs">
                        <span className="text-red-700 font-semibold">
                          {lang === 'bn' ? 'মেমোরিটি মুছে ফেলবেন?' : 'Delete this memory?'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === mem.id}
                            onClick={() => handleDelete(mem.id)}
                            className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-semibold cursor-pointer"
                          >
                            {lang === 'bn' ? 'হ্যাঁ' : 'Delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1 rounded-lg border border-[#1F1A16]/15 bg-white text-[#1F1A16] cursor-pointer"
                          >
                            {lang === 'bn' ? 'না' : 'Cancel'}
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
