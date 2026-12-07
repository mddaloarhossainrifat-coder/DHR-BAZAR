import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../context/StoreContext';

type RevealStyleVariant = 'inherit' | 'fade-up' | 'fade-in' | 'slide-left' | 'zoom-subtle' | 'none';

interface RevealSectionProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  durationMs?: number;
  enabled?: boolean;
  styleVariant?: RevealStyleVariant;
}

export const RevealSection: React.FC<RevealSectionProps> = ({
  children,
  className = '',
  delayMs,
  durationMs,
  enabled,
  styleVariant = 'inherit',
}) => {
  const { settings } = useStore();
  const ref = useRef<HTMLDivElement>(null);

  const animCfg = settings.animations;
  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const isGlobalEnabled = animCfg?.scrollRevealEnabled !== false;
  const isSectionEnabled = enabled !== undefined ? enabled : isGlobalEnabled;
  const effectiveStyle =
    styleVariant && styleVariant !== 'inherit'
      ? styleVariant
      : animCfg?.scrollRevealStyle || 'fade-up';

  const shouldAnimate = !prefersReduced && isSectionEnabled && effectiveStyle !== 'none';
  const [visible, setVisible] = useState(!shouldAnimate);

  useEffect(() => {
    if (!shouldAnimate) {
      setVisible(true);
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.06, rootMargin: '0px 0px -24px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldAnimate]);

  const effectiveDuration = Math.min(
    700,
    Math.max(200, Number(durationMs ?? animCfg?.scrollRevealDurationMs ?? 420))
  );
  const effectiveDelay = Math.max(0, Number(delayMs ?? animCfg?.scrollRevealDelayMs ?? 0));

  const getHiddenClasses = () => {
    switch (effectiveStyle) {
      case 'fade-in':
        return 'opacity-0';
      case 'slide-left':
        return 'opacity-0 translate-x-4';
      case 'zoom-subtle':
        return 'opacity-0 scale-[0.97]';
      case 'fade-up':
      default:
        return 'opacity-0 translate-y-3';
    }
  };

  const getVisibleClasses = () => {
    switch (effectiveStyle) {
      case 'fade-in':
        return 'opacity-100';
      case 'slide-left':
        return 'opacity-100 translate-x-0';
      case 'zoom-subtle':
        return 'opacity-100 scale-100';
      case 'fade-up':
      default:
        return 'opacity-100 translate-y-0';
    }
  };

  return (
    <div
      ref={ref}
      style={
        shouldAnimate
          ? {
              transitionDuration: `${effectiveDuration}ms`,
              transitionDelay: effectiveDelay ? `${effectiveDelay}ms` : undefined,
            }
          : undefined
      }
      className={
        shouldAnimate
          ? `dhr-reveal-section transition-[opacity,transform] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              visible ? getVisibleClasses() : getHiddenClasses()
            } ${className}`
          : `dhr-reveal-section ${className}`
      }
    >
      {children}
    </div>
  );
};

interface FadeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  wrapperClassName?: string;
}

export const FadeImage: React.FC<FadeImageProps> = ({
  className = '',
  wrapperClassName = '',
  onLoad,
  onError,
  ...rest
}) => {
  const { loadingExperience } = useStore();
  const [loaded, setLoaded] = useState(false);
  const accent = loadingExperience?.accentColor || '#7A4E2D';

  if (wrapperClassName) {
    return (
      <div className={`relative overflow-hidden ${wrapperClassName}`}>
        {!loaded && (
          <div
            aria-hidden="true"
            style={{ backgroundColor: `${accent}14` }}
            className="absolute inset-0 skeleton-shimmer pointer-events-none"
          />
        )}
        <img
          {...rest}
          onLoad={(e) => {
            setLoaded(true);
            onLoad?.(e);
          }}
          onError={(e) => {
            setLoaded(true);
            onError?.(e);
          }}
          className={`${className} transition-opacity duration-300 ease-out ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>
    );
  }

  return (
    <img
      {...rest}
      onLoad={(e) => {
        setLoaded(true);
        onLoad?.(e);
      }}
      onError={(e) => {
        setLoaded(true);
        onError?.(e);
      }}
      style={!loaded ? { backgroundColor: `${accent}12` } : undefined}
      className={`${className} transition-opacity duration-300 ease-out ${
        loaded ? 'opacity-100' : 'opacity-0 skeleton-shimmer'
      }`}
    />
  );
};

export const ProductGridSkeleton: React.FC<{ count?: number }> = ({ count = 8 }) => {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 md:gap-5" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl overflow-hidden"
        >
          <div className="aspect-[4/3] skeleton-shimmer" />
          <div className="p-3.5 md:p-4 space-y-2.5">
            <div className="h-3 w-2/3 rounded skeleton-shimmer" />
            <div className="h-4 w-5/6 rounded skeleton-shimmer" />
            <div className="flex items-center justify-between pt-1">
              <div className="h-4 w-16 rounded skeleton-shimmer" />
              <div className="h-8 w-20 rounded-lg skeleton-shimmer" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export const HeroSkeleton: React.FC = () => (
  <div
    className="w-full h-[200px] sm:h-[280px] md:h-[360px] lg:h-[400px] rounded-2xl skeleton-shimmer border border-[var(--dhr-border)]"
    aria-hidden="true"
  />
);
