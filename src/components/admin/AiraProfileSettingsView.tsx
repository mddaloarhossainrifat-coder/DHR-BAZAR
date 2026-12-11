import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Globe,
  Lock,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ActionButtonLoader } from '../BrandedLoader';
import { Language } from '../../types';
import { AiraAvatar } from './AiraAvatar';
import {
  AiAssistantSettingsRecord,
  clearAllAiConversationsForAdmin,
  getDefaultAiAssistantSettings,
  requestBrowserNotificationPermission,
  saveAiSettings,
  subscribeAiSettings,
  triggerBrowserNotificationIfAllowed,
} from '../../services/airaService';
import { AiraProactiveResponse, checkAiraProactiveStatus } from '../../services/aiService';

interface AiraProfileSettingsViewProps {
  lang: Language;
  adminUid: string;
  isOwner: boolean;
  adminName?: string;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onConversationsCleared?: () => void;
}

export const AiraProfileSettingsView: React.FC<AiraProfileSettingsViewProps> = ({
  lang,
  adminUid,
  isOwner,
  adminName,
  showToast,
  onConversationsCleared,
}) => {
  const [settings, setSettings] = useState<AiAssistantSettingsRecord>(() =>
    getDefaultAiAssistantSettings(adminUid)
  );
  const [saving, setSaving] = useState(false);
  const [testingProactive, setTestingProactive] = useState(false);
  const [proactivePreview, setProactivePreview] = useState<AiraProactiveResponse | null>(null);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    () => {
      if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
      return Notification.permission;
    }
  );
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);

  useEffect(() => {
    if (!adminUid) return;
    const unsub = subscribeAiSettings(adminUid, (data) => {
      setSettings(data);
    });
    return () => unsub();
  }, [adminUid]);

  const handlePatchSettings = async (patch: Partial<AiAssistantSettingsRecord>) => {
    const optimistic = { ...settings, ...patch };
    setSettings(optimistic);
    setSaving(true);
    try {
      await saveAiSettings(adminUid, settings, patch);
      showToast(lang === 'bn' ? 'সেটিংস সংরক্ষিত হয়েছে' : 'AIRA settings saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleBrowserNotification = async () => {
    if (settings.browserNotificationsEnabled) {
      await handlePatchSettings({ browserNotificationsEnabled: false });
      return;
    }
    const perm = await requestBrowserNotificationPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      await handlePatchSettings({ browserNotificationsEnabled: true });
      triggerBrowserNotificationIfAllowed(
        'আয়রা (AIRA) · DHR Bazar',
        lang === 'bn'
          ? 'ব্রাউজার নোটিফিকেশন চালু হয়েছে! ড্যাশবোর্ড খোলা থাকলে আমি গুরুত্বপূর্ণ চেক-ইন জানাব।'
          : 'Browser notifications enabled while the dashboard session is open.'
      );
    } else if (perm === 'denied') {
      showToast(
        lang === 'bn'
          ? 'ব্রাউজার নোটিফিকেশন ব্লক করা আছে। ব্রাউজার সেটিংস থেকে অনুমতি দিন।'
          : 'Notifications are blocked by your browser settings.',
        'error'
      );
    } else if (perm === 'unsupported') {
      showToast(
        lang === 'bn'
          ? 'এই ব্রাউজারে ডেস্কটপ নোটিফিকেশন সমর্থিত নয়।'
          : 'Desktop notifications are not supported in this browser.',
        'info'
      );
    }
  };

  const handleTestProactive = async () => {
    setTestingProactive(true);
    try {
      const res = await checkAiraProactiveStatus({
        langHint: lang,
        forceRefresh: true,
      });
      setProactivePreview(res);
      if (settings.browserNotificationsEnabled && res.greetingText) {
        triggerBrowserNotificationIfAllowed(res.headline, res.greetingText);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Proactive check-in preview failed',
        'error'
      );
    } finally {
      setTestingProactive(false);
    }
  };

  const handleClearAllChats = async () => {
    setClearingAll(true);
    try {
      const deletedCount = await clearAllAiConversationsForAdmin(adminUid);
      setConfirmClearAll(false);
      onConversationsCleared?.();
      showToast(
        lang === 'bn'
          ? `${deletedCount}টি কথোপকথন মুছে ফেলা হয়েছে`
          : `Cleared ${deletedCount} conversation(s)`,
        'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to clear chats', 'error');
    } finally {
      setClearingAll(false);
    }
  };

  const capabilities = [
    lang === 'bn' ? 'ব্যক্তিগত ও খোলামেলা কথোপকথন' : 'Natural Everyday Conversation',
    lang === 'bn' ? 'স্টোর ও ব্যবসা ম্যানেজমেন্ট' : 'Live Store & Catalog Manager',
    lang === 'bn' ? 'শিক্ষা ও নতুন বিষয় শেখা' : 'Learning & Study Guidance',
    lang === 'bn' ? 'গল্প ও ক্যাজুয়াল আড্ডা' : 'Friendly Casual Chat',
    lang === 'bn' ? 'সমস্যা সমাধান ও পরিকল্পনা' : 'Problem Solving & Strategy',
    lang === 'bn' ? 'দৈনিক কাজ ও রিমাইন্ডার' : 'Daily Tasks & Check-Ins',
    lang === 'bn' ? 'লাইভ রিপোর্ট ও বিশ্লেষণ' : 'Sales & Inventory Analytics',
  ];

  return (
    <div className="space-y-4">
      {/* AIRA Identity & Profile Card */}
      <div className="rounded-2xl border border-[#7A4E2D]/18 bg-white p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <AiraAvatar size="xl" />
          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-bold text-[#1F1A16]">আয়রা (AIRA)</h3>
              <span className="text-xs font-semibold text-[#7A4E2D]">
                · AI Manager & Personal Assistant
              </span>
            </div>
            <p className="text-xs text-[#6B5E52] leading-relaxed">
              {lang === 'bn'
                ? `DHR Bazar-এর স্মার্ট, বন্ধুসুলভ ও দায়িত্বশীল AI পার্টনার। ${
                    adminName ? `${adminName}-এর ` : ''
                  }ব্যবসার লাইভ ডেটা পরিচালনা থেকে শুরু করে প্রতিদিনের গল্প, শেখা বা যেকোনো বিষয়ে পরামর্শ — সবখানেই পাশে আছে আয়রা।`
                : 'DHR Bazar’s warm, intelligent AI Manager and everyday conversation partner. Fluent in Bangla, Banglish, and English.'}
            </p>
            <div className="text-[11px] text-[#6B5E52] flex flex-wrap items-center gap-2 pt-0.5">
              <span>Organization: DHR Bazar</span>
              <span aria-hidden="true">·</span>
              <span>Primary: বাংলা (Bangla)</span>
              <span aria-hidden="true">·</span>
              <span>Secondary: Banglish & English</span>
            </div>
          </div>
        </div>

        <div className="border-t border-[#1F1A16]/10 pt-3.5">
          <div className="text-[11px] font-bold text-[#6B5E52] uppercase tracking-wider mb-2">
            {lang === 'bn'
              ? 'আয়রার স্বয়ংক্রিয় ৭টি কাজের ধরন (Auto-Adaptive Modes)'
              : '7 Auto-Adaptive Conversation Modes'}
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {capabilities.map((cap, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#1F1A16]/10 bg-[#FFFDF8] px-3 py-2 text-xs text-[#1F1A16] flex items-center gap-2"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#7A4E2D] shrink-0" />
                <span className="truncate">{cap}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Preferences & Proactive Check-In Configuration */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[#7A4E2D]/15 bg-white p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-[#1F1A16]/10 pb-3">
            <h4 className="text-sm font-bold text-[#1F1A16] flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#7A4E2D]" />
              <span>
                {lang === 'bn' ? 'ভাষা ও ব্যক্তিত্বের ধরন' : 'Language & Personality Preferences'}
              </span>
            </h4>
            {saving && (
              <span className="text-[11px] text-[#7A4E2D] font-semibold">
                {lang === 'bn' ? 'সেভ হচ্ছে...' : 'Saving...'}
              </span>
            )}
          </div>

          <div className="space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold text-[#1F1A16] mb-1">
                {lang === 'bn' ? 'পছন্দের ভাষা' : 'Preferred Reply Language'}
              </label>
              <select
                value={settings.preferredLanguage}
                onChange={(e) =>
                  handlePatchSettings({
                    preferredLanguage: e.target.value as AiAssistantSettingsRecord['preferredLanguage'],
                  })
                }
                className="w-full h-9 px-3 rounded-xl border border-[#1F1A16]/15 bg-[#FFFDF8] text-[#1F1A16]"
              >
                <option value="auto">
                  {lang === 'bn'
                    ? 'স্বয়ংক্রিয় (আপনার মেসেজের ভাষা অনুযায়ী)'
                    : 'Auto (Match your message language)'}
                </option>
                <option value="bn">{lang === 'bn' ? 'বাংলা (Bangla)' : 'Bangla (বাংলা)'}</option>
                <option value="banglish">Banglish</option>
                <option value="en">English</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#1F1A16] mb-1">
                {lang === 'bn' ? 'কথোপকথনের টোন' : 'Conversation Tone'}
              </label>
              <select
                value={settings.toneStyle}
                onChange={(e) =>
                  handlePatchSettings({
                    toneStyle: e.target.value as AiAssistantSettingsRecord['toneStyle'],
                  })
                }
                className="w-full h-9 px-3 rounded-xl border border-[#1F1A16]/15 bg-[#FFFDF8] text-[#1F1A16]"
              >
                <option value="warm">
                  {lang === 'bn'
                    ? 'উষ্ণ ও বন্ধুসুলভ (Warm & Friendly)'
                    : 'Warm & Friendly (Recommended)'}
                </option>
                <option value="balanced">
                  {lang === 'bn'
                    ? 'ভারসাম্যপূর্ণ পেশাদার (Balanced)'
                    : 'Balanced Professional'}
                </option>
                <option value="concise">
                  {lang === 'bn' ? 'সংক্ষিপ্ত ও সরাসরি (Concise)' : 'Concise & Direct'}
                </option>
              </select>
            </div>

            <label className="flex items-start justify-between gap-3 rounded-xl border border-[#1F1A16]/10 bg-[#FFFDF8] p-3 cursor-pointer">
              <div>
                <div className="font-semibold text-[#1F1A16]">
                  {lang === 'bn' ? 'স্বাভাবিক রসিকতা ও প্রাণবন্ত ভাব' : 'Natural Light Humor'}
                </div>
                <div className="text-[11px] text-[#6B5E52] mt-0.5">
                  {lang === 'bn'
                    ? 'সাধারণ কথায় আয়রা হালকা রসিক ও আন্তরিক থাকবে'
                    : 'Allow playful, warm remarks in casual conversations'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.humorEnabled}
                onChange={(e) => handlePatchSettings({ humorEnabled: e.target.checked })}
                className="mt-1 h-4 w-4 accent-[#7A4E2D] cursor-pointer"
              />
            </label>
          </div>
        </div>

        <div className="rounded-2xl border border-[#7A4E2D]/15 bg-white p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-[#1F1A16]/10 pb-3">
            <h4 className="text-sm font-bold text-[#1F1A16] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#7A4E2D]" />
              <span>
                {lang === 'bn'
                  ? 'প্রোঅ্যাক্টিভ গ্রিটিং ও দৈনিক চেক-ইন'
                  : 'Proactive Greetings & Daily Check-In'}
              </span>
            </h4>
            <button
              type="button"
              disabled={testingProactive}
              onClick={handleTestProactive}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#7A4E2D]/25 bg-[#FFFDF8] px-2.5 py-1 text-[11px] font-bold text-[#7A4E2D] hover:bg-[#F3EBDD] cursor-pointer"
            >
              {testingProactive ? (
                <ActionButtonLoader label="Checking..." />
              ) : (
                <span>{lang === 'bn' ? 'টেস্ট চেক-ইন' : 'Test Check-In'}</span>
              )}
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <label className="flex items-start justify-between gap-3 rounded-xl border border-[#1F1A16]/10 bg-[#FFFDF8] p-3 cursor-pointer">
              <div>
                <div className="font-semibold text-[#1F1A16]">
                  {lang === 'bn' ? 'ড্যাশবোর্ডে প্রবেশে অভিবাদন' : 'Dashboard Entry Greeting'}
                </div>
                <div className="text-[11px] text-[#6B5E52] mt-0.5">
                  {lang === 'bn'
                    ? 'অ্যাডমিন প্যানেলে ঢুকলেই আয়রা সময়ের অবস্থা ও কাজ অনুযায়ী শুভেচ্ছা জানাবে'
                    : 'Show a context-aware greeting and task check-in on dashboard entry'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.proactiveGreetingsEnabled}
                onChange={(e) =>
                  handlePatchSettings({ proactiveGreetingsEnabled: e.target.checked })
                }
                className="mt-1 h-4 w-4 accent-[#7A4E2D] cursor-pointer"
              />
            </label>

            <label className="flex items-start justify-between gap-3 rounded-xl border border-[#1F1A16]/10 bg-[#FFFDF8] p-3 cursor-pointer">
              <div>
                <div className="font-semibold text-[#1F1A16]">
                  {lang === 'bn' ? 'ব্যবসার গুরুত্বপূর্ণ অ্যালার্ট' : 'Store Alerts in Greeting'}
                </div>
                <div className="text-[11px] text-[#6B5E52] mt-0.5">
                  {lang === 'bn'
                    ? 'পেন্ডিং অর্ডার বা স্টক কম থাকলে আয়রা তা উল্লেখ করবে'
                    : 'Include live pending orders and low-stock highlights when permitted'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.businessAlertsEnabled}
                onChange={(e) =>
                  handlePatchSettings({ businessAlertsEnabled: e.target.checked })
                }
                className="mt-1 h-4 w-4 accent-[#7A4E2D] cursor-pointer"
              />
            </label>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#1F1A16] mb-1">
                  {lang === 'bn' ? 'নোটিফিকেশন ফ্রিকোয়েন্সি' : 'Greeting Frequency'}
                </label>
                <select
                  value={settings.notificationFrequency}
                  onChange={(e) =>
                    handlePatchSettings({
                      notificationFrequency:
                        e.target.value as AiAssistantSettingsRecord['notificationFrequency'],
                    })
                  }
                  className="w-full h-9 px-2.5 rounded-xl border border-[#1F1A16]/15 bg-[#FFFDF8]"
                >
                  <option value="hourly_cooldown">
                    {lang === 'bn' ? 'প্রতি ৩-৪ ঘণ্টায় (কুলডাউন)' : 'With Cooldown (Recommended)'}
                  </option>
                  <option value="each_visit">
                    {lang === 'bn' ? 'প্রতি সেশনে' : 'Each Dashboard Session'}
                  </option>
                  <option value="daily_only">
                    {lang === 'bn' ? 'দিনে সর্বোচ্চ ১ বার' : 'Once Per Day'}
                  </option>
                </select>
              </div>

              <div>
                <label className="flex items-center justify-between font-semibold text-[#1F1A16] mb-1">
                  <span>{lang === 'bn' ? 'দৈনিক চেক-ইন সময় (ঢাকা)' : 'Daily Check-In (Dhaka)'}</span>
                  <input
                    type="checkbox"
                    checked={settings.dailyCheckInEnabled}
                    onChange={(e) =>
                      handlePatchSettings({ dailyCheckInEnabled: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-[#7A4E2D] cursor-pointer"
                  />
                </label>
                <input
                  type="time"
                  disabled={!settings.dailyCheckInEnabled}
                  value={settings.dailyCheckInTime || '09:00'}
                  onChange={(e) => handlePatchSettings({ dailyCheckInTime: e.target.value })}
                  className="w-full h-9 px-2.5 rounded-xl border border-[#1F1A16]/15 bg-[#FFFDF8] disabled:opacity-50"
                />
              </div>
            </div>

            <div className="rounded-xl border border-[#1F1A16]/10 bg-[#FFFDF8] p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-[#1F1A16] flex items-center gap-1.5">
                  {settings.browserNotificationsEnabled ? (
                    <Bell className="w-3.5 h-3.5 text-[#7A4E2D]" />
                  ) : (
                    <BellOff className="w-3.5 h-3.5 text-[#6B5E52]" />
                  )}
                  <span>
                    {lang === 'bn'
                      ? 'ব্রাউজার ডেস্কটপ নোটিফিকেশন'
                      : 'Browser Desktop Notifications'}
                  </span>
                </div>
                <p className="text-[11px] text-[#6B5E52] mt-0.5">
                  {lang === 'bn'
                    ? `বর্তমান অনুমতি: ${notifPermission} — শুধুমাত্র ব্রাউজার/ড্যাশবোর্ড সেশন খোলা থাকা অবস্থায় কাজ করে।`
                    : `Browser permission: ${notifPermission} — works only while the dashboard session is open.`}
                </p>
              </div>
              <button
                type="button"
                onClick={handleToggleBrowserNotification}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                  settings.browserNotificationsEnabled
                    ? 'bg-[#7A4E2D] text-white'
                    : 'border border-[#7A4E2D]/30 text-[#7A4E2D] bg-white hover:bg-[#F3EBDD]'
                }`}
              >
                {settings.browserNotificationsEnabled
                  ? lang === 'bn'
                    ? 'চালু আছে'
                    : 'Enabled'
                  : lang === 'bn'
                  ? 'অনুমতি দিন'
                  : 'Enable'}
              </button>
            </div>
          </div>

          {proactivePreview && (
            <div className="rounded-xl border border-[#7A4E2D]/25 bg-[#FFFDF8] p-3.5 space-y-1.5">
              <div className="text-xs font-bold text-[#7A4E2D] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{proactivePreview.headline}</span>
              </div>
              <p className="text-xs text-[#1F1A16] whitespace-pre-wrap leading-relaxed">
                {proactivePreview.greetingText}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* RBAC & Privacy Summary + Danger Zone */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[#1F1A16]/12 bg-white p-5 space-y-2.5 shadow-xs">
          <h4 className="text-sm font-bold text-[#1F1A16] flex items-center gap-2">
            {isOwner ? (
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
            ) : (
              <Lock className="w-4 h-4 text-[#7A4E2D]" />
            )}
            <span>
              {lang === 'bn' ? 'অ্যাক্সেস ও প্রাইভেসি স্তর' : 'Access & Privacy Boundary'}
            </span>
          </h4>
          <p className="text-xs text-[#6B5E52] leading-relaxed">
            {isOwner
              ? lang === 'bn'
                ? 'আপনি স্টোরের মূল মালিক (Super Admin)। আয়রার সব ব্যবসায়িক টুল, ব্যক্তিগত কথোপকথন এবং Personal + Business উভয় মেমোরিতে আপনার পূর্ণ নিয়ন্ত্রণ রয়েছে।'
                : 'You are signed in as the Store Owner (Super Admin). You have full access to both Business and Personal scopes and all AIRA store tools.'
              : lang === 'bn'
              ? 'আপনি স্টাফ/ম্যানেজার ভূমিকায় যুক্ত আছেন। আপনি শুধুমাত্র আপনার অনুমোদিত স্টোর মডিউল ও ব্যবসায়িক মেমোরি ব্যবহার করতে পারবেন; মালিকের ব্যক্তিগত কথোপকথন বা মেমোরিতে কোনো অ্যাক্সেস নেই।'
              : 'You are signed in with a Staff/Manager role. AIRA restricts your tools to your assigned store permissions and keeps the store owner’s personal memories strictly private.'}
          </p>
        </div>

        <div className="rounded-2xl border border-red-200 bg-white p-5 space-y-3 shadow-xs">
          <h4 className="text-sm font-bold text-red-700 flex items-center gap-2">
            <Trash2 className="w-4 h-4" />
            <span>{lang === 'bn' ? 'চ্যাট হিস্ট্রি নিয়ন্ত্রণ' : 'Conversation History Control'}</span>
          </h4>
          <p className="text-xs text-[#6B5E52]">
            {lang === 'bn'
              ? 'আপনার অ্যাকাউন্টে সংরক্ষিত সব AI কথোপকথন একসাথে মুছে ফেলতে পারেন (মেমোরি ট্যাব আলাদাভাবে সংরক্ষিত থাকবে)।'
              : 'Permanently delete all your saved AIRA conversation threads (saved Memories remain intact in the Memories tab).'}
          </p>

          {!confirmClearAll ? (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn' ? 'সব কথোপকথন মুছে ফেলুন' : 'Clear All Saved Conversations'}
              </span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs">
              <span className="font-semibold text-red-800">
                {lang === 'bn'
                  ? 'নিশ্চিত? সব সংরক্ষিত চ্যাট মুছে যাবে।'
                  : 'Confirm permanent deletion of all saved chats?'}
              </span>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  disabled={clearingAll}
                  onClick={handleClearAllChats}
                  className="px-3 py-1 rounded-lg bg-red-600 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {clearingAll
                    ? lang === 'bn'
                      ? 'মুছছে...'
                      : 'Clearing...'
                    : lang === 'bn'
                    ? 'হ্যাঁ, মুছুন'
                    : 'Yes, Clear All'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="px-3 py-1 rounded-lg bg-white border border-red-200 text-[#1F1A16] font-semibold cursor-pointer"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
