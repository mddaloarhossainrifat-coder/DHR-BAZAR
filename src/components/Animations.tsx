import React, { useEffect, useRef, useState } from 'react';
import lottie, { AnimationItem } from 'lottie-web';
import { Check, CheckCircle2, MessageCircle, Package, PackageX, RotateCcw, Search, ShoppingBag, ShoppingCart, Truck, X } from 'lucide-react';
import { Language, OrderStatus, TrackingIconKey } from '../types';
import { STATUS_LABELS } from '../i18n/translations';
import { DEFAULT_TRACKING_STATUSES } from '../data/initialData';
import { TrackingStepIcon } from './TrackingIcon';
import { useStore } from '../context/StoreContext';
import boxOpenData from '../assets/animations/box-open.json';
import boxDelData from '../assets/animations/box-del.json';
import cartData from '../assets/animations/cart.json';
import bagArrowData from '../assets/animations/bag-arrow.json';
import checkboxData from '../assets/animations/checkbox.json';
import searchData from '../assets/animations/search.json';
import whatsappData from '../assets/animations/whatsapp.json';

interface LottiePath {
  v?: number[][];
  i?: number[][];
  o?: number[][];
  c?: boolean;
}

interface LottieKeyframe {
  s?: LottiePath[];
  e?: LottiePath[];
}

function normalizeLottiePath(path: LottiePath | undefined | null): void {
  if (!path || !Array.isArray(path.v)) return;
  const targetLen = path.v.length;
  if (!Array.isArray(path.i)) path.i = [];
  if (!Array.isArray(path.o)) path.o = [];

  while (path.i.length < targetLen) path.i.push([0, 0]);
  while (path.o.length < targetLen) path.o.push([0, 0]);
  if (path.i.length > targetLen) path.i.length = targetLen;
  if (path.o.length > targetLen) path.o.length = targetLen;

  for (let idx = 0; idx < targetLen; idx += 1) {
    if (!Array.isArray(path.i[idx]) || path.i[idx].length < 2) path.i[idx] = [0, 0];
    if (!Array.isArray(path.o[idx]) || path.o[idx].length < 2) path.o[idx] = [0, 0];
  }
}

function normalizeShapeProperty(prop: { a?: number; k?: unknown } | undefined | null): void {
  if (!prop || !prop.k) return;
  if (Array.isArray(prop.k)) {
    for (const kf of prop.k as LottieKeyframe[]) {
      if (Array.isArray(kf?.s)) {
        kf.s.forEach((p) => normalizeLottiePath(p));
      }
      if (Array.isArray(kf?.e)) {
        kf.e.forEach((p) => normalizeLottiePath(p));
      }
    }
  } else if (typeof prop.k === 'object') {
    normalizeLottiePath(prop.k as LottiePath);
  }
}

function normalizeShapeItems(items: Array<Record<string, unknown>> | undefined): void {
  if (!Array.isArray(items)) return;
  for (const item of items) {
    if (item?.ty === 'sh') {
      normalizeShapeProperty(item.ks as { a?: number; k?: unknown } | undefined);
    } else if (item?.ty === 'gr' && Array.isArray(item.it)) {
      normalizeShapeItems(item.it as Array<Record<string, unknown>>);
    }
  }
}

function normalizeLayers(layers: Array<Record<string, unknown>> | undefined): void {
  if (!Array.isArray(layers)) return;
  for (const layer of layers) {
    if (Array.isArray(layer.shapes)) {
      normalizeShapeItems(layer.shapes as Array<Record<string, unknown>>);
    }
    if (Array.isArray(layer.masksProperties)) {
      for (const mask of layer.masksProperties as Array<Record<string, unknown>>) {
        normalizeShapeProperty(mask?.pt as { a?: number; k?: unknown } | undefined);
      }
    }
  }
}

export function createNormalizedLottieData(raw: unknown): Record<string, unknown> {
  const cloned = JSON.parse(JSON.stringify(raw)) as Record<string, unknown>;
  normalizeLayers(cloned.layers as Array<Record<string, unknown>> | undefined);
  if (Array.isArray(cloned.assets)) {
    for (const asset of cloned.assets as Array<Record<string, unknown>>) {
      normalizeLayers(asset?.layers as Array<Record<string, unknown>> | undefined);
    }
  }
  return cloned;
}

export interface LottieIconProps {
  className?: string;
  loop?: boolean;
  autoplay?: boolean;
  playOnClick?: boolean;
  triggerKey?: number;
  forcePlay?: boolean;
  inverted?: boolean;
  holdLastFrame?: boolean;
  restFrame?: number;
  stopFrame?: number;
  label?: string;
}

