import React from 'react';
import { ExternalLink, Globe, Mail, MapPin, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { WhatsAppLottieAnim } from '../components/Animations';
import { sanitizeHref } from '../utils/urlSafety';

export const StaticPages: React.FC<{
  page: 'about' | 'contact' | 'privacy' | 'terms' | 'refund';
}> = ({ page }) => {
  const { lang, settings, navigate } = useStore();
  const t = useT(lang);
  const { contact } = settings;

  const waSource = (contact.whatsapp || contact.phone || '').replace(/[^0-9]/g, '');
  const waUrl = waSource
    ? `https://wa.me/${waSource.startsWith('88') ? waSource : `88${waSource}`}`
    : '';
  const contactDisplayWa = contact.whatsapp || contact.phone;

  const contentMap = {
    about: {
      title: t.pages.aboutTitle,
      sections:
        lang === 'bn'
          ? [
              'ডিএইচআর বাজার (DHR Bazar) হলো বাংলাদেশের একটি আধুনিক অনলাইন শপ ও লাইফস্টাইল মার্কেটপ্লেস, যা সাভার, ঢাকার নবীনগর থেকে পরিচালিত হয়।',
              'পোশাক ও ফ্যাশন থেকে শুরু করে ইলেকট্রনিক্স, স্মার্ট গ্যাজেট, এক্সেসরিজ এবং দৈনন্দিন প্রয়োজনীয় পণ্য—প্রতিটি আইটেম আমরা যাচাইকৃত মান বজায় রেখে বাংলাদেশের ৬৪ জেলায় পৌঁছে দিই।',
              'ক্যাশ অন ডেলিভারি সুবিধা, রিয়েল-টাইম অর্ডার ট্র্যাকিং এবং সরাসরি হোয়াটসঅ্যাপ ও ফোন সাপোর্টের মাধ্যমে আমরা প্রতিটি ক্রেতার জন্য বিশ্বস্ত অনলাইন শপিং অভিজ্ঞতা নিশ্চিত করি।',
            ]
          : [
              'DHR Bazar is a modern Bangladeshi online storefront and multi-category retail destination headquartered in Nabinagar, Savar, Dhaka.',
              'From curated apparel and lifestyle goods to electronics, smart gadgets, and everyday accessories, every item is inspected before dispatch across all 64 districts.',
              'With nationwide Cash on Delivery across all 8 divisions, transparent real-time order tracking, and direct WhatsApp customer care, we deliver a trustworthy shopping experience from checkout to doorstep.',
            ],
    },
    privacy: {
      title: t.pages.privacyTitle,
      sections:
        lang === 'bn'
          ? [
              'আপনার ব্যক্তিগত তথ্যের নিরাপত্তা আমাদের সর্বোচ্চ অগ্রাধিকার। অর্ডার প্রক্রিয়াকরণের জন্য আমরা শুধুমাত্র আপনার নাম, মোবাইল নম্বর এবং ডেলিভারি ঠিকানা সংগ্রহ করি।',
              'আমাদের পাবলিক অর্ডার ট্র্যাকিং পৃষ্ঠায় ক্রেতার পূর্ণ ফোন নম্বর বা বাসার ঠিকানা কখনোই প্রদর্শিত হয় না।',
              'আপনি গুগল অ্যাকাউন্ট দিয়ে সাইন ইন করলে আপনার উইশলিস্ট ও অর্ডার ইতিহাস সুরক্ষিতভাবে সংরক্ষিত থাকে।',
            ]
          : [
              'DHR Bazar collects only the essential delivery details—your name, mobile number, and Bangladesh shipping address—to fulfill orders reliably.',
              'Public order tracking requires your Tracking ID and never exposes your phone number or street address.',
              'Customer accounts, saved addresses, and wishlists are stored securely with strict per-user access controls.',
            ],
    },
    terms: {
      title: t.pages.termsTitle,
      sections:
        lang === 'bn'
          ? [
              'ডিএইচআর বাজারে সকল অর্ডার বর্তমানে ক্যাশ অন ডেলিভারি (COD) পদ্ধতিতে গ্রহণ করা হয়।',
              `ডেলিভারি চার্জ ঢাকার ভেতরে ৳${settings.delivery.insideDhakaCharge} এবং ঢাকার বাইরে ৳${settings.delivery.outsideDhakaCharge} (অবস্থান অনুযায়ী পরিবর্তনশীল)।`,
              'ডেলিভারির সময় পণ্য যাচাই করে মূল্য পরিশোধ করার অনুরোধ করা হচ্ছে।',
            ]
          : [
              'All orders placed on DHR Bazar are currently fulfilled via Cash on Delivery (COD). Digital wallets (bKash & Nagad) are marked Coming Soon.',
              `Standard delivery rates are ৳${settings.delivery.insideDhakaCharge} inside Dhaka District and ৳${settings.delivery.outsideDhakaCharge} outside Dhaka, as displayed transparently at checkout.`,
              'Please inspect parcel packaging upon courier arrival and contact our support line immediately for any discrepancy.',
            ],
    },
    refund: {
      title: t.pages.refundTitle,
      sections:
        lang === 'bn'
          ? [
              'পণ্য হাতে পাওয়ার ৭ দিনের মধ্যে পরিবর্তন বা ত্রুটিপূর্ণ পণ্যের রিটার্ন গ্রহণ করা হয়।',
              'পণ্যটি অব্যবহৃত অবস্থায় এবং মূল প্যাকেজিং ও ট্যাগসহ থাকতে হবে।',
              `রিটার্ন বা এক্সচেঞ্জের জন্য আমাদের হোয়াটসঅ্যাপ নম্বরে (${contactDisplayWa}) অর্ডার আইডিসহ যোগাযোগ করুন।`,
            ]
          : [
              'We accept exchanges and defect returns within 7 days of delivery across Bangladesh.',
              'Returned items must remain unused and include original tags and packaging.',
              `To initiate an exchange or return, message our WhatsApp support desk (${contactDisplayWa}) with your Order ID.`,
            ],
    },
    contact: {
      title: t.pages.contactTitle,
      sections: [],
    },
  };

  const current = contentMap[page];

  const socialLinks = [
    { label: 'Facebook', url: contact.facebookUrl },
    { label: 'Instagram', url: contact.instagramUrl },
    { label: 'YouTube', url: contact.youtubeUrl },
    { label: 'TikTok', url: contact.tiktokUrl },
    { label: 'Social / Website', url: contact.otherSocialUrl },
  ].filter((s) => Boolean(s.url?.trim()));

  return (
    <main className="max-w-4xl mx-auto px-4 md:px-6 py-8 md:py-12 space-y-6">
      <Breadcrumbs items={[{ label: current.title }]} />

      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-6 md:p-8 space-y-6">
        <div className="space-y-2">
          <h1 className="font-display text-2xl md:text-3xl font-bold">{current.title}</h1>
          {page === 'contact' && (contact.contactNoteEn || contact.contactNoteBn) && (
            <p className="text-sm text-[var(--dhr-muted)] leading-relaxed">
              {lang === 'bn'
                ? contact.contactNoteBn || contact.contactNoteEn
                : contact.contactNoteEn || contact.contactNoteBn}
            </p>
          )}
        </div>

        {page === 'contact' ? (
          contact.showOnContactPage === false ? (
            <p className="text-sm text-[var(--dhr-muted)]">
              {lang === 'bn'
                ? 'যোগাযোগের তথ্য বর্তমানে অ্যাডমিন প্যানেল থেকে লুকানো আছে।'
                : 'Contact details are currently hidden by store settings.'}
            </p>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {contact.phone && (
                  <a
                    href={`tel:${contact.phone}`}
                    className="p-4 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex items-center gap-3 hover:border-[var(--dhr-accent)]"
                  >
                    <Phone className="w-5 h-5 text-[var(--dhr-accent)] shrink-0" />
                    <div>
                      <div className="text-xs text-[var(--dhr-muted)]">
                        {lang === 'bn' ? 'প্রধান ফোন' : 'Primary Phone'}
                      </div>
                      <div className="text-sm font-semibold tabular-nums">{contact.phone}</div>
                    </div>
                  </a>
                )}

                {contact.secondaryPhone && (
                  <a
                    href={`tel:${contact.secondaryPhone}`}
                    className="p-4 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex items-center gap-3 hover:border-[var(--dhr-accent)]"
                  >
                    <Phone className="w-5 h-5 text-[var(--dhr-accent)] shrink-0" />
                    <div>
                      <div className="text-xs text-[var(--dhr-muted)]">
                        {lang === 'bn' ? 'বিকল্প ফোন' : 'Secondary Phone'}
                      </div>
                      <div className="text-sm font-semibold tabular-nums">
                        {contact.secondaryPhone}
                      </div>
                    </div>
                  </a>
                )}

                {waUrl && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-4 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex items-center gap-3 hover:border-[var(--dhr-accent)]"
                  >
                    <WhatsAppLottieAnim
                      className="w-6 h-6 shrink-0"
                      triggerKey={1}
                      playOnClick={false}
                      label="WhatsApp Support"
                    />
                    <div>
                      <div className="text-xs text-[var(--dhr-muted)]">WhatsApp Support</div>
                      <div className="text-sm font-semibold tabular-nums">{contact.whatsapp}</div>
                    </div>
                  </a>
                )}

                {contact.email && (
                  <a
                    href={`mailto:${contact.email}`}
                    className="p-4 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex items-center gap-3 hover:border-[var(--dhr-accent)]"
                  >
                    <Mail className="w-5 h-5 text-[var(--dhr-accent)] shrink-0" />
                    <div>
                      <div className="text-xs text-[var(--dhr-muted)]">
                        {lang === 'bn' ? 'ইমেইল' : 'Primary Email'}
                      </div>
                      <div className="text-sm font-semibold break-all">{contact.email}</div>
                    </div>
                  </a>
                )}

                {contact.supportEmail && contact.supportEmail !== contact.email && (
                  <a
                    href={`mailto:${contact.supportEmail}`}
                    className="p-4 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex items-center gap-3 hover:border-[var(--dhr-accent)]"
                  >
                    <Mail className="w-5 h-5 text-[var(--dhr-accent)] shrink-0" />
                    <div>
                      <div className="text-xs text-[var(--dhr-muted)]">
                        {lang === 'bn' ? 'সাপোর্ট ইমেইল' : 'Support Email'}
                      </div>
                      <div className="text-sm font-semibold break-all">{contact.supportEmail}</div>
                    </div>
                  </a>
                )}

                {contact.businessEmail && (
                  <a
                    href={`mailto:${contact.businessEmail}`}
                    className="p-4 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex items-center gap-3 hover:border-[var(--dhr-accent)]"
                  >
                    <Mail className="w-5 h-5 text-[var(--dhr-accent)] shrink-0" />
                    <div>
                      <div className="text-xs text-[var(--dhr-muted)]">
                        {lang === 'bn' ? 'ব্যবসায়িক ইমেইল' : 'Business Inquiries'}
                      </div>
                      <div className="text-sm font-semibold break-all">{contact.businessEmail}</div>
                    </div>
                  </a>
                )}

                {(contact.addressEn || contact.addressBn) && (
                  <div className="p-4 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex items-start gap-3 md:col-span-2">
                    <MapPin className="w-5 h-5 text-[var(--dhr-accent)] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs text-[var(--dhr-muted)]">
                        {lang === 'bn' ? 'অফিস ও ডিসপ্যাচ ঠিকানা' : 'Office & Dispatch Address'}
                      </div>
                      <div className="text-sm font-semibold">
                        {lang === 'bn' ? contact.addressBn : contact.addressEn}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {socialLinks.length > 0 && (
                <div className="pt-2 space-y-2.5">
                  <div className="text-xs font-semibold text-[var(--dhr-muted)] flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'সোশ্যাল চ্যানেলসমূহ' : 'Official Social Channels'}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {socialLinks.map((soc) => (
                      <a
                        key={soc.label}
                        href={sanitizeHref(soc.url, '#')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] hover:border-[var(--dhr-accent)] text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <span>{soc.label}</span>
                        <ExternalLink className="w-3 h-3 opacity-70" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        ) : (
          <div className="space-y-4 text-sm md:text-base text-[var(--dhr-muted)] leading-relaxed">
            {current.sections.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>
        )}

        <div className="pt-4 border-t border-[var(--dhr-border)]">
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-5 py-2.5 rounded-xl bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold cursor-pointer"
          >
            {t.cart.continueShopping}
          </button>
        </div>
      </div>
    </main>
  );
};
