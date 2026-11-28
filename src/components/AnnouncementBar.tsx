import React, { useState } from 'react';
import { Flame, Megaphone, Sparkles, Tag, Truck, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { isExternalHref, isSafeHref, sanitizeHref } from '../utils/urlSafety';

function renderAnnouncementIcon(iconKey?: string) {
  const cls = 'w-3.5 h-3.5 shrink-0';
  switch (iconKey) {
    case 'truck':
      return <Truck className={cls} />;
    case 'tag':
      return <Tag className={cls} />;
    case 'flame':
      return <Flame className={cls} />;
    case 'megaphone':
      return <Megaphone className={cls} />;
    case 'sparkles':
      return <Sparkles className={cls} />;
    default:
      return null;
  }
}

export const AnnouncementBar: React.FC = () => {
  const { settings, lang, navigate, isCustomerPreview } = useStore();
  const [dismissed, setDismissed] = useState(false);

  const ann = settings.announcement;
  if (!ann || !ann.enabled || dismissed) return null;

  const now = Date.now();
  if (ann.startAt) {
    const startMs = Date.parse(ann.startAt);
    if (!Number.isNaN(startMs) && now < startMs) return null;
  }
  if (ann.endAt) {
    const endMs = Date.parse(ann.endAt);
    if (!Number.isNaN(endMs) && now > endMs) return null;
  }

  const text = (lang === 'bn' ? ann.textBn : ann.textEn) || ann.textEn || ann.textBn;
  if (!text?.trim()) return null;

  const hasLink = Boolean(ann.link && isSafeHref(ann.link));
  const safeLink = sanitizeHref(ann.link, '/shop');

  const handleClick = () => {
    if (!hasLink) return;
    if (isExternalHref(safeLink)) {
      window.open(safeLink, '_blank', 'noopener,noreferrer');
    } else {
      navigate(safeLink);
    }
  };

  return (
    <div
      style={{
        backgroundColor: ann.bgColor || '#1F1A16',
        color: ann.textColor || '#FFFDF8',
      }}
      className="relative z-40 h-8 sm:h-9 px-8 flex items-center justify-center overflow-hidden text-[11px] sm:text-xs font-medium border-b border-black/10"
    >
      {ann.scrolling ? (
        <div
          onClick={handleClick}
          role={hasLink ? 'button' : undefined}
          tabIndex={hasLink ? 0 : undefined}
          onKeyDown={(e) => {
            if (hasLink && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              handleClick();
            }
          }}
          className={`w-full overflow-hidden ${hasLink ? 'cursor-pointer' : ''}`}
        >
          <div className="animate-marquee items-center gap-10">
            <span className="inline-flex items-center gap-1.5">
              {renderAnnouncementIcon(ann.icon)}
              <span>{text}</span>
            </span>
            <span className="inline-flex items-center gap-1.5" aria-hidden="true">
              {renderAnnouncementIcon(ann.icon)}
              <span>{text}</span>
            </span>
          </div>
        </div>
      ) : hasLink ? (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 truncate max-w-full hover:underline cursor-pointer"
        >
          {renderAnnouncementIcon(ann.icon)}
          <span className="truncate">{text}</span>
        </button>
      ) : (
        <div className="inline-flex items-center gap-1.5 truncate max-w-full">
          {renderAnnouncementIcon(ann.icon)}
          <span className="truncate">{text}</span>
        </div>
      )}

      {!isCustomerPreview && (
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss announcement"
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full opacity-75 hover:opacity-100 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
