import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Layout,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  DEFAULT_NAVIGATION,
  DEFAULT_PROMOTIONS,
  DEFAULT_SECTIONS,
} from '../../data/initialData';
import {
  discardCustomizationDraftModule,
  publishCustomizationModules,
  recordAdminAuditLog,
  saveCustomizationDraftModule,
} from '../../services/firestoreService';
import {
  HomeSectionConfig,
  NavigationSettings,
  NavItemConfig,
  PromotionSettings,
} from '../../types';
import { CustomizationPublishBar } from '../../components/admin/CustomizationPublishBar';

export const AdminSectionsPanel: React.FC<{
  onDirtyChange?: (dirty: boolean) => void;
}> = ({ onDirtyChange }) => {
  const { lang, settings, adminAccount, showToast } = useStore();
  const hydratedSections =
    (settings.visualDraft?.sections?.length
      ? settings.visualDraft.sections
      : settings.sections) || DEFAULT_SECTIONS;
  const hydratedNav =
    settings.visualDraft?.navigation || settings.navigation || DEFAULT_NAVIGATION;
  const hydratedPromo =
    settings.visualDraft?.promotions || settings.promotions || DEFAULT_PROMOTIONS;

  const [sections, setSections] = useState<HomeSectionConfig[]>(
    [...hydratedSections].sort((a, b) => a.order - b.order)
  );
  const [nav, setNav] = useState<NavigationSettings>(hydratedNav);
  const [promo, setPromo] = useState<PromotionSettings>(hydratedPromo);
  const [newNavLabelEn, setNewNavLabelEn] = useState('');
  const [newNavLabelBn, setNewNavLabelBn] = useState('');
  const [newNavPath, setNewNavPath] = useState('/shop');
  const [isDirty, setIsDirty] = useState(false);
  const dirtyRef = useRef(false);
  const [saving, setSaving] = useState(false);

  const hasSavedDraft = Boolean(
    settings.visualDraft?.sections?.length ||
      settings.visualDraft?.navigation ||
      settings.visualDraft?.promotions
  );

  useEffect(() => {
    if (dirtyRef.current) return;
    if (hydratedSections.length) {
      setSections([...hydratedSections].sort((a, b) => a.order - b.order));
    }
    setNav(hydratedNav);
    setPromo(hydratedPromo);
    setIsDirty(false);
    onDirtyChange?.(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    settings.sections,
    settings.navigation,
    settings.promotions,
    settings.visualDraft?.sections,
    settings.visualDraft?.navigation,
    settings.visualDraft?.promotions,
    onDirtyChange,
  ]);

  const markDirty = () => {
    dirtyRef.current = true;
    setIsDirty(true);
    onDirtyChange?.(true);
  };

  const moveSection = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setSections(next.map((s, i) => ({ ...s, order: i + 1 })));
    markDirty();
  };

  const handleSaveDraft = async () => {
    if (saving) return;
    setSaving(true);
    try {
      let nextDraft = await saveCustomizationDraftModule(
        'sections',
        sections,
        settings.visualDraft
      );
      nextDraft = await saveCustomizationDraftModule('navigation', nav, nextDraft);
      await saveCustomizationDraftModule('promotions', promo, nextDraft);
      dirtyRef.current = false;
      setIsDirty(false);
      onDirtyChange?.(false);
      showToast('হোমপেজ সেকশন ও মেনু ড্রাফটে সংরক্ষিত হয়েছে!', 'success');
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
      let nextDraft = await discardCustomizationDraftModule('sections', settings.visualDraft);
      nextDraft = await discardCustomizationDraftModule('navigation', nextDraft);
      await discardCustomizationDraftModule('promotions', nextDraft);
      dirtyRef.current = false;
      setIsDirty(false);
      setSections([...(settings.sections || DEFAULT_SECTIONS)].sort((a, b) => a.order - b.order));
      setNav(settings.navigation || DEFAULT_NAVIGATION);
      setPromo(settings.promotions || DEFAULT_PROMOTIONS);
      onDirtyChange?.(false);
      showToast('ড্রাফট বাতিল করে লাইভ সেকশন ফিরিয়ে আনা হয়েছে।', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ড্রাফট বাতিল করতে সমস্যা হয়েছে', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAll = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await publishCustomizationModules({
        updates: {
          sections,
          navigation: nav,
          promotions: promo,
        },
        clearDraftKeys: ['sections', 'navigation', 'promotions'],
        currentSettings: settings,
        actor: adminAccount,
        actionLabelBn: 'হোমপেজ সেকশন ও মেনু পরিবর্তন প্রকাশ',
        actionLabelEn: 'Published homepage sections & navigation',
        module: 'sections',
      });
      if (adminAccount) {
        await recordAdminAuditLog(
          adminAccount,
          'storefront_layout_updated',
          'settings',
          'Published homepage sections, navigation links, and promotional offer banner',
          'sections'
        );
      }
      dirtyRef.current = false;
      setIsDirty(false);
      onDirtyChange?.(false);
      showToast('হোমপেজ সেকশন, অফার ও মেনু লাইভ ওয়েবসাইটে প্রকাশিত হয়েছে!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'সেকশন সংরক্ষণে সমস্যা হয়েছে', 'error');
    } finally {
      setSaving(false);
    }
  };

  const addHeaderLink = () => {
    if (!newNavLabelEn.trim() || !newNavPath.trim()) return;
    const item: NavItemConfig = {
      id: `nav-${Date.now()}`,
      labelEn: newNavLabelEn.trim(),
      labelBn: newNavLabelBn.trim() || newNavLabelEn.trim(),
      path: newNavPath.trim(),
      enabled: true,
      order: nav.headerLinks.length + 1,
    };
    setNav({ ...nav, headerLinks: [...nav.headerLinks, item] });
    setNewNavLabelEn('');
    setNewNavLabelBn('');
    markDirty();
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <Layout className="w-5 h-5 text-[var(--dhr-accent)]" />
            <span>হোমপেজ সেকশন, অফার ও মেনু নিয়ন্ত্রণ</span>
          </h2>
          <p className="text-xs text-[var(--dhr-muted)] mt-0.5">
            হোমপেজের সেকশন সাজান, চালু/বন্ধ করুন এবং ওপরের নেভিগেশন মেনু কাস্টমাইজ করুন।
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveAll}
          className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Check className="w-4 h-4" />
          <span>{saving ? 'প্রকাশ হচ্ছে...' : 'লাইভ প্রকাশ করুন'}</span>
        </button>
      </div>

      <CustomizationPublishBar
        lang={lang}
        isDirty={isDirty}
        hasSavedDraft={hasSavedDraft}
        publishMeta={settings.publishMeta}
        busy={saving}
        onSaveDraft={handleSaveDraft}
        onDiscardDraft={handleDiscardDraft}
        onPublishLive={handleSaveAll}
      />

      {/* Homepage Section Ordering & Visibility */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-bold">Homepage Sections Order &amp; Visibility</h3>
        <div className="divide-y divide-[var(--dhr-border)]">
          {sections.map((sec, idx) => (
            <div key={sec.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1 min-w-[220px]">
                <input
                  value={sec.titleEn}
                  onChange={(e) => {
                    setSections((prev) =>
                      prev.map((s) => (s.id === sec.id ? { ...s, titleEn: e.target.value } : s))
                    );
                    markDirty();
                  }}
                  className="h-9 px-3 rounded-lg border border-[var(--dhr-border)] text-xs font-semibold"
                />
                <input
                  value={sec.titleBn}
                  onChange={(e) => {
                    setSections((prev) =>
                      prev.map((s) => (s.id === sec.id ? { ...s, titleBn: e.target.value } : s))
                    );
                    markDirty();
                  }}
                  className="h-9 px-3 rounded-lg border border-[var(--dhr-border)] text-xs"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveSection(idx, -1)}
                  className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={idx === sections.length - 1}
                  onClick={() => moveSection(idx, 1)}
                  className="p-1.5 rounded-lg hover:bg-[var(--dhr-surface)] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSections((prev) =>
                      prev.map((s) => (s.id === sec.id ? { ...s, enabled: !s.enabled } : s))
                    );
                    markDirty();
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    sec.enabled
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {sec.enabled ? 'Visible' : 'Hidden'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Promotions & Offers Strip */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[var(--dhr-accent)]" />
            <span>Promotional Offer Banner</span>
          </h3>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={promo.enabled}
              onChange={(e) => {
                setPromo({ ...promo, enabled: e.target.checked });
                markDirty();
              }}
            />
            <span>Active</span>
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            value={promo.titleEn}
            onChange={(e) => {
              setPromo({ ...promo, titleEn: e.target.value });
              markDirty();
            }}
            placeholder="Promo Title (EN)"
            className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
          />
          <input
            value={promo.titleBn}
            onChange={(e) => {
              setPromo({ ...promo, titleBn: e.target.value });
              markDirty();
            }}
            placeholder="প্রোমো শিরোনাম (বাংলা)"
            className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
          />
          <input
            value={promo.subtitleEn}
            onChange={(e) => {
              setPromo({ ...promo, subtitleEn: e.target.value });
              markDirty();
            }}
            placeholder="Subtitle (EN)"
            className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
          />
          <input
            value={promo.subtitleBn}
            onChange={(e) => {
              setPromo({ ...promo, subtitleBn: e.target.value });
              markDirty();
            }}
            placeholder="সাবটাইটেল (বাংলা)"
            className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
          />
          <input
            value={promo.badgeEn}
            onChange={(e) => {
              setPromo({ ...promo, badgeEn: e.target.value, badgeBn: e.target.value });
              markDirty();
            }}
            placeholder="Promo Code / Badge (e.g. WINTER10)"
            className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
          />
          <input
            value={promo.ctaLink}
            onChange={(e) => {
              setPromo({ ...promo, ctaLink: e.target.value });
              markDirty();
            }}
            placeholder="CTA Link (/shop?filter=offers)"
            className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
          />
        </div>
      </div>

      {/* Header Navigation Links */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-bold">Website Header Navigation Links</h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            value={newNavLabelEn}
            onChange={(e) => setNewNavLabelEn(e.target.value)}
            placeholder="Label (EN)"
            className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
          />
          <input
            value={newNavLabelBn}
            onChange={(e) => setNewNavLabelBn(e.target.value)}
            placeholder="লেবেল (বাংলা)"
            className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
          />
          <input
            value={newNavPath}
            onChange={(e) => setNewNavPath(e.target.value)}
            placeholder="Path (e.g. /shop)"
            className="h-9 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
          />
          <button
            type="button"
            onClick={addHeaderLink}
            className="h-9 rounded-xl bg-[var(--dhr-surface)] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Menu Link
          </button>
        </div>

        <div className="divide-y divide-[var(--dhr-border)]">
          {nav.headerLinks.map((item) => (
            <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
              <div>
                <span className="font-semibold">{item.labelEn}</span> ({item.labelBn}) ·{' '}
                <span className="font-mono-tabular text-[var(--dhr-muted)]">{item.path}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNav({
                      ...nav,
                      headerLinks: nav.headerLinks.map((h) =>
                        h.id === item.id ? { ...h, enabled: !h.enabled } : h
                      ),
                    });
                    markDirty();
                  }}
                  className="px-2.5 py-1 rounded bg-[var(--dhr-surface)] font-semibold cursor-pointer"
                >
                  {item.enabled ? 'Enabled' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNav({
                      ...nav,
                      headerLinks: nav.headerLinks.filter((h) => h.id !== item.id),
                    });
                    markDirty();
                  }}
                  className="p-1 text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