export const LottieInteractive: React.FC<
  LottieIconProps & {
    animationData: unknown;
    enabled?: boolean;
    fallbackIcon?: React.ReactNode;
  }
> = ({
  animationData,
  className = 'w-12 h-12',
  loop = false,
  autoplay = false,
  playOnClick = true,
  triggerKey = 0,
  forcePlay = false,
  inverted = false,
  holdLastFrame = false,
  restFrame = 0,
  stopFrame,
  enabled = true,
  label = 'Interactive icon',
  fallbackIcon,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const animRef = useRef<AnimationItem | null>(null);
  const isPlayingRef = useRef(false);
  const [hasError, setHasError] = useState(false);
  const allowMotion = forcePlay || enabled;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let anim: AnimationItem | null = null;
    try {
      el.innerHTML = '';
      anim = lottie.loadAnimation({
        container: el,
        renderer: 'svg',
        loop: allowMotion ? loop : false,
        autoplay: allowMotion ? autoplay : false,
        animationData: createNormalizedLottieData(animationData),
        rendererSettings: {
          preserveAspectRatio: 'xMidYMid meet',
        },
      });
      animRef.current = anim;
      setHasError(false);

      if (!allowMotion || !autoplay) {
        isPlayingRef.current = false;
        anim.goToAndStop(restFrame, true);
      } else {
        isPlayingRef.current = true;
      }

      if (stopFrame !== undefined && !loop) {
        anim.addEventListener('enterFrame', () => {
          if (isPlayingRef.current && anim && anim.currentFrame >= stopFrame) {
            isPlayingRef.current = false;
            anim.goToAndStop(stopFrame, true);
          }
        });
      }

      if (!loop && !holdLastFrame) {
        anim.addEventListener('complete', () => {
          isPlayingRef.current = false;
          anim?.goToAndStop(restFrame, true);
        });
      }
    } catch (err) {
      console.error(`Failed to load Lottie animation (${label}):`, err);
      setHasError(true);
    }

    return () => {
      if (anim) {
        anim.destroy();
      }
      animRef.current = null;
      isPlayingRef.current = false;
    };
  }, [animationData, allowMotion, autoplay, holdLastFrame, label, loop, restFrame, stopFrame]);

  useEffect(() => {
    if (triggerKey > 0 && allowMotion && animRef.current) {
      isPlayingRef.current = true;
      animRef.current.goToAndPlay(0, true);
    }
  }, [triggerKey, allowMotion]);

  const handleClick = () => {
    if (playOnClick && allowMotion && animRef.current) {
      isPlayingRef.current = true;
      animRef.current.goToAndPlay(0, true);
    }
  };

  if (hasError) {
    return (
      <div
        role="img"
        aria-label={label}
        className={`inline-flex items-center justify-center shrink-0 ${
          inverted ? 'text-white' : 'text-[var(--dhr-accent)]'
        } ${className}`}
      >
        {fallbackIcon || <Package className="w-2/3 h-2/3" />}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onClick={handleClick}
      role="img"
      aria-label={label}
      className={`inline-flex items-center justify-center shrink-0 [&>svg]:w-full [&>svg]:h-full ${
        playOnClick ? 'cursor-pointer select-none' : ''
      } ${inverted ? 'brightness-0 invert' : ''} ${className}`}
    />
  );
};

export const BoxOpenAnim: React.FC<LottieIconProps> = ({
  className = 'w-12 h-12',
  loop = false,
  autoplay = false,
  playOnClick = true,
  triggerKey = 0,
  forcePlay = false,
  inverted = false,
  label = 'Order parcel box icon',
}) => {
  const { settings } = useStore();
  return (
    <LottieInteractive
      animationData={boxOpenData}
      className={className}
      loop={loop}
      autoplay={autoplay}
      playOnClick={playOnClick}
      triggerKey={triggerKey}
      forcePlay={forcePlay}
      inverted={inverted}
      enabled={settings.animations.orderProgressEnabled}
      label={label}
      fallbackIcon={<Package className="w-2/3 h-2/3" />}
    />
  );
};

export const BoxDelAnim: React.FC<LottieIconProps> = ({
  className = 'w-12 h-12',
  loop = false,
  autoplay = false,
  playOnClick = true,
  triggerKey = 0,
  forcePlay = false,
  inverted = false,
  label = 'Cancelled or delete parcel box icon',
}) => {
  const { settings } = useStore();
  return (
    <LottieInteractive
      animationData={boxDelData}
      className={className}
      loop={loop}
      autoplay={autoplay}
      playOnClick={playOnClick}
      triggerKey={triggerKey}
      forcePlay={forcePlay}
      inverted={inverted}
      enabled={settings.animations.orderProgressEnabled}
      label={label}
      fallbackIcon={<PackageX className="w-2/3 h-2/3" />}
    />
  );
};

