import React, { useEffect, useRef, useState } from 'react';

interface RevealSectionProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}

export const RevealSection: React.FC<RevealSectionProps> = ({
  children,
  className = '',
  delayMs = 0,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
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
  }, []);

  return (
    <div
      ref={ref}
      style={delayMs ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
      } ${className}`}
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
  wrapperClassName,
  onLoad,
  onError,
  ...rest
}) => {
  const [loaded, setLoaded] = useState(false);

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
      className={`${className} transition-opacity duration-300 ease-out ${
        loaded ? 'opacity-100' : 'opacity-0'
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
