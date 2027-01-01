import { CustomOrderStatus, Language, Order, OrderStatus, OrderStatusStep, TrackingIconKey } from '../types';

export type OrderStatusCategory =
  | 'quick'
  | 'fulfillment'
  | 'transit'
  | 'delay'
  | 'exception'
  | 'final';

export interface OrderStatusDefinition {
  key: OrderStatus;
  labelEn: string;
  labelBn: string;
  descriptionEn: string;
  descriptionBn: string;
  /** Hex accent color shared between Admin & Customer Tracking Page */
  color: string;
  /** Tailwind-friendly light tinted background hex */
  bgColor: string;
  /** Tailwind-friendly border hex */
  borderColor: string;
  /** Tailwind-friendly dark readable text hex on bgColor */
  textColor: string;
  iconKey: TrackingIconKey;
  category: OrderStatusCategory;
  defaultHubEn?: string;
  defaultHubBn?: string;
  /** If true, appears in the top 5 quick action row preserving screenshot colors */
  isQuickAction?: boolean;
  /** If true, appears inside the 26-status master list */
  isCore26?: boolean;
  /** Optional legacy alias key mapped to this definition */
  aliases?: string[];
  order: number;
}

/**
 * Exact 26-status DHR Bazar Order Workflow Catalog.
 * Core 5 quick action colors preserved verbatim:
 *   - Confirm:    Purple   (#7C3AED)
 *   - Processing: Orange   (#EA580C)
 *   - Shipped:    Sky Blue (#0284C7)
 *   - Delivered:  Green    (#16A34A)
 *   - Cancelled:  LightRed (#DC2626 on #FEF2F2)
 */
