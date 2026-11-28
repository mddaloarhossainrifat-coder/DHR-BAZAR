import React, { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { WhatsAppLottieAnim } from './Animations';

export const WhatsAppButton: React.FC = () => {
  const { settings, lang, currentPath } = useStore();
  const [pulseKey, setPulseKey] = useState(0);
  const raw = (settings.contact.whatsapp || '').replace(/[^0-9]/g, '');
  const fullNumber = raw ? (raw.startsWith('88') ? raw : `88${raw}`) : '';

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPulseKey((k) => k + 1);
    }, 7000);
    return () => window.clearInterval(timer);
  }, []);

  if (!fullNumber) return null;

  const prefilled =
    lang === 'bn'
      ? `হ্যালো ডিএইচআর বাজার, আমি একটি অর্ডার/পণ্য সম্পর্কে জানতে চাই। (${currentPath})`
      : `Hello DHR Bazar, I need assistance with an order or product. (${currentPath})`;

  const href = `https://wa.me/${fullNumber}?text=${encodeURIComponent(prefilled)}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Contact DHR Bazar on WhatsApp"
      onMouseEnter={() => setPulseKey((k) => k + 1)}
      className="fixed z-30 right-4 md:right-6 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-6 w-11 h-11 md:w-12 md:h-12 rounded-full bg-gradient-to-b from-[#2CE273] to-[#1EB854] text-white shadow-[0_8px_22px_rgba(37,211,102,0.36)] ring-1 ring-white/40 flex items-center justify-center animate-float-gentle hover:scale-105 active:scale-95 transition-transform"
    >
      <WhatsAppLottieAnim
        className="w-7 h-7 drop-shadow-xs"
        inverted
        autoplay
        playOnClick={false}
        triggerKey={pulseKey}
        label="WhatsApp"
      />
    </a>
  );
};
