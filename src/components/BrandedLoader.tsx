import React, { useEffect, useId, useRef, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { DEFAULT_LOADING_EXPERIENCE } from '../data/initialData';
import { Language, LoadingExperienceSettings } from '../types';
import { isValidBannerImageUrl } from '../utils/heroBannerUtils';
import {
  CanonicalLoadingAnimationId,
  intensityScaleValue,
  logoSizeClassName,
  normalizeAnimationStyle,
  speedScaleFactor,
} from '../utils/loadingPresets';

const OFFICIAL_LOGO_DARK = '/brand/dhr-bazar-logo.png';
const OFFICIAL_LOGO_LIGHT = '/brand/dhr-bazar-logo-light.png';

const PIXEL_TILES = Array.from({ length: 12 }, (_, idx) => ({
  idx,
  delay: `${((idx % 6) * 0.08 + Math.floor(idx / 6) * 0.14).toFixed(2)}s`,
}));

const SWARM_VECTORS: { x: string; y: string; delay: string; size: number }[] = [
  { x: '-90px', y: '-42px', delay: '0s', size: 4.5 },
  { x: '94px', y: '-36px', delay: '0.12s', size: 4.5 },
  { x: '-112px', y: '8px', delay: '0.24s', size: 3.5 },
  { x: '110px', y: '14px', delay: '0.08s', size: 3.5 },
  { x: '-62px', y: '-56px', delay: '0.32s', size: 3.5 },
  { x: '66px', y: '-54px', delay: '0.18s', size: 3.5 },
  { x: '-72px', y: '48px', delay: '0.28s', size: 3.5 },
  { x: '74px', y: '44px', delay: '0.38s', size: 3.5 },
  { x: '0px', y: '-62px', delay: '0.15s', size: 4 },
  { x: '0px', y: '56px', delay: '0.26s', size: 4 },
  { x: '-36px', y: '52px', delay: '0.1s', size: 3 },
  { x: '38px', y: '50px', delay: '0.22s', size: 3 },
];

function resolveLogoAndTheme(config: LoadingExperienceSettings) {
  const isMidnight = config.style === 'midnight_crest';
  const isGlass = config.style === 'glass_minimal';
  const rawLogo = (config.logoUrl || '').trim();
  const safeLogo = isValidBannerImageUrl(rawLogo) ? rawLogo : OFFICIAL_LOGO_DARK;
  const effectiveLogo =
    isMidnight && safeLogo === OFFICIAL_LOGO_DARK ? OFFICIAL_LOGO_LIGHT : safeLogo;

  const customBg = (config.backgroundColor || '').trim();
  const isDefaultCreamBg =
    !customBg ||
    customBg.toUpperCase() === '#FFFDF8' ||
    customBg.toUpperCase() === '#F3EBDD';

  const bgColor = customBg || (isMidnight ? '#0E223D' : isGlass ? '#F4F8FD' : '#FFFDF8');
  const textColor = config.textColor || (isMidnight ? '#F8FAFC' : '#1F1A16');
  const accentColor = config.accentColor || (isMidnight ? '#38BDF8' : '#7A4E2D');

  const canvasBackdrop = isMidnight
    ? `radial-gradient(ellipse 85% 75% at 50% 42%, #17345A 0%, ${bgColor} 58%, #071426 100%)`
    : isGlass
    ? `radial-gradient(ellipse 85% 75% at 50% 42%, #FFFFFF 0%, ${bgColor} 52%, #E5EEF9 100%)`
    : isDefaultCreamBg
    ? 'radial-gradient(ellipse 85% 75% at 50% 42%, #FFFDF8 0%, #FAF4EA 50%, #F3EBDD 100%)'
    : `radial-gradient(ellipse 85% 75% at 50% 42%, #FFFDF8 0%, ${bgColor} 55%, #F3EBDD 100%)`;

  return { isMidnight, isGlass, effectiveLogo, bgColor, textColor, accentColor, canvasBackdrop };
}

interface BrandedSplashCardProps {
  config: LoadingExperienceSettings;
  lang: Language;
  compact?: boolean;
  variant?: 'full' | 'compact' | 'mini';
}

export const BrandedSplashCard: React.FC<BrandedSplashCardProps> = ({
  config,
  lang,
  compact = false,
  variant,
}) => {
  const effectiveVariant: 'full' | 'compact' | 'mini' =
    variant || (compact ? 'compact' : 'full');
  const isMini = effectiveVariant === 'mini';
  const isCompact = effectiveVariant === 'compact';

  const uid = useId().replace(/:/g, '');
  const lineGradId = `dhr-line-grad-${uid}`;
  const waveGradId = `dhr-wave-grad-${uid}`;

  const presetId: CanonicalLoadingAnimationId = normalizeAnimationStyle(config.animationStyle);
  const { isMidnight, isGlass, effectiveLogo, bgColor, textColor, accentColor, canvasBackdrop } =
    resolveLogoAndTheme(config);

  const rawTitleEn = (config.brandTitleEn || '').trim();
  const normalizedTitleEn =
    !rawTitleEn || rawTitleEn.toLowerCase() === 'dhr bazar' ? 'DHR BAZAR' : rawTitleEn;
  const rawTitleBn = (config.brandTitleBn || '').trim();
  const normalizedTitleBn =
    !rawTitleBn || rawTitleBn === 'ডিএইচআর বাজার' ? 'DHR BAZAR' : rawTitleBn;
  const title = lang === 'bn' ? normalizedTitleBn : normalizedTitleEn;

  const rawTaglineEn = (config.taglineEn || '').trim();
  const normalizedTaglineEn =
    !rawTaglineEn || rawTaglineEn === 'Modern Bangladeshi Online Store'
      ? 'Preparing Your Experience...'
      : rawTaglineEn;
  const rawTaglineBn = (config.taglineBn || '').trim();
  const normalizedTaglineBn =
    !rawTaglineBn || rawTaglineBn === 'আধুনিক বাংলাদেশি অনলাইন স্টোর'
      ? 'আপনার অভিজ্ঞতা প্রস্তুত হচ্ছে...'
      : rawTaglineBn;
  const tagline = lang === 'bn' ? normalizedTaglineBn : normalizedTaglineEn;

  const showLogo = config.showLogo !== false;
  const showLoadingText = config.showLoadingText !== false && !isMini;
  const speedScale = speedScaleFactor(config.speed);
  const intensityScale = intensityScaleValue(config.intensity);
  const logoWidthClass = logoSizeClassName(config.logoSize, effectiveVariant);

  const stageSizeClass = isMini
    ? 'w-32 h-16'
    : isCompact
    ? 'w-52 h-24'
    : 'w-[260px] sm:w-[340px] h-[118px] sm:h-[144px]';

  const cubeDim = isMini ? 44 : isCompact ? 76 : 96;
  const cubeHalf = cubeDim / 2;

  const renderCoreLogo = (extraClass = '') => {
    if (!showLogo) {
      return (
        <div
          className={`flex items-center justify-center rounded-xl border px-4 py-2 font-display font-bold tracking-[0.2em] ${
            isMini ? 'text-[10px]' : isCompact ? 'text-xs' : 'text-base sm:text-lg'
          } ${extraClass}`}
          style={{
            borderColor: `${accentColor}44`,
            backgroundColor: isMidnight ? 'rgba(255,255,255,0.06)' : 'rgba(255,253,248,0.85)',
            color: textColor,
          }}
        >
          {title}
        </div>
      );
    }

    return (
      <div className={`relative ${logoWidthClass} ${extraClass}`}>
        {/* Glitch Cyan & Rose Split Channels */}
        {presetId === 'digital_glitch' && (
          <>
            <img
              src={effectiveLogo}
              alt=""
              aria-hidden="true"
              style={{ filter: 'hue-rotate(155deg) saturate(2.4)' }}
              className="dhr-anim-glitch-cyan absolute inset-0 w-full h-auto object-contain select-none pointer-events-none"
            />
            <img
              src={effectiveLogo}
              alt=""
              aria-hidden="true"
              style={{ filter: 'hue-rotate(-55deg) saturate(2.5)' }}
              className="dhr-anim-glitch-rose absolute inset-0 w-full h-auto object-contain select-none pointer-events-none"
            />
          </>
        )}

        <img
          src={effectiveLogo}
          alt={title}
          referrerPolicy="no-referrer"
          onError={(e) => {
            const fallback = isMidnight ? OFFICIAL_LOGO_LIGHT : OFFICIAL_LOGO_DARK;
            if (!e.currentTarget.src.endsWith(fallback)) {
              e.currentTarget.src = fallback;
            }
          }}
          className={`block w-full h-auto object-contain select-none relative z-10 ${
            isMidnight
              ? 'drop-shadow-[0_10px_20px_rgba(0,0,0,0.52)]'
              : 'drop-shadow-[0_8px_16px_rgba(31,26,22,0.12)]'
          }`}
        />

        {/* Specular Surface Sheen on Reflective Presets */}
        {(presetId === 'liquid_glass' ||
          presetId === 'flip_3d' ||
          presetId === 'ribbon_unfold' ||
          presetId === 'spotlight_reveal') && (
          <div
            aria-hidden="true"
            style={{
              WebkitMaskImage: `url(${effectiveLogo})`,
              maskImage: `url(${effectiveLogo})`,
              WebkitMaskSize: 'contain',
              maskSize: 'contain',
              WebkitMaskRepeat: 'no-repeat',
              maskRepeat: 'no-repeat',
              WebkitMaskPosition: 'center',
              maskPosition: 'center',
            }}
            className="dhr-logo-masked-overlay absolute inset-0 z-20 pointer-events-none overflow-hidden"
          >
            <div
              style={{
                background: isMidnight
                  ? 'linear-gradient(108deg, transparent 18%, rgba(255,255,255,0.75) 50%, transparent 82%)'
                  : 'linear-gradient(108deg, transparent 18%, rgba(255,253,248,0.92) 48%, rgba(216,194,156,0.68) 58%, transparent 82%)',
              }}
              className="dhr-logo-surface-sheen absolute inset-y-0 left-0 w-[56%]"
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      style={
        {
          backgroundColor: bgColor,
          backgroundImage: canvasBackdrop,
          color: textColor,
          '--dhr-speed-scale': speedScale,
          '--dhr-anim-intensity': intensityScale,
        } as React.CSSProperties
      }
      className={`relative flex flex-col items-center justify-center text-center select-none overflow-hidden ${
        isMini
          ? 'w-full h-24 rounded-xl p-2'
          : isCompact
          ? 'w-full h-full min-h-[290px] rounded-2xl p-5'
          : 'w-full h-full p-6'
      }`}
    >
      {/* Ambient Stage Backdrop Layers */}
      {presetId === 'hologram_scan' && (
        <div
          aria-hidden="true"
          style={{
            backgroundImage: isMidnight
              ? 'linear-gradient(rgba(56,189,248,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.12) 1px, transparent 1px)'
              : 'linear-gradient(rgba(122,78,45,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(122,78,45,0.07) 1px, transparent 1px)',
            backgroundSize: isMini ? '14px 14px' : '24px 24px',
          }}
          className="absolute inset-0 pointer-events-none opacity-80"
        />
      )}

      {presetId === 'spotlight_reveal' && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none overflow-hidden flex items-center justify-center"
        >
          <div
            style={{
              background: isMidnight
                ? 'linear-gradient(90deg, transparent, rgba(186,230,253,0.22), rgba(255,255,255,0.38), rgba(186,230,253,0.18), transparent)'
                : 'linear-gradient(90deg, transparent, rgba(255,253,248,0.5), rgba(255,255,255,0.95), rgba(232,208,166,0.45), transparent)',
            }}
            className="dhr-anim-spotlight-cone w-36 h-[190%]"
          />
        </div>
      )}

      {presetId === 'smoke_reveal' && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none overflow-hidden flex items-center justify-center"
        >
          <div
            style={{
              background: isMidnight
                ? 'radial-gradient(circle, rgba(148,163,184,0.26) 0%, transparent 66%)'
                : 'radial-gradient(circle, rgba(216,194,156,0.48) 0%, rgba(255,255,255,0.6) 35%, transparent 68%)',
              filter: 'blur(18px)',
            }}
            className="dhr-anim-smoke-plume-a w-64 h-36 rounded-full"
          />
          <div
            style={{
              background: isMidnight
                ? 'radial-gradient(circle, rgba(56,189,248,0.2) 0%, transparent 64%)'
                : 'radial-gradient(circle, rgba(243,235,221,0.8) 0%, rgba(186,154,114,0.3) 40%, transparent 70%)',
              filter: 'blur(20px)',
            }}
            className="dhr-anim-smoke-plume-b w-60 h-32 rounded-full"
          />
        </div>
      )}

      {/* Main Centered Reveal Stage */}
      <div
        className={`relative z-10 flex flex-col items-center ${
          isMini
            ? 'gap-1'
            : isCompact
            ? 'gap-3.5 px-4 py-4'
            : 'gap-5 sm:gap-6 px-5 py-7'
        } ${
          !isMini && isGlass
            ? 'rounded-3xl bg-white/65 backdrop-blur-xl border border-white/85 shadow-[0_20px_50px_rgba(31,26,22,0.07)]'
            : !isMini && isMidnight
            ? 'rounded-3xl bg-white/[0.03] border border-white/10 shadow-[0_24px_60px_rgba(0,0,0,0.35)]'
            : ''
        }`}
      >
        {/* Dedicated Preset Animation Stage */}
        <div
          className={`dhr-3d-perspective relative flex items-center justify-center ${stageSizeClass}`}
        >
          {/* 2. Pixel Assemble Mosaic Layer */}
          {presetId === 'pixel_assemble' && (
            <div
              aria-hidden="true"
              className="absolute inset-1 z-30 grid grid-cols-6 grid-rows-2 gap-1 pointer-events-none"
            >
              {PIXEL_TILES.map((tile) => (
                <span
                  key={tile.idx}
                  style={{
                    animationDelay: tile.delay,
                    backgroundColor: isMidnight
                      ? 'rgba(56,189,248,0.42)'
                      : idxTint(tile.idx, bgColor, accentColor),
                  }}
                  className="dhr-anim-pixel-tile rounded-[3px] border border-white/30"
                />
              ))}
            </div>
          )}

          {/* 3. Liquid Morph Organic Contour */}
          {presetId === 'liquid_morph' && (
            <div
              aria-hidden="true"
              style={{
                background: isMidnight
                  ? `linear-gradient(135deg, ${accentColor}38, rgba(56,189,248,0.16))`
                  : `linear-gradient(135deg, rgba(216,194,156,0.45), rgba(122,78,45,0.18))`,
                border: `1.5px solid ${accentColor}55`,
              }}
              className="dhr-anim-liquid-morph absolute inset-x-3 inset-y-1 pointer-events-none z-[1]"
            />
          )}

          {/* 4. Cube Transformation 3D Prism */}
          {presetId === 'cube_transform' && (
            <div
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-[1]"
            >
              <div
                style={{ width: cubeDim, height: cubeDim }}
                className="dhr-anim-cube-prism relative"
              >
                {[
                  `translateZ(${cubeHalf}px)`,
                  `rotateY(180deg) translateZ(${cubeHalf}px)`,
                  `rotateY(90deg) translateZ(${cubeHalf}px)`,
                  `rotateY(-90deg) translateZ(${cubeHalf}px)`,
                  `rotateX(90deg) translateZ(${cubeHalf}px)`,
                  `rotateX(-90deg) translateZ(${cubeHalf}px)`,
                ].map((tf, idx) => (
                  <span
                    key={idx}
                    style={{
                      transform: tf,
                      borderColor: isMidnight ? `${accentColor}75` : `${accentColor}48`,
                      backgroundColor: isMidnight
                        ? 'rgba(56,189,248,0.06)'
                        : 'rgba(216,194,156,0.12)',
                    }}
                    className="absolute inset-0 border rounded-md"
                  />
                ))}
              </div>
            </div>
          )}

          {/* 5. Line Drawing Architectural SVG Frame */}
          {presetId === 'line_drawing' && (
            <svg
              aria-hidden="true"
              viewBox="0 0 320 130"
              fill="none"
              className="absolute inset-0 w-full h-full pointer-events-none z-20"
            >
              <defs>
                <linearGradient id={lineGradId} x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={accentColor} />
                  <stop offset="50%" stopColor={isMidnight ? '#E0F2FE' : '#C8A977'} />
                  <stop offset="100%" stopColor={accentColor} />
                </linearGradient>
              </defs>
              <rect
                x="14"
                y="12"
                width="292"
                height="106"
                rx="18"
                stroke={`url(#${lineGradId})`}
                strokeWidth="2.2"
                strokeLinecap="round"
                className="dhr-anim-line-stroke"
              />
              <path
                d="M 28 112 L 292 112"
                stroke={accentColor}
                strokeOpacity="0.45"
                strokeWidth="1.5"
                strokeLinecap="round"
                className="dhr-anim-line-stroke"
              />
            </svg>
          )}

          {/* 6. Portal Opening Radial Shockwave Ring */}
          {presetId === 'portal_opening' && (
            <div
              aria-hidden="true"
              style={{
                borderColor: accentColor,
                boxShadow: `0 0 24px ${accentColor}55`,
              }}
              className="dhr-anim-portal-ring absolute w-28 h-28 sm:w-36 sm:h-36 rounded-full border-2 pointer-events-none z-20"
            />
          )}

          {/* 7. Magnetic Assemble Corner Brackets */}
          {presetId === 'magnetic_assemble' && (
            <div aria-hidden="true" className="absolute inset-2 pointer-events-none z-20">
              <span
                style={{ borderColor: accentColor }}
                className="dhr-anim-mag-tl absolute top-0 left-0 w-5 h-5 border-t-[2.5px] border-l-[2.5px] rounded-tl-md"
              />
              <span
                style={{ borderColor: accentColor }}
                className="dhr-anim-mag-tr absolute top-0 right-0 w-5 h-5 border-t-[2.5px] border-r-[2.5px] rounded-tr-md"
              />
              <span
                style={{ borderColor: accentColor }}
                className="dhr-anim-mag-bl absolute bottom-0 left-0 w-5 h-5 border-b-[2.5px] border-l-[2.5px] rounded-bl-md"
              />
              <span
                style={{ borderColor: accentColor }}
                className="dhr-anim-mag-br absolute bottom-0 right-0 w-5 h-5 border-b-[2.5px] border-r-[2.5px] rounded-br-md"
              />
            </div>
          )}

          {/* 9. Hologram Scan Laser Bar */}
          {presetId === 'hologram_scan' && (
            <div
              aria-hidden="true"
              className="absolute inset-0 z-30 pointer-events-none flex items-center justify-center"
            >
              <div
                style={{
                  background: isMidnight
                    ? 'linear-gradient(90deg, transparent, #38BDF8, #FFFFFF, #38BDF8, transparent)'
                    : `linear-gradient(90deg, transparent, ${accentColor}, #FFFDF8, ${accentColor}, transparent)`,
                  boxShadow: isMidnight
                    ? '0 0 14px rgba(56,189,248,0.85)'
                    : `0 0 12px ${accentColor}`,
                }}
                className="dhr-anim-holo-scanline w-[108%] h-[2.5px] rounded-full"
              />
            </div>
          )}

          {/* 11. Origami Fold Crease Flaps */}
          {presetId === 'origami_fold' && (
            <div
              aria-hidden="true"
              className="absolute inset-1 z-30 pointer-events-none flex flex-col overflow-hidden rounded-xl"
            >
              <div
                style={{
                  background: isMidnight
                    ? 'linear-gradient(180deg, #17345A, #0E223D)'
                    : 'linear-gradient(180deg, #F3EBDD, #FFFDF8)',
                  borderBottom: `1px solid ${accentColor}50`,
                }}
                className="dhr-anim-origami-top w-full h-1/2"
              />
              <div
                style={{
                  background: isMidnight
                    ? 'linear-gradient(0deg, #17345A, #0E223D)'
                    : 'linear-gradient(0deg, #F3EBDD, #FFFDF8)',
                  borderTop: `1px solid ${accentColor}50`,
                }}
                className="dhr-anim-origami-bot w-full h-1/2"
              />
            </div>
          )}

          {/* 13. Shutter Reveal Louvers */}
          {presetId === 'shutter_reveal' && (
            <div
              aria-hidden="true"
              className="absolute inset-1 z-30 pointer-events-none flex flex-col justify-between overflow-hidden rounded-xl"
            >
              {[0, 1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  style={{
                    animationDelay: `${idx * 0.08}s`,
                    backgroundColor: isMidnight ? '#0E223D' : '#F3EBDD',
                    borderBottom: `1px solid ${accentColor}30`,
                  }}
                  className="dhr-anim-shutter-blade w-full h-[21%]"
                />
              ))}
            </div>
          )}

          {/* 15. Particle Swarm Convergence Sparks */}
          {presetId === 'particle_swarm' && (
            <div
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-20"
            >
              {SWARM_VECTORS.map((spark, i) => (
                <span
                  key={i}
                  style={
                    {
                      width: `${isMini ? 2.5 : spark.size}px`,
                      height: `${isMini ? 2.5 : spark.size}px`,
                      '--swarm-x': isMini ? `${parseFloat(spark.x) * 0.45}px` : spark.x,
                      '--swarm-y': isMini ? `${parseFloat(spark.y) * 0.45}px` : spark.y,
                      animationDelay: spark.delay,
                      backgroundColor: isMidnight ? '#7DD3FC' : accentColor,
                      boxShadow: isMidnight
                        ? '0 0 8px rgba(56,189,248,0.85)'
                        : `0 0 8px ${accentColor}aa`,
                    } as React.CSSProperties
                  }
                  className="dhr-anim-swarm-particle absolute rounded-full"
                />
              ))}
            </div>
          )}

          {/* 16. Liquid Glass Refractive Lens */}
          {presetId === 'liquid_glass' && (
            <div
              aria-hidden="true"
              className="absolute inset-0 z-20 pointer-events-none overflow-hidden rounded-2xl"
            >
              <div
                style={{
                  background: isMidnight
                    ? 'linear-gradient(90deg, transparent, rgba(186,230,253,0.28), rgba(255,255,255,0.45), transparent)'
                    : 'linear-gradient(90deg, transparent, rgba(255,255,255,0.82), rgba(219,234,254,0.55), transparent)',
                  borderLeft: '1px solid rgba(255,255,255,0.7)',
                  borderRight: '1px solid rgba(255,255,255,0.5)',
                }}
                className="dhr-anim-liquid-glass-lens w-16 h-full backdrop-blur-[2px]"
              />
            </div>
          )}

          {/* 18. Ribbon Unfold Satin Strips */}
          {presetId === 'ribbon_unfold' && (
            <div
              aria-hidden="true"
              className="absolute inset-x-0 inset-y-3 flex flex-col justify-between pointer-events-none z-[2]"
            >
              <div
                style={{
                  background: `linear-gradient(90deg, transparent, ${accentColor}38, transparent)`,
                }}
                className="dhr-anim-ribbon-left h-3 w-full rounded-full"
              />
              <div
                style={{
                  background: `linear-gradient(270deg, transparent, ${accentColor}38, transparent)`,
                }}
                className="dhr-anim-ribbon-right h-3 w-full rounded-full"
              />
            </div>
          )}

          {/* 19. Neon Stroke Frame */}
          {presetId === 'neon_stroke' && (
            <div
              aria-hidden="true"
              style={{
                borderColor: isMidnight ? '#38BDF8' : accentColor,
                boxShadow: isMidnight
                  ? '0 0 18px rgba(56,189,248,0.6), inset 0 0 14px rgba(168,85,247,0.35)'
                  : `0 0 16px ${accentColor}55, inset 0 0 10px ${accentColor}25`,
              }}
              className="dhr-anim-neon-frame absolute inset-1 rounded-2xl border-2 pointer-events-none z-20"
            />
          )}

          {/* 20. Radial Burst Rays & Rings */}
          {presetId === 'radial_burst' && (
            <div
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-[1]"
            >
              <div
                style={{
                  background: `repeating-conic-gradient(from 0deg, ${accentColor}1c 0deg 12deg, transparent 12deg 30deg)`,
                }}
                className="dhr-anim-radial-ray w-44 h-44 rounded-full"
              />
              <div
                style={{ borderColor: `${accentColor}70` }}
                className="dhr-anim-radial-ring absolute w-28 h-16 rounded-full border-2"
              />
            </div>
          )}

          {/* 21. Wave Distortion Sine SVG */}
          {presetId === 'wave_distortion' && (
            <svg
              aria-hidden="true"
              viewBox="0 0 380 120"
              fill="none"
              className="absolute inset-0 w-full h-full pointer-events-none z-[2]"
            >
              <defs>
                <linearGradient id={waveGradId} x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={accentColor} stopOpacity="0.1" />
                  <stop offset="50%" stopColor={accentColor} stopOpacity="0.65" />
                  <stop offset="100%" stopColor={accentColor} stopOpacity="0.1" />
                </linearGradient>
              </defs>
              <path
                d="M-30 58 Q 70 18, 190 58 T 410 58"
                stroke={`url(#${waveGradId})`}
                strokeWidth="2.5"
                className="dhr-anim-wave-path-a"
              />
              <path
                d="M-30 74 Q 95 104, 195 66 T 410 68"
                stroke={accentColor}
                strokeOpacity="0.38"
                strokeWidth="1.6"
                className="dhr-anim-wave-path-b"
              />
            </svg>
          )}

          {/* 22. Rotating Layers Counter-Spinning Planes */}
          {presetId === 'rotating_layers' && (
            <div
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-[1]"
            >
              <div
                style={{ borderColor: `${accentColor}30` }}
                className={`dhr-anim-rotlayer-a absolute rounded-2xl border ${
                  isMini ? 'w-16 h-12' : isCompact ? 'w-32 h-20' : 'w-44 h-28'
                }`}
              />
              <div
                style={{ borderColor: `${accentColor}45` }}
                className={`dhr-anim-rotlayer-b absolute rounded-2xl border ${
                  isMini ? 'w-14 h-10' : isCompact ? 'w-28 h-16' : 'w-36 h-24'
                }`}
              />
              <div
                style={{ borderColor: `${accentColor}65` }}
                className={`dhr-anim-rotlayer-c absolute rounded-xl border ${
                  isMini ? 'w-12 h-8' : isCompact ? 'w-24 h-14' : 'w-28 h-20'
                }`}
              />
            </div>
          )}

          {/* 23. Magnetic Orbit Twin Tilted Orbits */}
          {presetId === 'magnetic_orbit' && (
            <div
              aria-hidden="true"
              style={{ perspective: '760px' }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-[2]"
            >
              <div
                style={{ transform: 'rotateX(72deg) rotateZ(-14deg)' }}
                className={`relative ${isMini ? 'w-28 h-20' : 'w-56 h-36'}`}
              >
                <div
                  style={{ borderColor: `${accentColor}48` }}
                  className="dhr-anim-magorbit-a w-full h-full rounded-full border relative"
                >
                  <span
                    style={{ backgroundColor: accentColor, boxShadow: `0 0 8px ${accentColor}` }}
                    className="absolute -top-1 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full"
                  />
                </div>
              </div>
              <div
                style={{ transform: 'rotateX(72deg) rotateZ(18deg)' }}
                className={`absolute ${isMini ? 'w-24 h-16' : 'w-48 h-28'}`}
              >
                <div
                  style={{ borderColor: `${accentColor}32` }}
                  className="dhr-anim-magorbit-b w-full h-full rounded-full border relative"
                >
                  <span
                    style={{ backgroundColor: accentColor }}
                    className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full opacity-80"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 24. Cinematic Curtain Reveal Split Veils */}
          {presetId === 'curtain_reveal' && (
            <div
              aria-hidden="true"
              className="absolute inset-0 z-30 pointer-events-none overflow-hidden rounded-xl flex"
            >
              <div
                style={{
                  background: isMidnight
                    ? 'linear-gradient(90deg, #0E223D 60%, #17345A 100%)'
                    : 'linear-gradient(90deg, #F3EBDD 55%, #FFFDF8 100%)',
                  borderRight: `1px solid ${accentColor}50`,
                }}
                className="dhr-anim-curtain-left w-1/2 h-full"
              />
              <div
                style={{
                  background: isMidnight
                    ? 'linear-gradient(270deg, #0E223D 60%, #17345A 100%)'
                    : 'linear-gradient(270deg, #F3EBDD 55%, #FFFDF8 100%)',
                  borderLeft: `1px solid ${accentColor}50`,
                }}
                className="dhr-anim-curtain-right w-1/2 h-full"
              />
              <div
                style={{ backgroundColor: accentColor }}
                className="dhr-anim-curtain-seam absolute inset-y-2 left-1/2 -translate-x-1/2 w-[2px]"
              />
            </div>
          )}

          {/* Core Authentic Logo Container with Preset Motion */}
          <div
            className={`relative z-10 flex flex-col items-center ${
              presetId === 'portal_opening' ? 'dhr-anim-portal-clip' : ''
            }`}
          >
            {renderCoreLogo(
              presetId === 'flip_3d'
                ? 'dhr-anim-flip-3d'
                : presetId === 'digital_glitch'
                ? 'dhr-anim-glitch-main'
                : presetId === 'elastic_bounce'
                ? 'dhr-anim-elastic-bounce'
                : presetId === 'perspective_zoom_3d'
                ? 'dhr-anim-pzoom-3d'
                : presetId === 'wave_distortion'
                ? 'dhr-anim-wave-float'
                : ''
            )}

            {/* Elastic Contact Shadow */}
            {presetId === 'elastic_bounce' && !isMini && (
              <div
                aria-hidden="true"
                style={{
                  background: isMidnight
                    ? 'radial-gradient(ellipse at center, rgba(0,0,0,0.55), transparent 70%)'
                    : 'radial-gradient(ellipse at center, rgba(122,78,45,0.28), transparent 72%)',
                }}
                className="dhr-anim-elastic-shadow w-36 h-2.5 rounded-full mt-2"
              />
            )}
          </div>
        </div>

        {/* Display Typography */}
        {showLoadingText && (
          <div className="space-y-1.5 max-w-xs">
            <div
              style={{ color: textColor, animationDelay: '180ms' }}
              className={`dhr-text-reveal font-display font-bold tracking-[0.22em] ${
                isCompact ? 'text-sm' : 'text-lg sm:text-xl'
              }`}
            >
              {title}
            </div>
            {tagline && (
              <div
                style={{ color: textColor, animationDelay: '280ms' }}
                className={`dhr-text-reveal opacity-75 font-medium tracking-[0.04em] leading-snug ${
                  isCompact ? 'text-[11px]' : 'text-xs sm:text-[13px]'
                }`}
              >
                {tagline}
              </div>
            )}
          </div>
        )}

        {/* Minimal Sleek Animated Progress Bar */}
        {!isMini && (
          <div
            style={{
              backgroundColor: isMidnight
                ? 'rgba(248, 250, 252, 0.14)'
                : 'rgba(122, 78, 45, 0.13)',
              animationDelay: showLoadingText ? '340ms' : '80ms',
            }}
            className={`dhr-text-reveal ${
              isCompact ? 'w-36' : 'w-44 sm:w-52'
            } h-[2.5px] rounded-full overflow-hidden relative`}
          >
            <div
              style={{
                background: isMidnight
                  ? `linear-gradient(90deg, transparent, ${accentColor}, #E0F2FE, transparent)`
                  : `linear-gradient(90deg, ${accentColor}, #C8A977, ${accentColor})`,
              }}
              className="dhr-luxury-progress h-full rounded-full"
            />
          </div>
        )}
      </div>
    </div>
  );
};

function idxTint(idx: number, bg: string, accent: string): string {
  return idx % 3 === 0 ? `${accent}40` : idx % 2 === 0 ? '#E7D8C3' : bg;
}

/**
 * 1. Global Full-Screen Loader (startup splash + optional controlled fullscreen transition)
 */
export const FullScreenLoader: React.FC<{
  open?: boolean;
  label?: string;
}> = ({ open = true, label }) => {
  const { lang, loadingExperience } = useStore();
  if (!open) return null;
  const baseCfg = loadingExperience || DEFAULT_LOADING_EXPERIENCE;
  const cfg = label ? { ...baseCfg, taglineEn: label, taglineBn: label } : baseCfg;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label || (lang === 'bn' ? 'ডিএইচআর বাজার লোড হচ্ছে' : 'Loading DHR Bazar')}
      className="fixed inset-0 z-[100]"
    >
      <BrandedSplashCard config={cfg} lang={lang} />
    </div>
  );
};

export const BrandedSplashScreen: React.FC = () => {
  const {
    lang,
    loadingExperience,
    initialDataReady,
    settingsLoaded,
    currentPath,
    isCustomerPreview,
  } = useStore();

  const cfg = loadingExperience || DEFAULT_LOADING_EXPERIENCE;
  const isAdminRoute = currentPath.startsWith('/admin');
  const shouldSkip = !cfg.enabled || !cfg.showInitialSplash || isAdminRoute || isCustomerPreview;

  const [minElapsed, setMinElapsed] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (shouldSkip) {
      if (settingsLoaded || isAdminRoute || isCustomerPreview) {
        setDismissed(true);
      }
      return;
    }
    if (dismissed) return;
    const minMs = Math.min(2400, Math.max(0, Number(cfg.minDurationMs) || 950));
    const t = window.setTimeout(() => setMinElapsed(true), minMs);
    const maxCap = window.setTimeout(() => setMinElapsed(true), 2800);
    const forceDismiss = window.setTimeout(() => {
      setFadingOut(true);
    }, 4200);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(maxCap);
      window.clearTimeout(forceDismiss);
    };
  }, [shouldSkip, settingsLoaded, isAdminRoute, isCustomerPreview, dismissed, cfg.minDurationMs]);

  useEffect(() => {
    if (dismissed || shouldSkip) return;
    if ((initialDataReady && minElapsed) || fadingOut) {
      setFadingOut(true);
      const t = window.setTimeout(() => setDismissed(true), 400);
      return () => window.clearTimeout(t);
    }
  }, [initialDataReady, minElapsed, fadingOut, dismissed, shouldSkip]);

  if (dismissed || shouldSkip) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={lang === 'bn' ? 'ডিএইচআর বাজার লোড হচ্ছে' : 'Loading DHR Bazar'}
      className={`fixed inset-0 z-[100] transition-[opacity,transform] duration-400 ease-out ${
        fadingOut ? 'opacity-0 scale-[1.015] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      <BrandedSplashCard config={cfg} lang={lang} />
    </div>
  );
};

export const RouteTransitionBar: React.FC = () => {
  const { currentPath, loadingExperience, isCustomerPreview } = useStore();
  const cfg = loadingExperience || DEFAULT_LOADING_EXPERIENCE;
  const firstRenderRef = useRef(true);
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    if (!cfg.enabled || !cfg.routeBarEnabled || isCustomerPreview) return;

    const factor = speedScaleFactor(cfg.speed);
    setVisible(true);
    setProgress(28);
    const t1 = window.setTimeout(() => setProgress(78), Math.round(70 * factor));
    const t2 = window.setTimeout(() => setProgress(100), Math.round(210 * factor));
    const t3 = window.setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, Math.round(390 * factor));
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [currentPath, cfg.enabled, cfg.routeBarEnabled, cfg.speed, isCustomerPreview]);

  if (!visible) return null;

  const accent = cfg.accentColor || '#7A4E2D';
  const presetId = normalizeAnimationStyle(cfg.animationStyle);
  const barGradient =
    presetId === 'hologram_scan' || presetId === 'neon_stroke'
      ? `linear-gradient(90deg, #38BDF8, #C084FC, #FDE68A, ${accent})`
      : `linear-gradient(90deg, ${accent}, #C8A977, ${accent})`;

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-[95] h-[3px] bg-transparent pointer-events-none"
    >
      <div
        style={{
          width: `${progress}%`,
          background: barGradient,
          boxShadow: `0 0 10px ${accent}70`,
        }}
        className="h-full transition-[width,opacity] duration-200 ease-out"
      />
    </div>
  );
};