export const ORDER_STATUS_CATALOG: OrderStatusDefinition[] = [
  {
    key: 'Order Confirmed',
    labelEn: 'Order Confirmed',
    labelBn: 'অর্ডার কনফার্মড',
    descriptionEn: 'Your order has been verified and confirmed by DHR Bazar.',
    descriptionBn: 'আপনার অর্ডারটি যাচাই করে নিশ্চিত করা হয়েছে।',
    color: '#7C3AED',
    bgColor: '#F5F3FF',
    borderColor: '#DDD6FE',
    textColor: '#5B21B6',
    iconKey: 'check_circle',
    category: 'quick',
    defaultHubEn: 'DHR Bazar Order Desk',
    defaultHubBn: 'ডিএইচআর বাজার অর্ডার ডেস্ক',
    isQuickAction: true,
    isCore26: true,
    aliases: ['Confirmed'],
    order: 1,
  },
  {
    key: 'Processing',
    labelEn: 'Processing',
    labelBn: 'প্রসেসিং',
    descriptionEn: 'Your order is currently being processed by our fulfillment team.',
    descriptionBn: 'আমাদের টিম আপনার অর্ডারটি প্রসেস করছে।',
    color: '#EA580C',
    bgColor: '#FFF7ED',
    borderColor: '#FED7AA',
    textColor: '#9A3412',
    iconKey: 'clock',
    category: 'quick',
    defaultHubEn: 'DHR Bazar Fulfillment Hub',
    defaultHubBn: 'ডিএইচআর বাজার ফুলফিলমেন্ট হাব',
    isQuickAction: true,
    isCore26: true,
    order: 2,
  },
  {
    key: 'Preparing Order',
    labelEn: 'Preparing Order',
    labelBn: 'অর্ডার প্রস্তুত হচ্ছে',
    descriptionEn: 'Items are being picked and quality-checked from our warehouse.',
    descriptionBn: 'ওয়্যারহাউস থেকে পণ্য সংগ্রহ ও মান যাচাই করা হচ্ছে।',
    color: '#D97706',
    bgColor: '#FFFBEB',
    borderColor: '#FDE68A',
    textColor: '#92400E',
    iconKey: 'layers',
    category: 'fulfillment',
    defaultHubEn: 'DHR Bazar Warehouse',
    defaultHubBn: 'ডিএইচআর বাজার ওয়্যারহাউস',
    isCore26: true,
    order: 3,
  },
  {
    key: 'Packaging',
    labelEn: 'Packaging',
    labelBn: 'প্যাকেজিং চলছে',
    descriptionEn: 'Your products are being carefully packed for safe transit.',
    descriptionBn: 'নিরাপদ ডেলিভারির জন্য আপনার পণ্য যত্নসহকারে প্যাক করা হচ্ছে।',
    color: '#CA8A04',
    bgColor: '#FEFCE8',
    borderColor: '#FEF08A',
    textColor: '#854D0E',
    iconKey: 'package',
    category: 'fulfillment',
    defaultHubEn: 'DHR Bazar Packing Desk',
    defaultHubBn: 'ডিএইচআর বাজার প্যাকিং ডেস্ক',
    isCore26: true,
    aliases: ['Packaging in Progress'],
    order: 4,
  },
  {
    key: 'Packed Successfully',
    labelEn: 'Packed Successfully',
    labelBn: 'প্যাকিং সম্পন্ন',
    descriptionEn: 'Parcel is sealed, labeled, and verified successfully.',
    descriptionBn: 'পার্সেল সিল ও লেবেলিং সম্পন্ন হয়েছে।',
    color: '#65A30D',
    bgColor: '#F7FEE7',
    borderColor: '#D9F99D',
    textColor: '#3F6212',
    iconKey: 'package_check',
    category: 'fulfillment',
    defaultHubEn: 'DHR Bazar Packing Desk',
    defaultHubBn: 'ডিএইচআর বাজার প্যাকিং ডেস্ক',
    isCore26: true,
    order: 5,
  },
  {
    key: 'Ready for Pickup',
    labelEn: 'Ready for Pickup',
    labelBn: 'পিকআপের জন্য প্রস্তুত',
    descriptionEn: 'Your parcel is ready and waiting for courier pickup.',
    descriptionBn: 'আপনার পার্সেল কুরিয়ার পিকআপের জন্য প্রস্তুত আছে।',
    color: '#0D9488',
    bgColor: '#F0FDFA',
    borderColor: '#99F6E4',
    textColor: '#115E59',
    iconKey: 'box',
    category: 'fulfillment',
    defaultHubEn: 'DHR Bazar Dispatch Zone',
    defaultHubBn: 'ডিএইচআর বাজার ডিসপ্যাচ জোন',
    isCore26: true,
    order: 6,
  },
  {
    key: 'Handed Over to Courier',
    labelEn: 'Handed Over to Courier',
    labelBn: 'কুরিয়ারে হস্তান্তর',
    descriptionEn: 'Parcel has been officially handed over to our delivery partner.',
    descriptionBn: 'পার্সেলটি ডেলিভারি পার্টনারের কাছে হস্তান্তর করা হয়েছে।',
    color: '#0891B2',
    bgColor: '#ECFEFF',
    borderColor: '#A5F3FC',
    textColor: '#155E75',
    iconKey: 'send',
    category: 'transit',
    defaultHubEn: 'Courier Pickup Point',
    defaultHubBn: 'কুরিয়ার পিকআপ পয়েন্ট',
    isCore26: true,
    order: 7,
  },
  {
    key: 'Shipped',
    labelEn: 'Shipped',
    labelBn: 'শিপড',
    descriptionEn: 'Your parcel has been shipped and is on its way.',
    descriptionBn: 'আপনার পার্সেলটি শিপ করা হয়েছে এবং গন্তব্যের পথে রয়েছে।',
    color: '#0284C7',
    bgColor: '#F0F9FF',
    borderColor: '#BAE6FD',
    textColor: '#075985',
    iconKey: 'truck',
    category: 'quick',
    defaultHubEn: 'Courier Transit Network',
    defaultHubBn: 'কুরিয়ার ট্রানজিট নেটওয়ার্ক',
    isQuickAction: true,
    isCore26: true,
    aliases: ['Shipped to Courier'],
    order: 8,
  },
  {
    key: 'In Transit',
    labelEn: 'In Transit',
    labelBn: 'পথে রয়েছে',
    descriptionEn: 'Parcel is moving between courier hubs toward your city.',
    descriptionBn: 'পার্সেলটি আপনার এলাকার উদ্দেশ্যে ট্রানজিটে রয়েছে।',
    color: '#2563EB',
    bgColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    textColor: '#1E40AF',
    iconKey: 'navigation',
    category: 'transit',
    defaultHubEn: 'Regional Transit Line',
    defaultHubBn: 'আঞ্চলিক ট্রানজিট লাইন',
    isCore26: true,
    order: 9,
  },
  {
    key: 'Reached Sorting Center',
    labelEn: 'Reached Sorting Center',
    labelBn: 'সর্টিং সেন্টারে পৌঁছেছে',
    descriptionEn: 'Parcel arrived at the courier sorting center for route dispatch.',
    descriptionBn: 'পার্সেলটি রুট বাছাইয়ের জন্য সর্টিং সেন্টারে পৌঁছেছে।',
    color: '#4F46E5',
    bgColor: '#EEF2FF',
    borderColor: '#C7D2FE',
    textColor: '#3730A3',
    iconKey: 'warehouse',
    category: 'transit',
    defaultHubEn: 'Sorting Center',
    defaultHubBn: 'সর্টিং সেন্টার',
    isCore26: true,
    order: 10,
  },
  {
    key: 'Reached Local Hub',
    labelEn: 'Reached Local Hub',
    labelBn: 'স্থানীয় হাবে পৌঁছেছে',
    descriptionEn: 'Parcel reached the delivery hub nearest to your address.',
    descriptionBn: 'পার্সেলটি আপনার ঠিকানার নিকটস্থ ডেলিভারি হাবে পৌঁছেছে।',
    color: '#6366F1',
    bgColor: '#EEF2FF',
    borderColor: '#C7D2FE',
    textColor: '#3730A3',
    iconKey: 'map_pin',
    category: 'transit',
    defaultHubEn: 'Local Delivery Hub',
    defaultHubBn: 'স্থানীয় ডেলিভারি হাব',
    isCore26: true,
    order: 11,
  },
  {
    key: 'At DHR Bazar Central Hub',
    labelEn: 'At DHR Bazar Central Hub',
    labelBn: 'ডিএইচআর বাজার সেন্ট্রাল হাবে',
    descriptionEn: 'Your parcel is currently scanned at DHR Bazar Central Hub.',
    descriptionBn: 'আপনার পার্সেলটি বর্তমানে ডিএইচআর বাজার সেন্ট্রাল হাবে রয়েছে।',
    color: '#9333EA',
    bgColor: '#FAF5FF',
    borderColor: '#E9D5FF',
    textColor: '#6B21A8',
    iconKey: 'building',
    category: 'transit',
    defaultHubEn: 'DHR Bazar Central Hub',
    defaultHubBn: 'ডিএইচআর বাজার সেন্ট্রাল হাব',
    isCore26: true,
    order: 12,
  },
  {
    key: 'Out for Delivery',
    labelEn: 'Out for Delivery',
    labelBn: 'ডেলিভারির জন্য বের হয়েছে',
    descriptionEn: 'Our rider is on the way to deliver your parcel today.',
    descriptionBn: 'আমাদের রাইডার আজ আপনার পার্সেল পৌঁছে দিতে বের হয়েছেন।',
    color: '#10B981',
    bgColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    textColor: '#065F46',
    iconKey: 'truck',
    category: 'transit',
    defaultHubEn: 'Local Delivery Route',
    defaultHubBn: 'স্থানীয় ডেলিভারি রুট',
    isCore26: true,
    order: 13,
  },
  {
    key: 'Delivery Attempted',
    labelEn: 'Delivery Attempted',
    labelBn: 'ডেলিভারির চেষ্টা করা হয়েছে',
    descriptionEn: 'A delivery attempt was made. Our team will re-attempt shortly.',
    descriptionBn: 'ডেলিভারির চেষ্টা করা হয়েছিল। শীঘ্রই পুনরায় যোগাযোগ করা হবে।',
    color: '#F59E0B',
    bgColor: '#FFFBEB',
    borderColor: '#FDE68A',
    textColor: '#92400E',
    iconKey: 'flag',
    category: 'delay',
    isCore26: true,
    order: 14,
  },
  {
    key: 'Delivery Delayed',
    labelEn: 'Delivery Delayed',
    labelBn: 'ডেলিভারি বিলম্বিত',
    descriptionEn: 'Delivery is slightly delayed. We apologize for the inconvenience.',
    descriptionBn: 'ডেলিভারি কিছুটা বিলম্বিত হচ্ছে। অসুবিধার জন্য আমরা দুঃখিত।',
    color: '#C2410C',
    bgColor: '#FFF7ED',
    borderColor: '#FDBA74',
    textColor: '#9A3412',
    iconKey: 'alert_triangle',
    category: 'delay',
    isCore26: true,
    order: 15,
  },
  {
    key: 'Delayed Due to Rain',
    labelEn: 'Delayed Due to Rain',
    labelBn: 'বৃষ্টির কারণে বিলম্ব',
    descriptionEn: 'Delivery is paused briefly due to heavy rain and weather conditions.',
    descriptionBn: 'প্রবল বৃষ্টি ও আবহাওয়ার কারণে ডেলিভারিতে কিছুটা বিলম্ব হচ্ছে।',
    color: '#475569',
    bgColor: '#F1F5F9',
    borderColor: '#CBD5E1',
    textColor: '#1E293B',
    iconKey: 'cloud_rain',
    category: 'delay',
    isCore26: true,
    order: 16,
  },
  {
    key: 'Delayed Due to Traffic',
    labelEn: 'Delayed Due to Traffic',
    labelBn: 'যানজটের কারণে বিলম্ব',
    descriptionEn: 'Our rider is delayed due to heavy traffic on the delivery route.',
    descriptionBn: 'রাস্তায় অতিরিক্ত যানজটের কারণে ডেলিভারিতে সামান্য বিলম্ব হচ্ছে।',
    color: '#B45309',
    bgColor: '#FFFBEB',
    borderColor: '#FCD34D',
    textColor: '#78350F',
    iconKey: 'traffic',
    category: 'delay',
    isCore26: true,
    order: 17,
  },
  {
    key: 'Technical/System Issue',
    labelEn: 'Technical/System Issue',
    labelBn: 'প্রযুক্তিগত সমস্যা',
    descriptionEn: 'Order update is briefly delayed due to a technical/system issue.',
    descriptionBn: 'কারিগরি সমস্যার কারণে আপডেট দিতে কিছুটা দেরি হচ্ছে।',
    color: '#52525B',
    bgColor: '#F4F4F5',
    borderColor: '#D4D4D8',
    textColor: '#27272A',
    iconKey: 'wrench',
    category: 'delay',
    isCore26: true,
    order: 18,
  },
  {
    key: 'Order Temporarily On Hold',
    labelEn: 'Order Temporarily On Hold',
    labelBn: 'অর্ডার সাময়িক স্থগিত',
    descriptionEn: 'Your order is temporarily placed on hold for verification.',
    descriptionBn: 'যাচাইকরণের জন্য আপনার অর্ডারটি সাময়িকভাবে স্থগিত রাখা হয়েছে।',
    color: '#A16207',
    bgColor: '#FEFCE8',
    borderColor: '#FDE047',
    textColor: '#713F12',
    iconKey: 'pause',
    category: 'exception',
    isCore26: true,
    order: 19,
  },
  {
    key: 'Customer Unavailable',
    labelEn: 'Customer Unavailable',
    labelBn: 'গ্রাহককে পাওয়া যায়নি',
    descriptionEn: 'Our rider could not reach you at the delivery phone/address.',
    descriptionBn: 'ফোন বা ঠিকানায় গ্রাহকের সাথে যোগাযোগ করা সম্ভব হয়নি।',
    color: '#BE185D',
    bgColor: '#FDF2F8',
    borderColor: '#FBCFE8',
    textColor: '#9D174D',
    iconKey: 'user_x',
    category: 'exception',
    isCore26: true,
    order: 20,
  },
  {
    key: 'Address Verification Required',
    labelEn: 'Address Verification Required',
    labelBn: 'ঠিকানা যাচাই প্রয়োজন',
    descriptionEn: 'Please confirm your exact delivery address with our support team.',
    descriptionBn: 'অনুগ্রহ করে আমাদের সাপোর্ট টিমের সাথে সঠিক ঠিকানা নিশ্চিত করুন।',
    color: '#E11D48',
    bgColor: '#FFF1F2',
    borderColor: '#FECDD3',
    textColor: '#9F1239',
    iconKey: 'map_pin_alert',
    category: 'exception',
    isCore26: true,
    order: 21,
  },
  {
    key: 'Rescheduled for Delivery',
    labelEn: 'Rescheduled for Delivery',
    labelBn: 'পুনঃনির্ধারিত ডেলিভারি',
    descriptionEn: 'Delivery has been rescheduled for the next available slot.',
    descriptionBn: 'পরবর্তী সুবিধাজনক সময়ে ডেলিভারি পুনঃনির্ধারণ করা হয়েছে।',
    color: '#0E7490',
    bgColor: '#ECFEFF',
    borderColor: '#67E8F9',
    textColor: '#155E75',
    iconKey: 'calendar',
    category: 'exception',
    isCore26: true,
    order: 22,
  },
  {
    key: 'Returned to Hub',
    labelEn: 'Returned to Hub',
    labelBn: 'হাবে ফেরত এসেছে',
    descriptionEn: 'Parcel has been returned to the courier hub.',
    descriptionBn: 'পার্সেলটি পুনরায় কুরিয়ার হাবে ফেরত এসেছে।',
    color: '#9F1239',
    bgColor: '#FFF1F2',
    borderColor: '#FDA4AF',
    textColor: '#881337',
    iconKey: 'rotate_ccw',
    category: 'exception',
    aliases: ['Returned'],
    isCore26: true,
    order: 23,
  },
  {
    key: 'Return Processing',
    labelEn: 'Return Processing',
    labelBn: 'রিটার্ন প্রসেসিং',
    descriptionEn: 'Return request is being processed by DHR Bazar.',
    descriptionBn: 'আপনার রিটার্ন প্রক্রিয়াধীন রয়েছে।',
    color: '#BE123C',
    bgColor: '#FFF1F2',
    borderColor: '#FECDD3',
    textColor: '#9F1239',
    iconKey: 'rotate_cw',
    category: 'exception',
    isCore26: true,
    order: 24,
  },
  {
    key: 'Successfully Delivered',
    labelEn: 'Successfully Delivered',
    labelBn: 'সফলভাবে ডেলিভার্ড',
    descriptionEn: 'Your parcel has been delivered successfully. Thank you for shopping with DHR Bazar!',
    descriptionBn: 'আপনার পার্সেল সফলভাবে পৌঁছে দেওয়া হয়েছে। ডিএইচআর বাজারের সাথে থাকার জন্য ধন্যবাদ!',
    color: '#16A34A',
    bgColor: '#F0FDF4',
    borderColor: '#BBF7D0',
    textColor: '#166534',
    iconKey: 'shield_check',
    category: 'quick',
    defaultHubEn: 'Customer Address',
    defaultHubBn: 'গ্রাহকের ঠিকানা',
    isQuickAction: true,
    isCore26: true,
    aliases: ['Delivered'],
    order: 25,
  },
  {
    key: 'Cancelled',
    labelEn: 'Cancelled',
    labelBn: 'বাতিল',
    descriptionEn: 'This order has been cancelled.',
    descriptionBn: 'এই অর্ডারটি বাতিল করা হয়েছে।',
    color: '#DC2626',
    bgColor: '#FEF2F2',
    borderColor: '#FECACA',
    textColor: '#B91C1C',
    iconKey: 'x_circle',
    category: 'quick',
    isQuickAction: true,
    isCore26: true,
    order: 26,
  },
];

