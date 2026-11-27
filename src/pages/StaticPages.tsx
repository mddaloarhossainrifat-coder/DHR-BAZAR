import React from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useT } from '../i18n/translations';
import { WhatsAppLottieAnim } from '../components/Animations';

export const StaticPages: React.FC<{
  page: 'about' | 'contact' | 'privacy' | 'terms' | 'refund';
}> = ({ page }) => {
  const { lang, settings, navigate } = useStore();
  const t = useT(lang);
  const { contact } = settings;

  const whatsappDigits = contact.whatsapp.replace(/[^0-9]/g, '');
  const waUrl = `https://wa.me/${whatsappDigits.startsWith('88') ? whatsappDigits : `88${whatsappDigits}`}`;

  const contentMap = {
    about: {
      title: t.pages.aboutTitle,
      sections:
        lang === 'bn'
          ? [
              'ডিএইচআর বাজার (DHR Bazar) হলো বাংলাদেশের একটি আধুনিক শীতকালীন পোশাক ও লাইফস্টাইল ই-কমার্স স্টোর, যা সাভার, ঢাকার নবীনগর থেকে পরিচালিত হয়।',
              'আমাদের লক্ষ্য হলো প্রিমিয়াম ফ্যাব্রিক, নিখুঁত সেলাই এবং আরামদায়ক শীতকালীন জ্যাকেট, হুডি, সোয়েটশার্ট ও সোয়েটার বাংলাদেশের ৬৪ জেলায় দ্রুততম সময়ে পৌঁছে দেওয়া।',
              'ক্যাশ অন ডেলিভারি সুবিধা, সহজ অর্ডার ট্র্যাকিং এবং সরাসরি হোয়াটসঅ্যাপ সাপোর্টের মাধ্যমে আমরা প্রতিটি ক্রেতার জন্য বিশ্বস্ত অনলাইন শপিং অভিজ্ঞতা নিশ্চিত করি।',
            ]
          : [
              'DHR Bazar is a modern Bangladeshi winter apparel and lifestyle e-commerce storefront headquartered in Nabinagar, Savar, Dhaka.',
              'We curate heavyweight cotton fleece hoodies, insulated parkas, merino knitwear, and French terry crewneck sweatshirts designed specifically for Bangladeshi winters.',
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
              'আপনি গুগল অ্যাকাউন্ট দিয়ে সাইন ইন করলে আপনার উইশলিস্ট ও অর্ডার ইতিহাস সুরক্ষিতভাবে ফায়ারবেসে সংরক্ষিত থাকে।',
            ]
          : [
              'DHR Bazar collects only the essential delivery details—your name, mobile number, and Bangladesh shipping address—to fulfill orders reliably.',
              'Public order tracking requires both your Tracking ID and the last 4 digits of your phone number, and never exposes your phone number or street address.',
              'Customer accounts, saved addresses, and wishlists are stored securely in Firebase with strict per-user access rules.',
            ],
    },
    terms: {
      title: t.pages.termsTitle,
      sections:
        lang === 'bn'
          ? [
              'ডিএইচআর বাজারে সকল অর্ডার বর্তমানে ক্যাশ অন ডেলিভারি (COD) পদ্ধতিতে গ্রহণ করা হয়।',
              'ডেলিভারি চার্জ ঢাকার ভেতরে ৳৮০ এবং ঢাকার বাইরে ৳১২০ (অবস্থান অনুযায়ী পরিবর্তনশীল)।',
              'ডেলিভারির সময় পণ্য যাচাই করে মূল্য পরিশোধ করার অনুরোধ করা হচ্ছে।',
            ]
          : [
              'All orders placed on DHR Bazar are currently fulfilled via Cash on Delivery (COD). Digital wallets (bKash & Nagad) are marked Coming Soon.',
              'Standard delivery rates are ৳80 inside Dhaka District and ৳120 outside Dhaka, as displayed transparently at checkout.',
              'Please inspect parcel packaging upon courier arrival and contact our support line immediately for any discrepancy.',
            ],
    },
    refund: {
      title: t.pages.refundTitle,
      sections:
        lang === 'bn'
          ? [
              'পণ্য হাতে পাওয়ার ৭ দিনের মধ্যে সাইজ পরিবর্তন বা ত্রুটিপূর্ণ পণ্যের রিটার্ন গ্রহণ করা হয়।',
              'পণ্যটি অব্যবহৃত, ধোয়া হয়নি এবং মূল ট্যাগসহ থাকতে হবে।',
              'রিটার্ন বা এক্সচেঞ্জের জন্য আমাদের হোয়াটসঅ্যাপ নম্বরে (01983541753) অর্ডার আইডিসহ যোগাযোগ করুন।',
            ]
          : [
              'We accept size exchanges and defect returns within 7 days of delivery across Bangladesh.',
              'Returned garments must remain unworn, unwashed, and include original tags and packaging.',
              'To initiate an exchange or return, message our WhatsApp support desk (01983541753) with your Order ID.',
            ],
    },
    contact: {
      title: t.pages.contactTitle,
      sections: [],
    },
  };

  const current = contentMap[page];

  return (
    <main className="max-w-4xl mx-auto px-4 md:px-6 py-8 md:py-12 space-y-6">
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-6 md:p-8 space-y-6">
        <h1 className="font-display text-2xl md:text-3xl font-bold">{current.title}</h1>

        {page === 'contact' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <a
              href={`tel:${contact.phone}`}
              className="p-4 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex items-center gap-3 hover:border-[var(--dhr-accent)]"
            >
              <Phone className="w-5 h-5 text-[var(--dhr-accent)]" />
              <div>
                <div className="text-xs text-[var(--dhr-muted)]">Phone</div>
                <div className="text-sm font-semibold tabular-nums">{contact.phone}</div>
              </div>
            </a>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-4 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex items-center gap-3 hover:border-[var(--dhr-accent)]"
            >
              <WhatsAppLottieAnim className="w-6 h-6 shrink-0" triggerKey={1} playOnClick={false} label="WhatsApp Support" />
              <div>
                <div className="text-xs text-[var(--dhr-muted)]">WhatsApp Support</div>
                <div className="text-sm font-semibold tabular-nums">{contact.whatsapp}</div>
              </div>
            </a>
            <a
              href={`mailto:${contact.email}`}
              className="p-4 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex items-center gap-3 hover:border-[var(--dhr-accent)]"
            >
              <Mail className="w-5 h-5 text-[var(--dhr-accent)]" />
              <div>
                <div className="text-xs text-[var(--dhr-muted)]">Email</div>
                <div className="text-sm font-semibold">{contact.email}</div>
              </div>
            </a>
            <div className="p-4 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)] flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[var(--dhr-accent)] shrink-0 mt-0.5" />
              <div>
                <div className="text-xs text-[var(--dhr-muted)]">Studio & Dispatch</div>
                <div className="text-sm font-semibold">
                  {lang === 'bn' ? contact.addressBn : contact.addressEn}
                </div>
              </div>
            </div>
          </div>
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
