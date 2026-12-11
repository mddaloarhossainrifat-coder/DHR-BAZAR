import React, { useMemo, useState } from 'react';
import {
  ExternalLink,
  Globe,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Language } from '../../types';

type PreviewPagePath = '/' | '/shop' | '/categories' | '/track';

const PREVIEW_PAGES: { path: PreviewPagePath; labelEn: string; labelBn: string }[] = [
  { path: '/', labelEn: 'Home Page', labelBn: 'হোম পেজ' },
  { path: '/shop', labelEn: 'All Products', labelBn: 'সব পণ্য' },
  { path: '/categories', labelEn: 'Categories', labelBn: 'ক্যাটাগরি' },
  { path: '/track', labelEn: 'Order Tracking', labelBn: 'অর্ডার ট্র্যাক' },
];

export const WebsiteLivePreviewPanel: React.FC = () => {
  const { lang, navigate } = useStore();
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [previewSource, setPreviewSource] = useState<'published' | 'draft'>('published');
  const [pagePath, setPagePath] = useState<PreviewPagePath>('/');
  const [previewLang, setPreviewLang] = useState<Language>(lang);
  const [reloadNonce, setReloadNonce] = useState(0);

  const previewSrc = useMemo(() => {
    const params = new URLSearchParams();
    params.set('storefrontPreview', '1');
    if (previewSource === 'draft') {
      params.set('builderPreview', 'draft');
    }
    params.set('previewLang', previewLang);
    return `${pagePath}?${params.toString()}`;
  }, [pagePath, previewLang, previewSource]);

  const iframeKey = `${previewSrc}-${reloadNonce}`;

  return (
    <div className="space-y-4">
      {/* Control Header */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-bold">
              {lang === 'bn' ? 'লাইভ ওয়েবসাইট প্রিভিউ' : 'Website Live Preview'}
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-800">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {previewSource === 'draft'
                  ? lang === 'bn'
                    ? 'সেভ করা ড্রাফট প্রিভিউ'
                    : 'Saved Draft Preview'
                  : lang === 'bn'
                  ? 'শুধু কাস্টমার ভিউ'
                  : 'Isolated Customer View'}
              </span>
            </span>
          </div>
          <p className="text-xs text-[var(--dhr-muted)]">
            {lang === 'bn'
              ? 'সাধারণ ভিজিটররা ওয়েবসাইটটি ঠিক যেভাবে দেখে (হোম, ব্যানার, ক্যাটাগরি, পণ্য, WhatsApp বাটন, মোবাইল ন্যাভ), সরাসরি এখান থেকে ডেস্কটপ ও মোবাইল ভিউয়ে যাচাই করুন।'
              : 'Preview the exact live customer storefront (Navbar, Hero Banners, Categories, Products, Reviews, Footer & WhatsApp button) in Desktop or Mobile mode without any admin controls exposed.'}
          </p>
        </div>

        {/* Interactive Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Published vs Draft Source Switch */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)]">
            <button
              type="button"
              onClick={() => setPreviewSource('published')}
              className={`h-8 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                previewSource === 'published'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)]'
              }`}
            >
              <span>{lang === 'bn' ? 'লাইভ প্রকাশিত' : 'Published Live'}</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewSource('draft')}
              className={`h-8 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                previewSource === 'draft'
                  ? 'bg-[#1677FF] text-white shadow-xs'
                  : 'text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)]'
              }`}
            >
              <span>{lang === 'bn' ? 'সেভ করা ড্রাফট' : 'Saved Draft'}</span>
            </button>
          </div>

          {/* Device Mode Toggle */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)]">
            <button
              type="button"
              onClick={() => setDevice('desktop')}
              className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                device === 'desktop'
                  ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] shadow-xs'
                  : 'text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)]'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'ডেস্কটপ' : 'Desktop'}</span>
            </button>
            <button
              type="button"
              onClick={() => setDevice('mobile')}
              className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                device === 'mobile'
                  ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] shadow-xs'
                  : 'text-[var(--dhr-muted)] hover:text-[var(--dhr-ink)]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'মোবাইল' : 'Mobile'}</span>
            </button>
          </div>

          {/* Storefront Page Selector */}
          <select
            value={pagePath}
            onChange={(e) => setPagePath(e.target.value as PreviewPagePath)}
            aria-label="Preview page"
            className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-semibold text-[var(--dhr-ink)]"
          >
            {PREVIEW_PAGES.map((p) => (
              <option key={p.path} value={p.path}>
                {lang === 'bn' ? p.labelBn : p.labelEn}
              </option>
            ))}
          </select>

          {/* Preview Language Switch */}
          <button
            type="button"
            onClick={() => setPreviewLang((l) => (l === 'bn' ? 'en' : 'bn'))}
            className="h-10 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--dhr-surface)] cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-[var(--dhr-accent)]" />
            <span>{previewLang === 'bn' ? 'বাংলা' : 'English'}</span>
          </button>

          {/* Refresh Preview */}
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            title={lang === 'bn' ? 'প্রিভিউ রিফ্রেশ করুন' : 'Refresh Preview'}
            className="h-10 w-10 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] flex items-center justify-center hover:bg-[var(--dhr-surface)] cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {/* Visit Live Storefront */}
          <button
            type="button"
            onClick={() => navigate(pagePath)}
            className="h-10 px-3.5 rounded-xl bg-[var(--dhr-ink)] text-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'লাইভ স্টোরে যান' : 'Open Store'}</span>
          </button>
        </div>
      </div>

      {/* Preview Stage */}
      <div className="bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] rounded-2xl p-3 sm:p-5 flex justify-center overflow-x-auto">
        {device === 'desktop' ? (
          <div className="w-full rounded-2xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] shadow-lg overflow-hidden">
            <div className="h-9 px-4 bg-[var(--dhr-surface)] border-b border-[var(--dhr-border)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-400/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
              </div>
              <div className="px-3 py-1 rounded-md bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-[11px] font-mono-tabular text-[var(--dhr-muted)] truncate max-w-md">
                dhrbazar.com{pagePath} ({previewLang.toUpperCase()})
              </div>
              <div className="text-[11px] font-semibold text-[var(--dhr-muted)]">
                Desktop 100%
              </div>
            </div>
            <iframe
              key={iframeKey}
              src={previewSrc}
              title="DHR Bazar Live Desktop Preview"
              className="w-full h-[760px] border-0 bg-[var(--dhr-canvas)]"
            />
          </div>
        ) : (
          <div className="w-[390px] max-w-full rounded-[2.25rem] border-[8px] border-[#1f1a16] bg-[var(--dhr-canvas)] shadow-2xl overflow-hidden shrink-0">
            <div className="h-6 bg-[#1f1a16] flex items-center justify-center">
              <div className="w-20 h-3 rounded-full bg-black/70" />
            </div>
            <iframe
              key={iframeKey}
              src={previewSrc}
              title="DHR Bazar Live Mobile Preview"
              className="w-full h-[760px] border-0 bg-[var(--dhr-canvas)]"
            />
          </div>
        )}
      </div>
    </div>
  );
};