/**
 * 2. Space-Adaptive Inline Loader (products, orders, tracking, search, dashboard sections)
 */
export interface InlineLoaderProps {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  compact?: boolean;
  className?: string;
}

export const InlineLoader: React.FC<InlineLoaderProps> = ({
  label,
  size = 'md',
  compact = false,
  className = '',
}) => {
  const { loadingExperience, lang } = useStore();
  const cfg = loadingExperience || DEFAULT_LOADING_EXPERIENCE;
  const presetId = normalizeAnimationStyle(cfg.animationStyle);
  const { isMidnight, effectiveLogo, accentColor } = resolveLogoAndTheme(cfg);
  const showLogo = cfg.showLogo !== false;
  const showText = cfg.showLoadingText !== false;
  const speedScale = speedScaleFactor(cfg.speed);
  const resolvedLabel =
    label || (lang === 'bn' ? 'তথ্য লোড হচ্ছে...' : 'Loading...');

  if (compact || size === 'sm') {
    return (
      <div
        role="status"
        style={{ '--dhr-speed-scale': speedScale } as React.CSSProperties}
        className={`inline-flex items-center gap-2.5 py-2 px-3 rounded-xl border border-[var(--dhr-border)] bg-[var(--dhr-surface)]/45 ${className}`}
      >
        <ActionButtonLoader inverted={false} />
        {showText && (
          <span className="text-xs font-medium text-[var(--dhr-muted)]">{resolvedLabel}</span>
        )}
      </div>
    );
  }

  return (
    <div
      role="status"
      style={
        {
          '--dhr-speed-scale': speedScale,
          '--dhr-anim-intensity': intensityScaleValue(cfg.intensity),
        } as React.CSSProperties
      }
      className={`flex flex-col items-center justify-center ${
        size === 'lg' ? 'py-10 gap-3.5' : 'py-6 gap-2.5'
      } ${className}`}
    >
      <div className="relative flex items-center justify-center px-5 py-2.5 rounded-2xl overflow-hidden">
        {presetId === 'radial_burst' || presetId === 'portal_opening' ? (
          <span
            aria-hidden="true"
            style={{ borderColor: accentColor }}
            className="dhr-anim-radial-ring absolute inset-0 rounded-full border pointer-events-none"
          />
        ) : presetId === 'neon_stroke' || presetId === 'line_drawing' ? (
          <span
            aria-hidden="true"
            style={{ borderColor: `${accentColor}80`, boxShadow: `0 0 12px ${accentColor}30` }}
            className="dhr-anim-neon-frame absolute inset-0 rounded-xl border pointer-events-none"
          />
        ) : null}

        {showLogo ? (
          <div className={`relative ${size === 'lg' ? 'w-32' : 'w-24'}`}>
            <img
              src={effectiveLogo}
              alt="DHR BAZAR"
              referrerPolicy="no-referrer"
              onError={(e) => {
                const fallback = isMidnight ? OFFICIAL_LOGO_LIGHT : OFFICIAL_LOGO_DARK;
                if (!e.currentTarget.src.endsWith(fallback)) {
                  e.currentTarget.src = fallback;
                }
              }}
              className={`block w-full h-auto object-contain relative z-10 ${
                presetId === 'flip_3d'
                  ? 'dhr-anim-flip-3d'
                  : presetId === 'elastic_bounce'
                  ? 'dhr-anim-elastic-bounce'
                  : ''
              }`}
            />
            <div
              aria-hidden="true"
              style={{
                WebkitMaskImage: `url(${effectiveLogo})`,
                maskImage: `url(${effectiveLogo})`,
                WebkitMaskSize: 'contain',
                maskSize: 'contain',
                WebkitMaskRepeat: 'no-repeat',
                maskRepeat: 'no-repeat',
                WebkitMaskPosition: 'center',
                maskPosition: 'center',
              }}
              className="dhr-logo-masked-overlay absolute inset-0 z-20 pointer-events-none overflow-hidden"
            >
              <div
                style={{
                  background:
                    'linear-gradient(108deg, transparent 20%, rgba(255,253,248,0.88) 50%, transparent 80%)',
                }}
                className="dhr-logo-surface-sheen absolute inset-y-0 left-0 w-[60%]"
              />
            </div>
          </div>
        ) : (
          <ActionButtonLoader />
        )}
      </div>

      {showText && (
        <span className="text-xs font-medium text-[var(--dhr-muted)]">{resolvedLabel}</span>
      )}
    </div>
  );
};