export const ORDER_STATUS_CATEGORY_LABELS: Record<
  OrderStatusCategory,
  { en: string; bn: string }
> = {
  quick: { en: 'Primary Actions', bn: 'মূল অ্যাকশন' },
  fulfillment: { en: 'Warehouse & Packing', bn: 'প্রস্তুতি ও প্যাকিং' },
  transit: { en: 'Shipping & Transit', bn: 'শিপিং ও ট্রানজিট' },
  delay: { en: 'Delays & Weather', bn: 'বিলম্ব ও আবহাওয়া' },
  exception: { en: 'Hold, Address & Returns', bn: 'হোল্ড, ঠিকানা ও রিটার্ন' },
  final: { en: 'Final', bn: 'চূড়ান্ত' },
};

export const ORDER_STATUS_COLOR_PRESETS = [
  '#7C3AED', // Purple
  '#EA580C', // Orange
  '#0284C7', // Sky Blue
  '#16A34A', // Green
  '#DC2626', // Red
  '#2563EB', // Royal Blue
  '#0D9488', // Teal
  '#D97706', // Amber
  '#DB2777', // Pink
  '#4F46E5', // Indigo
  '#65A30D', // Lime
  '#475569', // Slate
];

/**
 * Helper to derive soft background/border/text styling from any hex color.
 */
