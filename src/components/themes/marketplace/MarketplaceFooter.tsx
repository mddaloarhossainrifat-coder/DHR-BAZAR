import React from 'react';
import { Mail, MapPin, Phone, ShieldCheck, Truck, Wallet } from 'lucide-react';
import { useStore } from '../../../context/StoreContext';
import { BrandLogo } from '../../BrandLogo';

export const MarketplaceFooter: React.FC = () => {
  const { lang, settings, navigate } = useStore();
  const { contact, website, logo, footer } = settings;

  return (
    <footer className="bg-[#111827] text-slate-200 pb-24 md:pb-0">
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 border-b border-slate-800">
        <div className="space-y-3">
          <div className="inline-block rounded-lg bg-white px-2.5 py-1.5">
            <BrandLogo
              lang={lang}
              storeNameEn={website.storeNameEn}
              storeNameBn={website.storeNameBn}
              logoSettings={logo}
              size="sm"
            />
          </div>
          <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
            {lang === 'bn' ? footer.bioBn : footer.bioEn}
          </p>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-white">
            {lang === 'bn' ? 'কাস্টমার কেয়ার' : 'Customer Care'}
          </h3>
          <ul className="space-y-1.5 text-xs text-slate-400">
            <li>
              <button type="button" onClick={() => navigate('/track')} className="hover:text-orange-400 cursor-pointer">
                {lang === 'bn' ? 'অর্ডার ট্র্যাক করুন' : 'Track Your Order'}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('/refund')} className="hover:text-orange-400 cursor-pointer">
                {lang === 'bn' ? 'রিটার্ন ও রিফান্ড পলিসি' : 'Returns & Refunds'}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('/contact')} className="hover:text-orange-400 cursor-pointer">
                {lang === 'bn' ? 'যোগাযোগ ও সাপোর্ট' : 'Help Center'}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('/privacy')} className="hover:text-orange-400 cursor-pointer">
                {lang === 'bn' ? 'প্রাইভেসি পলিসি' : 'Privacy Policy'}
              </button>
            </li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-white">
            {lang === 'bn' ? 'ডিএইচআর বাজার' : 'DHR Bazar'}
          </h3>
          <ul className="space-y-1.5 text-xs text-slate-400">
            <li>
              <button type="button" onClick={() => navigate('/shop')} className="hover:text-orange-400 cursor-pointer">
                {lang === 'bn' ? 'সকল পণ্য' : 'All Products'}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('/categories')} className="hover:text-orange-400 cursor-pointer">
                {lang === 'bn' ? 'ক্যাটাগরি' : 'Categories'}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('/about')} className="hover:text-orange-400 cursor-pointer">
                {lang === 'bn' ? 'আমাদের সম্পর্কে' : 'About Us'}
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('/terms')} className="hover:text-orange-400 cursor-pointer">
                {lang === 'bn' ? 'শর্তাবলি' : 'Terms & Conditions'}
              </button>
            </li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-white">
            {lang === 'bn' ? 'যোগাযোগ ও পেমেন্ট' : 'Contact & Payment'}
          </h3>
          <div className="space-y-2 text-xs text-slate-400">
            {contact.phone && (
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                <span className="tabular-nums">{contact.phone}</span>
              </div>
            )}
            {contact.email && (
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                <span className="truncate">{contact.email}</span>
              </div>
            )}
            {(contact.addressBn || contact.addressEn) && (
              <div className="flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 text-orange-400 shrink-0 mt-0.5" />
                <span>{lang === 'bn' ? contact.addressBn : contact.addressEn}</span>
              </div>
            )}
          </div>
          <div className="pt-2 flex flex-wrap gap-2 text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1 border border-slate-700 rounded-md px-2 py-1">
              <Wallet className="w-3 h-3 text-orange-400" />
              <span>COD</span>
            </span>
            <span className="inline-flex items-center gap-1 border border-slate-700 rounded-md px-2 py-1">
              <Truck className="w-3 h-3 text-orange-400" />
              <span>Fast Delivery</span>
            </span>
            <span className="inline-flex items-center gap-1 border border-slate-700 rounded-md px-2 py-1">
              <ShieldCheck className="w-3 h-3 text-orange-400" />
              <span>Verified</span>
            </span>
          </div>
        </div>
      </div>

      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          © {new Date().getFullYear()} {lang === 'bn' ? website.storeNameBn : website.storeNameEn}. All rights reserved.
        </span>
        <span>
          {lang === 'bn' ? 'মডার্ন মার্কেটপ্লেস থিম' : 'Modern Marketplace Theme'}
        </span>
      </div>
    </footer>
  );
};
