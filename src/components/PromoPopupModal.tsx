import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Language, PopupCampaign } from '../types';
import { isExternalHref, isSafeHref, sanitizeHref } from '../utils/urlSafety';

interface PromoPopupCardProps {
  campaign: PopupCampaign;
  lang: Language;
  onClose: () => void;
  onNavigate?: (path: string) => void;
  isPreview?: boolean;
}

export const PromoPopupCard: React.FC<PromoPopupCardProps> = ({
  campaign,
  lang,
  onClose,
  onNavigate,
  isPreview = false,
}) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const slides = campaign.slides || [];
  const activeSlide = slides[slideIdx] || slides[0];

  useEffect(() => {
    setSlideIdx(0);
  }, [campaign.id, slides.length]);

  const headline = (lang === 'bn' ? campaign.headlineBn : campaign.headlineEn) || campaign.headlineEn;
  const description =
    (lang === 'bn' ? campaign.descriptionBn : campaign.descriptionEn) || campaign.descriptionEn;
  const ctaText = (lang === 'bn' ? campaign.ctaTextBn : campaign.ctaTextEn) || campaign.ctaTextEn;
  const secText =
    (lang === 'bn' ? campaign.secondaryCtaTextBn : campaign.secondaryCtaTextEn) ||
    campaign.secondaryCtaTextEn;

  const heightClass =
    campaign.heightMode === 'compact'
      ? 'max-h-[70vh]'
      : campaign.heightMode === 'tall'
      ? 'max-h-[90vh]'
      : 'max-h-[84vh]';

  const mediaAspectClass =
    campaign.heightMode === 'compact'
      ? 'h-44 sm:h-52'
      : campaign.heightMode === 'tall'
      ? 'h-60 sm:h-72'
      : 'h-48 sm:h-64';

  const handleLink = (raw?: string) => {
    const safe = sanitizeHref(raw, '/shop');
    if (isPreview) return;
    onClose();
    if (isExternalHref(safe)) {
      window.open(safe, '_blank', 'noopener,noreferrer');
    } else if (onNavigate) {
      onNavigate(safe);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={headline || 'Promotional Offer'}
      style={{
        maxWidth: `${Math.min(760, Math.max(320, campaign.maxWidthPx || 540))}px`,
        backgroundColor: `rgba(255, 253, 248, ${Math.min(0.95, Math.max(0.25, campaign.glassOpacity ?? 0.72))})`,
        backdropFilter: `blur(${Math.min(36, Math.max(4, campaign.backdropBlurPx ?? 20))}px)`,
        WebkitBackdropFilter: `blur(${Math.min(36, Math.max(4, campaign.backdropBlurPx ?? 20))}px)`,
        borderColor: `rgba(255, 255, 255, ${Math.min(0.9, Math.max(0.12, campaign.borderOpacity ?? 0.45))})`,
        color: campaign.textColor || '#1F1A16',
      }}
      className={`relative w-full rounded-3xl border shadow-[0_24px_70px_rgba(15,12,9,0.28)] overflow-y-auto ${heightClass} animate-pop-in`}
    >
      {/* Close Button */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close promotion"
        className="absolute top-3.5 right-3.5 z-20 w-9 h-9 rounded-full bg-white/75 hover:bg-white text-[#1F1A16] border border-black/10 shadow-sm flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>

      {/* Media Carousel (Images & Videos) */}
      {slides.length > 0 && activeSlide && (
        <div className={`relative w-full ${mediaAspectClass} bg-black/10 overflow-hidden`}>
          {activeSlide.type === 'video' ? (
            <video
              key={activeSlide.url}
              src={activeSlide.url}
              controls
              playsInline
              muted
              autoPlay
              loop
              className="w-full h-full object-cover"
            />
          ) : (
            <img
              src={activeSlide.url}
              alt={
                (lang === 'bn' ? activeSlide.captionBn : activeSlide.captionEn) ||
                headline ||
                'Promotion'
              }
              referrerPolicy="no-referrer"
              onClick={() => {
                if (activeSlide.linkUrl && isSafeHref(activeSlide.linkUrl)) {
                  handleLink(activeSlide.linkUrl);
                }
              }}
              className={`w-full h-full object-cover ${
                activeSlide.linkUrl && isSafeHref(activeSlide.linkUrl) ? 'cursor-pointer' : ''
              }`}
            />
          )}

          {(activeSlide.captionEn || activeSlide.captionBn) && (
            <div className="absolute bottom-2 left-3 right-3 pointer-events-none">
              <span className="inline-block px-2.5 py-1 rounded-lg bg-black/55 backdrop-blur-sm text-white text-[11px] font-medium">
                {lang === 'bn' ? activeSlide.captionBn || activeSlide.captionEn : activeSlide.captionEn || activeSlide.captionBn}
              </span>
            </div>
          )}

          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setSlideIdx((i) => (i - 1 + slides.length) % slides.length)}
                aria-label="Previous slide"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 hover:bg-white text-[#1F1A16] flex items-center justify-center shadow-sm cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}
                aria-label="Next slide"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 hover:bg-white text-[#1F1A16] flex items-center justify-center shadow-sm cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === slideIdx ? 'w-5 bg-white' : 'w-1.5 bg-white/55'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Glass Content Body */}
      <div className="p-6 sm:p-8 space-y-4 text-center">
        {headline && (
          <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-balance">
            {headline}
          </h2>
        )}
        {description && (
          <p className="text-sm sm:text-base opacity-85 leading-relaxed max-w-lg mx-auto">
            {description}
          </p>
        )}

        {(ctaText || secText) && (
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            {ctaText && (
              <button
                type="button"
                onClick={() => handleLink(campaign.ctaLink)}
                style={{
                  backgroundColor: campaign.buttonBgColor || '#7A4E2D',
                  color: campaign.buttonTextColor || '#FFFDF8',
                }}
                className="min-h-[44px] px-6 rounded-xl text-sm font-semibold shadow-md hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
              >
                {ctaText}
              </button>
            )}
            {secText && campaign.secondaryCtaLink && (
              <button
                type="button"
                onClick={() => handleLink(campaign.secondaryCtaLink)}
                className="min-h-[44px] px-5 rounded-xl border border-current/25 bg-white/40 hover:bg-white/65 text-sm font-semibold transition-all cursor-pointer"
              >
                {secText}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

function getPopupStorageKey(id: string) {
  return `dhr_popup_seen_${id}`;
}

function canShowByFrequency(campaign: PopupCampaign): boolean {
  if (campaign.frequency === 'always') return true;
  const key = getPopupStorageKey(campaign.id);
  try {
    if (campaign.frequency === 'once_session') {
      return !sessionStorage.getItem(key);
    }
    const raw = localStorage.getItem(key);
    if (!raw) return true;
    if (campaign.frequency === 'once_visitor') return false;
    if (campaign.frequency === 'once_day') {
      const today = new Date().toISOString().slice(0, 10);
      return raw !== today;
    }
  } catch {
    return true;
  }
  return true;
}

function markPopupSeen(campaign: PopupCampaign) {
  const key = getPopupStorageKey(campaign.id);
  try {
    if (campaign.frequency === 'once_session') {
      sessionStorage.setItem(key, '1');
    } else if (campaign.frequency === 'once_day') {
      localStorage.setItem(key, new Date().toISOString().slice(0, 10));
    } else if (campaign.frequency === 'once_visitor') {
      localStorage.setItem(key, '1');
    }
  } catch {
    // ignore storage quota errors
  }
}

export const PromoPopupModal: React.FC = () => {
  const { settings, lang, currentPath, navigate, isCustomerPreview } = useStore();
  const [activeCampaign, setActiveCampaign] = useState<PopupCampaign | null>(null);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  const eligibleCampaign = useMemo(() => {
    if (isCustomerPreview || currentPath.startsWith('/admin') || currentPath === '/checkout') {
      return null;
    }
    const campaigns = settings.popups?.campaigns || [];
    const now = Date.now();
    const isMobile = typeof window !== 'undefined' ? window.innerWidth < 768 : false;

    const matching = campaigns
      .filter((c) => {
        if (!c.enabled || dismissedIds.includes(c.id)) return false;
        if (c.startAt) {
          const s = Date.parse(c.startAt);
          if (!Number.isNaN(s) && now < s) return false;
        }
        if (c.endAt) {
          const e = Date.parse(c.endAt);
          if (!Number.isNaN(e) && now > e) return false;
        }
        if (c.deviceTarget === 'mobile' && !isMobile) return false;
        if (c.deviceTarget === 'desktop' && isMobile) return false;

        const targets = c.targetPages?.length ? c.targetPages : ['*'];
        const pageMatch = targets.some((pattern) => {
          const p = pattern.trim();
          if (p === '*' || p === 'all') return true;
          if (p.endsWith('*')) return currentPath.startsWith(p.slice(0, -1));
          return currentPath === p;
        });
        if (!pageMatch) return false;

        return canShowByFrequency(c);
      })
      .sort((a, b) => (a.priority ?? 1) - (b.priority ?? 1));

    return matching[0] || null;
  }, [settings.popups?.campaigns, currentPath, isCustomerPreview, dismissedIds]);

  useEffect(() => {
    if (!eligibleCampaign) {
      setActiveCampaign(null);
      return;
    }
    const delayMs = Math.max(0, Math.min(60, eligibleCampaign.delaySeconds ?? 3)) * 1000;
    const timer = window.setTimeout(() => {
      setActiveCampaign(eligibleCampaign);
      markPopupSeen(eligibleCampaign);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [eligibleCampaign]);

  if (!activeCampaign) return null;

  const handleClose = () => {
    setDismissedIds((prev) => [...prev, activeCampaign.id]);
    setActiveCampaign(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div
        onClick={handleClose}
        style={{
          backgroundColor: `rgba(18, 14, 11, ${Math.min(0.85, Math.max(0.15, activeCampaign.overlayOpacity ?? 0.38))})`,
        }}
        className="fixed inset-0 backdrop-blur-[2px] transition-opacity"
      />
      <div className="relative z-10 w-full flex justify-center">
        <PromoPopupCard
          campaign={activeCampaign}
          lang={lang}
          onClose={handleClose}
          onNavigate={navigate}
        />
      </div>
    </div>
  );
};
