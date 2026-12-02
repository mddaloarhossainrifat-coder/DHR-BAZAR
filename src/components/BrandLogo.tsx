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

const OFFICIAL_LOGO_PATH = '/brand/dhr-bazar-logo.png';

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

  const textSize =
    size === 'sm'
      ? 'text-[14px] sm:text-base'
      : size === 'lg'
      ? 'text-lg sm:text-xl md:text-2xl'
      : 'text-[14px] sm:text-[17px] md:text-xl';

  const desktopUrl = (!desktopImgErr && logoSettings?.desktopLogoUrl?.trim()) || OFFICIAL_LOGO_PATH;
  const mobileUrl =
    (!mobileImgErr && (logoSettings?.mobileLogoUrl?.trim() || logoSettings?.desktopLogoUrl?.trim())) ||
    OFFICIAL_LOGO_PATH;

  const desktopHeight = Math.min(52, Math.max(20, logoSettings?.desktopHeightPx || 34));
  const mobileHeight = Math.min(40, Math.max(18, logoSettings?.mobileHeightPx || 26));

  const showWordmark = logoSettings ? logoSettings.showBrandTextWithLogo : true;

  const renderEnWordmark = () => {
    const trimmed = storeNameEn.trim();
    const parts = trimmed.split(/\s+/);
    if (parts.length >= 2) {
      return (
        <span
          className={`font-display ${textSize} font-bold tracking-tight whitespace-nowrap flex items-baseline gap-1 min-w-0 truncate`}
        >
          <span className="text-[var(--dhr-ink)]">{parts[0]}</span>
          <span className="text-[var(--dhr-accent)]">{parts.slice(1).join(' ')}</span>
        </span>
      );
    }
    return (
      <span
        className={`font-display ${textSize} font-bold tracking-tight text-[var(--dhr-ink)] whitespace-nowrap min-w-0 truncate`}
      >
        {trimmed}
      </span>
    );
  };

  const renderLogoVisual = () => {
    if (forceViewport === 'desktop') {
      return (
        <img
          src={desktopUrl}
          alt={storeNameEn}
          onError={() => {
            if (desktopUrl !== OFFICIAL_LOGO_PATH) setDesktopImgErr(true);
          }}
          style={{ height: `${desktopHeight}px` }}
          className="w-auto max-w-[160px] md:max-w-[190px] object-contain shrink-0"
        />
      );
    }

    if (forceViewport === 'mobile') {
      return (
        <img
          src={mobileUrl}
          alt={storeNameEn}
          onError={() => {
            if (mobileUrl !== OFFICIAL_LOGO_PATH) setMobileImgErr(true);
          }}
          style={{ height: `${mobileHeight}px` }}
          className="w-auto max-w-[82px] sm:max-w-[130px] object-contain shrink-0"
        />
      );
    }

    return (
      <>
        <img
          src={mobileUrl}
          alt={storeNameEn}
          onError={() => {
            if (mobileUrl !== OFFICIAL_LOGO_PATH) setMobileImgErr(true);
          }}
          style={{ height: `${mobileHeight}px` }}
          className="md:hidden w-auto max-w-[74px] sm:max-w-[120px] object-contain shrink-0"
        />
        <img
          src={desktopUrl}
          alt={storeNameEn}
          onError={() => {
            if (desktopUrl !== OFFICIAL_LOGO_PATH) setDesktopImgErr(true);
          }}
          style={{ height: `${desktopHeight}px` }}
          className="hidden md:block w-auto max-w-[180px] object-contain shrink-0"
        />
      </>
    );
  };

  return (
    <span className="inline-flex items-center gap-1.5 sm:gap-2 md:gap-2.5 select-none min-w-0">
      {renderLogoVisual()}

      {showWordmark && (
        <span className={forceViewport ? 'inline-flex min-w-0' : 'hidden min-[400px]:inline-flex min-w-0'}>
          {lang === 'bn' ? (
            <span
              className={`font-display ${textSize} font-bold tracking-tight whitespace-nowrap flex items-baseline gap-1 min-w-0 truncate`}
            >
              <span className="text-[var(--dhr-ink)]">{storeNameBn}</span>
            </span>
          ) : (
            renderEnWordmark()
          )}
        </span>
      )}
    </span>
  );
};