export function buildSoftStatusStyle(hex?: string): {
  color: string;
  bgColor: string;
  borderColor: string;
  textColor: string;
} {
  const safeHex = /^#[0-9a-fA-F]{6}$/.test((hex || '').trim()) ? (hex || '').trim() : '#52525B';
  return {
    color: safeHex,
    bgColor: `${safeHex}14`,
    borderColor: `${safeHex}45`,
    textColor: safeHex,
  };
}

export interface ResolvedStatusMeta {
  key: string;
  labelEn: string;
  labelBn: string;
  descriptionEn: string;
  descriptionBn: string;
  color: string;
  bgColor: string;
  borderColor: string;
  textColor: string;
  iconKey: TrackingIconKey;
  isCustom: boolean;
}

export function resolveOrderStatusMeta(
  statusKey: string,
  customStatuses: CustomOrderStatus[] = [],
  fallback?: {
    labelEn?: string;
    labelBn?: string;
    descriptionEn?: string;
    descriptionBn?: string;
    color?: string;
    iconKey?: TrackingIconKey;
  }
): ResolvedStatusMeta {
  const cleanKey = (statusKey || '').trim();
  const lower = cleanKey.toLowerCase();

  // 1. Check built-in 26 catalog + aliases
  const builtIn = ORDER_STATUS_CATALOG.find(
    (s) =>
      s.key.toLowerCase() === lower ||
      (s.aliases && s.aliases.some((a) => a.toLowerCase() === lower))
  );
  if (builtIn) {
    return {
      key: builtIn.key,
      labelEn: fallback?.labelEn || builtIn.labelEn,
      labelBn: fallback?.labelBn || builtIn.labelBn,
      descriptionEn: fallback?.descriptionEn || builtIn.descriptionEn,
      descriptionBn: fallback?.descriptionBn || builtIn.descriptionBn,
      color: fallback?.color || builtIn.color,
      bgColor: fallback?.color ? buildSoftStatusStyle(fallback.color).bgColor : builtIn.bgColor,
      borderColor: fallback?.color
        ? buildSoftStatusStyle(fallback.color).borderColor
        : builtIn.borderColor,
      textColor: fallback?.color ? fallback.color : builtIn.textColor,
      iconKey: fallback?.iconKey || builtIn.iconKey,
      isCustom: false,
    };
  }

  // 2. Check legacy "Order Received"
  if (lower === 'order received') {
    return {
      key: 'Order Received',
      labelEn: fallback?.labelEn || 'Order Received',
      labelBn: fallback?.labelBn || 'অর্ডার গ্রহণ করা হয়েছে',
      descriptionEn:
        fallback?.descriptionEn || 'Your order has been placed and received by DHR Bazar.',
      descriptionBn:
        fallback?.descriptionBn || 'আপনার অর্ডারটি ডিএইচআর বাজারে সফলভাবে জমা হয়েছে।',
      color: fallback?.color || '#4F46E5',
      bgColor: '#EEF2FF',
      borderColor: '#C7D2FE',
      textColor: '#3730A3',
      iconKey: fallback?.iconKey || 'package_check',
      isCustom: false,
    };
  }

  // 3. Check custom Firestore statuses
  const custom = customStatuses.find(
    (c) => c.key.toLowerCase() === lower || c.id.toLowerCase() === lower
  );
  if (custom) {
    const soft = buildSoftStatusStyle(fallback?.color || custom.color);
    return {
      key: custom.key,
      labelEn: fallback?.labelEn || custom.nameEn,
      labelBn: fallback?.labelBn || custom.nameBn || custom.nameEn,
      descriptionEn: fallback?.descriptionEn || custom.descriptionEn || '',
      descriptionBn: fallback?.descriptionBn || custom.descriptionBn || custom.descriptionEn || '',
      color: soft.color,
      bgColor: soft.bgColor,
      borderColor: soft.borderColor,
      textColor: soft.textColor,
      iconKey: fallback?.iconKey || custom.iconKey || 'sparkles',
      isCustom: true,
    };
  }

  // 4. Snapshot fallback (keeps deleted custom statuses visually intact in historical timelines!)
  const soft = buildSoftStatusStyle(fallback?.color || '#64748B');
  return {
    key: cleanKey || 'Order Received',
    labelEn: fallback?.labelEn || cleanKey || 'Order Update',
    labelBn: fallback?.labelBn || fallback?.labelEn || cleanKey || 'অর্ডার আপডেট',
    descriptionEn: fallback?.descriptionEn || '',
    descriptionBn: fallback?.descriptionBn || fallback?.descriptionEn || '',
    color: soft.color,
    bgColor: soft.bgColor,
    borderColor: soft.borderColor,
    textColor: soft.textColor,
    iconKey: fallback?.iconKey || 'package_check',
    isCustom: true,
  };
}

