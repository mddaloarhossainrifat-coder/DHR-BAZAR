import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Database,
  Edit3,
  Eye,
  History,
  ImagePlus,
  Palette,
  Plus,
  RotateCcw,
  Shield,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_SETTINGS, THEME_PRESETS } from '../../data/initialData';
import { createStaffAuthAccount, firebaseConfig } from '../../firebase';
import { BagArrowAnim, BoxDelAnim, BoxOpenAnim, CartLottieAnim, CheckboxAnim, SearchLottieAnim, WhatsAppLottieAnim } from '../../components/Animations';
import { BrandLogo } from '../../components/BrandLogo';
import { ActionButtonLoader } from '../../components/BrandedLoader';
import { CustomizationPublishBar } from '../../components/admin/CustomizationPublishBar';
import {
  clearAuditLogsAdmin,
  deleteAdminInviteDoc,
  deleteAdminUserDoc,
  deleteAuditLogAdmin,
  discardCustomizationDraftModule,
  publishCustomizationModules,
  recordAdminAuditLog,
  saveAdminInviteDoc,
  saveAdminUserDoc,
  saveCustomizationDraftModule,
  saveLocationDivisionAdmin,
  seedInitialStorefrontData,
  subscribeAdminAuditLogs,
  subscribeAdminInvites,
  subscribeAdminUsers,
  uploadProductMedia,
} from '../../services/firestoreService';
import {
  AdminAuditLog,
  AdminInvite,
  AdminModuleKey,
  AdminUser,
  LocationDivision,
  LogoSettings,
  ThemeConfig,
} from '../../types';

