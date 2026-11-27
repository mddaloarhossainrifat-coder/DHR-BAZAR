export type Language = 'en' | 'bn';

export type OrderStatus =
  | 'Order Received'
  | 'Confirmed'
  | 'Packaging in Progress'
  | 'Shipped to Courier'
  | 'Delivered'
  | 'Cancelled';

export interface ProductColor {
  nameEn: string;
  nameBn: string;
  hex: string;
}

export interface Product {
  id: string;
  sku: string;
  nameEn: string;
  nameBn: string;
  descriptionEn: string;
  descriptionBn: string;
  categoryId: string;
  categoryEn: string;
  categoryBn: string;
  price: number;
  discountPrice?: number;
  images: string[];
  videoUrl?: string;
  sizes: string[];
  colors: ProductColor[];
  variantStock: Record<string, number>; // key: `${size}_${colorNameEn}`
  totalStock: number;
  rating: number;
  reviewCount: number;
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isSpecialOffer: boolean;
  isPublished: boolean;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  nameEn: string;
  nameBn: string;
  slug: string;
  image?: string;
  order: number;
  isActive: boolean;
}

export interface Banner {
  id: string;
  titleEn: string;
  titleBn: string;
  subtitleEn: string;
  subtitleBn: string;
  ctaTextEn: string;
  ctaTextBn: string;
  ctaLink: string;
  image: string;
  order: number;
  isActive: boolean;
}

export interface CartItem {
  key: string; // `${productId}_${size}_${color}`
  productId: string;
  sku: string;
  nameEn: string;
  nameBn: string;
  image: string;
  size: string;
  color: string;
  colorHex: string;
  unitPrice: number;
  quantity: number;
  maxStock: number;
}

export interface OrderItem {
  productId: string;
  sku: string;
  nameEn: string;
  nameBn: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
  image?: string;
}

export interface OrderStatusStep {
  status: OrderStatus;
  timestamp: string;
  noteEn?: string;
  noteBn?: string;
}

export interface Order {
  id: string;
  trackingId: string;
  userId?: string;
  isGuest: boolean;
  customerName: string;
  phone: string;
  phoneLast4: string;
  country: string;
  division: string;
  district: string;
  upazila: string;
  area: string;
  detailedAddress: string;
  instructions?: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  couponCode?: string;
  deliveryCharge: number;
  total: number;
  paymentMethod: 'COD';
  status: OrderStatus;
  statusHistory: OrderStatusStep[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TrackingLookup {
  lookupKey: string;
  trackingId: string;
  orderId: string;
  division: string;
  itemCount: number;
  total: number;
  status: OrderStatus;
  statusHistory: OrderStatusStep[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavedAddress {
  id: string;
  label: string;
  customerName: string;
  phone: string;
  division: string;
  district: string;
  upazila: string;
  area: string;
  detailedAddress: string;
}

export interface CustomerProfile {
  uid: string;
  name: string;
  email?: string;
  phone?: string;
  savedAddresses: SavedAddress[];
  wishlistIds: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  isApproved: boolean;
  createdAt?: unknown;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrder: number;
  isActive: boolean;
  expiresAt?: string;
}

export interface LocationArea {
  id: string;
  nameEn: string;
  nameBn: string;
  isActive: boolean;
}

export interface LocationUpazila {
  id: string;
  nameEn: string;
  nameBn: string;
  isActive: boolean;
  areas: LocationArea[];
}

export interface LocationDistrict {
  id: string;
  nameEn: string;
  nameBn: string;
  isActive: boolean;
  upazilas: LocationUpazila[];
}

export interface LocationDivision {
  id: string;
  nameEn: string;
  nameBn: string;
  isActive: boolean;
  districts: LocationDistrict[];
}

export interface ThemeConfig {
  presetId: string;
  nameEn: string;
  nameBn: string;
  canvasColor: string;
  surfaceColor: string;
  cardColor: string;
  textColor: string;
  mutedColor: string;
  accentColor: string;
  accentFgColor: string;
}

export interface DeliverySettings {
  insideDhakaCharge: number;
  outsideDhakaCharge: number;
  freeDeliveryThreshold: number;
  estimatedInsideDhakaDays: string;
  estimatedOutsideDhakaDays: string;
}

export interface ContactSettings {
  phone: string;
  whatsapp: string;
  email: string;
  addressEn: string;
  addressBn: string;
  facebookUrl: string;
  portfolioUrl: string;
}

export interface FooterSettings {
  bioEn: string;
  bioBn: string;
  creditText: string;
  copyrightText: string;
  showPortfolioLink: boolean;
}

export interface LanguageSettings {
  defaultLanguage: Language;
  showSwitcher: boolean;
}

export interface AnimationSettings {
  shoppingBagEnabled: boolean;
  shoppingBagLottieUrl: string;
  deliveryTruckEnabled: boolean;
  deliveryTruckLottieUrl: string;
  menuIconEnabled: boolean;
  searchFeedbackEnabled: boolean;
  orderProgressEnabled: boolean;
  orderSuccessEnabled: boolean;
  orderSuccessLottieUrl: string;
}

export interface WebsiteSettings {
  storeNameEn: string;
  storeNameBn: string;
  announcementEn: string;
  announcementBn: string;
  showAnnouncement: boolean;
  lowStockThreshold: number;
}

export interface LogoSettings {
  desktopLogoUrl: string;
  mobileLogoUrl: string;
  previousDesktopLogoUrl: string;
  previousMobileLogoUrl: string;
  desktopHeightPx: number;
  mobileHeightPx: number;
  alignment: 'left' | 'center';
  showBrandTextWithLogo: boolean;
}

export interface AllSettings {
  theme: ThemeConfig;
  delivery: DeliverySettings;
  contact: ContactSettings;
  footer: FooterSettings;
  language: LanguageSettings;
  animations: AnimationSettings;
  website: WebsiteSettings;
  logo: LogoSettings;
}

export type AdminRole = 'super_admin' | 'admin' | 'manager' | 'staff';

export type AdminModuleKey =
  | 'overview'
  | 'preview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'reviews'
  | 'coupons'
  | 'inventory'
  | 'banners'
  | 'logo'
  | 'locations'
  | 'delivery'
  | 'theme'
  | 'language'
  | 'footer'
  | 'contact'
  | 'animations'
  | 'memos'
  | 'website'
  | 'admins';

export interface AdminUser {
  uid: string;
  name: string;
  email?: string;
  phone?: string;
  photoURL?: string;
  authType: 'google' | 'mobile_password';
  role: AdminRole;
  permissions: AdminModuleKey[];
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminInvite {
  email: string;
  name: string;
  role: 'admin' | 'manager' | 'staff';
  permissions: AdminModuleKey[];
  active: boolean;
  createdAt?: unknown;
}

export interface AdminNotification {
  id: string;
  type: 'new_order' | 'status_update' | 'low_stock' | 'system';
  titleEn: string;
  titleBn: string;
  messageEn?: string;
  messageBn?: string;
  relatedId?: string;
  read: boolean;
  createdAt?: unknown;
}

export interface AdminAuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: AdminRole;
  action: string;
  targetType: string;
  targetId?: string;
  details: string;
  createdAt?: unknown;
}