export function resolveHistoryStepMeta(
  step: OrderStatusStep,
  customStatuses: CustomOrderStatus[] = []
): ResolvedStatusMeta {
  return resolveOrderStatusMeta(step.status, customStatuses, {
    labelEn: step.labelEn,
    labelBn: step.labelBn,
    descriptionEn: step.descriptionEn || step.noteEn,
    descriptionBn: step.descriptionBn || step.noteBn,
    color: step.color,
    iconKey: step.iconKey,
  });
}

export function isTerminalDeliveredStatus(status: string): boolean {
  const s = (status || '').toLowerCase();
  return s === 'delivered' || s === 'successfully delivered';
}

export function isCancelledStatus(status: string): boolean {
  return (status || '').toLowerCase() === 'cancelled';
}

/**
 * Generates an unguessable URL-safe cryptographic tracking token (32+ chars).
 */
export function generateSecureTrackingToken(): string {
  const bytes = new Uint8Array(24);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    throw new Error('Cryptographic random generator is unavailable in this environment.');
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function resolveCanonicalOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return 'https://dhr-bazar.vercel.app';
}

export function buildTrackingUrl(tokenOrId: string, origin?: string): string {
  const clean = encodeURIComponent((tokenOrId || '').trim());
  const base = (origin || resolveCanonicalOrigin()).replace(/\/+$/, '');
  return `${base}/track/${clean}`;
}