export const CartLottieAnim: React.FC<LottieIconProps> = ({
  className = 'w-6 h-6',
  loop = false,
  autoplay = false,
  playOnClick = true,
  triggerKey = 0,
  forcePlay = false,
  inverted = false,
  label = 'Shopping cart icon',
}) => {
  const { settings } = useStore();
  return (
    <LottieInteractive
      animationData={cartData}
      className={className}
      loop={loop}
      autoplay={autoplay}
      playOnClick={playOnClick}
      triggerKey={triggerKey}
      forcePlay={forcePlay}
      inverted={inverted}
      enabled={settings.animations.shoppingBagEnabled}
      label={label}
      fallbackIcon={<ShoppingCart className="w-2/3 h-2/3" />}
    />
  );
};

export const BagArrowAnim: React.FC<LottieIconProps> = ({
  className = 'w-6 h-6',
  loop = false,
  autoplay = false,
  playOnClick = true,
  triggerKey = 0,
  forcePlay = false,
  inverted = false,
  label = 'Shopping bag icon',
}) => {
  const { settings } = useStore();
  return (
    <LottieInteractive
      animationData={bagArrowData}
      className={className}
      loop={loop}
      autoplay={autoplay}
      playOnClick={playOnClick}
      triggerKey={triggerKey}
      forcePlay={forcePlay}
      inverted={inverted}
      enabled={settings.animations.shoppingBagEnabled}
      label={label}
      fallbackIcon={<ShoppingBag className="w-2/3 h-2/3" />}
    />
  );
};

export const CheckboxAnim: React.FC<LottieIconProps> = ({
  className = 'w-6 h-6',
  loop = false,
  autoplay = false,
  playOnClick = true,
  triggerKey = 0,
  forcePlay = false,
  inverted = false,
  restFrame = 65,
  stopFrame = 65,
  label = 'Confirmed checkmark icon',
}) => {
  const { settings } = useStore();
  return (
    <LottieInteractive
      animationData={checkboxData}
      className={className}
      loop={loop}
      autoplay={autoplay}
      playOnClick={playOnClick}
      triggerKey={triggerKey}
      forcePlay={forcePlay}
      inverted={inverted}
      restFrame={restFrame}
      stopFrame={stopFrame}
      enabled={settings.animations.orderSuccessEnabled}
      label={label}
      fallbackIcon={<CheckCircle2 className="w-2/3 h-2/3" />}
    />
  );
};

export const SearchLottieAnim: React.FC<LottieIconProps> = ({
  className = 'w-5 h-5',
  loop = false,
  autoplay = false,
  playOnClick = true,
  triggerKey = 0,
  forcePlay = false,
  inverted = false,
  label = 'Search icon',
}) => {
  const { settings } = useStore();
  return (
    <LottieInteractive
      animationData={searchData}
      className={className}
      loop={loop}
      autoplay={autoplay}
      playOnClick={playOnClick}
      triggerKey={triggerKey}
      forcePlay={forcePlay}
      inverted={inverted}
      enabled={settings.animations.searchFeedbackEnabled}
      label={label}
      fallbackIcon={<Search className="w-2/3 h-2/3" />}
    />
  );
};

export const WhatsAppLottieAnim: React.FC<LottieIconProps> = ({
  className = 'w-6 h-6',
  loop = false,
  autoplay = false,
  playOnClick = true,
  triggerKey = 0,
  forcePlay = false,
  inverted = false,
  restFrame = 80,
  stopFrame = 85,
  label = 'WhatsApp icon',
}) => {
  return (
    <LottieInteractive
      animationData={whatsappData}
      className={className}
      loop={loop}
      autoplay={autoplay}
      playOnClick={playOnClick}
      triggerKey={triggerKey}
      forcePlay={forcePlay}
      inverted={inverted}
      restFrame={restFrame}
      stopFrame={stopFrame}
      enabled={true}
      label={label}
      fallbackIcon={<MessageCircle className="w-2/3 h-2/3" />}
    />
  );
};

