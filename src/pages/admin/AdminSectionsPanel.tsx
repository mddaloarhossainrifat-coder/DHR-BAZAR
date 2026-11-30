import React, { useEffect, useState } from 'react';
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
import { recordAdminAuditLog, saveSettingsSectionAdmin } from '../../services/firestoreService';
import { recordGlobalVersion } from '../../services/versionHistoryService';
import {
  HomeSectionConfig,
  NavigationSettings,
  NavItemConfig,
  PromotionSettings,
} from '../../types';

export const AdminSectionsPanel: React.FC = () => {
  const { settings, adminAccount, showToast } = useStore();
  const [sections, setSections] = useState<HomeSectionConfig[]>(
    settings.sections || DEFAULT_SECTIONS
  );
  const [nav, setNav] = useState<NavigationSettings>(
    settings.navigation || DEFAULT_NAVIGATION
  );
  const [promo, setPromo] = useState<PromotionSettings>(
    settings.promotions || DEFAULT_PROMOTIONS
  );
  const [newNavLabelEn, setNewNavLabelEn] = useState('');
  const [newNavLabelBn, setNewNavLabelBn] = useState('');
  const [newNavPath, setNewNavPath] = useState('/shop');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings.sections?.length) {
      setSections([...settings.sections].sort((a, b) => a.order - b.order));
    }
    if (settings.navigation) setNav(settings.navigation);
    if (settings.promotions) setPromo(settings.promotions);
  }, [settings.sections, settings.navigation, settings.promotions]);

  const moveSection = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setSections(next.map((s, i) => ({ ...s, order: i + 1 })));
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await Promise.all([
        saveSettingsSectionAdmin('sections', sections),
        saveSettingsSectionAdmin('navigation', nav),
        saveSettingsSectionAdmin('promotions', promo),
      ]);
      await recordGlobalVersion({
        nextSettings: { ...settings, sections, navigation: nav, promotions: promo },
        previousSettings: settings,
        actor: adminAccount,
        actionLabelBn: 'হোমপেজ সেকশন ও মেনু পরিবর্তন',
        actionLabelEn: 'Updated homepage sections & navigation',
        module: 'sections',
      });
      if (adminAccount) {
        await recordAdminAuditLog(
          adminAccount,
          'storefront_layout_updated',
          'settings',
          'Updated homepage sections, navigation links, and promotional offer banner',
          'sections'
        );
      }
      showToast('হোমপেজ সেকশন, অফার ও মেনু সফলভাবে সংরক্ষিত হয়েছে!', 'success');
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
          <span>{saving ? 'সংরক্ষণ হচ্ছে...' : 'লেআউট সংরক্ষণ করুন'}</span>
        </button>
      </div>

      {/* Homepage Section Ordering & Visibility */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-bold">Homepage Sections Order &amp; Visibility</h3>
        <div className="divide-y divide-[var(--dhr-border)]">
          {sections.map((sec, idx) => (
            <div key={sec.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1 min-w-[220px]">
                <input
                  value={sec.titleEn}
                  onChange={(e) =>
                    setSections((prev) =>
                      prev.map((s) => (s.id === sec.id ? { ...s, titleEn: e.target.value } : s))
                    )
                  }
                  className="h-9 px-3 rounded-lg border border-[var(--dhr-border)] text-xs font-semibold"
                />
                <input
                  value={sec.titleBn}
                  onChange={(e) =>
                    setSections((prev) =>
                      prev.map((s) => (s.id === sec.id ? { ...s, titleBn: e.target.value } : s))
                    )
                  }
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
                  onClick={() =>
                    setSections((prev) =>
                      prev.map((s) => (s.id === sec.id ? { ...s, enabled: !s.enabled } : s))
                    )
                  }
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
              onChange={(e) => setPromo({ ...promo, enabled: e.target.checked })}
            />
            <span>Active</span>
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            value={promo.titleEn}
            onChange={(e) => setPromo({ ...promo, titleEn: e.target.value })}
            placeholder="Promo Title (EN)"
            className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
          />
          <input
            value={promo.titleBn}
            onChange={(e) => setPromo({ ...promo, titleBn: e.target.value })}
            placeholder="প্রোমো শিরোনাম (বাংলা)"
            className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
          />
          <input
            value={promo.subtitleEn}
            onChange={(e) => setPromo({ ...promo, subtitleEn: e.target.value })}
            placeholder="Subtitle (EN)"
            className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
          />
          <input
            value={promo.subtitleBn}
            onChange={(e) => setPromo({ ...promo, subtitleBn: e.target.value })}
            placeholder="সাবটাইটেল (বাংলা)"
            className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
          />
          <input
            value={promo.badgeEn}
            onChange={(e) => setPromo({ ...promo, badgeEn: e.target.value, badgeBn: e.target.value })}
            placeholder="Promo Code / Badge (e.g. WINTER10)"
            className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] text-xs"
          />
          <input
            value={promo.ctaLink}
            onChange={(e) => setPromo({ ...promo, ctaLink: e.target.value })}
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
                  onClick={() =>
                    setNav({
                      ...nav,
                      headerLinks: nav.headerLinks.map((h) =>
                        h.id === item.id ? { ...h, enabled: !h.enabled } : h
                      ),
                    })
                  }
                  className="px-2.5 py-1 rounded bg-[var(--dhr-surface)] font-semibold cursor-pointer"
                >
                  {item.enabled ? 'Enabled' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setNav({
                      ...nav,
                      headerLinks: nav.headerLinks.filter((h) => h.id !== item.id),
                    })
                  }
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
