import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { Order } from '../types';

interface OrderSuccessOverlayProps {
  order: Order;
  lang: 'en' | 'bn';
  onTrack: () => void;
  onClose: () => void;
}

export const OrderSuccessOverlay: React.FC<OrderSuccessOverlayProps> = ({
  order,
  lang,
  onTrack,
  onClose,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4 dhr-overlay-fade"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dhr-order-success-title"
    >
      <div className="relative w-full max-w-md rounded-3xl bg-white border border-[#1F1A16]/12 shadow-2xl p-6 sm:p-7 text-center space-y-5 dhr-overlay-card">
        <button
          type="button"
          onClick={onClose}
          aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#F5EFE6] hover:bg-[#EAE0D0] text-[#1F1A16] flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Lightweight 2D Cartoon SVG Animation Stage */}
        <div
          className="relative w-full h-44 sm:h-48 rounded-2xl bg-gradient-to-b from-[#FAF6EE] to-[#F3EBDD] border border-[#1F1A16]/10 overflow-hidden select-none"
          aria-hidden="true"
        >
          {/* Subtle sky clouds */}
          <svg
            viewBox="0 0 360 180"
            className="w-full h-full block"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Soft background hills / horizon */}
            <path
              d="M0 144 Q90 132 180 144 T360 144 L360 180 L0 180 Z"
              fill="#EADFCB"
            />
            {/* Road base */}
            <rect x="0" y="146" width="360" height="34" fill="#E4D7C1" />
            <line
              x1="12"
              y1="163"
              x2="348"
              y2="163"
              stroke="#C8B79E"
              strokeWidth="2.5"
              strokeDasharray="10 10"
              strokeLinecap="round"
            />

            {/* Soft clouds */}
            <g opacity="0.75">
              <path
                d="M44 42 C44 36 50 32 56 34 C59 27 69 27 72 34 C78 33 83 37 83 42 Z"
                fill="#FFFFFF"
              />
              <path
                d="M262 34 C262 29 267 26 272 28 C275 22 284 22 286 28 C291 27 296 30 296 34 Z"
                fill="#FFFFFF"
              />
            </g>

            {/* Parcel Box on Loading Pad (arcs into van cargo bed) */}
            <g className="dhr-parcel-box">
              <g transform="translate(212, 108)">
                {/* Shadow */}
                <ellipse cx="18" cy="36" rx="16" ry="3.5" fill="#1F1A16" opacity="0.14" />
                {/* Cardboard body */}
                <rect
                  x="2"
                  y="4"
                  width="32"
                  height="30"
                  rx="4"
                  fill="#D7A46E"
                  stroke="#1F1A16"
                  strokeWidth="2.2"
                />
                {/* Top tape & flap */}
                <path
                  d="M2 12 L34 12"
                  stroke="#1F1A16"
                  strokeWidth="1.8"
                  opacity="0.35"
                />
                <rect
                  x="13"
                  y="4"
                  width="10"
                  height="12"
                  rx="1"
                  fill="#F5E4CA"
                  stroke="#1F1A16"
                  strokeWidth="1.5"
                />
                {/* Tiny DHR label */}
                <rect x="7" y="21" width="12" height="7" rx="1.5" fill="#FFFDF8" />
                <line
                  x1="9.5"
                  y1="24.5"
                  x2="16.5"
                  y2="24.5"
                  stroke="#7A4E2D"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </g>
            </g>

            {/* Delivery Pickup Van (drives in from left, pauses, drives out right) */}
            <g className="dhr-pickup-van">
              <g transform="translate(96, 66)">
                {/* Ground shadow */}
                <ellipse cx="82" cy="80" rx="68" ry="6" fill="#1F1A16" opacity="0.14" />

                {/* Loaded Parcel inside rear cargo bay (appears right after box drops in) */}
                <g className="dhr-loaded-parcel" transform="translate(18, 28)">
                  <rect
                    x="0"
                    y="0"
                    width="30"
                    height="26"
                    rx="3.5"
                    fill="#D7A46E"
                    stroke="#1F1A16"
                    strokeWidth="2"
                  />
                  <rect
                    x="10"
                    y="0"
                    width="10"
                    height="10"
                    rx="1"
                    fill="#F5E4CA"
                    stroke="#1F1A16"
                    strokeWidth="1.4"
                  />
                </g>

                {/* Open rear pickup cargo bed */}
                <path
                  d="M10 42 L86 42 L86 68 L10 68 C7 68 5 66 5 63 L5 47 C5 44 7 42 10 42 Z"
                  fill="#FFFFFF"
                  stroke="#1F1A16"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                {/* Accent stripe on pickup bed */}
                <rect x="8" y="53" width="76" height="6" rx="2" fill="#7A4E2D" />

                {/* Van Cab */}
                <path
                  d="M84 16 L118 16 C126 16 132 22 136 33 L146 39 C150 41 153 45 153 50 L153 64 C153 66.5 151 68 148 68 L84 68 Z"
                  fill="#FFFDF8"
                  stroke="#1F1A16"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />

                {/* Cab Window */}
                <path
                  d="M92 22 L117 22 C122 22 126 26 129 34 L132 39 L92 39 Z"
                  fill="#CFE7F5"
                  stroke="#1F1A16"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {/* Window shine */}
                <path
                  d="M98 26 L108 26 L102 35 L96 35 Z"
                  fill="#FFFFFF"
                  opacity="0.7"
                />

                {/* Accent door stripe & handle */}
                <rect x="88" y="53" width="60" height="6" rx="2" fill="#7A4E2D" />
                <line
                  x1="96"
                  y1="46"
                  x2="104"
                  y2="46"
                  stroke="#1F1A16"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />

                {/* Headlight & Bumper */}
                <rect
                  x="146"
                  y="49"
                  width="6"
                  height="8"
                  rx="2"
                  fill="#FBBF24"
                  stroke="#1F1A16"
                  strokeWidth="1.6"
                />
                <rect
                  x="1"
                  y="63"
                  width="12"
                  height="6"
                  rx="2"
                  fill="#E5DCCB"
                  stroke="#1F1A16"
                  strokeWidth="1.8"
                />
                <rect
                  x="144"
                  y="63"
                  width="12"
                  height="6"
                  rx="2"
                  fill="#E5DCCB"
                  stroke="#1F1A16"
                  strokeWidth="1.8"
                />

                {/* Rear Wheel */}
                <g transform="translate(36, 69)">
                  <circle cx="0" cy="0" r="13.5" fill="#2A2420" stroke="#1F1A16" strokeWidth="2.2" />
                  <circle cx="0" cy="0" r="6.5" fill="#EDE6DA" />
                  <g className="dhr-wheel-spin">
                    <line x1="-4.5" y1="0" x2="4.5" y2="0" stroke="#7A4E2D" strokeWidth="1.8" strokeLinecap="round" />
                    <line x1="0" y1="-4.5" x2="0" y2="4.5" stroke="#7A4E2D" strokeWidth="1.8" strokeLinecap="round" />
                  </g>
                </g>

                {/* Front Wheel */}
                <g transform="translate(124, 69)">
                  <circle cx="0" cy="0" r="13.5" fill="#2A2420" stroke="#1F1A16" strokeWidth="2.2" />
                  <circle cx="0" cy="0" r="6.5" fill="#EDE6DA" />
                  <g className="dhr-wheel-spin">
                    <line x1="-4.5" y1="0" x2="4.5" y2="0" stroke="#7A4E2D" strokeWidth="1.8" strokeLinecap="round" />
                    <line x1="0" y1="-4.5" x2="0" y2="4.5" stroke="#7A4E2D" strokeWidth="1.8" strokeLinecap="round" />
                  </g>
                </g>
              </g>
            </g>

            {/* Final Settled Green Checkmark Badge */}
            <g className="dhr-final-check">
              <g transform="translate(180, 86)">
                <circle cx="0" cy="0" r="34" fill="#D1FAE5" />
                <circle
                  cx="0"
                  cy="0"
                  r="26"
                  fill="#10B981"
                  stroke="#059669"
                  strokeWidth="2"
                />
                <path
                  d="M-11 1 L-3 9 L12 -8"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="dhr-final-check-path"
                />
              </g>
            </g>
          </svg>
        </div>

        {/* Bengali Success Message */}
        <div className="space-y-2 dhr-success-copy">
          <h2
            id="dhr-order-success-title"
            className="font-display text-xl sm:text-2xl font-bold text-[#1F1A16] leading-snug"
          >
            আপনার অর্ডারটি সফলভাবে গ্রহণ করা হয়েছে!
          </h2>
          <p className="text-sm text-[#6B5E52] leading-relaxed">
            আপনার অর্ডারের সর্বশেষ আপডেট ট্র্যাকিং পেজে দেখতে পারবেন।
          </p>
          <p className="text-xs font-mono-tabular text-[#7A4E2D] font-semibold pt-0.5">
            Tracking ID: {order.trackingId}
          </p>
        </div>

        {/* Primary CTA + Secondary Receipt Dismiss */}
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={onTrack}
            className="w-full h-12 rounded-2xl bg-[#7A4E2D] hover:bg-[#633D21] text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
          >
            অর্ডার ট্র্যাক করুন
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full h-10 rounded-xl text-xs font-semibold text-[#6B5E52] hover:text-[#1F1A16] hover:bg-[#F5EFE6] transition-colors cursor-pointer"
          >
            {lang === 'bn' ? 'অর্ডার রসিদ দেখুন' : 'View Order Receipt'}
          </button>
        </div>
      </div>
    </div>
  );
};
