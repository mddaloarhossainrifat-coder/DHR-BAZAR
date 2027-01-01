import React from 'react';
import { Download, Printer, X, Info } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Order } from '../types';

export const ThermalMemoModal: React.FC<{
  order: Order;
  onClose: () => void;
}> = ({ order, onClose }) => {
  const trackingUrl = `${window.location.origin}/track?id=${encodeURIComponent(order.trackingId)}`;
  const dateText =
    typeof order.createdAt === 'string'
      ? new Date(order.createdAt).toLocaleString()
      : new Date().toLocaleString();

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadHtmlReceipt = () => {
    const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>DHR Bazar Memo - ${order.id}</title>
<style>
  @page { size: 58mm auto; margin: 2mm; }
  body { font-family: monospace; width: 54mm; margin: 0 auto; color: #000; font-size: 11px; line-height: 1.35; }
  .center { text-align: center; }
  .bold { font-weight: bold; }
  .line { border-top: 1px dashed #000; margin: 6px 0; }
  .row { display: flex; justify-content: space-between; }
</style>
</head>
<body>
  <div class="center">
    <div class="bold" style="font-size:14px;">DHR BAZAR</div>
    <div>Nabinagar, Savar, Dhaka</div>
    <div>Phone: 01983541753</div>
  </div>
  <div class="line"></div>
  <div><strong>Order:</strong> ${order.id}</div>
  <div><strong>Track:</strong> ${order.trackingId}</div>
  <div><strong>Date:</strong> ${dateText}</div>
  <div class="line"></div>
  <div><strong>Customer:</strong> ${order.customerName}</div>
  <div><strong>Mobile:</strong> ${order.phone}${order.altPhone ? ` / ${order.altPhone}` : ''}</div>
  <div><strong>Address:</strong> ${[
    order.detailedAddress,
    order.area,
    order.ward ? `Ward ${order.ward}` : '',
    order.unionOrMunicipality,
    order.upazila,
    order.district,
    order.division,
    order.postalCode ? `PC ${order.postalCode}` : '',
    order.country || 'Bangladesh',
  ]
    .filter(Boolean)
    .join(', ')}</div>
  <div class="line"></div>
  ${order.items
    .map(
      (i) =>
        `<div><div>${i.nameEn} (${i.sku})</div><div class="row"><span>${i.size}/${i.color} x${i.quantity}</span><span>৳${i.unitPrice * i.quantity}</span></div></div>`
    )
    .join('')}
  <div class="line"></div>
  <div class="row"><span>Subtotal</span><span>৳${order.subtotal}</span></div>
  <div class="row"><span>Discount</span><span>-৳${order.discount}</span></div>
  <div class="row"><span>Delivery</span><span>৳${order.deliveryCharge}</span></div>
  <div class="row bold" style="font-size:13px;"><span>GRAND TOTAL</span><span>৳${order.total}</span></div>
  <div class="row"><span>Payment</span><span>${order.paymentMethod}${order.paymentStatus ? ` (${order.paymentStatus})` : ''}</span></div>
  <div class="line"></div>
  <div class="center">Scan QR or visit /track?id=${order.trackingId}</div>
  <div class="center">Thank you · Powered by dhrifat</div>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DHR-Memo-${order.id}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between no-print">
          <div>
            <h3 className="font-display text-lg font-bold">58mm Thermal Order Memo</h3>
            <p className="text-xs text-[var(--dhr-muted)]">
              Monochrome thermal format · A4 layout architecture ready
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg hover:bg-[var(--dhr-surface)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 58mm Thermal Receipt Preview */}
        <div className="flex justify-center bg-neutral-100 p-4 rounded-xl border border-black/10 overflow-x-auto">
          <div
            id="thermal-memo-print-root"
            className="w-[220px] bg-white text-black p-3 font-mono text-[11px] leading-snug shadow-xs border border-neutral-300"
          >
            <div className="text-center space-y-0.5 pb-2 border-b border-dashed border-black">
              <div className="text-sm font-bold tracking-wide">DHR BAZAR</div>
              <div>Nabinagar, Savar, Dhaka</div>
              <div>Tel: 01983541753</div>
            </div>

            <div className="py-2 border-b border-dashed border-black space-y-0.5">
              <div className="flex justify-between">
                <span>Order:</span>
                <span className="font-bold">{order.id}</span>
              </div>
              <div className="flex justify-between">
                <span>Track:</span>
                <span className="font-bold">{order.trackingId}</span>
              </div>
              <div className="text-[10px]">Date: {dateText}</div>
            </div>

            <div className="py-2 border-b border-dashed border-black space-y-0.5">
              <div className="font-bold">{order.customerName}</div>
              <div>
                Tel: {order.phone}
                {order.altPhone ? ` / ${order.altPhone}` : ''}
              </div>
              <div className="text-[10px] break-words">
                {[
                  order.detailedAddress,
                  order.area,
                  order.ward ? `Ward ${order.ward}` : '',
                  order.unionOrMunicipality,
                  order.upazila,
                  order.district,
                  order.division,
                  order.postalCode ? `PC ${order.postalCode}` : '',
                  order.country || 'Bangladesh',
                ]
                  .filter(Boolean)
                  .join(', ')}
              </div>
            </div>

            <div className="py-2 border-b border-dashed border-black space-y-1.5">
              {order.items.map((item, idx) => (
                <div key={idx}>
                  <div className="font-bold truncate">{item.nameEn}</div>
                  <div className="text-[10px]">
                    {item.sku} · {item.size}/{item.color}
                  </div>
                  <div className="flex justify-between tabular-nums">
                    <span>
                      {item.quantity} x ৳{item.unitPrice}
                    </span>
                    <span className="font-bold">৳{item.unitPrice * item.quantity}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="py-2 border-b border-dashed border-black space-y-0.5 tabular-nums">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>৳{order.subtotal}</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between">
                  <span>Discount</span>
                  <span>-৳{order.discount}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Delivery</span>
                <span>৳{order.deliveryCharge}</span>
              </div>
              <div className="flex justify-between text-xs font-bold pt-1">
                <span>GRAND TOTAL</span>
                <span>৳{order.total}</span>
              </div>
              <div className="flex justify-between text-[10px] pt-0.5">
                <span>Payment</span>
                <span className="font-bold">{order.paymentMethod}</span>
              </div>
            </div>

            <div className="pt-2.5 flex flex-col items-center text-center space-y-1.5">
              <QRCodeSVG value={trackingUrl} size={76} level="M" />
              <div className="text-[9px]">Scan to track order status</div>
              <div className="text-[9px] font-bold">© DHR Bazar 2026</div>
            </div>
          </div>
        </div>

        {/* Thermal Printer Device Note */}
        <div className="p-3 rounded-xl bg-[var(--dhr-surface)] text-xs text-[var(--dhr-muted)] flex items-start gap-2 no-print">
          <Info className="w-4 h-4 text-[var(--dhr-accent)] shrink-0 mt-0.5" />
          <span>
            Uses standard browser print (`58mm` CSS `@page`). For USB/Bluetooth thermal printers on
            Android or Desktop, pair your 58mm printer with your system print service (e.g., RawBT
            or OS printer driver) before tapping Print.
          </span>
        </div>

        <div className="flex flex-wrap gap-2 justify-end no-print">
          <button
            type="button"
            onClick={handleDownloadHtmlReceipt}
            className="px-4 py-2.5 rounded-xl border border-[var(--dhr-border)] text-xs font-semibold flex items-center gap-2 hover:bg-[var(--dhr-surface)] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Printable Receipt</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold flex items-center gap-2 hover:opacity-95 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print 58mm Memo</span>
          </button>
        </div>
      </div>
    </div>
  );
};
