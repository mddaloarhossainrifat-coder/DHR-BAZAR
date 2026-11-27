import React, { useState } from 'react';
import { Language, LogoSettings } from '../types';

interface BrandLogoProps {
  lang: Language;
  storeNameEn?: string;
  storeNameBn?: string;
  size?: 'sm' | 'md' | 'lg';
  logoSettings?: LogoSettings;
  forceViewport?: 'desktop' | 'mobile';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  lang,
  storeNameEn = 'DHR Bazar',
  storeNameBn = 'ডিএইচআর বাজার',
  size = 'md',
  logoSettings,
  forceViewport,
}) => {
  const [desktopImgErr, setDesktopImgErr] = useState(false);
  const [mobileImgErr, setMobileImgErr] = useState(false);

  const iconDim =
    size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8 md:w-9 md:h-9';
  const textSize =
    size === 'sm'
      ? 'text-base'
      : size === 'lg'
      ? 'text-xl md:text-2xl'
      : 'text-[17px] md:text-xl';

  const desktopUrl = logoSettings?.desktopLogoUrl?.trim() || '';
  const mobileUrl = logoSettings?.mobileLogoUrl?.trim() || desktopUrl;
  const desktopHeight = Math.min(56, Math.max(20, logoSettings?.desktopHeightPx || 36));
  const mobileHeight = Math.min(48, Math.max(18, logoSettings?.mobileHeightPx || 30));

  const hasCustomDesktop = Boolean(desktopUrl && !desktopImgErr);
  const hasCustomMobile = Boolean(mobileUrl && !mobileImgErr);
  const showWordmark = logoSettings ? logoSettings.showBrandTextWithLogo : true;

  const renderEnWordmark = () => {
    const trimmed = storeNameEn.trim();
    const parts = trimmed.split(/\s+/);
    if (parts.length >= 2) {
      return (
        <span className={`font-display ${textSize} font-bold tracking-tight whitespace-nowrap shrink-0 flex items-baseline gap-1`}>
          <span className="text-[var(--dhr-ink)]">{parts[0]}</span>
          <span className="text-[var(--dhr-accent)]">{parts.slice(1).join(' ')}</span>
        </span>
      );
    }
    return (
      <span className={`font-display ${textSize} font-bold tracking-tight text-[var(--dhr-ink)] whitespace-nowrap shrink-0`}>
        {trimmed}
      </span>
    );
  };

  const renderFallbackCrest = () => (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${iconDim} shrink-0`}
      aria-hidden="true"
    >
      <rect x="1.5" y="1.5" width="37" height="37" rx="10" fill="var(--dhr-ink)" />
      <rect
        x="3.5"
        y="3.5"
        width="33"
        height="33"
        rx="8"
        stroke="var(--dhr-accent)"
        strokeOpacity="0.65"
        strokeWidth="1.2"
      />
      <path
        d="M12.5 11.5H20.5C25.2 11.5 28.5 14.9 28.5 20C28.5 25.1 25.2 28.5 20.5 28.5H12.5V11.5Z"
        stroke="#FFFDF8"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <path
        d="M16.5 16V24M16.5 20H22.2"
        stroke="var(--dhr-accent)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="22.8" cy="15.8" r="1.5" fill="#FFFDF8" />
    </svg>
  );

  const renderLogoVisual = () => {
    if (forceViewport === 'desktop') {
      if (hasCustomDesktop) {
        return (
          <img
            src={desktopUrl}
            alt={storeNameEn}
            onError={() => setDesktopImgErr(true)}
            style={{ height: `${desktopHeight}px` }}
            className="w-auto max-w-[190px] object-contain shrink-0"
          />
        );
      }
      return renderFallbackCrest();
    }

    if (forceViewport === 'mobile') {
      if (hasCustomMobile) {
        return (
          <img
            src={mobileUrl}
            alt={storeNameEn}
            onError={() => setMobileImgErr(true)}
            style={{ height: `${mobileHeight}px` }}
            className="w-auto max-w-[150px] object-contain shrink-0"
          />
        );
      }
      return renderFallbackCrest();
    }

    if (!hasCustomDesktop && !hasCustomMobile) {
      return renderFallbackCrest();
    }

    return (
      <>
        {hasCustomMobile ? (
          <img
            src={mobileUrl}
            alt={storeNameEn}
            onError={() => setMobileImgErr(true)}
            style={{ height: `${mobileHeight}px` }}
            className="md:hidden w-auto max-w-[140px] object-contain shrink-0"
          />
        ) : (
          <span className="md:hidden inline-flex">{renderFallbackCrest()}</span>
        )}
        {hasCustomDesktop ? (
          <img
            src={desktopUrl}
            alt={storeNameEn}
            onError={() => setDesktopImgErr(true)}
            style={{ height: `${desktopHeight}px` }}
            className="hidden md:block w-auto max-w-[200px] object-contain shrink-0"
          />
        ) : (
          <span className="hidden md:inline-flex">{renderFallbackCrest()}</span>
        )}
      </>
    );
  };

  const shouldRenderText =
    showWordmark || (!hasCustomDesktop && !hasCustomMobile);

  return (
    <span className="inline-flex items-center gap-2 md:gap-2.5 select-none whitespace-nowrap shrink-0">
      {renderLogoVisual()}

      {shouldRenderText &&
        (lang === 'bn' ? (
          <span className={`font-display ${textSize} font-bold tracking-tight whitespace-nowrap shrink-0 flex items-baseline gap-1`}>
            <span className="text-[var(--dhr-ink)]">{storeNameBn}</span>
          </span>
        ) : (
          renderEnWordmark()
        ))}
    </span>
  );
};
