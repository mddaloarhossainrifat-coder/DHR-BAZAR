import React, { useState } from 'react';
import { Flame, Megaphone, MessageCircle, Snowflake, Sparkles, Tag, Truck, X, Youtube } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { isExternalHref, isSafeHref, sanitizeHref } from '../utils/urlSafety';

function renderAnnouncementIcon(iconKey?: string, isLightBg?: boolean) {
  const cls = 'w-3.5 h-3.5 shrink-0';
  switch (iconKey) {
    case 'snowflake':
      return <Snowflake className={`${cls} ${isLightBg ? 'text-[#1677FF]' : ''}`} />;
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
  const { settings, lang, navigate, isCustomerPreview, selectPreviewTarget, selectedPreviewElement } = useStore();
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

  const bgColor = ann.bgColor || '#EBF4FC';
  const textColor = ann.textColor || '#16263D';
  const isLightIcyBg =
    bgColor.toLowerCase() === '#ebf4fc' ||
    bgColor.toLowerCase().startsWith('#e') ||
    bgColor.toLowerCase().startsWith('#f');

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

  const parts = text.includes('|') ? text.split('|').map((s) => s.trim()).filter(Boolean) : [text];
  const socialLinks = [
    {
      label: 'Facebook',
      href: settings.contact.facebookUrl,
      icon: (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
          <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5Z" />
        </svg>
      ),
    },
    {
      label: 'YouTube',
      href: settings.contact.youtubeUrl,
      icon: <Youtube className="w-3.5 h-3.5" />,
    },
    {
      label: 'WhatsApp',
      href: settings.contact.whatsapp
        ? `https://wa.me/88${settings.contact.whatsapp.replace(/[^0-9]/g, '').replace(/^88/, '')}`
        : '',
      icon: <MessageCircle className="w-3.5 h-3.5" />,
    },
  ].filter((s) => s.href && isSafeHref(s.href));

  const renderContent = () => {
    if (parts.length >= 2) {
      return (
        <span className="inline-flex items-center gap-2 sm:gap-3 truncate max-w-full">
          <span className="inline-flex items-center gap-1.5 truncate">
            {renderAnnouncementIcon(ann.icon || 'snowflake', isLightIcyBg)}
            <span className="truncate">{parts[0]}</span>
          </span>
          <span className="opacity-30 shrink-0" aria-hidden="true">
            |
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 truncate">
            <Truck className="w-3.5 h-3.5 shrink-0 opacity-85" />
            <span className="truncate">{parts.slice(1).join(' | ')}</span>
          </span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 truncate max-w-full">
        {renderAnnouncementIcon(ann.icon, isLightIcyBg)}
        <span className="truncate">{text}</span>
      </span>
    );
  };

  return (
    <div
      onClick={() => {
        if (isCustomerPreview) {
          selectPreviewTarget('announcement-bar', 'announcement');
        }
      }}
      style={{
        backgroundColor: bgColor,
        color: textColor,
      }}
      className={`relative z-40 h-8 sm:h-9 px-8 md:px-14 flex items-center justify-center overflow-hidden text-[11px] sm:text-xs font-medium border-b border-slate-200/75 ${
        isCustomerPreview && selectedPreviewElement === 'announcement'
          ? 'ring-2 ring-[#1677FF] ring-inset'
          : isCustomerPreview
          ? 'cursor-pointer hover:ring-1 hover:ring-[#1677FF]/50'
          : ''
      }`}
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
            {renderContent()}
            <span aria-hidden="true">{renderContent()}</span>
          </div>
        </div>
      ) : hasLink ? (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center justify-center max-w-full hover:opacity-80 cursor-pointer transition-opacity"
        >
          {renderContent()}
        </button>
      ) : (
        <div className="inline-flex items-center justify-center max-w-full">{renderContent()}</div>
      )}

      {/* Subtle Muted Social Icons on Right (Desktop) */}
      {socialLinks.length > 0 && (
        <div className="hidden md:flex items-center gap-2 absolute right-9 top-1/2 -translate-y-1/2 opacity-65">
          {socialLinks.map((soc) => (
            <a
              key={soc.label}
              href={sanitizeHref(soc.href, '/')}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={soc.label}
              className="p-1 rounded-full hover:opacity-100 transition-opacity"
            >
              {soc.icon}
            </a>
          ))}
        </div>
      )}

      {!isCustomerPreview && (
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss announcement"
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full opacity-60 hover:opacity-100 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