// Backward-compatible alias used across existing customer/admin pages
export const LocalizedLoader = InlineLoader;

/**
 * 3. Action Button Micro Loader (Login, Checkout Submit, Track Verify, Admin Save/Publish, AI)
 */
export const ActionButtonLoader: React.FC<{
  label?: string;
  inverted?: boolean;
  className?: string;
}> = ({ label, inverted = false, className = '' }) => {
  const { loadingExperience } = useStore();
  const cfg = loadingExperience || DEFAULT_LOADING_EXPERIENCE;
  const presetId = normalizeAnimationStyle(cfg.animationStyle);
  const speedScale = speedScaleFactor(cfg.speed);
  const strokeColor = inverted ? 'currentColor' : cfg.accentColor || '#7A4E2D';

  return (
    <span
      aria-hidden={!label}
      style={{ '--dhr-speed-scale': speedScale } as React.CSSProperties}
      className={`inline-flex items-center gap-2 ${className}`}
    >
      <span className="relative inline-flex items-center justify-center w-4 h-4 shrink-0">
        {presetId === 'pixel_assemble' || presetId === 'cube_transform' || presetId === 'rotating_layers' ? (
          <span
            style={{ borderColor: strokeColor }}
            className="dhr-micro-spin w-3.5 h-3.5 rounded-[3px] border-2 border-t-transparent"
          />
        ) : presetId === 'liquid_morph' || presetId === 'radial_burst' || presetId === 'portal_opening' ? (
          <>
            <span
              style={{ borderColor: strokeColor }}
              className="dhr-micro-pulse absolute inset-0 rounded-full border-[1.75px]"
            />
            <span
              style={{ backgroundColor: strokeColor }}
              className="w-1.5 h-1.5 rounded-full"
            />
          </>
        ) : presetId === 'digital_glitch' || presetId === 'hologram_scan' || presetId === 'neon_stroke' ? (
          <span className="flex items-center gap-0.5">
            <span
              style={{ backgroundColor: strokeColor }}
              className="dhr-micro-pulse w-1 h-3 rounded-full"
            />
            <span
              style={{ backgroundColor: strokeColor, animationDelay: '0.18s' }}
              className="dhr-micro-pulse w-1 h-3 rounded-full"
            />
            <span
              style={{ backgroundColor: strokeColor, animationDelay: '0.36s' }}
              className="dhr-micro-pulse w-1 h-3 rounded-full"
            />
          </span>
        ) : (
          <span
            style={{
              borderColor: `${strokeColor}35`,
              borderTopColor: strokeColor,
            }}
            className="dhr-micro-spin w-3.5 h-3.5 rounded-full border-2"
          />
        )}
      </span>
      {label && <span>{label}</span>}
    </span>
  );
};

