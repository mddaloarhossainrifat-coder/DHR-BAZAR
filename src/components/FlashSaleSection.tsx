import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Clock, Zap } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { ProductCard } from './ProductCard';

interface TimeLeft {
  days: number;
  hours: number;
  mins: number;
  secs: number;
  expired: boolean;
}

function calcTimeLeft(endIso?: string): TimeLeft {
  if (!endIso) return { days: 0, hours: 0, mins: 0, secs: 0, expired: false };
  const target = Date.parse(endIso);
  if (Number.isNaN(target)) return { days: 0, hours: 0, mins: 0, secs: 0, expired: false };
  const diff = target - Date.now();
  if (diff <= 0) return { days: 0, hours: 0, mins: 0, secs: 0, expired: true };
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return { days, hours, mins, secs, expired: false };
}

export const FlashSaleSection: React.FC = () => {
  const { settings, products, lang, navigate } = useStore();
  const t = useT(lang);
  const fs = settings.flashSale;

  const [timeLeft, setTimeLeft] = useState<TimeLeft>(() => calcTimeLeft(fs?.endAt));

  useEffect(() => {
    setTimeLeft(calcTimeLeft(fs?.endAt));
    if (!fs?.enabled || !fs?.endAt) return;
    const timer = window.setInterval(() => {
      setTimeLeft(calcTimeLeft(fs.endAt));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [fs?.enabled, fs?.endAt]);

  const saleProducts = useMemo(() => {
    if (!fs) return [];
    const published = products.filter((p) => p.isPublished);
    if (fs.productIds?.length) {
      const selected = fs.productIds
        .map((id) => published.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p));
      if (selected.length > 0) return selected.slice(0, 8);
    }
    return published.filter((p) => p.isSpecialOffer || (p.discountPrice && p.discountPrice < p.price)).slice(0, 4);
  }, [fs, products]);

  if (!fs || !fs.enabled) return null;

  const now = Date.now();
  if (fs.startAt) {
    const startMs = Date.parse(fs.startAt);
    if (!Number.isNaN(startMs) && now < startMs) return null;
  }
  if (timeLeft.expired || saleProducts.length === 0) return null;

  const title = (lang === 'bn' ? fs.campaignNameBn : fs.campaignNameEn) || fs.campaignNameEn;
  const subtitle = (lang === 'bn' ? fs.subtitleBn : fs.subtitleEn) || '';
  const badge = (lang === 'bn' ? fs.discountBadgeBn : fs.discountBadgeEn) || `${fs.discountPercent}% OFF`;

  return (
    <section data-dhr-size-target="flashSale" className="w-full">
      <div
        style={{
          backgroundColor: fs.bannerColor || '#7A4E2D',
          color: fs.textColor || '#FFFDF8',
        }}
        className="rounded-3xl p-4 sm:p-6 shadow-sm space-y-5"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wide opacity-90">
              <Zap className="w-4 h-4" />
              <span>{badge}</span>
              {fs.discountPercent > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{fs.discountPercent}% OFF</span>
                </>
              )}
            </div>
            <h2 className="font-display text-xl sm:text-2xl md:text-3xl font-bold leading-tight">
              {title}
            </h2>
            {subtitle && <p className="text-xs sm:text-sm opacity-85">{subtitle}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {fs.endAt && (
              <div className="flex items-center gap-2 bg-black/20 backdrop-blur-xs rounded-2xl px-3.5 py-2 border border-white/15">
                <Clock className="w-4 h-4 opacity-80 shrink-0" />
                <span className="text-[11px] font-medium opacity-85">{t.flashSale.endsIn}</span>
                <div className="flex items-center gap-1 font-mono-tabular text-sm font-bold tabular-nums">
                  {timeLeft.days > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-white/15">
                      {timeLeft.days}{t.flashSale.days}
                    </span>
                  )}
                  <span className="px-1.5 py-0.5 rounded-md bg-white/15">
                    {String(timeLeft.hours).padStart(2, '0')}{t.flashSale.hours}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-white/15">
                    {String(timeLeft.mins).padStart(2, '0')}{t.flashSale.mins}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-white/15">
                    {String(timeLeft.secs).padStart(2, '0')}{t.flashSale.secs}
                  </span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => navigate('/shop?filter=offers')}
              className="min-h-[40px] px-4 rounded-xl bg-white text-[#1F1A16] hover:bg-white/90 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <span>{t.flashSale.viewDeal}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div
          data-dhr-size-grid="flashSale"
          className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4"
        >
          {saleProducts.slice(0, 4).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
};