export const AdminLocationsPanel: React.FC = () => {
  const { locations, showToast } = useStore();
  const [selectedDivId, setSelectedDivId] = useState(locations[0]?.id || 'div-dhaka');
  const [selectedDistId, setSelectedDistId] = useState('');
  const [selectedUpzId, setSelectedUpzId] = useState('');
  const [newAreaEn, setNewAreaEn] = useState('');
  const [newAreaBn, setNewAreaBn] = useState('');

  const div = locations.find((d) => d.id === selectedDivId) || locations[0];
  const dist = div?.districts.find((d) => d.id === selectedDistId) || div?.districts[0];
  const upz = dist?.upazilas.find((u) => u.id === selectedUpzId) || dist?.upazilas[0];

  const handleToggleDivision = async (target: LocationDivision) => {
    await saveLocationDivisionAdmin({ ...target, isActive: !target.isActive });
    showToast('Division updated in Firestore', 'success');
  };

  const handleAddArea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!div || !dist || !upz || !newAreaEn.trim() || !newAreaBn.trim()) return;
    const updatedDiv: LocationDivision = {
      ...div,
      districts: div.districts.map((d) =>
        d.id !== dist.id
          ? d
          : {
              ...d,
              upazilas: d.upazilas.map((u) =>
                u.id !== upz.id
                  ? u
                  : {
                      ...u,
                      areas: [
                        ...u.areas,
                        {
                          id: `ar-${Date.now()}`,
                          nameEn: newAreaEn.trim(),
                          nameBn: newAreaBn.trim(),
                          isActive: true,
                        },
                      ],
                    }
              ),
            }
      ),
    };
    await saveLocationDivisionAdmin(updatedDiv);
    setNewAreaEn('');
    setNewAreaBn('');
    showToast('Locality added to Bangladesh locations', 'success');
  };

  const handleRemoveArea = async (areaId: string) => {
    if (!div || !dist || !upz) return;
    const updatedDiv: LocationDivision = {
      ...div,
      districts: div.districts.map((d) =>
        d.id !== dist.id
          ? d
          : {
              ...d,
              upazilas: d.upazilas.map((u) =>
                u.id !== upz.id
                  ? u
                  : {
                      ...u,
                      areas: u.areas.filter((a) => a.id !== areaId),
                    }
              ),
            }
      ),
    };
    await saveLocationDivisionAdmin(updatedDiv);
    showToast('Locality removed from Bangladesh locations', 'info');
  };

  return (
    <div className="space-y-5">
      <h2 className="font-display text-xl font-bold">Bangladesh Location Management (All 8 Divisions)</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select
          value={div?.id || ''}
          onChange={(e) => {
            setSelectedDivId(e.target.value);
            setSelectedDistId('');
            setSelectedUpzId('');
          }}
          className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-sm"
        >
          {locations.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nameEn} ({d.nameBn}) {d.isActive ? '' : '[Disabled]'}
            </option>
          ))}
        </select>

        <select
          value={dist?.id || ''}
          onChange={(e) => {
            setSelectedDistId(e.target.value);
            setSelectedUpzId('');
          }}
          className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-sm"
        >
          {(div?.districts || []).map((d) => (
            <option key={d.id} value={d.id}>
              {d.nameEn} ({d.nameBn})
            </option>
          ))}
        </select>

        <select
          value={upz?.id || ''}
          onChange={(e) => setSelectedUpzId(e.target.value)}
          className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-sm"
        >
          {(dist?.upazilas || []).map((u) => (
            <option key={u.id} value={u.id}>
              {u.nameEn} ({u.nameBn})
            </option>
          ))}
        </select>
      </div>

      {div && (
        <div className="flex items-center justify-between p-4 rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] text-xs">
          <span>
            Division Status: <strong>{div.nameEn}</strong> ({div.isActive ? 'Enabled' : 'Disabled'})
          </span>
          <button
            type="button"
            onClick={() => handleToggleDivision(div)}
            className="px-3 py-1.5 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] font-semibold cursor-pointer"
          >
            {div.isActive ? 'Disable Division' : 'Enable Division'}
          </button>
        </div>
      )}

      {upz && (
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-4">
          <h3 className="text-sm font-semibold">
            Areas in {upz.nameEn}, {dist?.nameEn}
          </h3>
          <form onSubmit={handleAddArea} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              required
              value={newAreaEn}
              onChange={(e) => setNewAreaEn(e.target.value)}
              placeholder="Area Name (English)"
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
            <input
              required
              value={newAreaBn}
              onChange={(e) => setNewAreaBn(e.target.value)}
              placeholder="এলাকার নাম (বাংলা)"
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
            <button
              type="submit"
              className="h-10 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Locality
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {upz.areas.map((a) => (
              <span
                key={a.id}
                className="pl-3 pr-1.5 py-1.5 rounded-lg bg-[var(--dhr-surface)] text-xs font-medium inline-flex items-center gap-1.5"
              >
                <span>
                  {a.nameEn} · {a.nameBn}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${a.nameEn}`}
                  onClick={() => handleRemoveArea(a.id)}
                  className="p-0.5 rounded hover:bg-red-100 text-[var(--dhr-muted)] hover:text-red-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminThemePanel: React.FC<{
  onDirtyChange?: (dirty: boolean) => void;
}> = ({ onDirtyChange }) => {
  const { lang, settings, adminAccount, previewTheme, setPreviewTheme, showToast } = useStore();
  const draftTheme = settings.visualDraft?.theme;
  const hydratedTheme = draftTheme || previewTheme || settings.theme;
  const [draft, setDraft] = useState<ThemeConfig>(hydratedTheme);
  const [isDirty, setIsDirty] = useState(false);
  const dirtyRef = useRef(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (dirtyRef.current) return;
    setDraft(draftTheme || previewTheme || settings.theme);
    setIsDirty(false);
    onDirtyChange?.(false);
  }, [draftTheme, previewTheme, settings.theme, onDirtyChange]);

  const applyPreview = (theme: ThemeConfig) => {
    setDraft(theme);
    setPreviewTheme(theme);
    dirtyRef.current = true;
    setIsDirty(true);
    onDirtyChange?.(true);
  };

  const handleSaveDraft = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await saveCustomizationDraftModule('theme', draft, settings.visualDraft);
      dirtyRef.current = false;
      setIsDirty(false);
      onDirtyChange?.(false);
      showToast('থিম ড্রাফটে সংরক্ষিত হয়েছে (লাইভ নয়)।', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ড্রাফট সেভ ব্যর্থ হয়েছে', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardDraft = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await discardCustomizationDraftModule('theme', settings.visualDraft);
      dirtyRef.current = false;
      setIsDirty(false);
      setDraft(settings.theme);
      setPreviewTheme(null);
      onDirtyChange?.(false);
      showToast('ড্রাফট বাতিল করে লাইভ থিম ফিরিয়ে আনা হয়েছে।', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ড্রাফট বাতিল ব্যর্থ হয়েছে', 'error');
    } finally {
      setSaving(false);
    }
  };

  const publishTheme = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await publishCustomizationModules({
        updates: { theme: draft },
        clearDraftKeys: ['theme'],
        currentSettings: settings,
        actor: adminAccount,
        actionLabelBn: `থিম রঙ পরিবর্তন (${draft.nameEn || 'কাস্টম'})`,
        actionLabelEn: `Published theme (${draft.nameEn || 'Custom'})`,
        module: 'theme',
      });
      if (adminAccount) {
        await recordAdminAuditLog(
          adminAccount,
          'theme_published',
          'settings/theme',
          `Published theme (${draft.nameEn || 'Custom'})`,
          'theme'
        );
      }
      setPreviewTheme(null);
      dirtyRef.current = false;
      setIsDirty(false);
      onDirtyChange?.(false);
      showToast('থিম ও রঙ সফলভাবে ওয়েবসাইটে প্রকাশ করা হয়েছে!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'থিম প্রকাশ করতে সমস্যা হয়েছে', 'error');
    } finally {
      setSaving(false);
    }
  };

  const resetDefault = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const def = THEME_PRESETS[0];
      await publishCustomizationModules({
        updates: { theme: def },
        clearDraftKeys: ['theme'],
        currentSettings: settings,
        actor: adminAccount,
        actionLabelBn: 'ডিফল্ট থিমে প্রত্যাবর্তন',
        actionLabelEn: 'Reset to default theme',
        module: 'theme',
      });
      setDraft(def);
      setPreviewTheme(null);
      dirtyRef.current = false;
      setIsDirty(false);
      onDirtyChange?.(false);
      showToast('ডিফল্ট থিম ফিরিয়ে আনা হয়েছে!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ডিফল্ট থিম রিসেট ব্যর্থ হয়েছে', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <Palette className="w-5 h-5 text-[var(--dhr-accent)]" />
            <span>থিম ও রঙ নিয়ন্ত্রণ স্টুডিও (Theme Studio)</span>
          </h2>
          <p className="text-xs text-[var(--dhr-muted)]">
            প্রকাশ করার আগে প্রিসেট বা কাস্টম রঙ লাইভ প্রিভিউ করে দেখুন। প্রতিটি পরিবর্তন স্বয়ংক্রিয়ভাবে ইতিহাসে সেভ থাকে।
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={resetDefault}
          className="px-3.5 py-2 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>ডিফল্ট থিম (#FFFDF8 / #F3EBDD)</span>
        </button>
      </div>

      <CustomizationPublishBar
        lang={lang}
        isDirty={isDirty}
        hasSavedDraft={Boolean(draftTheme)}
        publishMeta={settings.publishMeta}
        busy={saving}
        onSaveDraft={handleSaveDraft}
        onDiscardDraft={handleDiscardDraft}
        onPublishLive={publishTheme}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {THEME_PRESETS.map((preset) => {
          const active = draft.presetId === preset.presetId;
          return (
            <button
              key={preset.presetId}
              type="button"
              onClick={() => applyPreview(preset)}
              className={`p-3.5 rounded-xl border text-left space-y-2 cursor-pointer ${
                active
                  ? 'border-[var(--dhr-accent)] bg-[var(--dhr-surface)]'
                  : 'border-[var(--dhr-border)] bg-[var(--dhr-card)]'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full border border-black/15" style={{ background: preset.canvasColor }} />
                <span className="w-5 h-5 rounded-full border border-black/15" style={{ background: preset.surfaceColor }} />
                <span className="w-5 h-5 rounded-full border border-black/15" style={{ background: preset.accentColor }} />
              </div>
              <div className="text-xs font-semibold">{preset.nameEn}</div>
            </button>
          );
        })}
      </div>

      {/* Custom Color Pickers */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
        {[
          { key: 'canvasColor', label: 'Warm Canvas' },
          { key: 'surfaceColor', label: 'Cream Surface' },
          { key: 'cardColor', label: 'Card Surface' },
          { key: 'textColor', label: 'Ink Text' },
          { key: 'accentColor', label: 'Accent CTA' },
          { key: 'accentFgColor', label: 'Accent Text' },
        ].map((item) => (
          <label key={item.key} className="space-y-1.5 text-xs font-semibold cursor-pointer">
            <span className="block">{item.label}</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={(draft as unknown as Record<string, string>)[item.key]}
                onChange={(e) =>
                  applyPreview({ ...draft, presetId: 'custom', [item.key]: e.target.value })
                }
                className="w-10 h-9 rounded border border-[var(--dhr-border)] cursor-pointer"
              />
              <span className="font-mono-tabular text-[11px] text-[var(--dhr-muted)]">
                {(draft as unknown as Record<string, string>)[item.key]}
              </span>
            </div>
          </label>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setPreviewTheme(draft)}
          className="px-4 py-2.5 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Eye className="w-4 h-4" />
          <span>Preview Live</span>
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={publishTheme}
          className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Check className="w-4 h-4" />
          <span>{saving ? 'Publishing...' : 'Publish Theme'}</span>
        </button>
      </div>
    </div>
  );
};

export const AdminSettingsFormsPanel: React.FC<{
  section: 'delivery' | 'language' | 'footer' | 'contact' | 'animations' | 'website';
  onDirtyChange?: (dirty: boolean) => void;
}> = ({ section, onDirtyChange }) => {
  const { lang, settings, adminAccount, showToast } = useStore();
  const [delivery, setDelivery] = useState(settings.visualDraft?.delivery || settings.delivery);
  const [language, setLanguage] = useState(settings.visualDraft?.language || settings.language);
  const [footer, setFooter] = useState(settings.visualDraft?.footer || settings.footer);
  const [contact, setContact] = useState(settings.visualDraft?.contact || settings.contact);
  const [animations, setAnimations] = useState(settings.visualDraft?.animations || settings.animations);
  const [website, setWebsite] = useState(settings.visualDraft?.website || settings.website);
  const [seeding, setSeeding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const dirtyRef = useRef(false);
  const lastSectionRef = useRef(section);
  const [animPreviewNonce, setAnimPreviewNonce] = useState(0);

  const sectionSavedValue = settings[section];
  const sectionDraftValue = settings.visualDraft?.[section];

  useEffect(() => {
    const sectionChanged = lastSectionRef.current !== section;
    lastSectionRef.current = section;
    if (!sectionChanged && dirtyRef.current) return;

    dirtyRef.current = false;
    setIsDirty(false);
    setDelivery(settings.visualDraft?.delivery || settings.delivery);
    setLanguage(settings.visualDraft?.language || settings.language);
    setFooter(settings.visualDraft?.footer || settings.footer);
    setContact(settings.visualDraft?.contact || settings.contact);
    setAnimations(settings.visualDraft?.animations || settings.animations);
    setWebsite(settings.visualDraft?.website || settings.website);
    onDirtyChange?.(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, sectionSavedValue, sectionDraftValue, onDirtyChange]);

  const markDirty = () => {
    dirtyRef.current = true;
    setIsDirty(true);
    onDirtyChange?.(true);
  };

  const currentSectionPayload = () => {
    if (section === 'delivery') return delivery;
    if (section === 'language') return language;
    if (section === 'footer') return footer;
    if (section === 'contact') return contact;
    if (section === 'animations') return animations;
    return website;
  };

  const handleSaveDraft = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await saveCustomizationDraftModule(section, currentSectionPayload() as never, settings.visualDraft);
      dirtyRef.current = false;
      setIsDirty(false);
      onDirtyChange?.(false);
      showToast('খসড়া (Draft) সংরক্ষিত হয়েছে — প্রিভিউ দেখে প্রকাশ করুন!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ড্রাফট সংরক্ষণ ব্যর্থ হয়েছে', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardDraft = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await discardCustomizationDraftModule(section, settings.visualDraft);
      dirtyRef.current = false;
      setIsDirty(false);
      if (section === 'delivery') setDelivery(settings.delivery);
      if (section === 'language') setLanguage(settings.language);
      if (section === 'footer') setFooter(settings.footer);
      if (section === 'contact') setContact(settings.contact);
      if (section === 'animations') setAnimations(settings.animations);
      if (section === 'website') setWebsite(settings.website);
      onDirtyChange?.(false);
      showToast('ড্রাফট বাতিল করে লাইভ সেটিংস ফিরিয়ে আনা হয়েছে।', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ড্রাফট বাতিল ব্যর্থ হয়েছে', 'error');
    } finally {
      setSaving(false);
    }
  };

  const save = async (key: typeof section, payload: unknown) => {
    if (saving) return;
    setSaving(true);
    try {
      const labelBnMap: Record<typeof section, string> = {
        delivery: 'ডেলিভারি চার্জ পরিবর্তন',
        language: 'ভাষা সেটিংস পরিবর্তন',
        footer: 'ফুটার তথ্য পরিবর্তন',
        contact: 'যোগাযোগ ও সোশ্যাল তথ্য পরিবর্তন',
        animations: 'অ্যানিমেশন সেটিংস পরিবর্তন',
        website: 'ওয়েবসাইটের নাম ও মূল তথ্য পরিবর্তন',
      };
      await publishCustomizationModules({
        updates: { [key]: payload },
        clearDraftKeys: [key],
        currentSettings: settings,
        actor: adminAccount,
        actionLabelBn: labelBnMap[key],
        actionLabelEn: `Published ${key} configuration`,
        module: key,
      });
      if (adminAccount) {
        await recordAdminAuditLog(
          adminAccount,
          'settings_updated',
          'settings',
          `Published ${key} configuration`,
          key
        );
      }
      dirtyRef.current = false;
      setIsDirty(false);
      onDirtyChange?.(false);
      showToast('সেটিংস লাইভ ওয়েবসাইটে প্রকাশিত হয়েছে!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'সেটিংস সংরক্ষণে সমস্যা হয়েছে', 'error');
    } finally {
      setSaving(false);
    }
  };

  const publishBarNode = (
    <CustomizationPublishBar
      lang={lang}
      isDirty={isDirty}
      hasSavedDraft={Boolean(sectionDraftValue)}
      publishMeta={settings.publishMeta}
      busy={saving}
      previewPath={section === 'contact' ? '/contact' : section === 'delivery' ? '/checkout' : '/'}
      onSaveDraft={handleSaveDraft}
      onDiscardDraft={handleDiscardDraft}
      onPublishLive={() => save(section, currentSectionPayload())}
    />
  );

  if (section === 'delivery') {
    return (
      <div className="space-y-4 max-w-2xl">
        {publishBarNode}
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-xl font-bold">Delivery Charge Settings</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Inside Dhaka (৳)</label>
              <input
                type="number"
                value={delivery.insideDhakaCharge}
                onChange={(e) => {
                  setDelivery({ ...delivery, insideDhakaCharge: Number(e.target.value) });
                  markDirty();
                }}
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Outside Dhaka (৳)</label>
              <input
                type="number"
                value={delivery.outsideDhakaCharge}
                onChange={(e) => {
                  setDelivery({ ...delivery, outsideDhakaCharge: Number(e.target.value) });
                  markDirty();
                }}
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm tabular-nums"
              />
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => save('delivery', delivery)}
            className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Publishing...' : 'Save & Publish Delivery Charges'}
          </button>
        </div>
      </div>
    );
  }

  if (section === 'contact') {
    return (
      <div className="space-y-4 max-w-3xl">
        {publishBarNode}
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-5">
          <div>
            <h2 className="font-display text-xl font-bold">Expanded Contact &amp; Social Information Manager</h2>
            <p className="text-xs text-[var(--dhr-muted)] mt-0.5">
              Synced automatically across Storefront Footer, Contact Page, Refund Policy, and Floating WhatsApp Care.
            </p>
          </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1">Primary Phone</label>
            <input
              value={contact.phone}
              onChange={(e) => {
                setContact({ ...contact, phone: e.target.value });
                markDirty();
              }}
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Secondary Phone (Optional)</label>
            <input
              value={contact.secondaryPhone || ''}
              onChange={(e) => {
                setContact({ ...contact, secondaryPhone: e.target.value });
                markDirty();
              }}
              placeholder="Optional backup line"
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">WhatsApp Number</label>
            <input
              value={contact.whatsapp}
              onChange={(e) => {
                setContact({ ...contact, whatsapp: e.target.value });
                markDirty();
              }}
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Primary Email</label>
            <input
              type="email"
              value={contact.email}
              onChange={(e) => {
                setContact({ ...contact, email: e.target.value });
                markDirty();
              }}
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Customer Support Email</label>
            <input
              type="email"
              value={contact.supportEmail || ''}
              onChange={(e) => {
                setContact({ ...contact, supportEmail: e.target.value });
                markDirty();
              }}
              placeholder="support@..."
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Business / Partner Email</label>
            <input
              type="email"
              value={contact.businessEmail || ''}
              onChange={(e) => {
                setContact({ ...contact, businessEmail: e.target.value });
                markDirty();
              }}
              placeholder="business@..."
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Location / Address (EN)</label>
            <input
              value={contact.addressEn}
              onChange={(e) => {
                setContact({ ...contact, addressEn: e.target.value });
                markDirty();
              }}
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">ঠিকানা / লোকেশন (BN)</label>
            <input
              value={contact.addressBn}
              onChange={(e) => {
                setContact({ ...contact, addressBn: e.target.value });
                markDirty();
              }}
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Facebook Page URL</label>
            <input
              value={contact.facebookUrl}
              onChange={(e) => {
                setContact({ ...contact, facebookUrl: e.target.value });
                markDirty();
              }}
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Instagram URL</label>
            <input
              value={contact.instagramUrl || ''}
              onChange={(e) => {
                setContact({ ...contact, instagramUrl: e.target.value });
                markDirty();
              }}
              placeholder="https://instagram.com/..."
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">YouTube Channel URL</label>
            <input
              value={contact.youtubeUrl || ''}
              onChange={(e) => {
                setContact({ ...contact, youtubeUrl: e.target.value });
                markDirty();
              }}
              placeholder="https://youtube.com/..."
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">TikTok URL</label>
            <input
              value={contact.tiktokUrl || ''}
              onChange={(e) => {
                setContact({ ...contact, tiktokUrl: e.target.value });
                markDirty();
              }}
              placeholder="https://tiktok.com/@..."
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Other Social / Community URL</label>
            <input
              value={contact.otherSocialUrl || ''}
              onChange={(e) => {
                setContact({ ...contact, otherSocialUrl: e.target.value });
                markDirty();
              }}
              placeholder="https://..."
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Optional Portfolio URL</label>
            <input
              value={contact.portfolioUrl}
              onChange={(e) => {
                setContact({ ...contact, portfolioUrl: e.target.value });
                markDirty();
              }}
              placeholder="https://..."
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Support Hours / Contact Note (EN)</label>
            <input
              value={contact.contactNoteEn || ''}
              onChange={(e) => {
                setContact({ ...contact, contactNoteEn: e.target.value });
                markDirty();
              }}
              placeholder="e.g. Support open 9 AM – 10 PM daily"
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">সাপোর্ট সময় / নোট (BN)</label>
            <input
              value={contact.contactNoteBn || ''}
              onChange={(e) => {
                setContact({ ...contact, contactNoteBn: e.target.value });
                markDirty();
              }}
              placeholder="যেমন: প্রতিদিন সকাল ৯টা – রাত ১০টা"
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={contact.showOnFooter !== false}
              onChange={(e) => {
                setContact({ ...contact, showOnFooter: e.target.checked });
                markDirty();
              }}
            />
            <span>Show contact details &amp; social links in Footer</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={contact.showOnContactPage !== false}
              onChange={(e) => {
                setContact({ ...contact, showOnContactPage: e.target.checked });
                markDirty();
              }}
            />
            <span>Show extended channels &amp; notes on Contact Page</span>
          </label>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => save('contact', contact)}
          className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          {saving ? 'Publishing...' : 'Save & Publish Contact Info'}
        </button>
        </div>
      </div>
    );
  }

  if (section === 'footer') {
    return (
      <div className="space-y-4 max-w-2xl">
        {publishBarNode}
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-xl font-bold">Footer Management</h2>
          <div className="space-y-3">
            <textarea
              rows={2}
              value={footer.bioEn}
              onChange={(e) => {
                setFooter({ ...footer, bioEn: e.target.value });
                markDirty();
              }}
              placeholder="Footer Bio (EN)"
              className="w-full p-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
            <textarea
              rows={2}
              value={footer.bioBn}
              onChange={(e) => {
                setFooter({ ...footer, bioBn: e.target.value });
                markDirty();
              }}
              placeholder="ফুটার পরিচিতি (বাংলা)"
              className="w-full p-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                value={footer.creditText}
                onChange={(e) => {
                  setFooter({ ...footer, creditText: e.target.value });
                  markDirty();
                }}
                className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
              />
              <input
                value={footer.copyrightText}
                onChange={(e) => {
                  setFooter({ ...footer, copyrightText: e.target.value });
                  markDirty();
                }}
                className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={footer.showPortfolioLink}
                onChange={(e) => {
                  setFooter({ ...footer, showPortfolioLink: e.target.checked });
                  markDirty();
                }}
              />
              <span>Show Portfolio link in footer</span>
            </label>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => save('footer', footer)}
            className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Publishing...' : 'Save & Publish Footer'}
          </button>
        </div>
      </div>
    );
  }

  if (section === 'language') {
    return (
      <div className="space-y-4 max-w-2xl">
        {publishBarNode}
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4 max-w-md">
          <h2 className="font-display text-xl font-bold">Language Settings</h2>
          <select
            value={language.defaultLanguage}
            onChange={(e) => {
              setLanguage({ ...language, defaultLanguage: e.target.value as 'en' | 'bn' });
              markDirty();
            }}
            className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
          >
            <option value="en">English (Default)</option>
            <option value="bn">বাংলা (Bengali)</option>
          </select>
          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={language.showSwitcher}
              onChange={(e) => {
                setLanguage({ ...language, showSwitcher: e.target.checked });
                markDirty();
              }}
            />
            <span>Show EN / বাংলা language switcher in header</span>
          </label>
          <button
            type="button"
            disabled={saving}
            onClick={() => save('language', language)}
            className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Publishing...' : 'Save Language Settings'}
          </button>
        </div>
      </div>
    );
  }

  if (section === 'animations') {
    const revealStyle = animations.scrollRevealStyle || 'fade-up';
    const revealDur = animations.scrollRevealDurationMs || 420;
    const revealEnabled = animations.scrollRevealEnabled !== false;

    return (
      <div className="space-y-4 max-w-3xl">
        {publishBarNode}
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-6">
          <div>
            <h2 className="font-display text-xl font-bold">
              স্ক্রল ও লটি অ্যানিমেশন স্টুডিও (Animation Studio)
            </h2>
            <p className="text-xs text-[var(--dhr-muted)] mt-0.5">
              হালকা স্ক্রল রিভিল অ্যানিমেশন ও আইকন মোশন নিয়ন্ত্রণ করুন — মোবাইল ও ডেস্কটপে দ্রুত ও স্মুথ পারফরম্যান্স বজায় রাখে।
            </p>
          </div>

        {/* Scroll Reveal Animation Controls */}
        <div className="p-4 rounded-2xl bg-[var(--dhr-surface)]/55 border border-[var(--dhr-border)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">ওয়েবসাইট স্ক্রল অ্যানিমেশন (Scroll Reveal)</h3>
              <p className="text-[11px] text-[var(--dhr-muted)]">
                ক্রেতারা নিচে স্ক্রল করলে প্রোডাক্ট কার্ড ও সেকশনগুলো স্মুথভাবে ভেসে উঠবে।
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer px-3 py-1.5 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)]">
              <input
                type="checkbox"
                checked={revealEnabled}
                onChange={(e) => {
                  setAnimations({ ...animations, scrollRevealEnabled: e.target.checked });
                  markDirty();
                }}
              />
              <span>{revealEnabled ? 'চালু আছে' : 'বন্ধ আছে'}</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">অ্যানিমেশন স্টাইল</label>
              <select
                value={revealStyle}
                onChange={(e) => {
                  setAnimations({
                    ...animations,
                    scrollRevealStyle: e.target.value as typeof revealStyle,
                  });
                  markDirty();
                  setAnimPreviewNonce((n) => n + 1);
                }}
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] font-medium"
              >
                <option value="fade-up">নিচ থেকে ভেসে ওঠা (Fade Up)</option>
                <option value="fade-in">হালকা ফেড-ইন (Fade In)</option>
                <option value="slide-left">পাশ থেকে স্লাইড (Slide Left)</option>
                <option value="zoom-subtle">মৃদু জুম (Subtle Zoom)</option>
                <option value="none">কোনোটিই নয় (বন্ধ)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold mb-1">
                গতি / সময় ({revealDur}ms)
              </label>
              <input
                type="range"
                min={250}
                max={600}
                step={20}
                value={revealDur}
                onChange={(e) => {
                  setAnimations({ ...animations, scrollRevealDurationMs: Number(e.target.value) });
                  markDirty();
                }}
                className="w-full accent-[var(--dhr-accent)] mt-2"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">ডিলে / বিলম্ব (ms)</label>
              <input
                type="number"
                min={0}
                max={400}
                step={20}
                value={animations.scrollRevealDelayMs || 0}
                onChange={(e) => {
                  setAnimations({ ...animations, scrollRevealDelayMs: Number(e.target.value) });
                  markDirty();
                }}
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] tabular-nums"
              />
            </div>
          </div>

          {/* Interactive Animation Preview Box */}
          <div className="p-3.5 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] flex flex-wrap items-center justify-between gap-3">
            <div
              key={`${animPreviewNonce}-${revealStyle}-${revealEnabled}`}
              style={{
                transition: `opacity ${revealDur}ms ease-out, transform ${revealDur}ms ease-out`,
                animation:
                  revealEnabled && revealStyle !== 'none'
                    ? undefined
                    : 'none',
              }}
              className="flex items-center gap-3 animate-[fadeIn_0.4s_ease-out]"
            >
              <div className="w-10 h-10 rounded-xl bg-[var(--dhr-accent)]/15 border border-[var(--dhr-accent)]/30 flex items-center justify-center text-xs font-bold text-[var(--dhr-accent)]">
                DHR
              </div>
              <div className="text-xs">
                <div className="font-bold">অ্যানিমেশন প্রিভিউ বক্স</div>
                <div className="text-[11px] text-[var(--dhr-muted)]">
                  স্টাইল: {revealStyle} · সময়: {revealDur}ms
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAnimPreviewNonce((n) => n + 1)}
              className="px-3.5 py-2 rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] text-xs font-semibold hover:border-[var(--dhr-accent)] cursor-pointer"
            >
              প্রিভিউ পরীক্ষা করুন
            </button>
          </div>
        </div>

        {/* Lottie Micro-Animation Toggles */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold">মাইক্রো-ইন্টারঅ্যাকশন ও আইকন অ্যানিমেশন</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {[
              { key: 'shoppingBagEnabled', label: 'শপিং ব্যাগ অ্যানিমেশন' },
              { key: 'deliveryTruckEnabled', label: 'ডেলিভারি ট্রাক অ্যানিমেশন' },
              { key: 'menuIconEnabled', label: 'মেনু আইকন ট্রানজিশন' },
              { key: 'searchFeedbackEnabled', label: 'সার্চ ফিডব্যাক অ্যানিমেশন' },
              { key: 'orderProgressEnabled', label: 'অর্ডার প্রগ্রেস অ্যানিমেশন' },
              { key: 'orderSuccessEnabled', label: 'অর্ডার সম্পন্ন সেলিব্রেশন' },
            ].map((item) => (
              <label key={item.key} className="flex items-center gap-2 p-3 rounded-xl bg-[var(--dhr-surface)]/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean((animations as unknown as Record<string, unknown>)[item.key])}
                  onChange={(e) => {
                    setAnimations({ ...animations, [item.key]: e.target.checked });
                    markDirty();
                  }}
                />
                <span className="font-semibold">{item.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-4 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex items-center gap-3.5">
            <BoxOpenAnim className="w-12 h-12 shrink-0" forcePlay label="Box Open Lottie Preview" />
            <div className="text-xs space-y-0.5">
              <div className="font-semibold">box open (ক্লিক করে দেখুন)</div>
              <p className="text-[var(--dhr-muted)]">
                অর্ডার কনফার্মেশন ও ট্র্যাকিং পেজে ব্যবহৃত হয়।
              </p>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex items-center gap-3.5">
            <CartLottieAnim className="w-12 h-12 shrink-0" forcePlay label="Cart Lottie Preview" />
            <div className="text-xs space-y-0.5">
              <div className="font-semibold">cart (ক্লিক করে দেখুন)</div>
              <p className="text-[var(--dhr-muted)]">
                কার্ট ড্রয়ার ও খালি ব্যাগ স্ক্রিনে ব্যবহৃত হয়।
              </p>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex items-center gap-3.5">
            <BagArrowAnim className="w-12 h-12 shrink-0" forcePlay label="Bag Arrow Lottie Preview" />
            <div className="text-xs space-y-0.5">
              <div className="font-semibold">Bag arrow (ক্লিক করে দেখুন)</div>
              <p className="text-[var(--dhr-muted)]">
                প্রোডাক্ট কার্ড ও Add-to-Bag বাটনে ব্যবহৃত হয়।
              </p>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex items-center gap-3.5">
            <BoxDelAnim className="w-12 h-12 shrink-0" forcePlay label="Box Del Lottie Preview" />
            <div className="text-xs space-y-0.5">
              <div className="font-semibold">box del (ক্লিক করে দেখুন)</div>
              <p className="text-[var(--dhr-muted)]">
                বাতিল অর্ডার ও ডিলিট কনফার্মেশনে ব্যবহৃত হয়।
              </p>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex items-center gap-3.5">
            <CheckboxAnim className="w-12 h-12 shrink-0" forcePlay label="Checkbox Lottie Preview" />
            <div className="text-xs space-y-0.5">
              <div className="font-semibold">checkbox (ক্লিক করে দেখুন)</div>
              <p className="text-[var(--dhr-muted)]">
                অর্ডার সফল ও ডেলিভারি সম্পূর্ণ বার্তায় ব্যবহৃত হয়।
              </p>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex items-center gap-3.5">
            <SearchLottieAnim className="w-12 h-12 shrink-0" forcePlay label="Search Lottie Preview" />
            <div className="text-xs space-y-0.5">
              <div className="font-semibold">search (ক্লিক করে দেখুন)</div>
              <p className="text-[var(--dhr-muted)]">
                সার্চ বার ও অর্ডার ট্র্যাকিংয়ে ব্যবহৃত হয়।
              </p>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex items-center gap-3.5 sm:col-span-2">
            <div className="w-12 h-12 rounded-full bg-gradient-to-b from-[#2CE273] to-[#1EB854] flex items-center justify-center shrink-0">
              <WhatsAppLottieAnim className="w-8 h-8" inverted forcePlay label="WhatsApp Lottie Preview" />
            </div>
            <div className="text-xs space-y-0.5">
              <div className="font-semibold">whatsapp (ক্লিক করে দেখুন)</div>
              <p className="text-[var(--dhr-muted)]">
                ফ্লোটিং হোয়াটসঅ্যাপ সাপোর্ট বাটনে ব্যবহৃত হয়।
              </p>
            </div>
          </div>
        </div>
        <div className="space-y-2">
          <label className="block text-xs font-semibold">কাস্টম ডেলিভারি ট্রাক Lottie JSON URL (ঐচ্ছিক)</label>
          <input
            value={animations.deliveryTruckLottieUrl}
            onChange={(e) => {
              setAnimations({ ...animations, deliveryTruckLottieUrl: e.target.value });
              markDirty();
            }}
            placeholder="Optional Lottie JSON asset path"
            className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
          />
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => save('animations', animations)}
          className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          {saving ? 'প্রকাশ হচ্ছে...' : 'অ্যানিমেশন সেটিংস প্রকাশ করুন'}
        </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      {publishBarNode}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4">
        <h2 className="font-display text-xl font-bold">Website Settings</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            value={website.storeNameEn}
            onChange={(e) => {
              setWebsite({ ...website, storeNameEn: e.target.value });
              markDirty();
            }}
            placeholder="Store Name (EN)"
            className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
          />
          <input
            value={website.storeNameBn}
            onChange={(e) => {
              setWebsite({ ...website, storeNameBn: e.target.value });
              markDirty();
            }}
            placeholder="স্টোরের নাম (বাংলা)"
            className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
          />
          <div>
            <label className="block text-xs font-semibold mb-1">Low Stock Threshold</label>
            <input
              type="number"
              value={website.lowStockThreshold}
              onChange={(e) => {
                setWebsite({ ...website, lowStockThreshold: Number(e.target.value) });
                markDirty();
              }}
              className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
            />
          </div>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => save('website', website)}
          className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          {saving ? 'Publishing...' : 'Save & Publish Website Settings'}
        </button>
      </div>

      {/* Connected Firebase Guide */}
      <div className="bg-[var(--dhr-surface)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3 text-xs leading-relaxed">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-bold flex items-center gap-2">
            <Database className="w-4 h-4 text-[var(--dhr-accent)]" />
            <span>Connected Firebase Project: {firebaseConfig.projectId}</span>
          </h3>
          <button
            type="button"
            disabled={seeding}
            onClick={async () => {
              setSeeding(true);
              try {
                await seedInitialStorefrontData(true);
                showToast('Demo products, categories, locations & settings seeded to Firestore!', 'success');
              } finally {
                setSeeding(false);
              }
            }}
            className="px-3.5 py-2 rounded-xl bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] font-semibold cursor-pointer"
          >
            {seeding ? 'Seeding...' : 'Re-Seed Sample Data to Firestore'}
          </button>
        </div>
        <p className="text-[var(--dhr-muted)]">
          Firestore Database ID: <strong className="font-mono-tabular">{firebaseConfig.firestoreDatabaseId}</strong>.
          This application runs on Cloud Firestore &amp; Firebase Authentication, with <strong>Cloudinary</strong> signed media uploads and server-side <strong>Gemini AI</strong> copywriting. Ensure <code className="px-1 bg-black/5 rounded">CLOUDINARY_CLOUD_NAME</code>, <code className="px-1 bg-black/5 rounded">CLOUDINARY_API_KEY</code>, <code className="px-1 bg-black/5 rounded">CLOUDINARY_API_SECRET</code>, and <code className="px-1 bg-black/5 rounded">GEMINI_API_KEY</code> are configured in your server / Vercel environment variables.
        </p>
      </div>
    </div>
  );
};