export const SearchStateIcon: React.FC<{
  state: 'idle' | 'found' | 'not_found';
  className?: string;
  triggerKey?: number;
}> = ({ state, className = 'w-5 h-5', triggerKey = 0 }) => {
  const { settings } = useStore();
  if (!settings.animations.searchFeedbackEnabled) {
    return <Search className={className} />;
  }
  if (state === 'found') {
    return (
      <span className="inline-flex items-center justify-center text-emerald-700 animate-pop-in">
        <Check className={className} strokeWidth={2.5} />
      </span>
    );
  }
  if (state === 'not_found') {
    return (
      <span className="inline-flex items-center justify-center text-red-600 animate-pop-in">
        <X className={className} strokeWidth={2.5} />
      </span>
    );
  }
  return (
    <SearchLottieAnim
      className={className}
      triggerKey={triggerKey}
      playOnClick={false}
      label="Search"
    />
  );
};

export const ShoppingBagAnim: React.FC<{ bounceKey?: number; count: number }> = ({
  bounceKey = 0,
  count,
}) => {
  return (
    <span className="relative inline-flex items-center justify-center">
      <BagArrowAnim
        className="w-6 h-6"
        triggerKey={bounceKey}
        playOnClick={false}
        label="Shopping bag"
      />
      {count > 0 && (
        <span className="absolute -top-1.5 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-[10px] font-semibold flex items-center justify-center tabular-nums">
          {count}
        </span>
      )}
    </span>
  );
};

export const DeliveryTruckAnim: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { settings } = useStore();
  if (!settings.animations.deliveryTruckEnabled) return null;

  return (
    <div className={`inline-flex flex-col items-center ${className}`}>
      <svg
        viewBox="0 0 160 64"
        className="w-40 h-16 animate-truck-drive text-[var(--dhr-accent)]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Delivery Truck Animation"
      >
        <line x1="8" y1="54" x2="152" y2="54" stroke="currentColor" strokeOpacity="0.22" strokeWidth="2" strokeLinecap="round" />
        <line x1="12" y1="30" x2="30" y2="30" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />
        <line x1="6" y1="38" x2="24" y2="38" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" strokeLinecap="round" />
        <rect x="34" y="14" width="66" height="32" rx="4" fill="var(--dhr-surface)" stroke="currentColor" strokeWidth="2" />
        <path d="M100 22H122L134 34V46H100V22Z" fill="var(--dhr-card)" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <path d="M106 26H119L127 34H106V26Z" fill="currentColor" fillOpacity="0.16" />
        <g className="dhr-anim-truck-wheel">
          <circle cx="52" cy="48" r="6" fill="var(--dhr-canvas)" stroke="currentColor" strokeWidth="2.5" />
          <line x1="52" y1="43" x2="52" y2="53" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="47" y1="48" x2="57" y2="48" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </g>
        <g className="dhr-anim-truck-wheel">
          <circle cx="118" cy="48" r="6" fill="var(--dhr-canvas)" stroke="currentColor" strokeWidth="2.5" />
          <line x1="118" y1="43" x2="118" y2="53" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="113" y1="48" x2="123" y2="48" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </g>
        <text x="48" y="34" fill="currentColor" fontSize="9" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
          DHR BAZAR
        </text>
      </svg>
    </div>
  );
};

export const OrderDeliveredAnim: React.FC<{ label: string }> = ({ label }) => {
  return (
    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3.5 animate-pop-in">
      <div className="w-12 h-12 rounded-xl bg-white border border-emerald-200 flex items-center justify-center shrink-0">
        <CheckboxAnim className="w-9 h-9" triggerKey={1} label={label} />
      </div>
      <div>
        <p className="text-sm font-semibold text-emerald-900">{label}</p>
      </div>
    </div>
  );
};