export function buildTrackingShareTemplates(
  order: Pick<Order, 'id' | 'trackingId' | 'customerName'>,
  trackingUrl: string
): {
  whatsappText: string;
  smsBn: string;
  smsEn: string;
} {
  const name = order.customerName || 'Customer';
  const orderId = order.id;
  const trackingId = order.trackingId;
  return {
    whatsappText:
      `আসসালামু আলাইকুম ${name}!\n` +
      `DHR Bazar-এ আপনার অর্ডারটি সফলভাবে প্রসেস হচ্ছে।\n` +
      `Order ID: #${orderId}\n` +
      `Tracking ID: ${trackingId}\n` +
      `লাইভ ট্র্যাকিং লিংক: ${trackingUrl}\n\n` +
      `ধন্যবাদ — DHR Bazar`,
    smsBn:
      `DHR Bazar: প্রিয় ${name}, আপনার অর্ডার #${orderId} (Tracking: ${trackingId}) লাইভ ট্র্যাক করুন: ${trackingUrl}`,
    smsEn:
      `DHR Bazar: Hi ${name}, track your order #${orderId} (Tracking: ${trackingId}) live at: ${trackingUrl}`,
  };
}

export function localizeStatusLabel(
  meta: ResolvedStatusMeta,
  lang: Language
): string {
  return lang === 'bn' ? meta.labelBn || meta.labelEn : meta.labelEn || meta.labelBn;
}