async function compressLogoFallback(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format'));
      img.onload = () => {
        const maxWidth = 420;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png', 0.9));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const AdminLogoPanel: React.FC<{
  onDirtyChange?: (dirty: boolean) => void;
}> = ({ onDirtyChange }) => {
  const { settings, adminAccount, showToast, lang } = useStore();
  const draftLogo = settings.visualDraft?.logo;
  const hydratedLogo = draftLogo || settings.logo || DEFAULT_SETTINGS.logo;
  const [draft, setDraft] = useState<LogoSettings>(hydratedLogo);
  const [uploadingTarget, setUploadingTarget] = useState<'desktop' | 'mobile' | null>(null);
  const [uploadPct, setUploadPct] = useState(0);
  const [isDirty, setIsDirty] = useState(false);
  const dirtyRef = useRef(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (dirtyRef.current) return;
    setDraft(draftLogo || settings.logo || DEFAULT_SETTINGS.logo);
    setIsDirty(false);
    onDirtyChange?.(false);
  }, [settings.logo, draftLogo, onDirtyChange]);

  const updateLogoDraft = (updater: (prev: LogoSettings) => LogoSettings) => {
    setDraft((prev) => updater(prev));
    dirtyRef.current = true;
    setIsDirty(true);
    onDirtyChange?.(true);
  };

  const handleUpload = async (target: 'desktop' | 'mobile', file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a PNG, SVG, WebP, or JPG logo image.', 'error');
      return;
    }
    setUploadingTarget(target);
    setUploadPct(10);
    try {
      let url = '';
      try {
        url = await uploadProductMedia(file, 'logos', (pct) => setUploadPct(pct));
      } catch (cloudErr) {
        // Fallback to compressed PNG data URL if Cloudinary credentials are not set yet
        url = await compressLogoFallback(file);
        showToast(
          cloudErr instanceof Error
            ? `Cloudinary unavailable (${cloudErr.message}) — saved compressed preview locally`
            : 'Saved compressed logo preview',
          'info'
        );
      }

      updateLogoDraft((prev) => ({
        ...prev,
        previousDesktopLogoUrl:
          target === 'desktop' && prev.desktopLogoUrl && prev.desktopLogoUrl !== url
            ? prev.desktopLogoUrl
            : prev.previousDesktopLogoUrl,
        previousMobileLogoUrl:
          target === 'mobile' && prev.mobileLogoUrl && prev.mobileLogoUrl !== url
            ? prev.mobileLogoUrl
            : prev.previousMobileLogoUrl,
        ...(target === 'desktop' ? { desktopLogoUrl: url } : { mobileLogoUrl: url }),
      }));
      showToast(`${target === 'desktop' ? 'Desktop' : 'Mobile'} logo ready — preview below and Save Draft or Publish Live!`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Logo upload failed', 'error');
    } finally {
      setUploadingTarget(null);
      setUploadPct(0);
    }
  };

  const buildPayload = (): LogoSettings => {
    const currentSaved = settings.logo || DEFAULT_SETTINGS.logo;
    return {
      ...draft,
      previousDesktopLogoUrl:
        currentSaved.desktopLogoUrl && currentSaved.desktopLogoUrl !== draft.desktopLogoUrl
          ? currentSaved.desktopLogoUrl
          : draft.previousDesktopLogoUrl,
      previousMobileLogoUrl:
        currentSaved.mobileLogoUrl && currentSaved.mobileLogoUrl !== draft.mobileLogoUrl
          ? currentSaved.mobileLogoUrl
          : draft.previousMobileLogoUrl,
    };
  };

  const handleSaveDraft = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await saveCustomizationDraftModule('logo', buildPayload(), settings.visualDraft);
      dirtyRef.current = false;
      setIsDirty(false);
      onDirtyChange?.(false);
      showToast('লোগো ড্রাফটে সেভ হয়েছে (লাইভ নয়)।', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Draft save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardDraft = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await discardCustomizationDraftModule('logo', settings.visualDraft);
      dirtyRef.current = false;
      setIsDirty(false);
      setDraft(settings.logo || DEFAULT_SETTINGS.logo);
      onDirtyChange?.(false);
      showToast('লোগো ড্রাফট বাতিল করে লাইভ লোগো ফিরিয়ে আনা হয়েছে।', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Discard failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const payload = buildPayload();
      await publishCustomizationModules({
        updates: { logo: payload },
        clearDraftKeys: ['logo'],
        currentSettings: settings,
        actor: adminAccount,
        actionLabelBn: 'লোগো ও ব্র্যান্ডিং পরিবর্তন',
        actionLabelEn: 'Published storefront logo',
        module: 'logo',
      });
      if (adminAccount) {
        await recordAdminAuditLog(
          adminAccount,
          'logo_updated',
          'settings',
          `Published storefront logo (desktop ${payload.desktopHeightPx}px, mobile ${payload.mobileHeightPx}px, align: ${payload.alignment})`,
          'logo'
        );
      }
      dirtyRef.current = false;
      setIsDirty(false);
      onDirtyChange?.(false);
      showToast('লোগো স্থায়ীভাবে লাইভ ওয়েবসাইটে প্রকাশিত হয়েছে!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'লোগো প্রকাশ ব্যর্থ হয়েছে', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRestorePrevious = async () => {
    if (saving) return;
    if (!draft.previousDesktopLogoUrl && !draft.previousMobileLogoUrl) {
      showToast('পুনরুদ্ধারের জন্য কোনো পূর্ববর্তী লোগো সংরক্ষিত নেই।', 'info');
      return;
    }
    setSaving(true);
    try {
      const next: LogoSettings = {
        ...draft,
        desktopLogoUrl: draft.previousDesktopLogoUrl || draft.desktopLogoUrl,
        mobileLogoUrl: draft.previousMobileLogoUrl || draft.mobileLogoUrl,
        previousDesktopLogoUrl: draft.desktopLogoUrl,
        previousMobileLogoUrl: draft.mobileLogoUrl,
      };
      setDraft(next);
      await publishCustomizationModules({
        updates: { logo: next },
        clearDraftKeys: ['logo'],
        currentSettings: settings,
        actor: adminAccount,
        actionLabelBn: 'পূর্ববর্তী লোগো পুনরুদ্ধার',
        actionLabelEn: 'Restored previous custom logo',
        module: 'logo',
      });
      if (adminAccount) {
        await recordAdminAuditLog(adminAccount, 'logo_restored', 'settings', 'Restored previous custom logo', 'logo');
      }
      dirtyRef.current = false;
      setIsDirty(false);
      onDirtyChange?.(false);
      showToast('পূর্ববর্তী লোগো পুনরুদ্ধার হয়েছে!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'লোগো পুনরুদ্ধার ব্যর্থ হয়েছে', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const next: LogoSettings = {
        ...DEFAULT_SETTINGS.logo,
        previousDesktopLogoUrl: draft.desktopLogoUrl || draft.previousDesktopLogoUrl,
        previousMobileLogoUrl: draft.mobileLogoUrl || draft.previousMobileLogoUrl,
      };
      setDraft(next);
      await publishCustomizationModules({
        updates: { logo: next },
        clearDraftKeys: ['logo'],
        currentSettings: settings,
        actor: adminAccount,
        actionLabelBn: 'ডিফল্ট লোগোতে প্রত্যাবর্তন',
        actionLabelEn: 'Reset logo to default DHR crest',
        module: 'logo',
      });
      if (adminAccount) {
        await recordAdminAuditLog(adminAccount, 'logo_reset', 'settings', 'Reset logo to default DHR crest', 'logo');
      }
      dirtyRef.current = false;
      setIsDirty(false);
      onDirtyChange?.(false);
      showToast('ডিফল্ট DHR লোগো ফিরিয়ে আনা হয়েছে!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ডিফল্ট লোগো রিসেট ব্যর্থ হয়েছে', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <ImagePlus className="w-5 h-5 text-[var(--dhr-accent)]" />
            <span>Logo Management</span>
          </h2>
          <p className="text-xs text-[var(--dhr-muted)]">
            Upload separate Desktop &amp; Mobile brand logos, preview live, resize, align, or restore previous logos anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(draft.previousDesktopLogoUrl || draft.previousMobileLogoUrl) && (
            <button
              type="button"
              disabled={saving}
              onClick={handleRestorePrevious}
              className="px-3.5 py-2 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer disabled:opacity-50"
            >
              <History className="w-3.5 h-3.5" />
              <span>Restore Previous Logo</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={handleResetDefault}
            className="px-3.5 py-2 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default Crest</span>
          </button>
        </div>
      </div>

      <CustomizationPublishBar
        lang={lang}
        isDirty={isDirty}
        hasSavedDraft={Boolean(draftLogo)}
        publishMeta={settings.publishMeta}
        busy={saving || uploadingTarget !== null}
        onSaveDraft={handleSaveDraft}
        onDiscardDraft={handleDiscardDraft}
        onPublishLive={handleSave}
      />

      {/* Live Preview Panel */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--dhr-muted)]">
            Desktop Navbar Preview ({draft.alignment})
          </div>
          <div
            className={`h-16 px-4 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] flex items-center ${
              draft.alignment === 'center' ? 'justify-center' : 'justify-start'
            }`}
          >
            <BrandLogo
              lang={lang}
              storeNameEn={settings.website.storeNameEn}
              storeNameBn={settings.website.storeNameBn}
              logoSettings={draft}
              forceViewport="desktop"
            />
          </div>
        </div>

        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--dhr-muted)]">
            Mobile Header Preview
          </div>
          <div className="h-14 px-4 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] flex items-center justify-start">
            <BrandLogo
              lang={lang}
              storeNameEn={settings.website.storeNameEn}
              storeNameBn={settings.website.storeNameBn}
              logoSettings={draft}
              forceViewport="mobile"
            />
          </div>
        </div>
      </div>

      {/* Upload & URL Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Desktop Logo</h3>
            <label className="px-3 py-1.5 rounded-lg bg-[var(--dhr-surface)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)] transition-colors">
              <Upload className="w-3.5 h-3.5" />
              <span>
                {uploadingTarget === 'desktop' ? `Uploading ${uploadPct}%` : 'Upload Image'}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => handleUpload('desktop', e.target.files?.[0])}
              />
            </label>
          </div>
          <input
            value={draft.desktopLogoUrl}
            onChange={(e) =>
              updateLogoDraft((prev) => ({ ...prev, desktopLogoUrl: e.target.value }))
            }
            placeholder="Or paste logo image URL (https://...)"
            className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
          />
          <div>
            <div className="flex justify-between text-xs font-medium mb-1">
              <span>Desktop Height</span>
              <span className="tabular-nums font-semibold">{draft.desktopHeightPx}px</span>
            </div>
            <input
              type="range"
              min={22}
              max={54}
              value={draft.desktopHeightPx}
              onChange={(e) =>
                updateLogoDraft((prev) => ({
                  ...prev,
                  desktopHeightPx: Number(e.target.value),
                }))
              }
              className="w-full accent-[var(--dhr-accent)]"
            />
          </div>
        </div>

        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Mobile Logo (Optional)</h3>
            <label className="px-3 py-1.5 rounded-lg bg-[var(--dhr-surface)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--dhr-accent)] hover:text-[var(--dhr-accent-fg)] transition-colors">
              <Upload className="w-3.5 h-3.5" />
              <span>
                {uploadingTarget === 'mobile' ? `Uploading ${uploadPct}%` : 'Upload Image'}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => handleUpload('mobile', e.target.files?.[0])}
              />
            </label>
          </div>
          <input
            value={draft.mobileLogoUrl}
            onChange={(e) =>
              updateLogoDraft((prev) => ({ ...prev, mobileLogoUrl: e.target.value }))
            }
            placeholder="Uses Desktop Logo if left empty"
            className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
          />
          <div>
            <div className="flex justify-between text-xs font-medium mb-1">
              <span>Mobile Height</span>
              <span className="tabular-nums font-semibold">{draft.mobileHeightPx}px</span>
            </div>
            <input
              type="range"
              min={20}
              max={44}
              value={draft.mobileHeightPx}
              onChange={(e) =>
                updateLogoDraft((prev) => ({
                  ...prev,
                  mobileHeightPx: Number(e.target.value),
                }))
              }
              className="w-full accent-[var(--dhr-accent)]"
            />
          </div>
        </div>
      </div>

      {/* Alignment & Wordmark Options */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold">Desktop Alignment:</span>
            <select
              value={draft.alignment}
              onChange={(e) =>
                updateLogoDraft((prev) => ({
                  ...prev,
                  alignment: e.target.value as 'left' | 'center',
                }))
              }
              className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] font-medium"
            >
              <option value="left">Left Aligned</option>
              <option value="center">Center Aligned</option>
            </select>
          </div>

          <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={draft.showBrandTextWithLogo}
              onChange={(e) =>
                updateLogoDraft((prev) => ({
                  ...prev,
                  showBrandTextWithLogo: e.target.checked,
                }))
              }
            />
            <span>Show "{settings.website.storeNameEn}" wordmark beside logo</span>
          </label>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          {saving ? (
            <ActionButtonLoader inverted label="Saving..." />
          ) : (
            <>
              <Check className="w-4 h-4" />
              <span>Save Logo Settings</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

const ALL_MODULES: { key: AdminModuleKey; label: string }[] = [
  { key: 'overview', label: 'ওভারভিউ' },
  { key: 'reports', label: 'বিক্রয় ও রিপোর্ট' },
  { key: 'preview', label: 'মোবাইল প্রিভিউ' },
  { key: 'builder', label: 'লাইভ ওয়েবসাইট এডিটর' },
  { key: 'layoutSize', label: 'রেসপনসিভ সাইজ কন্ট্রোল' },
  { key: 'history', label: 'পরিবর্তনের ইতিহাস' },
  { key: 'recycleBin', label: 'রিসাইকেল বিন' },
  { key: 'popups', label: 'প্রোমো পপআপ' },
  { key: 'flashSale', label: 'ঘোষণা ও ফ্ল্যাশ সেল' },
  { key: 'seo', label: 'গুগল SEO' },
  { key: 'backup', label: 'ব্যাকআপ ও রিস্টোর' },
  { key: 'ai', label: 'DHR AI অ্যাসিস্ট্যান্ট' },
  { key: 'orders', label: 'অর্ডারসমূহ' },
  { key: 'tracking', label: 'ট্র্যাকিং স্টুডিও' },
  { key: 'memos', label: 'অর্ডার মেমো' },
  { key: 'products', label: 'পণ্যসমূহ' },
  { key: 'categories', label: 'ক্যাটাগরি' },
  { key: 'inventory', label: 'স্টক ও ইনভেন্টরি' },
  { key: 'customers', label: 'ক্রেতা তালিকা' },
  { key: 'reviews', label: 'রিভিউ' },
  { key: 'coupons', label: 'কুপন' },
  { key: 'banners', label: 'হিরো ব্যানার' },
  { key: 'sections', label: 'হোমপেজ ও মেনু' },
  { key: 'menuDesign', label: 'মেনু ডিজাইন ম্যানেজার' },
  { key: 'interactiveExperience', label: 'ইন্টারঅ্যাক্টিভ এক্সপেরিয়েন্স' },
  { key: 'loadingExperience', label: 'লোডিং স্ক্রিন সেটিংস' },
  { key: 'logo', label: 'লোগো ও ব্র্যান্ডিং' },
  { key: 'locations', label: 'লোকেশন' },
  { key: 'delivery', label: 'ডেলিভারি চার্জ' },
  { key: 'theme', label: 'থিম ও রঙ' },
  { key: 'language', label: 'ভাষা' },
  { key: 'contact', label: 'যোগাযোগ' },
  { key: 'footer', label: 'ফুটার' },
  { key: 'animations', label: 'অ্যানিমেশন স্টুডিও' },
  { key: 'website', label: 'ওয়েবসাইট তথ্য' },
  { key: 'authSettings', label: 'গ্রাহক লগইন' },
];

function defaultPermissionsForRole(role: 'admin' | 'manager' | 'staff'): AdminModuleKey[] {
  if (role === 'admin') {
    return ALL_MODULES.map((m) => m.key);
  }
  if (role === 'manager') {
    return [
      'overview',
      'reports',
      'popups',
      'flashSale',
      'ai',
      'orders',
      'tracking',
      'memos',
      'products',
      'categories',
      'inventory',
      'customers',
      'reviews',
      'coupons',
      'banners',
      'sections',
      'logo',
    ];
  }
  return ['overview', 'orders', 'memos', 'products', 'inventory'];
}

export const AdminUsersPanel: React.FC = () => {
  const { adminAccount, showToast } = useStore();
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [invites, setInvites] = useState<AdminInvite[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'manager' | 'staff'>('manager');
  const [invitePerms, setInvitePerms] = useState<AdminModuleKey[]>(defaultPermissionsForRole('manager'));

  const [staffName, setStaffName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState<'admin' | 'manager' | 'staff'>('manager');
  const [staffPerms, setStaffPerms] = useState<AdminModuleKey[]>(defaultPermissionsForRole('manager'));
  const [creatingStaff, setCreatingStaff] = useState(false);

  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);

  useEffect(() => {
    const u1 = subscribeAdminUsers(setAdmins);
    const u2 = adminAccount?.role === 'super_admin' ? subscribeAdminInvites(setInvites) : () => {};
    const u3 = subscribeAdminAuditLogs(setAuditLogs);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [adminAccount?.role]);

  if (adminAccount?.role !== 'super_admin') {
    return (
      <div className="p-6 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] text-sm text-[var(--dhr-muted)]">
        Only the Super Admin can create, edit, or manage Admin &amp; Manager accounts.
      </div>
    );
  }

  const togglePerm = (list: AdminModuleKey[], key: AdminModuleKey): AdminModuleKey[] =>
    list.includes(key) ? list.filter((p) => p !== key) : [...list, key];

  const handleInviteGoogle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !inviteName.trim()) return;
    const cleanEmail = inviteEmail.trim().toLowerCase();
    try {
      await saveAdminInviteDoc({
        email: cleanEmail,
        name: inviteName.trim(),
        role: inviteRole,
        permissions: invitePerms.length > 0 ? invitePerms : defaultPermissionsForRole(inviteRole),
        active: true,
        createdAt: null,
      });
      await recordAdminAuditLog(
        adminAccount,
        'google_admin_invited',
        'adminInvites',
        `Invited ${inviteName.trim()} (${cleanEmail}) as ${inviteRole}`,
        cleanEmail
      );
      setInviteEmail('');
      setInviteName('');
      showToast('Google Admin/Manager invitation saved!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save invitation', 'error');
    }
  };

  const handleCreateMobileStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffPhone.trim() || staffPassword.length < 6 || !staffName.trim()) return;
    setCreatingStaff(true);
    try {
      const uid = await createStaffAuthAccount(staffPhone.trim(), staffPassword);
      const perms = staffPerms.length > 0 ? staffPerms : defaultPermissionsForRole(staffRole);
      await saveAdminUserDoc(
        {
          uid,
          name: staffName.trim(),
          phone: staffPhone.trim(),
          authType: 'mobile_password',
          role: staffRole,
          permissions: perms,
          active: true,
        },
        true
      );
      await recordAdminAuditLog(
        adminAccount,
        'staff_account_created',
        'admins',
        `Created ${staffRole} account for ${staffName.trim()} (${staffPhone.trim()})`,
        uid
      );
      setStaffName('');
      setStaffPhone('');
      setStaffPassword('');
      showToast('Admin/Manager account created securely in Firebase Auth!', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create account';
      if (msg.includes('operation-not-allowed')) {
        showToast(
          'Enable Email/Password sign-in in Firebase Console Authentication -> Sign-in method to create mobile+password logins.',
          'error'
        );
      } else {
        showToast(msg, 'error');
      }
    } finally {
      setCreatingStaff(false);
    }
  };

  const handleSaveEditedUser = async () => {
    if (!editingUser) return;
    try {
      await saveAdminUserDoc(editingUser, false);
      await recordAdminAuditLog(
        adminAccount,
        'admin_permissions_updated',
        'admins',
        `Updated ${editingUser.name} -> role: ${editingUser.role}, ${editingUser.permissions.length} modules`,
        editingUser.uid
      );
      setEditingUser(null);
      showToast('Admin permissions & role updated!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update admin permissions', 'error');
    }
  };

  const handleDeleteAdmin = async (adm: AdminUser) => {
    if (adm.role === 'super_admin') return;
    try {
      await deleteAdminUserDoc(adm.uid);
      await recordAdminAuditLog(
        adminAccount,
        'admin_deleted',
        'admins',
        `Removed admin user ${adm.name} (${adm.email || adm.phone})`,
        adm.uid
      );
      showToast(`Removed ${adm.name}`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove admin account', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold flex items-center gap-2">
          <Shield className="w-5 h-5 text-[var(--dhr-accent)]" />
          <span>Admin &amp; Manager Management</span>
        </h2>
        <p className="text-xs text-[var(--dhr-muted)] mt-0.5">
          Create Admins or Managers via Mobile + Password (hashed by Firebase Auth) or Google Email Invite, assign per-module permissions, and monitor audit logs.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Form 1: Authorize Google Admin/Manager */}
        <form
          onSubmit={handleInviteGoogle}
          className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3"
        >
          <h3 className="font-semibold text-sm">Authorize Google Admin / Manager</h3>
          <input
            required
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="Google Email"
            className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
          />
          <input
            required
            value={inviteName}
            onChange={(e) => setInviteName(e.target.value)}
            placeholder="Full Name"
            className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
          />
          <select
            value={inviteRole}
            onChange={(e) => {
              const r = e.target.value as 'admin' | 'manager' | 'staff';
              setInviteRole(r);
              setInvitePerms(defaultPermissionsForRole(r));
            }}
            className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
          >
            <option value="admin">Admin</option>
            <option value="manager">Manager</option>
            <option value="staff">Staff (Orders &amp; Inventory)</option>
          </select>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[var(--dhr-muted)]">Module Permissions:</div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_MODULES.map((m) => {
                const checked = invitePerms.includes(m.key);
                return (
                  <label
                    key={m.key}
                    className={`px-2 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                      checked
                        ? 'bg-[var(--dhr-surface)] border-[var(--dhr-accent)] text-[var(--dhr-ink)]'
                        : 'border-[var(--dhr-border)] text-[var(--dhr-muted)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => setInvitePerms((p) => togglePerm(p, m.key))}
                      className="sr-only"
                    />
                    <span>{m.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer"
          >
            Authorize Google Account
          </button>
        </form>

        {/* Form 2: Mobile + Password Account */}
        <form
          onSubmit={handleCreateMobileStaff}
          className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3"
        >
          <h3 className="font-semibold text-sm">Create Mobile + Password Admin / Manager</h3>
          <input
            required
            value={staffName}
            onChange={(e) => setStaffName(e.target.value)}
            placeholder="Full Name"
            className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
          />
          <input
            required
            type="tel"
            value={staffPhone}
            onChange={(e) => setStaffPhone(e.target.value)}
            placeholder="Mobile Number (01XXXXXXXXX)"
            className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
          />
          <input
            required
            type="password"
            minLength={6}
            value={staffPassword}
            onChange={(e) => setStaffPassword(e.target.value)}
            placeholder="Password (min 6 chars, hashed securely by Firebase Auth)"
            className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
          />
          <select
            value={staffRole}
            onChange={(e) => {
              const r = e.target.value as 'admin' | 'manager' | 'staff';
              setStaffRole(r);
              setStaffPerms(defaultPermissionsForRole(r));
            }}
            className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-sm"
          >
            <option value="manager">Manager</option>
            <option value="admin">Admin</option>
            <option value="staff">Staff</option>
          </select>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[var(--dhr-muted)]">Module Permissions:</div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_MODULES.map((m) => {
                const checked = staffPerms.includes(m.key);
                return (
                  <label
                    key={m.key}
                    className={`px-2 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                      checked
                        ? 'bg-[var(--dhr-surface)] border-[var(--dhr-accent)] text-[var(--dhr-ink)]'
                        : 'border-[var(--dhr-border)] text-[var(--dhr-muted)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => setStaffPerms((p) => togglePerm(p, m.key))}
                      className="sr-only"
                    />
                    <span>{m.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={creatingStaff}
            className="px-4 py-2 rounded-xl bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {creatingStaff ? 'Creating...' : 'Create Account'}
          </button>
        </form>
      </div>

      {/* Inline Permissions & Role Editor Modal */}
      {editingUser && (
        <div className="bg-[var(--dhr-surface)] border border-[var(--dhr-accent)] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">
              Edit Permissions for {editingUser.name}
            </h3>
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              className="text-xs font-semibold text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)] cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              value={editingUser.name}
              onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })}
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-sm"
            />
            <select
              value={editingUser.role}
              onChange={(e) =>
                setEditingUser({
                  ...editingUser,
                  role: e.target.value as 'admin' | 'manager' | 'staff',
                })
              }
              className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] text-sm"
            >
              <option value="admin">Admin</option>
              <option value="manager">Manager</option>
              <option value="staff">Staff</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ALL_MODULES.map((m) => {
              const checked = editingUser.permissions.includes(m.key);
              return (
                <label
                  key={m.key}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                    checked
                      ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] border-transparent'
                      : 'bg-[var(--dhr-card)] border-[var(--dhr-border)] text-[var(--dhr-muted)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setEditingUser({
                        ...editingUser,
                        permissions: togglePerm(editingUser.permissions, m.key),
                      })
                    }
                    className="sr-only"
                  />
                  <span>{m.label}</span>
                </label>
              );
            })}
          </div>
          <button
            type="button"
            onClick={handleSaveEditedUser}
            className="px-5 py-2 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer"
          >
            Save Role &amp; Permissions
          </button>
        </div>
      )}

      {/* Active Admins List */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl divide-y divide-[var(--dhr-border)]">
        {admins.map((adm) => (
          <div key={adm.uid} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <div className="flex items-center gap-3">
              {adm.photoURL ? (
                <img
                  src={adm.photoURL}
                  alt={adm.name}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border border-[var(--dhr-border)]"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-[var(--dhr-surface)] text-xs font-bold flex items-center justify-center">
                  {(adm.name || 'A').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div>
                <div className="font-semibold">
                  {adm.name} · <span className="text-xs uppercase text-[var(--dhr-accent)]">{adm.role}</span>
                </div>
                <div className="text-xs text-[var(--dhr-muted)]">
                  {adm.email || adm.phone} · {adm.authType} · {adm.permissions.length} modules
                </div>
              </div>
            </div>
            {adm.role === 'super_admin' ? (
              <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                Protected Primary Owner
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(adm)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1 hover:bg-[var(--dhr-surface)] cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Permissions</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await saveAdminUserDoc({ ...adm, active: !adm.active }, false);
                    await recordAdminAuditLog(
                      adminAccount,
                      adm.active ? 'admin_disabled' : 'admin_enabled',
                      'admins',
                      `${adm.active ? 'Disabled' : 'Enabled'} ${adm.name}`,
                      adm.uid
                    );
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    adm.active ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'
                  }`}
                >
                  {adm.active ? 'Active' : 'Disabled'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteAdmin(adm)}
                  aria-label={`Delete ${adm.name}`}
                  className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {invites.length > 0 && (
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-2">
          <h3 className="text-xs font-semibold text-[var(--dhr-muted)]">Authorized Google Invites</h3>
          {invites.map((inv) => (
            <div key={inv.email} className="flex items-center justify-between text-xs py-1">
              <span>
                {inv.name} ({inv.email}) — {inv.role} ({inv.permissions.length} modules)
              </span>
              <button
                type="button"
                onClick={async () => {
                  await deleteAdminInviteDoc(inv.email);
                  await recordAdminAuditLog(
                    adminAccount,
                    'google_invite_revoked',
                    'adminInvites',
                    `Revoked invite for ${inv.email}`,
                    inv.email
                  );
                }}
                className="text-red-600 p-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Admin Audit Log (Owner can delete individual or clear all logs) */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <History className="w-4 h-4 text-[var(--dhr-accent)]" />
            <span>Admin Activity Audit Log</span>
          </h3>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-[var(--dhr-muted)]">
              {auditLogs.length} log(s)
            </span>
            {auditLogs.length > 0 && (
              <button
                type="button"
                onClick={async () => {
                  await clearAuditLogsAdmin(auditLogs.map((l) => l.id));
                  showToast('Cleared audit logs', 'info');
                }}
                className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-red-100 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear All Logs</span>
              </button>
            )}
          </div>
        </div>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-[var(--dhr-muted)]">No administrative actions logged.</p>
        ) : (
          <div className="divide-y divide-[var(--dhr-border)] max-h-72 overflow-y-auto">
            {auditLogs.map((log) => (
              <div key={log.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0 flex-1">
                  <span className="font-semibold">{log.actorName}</span>{' '}
                  <span className="text-[var(--dhr-muted)]">({log.actorRole})</span>:{' '}
                  <span>{log.details}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono-tabular text-[11px] text-[var(--dhr-muted)]">
                    {log.action}
                  </span>
                  <button
                    type="button"
                    aria-label="Delete audit log"
                    onClick={async () => {
                      await deleteAuditLogAdmin(log.id);
                      showToast('Log entry deleted', 'info');
                    }}
                    className="p-1 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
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
  );
};
