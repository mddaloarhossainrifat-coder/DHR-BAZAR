import React from 'react';
import { ArrowUpRight, Mail, MapPin, Phone } from 'lucide-react';
import { useStore } from '../../../context/StoreContext';
import { BrandLogo } from '../../BrandLogo';
import { isSafeHref } from '../../../utils/urlSafety';

export const PremiumFooter: React.FC = () => {
  const { lang, settings, navigate } = useStore();
  const { contact, footer, website, logo } = settings;

  return (
    <footer className="w-full bg-[var(--dhr-canvas)] text-[var(--dhr-ink)] border-t border-[var(--dhr-border)] pb-24 md:pb-0">
      <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-14 grid grid-cols-1 md:grid-cols-12 gap-10 border-b border-[var(--dhr-border)]">
        <div className="md:col-span-5 space-y-4">
          <BrandLogo
            lang={lang}
            storeNameEn={website.storeNameEn}
            storeNameBn={website.storeNameBn}
            logoSettings={logo}
            size="md"
          />
          <p className="text-sm text-[var(--dhr-muted)] leading-relaxed max-w-sm">
            {lang === 'bn' ? footer.bioBn : footer.bioEn}
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs uppercase tracking-[0.14em] text-[var(--dhr-muted)]">
            {contact.facebookUrl && isSafeHref(contact.facebookUrl) && (
              <a
                href={contact.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-[var(--dhr-ink)] transition-colors"
              >
                <span>Facebook</span>
                <ArrowUpRight className="w-3 h-3" />
              </a>
            )}
            {contact.instagramUrl && isSafeHref(contact.instagramUrl) && (
              <a
                href={contact.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-[var(--dhr-ink)] transition-colors"
              >
                <span>Instagram</span>
                <ArrowUpRight className="w-3 h-3" />
              </a>
            )}
            {contact.youtubeUrl && isSafeHref(contact.youtubeUrl) && (
              <a
                href={contact.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-[var(--dhr-ink)] transition-colors"
              >
                <span>YouTube</span>
                <ArrowUpRight className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>

        <div className="md:col-span-2 space-y-3">
          <h3 className="text-[11px] uppercase tracking-[0.18em] text-[var(--dhr-muted)] font-semibold">
            {lang === 'bn' ? 'কেনাকাটা' : 'Shop'}
          </h3>
          <ul className="space-y-2 text-sm text-[var(--dhr-muted)]">
            <li>
              <button type="button" onClick={() => navigate('/shop')} className="hover:text-[var(--dhr-ink)] cursor-pointer">
                {lang === 'bn' ? 'সকল পণ্য' : 'All Products'}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('/categories')} className="hover:text-[var(--dhr-ink)] cursor-pointer">
                {lang === 'bn' ? 'ক্যাটাগরি' : 'Collections'}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('/wishlist')} className="hover:text-[var(--dhr-ink)] cursor-pointer">
                {lang === 'bn' ? 'পছন্দের তালিকা' : 'Wishlist'}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('/track')} className="hover:text-[var(--dhr-ink)] cursor-pointer">
                {lang === 'bn' ? 'অর্ডার ট্র্যাক' : 'Track Order'}
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-2 space-y-3">
          <h3 className="text-[11px] uppercase tracking-[0.18em] text-[var(--dhr-muted)] font-semibold">
            {lang === 'bn' ? 'তথ্য' : 'Information'}
          </h3>
          <ul className="space-y-2 text-sm text-[var(--dhr-muted)]">
            <li>
              <button type="button" onClick={() => navigate('/about')} className="hover:text-[var(--dhr-ink)] cursor-pointer">
                {lang === 'bn' ? 'আমাদের সম্পর্কে' : 'About Us'}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('/contact')} className="hover:text-[var(--dhr-ink)] cursor-pointer">
                {lang === 'bn' ? 'যোগাযোগ' : 'Contact'}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('/refund')} className="hover:text-[var(--dhr-ink)] cursor-pointer">
                {lang === 'bn' ? 'রিফান্ড পলিসি' : 'Returns'}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('/privacy')} className="hover:text-[var(--dhr-ink)] cursor-pointer">
                {lang === 'bn' ? 'প্রাইভেসি' : 'Privacy'}
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h3 className="text-[11px] uppercase tracking-[0.18em] text-[var(--dhr-muted)] font-semibold">
            {lang === 'bn' ? 'সরাসরি যোগাযোগ' : 'Client Care'}
          </h3>
          <div className="space-y-2.5 text-sm text-[var(--dhr-muted)]">
            {contact.phone && (
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                <span className="tabular-nums">{contact.phone}</span>
              </div>
            )}
            {contact.email && (
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                <span className="truncate">{contact.email}</span>
              </div>
            )}
            {(contact.addressBn || contact.addressEn) && (
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                <span>{lang === 'bn' ? contact.addressBn : contact.addressEn}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--dhr-muted)]">
        <span>{footer.copyrightText}</span>
        <span>{footer.creditText}</span>
      </div>
    </footer>
  );
};
