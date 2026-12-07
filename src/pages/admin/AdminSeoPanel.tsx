import React, { useEffect, useState } from 'react';
import { Check, ExternalLink, Globe, Plus, Search, Trash2, Upload } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_SEO } from '../../data/initialData';
import { saveSettingsSectionAdmin, uploadProductMedia } from '../../services/firestoreService';
import { SeoPageOverride, SeoSettings } from '../../types';
import { ActionButtonLoader } from '../../components/BrandedLoader';

interface AdminSeoPanelProps {
  onDirtyChange?: (dirty: boolean) => void;
}

function normalizeVerificationToken(raw: string): string {
  const match = raw.match(/content=["']([^"']+)["']/i);
  return (match ? match[1] : raw).trim();
}

export const AdminSeoPanel: React.FC<AdminSeoPanelProps> = ({ onDirtyChange }) => {
  const { settings, showToast } = useStore();
  const [seo, setSeo] = useState<SeoSettings>(settings.seo || DEFAULT_SEO);
  const [saving, setSaving] = useState(false);
  const [uploadingOg, setUploadingOg] = useState(false);

  useEffect(() => {
    setSeo(settings.seo || DEFAULT_SEO);
    onDirtyChange?.(false);
  }, [settings.seo, onDirtyChange]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSettingsSectionAdmin('seo', {
        ...seo,
        googleVerificationCode: normalizeVerificationToken(seo.googleVerificationCode),
      });
      onDirtyChange?.(false);
      showToast('SEO & Search Console settings saved!', 'success');
    } finally {
      setSaving(false);
    }
  };

  const handleOgUpload = async (file?: File) => {
    if (!file) return;
    setUploadingOg(true);
    try {
      const url = await uploadProductMedia(file, 'banners');
      setSeo((prev) => ({ ...prev, ogImageUrl: url }));
      onDirtyChange?.(true);
      showToast('Social share OG image uploaded!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setUploadingOg(false);
    }
  };

  const addOverride = () => {
    const next: SeoPageOverride = {
      path: '/about',
      titleEn: 'About DHR Bazar',
      titleBn: 'ডিএইচআর বাজার সম্পর্কে',
      descriptionEn: '',
      descriptionBn: '',
      noIndex: false,
    };
    setSeo({ ...seo, pageOverrides: [...(seo.pageOverrides || []), next] });
    onDirtyChange?.(true);
  };

  const previewBase = (seo.canonicalBaseUrl || 'https://dhr-bazar.vercel.app').replace(/\/+$/, '');

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <Globe className="w-5 h-5 text-[var(--dhr-accent)]" />
            <span>Google Search Console, SEO &amp; Sitemap Manager</span>
          </h2>
          <p className="text-xs text-[var(--dhr-muted)]">
            Configure search metadata, verify your domain with Google Search Console, and control sitemap &amp; robots.txt indexing.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] font-semibold inline-flex items-center gap-1.5 hover:border-[var(--dhr-accent)]"
          >
            <span>/sitemap.xml</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href="/robots.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] font-semibold inline-flex items-center gap-1.5 hover:border-[var(--dhr-accent)]"
          >
            <span>/robots.txt</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Live Google SERP Preview */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--dhr-muted)] flex items-center gap-1.5">
          <Search className="w-3.5 h-3.5" />
          <span>Live Google Search SERP Preview</span>
        </div>
        <div className="p-4 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] space-y-1 max-w-2xl">
          <div className="text-xs text-emerald-700 font-medium truncate">{previewBase}/</div>
          <div className="text-base sm:text-lg font-semibold text-[#1a0dab] leading-snug line-clamp-1">
            {seo.siteTitleEn || 'DHR Bazar'}
          </div>
          <p className="text-xs text-[var(--dhr-muted)] leading-relaxed line-clamp-2">
            {seo.metaDescriptionEn || 'Store description for search results...'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Global SEO & Google Verification */}
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-bold border-b border-[var(--dhr-border)] pb-2.5">
            Global Search Metadata &amp; Google Verification
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Site Title (English) *</label>
              <input
                required
                value={seo.siteTitleEn}
                onChange={(e) => {
                  setSeo({ ...seo, siteTitleEn: e.target.value });
                  onDirtyChange?.(true);
                }}
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">সাইট টাইটেল (বাংলা)</label>
              <input
                value={seo.siteTitleBn}
                onChange={(e) => {
                  setSeo({ ...seo, siteTitleBn: e.target.value });
                  onDirtyChange?.(true);
                }}
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Meta Description (English)</label>
              <textarea
                rows={2}
                value={seo.metaDescriptionEn}
                onChange={(e) => {
                  setSeo({ ...seo, metaDescriptionEn: e.target.value });
                  onDirtyChange?.(true);
                }}
                className="w-full p-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">মেটা বিবরণ (বাংলা)</label>
              <textarea
                rows={2}
                value={seo.metaDescriptionBn}
                onChange={(e) => {
                  setSeo({ ...seo, metaDescriptionBn: e.target.value });
                  onDirtyChange?.(true);
                }}
                className="w-full p-2.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Canonical Base URL</label>
              <input
                value={seo.canonicalBaseUrl}
                onChange={(e) => {
                  setSeo({ ...seo, canonicalBaseUrl: e.target.value });
                  onDirtyChange?.(true);
                }}
                placeholder="https://dhr-bazar.vercel.app"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Google Search Console Verification Code / Tag
              </label>
              <input
                value={seo.googleVerificationCode}
                onChange={(e) => {
                  setSeo({
                    ...seo,
                    googleVerificationCode: normalizeVerificationToken(e.target.value),
                  });
                  onDirtyChange?.(true);
                }}
                placeholder="Paste verification token or full meta tag..."
                className="w-full h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-mono-tabular"
              />
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold">Default OpenGraph Social Share Image</label>
              <label className="px-3 py-1.5 rounded-lg bg-[var(--dhr-surface)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingOg ? 'Uploading...' : 'Upload OG Image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingOg}
                  onChange={(e) => {
                    void handleOgUpload(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
            </div>
            <input
              value={seo.ogImageUrl}
              onChange={(e) => {
                setSeo({ ...seo, ogImageUrl: e.target.value });
                onDirtyChange?.(true);
              }}
              placeholder="https://..."
              className="w-full h-9 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 text-xs">
            {[
              { key: 'robotsAllowIndexing', label: 'Allow Google Indexing (robots)' },
              { key: 'sitemapEnabled', label: 'Enable /sitemap.xml Feed' },
              { key: 'includeProductsInSitemap', label: 'Include Products in Sitemap' },
              { key: 'includeCategoriesInSitemap', label: 'Include Categories in Sitemap' },
            ].map((sw) => (
              <label
                key={sw.key}
                className="flex items-center gap-2 p-2.5 rounded-xl bg-[var(--dhr-surface)]/55 border border-[var(--dhr-border)] cursor-pointer font-medium"
              >
                <input
                  type="checkbox"
                  checked={Boolean((seo as unknown as Record<string, unknown>)[sw.key])}
                  onChange={(e) => {
                    setSeo({ ...seo, [sw.key]: e.target.checked } as SeoSettings);
                    onDirtyChange?.(true);
                  }}
                />
                <span>{sw.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Per-Page SEO Overrides */}
        <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">Page-Level SEO Overrides</h3>
            <button
              type="button"
              onClick={addOverride}
              className="px-3 py-1.5 rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Route Override</span>
            </button>
          </div>
          <div className="space-y-3">
            {(seo.pageOverrides || []).map((ov, idx) => (
              <div
                key={`${ov.path}-${idx}`}
                className="p-3.5 rounded-xl bg-[var(--dhr-surface)]/45 border border-[var(--dhr-border)] space-y-2.5 text-xs"
              >
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
                  <input
                    value={ov.path}
                    onChange={(e) => {
                      const next = [...seo.pageOverrides];
                      next[idx] = { ...ov, path: e.target.value };
                      setSeo({ ...seo, pageOverrides: next });
                      onDirtyChange?.(true);
                    }}
                    placeholder="/shop"
                    className="h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)] font-mono-tabular"
                  />
                  <input
                    value={ov.titleEn}
                    onChange={(e) => {
                      const next = [...seo.pageOverrides];
                      next[idx] = { ...ov, titleEn: e.target.value };
                      setSeo({ ...seo, pageOverrides: next });
                      onDirtyChange?.(true);
                    }}
                    placeholder="Title (EN)"
                    className="h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)] sm:col-span-2"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(ov.noIndex)}
                        onChange={(e) => {
                          const next = [...seo.pageOverrides];
                          next[idx] = { ...ov, noIndex: e.target.checked };
                          setSeo({ ...seo, pageOverrides: next });
                          onDirtyChange?.(true);
                        }}
                      />
                      <span>noindex</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setSeo({
                          ...seo,
                          pageOverrides: seo.pageOverrides.filter((_, i) => i !== idx),
                        });
                        onDirtyChange?.(true);
                      }}
                      className="p-1.5 rounded text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    value={ov.descriptionEn}
                    onChange={(e) => {
                      const next = [...seo.pageOverrides];
                      next[idx] = { ...ov, descriptionEn: e.target.value };
                      setSeo({ ...seo, pageOverrides: next });
                      onDirtyChange?.(true);
                    }}
                    placeholder="Meta Description (EN)"
                    className="h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                  />
                  <input
                    value={ov.titleBn}
                    onChange={(e) => {
                      const next = [...seo.pageOverrides];
                      next[idx] = { ...ov, titleBn: e.target.value };
                      setSeo({ ...seo, pageOverrides: next });
                      onDirtyChange?.(true);
                    }}
                    placeholder="Title (BN)"
                    className="h-9 px-2.5 rounded-lg border border-[var(--dhr-border)] bg-[var(--dhr-card)]"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Google Search Console Instructions */}
        <div className="p-4 rounded-2xl bg-[var(--dhr-surface)]/65 border border-[var(--dhr-border)] text-xs space-y-1.5 leading-relaxed">
          <div className="font-bold">How to Verify &amp; Index in Google Search Console:</div>
          <ol className="list-decimal list-inside space-y-1 text-[var(--dhr-muted)]">
            <li>Open Google Search Console and choose the URL Prefix property ({previewBase}).</li>
            <li>Select &quot;HTML tag&quot; verification, paste the verification code above, and click Save SEO Settings.</li>
            <li>Click Verify in Search Console, then open Sitemaps and submit <strong className="text-[var(--dhr-ink)]">sitemap.xml</strong>.</li>
          </ol>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {saving ? (
            <ActionButtonLoader inverted label="Saving..." />
          ) : (
            <>
              <Check className="w-4 h-4" />
              <span>Save SEO & Indexing Settings</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};
