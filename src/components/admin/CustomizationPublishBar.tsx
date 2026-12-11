import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  Monitor,
  RefreshCw,
  Rocket,
  Save,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { Language, PublishMetaSettings } from '../../types';
import { ActionButtonLoader } from '../BrandedLoader';

export interface CustomizationPublishBarProps {
  lang: Language;
  isDirty: boolean;
  hasSavedDraft: boolean;
  publishMeta?: PublishMetaSettings;
  busy?: boolean;
  previewPath?: '/' | '/shop' | '/categories' | '/track' | '/checkout' | '/account' | '/contact';
  onSaveDraft: () => Promise<void> | void;
  onPublishLive: () => Promise<void> | void;
  onDiscardDraft?: () => Promise<void> | void;
  className?: string;
}

export const CustomizationPublishBar: React.FC<CustomizationPublishBarProps> = ({
  lang,
  isDirty,
  hasSavedDraft,
  publishMeta,
  busy = false,
  previewPath = '/',
  onSaveDraft,
  onPublishLive,
  onDiscardDraft,
  className = '',
}) => {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [previewLang, setPreviewLang] = useState<Language>(lang);
  const [previewNonce, setPreviewNonce] = useState(0);
  const [preparingPreview, setPreparingPreview] = useState(false);

  const handleOpenPreview = async () => {
    if (busy || preparingPreview) return;
    setPreparingPreview(true);
    try {
      if (isDirty) {
        await onSaveDraft();
      }
      setPreviewNonce((n) => n + 1);
      setPreviewOpen(true);
    } finally {
      setPreparingPreview(false);
    }
  };

  const previewUrl = `${previewPath}?storefrontPreview=1&builderPreview=draft&previewLang=${previewLang}&v=${previewNonce}`;

  return (
    <>
      <div
        className={`rounded-2xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)]/75 px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${className}`}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          {isDirty ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold">
              <Clock className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'অসংরক্ষিত পরিবর্তন' : 'Unsaved Changes'}</span>
            </span>
          ) : hasSavedDraft ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-100 text-sky-900 border border-sky-300 text-xs font-bold">
              <Clock className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'ড্রাফট সেভ আছে (লাইভ নয়)' : 'Saved Draft (Unpublished)'}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'লাইভ প্রকাশিত' : 'Published Live'}</span>
            </span>
          )}

          {publishMeta?.lastPublishedAtIso && (
            <span className="text-[11px] text-[var(--dhr-muted)]">
              {lang === 'bn' ? 'সর্বশেষ প্রকাশ:' : 'Last published:'}{' '}
              <span className="font-mono-tabular">
                {new Date(publishMeta.lastPublishedAtIso).toLocaleString()}
              </span>
              {publishMeta.lastPublishedBy ? ` · ${publishMeta.lastPublishedBy}` : ''}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(isDirty || hasSavedDraft) && onDiscardDraft && (
            <button
              type="button"
              disabled={busy || preparingPreview}
              onClick={() => void onDiscardDraft()}
              className="h-9 px-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'ড্রাফট বাতিল' : 'Discard Draft'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={busy || preparingPreview || !isDirty}
            onClick={() => void onSaveDraft()}
            className="h-9 px-3.5 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-card)] hover:bg-[var(--dhr-canvas)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'ড্রাফট সেভ' : 'Save Draft'}</span>
          </button>

          <button
            type="button"
            disabled={busy || preparingPreview}
            onClick={() => void handleOpenPreview()}
            className="h-9 px-3.5 rounded-xl border border-[#1677FF]/30 bg-[#EEF5FC] text-[#1677FF] hover:bg-[#DCEBFF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>
              {preparingPreview
                ? lang === 'bn'
                  ? 'প্রস্তুত হচ্ছে...'
                  : 'Preparing...'
                : lang === 'bn'
                ? 'প্রিভিউ দেখুন'
                : 'Preview Draft'}
            </span>
          </button>

          <button
            type="button"
            disabled={busy || preparingPreview}
            onClick={() => void onPublishLive()}
            className="h-9 px-4 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-95 shadow-xs cursor-pointer disabled:opacity-50"
          >
            {busy ? (
              <ActionButtonLoader inverted label={lang === 'bn' ? 'প্রকাশ হচ্ছে...' : 'Publishing...'} />
            ) : (
              <>
                <Rocket className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'লাইভ প্রকাশ করুন' : 'Publish Live'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {previewOpen && (
        <div className="fixed inset-0 z-[110] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] rounded-2xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-[var(--dhr-border)] bg-[var(--dhr-card)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#1677FF]" />
                <span className="text-sm font-bold">
                  {lang === 'bn' ? 'লাইভ ড্রাফট প্রিভিউ (অপ্রকাশিত)' : 'Storefront Draft Preview (Unpublished)'}
                </span>
                <span className="text-[11px] font-mono-tabular px-2 py-0.5 rounded bg-[var(--dhr-surface)] text-[var(--dhr-muted)]">
                  {previewPath}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex p-0.5 rounded-xl bg-[var(--dhr-surface)] border border-[var(--dhr-border)]">
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('desktop')}
                    className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      previewDevice === 'desktop'
                        ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                        : 'text-[var(--dhr-muted)]'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Desktop</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('mobile')}
                    className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      previewDevice === 'mobile'
                        ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                        : 'text-[var(--dhr-muted)]'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Mobile</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setPreviewLang((l) => (l === 'bn' ? 'en' : 'bn'))}
                  className="h-8 px-2.5 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold cursor-pointer"
                >
                  {previewLang === 'bn' ? 'বাংলা' : 'English'}
                </button>

                <button
                  type="button"
                  onClick={() => setPreviewNonce((n) => n + 1)}
                  title="Reload preview"
                  className="h-8 w-8 rounded-xl border border-[var(--dhr-border)] flex items-center justify-center cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    await onPublishLive();
                    setPreviewOpen(false);
                  }}
                  className="h-8 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Rocket className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'লাইভ প্রকাশ করুন' : 'Publish Now'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="h-8 w-8 rounded-xl border border-[var(--dhr-border)] flex items-center justify-center cursor-pointer hover:bg-[var(--dhr-surface)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-[var(--dhr-surface)] p-4 flex justify-center overflow-auto">
              {previewDevice === 'desktop' ? (
                <iframe
                  key={previewUrl}
                  src={previewUrl}
                  title="Customization Draft Desktop Preview"
                  className="w-full h-full rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-canvas)] shadow-md"
                />
              ) : (
                <div className="w-[390px] max-w-full h-full rounded-[2rem] border-[6px] border-[#1f1a16] bg-[var(--dhr-canvas)] shadow-xl overflow-hidden shrink-0">
                  <iframe
                    key={previewUrl}
                    src={previewUrl}
                    title="Customization Draft Mobile Preview"
                    className="w-full h-full border-0 bg-[var(--dhr-canvas)]"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