export const OrderProgressTrack: React.FC<{
  status: OrderStatus;
  lang: Language;
  customLabelEn?: string;
  customLabelBn?: string;
  iconKey?: TrackingIconKey;
}> = ({ status, lang, customLabelEn, customLabelBn, iconKey }) => {
  const { settings } = useStore();
  if (status === 'Cancelled') {
    return (
      <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-center gap-3.5 text-sm font-medium text-red-800">
        <div className="w-12 h-12 rounded-xl bg-white border border-red-200 flex items-center justify-center shrink-0">
          <BoxDelAnim className="w-10 h-10" triggerKey={1} label={STATUS_LABELS.Cancelled[lang]} />
        </div>
        <div className="space-y-0.5">
          <div className="font-semibold text-red-900">{STATUS_LABELS.Cancelled[lang]}</div>
          <p className="text-xs text-red-700">
            {lang === 'bn'
              ? 'এই পার্সেল অর্ডারটি বাতিল করা হয়েছে।'
              : 'This parcel order has been cancelled.'}
          </p>
        </div>
      </div>
    );
  }

  if (status === 'Returned') {
    return (
      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-3.5 text-sm font-medium text-amber-900">
        <div className="w-12 h-12 rounded-xl bg-white border border-amber-200 flex items-center justify-center shrink-0">
          <RotateCcw className="w-6 h-6 text-amber-700" />
        </div>
        <div className="space-y-0.5">
          <div className="font-semibold">{STATUS_LABELS.Returned[lang]}</div>
          <p className="text-xs text-amber-800">
            {lang === 'bn'
              ? 'এই পার্সেলটি রিটার্ন হিসেবে প্রসেস করা হয়েছে।'
              : 'This parcel has been marked as returned.'}
          </p>
        </div>
      </div>
    );
  }

  const baseSteps = (
    settings.trackingStatuses?.length
      ? settings.trackingStatuses
      : DEFAULT_TRACKING_STATUSES
  )
    .filter((s) => s.isActive && s.key !== 'Cancelled' && s.key !== 'Returned')
    .sort((a, b) => a.order - b.order);

  const steps = baseSteps.some((s) => s.key === status)
    ? baseSteps
    : [
        ...baseSteps,
        {
          id: 'custom-active',
          key: status,
          labelEn: customLabelEn || status,
          labelBn: customLabelBn || STATUS_LABELS[status]?.bn || status,
          iconKey: iconKey || ('truck' as TrackingIconKey),
          order: baseSteps.length + 1,
          isActive: true,
        },
      ];

  const foundIdx = steps.findIndex((s) => s.key === status);
  const activeIdx = foundIdx >= 0 ? foundIdx : 0;
  const pct =
    steps.length > 1 ? Math.round((activeIdx / (steps.length - 1)) * 100) : 100;

  return (
    <div className="space-y-4">
      {/* Animated Delivery Vehicle Progress Bar */}
      <div className="relative pt-7 pb-1">
        <div
          className={`absolute top-0 flex items-center justify-center w-8 h-8 rounded-full bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] shadow-md ring-2 ring-[var(--dhr-canvas)] ${
            settings.animations.orderProgressEnabled ? 'transition-all duration-700 ease-out' : ''
          }`}
          style={{
            left: `clamp(0px, calc(${pct}% - 16px), calc(100% - 32px))`,
          }}
          aria-hidden="true"
        >
          <Truck className="w-4 h-4 dhr-icon dhr-icon-truck" />
        </div>
        <div className="relative h-2.5 rounded-full bg-[var(--dhr-surface)] overflow-hidden border border-[var(--dhr-border)]">
          <div
            className={`h-full rounded-full bg-[var(--dhr-accent)] ${
              settings.animations.orderProgressEnabled ? 'transition-all duration-700 ease-out' : ''
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div
        className="grid gap-2"
        style={{
          gridTemplateColumns: `repeat(auto-fit, minmax(120px, 1fr))`,
        }}
      >
        {steps.map((step, idx) => {
          const done = idx <= activeIdx;
          const isCurrent = idx === activeIdx;
          const stepIcon = isCurrent && iconKey ? iconKey : step.iconKey;
          return (
            <div
              key={step.id || step.key}
              className={`p-2.5 rounded-xl border text-left transition-colors ${
                isCurrent
                  ? 'border-[var(--dhr-accent)] bg-[var(--dhr-surface)] shadow-xs'
                  : done
                  ? 'border-black/10 bg-[var(--dhr-card)]'
                  : 'border-black/5 bg-transparent opacity-60'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 mb-1">
                <span
                  className={`w-6 h-6 rounded-full text-[11px] font-semibold flex items-center justify-center tabular-nums ${
                    done
                      ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)]'
                      : 'bg-black/10 text-[var(--dhr-muted)]'
                  }`}
                >
                  <TrackingStepIcon iconKey={stepIcon} className="w-3.5 h-3.5" />
                </span>
                {done && (
                  <span className="text-[10px] font-bold text-[var(--dhr-accent)]">
                    {isCurrent ? (lang === 'bn' ? 'বর্তমান' : 'Active') : '✓'}
                  </span>
                )}
              </div>
              <p className="text-xs font-medium leading-snug text-[var(--dhr-ink)]">
                {isCurrent && (customLabelEn || customLabelBn)
                  ? lang === 'bn'
                    ? customLabelBn || step.labelBn
                    : customLabelEn || step.labelEn
                  : lang === 'bn'
                  ? step.labelBn
                  : step.labelEn}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
