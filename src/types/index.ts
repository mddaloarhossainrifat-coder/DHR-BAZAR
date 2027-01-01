export type Language = 'en' | 'bn';

export type OrderStatus =
  | 'Order Received'
  | 'Confirmed'
  | 'Packaging in Progress'
  | 'Shipped to Courier'
  | 'Delivered'
  | 'Returned'
  | 'Cancelled'
  | (string & {});

export type TrackingIconKey =
  | 'package_check'
  | 'package'
  | 'truck'
  | 'map_pin'
  | 'home'
  | 'check_circle'
  | 'clock'
  | 'rotate_ccw'
  | 'sparkles'
  | 'box'
  | 'send'
  | 'warehouse'
  | 'building'
  | 'navigation'
  | 'alert_triangle'
  | 'cloud_rain'
  | 'traffic'
  | 'wrench'
  | 'pause'
  | 'user_x'
  | 'map_pin_alert'
  | 'calendar'
  | 'rotate_cw'
  | 'x_circle'
  | 'shield_check'
  | 'layers'
  | 'flag';

export interface CustomOrderStatus {
  id: string;
  key: string;
  nameEn: string;
  nameBn: string;
  descriptionEn?: string;
  descriptionBn?: string;
  color: string;
  iconKey: TrackingIconKey;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RiderInfo {
  name?: string;
  phone?: string;
  note?: string;
  updatedAtIso?: string;
}

export interface OrderCustomMessage {
  id: string;
  message: string;
  createdAtIso: string;
  updatedBy?: string;
}

export interface OrderTrackingItemSummary {
  productId: string;
  nameEn: string;
  nameBn: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
  image?: string;
}

export interface OrderPushLog {
  id: string;
  orderId: string;
  trackingId: string;
  eventId: string;
  title: string;
  message: string;
  sentCount: number;
  failedCount: number;
  expiredRemoved: number;
  totalSubscribers: number;
  provider: string;
  sentByUid: string;
  sentByName?: string;
  createdAt?: unknown;
  createdAtIso: string;
}

export interface TrackingStatusTemplate {
  id: string;
  key: string;
  labelEn: string;
  labelBn: string;
  defaultNoteEn?: string;
  defaultNoteBn?: string;
  defaultDestinationEn?: string;
  defaultDestinationBn?: string;
  iconKey: TrackingIconKey;
  order: number;
  isActive: boolean;
}

export interface ProductColor {
  nameEn: string;
  nameBn: string;
  hex: string;
}

export interface ProductAttribute {
  nameEn: string;
  nameBn: string;
  valueEn: string;
  valueBn: string;
}

export interface Product {
  id: string;
  sku: string;
  slug?: string;
  nameEn: string;
  nameBn: string;
  shortDescriptionEn?: string;
  shortDescriptionBn?: string;
  descriptionEn: string;
  descriptionBn: string;
  seoTitle?: string;
  seoDescription?: string;
  categoryId: string;
  categoryEn: string;
  categoryBn: string;
  subcategoryId?: string;
  subcategoryEn?: string;
  subcategoryBn?: string;
  brand?: string;
  material?: string;
  tags?: string[];
  price: number;
  discountPrice?: number;
  images: string[];
  videoUrl?: string;
  videos?: string[];
  sizes: string[];
  colors: ProductColor[];
  attributes?: ProductAttribute[];
  variantStock: Record<string, number>; // key: `${size}_${colorNameEn}`
  variantPrices?: Record<string, number>; // key: `${size}_${colorNameEn}` or size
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
  parentId?: string;
  descriptionEn?: string;
  descriptionBn?: string;
  isFeatured?: boolean;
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
  mobileImage?: string;
  imagePosition?: string;
  mobileImagePosition?: string;
  imageFit?: 'cover' | 'contain';
  aspectRatio?: 'auto' | '16/9' | '21/9' | '4/3' | '3/2' | '3/1';
  overlayColor?: string;
  overlayOpacity?: number;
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
  labelEn?: string;
  labelBn?: string;
  descriptionEn?: string;
  descriptionBn?: string;
  color?: string;
  customMessage?: string;
  updatedBy?: string;
  noteEn?: string;
  noteBn?: string;
  destinationEn?: string;
  destinationBn?: string;
  iconKey?: TrackingIconKey;
}

export interface Order {
  id: string;
  trackingId: string;
  trackingToken?: string;
  trackingUrl?: string;
  userId?: string;
  isGuest: boolean;
  customerName: string;
  phone: string;
  altPhone?: string;
  email?: string;
  phoneLast4: string;
  country: string;
  division: string;
  divisionId?: string;
  district: string;
  districtId?: string;
  upazila: string;
  upazilaId?: string;
  upazilaType?: 'upazila' | 'thana';
  unionOrMunicipality?: string;
  unionId?: string;
  cityCorporationId?: string;
  ward?: string;
  area: string;
  postalCode?: string;
  detailedAddress: string;
  instructions?: string;
  adminNotes?: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  couponCode?: string;
  deliveryCharge: number;
  deliveryMethod?: string;
  total: number;
  paymentMethod: 'COD';
  paymentStatus?: 'Pending' | 'Paid' | 'Unpaid' | 'Refunded';
  status: OrderStatus;
  statusColor?: string;
  statusDescriptionEn?: string;
  statusDescriptionBn?: string;
  customStatusLabelEn?: string;
  customStatusLabelBn?: string;
  customMessage?: string;
  customMessages?: OrderCustomMessage[];
  riderInfo?: RiderInfo;
  destinationEn?: string;
  destinationBn?: string;
  iconKey?: TrackingIconKey;
  carrierName?: string;
  estimatedDelivery?: string;
  statusHistory: OrderStatusStep[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TrackingLookup {
  lookupKey: string;
  trackingId: string;
  trackingToken?: string;
  orderId: string;
  division: string;
  deliveryAreaSummary?: string;
  destinationEn?: string;
  destinationBn?: string;
  itemCount: number;
  total: number;
  orderDateIso?: string;
  itemsSummary?: OrderTrackingItemSummary[];
  status: OrderStatus;
  statusColor?: string;
  statusDescriptionEn?: string;
  statusDescriptionBn?: string;
  customStatusLabelEn?: string;
  customStatusLabelBn?: string;
  customMessage?: string;
  riderName?: string;
  riderPhone?: string;
  riderNote?: string;
  iconKey?: TrackingIconKey;
  carrierName?: string;
  estimatedDelivery?: string;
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
  username?: string;
  email?: string;
  phone?: string;
  photoURL?: string;
  authType?: 'google' | 'mobile_password';
  savedAddresses: SavedAddress[];
  wishlistIds: string[];
  rewardPoints?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomerAuthSettings {
  mobileLoginEnabled: boolean;
  registrationEnabled: boolean;
  googleLoginEnabled: boolean;
  facebookDisplayEnabled: boolean;
  githubDisplayEnabled: boolean;
  recoveryWhatsappNumber: string;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  images?: string[];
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
  locationType?: 'upazila' | 'thana';
  cityCorporationId?: string;
  bbsCode?: string;
  areas: LocationArea[];
}

export interface LocationDistrict {
  id: string;
  nameEn: string;
  nameBn: string;
  isActive: boolean;
  bbsCode?: string;
  upazilas: LocationUpazila[];
}

export interface LocationDivision {
  id: string;
  nameEn: string;
  nameBn: string;
  isActive: boolean;
  bbsCode?: string;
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
  secondaryPhone?: string;
  whatsapp: string;
  email: string;
  supportEmail?: string;
  businessEmail?: string;
  addressEn: string;
  addressBn: string;
  facebookUrl: string;
  instagramUrl?: string;
  youtubeUrl?: string;
  tiktokUrl?: string;
  otherSocialUrl?: string;
  portfolioUrl: string;
  contactNoteEn?: string;
  contactNoteBn?: string;
  showOnFooter?: boolean;
  showOnContactPage?: boolean;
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
  scrollRevealEnabled?: boolean;
  scrollRevealStyle?: 'fade-up' | 'fade-in' | 'slide-left' | 'zoom-subtle' | 'none';
  scrollRevealDurationMs?: number;
  scrollRevealDelayMs?: number;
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

export interface HomeSectionConfig {
  id: 'banners' | 'categories' | 'quickDeal' | 'featured' | 'trustAndReviews';
  titleEn: string;
  titleBn: string;
  enabled: boolean;
  order: number;
}

export interface NavItemConfig {
  id: string;
  labelEn: string;
  labelBn: string;
  path: string;
  enabled: boolean;
  order: number;
}

export interface NavigationSettings {
  headerLinks: NavItemConfig[];
  footerQuickLinks: NavItemConfig[];
}

export interface PromotionSettings {
  enabled: boolean;
  badgeEn: string;
  badgeBn: string;
  titleEn: string;
  titleBn: string;
  subtitleEn: string;
  subtitleBn: string;
  ctaTextEn: string;
  ctaTextBn: string;
  ctaLink: string;
}

export interface AnnouncementSettings {
  enabled: boolean;
  textEn: string;
  textBn: string;
  link?: string;
  icon?: string;
  bgColor: string;
  textColor: string;
  scrolling: boolean;
  startAt?: string;
  endAt?: string;
}

export interface FlashSaleSettings {
  enabled: boolean;
  campaignNameEn: string;
  campaignNameBn: string;
  subtitleEn?: string;
  subtitleBn?: string;
  discountBadgeEn: string;
  discountBadgeBn: string;
  discountPercent: number;
  startAt: string;
  endAt: string;
  productIds: string[];
  bannerColor: string;
  textColor: string;
}

export interface PopupSlide {
  id: string;
  type: 'image' | 'video';
  url: string;
  captionEn?: string;
  captionBn?: string;
  linkUrl?: string;
}

export type PopupFrequency = 'once_session' | 'once_day' | 'once_visitor' | 'always';
export type PopupDeviceTarget = 'both' | 'desktop' | 'mobile';

export interface PopupCampaign {
  id: string;
  name: string;
  headlineEn: string;
  headlineBn: string;
  descriptionEn: string;
  descriptionBn: string;
  slides: PopupSlide[];
  ctaTextEn: string;
  ctaTextBn: string;
  ctaLink: string;
  secondaryCtaTextEn?: string;
  secondaryCtaTextBn?: string;
  secondaryCtaLink?: string;
  maxWidthPx: number;
  heightMode: 'auto' | 'compact' | 'tall';
  glassOpacity: number;
  backdropBlurPx: number;
  borderOpacity: number;
  textColor: string;
  buttonBgColor: string;
  buttonTextColor: string;
  overlayOpacity: number;
  delaySeconds: number;
  startAt?: string;
  endAt?: string;
  frequency: PopupFrequency;
  deviceTarget: PopupDeviceTarget;
  targetPages: string[];
  priority: number;
  enabled: boolean;
}

export interface PopupSettings {
  campaigns: PopupCampaign[];
}

export interface SeoPageOverride {
  path: string;
  titleEn: string;
  titleBn: string;
  descriptionEn: string;
  descriptionBn: string;
  noIndex?: boolean;
}

export interface SeoSettings {
  siteTitleEn: string;
  siteTitleBn: string;
  metaDescriptionEn: string;
  metaDescriptionBn: string;
  ogImageUrl: string;
  googleVerificationCode: string;
  sitemapEnabled: boolean;
  includeProductsInSitemap: boolean;
  includeCategoriesInSitemap: boolean;
  robotsAllowIndexing: boolean;
  canonicalBaseUrl: string;
  pageOverrides: SeoPageOverride[];
}

export type BuilderSectionType =
  | 'hero'
  | 'announcement'
  | 'categories'
  | 'flashSale'
  | 'quickDeal'
  | 'promoBanner'
  | 'productCollection'
  | 'reviews'
  | 'newsletter'
  | 'customBlock'
  | 'footer';

export interface BuilderSectionBlock {
  id: string;
  type: BuilderSectionType;
  titleEn: string;
  titleBn: string;
  enabled: boolean;
  order: number;
  settings?: {
    heroDesktopHeightPx?: number;
    heroMobileHeightPx?: number;
    heroAlignment?: 'left' | 'center';
    heroOverlayOpacity?: number;
    collectionSource?: 'featured' | 'newArrivals' | 'bestSellers' | 'specialOffers' | 'all' | 'category';
    categoryId?: string;
    itemLimit?: number;
    customEyebrowEn?: string;
    customEyebrowBn?: string;
    customHeadingEn?: string;
    customHeadingBn?: string;
    customBodyEn?: string;
    customBodyBn?: string;
    customImageUrl?: string;
    customCtaTextEn?: string;
    customCtaTextBn?: string;
    customCtaLink?: string;
    bgColor?: string;
    textColor?: string;
    buttonBgColor?: string;
    buttonTextColor?: string;
    borderColor?: string;
    borderWidthPx?: number;
    borderRadiusPx?: number;
    fontSizePx?: number;
    headingSizePx?: number;
    textAlign?: 'left' | 'center' | 'right';
    fontFamilyOverride?: 'inherit' | 'editorial' | 'modern' | 'classic';
    marginYpx?: number;
    paddingXpx?: number;
    paddingYpx?: number;
    maxWidthPx?: number;
    hiddenElements?: string[];
    animationEnabled?: boolean;
    animationStyle?: 'inherit' | 'fade-up' | 'fade-in' | 'slide-left' | 'zoom-subtle' | 'none';
    animationDelayMs?: number;
    paddingY?: 'sm' | 'md' | 'lg';
    cardLayout?: 'grid' | 'carousel';
  };
}

export interface BuilderFooterColumn {
  id: string;
  titleEn: string;
  titleBn: string;
  links: { id: string; labelEn: string; labelBn: string; path: string }[];
}

export interface BuilderDesignTokens {
  fontFamily: 'editorial' | 'modern' | 'classic';
  borderRadius: 'sharp' | 'rounded' | 'pill';
  buttonStyle: 'solid' | 'outline' | 'soft';
  sectionSpacing: 'compact' | 'balanced' | 'airy';
  cardShadow: 'none' | 'subtle' | 'elevated';
}

export type VisualBreakpointKey = 'desktop' | 'tablet' | 'mobile';

export interface VisualElementStyleProps {
  // Layout & Positioning
  offsetX?: number;
  offsetY?: number;
  widthPx?: number | null;
  heightPx?: number | null;
  marginTopPx?: number | null;
  marginRightPx?: number | null;
  marginBottomPx?: number | null;
  marginLeftPx?: number | null;
  paddingTopPx?: number | null;
  paddingRightPx?: number | null;
  paddingBottomPx?: number | null;
  paddingLeftPx?: number | null;
  zIndex?: number | null;
  displayMode?: 'default' | 'block' | 'flex' | 'inline-flex' | 'none';
  // Typography
  fontFamily?: 'inherit' | 'editorial' | 'modern' | 'classic' | 'mono';
  fontSizePx?: number | null;
  fontWeight?: '300' | '400' | '500' | '600' | '700' | '800';
  lineHeight?: number | null;
  letterSpacingEm?: number | null;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  color?: string;
  opacity?: number | null;
  // Background, Borders & Images
  backgroundColor?: string;
  gradientBg?: string;
  borderWidthPx?: number | null;
  borderStyle?: 'solid' | 'dashed' | 'dotted' | 'none';
  borderColor?: string;
  borderRadiusPx?: number | null;
  objectFit?: 'cover' | 'contain' | 'fill' | 'none';
  // Decorative & Effects
  boxShadowPreset?: 'none' | 'subtle' | 'medium' | 'elevated' | 'glow';
  customShadowColor?: string;
  backdropBlurPx?: number | null;
  hoverEffect?: 'none' | 'lift' | 'scale' | 'glow';
  entranceAnimation?: 'none' | 'fade-up' | 'fade-in' | 'zoom-in' | 'slide-left';
  transitionDurationMs?: number | null;
}

export interface VisualElementOverride {
  selector: string;
  pageScope: string; // 'global' or route path e.g. '/' or '/shop'
  label: string;
  tagName?: string;
  locked?: boolean;
  hidden?: boolean;
  textEn?: string;
  textBn?: string;
  imageUrl?: string;
  linkHref?: string;
  styles: Partial<Record<VisualBreakpointKey, VisualElementStyleProps>>;
}

export type VisualCustomElementType = 'heading' | 'text' | 'button' | 'image' | 'divider' | 'shape';

export interface VisualCustomElement {
  id: string;
  type: VisualCustomElementType;
  pagePath: string; // e.g. '/', '/shop', 'global'
  anchorSelector?: string;
  positionMode: 'flow' | 'floating';
  label: string;
  textEn?: string;
  textBn?: string;
  imageUrl?: string;
  linkHref?: string;
  locked?: boolean;
  hidden?: boolean;
  styles: Partial<Record<VisualBreakpointKey, VisualElementStyleProps>>;
}

export interface VisualOverridesConfig {
  elements: Record<string, VisualElementOverride>;
  addedElements: VisualCustomElement[];
  updatedAtIso?: string;
}

export interface BuilderConfig {
  sections: BuilderSectionBlock[];
  footerColumns: BuilderFooterColumn[];
  design: BuilderDesignTokens;
  visualOverrides?: VisualOverridesConfig;
  updatedAtIso?: string;
}

export interface BuilderHistoryEntry {
  id: string;
  label: string;
  savedAtIso: string;
  savedBy: string;
  config: BuilderConfig;
}

export interface BuilderHistorySettings {
  versions: BuilderHistoryEntry[];
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  lang: Language;
  createdAt?: unknown;
}

export interface PublishMetaSettings {
  lastPublishedAtIso: string;
  lastPublishedBy: string;
  publishedVersionId: string;
  publishedCount: number;
  lastDraftSavedAtIso?: string;
  lastDraftSavedBy?: string;
  draftModulesUpdatedAt?: Record<string, string>;
}

export interface VisualDraftOverrides {
  logo?: LogoSettings;
  website?: WebsiteSettings;
  theme?: ThemeConfig;
  footer?: FooterSettings;
  contact?: ContactSettings;
  delivery?: DeliverySettings;
  language?: LanguageSettings;
  announcement?: AnnouncementSettings;
  promotions?: PromotionSettings;
  sections?: HomeSectionConfig[];
  navigation?: NavigationSettings;
  animations?: AnimationSettings;
  menuDesign?: MenuDesignSettings;
  interactiveExperience?: InteractiveExperienceSettings;
  loadingExperience?: LoadingExperienceSettings;
  layoutSize?: LayoutSizeSettings;
  visualOverrides?: VisualOverridesConfig;
  updatedAtIso?: string;
}

export type MenuDesignId = 'classic' | 'glass_pill' | 'future_dock';

export interface MenuDesignHistoryEntry {
  id: string;
  designId: MenuDesignId;
  labelEn: string;
  labelBn: string;
  publishedAtIso: string;
  publishedBy: string;
}

export interface MenuDesignSettings {
  activeDesignId: MenuDesignId;
  previousDesignId?: MenuDesignId;
  updatedAtIso?: string;
  history: MenuDesignHistoryEntry[];
}

export type PipExpression =
  | 'idle'
  | 'blink'
  | 'greeting'
  | 'wink'
  | 'curious'
  | 'looking'
  | 'read'
  | 'happy'
  | 'sad'
  | 'angry'
  | 'excited'
  | 'waving'
  | 'success'
  | 'love'
  | 'heart'
  | 'surprised'
  | 'thinking'
  | 'confused'
  | 'error'
  | 'worried'
  | 'cross-eyed'
  | 'cross'
  | 'covering-eyes'
  | 'shy'
  | 'star'
  | 'loading'
  | 'sleepy';

export type InteractivePageKey =
  | 'homepage'
  | 'productPages'
  | 'cart'
  | 'checkout'
  | 'orderConfirmation';

export interface InteractiveExperienceSettings {
  pipEnabled: boolean;
  glassPillMenuEnabled: boolean;
  activeMenuDesign: MenuDesignId;
  pageVisibility: Record<InteractivePageKey, boolean>;
  idleSleepSeconds: number;
  updatedAtIso?: string;
}

export type LoadingExperienceStyle = 'editorial' | 'glass_minimal' | 'midnight_crest';
export type LoadingAnimationStyle =
  | 'flip_3d'
  | 'pixel_assemble'
  | 'liquid_morph'
  | 'cube_transform'
  | 'line_drawing'
  | 'portal_opening'
  | 'magnetic_assemble'
  | 'digital_glitch'
  | 'hologram_scan'
  | 'elastic_bounce'
  | 'origami_fold'
  | 'smoke_reveal'
  | 'shutter_reveal'
  | 'spotlight_reveal'
  | 'particle_swarm'
  | 'liquid_glass'
  | 'perspective_zoom_3d'
  | 'ribbon_unfold'
  | 'neon_stroke'
  | 'radial_burst'
  | 'wave_distortion'
  | 'rotating_layers'
  | 'magnetic_orbit'
  | 'curtain_reveal'
  // Legacy preset keys mapped seamlessly at runtime for backward compatibility
  | 'cinematic_light'
  | 'glass_reveal'
  | 'metallic_3d'
  | 'holographic_reveal'
  | 'particle_explosion'
  | 'laser_scan'
  | 'floating_3d'
  | 'light_waves'
  | 'magnetic_reveal'
  | 'light_beam'
  | 'deep_dimension'
  | 'orbital_particles'
  | 'silk_shimmer'
  | 'pulse_halo'
  | 'aurora_mist'
  | 'minimal_luxury'
  | 'pulse_ring'
  | 'shimmer_sweep'
  | 'orbit_dots'
  | 'minimal_fade';
export type LoadingSpeed = 'slow' | 'normal' | 'fast';
export type LoadingLogoSize = 'compact' | 'medium' | 'large';
export type LoadingIntensity = 'subtle' | 'balanced' | 'vivid';

export interface LoadingPageToggles {
  homepage: boolean;
  shop: boolean;
  productDetail: boolean;
  cartCheckout: boolean;
  accountOrders: boolean;
}

export interface LoadingExperienceSettings {
  enabled: boolean;
  style: LoadingExperienceStyle;
  logoUrl: string;
  brandTitleEn: string;
  brandTitleBn: string;
  taglineEn: string;
  taglineBn: string;
  backgroundColor: string;
  accentColor: string;
  textColor: string;
  animationStyle: LoadingAnimationStyle;
  speed: LoadingSpeed;
  logoSize?: LoadingLogoSize;
  showLogo?: boolean;
  showLoadingText?: boolean;
  intensity?: LoadingIntensity;
  minDurationMs: number;
  showInitialSplash: boolean;
  routeBarEnabled: boolean;
  skeletonEnabled: boolean;
  pageToggles: LoadingPageToggles;
  updatedAtIso?: string;
}

export type DeviceBreakpoint = 'desktop' | 'tablet' | 'mobile';

export type LayoutSizeTargetKey =
  | 'header'
  | 'navigation'
  | 'hero'
  | 'promoBanner'
  | 'categories'
  | 'flashSale'
  | 'quickDeal'
  | 'productCollections'
  | 'productCards'
  | 'reviews'
  | 'newsletter'
  | 'footer';

export interface ResponsiveBoxSize {
  heightPx?: number | null;
  minHeightPx?: number | null;
  maxHeightPx?: number | null;
  widthPct?: number | null;
  widthPx?: number | null;
  maxWidthPx?: number | null;
  imageSizePct?: number | null;
  imageHeightPx?: number | null;
  marginTopPx?: number | null;
  marginBottomPx?: number | null;
  paddingXpx?: number | null;
  paddingYpx?: number | null;
  gapPx?: number | null;
}

export type LayoutSizeTargetConfig = Record<DeviceBreakpoint, ResponsiveBoxSize>;

export interface LayoutSizeSettings {
  enabled: boolean;
  targets: Record<LayoutSizeTargetKey, LayoutSizeTargetConfig>;
  updatedAtIso?: string;
}

export interface SiteConfigSnapshot {
  logo: LogoSettings;
  website: WebsiteSettings;
  theme: ThemeConfig;
  footer: FooterSettings;
  contact: ContactSettings;
  sections: HomeSectionConfig[];
  navigation: NavigationSettings;
  promotions: PromotionSettings;
  announcement: AnnouncementSettings;
  animations: AnimationSettings;
  builderPublished: BuilderConfig;
  menuDesign?: MenuDesignSettings;
  interactiveExperience?: InteractiveExperienceSettings;
  loadingExperience?: LoadingExperienceSettings;
  layoutSize?: LayoutSizeSettings;
}

export interface SiteVersionSnapshot {
  id: string;
  orderIndex: number;
  actionLabelBn: string;
  actionLabelEn: string;
  module: string;
  actorUid: string;
  actorName: string;
  createdAtIso: string;
  snapshot: SiteConfigSnapshot;
  createdAt?: unknown;
}

export interface VersionControlState {
  activeIndex: number;
  activeVersionId: string;
  versionIds: string[];
  updatedAtIso?: string;
}

export type RecycleBinItemType =
  | 'banner'
  | 'category'
  | 'coupon'
  | 'popup'
  | 'builderSection'
  | 'siteSnapshot';

export interface RecycleBinItem {
  id: string;
  itemType: RecycleBinItemType;
  originalId: string;
  titleEn: string;
  titleBn: string;
  deletedBy: string;
  deletedAtIso: string;
  payload: Record<string, unknown>;
  createdAt?: unknown;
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
  trackingStatuses?: TrackingStatusTemplate[];
  sections?: HomeSectionConfig[];
  navigation?: NavigationSettings;
  promotions?: PromotionSettings;
  announcement?: AnnouncementSettings;
  flashSale?: FlashSaleSettings;
  popups?: PopupSettings;
  seo?: SeoSettings;
  customerAuth?: CustomerAuthSettings;
  builderDraft?: BuilderConfig;
  builderPublished?: BuilderConfig;
  builderHistory?: BuilderHistorySettings;
  visualDraft?: VisualDraftOverrides;
  publishMeta?: PublishMetaSettings;
  versionControl?: VersionControlState;
  menuDesign?: MenuDesignSettings;
  interactiveExperience?: InteractiveExperienceSettings;
  loadingExperience?: LoadingExperienceSettings;
  layoutSize?: LayoutSizeSettings;
  storefrontTheme?: StorefrontThemeConfig;
  rewardSettings?: RewardSettings;
  aiShoppingAssistant?: AiShoppingAssistantSettings;
}

export interface RewardSettings {
  enabled: boolean;
  pointsPer100Bdt: number;
  pointValueBdt: number;
  minRedeemPoints: number;
  maxRedeemPercent: number;
  welcomeBonusPoints: number;
}

export interface RewardTransaction {
  id: string;
  userId: string;
  customerName?: string;
  delta: number;
  type: 'earn' | 'redeem' | 'admin_adjust';
  reason: string;
  orderId?: string;
  createdBy?: string;
  createdAt?: unknown;
}

export interface CustomerNotification {
  id: string;
  userId: string; // customer uid or 'all' for broadcast
  titleEn: string;
  titleBn: string;
  messageEn: string;
  messageBn: string;
  type: 'order_update' | 'promo' | 'reward' | 'system';
  link?: string;
  createdBy?: string;
  createdAt?: unknown;
}

export interface AiShoppingAssistantSettings {
  enabled: boolean;
  assistantNameEn: string;
  assistantNameBn: string;
  welcomeEn: string;
  welcomeBn: string;
  tone: 'friendly' | 'concise' | 'expert';
  allowProductSearch: boolean;
  allowOrderHelp: boolean;
  customInstructions: string;
  quickPromptsEn: string[];
  quickPromptsBn: string[];
}

export type StorefrontThemeId = 'classic' | 'marketplace' | 'premium';

export interface StorefrontThemeConfig {
  activeTheme: StorefrontThemeId;
  previousTheme: StorefrontThemeId;
  updatedAtIso?: string;
  updatedBy?: string;
}

export type AdminRole = 'super_admin' | 'admin' | 'manager' | 'staff';

export type AdminModuleKey =
  | 'overview'
  | 'reports'
  | 'preview'
  | 'builder'
  | 'layoutSize'
  | 'menuDesign'
  | 'appearanceThemes'
  | 'interactiveExperience'
  | 'loadingExperience'
  | 'popups'
  | 'flashSale'
  | 'seo'
  | 'backup'
  | 'ai'
  | 'products'
  | 'categories'
  | 'orders'
  | 'notifications'
  | 'tracking'
  | 'customers'
  | 'wishlists'
  | 'reviews'
  | 'coupons'
  | 'inventory'
  | 'rewards'
  | 'aiAssistant'
  | 'banners'
  | 'sections'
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
  | 'history'
  | 'recycleBin'
  | 'authSettings'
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
  orderId?: string;
  trackingId?: string;
  customerName?: string;
  itemCount?: number;
  total?: number;
  orderStatus?: string;
  read: boolean;
  readAt?: unknown;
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
