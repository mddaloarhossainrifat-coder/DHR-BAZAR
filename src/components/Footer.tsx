import React from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { BrandLogo } from './BrandLogo';
import { WhatsAppLottieAnim } from './Animations';

export const Footer: React.FC = () => {
  const { lang, settings, navigate } = useStore();
  const t = useT(lang);
  const { contact, footer, website, logo } = settings;

  const whatsappDigits = contact.whatsapp.replace(/[^0-9]/g, '');
  const waUrl = `https://wa.me/${whatsappDigits.startsWith('88') ? whatsappDigits : `88${whatsappDigits}`}`;

  return (
    <footer className="bg-[var(--dhr-surface)] border-t border-[var(--dhr-border)] text-[var(--dhr-ink)] pb-24 md:pb-0">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-10 md:py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-[var(--dhr-border)]">
          {/* Brand & Bio */}
          <div className="md:col-span-4 space-y-3">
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
            <div className="flex items-center gap-3 pt-1">
              <a
                href={contact.facebookUrl || 'https://facebook.com'}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="w-9 h-9 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex items-center justify-center hover:border-[var(--dhr-accent)] transition-colors"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
                </svg>
              </a>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="w-9 h-9 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex items-center justify-center hover:border-[var(--dhr-accent)] transition-colors"
              >
                <WhatsAppLottieAnim className="w-5 h-5" playOnClick={false} triggerKey={1} label="WhatsApp" />
              </a>
              {footer.showPortfolioLink && contact.portfolioUrl && (
                <a
                  href={contact.portfolioUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 h-9 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex items-center text-xs font-medium hover:border-[var(--dhr-accent)] transition-colors"
                >
                  Website
                </a>
              )}
            </div>
          </div>

          {/* Quick Links */}
          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold tracking-wide text-[var(--dhr-muted)]">
              {t.pages.quickLinks}
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => navigate('/')} className="hover:text-[var(--dhr-accent)] cursor-pointer">
                  {t.nav.home}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/shop')} className="hover:text-[var(--dhr-accent)] cursor-pointer">
                  {t.nav.shop}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/about')} className="hover:text-[var(--dhr-accent)] cursor-pointer">
                  {t.nav.about}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/contact')} className="hover:text-[var(--dhr-accent)] cursor-pointer">
                  {t.nav.contact}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/track')} className="hover:text-[var(--dhr-accent)] cursor-pointer">
                  {t.nav.track}
                </button>
              </li>
            </ul>
          </div>

          {/* Policies (Zero Admin Links) */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold tracking-wide text-[var(--dhr-muted)]">
              {t.pages.policies}
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => navigate('/privacy')} className="hover:text-[var(--dhr-accent)] cursor-pointer">
                  {t.pages.privacyTitle}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/refund')} className="hover:text-[var(--dhr-accent)] cursor-pointer">
                  {t.pages.refundTitle}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/terms')} className="hover:text-[var(--dhr-accent)] cursor-pointer">
                  {t.pages.termsTitle}
                </button>
              </li>
            </ul>
          </div>

          {/* Contact Information */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold tracking-wide text-[var(--dhr-muted)]">
              {t.pages.connect}
            </h3>
            <ul className="space-y-2.5 text-sm text-[var(--dhr-ink)]">
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[var(--dhr-accent)] shrink-0" />
                <a href={`tel:${contact.phone}`} className="tabular-nums hover:underline">
                  {contact.phone}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <WhatsAppLottieAnim className="w-4 h-4 shrink-0" playOnClick={false} label="WhatsApp" />
                <a href={waUrl} target="_blank" rel="noopener noreferrer" className="tabular-nums hover:underline">
                  WhatsApp: {contact.whatsapp}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[var(--dhr-accent)] shrink-0" />
                <a href={`mailto:${contact.email}`} className="truncate hover:underline">
                  {contact.email}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[var(--dhr-accent)] shrink-0 mt-0.5" />
                <span className="text-[var(--dhr-muted)]">
                  {lang === 'bn' ? contact.addressBn : contact.addressEn}
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--dhr-muted)]">
          <span>{footer.copyrightText}</span>
          <span>{footer.creditText}</span>
        </div>
      </div>
    </footer>
  );
};
