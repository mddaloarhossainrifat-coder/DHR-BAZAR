import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { auth, isSuperAdminEmail, signInWithGooglePopup } from '../firebase';
import {
  AllSettings,
  AdminUser,
  Banner,
  BuilderConfig,
  CartItem,
  Category,
  Coupon,
  CustomerProfile,
  InteractiveExperienceSettings,
  Language,
  LayoutSizeSettings,
  LoadingExperienceSettings,
  LocationDivision,
  MenuDesignId,
  Order,
  Product,
  RecycleBinItem,
  Review,
  SiteVersionSnapshot,
  StorefrontThemeConfig,
  StorefrontThemeId,
  ThemeConfig,
  VisualDraftOverrides,
  VisualOverridesConfig,
} from '../types';
import { EMPTY_VISUAL_OVERRIDES } from '../utils/visualCustomizerUtils';
import {
  DEFAULT_BUILDER_CONFIG,
  DEFAULT_INTERACTIVE_EXPERIENCE,
  DEFAULT_LAYOUT_SIZE,
  DEFAULT_LOADING_EXPERIENCE,
  DEFAULT_MENU_DESIGN,
  DEFAULT_SETTINGS,
  INITIAL_BANNERS,
  INITIAL_CATEGORIES,
  INITIAL_COUPONS,
  INITIAL_PRODUCTS,
} from '../data/initialData';
import {
  DEFAULT_STOREFRONT_THEME,
  resolveStorefrontThemeId,
} from '../data/storefrontThemes';
import {
  BANGLADESH_DIVISIONS,
  mergeLocationsWithFirestoreOverrides,
} from '../data/bangladeshLocations';
import {
  ensureCustomerProfile,
  fetchSettingsFromServer,
  resolveAdminAccount,
  seedInitialStorefrontData,
  subscribeBanners,
  subscribeCategories,
  subscribeCoupons,
  subscribeLocations,
  subscribeProducts,
  subscribeReviews,
  subscribeSettings,
  updateCustomerWishlist,
} from '../services/firestoreService';
import {
  performGlobalRedo,
  performGlobalUndo,
  subscribeRecycleBin,
  subscribeSiteVersions,
} from '../services/versionHistoryService';
import {
  applyDesignTokensToRoot,
  readPublishedSnapshotCache,
  resolveEffectivePreviewSettings,
  SETTINGS_SYNC_CHANNEL,
  syncSectionsToBuilderConfig,
  writePublishedSnapshotCache,
} from '../utils/customizationSync';

interface ToastState {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface StoreContextValue {
  // Routing
  currentPath: string;
  queryParams: URLSearchParams;
  navigate: (to: string) => void;

  // Language
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;

  // Catalog & Storefront Data
  products: Product[];
  categories: Category[];
  banners: Banner[];
  coupons: Coupon[];
  locations: LocationDivision[];
  reviews: Review[];
  settings: AllSettings;
  dataSource: 'firebase' | 'initial';
  productsLoaded: boolean;
  categoriesLoaded: boolean;
  bannersLoaded: boolean;
  settingsLoaded: boolean;
  initialDataReady: boolean;

  // Theme Preview (for Admin Theme Studio)
  previewTheme: ThemeConfig | null;
  setPreviewTheme: (theme: ThemeConfig | null) => void;
  activeTheme: ThemeConfig;

  // Interactive UI, Storefront Theme & Global Menu Design
  storefrontTheme: StorefrontThemeConfig;
  previewStorefrontTheme: StorefrontThemeId | null;
  setPreviewStorefrontTheme: (themeId: StorefrontThemeId | null) => void;
  effectiveStorefrontTheme: StorefrontThemeId;
  activeMenuDesign: MenuDesignId;
  interactiveExperience: InteractiveExperienceSettings;
  loadingExperience: LoadingExperienceSettings;
  layoutSize: LayoutSizeSettings;

  // Product Comparison
  compareIds: string[];
  toggleCompare: (productId: string) => void;
  clearCompare: () => void;

  // Auth & Admin
  user: User | null;
  authReady: boolean;
  isCustomerPreview: boolean;
  customerProfile: CustomerProfile | null;
  adminAccount: AdminUser | null;
  signInCustomerGoogle: () => Promise<User | null>;
  refreshCustomerProfile: (u?: User | null) => Promise<CustomerProfile | null>;
  logout: () => Promise<void>;
  refreshAdminSession: (u: User | null) => Promise<AdminUser | null>;

  // Visual Builder & Preview Helpers
  activeBuilderConfig: BuilderConfig;
  activeVisualOverrides: VisualOverridesConfig;
  isBuilderDraftPreview: boolean;
  highlightSectionId: string | null;
  setHighlightSectionId: (id: string | null) => void;
  selectedPreviewElement: string | null;
  setSelectedPreviewElement: (elKey: string | null) => void;
  selectPreviewTarget: (sectionId: string, elementKey?: string) => void;

