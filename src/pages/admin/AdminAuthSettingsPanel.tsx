import React, { useEffect, useState } from 'react';
import { Check, KeyRound, MessageCircle, ShieldCheck, Smartphone, UserPlus } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_CUSTOMER_AUTH } from '../../data/initialData';
import { recordAdminAuditLog, saveSettingsSectionAdmin } from '../../services/firestoreService';
import { buildWhatsappRecoveryUrl } from '../../services/authService';
import { CustomerAuthSettings } from '../../types';
import { ActionButtonLoader } from '../../components/BrandedLoader';

interface AdminAuthSettingsPanelProps {
  onDirtyChange?: (dirty: boolean) => void;
}

export const AdminAuthSettingsPanel: React.FC<AdminAuthSettingsPanelProps> = ({
  onDirtyChange,
}) => {
  const { settings, adminAccount, lang, showToast } = useStore();
  const [draft, setDraft] = useState<CustomerAuthSettings>(
    settings.customerAuth || DEFAULT_CUSTOMER_AUTH
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(settings.customerAuth || DEFAULT_CUSTOMER_AUTH);
    onDirtyChange?.(false);
  }, [settings.customerAuth, onDirtyChange]);

  const updateField = <K extends keyof CustomerAuthSettings>(
    key: K,
    value: CustomerAuthSettings[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    onDirtyChange?.(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanPayload: CustomerAuthSettings = {
        ...draft,
        recoveryWhatsappNumber: draft.recoveryWhatsappNumber.trim() || '01983541753',
      };
      await saveSettingsSectionAdmin('customerAuth', cleanPayload);
      if (adminAccount) {
        await recordAdminAuditLog(
          adminAccount,
          'customer_auth_settings_updated',
          'settings',
          `Updated customer auth toggles (mobile=${cleanPayload.mobileLoginEnabled}, reg=${cleanPayload.registrationEnabled}, google=${cleanPayload.googleLoginEnabled})`,
          'customerAuth'
        );
      }
      onDirtyChange?.(false);
      showToast(
        lang === 'bn'
          ? 'কাস্টমার অথেনটিকেশন সেটিংস সংরক্ষিত হয়েছে!'
          : 'Customer authentication settings saved!',
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save authentication settings',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const sampleRecoveryUrl = buildWhatsappRecoveryUrl(
    draft.recoveryWhatsappNumber,
    '01XXXXXXXXX'
  );

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[var(--dhr-accent)]" />
            <span>
              {lang === 'bn'
                ? 'কাস্টমার লগইন ও রেজিস্ট্রেশন সেটিংস'
                : 'Customer Authentication & Login Settings'}
            </span>
          </h2>
          <p className="text-xs text-[var(--dhr-muted)] mt-0.5">
            {lang === 'bn'
              ? 'ক্রেতাদের মোবাইল + পাসওয়ার্ড লগইন, নতুন রেজিস্ট্রেশন, সোশ্যাল বাটন ও পাসওয়ার্ড রিকভারি হোয়াটসঅ্যাপ নম্বর নিয়ন্ত্রণ করুন।'
              : 'Control mobile + password sign-in, new customer registration, social login buttons, and WhatsApp password recovery.'}
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          {saving ? (
            <ActionButtonLoader inverted label={lang === 'bn' ? 'সংরক্ষণ হচ্ছে...' : 'Saving...'} />
          ) : (
            <>
              <Check className="w-4 h-4" />
              <span>{lang === 'bn' ? 'সেটিংস সংরক্ষণ করুন' : 'Save Auth Settings'}</span>
            </>
          )}
        </button>
      </div>

      {/* Primary Mobile + Registration Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Smartphone className="w-4 h-4 text-[var(--dhr-accent)]" />
            <span>{lang === 'bn' ? 'মোবাইল ও অ্যাকাউন্ট সিস্টেম' : 'Mobile & Registration Controls'}</span>
          </div>

          <label className="flex items-start justify-between gap-3 p-3 rounded-xl bg-[var(--dhr-surface)]/55 border border-[var(--dhr-border)] cursor-pointer">
            <div>
              <div className="text-xs font-bold">
                {lang === 'bn' ? 'মোবাইল নম্বর + পাসওয়ার্ড লগইন' : 'Enable Mobile + Password Login'}
              </div>
              <p className="text-[11px] text-[var(--dhr-muted)] mt-0.5">
                {lang === 'bn'
                  ? 'বন্ধ করলে ক্রেতারা কেবল সক্রিয় সোশ্যাল অপশন ব্যবহার করতে পারবেন।'
                  : 'Allow registered customers to sign in with their 11-digit BD mobile number and password.'}
              </p>
            </div>
            <input
              type="checkbox"
              checked={draft.mobileLoginEnabled}
              onChange={(e) => updateField('mobileLoginEnabled', e.target.checked)}
              className="mt-1 h-4 w-4 accent-[var(--dhr-accent)] cursor-pointer"
            />
          </label>

          <label className="flex items-start justify-between gap-3 p-3 rounded-xl bg-[var(--dhr-surface)]/55 border border-[var(--dhr-border)] cursor-pointer">
            <div>
              <div className="text-xs font-bold flex items-center gap-1.5">
                <UserPlus className="w-3.5 h-3.5 text-[var(--dhr-accent)]" />
                <span>
                  {lang === 'bn' ? 'নতুন অ্যাকাউন্ট রেজিস্ট্রেশন' : 'Enable New Account Sign Up'}
                </span>
              </div>
              <p className="text-[11px] text-[var(--dhr-muted)] mt-0.5">
                {lang === 'bn'
                  ? 'সক্রিয় থাকলে নতুন ক্রেতারা নাম, মোবাইল ও ইউজারনেম দিয়ে অ্যাকাউন্ট খুলতে পারবেন।'
                  : 'Shows the "নতুন অ্যাকাউন্ট তৈরি করুন" button and enables new registrations server-side.'}
              </p>
            </div>
            <input
              type="checkbox"
              checked={draft.registrationEnabled}
              onChange={(e) => updateField('registrationEnabled', e.target.checked)}
              className="mt-1 h-4 w-4 accent-[var(--dhr-accent)] cursor-pointer"
            />
          </label>
        </div>

        {/* Social Login Buttons Visibility */}
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold">
            <ShieldCheck className="w-4 h-4 text-[var(--dhr-accent)]" />
            <span>{lang === 'bn' ? 'সোশ্যাল মিডিয়া বাটন' : 'Social Media Login Options'}</span>
          </div>

          <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--dhr-surface)]/55 border border-[var(--dhr-border)] cursor-pointer">
            <div>
              <div className="text-xs font-bold">Google Sign-In (Google দিয়ে চালিয়ে যান)</div>
              <div className="text-[11px] text-emerald-700 font-medium">Live Firebase Google OAuth</div>
            </div>
            <input
              type="checkbox"
              checked={draft.googleLoginEnabled}
              onChange={(e) => updateField('googleLoginEnabled', e.target.checked)}
              className="h-4 w-4 accent-[var(--dhr-accent)] cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--dhr-surface)]/55 border border-[var(--dhr-border)] cursor-pointer">
            <div>
              <div className="text-xs font-bold">Facebook Button (শীঘ্রই আসছে)</div>
              <div className="text-[11px] text-[var(--dhr-muted)]">Shows coming soon notification on click</div>
            </div>
            <input
              type="checkbox"
              checked={draft.facebookDisplayEnabled}
              onChange={(e) => updateField('facebookDisplayEnabled', e.target.checked)}
              className="h-4 w-4 accent-[var(--dhr-accent)] cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--dhr-surface)]/55 border border-[var(--dhr-border)] cursor-pointer">
            <div>
              <div className="text-xs font-bold">GitHub Button (শীঘ্রই আসছে)</div>
              <div className="text-[11px] text-[var(--dhr-muted)]">Shows coming soon notification on click</div>
            </div>
            <input
              type="checkbox"
              checked={draft.githubDisplayEnabled}
              onChange={(e) => updateField('githubDisplayEnabled', e.target.checked)}
              className="h-4 w-4 accent-[var(--dhr-accent)] cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* WhatsApp Password Recovery Number */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold">
          <MessageCircle className="w-4 h-4 text-emerald-600" />
          <span>
            {lang === 'bn'
              ? 'পাসওয়ার্ড রিকভারি হোয়াটসঅ্যাপ নম্বর'
              : 'Password Recovery WhatsApp Support Number'}
          </span>
        </div>
        <p className="text-xs text-[var(--dhr-muted)]">
          {lang === 'bn'
            ? 'কোনো ক্রেতা পাসওয়ার্ড ভুলে গেলে "যোগাযোগ করুন" বাটনে ক্লিক করে সরাসরি এই হোয়াটসঅ্যাপ নম্বরে প্রি-ফিল্ড মেসেজ পাঠাতে পারবেন।'
            : 'Used by the Forgot Password recovery screen to open WhatsApp with the customer username/mobile prefilled.'}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <div>
            <label className="block text-xs font-semibold mb-1">WhatsApp Number</label>
            <input
              type="tel"
              required
              value={draft.recoveryWhatsappNumber}
              onChange={(e) => updateField('recoveryWhatsappNumber', e.target.value)}
              placeholder="01983541753"
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm font-mono-tabular"
            />
          </div>
          <div className="p-3 rounded-xl bg-[var(--dhr-surface)]/55 border border-[var(--dhr-border)] text-[11px] text-[var(--dhr-muted)] space-y-1">
            <div className="font-semibold text-[var(--dhr-ink)]">WhatsApp Deep Link Preview</div>
            <div className="truncate font-mono-tabular">{sampleRecoveryUrl}</div>
          </div>
        </div>
      </div>
    </form>
  );
};
