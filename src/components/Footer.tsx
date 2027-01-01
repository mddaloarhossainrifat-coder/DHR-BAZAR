import React from 'react';
import { ArrowUpRight, ExternalLink, Instagram, Mail, MapPin, Phone, Youtube } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { BrandLogo } from './BrandLogo';
import { WhatsAppLottieAnim } from './Animations';
import { isExternalHref, isSafeHref, sanitizeHref } from '../utils/urlSafety';
import { MarketplaceFooter } from './themes/marketplace/MarketplaceFooter';
import { PremiumFooter } from './themes/premium/PremiumFooter';

const ClassicFooter: React.FC = () => {
  const { lang, settings, activeBuilderConfig, navigate, isCustomerPreview, selectPreviewTarget, selectedPreviewElement } = useStore();
  const t = useT(lang);
  const { contact, footer, website, logo } = settings;

  const whatsappDigits = (contact.whatsapp || '').replace(/[^0-9]/g, '');
  const waUrl = whatsappDigits
    ? `https://wa.me/${whatsappDigits.startsWith('88') ? whatsappDigits : `88${whatsappDigits}`}`
    : '';

  const showContact = contact.showOnFooter !== false;
  const columns = activeBuilderConfig?.footerColumns?.length
    ? activeBuilderConfig.footerColumns
    : null;

  const handleNavClick = (path: string) => {
    const safe = sanitizeHref(path, '/');
    if (isExternalHref(safe)) {
      window.open(safe, '_blank', 'noopener,noreferrer');
    } else {
      navigate(safe);
    }
  };

  const isFooterSelected = isCustomerPreview && selectedPreviewElement === 'footer';

  const watermarkLogoSrc = logo?.desktopLogoUrl || '/brand/dhr-bazar-logo.png';

  return (
    <footer
      data-dhr-size-target="footer"
      onClick={(e) => {
        if (isCustomerPreview) {
          e.stopPropagation();
          selectPreviewTarget('footer-main', 'footer');
        }
      }}
      className={`relative overflow-hidden bg-[var(--dhr-surface)] border-t border-[var(--dhr-border)] text-[var(--dhr-ink)] pb-24 md:pb-0 ${
        isFooterSelected
          ? 'ring-2 ring-[var(--dhr-accent)] ring-inset'
          : isCustomerPreview
          ? 'hover:ring-1 hover:ring-[var(--dhr-accent)]/50 cursor-pointer'
          : ''
      }`}
    >
      <div className="relative z-10 dhr-container px-4 md:px-6 py-10 md:py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-[var(--dhr-border)]">
          {/* Brand & Bio + Social Channels */}
          <div className="md:col-span-4 space-y-3 min-w-0">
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
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {contact.facebookUrl && isSafeHref(contact.facebookUrl) && (
                <a
                  href={contact.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="w-9 h-9 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex items-center justify-center hover:border-[var(--dhr-accent)] transition-colors"
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
                  </svg>
                </a>
              )}
              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp"
                  className="w-9 h-9 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex items-center justify-center hover:border-[var(--dhr-accent)] transition-colors"
                >
                  <WhatsAppLottieAnim className="w-5 h-5" playOnClick={false} triggerKey={1} label="WhatsApp" />
                </a>
              )}
              {contact.instagramUrl && isSafeHref(contact.instagramUrl) && (
                <a
                  href={contact.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="w-9 h-9 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex items-center justify-center hover:border-[var(--dhr-accent)] transition-colors"
                >
                  <Instagram className="w-4 h-4" />
                </a>
              )}
              {contact.youtubeUrl && isSafeHref(contact.youtubeUrl) && (
                <a
                  href={contact.youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="YouTube"
                  className="w-9 h-9 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex items-center justify-center hover:border-[var(--dhr-accent)] transition-colors"
                >
                  <Youtube className="w-4 h-4" />
                </a>
              )}
              {contact.tiktokUrl && isSafeHref(contact.tiktokUrl) && (
                <a
                  href={contact.tiktokUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="TikTok"
                  className="px-2.5 h-9 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex items-center text-xs font-semibold hover:border-[var(--dhr-accent)] transition-colors"
                >
                  TikTok
                </a>
              )}
              {contact.otherSocialUrl && isSafeHref(contact.otherSocialUrl) && (
                <a
                  href={contact.otherSocialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Social Link"
                  className="w-9 h-9 rounded-lg bg-[var(--dhr-card)] border border-[var(--dhr-border)] flex items-center justify-center hover:border-[var(--dhr-accent)] transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
              {footer.showPortfolioLink && contact.portfolioUrl && isSafeHref(contact.portfolioUrl) && (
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

          {/* Dynamic Footer Columns (Builder) OR Default Quick Links + Policies */}
          {columns ? (
            <div className="md:col-span-5 grid grid-cols-2 gap-6">
              {columns.slice(0, 2).map((col) => (
                <div key={col.id} className="space-y-3">
                  <h3 className="text-xs font-semibold tracking-wide text-[var(--dhr-muted)]">
                    {lang === 'bn' ? col.titleBn : col.titleEn}
                  </h3>
                  <ul className="space-y-2 text-sm">
                    {col.links.map((link) => (
                      <li key={link.id}>
                        <button
                          type="button"
                          onClick={() => handleNavClick(link.path)}
                          className="hover:text-[var(--dhr-accent)] text-left cursor-pointer"
                        >
                          {lang === 'bn' ? link.labelBn : link.labelEn}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="md:col-span-2 space-y-3">
                <h3 className="text-xs font-semibold tracking-wide text-[var(--dhr-muted)]">
                  {t.pages.quickLinks}
                </h3>
                <ul className="space-y-2 text-sm">
                  {(settings.navigation?.footerQuickLinks?.length
                    ? settings.navigation.footerQuickLinks
                        .filter((l) => l.enabled)
                        .sort((a, b) => a.order - b.order)
                        .map((l) => ({
                          path: l.path,
                          label: lang === 'bn' ? l.labelBn : l.labelEn,
                        }))
                    : [
                        { path: '/', label: t.nav.home },
                        { path: '/shop', label: t.nav.shop },
                        { path: '/about', label: t.nav.about },
                        { path: '/contact', label: t.nav.contact },
                        { path: '/track', label: t.nav.track },
                      ]
                  ).map((item) => (
                    <li key={`${item.path}-${item.label}`}>
                      <button
                        type="button"
                        onClick={() => handleNavClick(item.path)}
                        className="hover:text-[var(--dhr-accent)] cursor-pointer"
                      >
                        {item.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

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
            </>
          )}

          {/* Contact Information (Synced from Contact Manager) */}
          {showContact && (
            <div className="md:col-span-3 space-y-3">
              <h3 className="text-xs font-semibold tracking-wide text-[var(--dhr-muted)]">
                {t.pages.connect}
              </h3>
              <ul className="space-y-2 text-sm text-[var(--dhr-ink)]">
                {contact.phone && (
                  <li className="flex items-center gap-2.5">
                    <Phone className="w-4 h-4 text-[var(--dhr-accent)] shrink-0" />
                    <a href={`tel:${contact.phone}`} className="tabular-nums hover:underline">
                      {contact.phone}
                    </a>
                  </li>
                )}
                {contact.secondaryPhone && (
                  <li className="flex items-center gap-2.5">
                    <Phone className="w-4 h-4 text-[var(--dhr-muted)] shrink-0" />
                    <a href={`tel:${contact.secondaryPhone}`} className="tabular-nums hover:underline text-xs text-[var(--dhr-muted)]">
                      {contact.secondaryPhone}
                    </a>
                  </li>
                )}
                {waUrl && (
                  <li className="flex items-center gap-2.5">
                    <WhatsAppLottieAnim className="w-4 h-4 shrink-0" playOnClick={false} label="WhatsApp" />
                    <a href={waUrl} target="_blank" rel="noopener noreferrer" className="tabular-nums hover:underline">
                      WhatsApp: {contact.whatsapp}
                    </a>
                  </li>
                )}
                {(contact.supportEmail || contact.email) && (
                  <li className="flex items-center gap-2.5">
                    <Mail className="w-4 h-4 text-[var(--dhr-accent)] shrink-0" />
                    <a href={`mailto:${contact.supportEmail || contact.email}`} className="truncate hover:underline">
                      {contact.supportEmail || contact.email}
                    </a>
                  </li>
                )}
                {contact.businessEmail && contact.businessEmail !== contact.supportEmail && contact.businessEmail !== contact.email && (
                  <li className="flex items-center gap-2.5 text-xs text-[var(--dhr-muted)]">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <a href={`mailto:${contact.businessEmail}`} className="truncate hover:underline">
                      {contact.businessEmail}
                    </a>
                  </li>
                )}
                {(contact.addressBn || contact.addressEn) && (
                  <li className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-[var(--dhr-accent)] shrink-0 mt-0.5 dhr-icon dhr-icon-pin" />
                    <span className="text-[var(--dhr-muted)]">
                      {lang === 'bn' ? contact.addressBn : contact.addressEn}
                    </span>
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        <div className="pt-6 space-y-3">
          <div className="flex flex-col items-center sm:items-start gap-0.5 leading-tight">
            <span className="text-[11px] text-[var(--dhr-muted)]/85 tracking-wide">
              Crafted with creativity by
            </span>
            <a
              href="https://dhrifat.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="group inline-flex items-center gap-0.5 text-xs font-semibold tracking-wider text-[var(--dhr-accent)] hover:text-emerald-500 transition-all duration-200 hover:drop-shadow-[0_0_8px_rgba(16,185,129,0.45)]"
            >
              <span>DH.RIFAT</span>
              <ArrowUpRight
                className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </a>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--dhr-muted)]">
            <span>{footer.copyrightText}</span>
            <span>{footer.creditText}</span>
          </div>
        </div>
      </div>

      {/* Oversized Blurred Official DHR Bazar Watermark Logo */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-x-0 -bottom-6 sm:-bottom-10 lg:-bottom-14 z-0 flex justify-center overflow-hidden"
      >
        <img
          src={watermarkLogoSrc}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => {
            if (!e.currentTarget.src.endsWith('/brand/dhr-bazar-logo.png')) {
              e.currentTarget.src = '/brand/dhr-bazar-logo.png';
            }
          }}
          className="w-[270px] sm:w-[410px] lg:w-[540px] max-w-[92vw] object-contain opacity-[0.065] blur-[1.5px] sm:blur-[2px]"
        />
      </div>
    </footer>
  );
};

export const Footer: React.FC = () => {
  const { effectiveStorefrontTheme } = useStore();
  if (effectiveStorefrontTheme === 'marketplace') return <MarketplaceFooter />;
  if (effectiveStorefrontTheme === 'premium') return <PremiumFooter />;
  return <ClassicFooter />;
};