  // Persistent Global Undo / Redo, Version History & Recycle Bin
  siteVersions: SiteVersionSnapshot[];
  recycleBin: RecycleBinItem[];
  canGlobalUndo: boolean;
  canGlobalRedo: boolean;
  isUndoRedoBusy: boolean;
  globalUndo: () => Promise<void>;
  globalRedo: () => Promise<void>;

  // Cart & Search Drawers
  cart: CartItem[];
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
  addToCart: (item: CartItem) => void;
  updateCartQty: (key: string, qty: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  appliedCoupon: Coupon | null;
  applyCouponCode: (code: string) => { ok: boolean; messageEn: string; messageBn: string };
  removeCoupon: () => void;
  cartSubtotal: number;
  cartDiscount: number;

  // Wishlist
  wishlistIds: string[];
  toggleWishlist: (productId: string) => void;

  // Order Confirmation Handoff
  lastConfirmedOrder: Order | null;
  setLastConfirmedOrder: (order: Order | null) => void;

  // Toast
  toast: ToastState | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_STORAGE_KEY = 'dhr_bazar_cart_v1';
const WISHLIST_STORAGE_KEY = 'dhr_bazar_wishlist_v1';
const LANG_STORAGE_KEY = 'dhr_bazar_lang_v1';

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [urlState, setUrlState] = useState(() => ({
    path: window.location.pathname || '/',
    search: window.location.search || '',
  }));

  useEffect(() => {
    const onPop = () => {
      setUrlState({
        path: window.location.pathname || '/',
        search: window.location.search || '',
      });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const queryParams = useMemo(() => new URLSearchParams(urlState.search), [urlState.search]);
  const isCustomerPreview = queryParams.get('storefrontPreview') === '1';
  const isBuilderDraftPreview =
    isCustomerPreview &&
    (queryParams.get('builderPreview') === 'draft' || queryParams.get('draftPreview') === '1');
  const [highlightSectionId, setHighlightSectionId] = useState<string | null>(
    () => queryParams.get('highlightSection') || null
  );
  const [selectedPreviewElement, setSelectedPreviewElement] = useState<string | null>(null);
  const [liveDraftSync, setLiveDraftSync] = useState<{
    builderDraft?: BuilderConfig;
    visualDraft?: VisualDraftOverrides;
  } | null>(null);

  useEffect(() => {
    const paramHighlight = queryParams.get('highlightSection');
    if (paramHighlight) {
      setHighlightSectionId(paramHighlight);
    }
  }, [queryParams]);

  const selectPreviewTarget = useCallback(
    (sectionId: string, elementKey?: string) => {
      if (!isCustomerPreview) return;
      setHighlightSectionId(sectionId);
      setSelectedPreviewElement(elementKey || null);
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            type: 'DHR_BUILDER_SELECT_SECTION',
            sectionId,
            elementKey: elementKey || '',
          },
          window.location.origin
        );
      }
    },
    [isCustomerPreview]
  );

  useEffect(() => {
    if (!isCustomerPreview) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'DHR_BUILDER_HIGHLIGHT') {
        setHighlightSectionId(event.data.sectionId || null);
        if (event.data.elementKey !== undefined) {
          setSelectedPreviewElement(event.data.elementKey || null);
        }
        if (event.data.sectionId) {
          const el = document.querySelector(`[data-builder-section="${event.data.sectionId}"]`);
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } else if (event.data?.type === 'DHR_BUILDER_LIVE_DRAFT_SYNC') {
        setLiveDraftSync({
          builderDraft: event.data.builderDraft,
          visualDraft: event.data.visualDraft,
        });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [isCustomerPreview]);

  const navigate = useCallback((to: string) => {
    const [rawPath, rawQuery] = to.split('?');
    let normalizedPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
    const currentParams = new URLSearchParams(window.location.search);
    const inPreview = currentParams.get('storefrontPreview') === '1';

    if (inPreview && normalizedPath.startsWith('/admin')) {
      normalizedPath = '/';
    }

    const nextParams = new URLSearchParams(rawQuery || '');
    if (inPreview) {
      nextParams.set('storefrontPreview', '1');
      const previewLang = currentParams.get('previewLang');
      if (previewLang && !nextParams.get('previewLang')) {
        nextParams.set('previewLang', previewLang);
      }
      const builderPrev = currentParams.get('builderPreview');
      if (builderPrev && !nextParams.get('builderPreview')) {
        nextParams.set('builderPreview', builderPrev);
      }
      const visualEditorMode = currentParams.get('visualEditorMode');
      if (visualEditorMode && !nextParams.get('visualEditorMode')) {
        nextParams.set('visualEditorMode', visualEditorMode);
      }
    }

    const nextQueryString = nextParams.toString();
    const fullUrl = nextQueryString ? `${normalizedPath}?${nextQueryString}` : normalizedPath;
    if (window.location.pathname + window.location.search !== fullUrl) {
      window.history.pushState({}, '', fullUrl);
    }
    setUrlState({
      path: normalizedPath,
      search: nextQueryString ? `?${nextQueryString}` : '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (!isCustomerPreview) return;
    const onNavMsg = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'DHR_VISUAL_NAVIGATE_PAGE' && typeof event.data.path === 'string') {
        const target = event.data.path.startsWith('/') ? event.data.path : `/${event.data.path}`;
        if (!target.startsWith('/admin')) {
          navigate(target);
        }
      }
    };
    window.addEventListener('message', onNavMsg);
    return () => window.removeEventListener('message', onNavMsg);
  }, [isCustomerPreview, navigate]);

  // Language
  const [lang, setLangState] = useState<Language>(() => {
    const params = new URLSearchParams(window.location.search);
    const previewLang = params.get('previewLang');
    if (previewLang === 'bn' || previewLang === 'en') {
      return previewLang;
    }
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'bn' ? 'bn' : 'en';
  });

  useEffect(() => {
    const pLang = queryParams.get('previewLang');
    if (isCustomerPreview && (pLang === 'bn' || pLang === 'en')) {
      setLangState(pLang);
    }
  }, [isCustomerPreview, queryParams]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    if (!isCustomerPreview) {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    }
  }, [isCustomerPreview]);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next = prev === 'en' ? 'bn' : 'en';
      if (!isCustomerPreview) {
        localStorage.setItem(LANG_STORAGE_KEY, next);
      }
      return next;
    });
  }, [isCustomerPreview]);

  // Toast
  const [toast, setToast] = useState<ToastState | null>(null);
  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now();
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3200);
  }, []);

  // Auth
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [adminAccount, setAdminAccount] = useState<AdminUser | null>(null);

  // Wishlist (guest localStorage + customer Firestore sync)
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const refreshAdminSession = useCallback(async (u: User | null): Promise<AdminUser | null> => {
    if (!u || auth.currentUser?.uid !== u.uid) {
      setAdminAccount(null);
      return null;
    }
    try {
      const resolved = await resolveAdminAccount(
        u.uid,
        u.email,
        u.emailVerified,
        u.displayName,
        u.photoURL
      );
      if (auth.currentUser?.uid !== u.uid) {
        setAdminAccount(null);
        return null;
      }
      setAdminAccount(resolved);
      if (resolved) {
        // Seed initial storefront catalog & settings automatically if Firestore is empty
        await seedInitialStorefrontData(false).catch(() => {});
      }
      return resolved;
    } catch {
      setAdminAccount(null);
      return null;
    }
  }, []);

  const syncCustomerSession = useCallback(async (u: User | null, resolvedAdmin: AdminUser | null): Promise<CustomerProfile | null> => {
    if (!u || auth.currentUser?.uid !== u.uid) {
      setCustomerProfile(null);
      return null;
    }
    const onAdminRoute = window.location.pathname.startsWith('/admin');
    const ownerEmail = isSuperAdminEmail(u.email);
    const isStaffEmail = Boolean(u.email?.toLowerCase().endsWith('@staff.dhrbazar.app'));
    if (u.email && !ownerEmail && !isStaffEmail && (resolvedAdmin || !onAdminRoute)) {
      try {
        const guestRaw = localStorage.getItem(WISHLIST_STORAGE_KEY);
        const guestList = guestRaw ? (JSON.parse(guestRaw) as string[]) : [];
        const profile = await ensureCustomerProfile(
          u.uid,
          u.displayName || 'DHR Customer',
          u.email || undefined,
          guestList,
          u.photoURL || undefined
        );
        if (auth.currentUser?.uid !== u.uid) {
          return null;
        }
        setCustomerProfile(profile);
        setWishlistIds(profile.wishlistIds || []);
        localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(profile.wishlistIds || []));
        return profile;
      } catch {
        return null;
      }
    }
    return null;
  }, []);

  const refreshCustomerProfile = useCallback(
    async (u: User | null = auth.currentUser): Promise<CustomerProfile | null> => {
      return syncCustomerSession(u, adminAccount);
    },
    [syncCustomerSession, adminAccount]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      if (u) {
        const resolvedAdmin = await refreshAdminSession(u);
        if (auth.currentUser?.uid !== u.uid) {
          return;
        }
        await syncCustomerSession(u, resolvedAdmin);
      } else {
        setCustomerProfile(null);
        setAdminAccount(null);
      }
    });
    return () => unsub();
  }, [refreshAdminSession, syncCustomerSession]);

  // Storefront Firestore Subscriptions
  const [fsProducts, setFsProducts] = useState<Product[]>([]);
  const [fsCategories, setFsCategories] = useState<Category[]>([]);
  const [fsBanners, setFsBanners] = useState<Banner[]>([]);
  const [fsCoupons, setFsCoupons] = useState<Coupon[]>([]);
  const [fsLocations, setFsLocations] = useState<LocationDivision[]>([]);
  const [fsReviews, setFsReviews] = useState<Review[]>([]);
  const [fsSettings, setFsSettings] = useState<Partial<AllSettings>>(
    () => readPublishedSnapshotCache() || {}
  );
  const [siteVersions, setSiteVersions] = useState<SiteVersionSnapshot[]>([]);
  const [recycleBin, setRecycleBin] = useState<RecycleBinItem[]>([]);
  const [isUndoRedoBusy, setIsUndoRedoBusy] = useState(false);

  const [productsLoaded, setProductsLoaded] = useState(false);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [bannersLoaded, setBannersLoaded] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  const isAdminView = !isCustomerPreview && urlState.path.startsWith('/admin') && Boolean(adminAccount);

  useEffect(() => {
    const unsubs = [
      subscribeProducts(isAdminView, setFsProducts, () => setProductsLoaded(true)),
      subscribeCategories(isAdminView, setFsCategories, () => setCategoriesLoaded(true)),
      subscribeBanners(isAdminView, setFsBanners, () => setBannersLoaded(true)),
      subscribeCoupons(isAdminView, setFsCoupons),
      subscribeLocations(isAdminView, setFsLocations),
      subscribeReviews(isAdminView, setFsReviews),
      subscribeSettings(
        (incoming) => {
          setFsSettings(incoming);
          if (Object.keys(incoming).length > 0) {
            writePublishedSnapshotCache(incoming);
          }
        },
        () => setSettingsLoaded(true)
      ),
    ];
    if (adminAccount && !isCustomerPreview) {
      unsubs.push(subscribeSiteVersions(setSiteVersions));
      unsubs.push(subscribeRecycleBin(setRecycleBin));
    }

    // Listen for cross-tab/preview publish broadcasts to refresh directly from Firestore server
    let bc: BroadcastChannel | null = null;
    const syncFromServer = () => {
      void fetchSettingsFromServer()
        .then((fresh) => {
          if (fresh && Object.keys(fresh).length > 0) {
            setFsSettings(fresh);
            writePublishedSnapshotCache(fresh);
          }
        })
        .catch(() => {});
    };

    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel(SETTINGS_SYNC_CHANNEL);
        bc.onmessage = () => syncFromServer();
      }
    } catch {
      // ignore
    }

    const onStorageSync = (e: StorageEvent) => {
      if (e.key === 'dhr_bazar_settings_sync_ping') {
        syncFromServer();
      }
    };
    window.addEventListener('storage', onStorageSync);

    return () => {
      unsubs.forEach((u) => u());
      if (bc) bc.close();
      window.removeEventListener('storage', onStorageSync);
    };
  }, [isAdminView, adminAccount, isCustomerPreview]);

  // Safety fallback so initial splash never stalls offline or on slow networks
  const [hydrationTimedOut, setHydrationTimedOut] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setHydrationTimedOut(true), 4000);
    return () => window.clearTimeout(timer);
  }, []);

  const initialDataReady =
    (productsLoaded && categoriesLoaded && bannersLoaded && settingsLoaded) || hydrationTimedOut;

  const products = fsProducts.length > 0 ? fsProducts : INITIAL_PRODUCTS;
  const categories = fsCategories.length > 0 ? fsCategories : INITIAL_CATEGORIES;
  const banners = fsBanners.length > 0 ? fsBanners : INITIAL_BANNERS;
  const coupons = fsCoupons.length > 0 ? fsCoupons : INITIAL_COUPONS;
  const locations = useMemo(
    () =>
      fsLocations.length > 0
        ? mergeLocationsWithFirestoreOverrides(fsLocations)
        : BANGLADESH_DIVISIONS,
    [fsLocations]
  );
  const reviews = fsReviews;
  const dataSource: 'firebase' | 'initial' = fsProducts.length > 0 ? 'firebase' : 'initial';

  const baseSettings: AllSettings = useMemo(
    () => ({
      theme: fsSettings.theme || DEFAULT_SETTINGS.theme,
      delivery: fsSettings.delivery || DEFAULT_SETTINGS.delivery,
      contact: fsSettings.contact
        ? { ...DEFAULT_SETTINGS.contact, ...fsSettings.contact }
        : DEFAULT_SETTINGS.contact,
      footer: fsSettings.footer
        ? { ...DEFAULT_SETTINGS.footer, ...fsSettings.footer }
        : DEFAULT_SETTINGS.footer,
      language: fsSettings.language || DEFAULT_SETTINGS.language,
      animations: fsSettings.animations
        ? { ...DEFAULT_SETTINGS.animations, ...fsSettings.animations }
        : DEFAULT_SETTINGS.animations,
      website: fsSettings.website || DEFAULT_SETTINGS.website,
      logo: fsSettings.logo
        ? { ...DEFAULT_SETTINGS.logo, ...fsSettings.logo }
        : DEFAULT_SETTINGS.logo,
      trackingStatuses:
        Array.isArray(fsSettings.trackingStatuses) && fsSettings.trackingStatuses.length > 0
          ? fsSettings.trackingStatuses
          : DEFAULT_SETTINGS.trackingStatuses,
      sections:
        Array.isArray(fsSettings.sections) && fsSettings.sections.length > 0
          ? fsSettings.sections
          : DEFAULT_SETTINGS.sections,
      navigation: fsSettings.navigation
        ? {
            headerLinks: fsSettings.navigation.headerLinks?.length
              ? fsSettings.navigation.headerLinks
              : DEFAULT_SETTINGS.navigation!.headerLinks,
            footerQuickLinks: fsSettings.navigation.footerQuickLinks?.length
              ? fsSettings.navigation.footerQuickLinks
              : DEFAULT_SETTINGS.navigation!.footerQuickLinks,
          }
        : DEFAULT_SETTINGS.navigation,
      promotions: fsSettings.promotions
        ? { ...DEFAULT_SETTINGS.promotions, ...fsSettings.promotions }
        : DEFAULT_SETTINGS.promotions,
      announcement: fsSettings.announcement
        ? { ...DEFAULT_SETTINGS.announcement!, ...fsSettings.announcement }
        : DEFAULT_SETTINGS.announcement,
      flashSale: fsSettings.flashSale
        ? { ...DEFAULT_SETTINGS.flashSale!, ...fsSettings.flashSale }
        : DEFAULT_SETTINGS.flashSale,
      popups: fsSettings.popups
        ? { ...DEFAULT_SETTINGS.popups!, ...fsSettings.popups }
        : DEFAULT_SETTINGS.popups,
      seo: fsSettings.seo
        ? { ...DEFAULT_SETTINGS.seo!, ...fsSettings.seo }
        : DEFAULT_SETTINGS.seo,
      builderDraft: fsSettings.builderDraft
        ? {
            ...DEFAULT_BUILDER_CONFIG,
            ...fsSettings.builderDraft,
            design: {
              ...DEFAULT_BUILDER_CONFIG.design,
              ...(fsSettings.builderDraft.design || {}),
            },
          }
        : DEFAULT_BUILDER_CONFIG,
      builderPublished: fsSettings.builderPublished
        ? {
            ...DEFAULT_BUILDER_CONFIG,
            ...fsSettings.builderPublished,
            design: {
              ...DEFAULT_BUILDER_CONFIG.design,
              ...(fsSettings.builderPublished.design || {}),
            },
          }
        : DEFAULT_BUILDER_CONFIG,
      builderHistory: fsSettings.builderHistory || DEFAULT_SETTINGS.builderHistory,
      visualDraft: fsSettings.visualDraft || {},
      publishMeta: fsSettings.publishMeta || DEFAULT_SETTINGS.publishMeta,
      versionControl: fsSettings.versionControl || DEFAULT_SETTINGS.versionControl,
      customerAuth: fsSettings.customerAuth
        ? { ...DEFAULT_SETTINGS.customerAuth!, ...fsSettings.customerAuth }
        : DEFAULT_SETTINGS.customerAuth,
      menuDesign: fsSettings.menuDesign
        ? {
            ...DEFAULT_MENU_DESIGN,
            ...fsSettings.menuDesign,
            history: Array.isArray(fsSettings.menuDesign.history)
              ? fsSettings.menuDesign.history
              : DEFAULT_MENU_DESIGN.history,
          }
        : DEFAULT_MENU_DESIGN,
      interactiveExperience: fsSettings.interactiveExperience
        ? {
            ...DEFAULT_INTERACTIVE_EXPERIENCE,
            ...fsSettings.interactiveExperience,
            pageVisibility: {
              ...DEFAULT_INTERACTIVE_EXPERIENCE.pageVisibility,
              ...(fsSettings.interactiveExperience.pageVisibility || {}),
            },
          }
        : DEFAULT_INTERACTIVE_EXPERIENCE,
      loadingExperience: fsSettings.loadingExperience
        ? {
            ...DEFAULT_LOADING_EXPERIENCE,
            ...fsSettings.loadingExperience,
            pageToggles: {
              ...DEFAULT_LOADING_EXPERIENCE.pageToggles,
              ...(fsSettings.loadingExperience.pageToggles || {}),
            },
          }
        : DEFAULT_LOADING_EXPERIENCE,
      layoutSize: fsSettings.layoutSize
        ? {
            ...DEFAULT_LAYOUT_SIZE,
            ...fsSettings.layoutSize,
            targets: {
              ...DEFAULT_LAYOUT_SIZE.targets,
              ...(fsSettings.layoutSize.targets || {}),
            },
          }
        : DEFAULT_LAYOUT_SIZE,
    }),
    [fsSettings]
  );

  // Merge visualDraft overrides cleanly ONLY inside Live Draft Preview so live storefront is untouched until Publish
  const settings: AllSettings = useMemo(() => {
    if (!isBuilderDraftPreview) return baseSettings;
    return resolveEffectivePreviewSettings(
      baseSettings,
      liveDraftSync?.visualDraft || baseSettings.visualDraft,
      liveDraftSync?.builderDraft || baseSettings.builderDraft
    );
  }, [baseSettings, isBuilderDraftPreview, liveDraftSync]);

  const interactiveExperience: InteractiveExperienceSettings = useMemo(
    () => settings.interactiveExperience || DEFAULT_INTERACTIVE_EXPERIENCE,
    [settings.interactiveExperience]
  );

  const loadingExperience: LoadingExperienceSettings = useMemo(
    () => settings.loadingExperience || DEFAULT_LOADING_EXPERIENCE,
    [settings.loadingExperience]
  );

  const layoutSize: LayoutSizeSettings = useMemo(
    () => settings.layoutSize || DEFAULT_LAYOUT_SIZE,
    [settings.layoutSize]
  );

  const activeMenuDesign: MenuDesignId = useMemo(() => {
    const previewMenuParam = isCustomerPreview ? queryParams.get('previewMenu') : null;
    if (
      previewMenuParam === 'classic' ||
      previewMenuParam === 'glass_pill' ||
      previewMenuParam === 'future_dock'
    ) {
      return previewMenuParam;
    }
    return (
      settings.menuDesign?.activeDesignId ||
      interactiveExperience.activeMenuDesign ||
      'glass_pill'
    );
  }, [
    isCustomerPreview,
    queryParams,
    settings.menuDesign?.activeDesignId,
    interactiveExperience.activeMenuDesign,
  ]);

  const activeBuilderConfig: BuilderConfig = useMemo(() => {
    if (isBuilderDraftPreview) {
      const baseDraft = liveDraftSync?.builderDraft || settings.builderDraft || DEFAULT_BUILDER_CONFIG;
      const draftSections = settings.visualDraft?.sections;
      if (Array.isArray(draftSections) && draftSections.length > 0 && !liveDraftSync?.builderDraft) {
        return syncSectionsToBuilderConfig(draftSections, baseDraft);
      }
      return baseDraft;
    }
    return settings.builderPublished || DEFAULT_BUILDER_CONFIG;
  }, [
    isBuilderDraftPreview,
    liveDraftSync,
    settings.builderDraft,
    settings.builderPublished,
    settings.visualDraft?.sections,
  ]);

  const activeVisualOverrides: VisualOverridesConfig = useMemo(() => {
    if (isBuilderDraftPreview) {
      return (
        liveDraftSync?.visualDraft?.visualOverrides ||
        settings.visualDraft?.visualOverrides ||
        settings.builderPublished?.visualOverrides ||
        EMPTY_VISUAL_OVERRIDES
      );
    }
    return settings.builderPublished?.visualOverrides || EMPTY_VISUAL_OVERRIDES;
  }, [
    isBuilderDraftPreview,
    liveDraftSync,
    settings.visualDraft?.visualOverrides,
    settings.builderPublished?.visualOverrides,
  ]);

  // Persistent Global Undo / Redo computed state
  const versionIds = baseSettings.versionControl?.versionIds?.length
    ? baseSettings.versionControl.versionIds
    : siteVersions.map((v) => v.id);
  const resolvedActiveIdx =
    typeof baseSettings.versionControl?.activeIndex === 'number' &&
    baseSettings.versionControl.activeIndex >= 0 &&
    baseSettings.versionControl.activeIndex < versionIds.length
      ? baseSettings.versionControl.activeIndex
      : versionIds.length - 1;
  const canGlobalUndo = siteVersions.length > 1 && resolvedActiveIdx > 0;
  const canGlobalRedo = siteVersions.length > 1 && resolvedActiveIdx >= 0 && resolvedActiveIdx < versionIds.length - 1;

  const globalUndo = useCallback(async () => {
    if (!canGlobalUndo || isUndoRedoBusy) return;
    setIsUndoRedoBusy(true);
    try {
      const target = await performGlobalUndo(siteVersions, baseSettings.versionControl);
      if (target) {
        showToast(
          lang === 'bn'
            ? `পূর্বের অবস্থায় ফেরানো হয়েছে: ${target.actionLabelBn}`
            : `Undid to: ${target.actionLabelEn}`,
          'info'
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Undo failed', 'error');
    } finally {
      setIsUndoRedoBusy(false);
    }
  }, [canGlobalUndo, isUndoRedoBusy, siteVersions, baseSettings.versionControl, showToast, lang]);

  const globalRedo = useCallback(async () => {
    if (!canGlobalRedo || isUndoRedoBusy) return;
    setIsUndoRedoBusy(true);
    try {
      const target = await performGlobalRedo(siteVersions, baseSettings.versionControl);
      if (target) {
        showToast(
          lang === 'bn'
            ? `পুনরায় প্রয়োগ করা হয়েছে: ${target.actionLabelBn}`
            : `Redid: ${target.actionLabelEn}`,
          'success'
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Redo failed', 'error');
    } finally {
      setIsUndoRedoBusy(false);
    }
  }, [canGlobalRedo, isUndoRedoBusy, siteVersions, baseSettings.versionControl, showToast, lang]);

  // Storefront 3-Theme Management (Classic DHR, Modern Marketplace, Premium DHR)
  // Does NOT alter existing language or font settings.
  const [previewStorefrontTheme, setPreviewStorefrontTheme] = useState<StorefrontThemeId | null>(null);
  const storefrontTheme: StorefrontThemeConfig = useMemo(() => {
    const raw = fsSettings.storefrontTheme;
    if (raw && raw.activeTheme) {
      return {
        activeTheme: resolveStorefrontThemeId(raw.activeTheme),
        previousTheme: resolveStorefrontThemeId(raw.previousTheme),
        updatedAtIso: raw.updatedAtIso,
        updatedBy: raw.updatedBy,
      };
    }
    try {
      const cached = localStorage.getItem('dhr_bazar_storefront_theme_v1');
      if (cached) {
        return {
          activeTheme: resolveStorefrontThemeId(cached),
          previousTheme: 'classic',
        };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_STOREFRONT_THEME;
  }, [fsSettings.storefrontTheme]);

  const effectiveStorefrontTheme: StorefrontThemeId =
    previewStorefrontTheme || storefrontTheme.activeTheme || 'classic';

  useEffect(() => {
    if (fsSettings.storefrontTheme?.activeTheme) {
      try {
        localStorage.setItem(
          'dhr_bazar_storefront_theme_v1',
          resolveStorefrontThemeId(fsSettings.storefrontTheme.activeTheme)
        );
      } catch {
        // ignore storage errors
      }
    }
  }, [fsSettings.storefrontTheme?.activeTheme]);

  // Expose active storefront theme as a semantic data attribute (without changing fonts/language)
  useEffect(() => {
    document.documentElement.setAttribute('data-dhr-storefront-theme', effectiveStorefrontTheme);
  }, [effectiveStorefrontTheme]);

  // Product Comparison (up to 4 items, persisted locally)
  const [compareIds, setCompareIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('dhr_bazar_compare_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string').slice(0, 4) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('dhr_bazar_compare_v1', JSON.stringify(compareIds));
    } catch {
      // ignore storage errors
    }
  }, [compareIds]);

  const toggleCompare = useCallback(
    (productId: string) => {
      setCompareIds((prev) => {
        if (prev.includes(productId)) {
          return prev.filter((id) => id !== productId);
        }
        if (prev.length >= 4) {
          showToast(
            lang === 'bn'
              ? 'সর্বোচ্চ ৪টি পণ্য একসাথে তুলনা করা যায়'
              : 'You can compare up to 4 products at once',
            'info'
          );
          return prev;
        }
        return [...prev, productId];
      });
    },
    [lang, showToast]
  );

  const clearCompare = useCallback(() => setCompareIds([]), []);

  // Theme Preview & CSS Variable Application
  const [previewTheme, setPreviewTheme] = useState<ThemeConfig | null>(null);
  const activeTheme = previewTheme || settings.theme;

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--dhr-canvas', activeTheme.canvasColor);
    root.style.setProperty('--dhr-surface', activeTheme.surfaceColor);
    root.style.setProperty('--dhr-card', activeTheme.cardColor);
    root.style.setProperty('--dhr-ink', activeTheme.textColor);
    root.style.setProperty('--dhr-muted', activeTheme.mutedColor);
    root.style.setProperty('--dhr-accent', activeTheme.accentColor);
    root.style.setProperty('--dhr-accent-fg', activeTheme.accentFgColor);
  }, [activeTheme]);

  useEffect(() => {
    const onAdminDashboard = !isCustomerPreview && urlState.path.startsWith('/admin');
    applyDesignTokensToRoot(activeBuilderConfig.design, onAdminDashboard);
  }, [activeBuilderConfig.design, isCustomerPreview, urlState.path]);

  // Cart & Search Drawers
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [lastConfirmedOrder, setLastConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  const addToCart = useCallback(
    (incoming: CartItem) => {
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.key === incoming.key);
        if (idx >= 0) {
          const next = [...prev];
          const updatedQty = Math.min(incoming.maxStock || 99, next[idx].quantity + incoming.quantity);
          next[idx] = { ...next[idx], quantity: updatedQty };
          return next;
        }
        return [...prev, incoming];
      });
    },
    []
  );

  const updateCartQty = useCallback((key: string, qty: number) => {
    setCart((prev) =>
      qty <= 0
        ? prev.filter((item) => item.key !== key)
        : prev.map((item) =>
            item.key === key ? { ...item, quantity: Math.min(item.maxStock || 99, qty) } : item
          )
    );
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedCoupon(null);
  }, []);

  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [cart]
  );

  const cartDiscount = useMemo(() => {
    if (!appliedCoupon || cartSubtotal < appliedCoupon.minOrder) return 0;
    if (appliedCoupon.type === 'percent') {
      return Math.round((cartSubtotal * appliedCoupon.value) / 100);
    }
    return Math.min(cartSubtotal, appliedCoupon.value);
  }, [appliedCoupon, cartSubtotal]);

  const applyCouponCode = useCallback(
    (code: string) => {
      const normalized = code.trim().toUpperCase();
      const found = coupons.find((c) => c.code.toUpperCase() === normalized && c.isActive);
      if (!found) {
        return {
          ok: false,
          messageEn: 'Invalid or expired coupon code.',
          messageBn: 'অকার্যকর বা মেয়াদোত্তীর্ণ কুপন কোড।',
        };
      }
      if (cartSubtotal < found.minOrder) {
        return {
          ok: false,
          messageEn: `Minimum order of ৳${found.minOrder} required for ${found.code}.`,
          messageBn: `${found.code} ব্যবহার করতে ন্যূনতম ৳${found.minOrder} টাকার অর্ডার প্রয়োজন।`,
        };
      }
      setAppliedCoupon(found);
      return {
        ok: true,
        messageEn: `Coupon ${found.code} applied!`,
        messageBn: `${found.code} কুপন প্রয়োগ হয়েছে!`,
      };
    },
    [coupons, cartSubtotal]
  );

  const removeCoupon = useCallback(() => setAppliedCoupon(null), []);

  // Wishlist toggle
  const toggleWishlist = useCallback(
    (productId: string) => {
      setWishlistIds((prev) => {
        const exists = prev.includes(productId);
        const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
        localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(next));
        if (user && customerProfile) {
          updateCustomerWishlist(user.uid, next).catch(() => {});
        }
        return next;
      });
    },
    [user, customerProfile]
  );

  const signInCustomerGoogle = useCallback(async (): Promise<User | null> => {
    const cred = await signInWithGooglePopup();
    return cred.user;
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setAdminAccount(null);
    setCustomerProfile(null);
  }, []);

  const value: StoreContextValue = {
    currentPath: urlState.path,
    queryParams,
    navigate,
    lang,
    setLang,
    toggleLang,
    products,
    categories,
    banners,
    coupons,
    locations,
    reviews,
    settings,
    dataSource,
    productsLoaded,
    categoriesLoaded,
    bannersLoaded,
    settingsLoaded,
    initialDataReady,
    previewTheme,
    setPreviewTheme,
    activeTheme,
    storefrontTheme,
    previewStorefrontTheme,
    setPreviewStorefrontTheme,
    effectiveStorefrontTheme,
    activeMenuDesign,
    interactiveExperience,
    loadingExperience,
    layoutSize,
    compareIds,
    toggleCompare,
    clearCompare,
    user,
    authReady,
    isCustomerPreview,
    customerProfile,
    adminAccount,
    signInCustomerGoogle,
    refreshCustomerProfile,
    logout,
    refreshAdminSession,
    activeBuilderConfig,
    activeVisualOverrides,
    isBuilderDraftPreview,
    highlightSectionId,
    setHighlightSectionId,
    selectedPreviewElement,
    setSelectedPreviewElement,
    selectPreviewTarget,
    siteVersions,
    recycleBin,
    canGlobalUndo,
    canGlobalRedo,
    isUndoRedoBusy,
    globalUndo,
    globalRedo,
    cart,
    isCartOpen,
    setIsCartOpen,
    isSearchOpen,
    setIsSearchOpen,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    appliedCoupon,
    applyCouponCode,
    removeCoupon,
    cartSubtotal,
    cartDiscount,
    wishlistIds,
    toggleWishlist,
    lastConfirmedOrder,
    setLastConfirmedOrder,
    toast,
    showToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