export const CategoryGridSkeleton: React.FC = () => (
  <div
    className="grid grid-rows-2 grid-flow-col auto-cols-[80px] sm:auto-cols-[98px] gap-x-3 gap-y-3.5 overflow-hidden md:grid-rows-1 md:grid-flow-row md:grid-cols-5 lg:grid-cols-10 md:gap-3.5"
    aria-hidden="true"
  >
    {Array.from({ length: 10 }).map((_, idx) => (
      <div key={idx} className="flex flex-col items-center gap-1.5">
        <div className="w-full aspect-square rounded-2xl skeleton-shimmer border border-[var(--dhr-border)]" />
        <div className="h-3 w-14 rounded skeleton-shimmer" />
      </div>
    ))}
  </div>
);

export const ProductDetailSkeleton: React.FC = () => (
  <main className="max-w-7xl mx-auto px-3 sm:px-4 py-6 sm:py-8 space-y-6" aria-hidden="true">
    <div className="h-4 w-48 rounded skeleton-shimmer" />
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
      <div className="lg:col-span-6 space-y-3">
        <div className="aspect-[4/5] rounded-2xl skeleton-shimmer border border-[var(--dhr-border)]" />
        <div className="flex gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="w-16 h-16 rounded-xl skeleton-shimmer" />
          ))}
        </div>
      </div>
      <div className="lg:col-span-6 space-y-4">
        <div className="h-5 w-28 rounded-full skeleton-shimmer" />
        <div className="h-8 w-4/5 rounded skeleton-shimmer" />
        <div className="h-7 w-36 rounded skeleton-shimmer" />
        <div className="space-y-2 pt-2">
          <div className="h-4 w-full rounded skeleton-shimmer" />
          <div className="h-4 w-5/6 rounded skeleton-shimmer" />
          <div className="h-4 w-2/3 rounded skeleton-shimmer" />
        </div>
        <div className="grid grid-cols-2 gap-3 pt-4">
          <div className="h-12 rounded-xl skeleton-shimmer" />
          <div className="h-12 rounded-xl skeleton-shimmer" />
        </div>
      </div>
    </div>
  </main>
);

export const CartPageSkeleton: React.FC = () => (
  <main className="max-w-7xl mx-auto px-3 sm:px-4 py-6 sm:py-8 space-y-6" aria-hidden="true">
    <div className="h-7 w-52 rounded skeleton-shimmer" />
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 space-y-4">
        <div className="h-64 rounded-2xl skeleton-shimmer border border-[var(--dhr-border)]" />
        <div className="h-44 rounded-2xl skeleton-shimmer border border-[var(--dhr-border)]" />
      </div>
      <div className="lg:col-span-5">
        <div className="h-80 rounded-2xl skeleton-shimmer border border-[var(--dhr-border)]" />
      </div>
    </div>
  </main>
);

export const OrderListSkeleton: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <div className="space-y-3" aria-hidden="true">
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className="p-4 rounded-2xl bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-xl skeleton-shimmer shrink-0" />
          <div className="space-y-2 flex-1 max-w-xs">
            <div className="h-4 w-36 rounded skeleton-shimmer" />
            <div className="h-3 w-48 rounded skeleton-shimmer" />
          </div>
        </div>
        <div className="h-8 w-24 rounded-lg skeleton-shimmer shrink-0" />
      </div>
    ))}
  </div>
);
