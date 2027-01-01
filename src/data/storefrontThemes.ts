import { StorefrontThemeConfig, StorefrontThemeId } from '../types';

export interface StorefrontThemeMeta {
  id: StorefrontThemeId;
  number: string;
  nameEn: string;
  nameBn: string;
  taglineEn: string;
  taglineBn: string;
  descriptionEn: string;
  descriptionBn: string;
  highlightsEn: string[];
  highlightsBn: string[];
  isPermanentFallback?: boolean;
}

export const STOREFRONT_THEMES: StorefrontThemeMeta[] = [
  {
    id: 'classic',
    number: '01',
    nameEn: 'Classic DHR',
    nameBn: 'ক্লাসিক ডিএইচআর',
    taglineEn: 'Original DHR Bazar Storefront',
    taglineBn: 'মূল ডিএইচআর বাজার ডিজাইন',
    descriptionEn:
      'The original familiar DHR Bazar layout, navigation, cards, and shopping flow preserved permanently as a fallback.',
    descriptionBn:
      'মূল ও পরিচিত ডিএইচআর বাজার লেআউট, নেভিগেশন ও কার্ড ডিজাইন — স্থায়ী ফলব্যাক হিসেবে সবসময় সংরক্ষিত থাকবে।',
    highlightsEn: [
      'Original hero carousel & balanced sections',
      'Classic sticky top navigation & category drawer',
      'Permanent protected fallback theme',
    ],
    highlightsBn: [
      'মূল হিরো ক্যারোসেল ও পরিচিত সেকশন বিন্যাস',
      'ক্লাসিক নেভিগেশন ও ক্যাটাগরি ড্রয়ার',
      'স্থায়ী ও সুরক্ষিত ফলব্যাক থিম',
    ],
    isPermanentFallback: true,
  },
  {
    id: 'marketplace',
    number: '02',
    nameEn: 'Modern Marketplace',
    nameBn: 'মডার্ন মার্কেটপ্লেস',
    taglineEn: 'Multi-Column Marketplace Experience',
    taglineBn: 'মাল্টি-কলাম মার্কেটপ্লেস অভিজ্ঞতা',
    descriptionEn:
      'A high-density full-width shopping marketplace with prominent search bar, left category rail, flash sale deals strip, ratings, discount labels, and rapid add-to-cart.',
    descriptionBn:
      'ফুল-উইডথ ডেস্কটপ ও মোবাইল মার্কেটপ্লেস লেআউট — বড় সার্চ বার, বাম ক্যাটাগরি রেইল, ফ্ল্যাশ সেল, ডিসকাউন্ট লেবেল, রেটিং ও দ্রুত কার্ট যুক্ত করার সুবিধা।',
    highlightsEn: [
      'Wide search-first header + category rail',
      '5-column desktop & 2-column mobile product grids',
      'Flash sale bar, popular categories & Just For You feed',
    ],
    highlightsBn: [
      'সার্চ-ফার্স্ট হেডার ও ক্যাটাগরি সাইড রেইল',
      'ডেস্কটপে ৫-কলাম ও মোবাইলে ২-কলাম প্রোডাক্ট গ্রিড',
      'ফ্ল্যাশ সেল, জনপ্রিয় ক্যাটাগরি ও রেকমেন্ডেড ফিড',
    ],
  },
  {
    id: 'premium',
    number: '03',
    nameEn: 'Premium DHR',
    nameBn: 'প্রিমিয়াম ডিএইচআর',
    taglineEn: 'Refined Editorial Flagship',
    taglineBn: 'এলিগেন্ট এডিটোরিয়াল ফ্ল্যাগশিপ',
    descriptionEn:
      'An understated boutique storefront featuring an asymmetric editorial split hero, curated collection frames, spacious 3-column galleries, and calm typography.',
    descriptionBn:
      'মার্জিত ও প্রিমিয়াম বুটিক শপিং অভিজ্ঞতা — স্প্লিট এডিটোরিয়াল হিরো, কিউরেটেড কালেকশন কার্ড, খোলামেলা ৩-কলাম গ্যালারি ও পরিচ্ছন্ন ফুটার।',
    highlightsEn: [
      'Minimal centered flagship navigation bar',
      'Full-height editorial split hero & curated collections',
      'Spacious 3-column boutique cards with subtle reveal',
    ],
    highlightsBn: [
      'মিনিমাল সেন্টারড ফ্ল্যাগশিপ নেভিগেশন',
      'স্প্লিট এডিটোরিয়াল হিরো ও কিউরেটেড কালেকশন',
      'খোলামেলা ৩-কলাম বুটিক প্রোডাক্ট গ্যালারি',
    ],
  },
];

export const DEFAULT_STOREFRONT_THEME: StorefrontThemeConfig = {
  activeTheme: 'classic',
  previousTheme: 'classic',
};

export function resolveStorefrontThemeId(raw?: unknown): StorefrontThemeId {
  if (raw === 'marketplace' || raw === 'premium' || raw === 'classic') {
    return raw;
  }
  return 'classic';
}

export function getStorefrontThemeMeta(id: StorefrontThemeId): StorefrontThemeMeta {
  return STOREFRONT_THEMES.find((t) => t.id === id) || STOREFRONT_THEMES[0];
}
