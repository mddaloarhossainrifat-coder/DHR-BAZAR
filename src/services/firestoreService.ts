import {
  collection,
  deleteDoc,
  doc,
  DocumentReference,
  DocumentSnapshot,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, isSuperAdminEmail, OperationType, SUPER_ADMIN_EMAIL } from '../firebase';
import { uploadMediaToCloudinary, CloudinaryFolder, CloudinaryResourceType } from './cloudinaryService';
import {
  AdminAuditLog,
  AdminInvite,
  AdminModuleKey,
  AdminNotification,
  AdminUser,
  AllSettings,
  Banner,
  BuilderConfig,
  BuilderHistorySettings,
  Category,
  Coupon,
  CustomOrderStatus,
  CustomerNotification,
  CustomerProfile,
  Language,
  LocationDivision,
  NewsletterSubscriber,
  Order,
  OrderCustomMessage,
  OrderPushLog,
  OrderStatus,
  OrderTrackingItemSummary,
  Product,
  PublishMetaSettings,
  Review,
  RewardTransaction,
  RiderInfo,
  TrackingIconKey,
  TrackingLookup,
  VisualDraftOverrides,
} from '../types';
import {
  buildTrackingUrl,
  generateSecureTrackingToken,
  resolveOrderStatusMeta,
} from '../data/orderStatuses';
import {
  broadcastCustomizationPublished,
  syncBuilderConfigToSections,
  syncSectionsToBuilderConfig,
} from '../utils/customizationSync';
import { recordGlobalVersion, stripUndefined } from './versionHistoryService';
import {
  DEFAULT_SETTINGS,
  INITIAL_BANNERS,
  INITIAL_CATEGORIES,
  INITIAL_COUPONS,
  INITIAL_PRODUCTS,
} from '../data/initialData';
import { BANGLADESH_DIVISIONS, buildCompactDivisionOverride } from '../data/bangladeshLocations';

export function toEpochMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') {
    const t = Date.parse(value);
    return Number.isNaN(t) ? 0 : t;
  }
  if (typeof value === 'object') {
    const v = value as { toMillis?: () => number; seconds?: number; nanoseconds?: number };
    if (typeof v.toMillis === 'function') {
      try {
        return v.toMillis();
      } catch {
        return 0;
      }
    }
    if (typeof v.seconds === 'number') {
      return v.seconds * 1000 + Math.floor((v.nanoseconds || 0) / 1e6);
    }
  }
  return 0;
}

function sortByCreatedDesc<T extends { createdAt?: unknown }>(items: T[]): T[] {
  return [...items].sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt));
}

function isTransientOfflineError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  const code = (error as { code?: string } | null)?.code;
  return (
    code === 'unavailable' ||
    msg.includes('client is offline') ||
    msg.includes('failed to get document because the client is offline')
  );
}

async function getDocResilient(refDoc: DocumentReference): Promise<DocumentSnapshot> {
  try {
    return await getDoc(refDoc);
  } catch (error) {
    if (isTransientOfflineError(error)) {
      await new Promise((resolve) => setTimeout(resolve, 900));
      return await getDoc(refDoc);
    }
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Public Storefront Subscriptions
// ---------------------------------------------------------------------------
export function subscribeProducts(
  includeHidden: boolean,
  onData: (products: Product[]) => void,
  onReady?: () => void
) {
  const path = 'products';
  const q = includeHidden
    ? query(collection(db, path))
    : query(collection(db, path), where('isPublished', '==', true));

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as Product);
      onData(list);
      onReady?.();
    },
    (error) => {
      // Allow graceful handling when rules aren't seeded or offline
      console.warn('Products snapshot warning:', error.message);
      onReady?.();
    }
  );
}

export function subscribeCategories(
  includeInactive: boolean,
  onData: (cats: Category[]) => void,
  onReady?: () => void
) {
  const path = 'categories';
  const q = includeInactive
    ? query(collection(db, path), orderBy('order', 'asc'))
    : query(collection(db, path), where('isActive', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as Category).sort((a, b) => a.order - b.order);
      onData(list);
      onReady?.();
    },
    (error) => {
      console.warn('Categories snapshot warning:', error.message);
      onReady?.();
    }
  );
}

export function subscribeBanners(
  includeInactive: boolean,
  onData: (banners: Banner[]) => void,
  onReady?: () => void
) {
  const path = 'banners';
  const q = includeInactive
    ? query(collection(db, path), orderBy('order', 'asc'))
    : query(collection(db, path), where('isActive', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as Banner).sort((a, b) => a.order - b.order);
      onData(list);
      onReady?.();
    },
    (error) => {
      console.warn('Banners snapshot warning:', error.message);
      onReady?.();
    }
  );
}

export function subscribeLocations(includeInactive: boolean, onData: (locs: LocationDivision[]) => void) {
  const path = 'locations';
  const q = includeInactive
    ? query(collection(db, path))
    : query(collection(db, path), where('isActive', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as LocationDivision);
      onData(list);
    },
    (error) => {
      console.warn('Locations snapshot warning:', error.message);
    }
  );
}

export function subscribeSettings(
  onData: (settings: Partial<AllSettings>) => void,
  onReady?: () => void
) {
  const path = 'settings';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const merged: Partial<AllSettings> = {};
      snap.docs.forEach((d) => {
        const key = d.id as keyof AllSettings;
        const payload = d.data() as { key: string; data: unknown };
        if (payload?.data) {
          (merged as Record<string, unknown>)[key] = payload.data;
        }
      });
      onData(merged);
      onReady?.();
    },
    (error) => {
      console.warn('Settings snapshot warning:', error.message);
      onReady?.();
    }
  );
}

export function subscribeReviews(includeUnapproved: boolean, onData: (reviews: Review[]) => void) {
  const path = 'reviews';
  const q = includeUnapproved
    ? query(collection(db, path))
    : query(collection(db, path), where('isApproved', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as Review));
    },
    (error) => {
      console.warn('Reviews snapshot warning:', error.message);
    }
  );
}

export function subscribeCoupons(includeInactive: boolean, onData: (coupons: Coupon[]) => void) {
  const path = 'coupons';
  const q = includeInactive
    ? query(collection(db, path))
    : query(collection(db, path), where('isActive', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as Coupon));
    },
    (error) => {
      console.warn('Coupons snapshot warning:', error.message);
    }
  );
}

// ---------------------------------------------------------------------------
// Customer Profile, Wishlist & My Orders
// ---------------------------------------------------------------------------
export async function ensureCustomerProfile(
  uid: string,
  name: string,
  email?: string,
  guestWishlist: string[] = [],
  photoURL?: string
): Promise<CustomerProfile> {
  const path = `customers/${uid}`;
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Authentication session ended before customer profile sync.');
  }

  const safeWishlist = Array.from(
    new Set(guestWishlist.filter((id) => typeof id === 'string' && id.trim().length > 0))
  ).slice(0, 100);
  const safeName = (name || 'DHR Customer').trim().slice(0, 120) || 'DHR Customer';
  const rawEmail = (email || '').trim().slice(0, 160);
  const isSyntheticMobileEmail = rawEmail.toLowerCase().endsWith('@customer.dhrbazar.app');
  const safeEmail = isSyntheticMobileEmail ? '' : rawEmail;
  const derivedPhone = isSyntheticMobileEmail ? rawEmail.split('@')[0].replace(/[^0-9]/g, '').slice(0, 20) : '';
  const safePhoto = (photoURL || '').trim().slice(0, 900);

  let snap;
  try {
    snap = await getDocResilient(doc(db, 'customers', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Authentication session ended before customer profile write.');
  }

  if (snap.exists()) {
    const existing = snap.data() as CustomerProfile;
    const mergedWishlist = Array.from(
      new Set([...(existing.wishlistIds || []), ...safeWishlist])
    ).slice(0, 100);
    const updates: Record<string, unknown> = {};
    if (mergedWishlist.length !== (existing.wishlistIds || []).length) {
      updates.wishlistIds = mergedWishlist;
    }
    if (safePhoto && existing.photoURL !== safePhoto) {
      updates.photoURL = safePhoto;
    }
    if (Object.keys(updates).length > 0) {
      updates.updatedAt = serverTimestamp();
      try {
        await updateDoc(doc(db, 'customers', uid), updates);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }
    return {
      ...existing,
      photoURL: safePhoto || existing.photoURL,
      wishlistIds: mergedWishlist,
    };
  }

  const profile: CustomerProfile = {
    uid,
    name: safeName,
    ...(safeEmail ? { email: safeEmail } : {}),
    phone: derivedPhone,
    ...(safePhoto ? { photoURL: safePhoto } : {}),
    authType: isSyntheticMobileEmail ? 'mobile_password' : 'google',
    savedAddresses: [],
    wishlistIds: safeWishlist,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'customers', uid), profile);
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomerWishlist(uid: string, wishlistIds: string[]) {
  const path = `customers/${uid}`;
  try {
    await updateDoc(doc(db, 'customers', uid), {
      wishlistIds: wishlistIds.slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCustomerAddress(uid: string, profile: CustomerProfile) {
  const path = `customers/${uid}`;
  try {
    await updateDoc(doc(db, 'customers', uid), {
      savedAddresses: profile.savedAddresses.slice(0, 10),
      phone: profile.phone || '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchCustomerOrders(uid: string): Promise<Order[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), where('userId', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------------------------------------------------------------------------
// Order Placement (Atomic Batch) & Zero-PII Tracking
// ---------------------------------------------------------------------------
function buildItemsSummary(order: Pick<Order, 'items'>): OrderTrackingItemSummary[] {
  return (order.items || []).slice(0, 50).map((item) => {
    const entry: OrderTrackingItemSummary = {
      productId: String(item.productId || '').slice(0, 128),
      nameEn: String(item.nameEn || item.nameBn || 'Product').slice(0, 160),
      nameBn: String(item.nameBn || item.nameEn || 'পণ্য').slice(0, 160),
      size: String(item.size || 'Standard').slice(0, 40),
      color: String(item.color || '—').slice(0, 40),
      quantity: Number(item.quantity || 1),
      unitPrice: Number(item.unitPrice || 0),
    };
    if (item.image) {
      entry.image = String(item.image).slice(0, 600);
    }
    return entry;
  });
}

function buildDeliveryAreaSummary(
  order: Pick<Order, 'division' | 'district' | 'upazila'>
): string {
  return [order.upazila, order.district, order.division]
    .filter((p) => typeof p === 'string' && p.trim().length > 0)
    .join(', ')
    .slice(0, 200);
}

export async function placeOrderAtomic(
  orderInput: Omit<Order, 'createdAt' | 'updatedAt' | 'status' | 'statusHistory'>
): Promise<Order> {
  const orderPath = `orders/${orderInput.id}`;
  const cleanTrack = orderInput.trackingId.trim().toUpperCase();
  const trackingToken =
    orderInput.trackingToken && /^[a-zA-Z0-9_-]{16,128}$/.test(orderInput.trackingToken)
      ? orderInput.trackingToken
      : generateSecureTrackingToken();
  const trackingUrl = orderInput.trackingUrl || buildTrackingUrl(trackingToken);
  const notifId = `notif-${orderInput.id}`;

  const nowIso = new Date().toISOString();
  const receivedMeta = resolveOrderStatusMeta('Order Received');
  const initialStep = {
    status: 'Order Received' as OrderStatus,
    timestamp: nowIso,
    labelEn: receivedMeta.labelEn,
    labelBn: receivedMeta.labelBn,
    descriptionEn: receivedMeta.descriptionEn,
    descriptionBn: receivedMeta.descriptionBn,
    color: receivedMeta.color,
    noteEn: 'Order placed via Cash on Delivery.',
    noteBn: 'ক্যাশ অন ডেলিভারির মাধ্যমে অর্ডার সম্পন্ন হয়েছে।',
    destinationEn: 'DHR Bazar Central Hub',
    destinationBn: 'ডিএইচআর বাজার সেন্ট্রাল হাব',
    iconKey: 'package_check' as TrackingIconKey,
  };

  const itemCount = orderInput.items.reduce((sum, item) => sum + (item.quantity || 1), 0);
  const orderDoc: Record<string, unknown> = {
    ...orderInput,
    trackingId: cleanTrack,
    trackingToken,
    trackingUrl,
    paymentStatus: orderInput.paymentStatus || 'Pending',
    status: 'Order Received',
    statusColor: receivedMeta.color,
    statusDescriptionEn: receivedMeta.descriptionEn,
    statusDescriptionBn: receivedMeta.descriptionBn,
    destinationEn: orderInput.division,
    destinationBn: orderInput.division,
    iconKey: 'package_check',
    statusHistory: [initialStep],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  // Strip undefined and empty optional fields so strict Firestore rules accept cleanly
  Object.keys(orderDoc).forEach((key) => {
    if (orderDoc[key] === undefined) {
      delete orderDoc[key];
    }
  });
  if (orderInput.isGuest || !orderInput.userId) {
    delete orderDoc.userId;
  }
  if (!orderInput.couponCode) delete orderDoc.couponCode;
  if (!orderInput.instructions) delete orderDoc.instructions;
  if (!orderInput.altPhone) delete orderDoc.altPhone;
  if (!orderInput.email) delete orderDoc.email;
  if (!orderInput.unionOrMunicipality) delete orderDoc.unionOrMunicipality;
  if (!orderInput.unionId) delete orderDoc.unionId;
  if (!orderInput.cityCorporationId) delete orderDoc.cityCorporationId;
  if (!orderInput.ward) delete orderDoc.ward;
  if (!orderInput.postalCode) delete orderDoc.postalCode;
  if (!orderInput.deliveryMethod) delete orderDoc.deliveryMethod;

  const baseTrackingFields = {
    trackingId: cleanTrack,
    trackingToken,
    orderId: orderInput.id,
    division: orderInput.division,
    deliveryAreaSummary: buildDeliveryAreaSummary(orderInput),
    destinationEn: 'DHR Bazar Central Hub',
    destinationBn: 'ডিএইচআর বাজার সেন্ট্রাল হাব',
    iconKey: 'package_check' as TrackingIconKey,
    itemCount,
    total: orderInput.total,
    orderDateIso: nowIso,
    itemsSummary: buildItemsSummary(orderInput),
    status: 'Order Received' as OrderStatus,
    statusColor: receivedMeta.color,
    statusDescriptionEn: receivedMeta.descriptionEn,
    statusDescriptionBn: receivedMeta.descriptionBn,
    statusHistory: [initialStep],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const trackingDocById: TrackingLookup = {
    lookupKey: cleanTrack,
    ...baseTrackingFields,
  };
  const trackingDocByToken: TrackingLookup = {
    lookupKey: trackingToken,
    ...baseTrackingFields,
  };

  const notifDoc: AdminNotification = {
    id: notifId,
    type: 'new_order',
    titleEn: `New Order ${orderInput.id}`,
    titleBn: `নতুন অর্ডার ${orderInput.id}`,
    messageEn: `${orderInput.customerName} (${orderInput.division}) • ${itemCount} item(s) • ৳${orderInput.total}`,
    messageBn: `${orderInput.customerName} (${orderInput.division}) • ${itemCount}টি পণ্য • ৳${orderInput.total}`,
    relatedId: orderInput.id,
    orderId: orderInput.id,
    trackingId: cleanTrack,
    customerName: orderInput.customerName.slice(0, 120),
    itemCount,
    total: orderInput.total,
    orderStatus: 'Order Received',
    read: false,
    createdAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderInput.id), orderDoc);
    batch.set(doc(db, 'trackingLookups', cleanTrack), trackingDocById);
    batch.set(doc(db, 'trackingLookups', trackingToken), trackingDocByToken);
    batch.set(doc(db, 'adminNotifications', notifId), notifDoc);
    await batch.commit();

    // Non-blocking server-side email notification to Admin Email (idempotent per orderId)
    if (typeof window !== 'undefined') {
      fetch('/api/orders/notify-new', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: orderInput.id,
          trackingId: cleanTrack,
          trackingToken,
          customerName: orderInput.customerName,
          phone: orderInput.phone,
          itemsSummaryText: orderInput.items
            .slice(0, 5)
            .map((i) => `${i.nameEn} x${i.quantity}`)
            .join(', '),
          origin: window.location.origin,
        }),
      }).catch(() => {});
    }

    return {
      ...(orderDoc as unknown as Order),
      trackingToken,
      trackingUrl,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, orderPath);
  }
}

export async function lookupOrderTracking(
  tokenOrId: string,
  phoneLast4?: string
): Promise<TrackingLookup | null> {
  const raw = tokenOrId.trim();
  if (!raw) return null;

  const tryKeys = Array.from(new Set([raw, raw.toUpperCase(), raw.toLowerCase()]));
  try {
    for (const candidate of tryKeys) {
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(candidate)) continue;
      const snap = await getDocResilient(doc(db, 'trackingLookups', candidate));
      if (snap.exists()) {
        return snap.data() as TrackingLookup;
      }
    }

    if (phoneLast4 && phoneLast4.trim().length === 4) {
      const legacyKey = `${raw.toUpperCase()}_${phoneLast4.trim()}`;
      const legacySnap = await getDocResilient(doc(db, 'trackingLookups', legacyKey));
      if (legacySnap.exists()) {
        return legacySnap.data() as TrackingLookup;
      }
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `trackingLookups/${raw}`);
  }
}

/**
 * Single-document real-time listener for Customer Tracking Page.
 * Minimal Firestore quota usage: exactly 1 doc listened to, zero polling.
 */
export function subscribeTrackingLookup(
  lookupKey: string,
  onData: (data: TrackingLookup | null) => void,
  onError?: (err: Error) => void
) {
  const cleanKey = lookupKey.trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanKey)) {
    onData(null);
    return () => {};
  }
  return onSnapshot(
    doc(db, 'trackingLookups', cleanKey),
    (snap) => {
      onData(snap.exists() ? (snap.data() as TrackingLookup) : null);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

// ---------------------------------------------------------------------------
// Reviews
// ---------------------------------------------------------------------------
export async function submitProductReview(review: Omit<Review, 'createdAt'>) {
  const path = `reviews/${review.id}`;
  try {
    await setDoc(doc(db, 'reviews', review.id), {
      ...review,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---------------------------------------------------------------------------
// Admin Authentication & Role Verification
// ---------------------------------------------------------------------------
export const ALL_SUPER_ADMIN_PERMISSIONS: AdminModuleKey[] = [
  'overview',
  'reports',
  'preview',
  'builder',
  'layoutSize',
  'menuDesign',
  'interactiveExperience',
  'loadingExperience',
  'popups',
  'flashSale',
  'seo',
  'backup',
  'ai',
  'products',
  'categories',
  'orders',
  'notifications',
  'tracking',
  'customers',
  'reviews',
  'coupons',
  'inventory',
  'banners',
  'sections',
  'logo',
  'locations',
  'delivery',
  'theme',
  'language',
  'footer',
  'contact',
  'animations',
  'memos',
  'website',
  'history',
  'recycleBin',
  'authSettings',
  'admins',
];

const inflightAdminResolves = new Map<string, Promise<AdminUser | null>>();

export function resolveAdminAccount(
  uid: string,
  email?: string | null,
  emailVerified?: boolean,
  displayName?: string | null,
  photoURL?: string | null
): Promise<AdminUser | null> {
  const existingPromise = inflightAdminResolves.get(uid);
  if (existingPromise) {
    return existingPromise;
  }

  const run = (async (): Promise<AdminUser | null> => {
    const path = `admins/${uid}`;
    if (!auth.currentUser || auth.currentUser.uid !== uid) {
      return null;
    }

    const cleanName = (displayName || '').trim().slice(0, 120);
    const cleanPhoto = (photoURL || '').trim().slice(0, 900);

    // 1. Primary Store Owner (SUPER_ADMIN_EMAIL): Direct unconditional Super Admin access + auto-bootstrap/self-heal
    if (isSuperAdminEmail(email) && emailVerified !== false) {
      const ownerAccount: AdminUser = {
        uid,
        name: cleanName || 'Store Owner',
        email: SUPER_ADMIN_EMAIL,
        phone: '01983541753',
        photoURL: cleanPhoto,
        authType: 'google',
        role: 'super_admin',
        permissions: ALL_SUPER_ADMIN_PERMISSIONS,
        active: true,
      };

      try {
        const adminSnap = await getDocResilient(doc(db, 'admins', uid));
        if (!adminSnap.exists()) {
          await setDoc(doc(db, 'admins', uid), {
            ...ownerAccount,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const existing = adminSnap.data() as Partial<AdminUser>;
          const needsHeal =
            existing.role !== 'super_admin' ||
            existing.active !== true ||
            existing.email !== SUPER_ADMIN_EMAIL ||
            !Array.isArray(existing.permissions) ||
            ALL_SUPER_ADMIN_PERMISSIONS.some((p) => !existing.permissions?.includes(p)) ||
            (cleanName && existing.name !== cleanName) ||
            (cleanPhoto && existing.photoURL !== cleanPhoto);

          if (needsHeal) {
            const repairedName = cleanName || existing.name || 'Store Owner';
            const repairedPhoto = cleanPhoto || existing.photoURL || '';
            try {
              await updateDoc(doc(db, 'admins', uid), {
                name: repairedName.slice(0, 120),
                email: SUPER_ADMIN_EMAIL,
                photoURL: repairedPhoto.slice(0, 900),
                authType: 'google',
                role: 'super_admin',
                permissions: ALL_SUPER_ADMIN_PERMISSIONS,
                active: true,
                updatedAt: serverTimestamp(),
              });
            } catch {
              await setDoc(doc(db, 'admins', uid), {
                ...ownerAccount,
                name: repairedName.slice(0, 120),
                photoURL: repairedPhoto.slice(0, 900),
                createdAt: existing.createdAt || serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          }
        }
      } catch (err) {
        // Never lock out the verified Primary Owner on transient Firestore errors
        console.warn('Owner bootstrap/sync warning:', err instanceof Error ? err.message : err);
      }

      return ownerAccount;
    }

    // 2. Existing Non-Owner Staff/Manager/Admin record lookup
    let adminSnap;
    try {
      adminSnap = await getDocResilient(doc(db, 'admins', uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }

    if (adminSnap.exists()) {
      const adminData = adminSnap.data() as AdminUser & { isActive?: boolean };
      const isRecordActive = adminData.active === true || adminData.isActive === true;
      // Only SUPER_ADMIN_EMAIL may hold super_admin role
      if (!isRecordActive || adminData.role === 'super_admin') {
        return null;
      }

      const sanitizedPerms = (adminData.permissions || []).filter((p) => p !== 'admins');
      const normalizedData: AdminUser = {
        ...adminData,
        active: isRecordActive,
        permissions: sanitizedPerms,
      };

      // Sync latest Google profile displayName & photoURL on login
      if (
        adminData.authType === 'google' &&
        ((cleanPhoto && adminData.photoURL !== cleanPhoto) ||
          (cleanName && adminData.name !== cleanName))
      ) {
        const synced: AdminUser = {
          ...normalizedData,
          name: cleanName || adminData.name,
          photoURL: cleanPhoto || adminData.photoURL || '',
        };
        updateDoc(doc(db, 'admins', uid), {
          name: synced.name,
          photoURL: synced.photoURL,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
        return synced;
      }

      return normalizedData;
    }

    if (!auth.currentUser || auth.currentUser.uid !== uid) {
      return null;
    }

    // 3. Check pre-authorized Google admin invite (non-owner)
    if (email && emailVerified) {
      const lowerEmail = email.toLowerCase();
      const invitePath = `adminInvites/${lowerEmail}`;
      let inviteSnap;
      try {
        inviteSnap = await getDocResilient(doc(db, 'adminInvites', lowerEmail));
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, invitePath);
      }

      if (inviteSnap.exists()) {
        const invite = inviteSnap.data() as AdminInvite;
        if (invite.active && auth.currentUser?.uid === uid) {
          const safeRole = invite.role === 'admin' || invite.role === 'manager' ? invite.role : 'staff';
          const safePerms = (invite.permissions || []).filter((p) => p !== 'admins');
          const newAdmin: AdminUser = {
            uid,
            name: (cleanName || invite.name || 'Admin Staff').trim().slice(0, 120),
            email: lowerEmail,
            photoURL: cleanPhoto,
            authType: 'google',
            role: safeRole,
            permissions: safePerms,
            active: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          try {
            await setDoc(doc(db, 'admins', uid), newAdmin);
            return newAdmin;
          } catch (error) {
            handleFirestoreError(error, OperationType.CREATE, path);
          }
        }
      }
    }

    return null;
  })();

  inflightAdminResolves.set(uid, run);
  run.finally(() => {
    if (inflightAdminResolves.get(uid) === run) {
      inflightAdminResolves.delete(uid);
    }
  });
  return run;
}

// ---------------------------------------------------------------------------
// Admin Subscriptions & Operations
// ---------------------------------------------------------------------------
export function subscribeAllOrders(
  onData: (orders: Order[]) => void,
  onError?: (err: Error) => void
) {
  return onSnapshot(
    collection(db, 'orders'),
    (snap) => {
      onData(sortByCreatedDesc(snap.docs.map((d) => d.data() as Order)));
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    }
  );
}

export async function fetchAllOrdersServerFallback(): Promise<Order[]> {
  try {
    const snap = await getDocsFromServer(collection(db, 'orders'));
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as Order));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export function subscribeAllCustomers(onData: (customers: CustomerProfile[]) => void) {
  return onSnapshot(
    collection(db, 'customers'),
    (snap) => {
      onData(snap.docs.map((d) => d.data() as CustomerProfile));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'customers')
  );
}

export function subscribeAdminNotifications(
  onData: (notifs: AdminNotification[]) => void,
  onError?: (err: Error) => void
) {
  return onSnapshot(
    collection(db, 'adminNotifications'),
    (snap) => {
      onData(sortByCreatedDesc(snap.docs.map((d) => d.data() as AdminNotification)));
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, 'adminNotifications');
      }
    }
  );
}

export async function fetchAllNotificationsServerFallback(): Promise<AdminNotification[]> {
  try {
    const snap = await getDocsFromServer(collection(db, 'adminNotifications'));
    return sortByCreatedDesc(snap.docs.map((d) => d.data() as AdminNotification));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'adminNotifications');
  }
}

export function subscribeAdminUsers(onData: (admins: AdminUser[]) => void) {
  return onSnapshot(
    collection(db, 'admins'),
    (snap) => {
      onData(snap.docs.map((d) => d.data() as AdminUser));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'admins')
  );
}

export function subscribeAdminInvites(onData: (invites: AdminInvite[]) => void) {
  return onSnapshot(
    collection(db, 'adminInvites'),
    (snap) => {
      onData(snap.docs.map((d) => d.data() as AdminInvite));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'adminInvites')
  );
}

export interface UpdateOrderTrackingOptions {
  customStatusLabelEn?: string;
  customStatusLabelBn?: string;
  statusColor?: string;
  statusDescriptionEn?: string;
  statusDescriptionBn?: string;
  customMessage?: string;
  destinationEn?: string;
  destinationBn?: string;
  iconKey?: TrackingIconKey;
  noteEn?: string;
  noteBn?: string;
  carrierName?: string;
  estimatedDelivery?: string;
  updatedBy?: string;
  riderInfo?: RiderInfo;
}

function resolveOrderCreatedIso(order: Order): string | undefined {
  const ms = toEpochMs(order.createdAt);
  return ms ? new Date(ms).toISOString() : undefined;
}

function buildTrackingLookupPayload(
  order: Order,
  overrides: Partial<TrackingLookup> = {},
  lookupKeyOverride?: string
): Record<string, unknown> {
  const cleanTrack = order.trackingId.trim().toUpperCase();
  const lookupKey = lookupKeyOverride || cleanTrack;
  const status = overrides.status || order.status;
  const createdIso = overrides.orderDateIso || resolveOrderCreatedIso(order);

  const payload: Record<string, unknown> = {
    lookupKey,
    trackingId: cleanTrack,
    orderId: order.id,
    division: order.division,
    deliveryAreaSummary: buildDeliveryAreaSummary(order),
    itemCount: (order.items || []).reduce((sum, item) => sum + (item.quantity || 1), 0) || 1,
    total: order.total,
    itemsSummary: buildItemsSummary(order),
    status,
    statusHistory: (overrides.statusHistory || order.statusHistory || []).slice(-100),
    createdAt: order.createdAt || serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (createdIso) payload.orderDateIso = createdIso;
  const token = overrides.trackingToken ?? order.trackingToken;
  if (token) payload.trackingToken = token;

  const destEn = overrides.destinationEn ?? order.destinationEn;
  const destBn = overrides.destinationBn ?? order.destinationBn;
  const labelEn = overrides.customStatusLabelEn ?? order.customStatusLabelEn;
  const labelBn = overrides.customStatusLabelBn ?? order.customStatusLabelBn;
  const statusColor = overrides.statusColor ?? order.statusColor;
  const descEn = overrides.statusDescriptionEn ?? order.statusDescriptionEn;
  const descBn = overrides.statusDescriptionBn ?? order.statusDescriptionBn;
  const customMessage = overrides.customMessage ?? order.customMessage;
  const iconKey = overrides.iconKey ?? order.iconKey;
  const carrierName = overrides.carrierName ?? order.carrierName;
  const est = overrides.estimatedDelivery ?? order.estimatedDelivery;
  const riderName = overrides.riderName ?? order.riderInfo?.name;
  const riderPhone = overrides.riderPhone ?? order.riderInfo?.phone;
  const riderNote = overrides.riderNote ?? order.riderInfo?.note;

  if (destEn) payload.destinationEn = destEn;
  if (destBn) payload.destinationBn = destBn;
  if (labelEn) payload.customStatusLabelEn = labelEn;
  if (labelBn) payload.customStatusLabelBn = labelBn;
  if (statusColor) payload.statusColor = statusColor;
  if (descEn) payload.statusDescriptionEn = descEn;
  if (descBn) payload.statusDescriptionBn = descBn;
  if (customMessage) payload.customMessage = customMessage.slice(0, 600);
  if (iconKey) payload.iconKey = iconKey;
  if (carrierName) payload.carrierName = carrierName;
  if (est) payload.estimatedDelivery = est;
  if (riderName) payload.riderName = riderName.slice(0, 120);
  if (riderPhone) payload.riderPhone = riderPhone.slice(0, 32);
  if (riderNote) payload.riderNote = riderNote.slice(0, 300);

  return payload;
}

function writeBothTrackingDocs(
  batch: ReturnType<typeof writeBatch>,
  order: Order,
  overrides: Partial<TrackingLookup> = {}
) {
  const cleanTrack = order.trackingId.trim().toUpperCase();
  const byTrack = buildTrackingLookupPayload(order, overrides, cleanTrack);
  batch.set(doc(db, 'trackingLookups', cleanTrack), byTrack);
  const token = overrides.trackingToken ?? order.trackingToken;
  if (token && /^[a-zA-Z0-9_-]{16,128}$/.test(token)) {
    const byToken = buildTrackingLookupPayload(order, overrides, token);
    batch.set(doc(db, 'trackingLookups', token), byToken);
  }
}

export async function updateOrderStatusAdmin(
  order: Order,
  nextStatus: OrderStatus,
  options: UpdateOrderTrackingOptions = {}
) {
  const orderPath = `orders/${order.id}`;
  const nowIso = new Date().toISOString();

  const meta = resolveOrderStatusMeta(nextStatus, [], {
    labelEn: options.customStatusLabelEn,
    labelBn: options.customStatusLabelBn,
    descriptionEn: options.statusDescriptionEn,
    descriptionBn: options.statusDescriptionBn,
    color: options.statusColor,
    iconKey: options.iconKey,
  });

  const cleanMsg = options.customMessage?.trim() || '';
  const nextStep: Record<string, unknown> = {
    status: nextStatus,
    timestamp: nowIso,
    labelEn: (options.customStatusLabelEn || meta.labelEn).trim(),
    labelBn: (options.customStatusLabelBn || meta.labelBn).trim(),
    descriptionEn: (options.statusDescriptionEn || meta.descriptionEn).trim().slice(0, 400),
    descriptionBn: (options.statusDescriptionBn || meta.descriptionBn).trim().slice(0, 400),
    color: options.statusColor || meta.color,
    noteEn: (options.noteEn || options.statusDescriptionEn || meta.descriptionEn || `Updated to ${nextStatus}.`).trim().slice(0, 400),
    noteBn: (options.noteBn || options.statusDescriptionBn || meta.descriptionBn || `${nextStatus} অবস্থায় আপডেট হয়েছে।`).trim().slice(0, 400),
  };
  if (cleanMsg) nextStep.customMessage = cleanMsg.slice(0, 600);
  if (options.updatedBy) nextStep.updatedBy = options.updatedBy.slice(0, 120);
  if (options.destinationEn) nextStep.destinationEn = options.destinationEn.trim();
  if (options.destinationBn) nextStep.destinationBn = options.destinationBn.trim();
  if (options.iconKey || meta.iconKey) nextStep.iconKey = options.iconKey || meta.iconKey;

  const updatedHistory = ([...(order.statusHistory || []), nextStep].slice(-100)) as Order['statusHistory'];

  const orderUpdate: Record<string, unknown> = {
    status: nextStatus,
    statusColor: options.statusColor || meta.color,
    statusDescriptionEn: (options.statusDescriptionEn ?? meta.descriptionEn).trim().slice(0, 400),
    statusDescriptionBn: (options.statusDescriptionBn ?? meta.descriptionBn).trim().slice(0, 400),
    customStatusLabelEn: (options.customStatusLabelEn ?? meta.labelEn).trim().slice(0, 120),
    customStatusLabelBn: (options.customStatusLabelBn ?? meta.labelBn).trim().slice(0, 120),
    iconKey: options.iconKey || meta.iconKey,
    statusHistory: updatedHistory,
    updatedAt: serverTimestamp(),
  };

  if (options.destinationEn !== undefined) orderUpdate.destinationEn = options.destinationEn.trim();
  if (options.destinationBn !== undefined) orderUpdate.destinationBn = options.destinationBn.trim();
  if (options.carrierName !== undefined) orderUpdate.carrierName = options.carrierName.trim();
  if (options.estimatedDelivery !== undefined) orderUpdate.estimatedDelivery = options.estimatedDelivery.trim();
  if (cleanMsg) {
    orderUpdate.customMessage = cleanMsg.slice(0, 600);
    const nextMessages: OrderCustomMessage[] = [
      ...(order.customMessages || []),
      {
        id: `msg_${Date.now()}`,
        message: cleanMsg.slice(0, 600),
        createdAtIso: nowIso,
        ...(options.updatedBy ? { updatedBy: options.updatedBy.slice(0, 120) } : {}),
      },
    ].slice(-50);
    orderUpdate.customMessages = nextMessages;
  }
  if (options.riderInfo) {
    orderUpdate.riderInfo = {
      name: (options.riderInfo.name || '').trim().slice(0, 120),
      phone: (options.riderInfo.phone || '').trim().slice(0, 32),
      note: (options.riderInfo.note || '').trim().slice(0, 300),
      updatedAtIso: nowIso,
    };
  }

  const trackingOverrides: Partial<TrackingLookup> = {
    status: nextStatus,
    statusColor: options.statusColor || meta.color,
    statusDescriptionEn: (options.statusDescriptionEn ?? meta.descriptionEn).trim().slice(0, 400),
    statusDescriptionBn: (options.statusDescriptionBn ?? meta.descriptionBn).trim().slice(0, 400),
    statusHistory: updatedHistory,
    customStatusLabelEn: (options.customStatusLabelEn ?? meta.labelEn).trim().slice(0, 120),
    customStatusLabelBn: (options.customStatusLabelBn ?? meta.labelBn).trim().slice(0, 120),
    destinationEn: options.destinationEn?.trim(),
    destinationBn: options.destinationBn?.trim(),
    iconKey: options.iconKey || meta.iconKey,
    carrierName: options.carrierName?.trim(),
    estimatedDelivery: options.estimatedDelivery?.trim(),
    ...(cleanMsg ? { customMessage: cleanMsg.slice(0, 600) } : {}),
    ...(options.riderInfo
      ? {
          riderName: (options.riderInfo.name || '').trim().slice(0, 120),
          riderPhone: (options.riderInfo.phone || '').trim().slice(0, 32),
          riderNote: (options.riderInfo.note || '').trim().slice(0, 300),
        }
      : {}),
  };

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), orderUpdate);
    writeBothTrackingDocs(batch, order, trackingOverrides);
    await batch.commit();
    // Best-effort sync of linked notification status without risking order update rollback
    updateDoc(doc(db, 'adminNotifications', `notif-${order.id}`), {
      orderStatus: nextStatus,
    }).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, orderPath);
  }
}

export async function updateOrderRiderAdmin(order: Order, rider: RiderInfo) {
  const orderPath = `orders/${order.id}`;
  const nowIso = new Date().toISOString();
  const cleanRider: RiderInfo = {
    name: (rider.name || '').trim().slice(0, 120),
    phone: (rider.phone || '').trim().slice(0, 32),
    note: (rider.note || '').trim().slice(0, 300),
    updatedAtIso: nowIso,
  };
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      riderInfo: cleanRider,
      updatedAt: serverTimestamp(),
    });
    writeBothTrackingDocs(batch, order, {
      riderName: cleanRider.name,
      riderPhone: cleanRider.phone,
      riderNote: cleanRider.note,
    });
    await batch.commit();
    return cleanRider;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, orderPath);
  }
}

export async function sendOrderCustomMessageAdmin(
  order: Order,
  message: string,
  options: { attachToTimeline?: boolean; updatedBy?: string } = {}
) {
  const cleanMsg = message.trim().slice(0, 600);
  if (!cleanMsg) return;
  const nowIso = new Date().toISOString();
  const nextMessages: OrderCustomMessage[] = [
    ...(order.customMessages || []),
    {
      id: `msg_${Date.now()}`,
      message: cleanMsg,
      createdAtIso: nowIso,
      ...(options.updatedBy ? { updatedBy: options.updatedBy.slice(0, 120) } : {}),
    },
  ].slice(-50);

  const orderUpdate: Record<string, unknown> = {
    customMessage: cleanMsg,
    customMessages: nextMessages,
    updatedAt: serverTimestamp(),
  };

  let updatedHistory = order.statusHistory || [];
  if (options.attachToTimeline) {
    const meta = resolveOrderStatusMeta(order.status, [], {
      labelEn: order.customStatusLabelEn,
      labelBn: order.customStatusLabelBn,
      color: order.statusColor,
      iconKey: order.iconKey,
    });
    updatedHistory = [
      ...updatedHistory,
      {
        status: order.status,
        timestamp: nowIso,
        labelEn: meta.labelEn,
        labelBn: meta.labelBn,
        descriptionEn: cleanMsg.slice(0, 400),
        descriptionBn: cleanMsg.slice(0, 400),
        color: meta.color,
        iconKey: meta.iconKey,
        customMessage: cleanMsg,
        ...(options.updatedBy ? { updatedBy: options.updatedBy.slice(0, 120) } : {}),
        noteEn: cleanMsg.slice(0, 400),
        noteBn: cleanMsg.slice(0, 400),
      },
    ].slice(-100);
    orderUpdate.statusHistory = updatedHistory;
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), orderUpdate);
    writeBothTrackingDocs(batch, order, {
      customMessage: cleanMsg,
      statusHistory: updatedHistory,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

/**
 * Safely generates and persists a unique trackingToken for legacy orders
 * without changing order.id, order.trackingId, or any existing data.
 */
export async function ensureOrderTrackingLinkAdmin(order: Order): Promise<{
  trackingToken: string;
  trackingUrl: string;
}> {
  if (order.trackingToken && /^[a-zA-Z0-9_-]{16,128}$/.test(order.trackingToken)) {
    return {
      trackingToken: order.trackingToken,
      trackingUrl: order.trackingUrl || buildTrackingUrl(order.trackingToken),
    };
  }
  const trackingToken = generateSecureTrackingToken();
  const trackingUrl = buildTrackingUrl(trackingToken);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      trackingToken,
      trackingUrl,
      updatedAt: serverTimestamp(),
    });
    writeBothTrackingDocs(batch, order, { trackingToken });
    await batch.commit();
    return { trackingToken, trackingUrl };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function updateOrderDetailsAdmin(
  order: Order,
  updates: Partial<
    Pick<
      Order,
      | 'customerName'
      | 'phone'
      | 'altPhone'
      | 'email'
      | 'division'
      | 'district'
      | 'upazila'
      | 'unionOrMunicipality'
      | 'ward'
      | 'area'
      | 'postalCode'
      | 'detailedAddress'
      | 'instructions'
      | 'adminNotes'
      | 'deliveryCharge'
      | 'deliveryMethod'
      | 'paymentStatus'
      | 'discount'
      | 'total'
      | 'destinationEn'
      | 'destinationBn'
      | 'carrierName'
      | 'estimatedDelivery'
    >
  >
) {
  const orderPath = `orders/${order.id}`;
  const cleanPhone = (updates.phone ?? order.phone).trim();
  const phoneLast4 = cleanPhone.replace(/\D/g, '').slice(-4) || order.phoneLast4;

  const orderUpdate: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
    phoneLast4,
  };
  Object.entries(updates).forEach(([k, v]) => {
    if (v !== undefined) {
      orderUpdate[k] = typeof v === 'string' ? v.trim() : v;
    }
  });

  const mergedOrder: Order = { ...order, ...updates, phoneLast4 };

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), orderUpdate);
    writeBothTrackingDocs(batch, mergedOrder);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, orderPath);
  }
}

export async function syncTrackingLookupsForOrders(ordersList: Order[]): Promise<number> {
  if (!auth.currentUser || ordersList.length === 0) return 0;
  let synced = 0;
  try {
    const existingSnap = await getDocs(collection(db, 'trackingLookups'));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const missing = ordersList.filter((o) => {
      const trackMissing = o.trackingId && !existingIds.has(o.trackingId.trim().toUpperCase());
      const tokenMissing = o.trackingToken && !existingIds.has(o.trackingToken);
      return trackMissing || tokenMissing;
    });
    if (missing.length === 0) return 0;

    for (let i = 0; i < missing.length; i += 200) {
      const batch = writeBatch(db);
      missing.slice(i, i + 200).forEach((ord) => {
        writeBothTrackingDocs(batch, ord);
        synced++;
      });
      await batch.commit();
    }
    return synced;
  } catch {
    return 0;
  }
}

// ---------------------------------------------------------------------------
// Custom Order Statuses (Admin CRUD + Public Live Subscription)
// Deleting a custom status NEVER removes historical snapshots on past orders!
// ---------------------------------------------------------------------------
export function subscribeCustomOrderStatuses(
  onData: (statuses: CustomOrderStatus[]) => void
) {
  return onSnapshot(
    collection(db, 'customOrderStatuses'),
    (snap) => {
      const list = snap.docs.map((d) => d.data() as CustomOrderStatus);
      list.sort((a, b) => a.nameEn.localeCompare(b.nameEn));
      onData(list);
    },
    () => {
      onData([]);
    }
  );
}

export async function saveCustomOrderStatusAdmin(
  status: Omit<CustomOrderStatus, 'createdAt' | 'updatedAt'>,
  isNew: boolean
) {
  const cleanId = status.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const path = `customOrderStatuses/${cleanId}`;
  const payload: Record<string, unknown> = {
    id: cleanId,
    key: status.key.trim().slice(0, 80),
    nameEn: status.nameEn.trim().slice(0, 120),
    nameBn: (status.nameBn || status.nameEn).trim().slice(0, 120),
    color: /^#[0-9a-fA-F]{6}$/.test(status.color) ? status.color : '#6366F1',
    iconKey: status.iconKey || 'sparkles',
    isActive: Boolean(status.isActive),
    updatedAt: serverTimestamp(),
  };
  if (status.descriptionEn?.trim()) payload.descriptionEn = status.descriptionEn.trim().slice(0, 400);
  if (status.descriptionBn?.trim()) payload.descriptionBn = status.descriptionBn.trim().slice(0, 400);
  if (isNew) {
    payload.createdAt = serverTimestamp();
    await setDoc(doc(db, 'customOrderStatuses', cleanId), payload);
  } else {
    const snap = await getDoc(doc(db, 'customOrderStatuses', cleanId));
    payload.createdAt = snap.exists() ? snap.data().createdAt || serverTimestamp() : serverTimestamp();
    await setDoc(doc(db, 'customOrderStatuses', cleanId), payload);
  }
  return path;
}

export async function deleteCustomOrderStatusAdmin(statusId: string) {
  await deleteDoc(doc(db, 'customOrderStatuses', statusId));
}

// ---------------------------------------------------------------------------
// Order Push Subscriptions & Logs
// ---------------------------------------------------------------------------
export async function saveOrderPushSubscriptionClient(params: {
  orderId: string;
  trackingId: string;
  trackingToken: string;
  deviceId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  platform: string;
  userAgent: string;
}) {
  const subId = `${params.trackingToken}_${params.deviceId}`.slice(0, 128);
  const ref = doc(db, 'orderPushSubscriptions', subId);
  try {
    await setDoc(ref, {
      id: subId,
      orderId: params.orderId,
      trackingId: params.trackingId,
      trackingToken: params.trackingToken,
      deviceId: params.deviceId,
      endpoint: params.endpoint.slice(0, 1000),
      p256dh: params.p256dh.slice(0, 256),
      auth: params.auth.slice(0, 128),
      platform: params.platform.slice(0, 80),
      userAgent: params.userAgent.slice(0, 300),
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // If doc already exists (cannot read publicly), update mutable fields only
    await updateDoc(ref, {
      endpoint: params.endpoint.slice(0, 1000),
      p256dh: params.p256dh.slice(0, 256),
      auth: params.auth.slice(0, 128),
      platform: params.platform.slice(0, 80),
      userAgent: params.userAgent.slice(0, 300),
      active: true,
      updatedAt: serverTimestamp(),
    });
  }
}

export async function disableOrderPushSubscriptionClient(
  trackingToken: string,
  deviceId: string
) {
  const subId = `${trackingToken}_${deviceId}`.slice(0, 128);
  await updateDoc(doc(db, 'orderPushSubscriptions', subId), {
    active: false,
    updatedAt: serverTimestamp(),
  });
}

export async function fetchOrderPushSubscriberStatsAdmin(orderId: string): Promise<{
  activeCount: number;
  totalCount: number;
}> {
  try {
    const q = query(
      collection(db, 'orderPushSubscriptions'),
      where('orderId', '==', orderId)
    );
    const snap = await getDocs(q);
    let activeCount = 0;
    snap.docs.forEach((d) => {
      if (d.data()?.active === true) activeCount++;
    });
    return { activeCount, totalCount: snap.size };
  } catch {
    return { activeCount: 0, totalCount: 0 };
  }
}

export async function fetchOrderPushLogsAdmin(orderId: string): Promise<OrderPushLog[]> {
  try {
    const q = query(
      collection(db, 'orderPushLogs'),
      where('orderId', '==', orderId)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => d.data() as OrderPushLog);
    rows.sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));
    return rows.slice(0, 20);
  } catch {
    return [];
  }
}

export interface SendPushApiResult {
  ok: boolean;
  configured: boolean;
  duplicate?: boolean;
  sentCount: number;
  failedCount: number;
  expiredRemoved: number;
  totalSubscribers: number;
  provider?: string;
  missingEnvVars?: string[];
  reason?: string;
  error?: string;
}

export async function sendOrderPushNotificationAdmin(params: {
  orderId: string;
  trackingId: string;
  trackingToken?: string;
  title: string;
  message: string;
  eventId?: string;
}): Promise<SendPushApiResult> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Admin session required to send push notifications.');
  }
  const idToken = await user.getIdToken();
  const res = await fetch('/api/orders/send-push', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      ...params,
      origin: typeof window !== 'undefined' ? window.location.origin : undefined,
    }),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json?.error || `Push notification failed (${res.status})`);
  }
  return json as SendPushApiResult;
}

export function slugifyText(input: string): string {
  return (input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
}

export async function saveProductAdmin(product: Product, isNew: boolean) {
  const path = `products/${product.id}`;
  try {
    const cleanPayload: Record<string, unknown> = {};
    Object.entries(product).forEach(([k, v]) => {
      if (v !== undefined) {
        cleanPayload[k] = v;
      }
    });
    const rawSlug = typeof cleanPayload.slug === 'string' ? cleanPayload.slug.trim() : '';
    cleanPayload.slug =
      slugifyText(rawSlug || `${product.nameEn}-${product.sku || product.id}`) || product.id;
    cleanPayload.createdAt = isNew ? serverTimestamp() : product.createdAt || serverTimestamp();
    cleanPayload.updatedAt = serverTimestamp();

    if (typeof cleanPayload.discountPrice === 'number' && cleanPayload.discountPrice > (cleanPayload.price as number)) {
      cleanPayload.discountPrice = cleanPayload.price;
    }
    await setDoc(doc(db, 'products', product.id), cleanPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProductAdmin(productId: string) {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteProductsBulkAdmin(productIds: string[]) {
  if (productIds.length === 0) return;
  try {
    for (let i = 0; i < productIds.length; i += 400) {
      const batch = writeBatch(db);
      productIds.slice(i, i + 400).forEach((id) => {
        batch.delete(doc(db, 'products', id));
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'products');
  }
}

export async function deleteOrderAdmin(order: Order) {
  const path = `orders/${order.id}`;
  const cleanTrack = order.trackingId.trim().toUpperCase();
  const lookupKey = `${cleanTrack}_${order.phoneLast4}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'orders', order.id));
    batch.delete(doc(db, 'trackingLookups', cleanTrack));
    batch.delete(doc(db, 'trackingLookups', lookupKey));
    if (order.trackingToken && /^[a-zA-Z0-9_-]{16,128}$/.test(order.trackingToken)) {
      batch.delete(doc(db, 'trackingLookups', order.trackingToken));
    }
    batch.delete(doc(db, 'adminNotifications', `notif-${order.id}`));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteOrdersBulkAdmin(ordersList: Order[]) {
  if (ordersList.length === 0) return;
  try {
    // Up to 5 deletes per order -> chunk by 90 orders (450 ops < 500 batch limit)
    for (let i = 0; i < ordersList.length; i += 90) {
      const batch = writeBatch(db);
      ordersList.slice(i, i + 90).forEach((ord) => {
        const cleanTrack = ord.trackingId.trim().toUpperCase();
        const lookupKey = `${cleanTrack}_${ord.phoneLast4}`;
        batch.delete(doc(db, 'orders', ord.id));
        batch.delete(doc(db, 'trackingLookups', cleanTrack));
        batch.delete(doc(db, 'trackingLookups', lookupKey));
        if (ord.trackingToken && /^[a-zA-Z0-9_-]{16,128}$/.test(ord.trackingToken)) {
          batch.delete(doc(db, 'trackingLookups', ord.trackingToken));
        }
        batch.delete(doc(db, 'adminNotifications', `notif-${ord.id}`));
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'orders');
  }
}

export async function deleteCustomerAdmin(uid: string) {
  const path = `customers/${uid}`;
  try {
    await deleteDoc(doc(db, 'customers', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteCustomersBulkAdmin(uids: string[]) {
  if (uids.length === 0) return;
  try {
    for (let i = 0; i < uids.length; i += 400) {
      const batch = writeBatch(db);
      uids.slice(i, i + 400).forEach((uid) => {
        batch.delete(doc(db, 'customers', uid));
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'customers');
  }
}

export async function saveCategoryAdmin(cat: Category) {
  const path = `categories/${cat.id}`;
  try {
    const cleanPayload: Record<string, unknown> = {};
    Object.entries(cat).forEach(([k, v]) => {
      if (v !== undefined) {
        cleanPayload[k] = v;
      }
    });
    await setDoc(doc(db, 'categories', cat.id), cleanPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCategoryAdmin(categoryId: string) {
  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveBannerAdmin(banner: Banner) {
  const path = `banners/${banner.id}`;
  try {
    const cleanPayload: Record<string, unknown> = {};
    Object.entries(banner).forEach(([k, v]) => {
      if (v !== undefined) {
        cleanPayload[k] = typeof v === 'string' ? v.trim() : v;
      }
    });
    await setDoc(doc(db, 'banners', banner.id), cleanPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteBannerAdmin(bannerId: string) {
  const path = `banners/${bannerId}`;
  try {
    await deleteDoc(doc(db, 'banners', bannerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCouponAdmin(coupon: Coupon) {
  const path = `coupons/${coupon.id}`;
  try {
    await setDoc(doc(db, 'coupons', coupon.id), coupon);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCouponAdmin(couponId: string) {
  const path = `coupons/${couponId}`;
  try {
    await deleteDoc(doc(db, 'coupons', couponId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveLocationDivisionAdmin(division: LocationDivision) {
  const path = `locations/${division.id}`;
  try {
    await setDoc(doc(db, 'locations', division.id), buildCompactDivisionOverride(division));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveSettingsSectionAdmin<K extends keyof AllSettings>(
  key: K,
  data: AllSettings[K]
) {
  const path = `settings/${key}`;
  try {
    const cleanData = JSON.parse(JSON.stringify(data ?? null));
    await setDoc(doc(db, 'settings', key), {
      key,
      data: cleanData,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function subscribeNewsletter(email: string, lang: Language): Promise<void> {
  const cleanEmail = email.trim().toLowerCase().slice(0, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  const id = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const payload: NewsletterSubscriber = {
    id,
    email: cleanEmail,
    lang,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'newsletterSubscribers', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `newsletterSubscribers/${id}`);
  }
}

export async function fetchSettingsFromServer(): Promise<Partial<AllSettings>> {
  try {
    const snap = await getDocsFromServer(collection(db, 'settings'));
    const merged: Partial<AllSettings> = {};
    snap.docs.forEach((d) => {
      const key = d.id as keyof AllSettings;
      const payload = d.data() as { key: string; data: unknown };
      if (payload?.data !== undefined) {
        (merged as Record<string, unknown>)[key] = payload.data;
      }
    });
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings');
  }
}

export async function saveCustomizationDraftModule<K extends keyof VisualDraftOverrides>(
  moduleKey: K,
  data: VisualDraftOverrides[K],
  currentVisualDraft?: VisualDraftOverrides
): Promise<VisualDraftOverrides> {
  const path = 'settings/visualDraft';
  const nextDraft: VisualDraftOverrides = stripUndefined({
    ...(currentVisualDraft || {}),
    [moduleKey]: data,
    updatedAtIso: new Date().toISOString(),
  });
  try {
    await setDoc(doc(db, 'settings', 'visualDraft'), {
      key: 'visualDraft',
      data: nextDraft,
      updatedAt: serverTimestamp(),
    });
    return nextDraft;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function discardCustomizationDraftModule<K extends keyof VisualDraftOverrides>(
  moduleKey: K,
  currentVisualDraft?: VisualDraftOverrides
): Promise<VisualDraftOverrides> {
  const path = 'settings/visualDraft';
  const nextDraft: VisualDraftOverrides = { ...(currentVisualDraft || {}) };
  delete nextDraft[moduleKey];
  nextDraft.updatedAtIso = new Date().toISOString();
  try {
    await setDoc(doc(db, 'settings', 'visualDraft'), {
      key: 'visualDraft',
      data: stripUndefined(nextDraft),
      updatedAt: serverTimestamp(),
    });
    return nextDraft;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function publishCustomizationModules(params: {
  updates: Partial<AllSettings>;
  clearDraftKeys?: (keyof VisualDraftOverrides)[];
  clearAllVisualDraft?: boolean;
  currentSettings: AllSettings;
  actor: Pick<AdminUser, 'uid' | 'name'> | null;
  actionLabelBn: string;
  actionLabelEn: string;
  module: string;
  saveBuilderHistory?: boolean;
  builderHistoryLabel?: string;
}): Promise<{ publishMeta: PublishMetaSettings; nextSettings: AllSettings }> {
  const nowIso = new Date().toISOString();
  const actorName = (params.actor?.name || auth.currentUser?.displayName || 'Admin').slice(0, 80);

  const normalizedUpdates: Partial<AllSettings> = { ...params.updates };

  // Reconcile menuDesign <-> interactiveExperience so they never contradict each other
  if (normalizedUpdates.menuDesign || normalizedUpdates.interactiveExperience) {
    const nextMenu = normalizedUpdates.menuDesign || params.currentSettings.menuDesign;
    const nextInteractive =
      normalizedUpdates.interactiveExperience || params.currentSettings.interactiveExperience;

    if (normalizedUpdates.menuDesign && !normalizedUpdates.interactiveExperience && nextInteractive) {
      normalizedUpdates.interactiveExperience = {
        ...nextInteractive,
        activeMenuDesign: nextMenu!.activeDesignId,
        glassPillMenuEnabled:
          nextMenu!.activeDesignId === 'glass_pill'
            ? true
            : nextMenu!.activeDesignId === 'classic'
            ? false
            : nextInteractive.glassPillMenuEnabled,
        updatedAtIso: nowIso,
      };
    } else if (
      normalizedUpdates.interactiveExperience &&
      !normalizedUpdates.menuDesign &&
      nextMenu
    ) {
      normalizedUpdates.menuDesign = {
        ...nextMenu,
        previousDesignId:
          nextMenu.activeDesignId !== nextInteractive!.activeMenuDesign
            ? nextMenu.activeDesignId
            : nextMenu.previousDesignId,
        activeDesignId: nextInteractive!.activeMenuDesign,
        updatedAtIso: nowIso,
      };
    }
  }

  // Reconcile sections <-> builderPublished & builderDraft so homepage layouts stay 100% unified
  if (normalizedUpdates.sections && !normalizedUpdates.builderPublished) {
    const syncedBuilder = syncSectionsToBuilderConfig(
      normalizedUpdates.sections,
      params.currentSettings.builderPublished
    );
    normalizedUpdates.builderPublished = syncedBuilder;
    normalizedUpdates.builderDraft = syncedBuilder;
  } else if (normalizedUpdates.builderPublished && !normalizedUpdates.sections) {
    normalizedUpdates.sections = syncBuilderConfigToSections(
      normalizedUpdates.builderPublished,
      params.currentSettings.sections
    );
  }

  // Build updated visualDraft with cleared keys removed
  let nextVisualDraft: VisualDraftOverrides = {};
  if (!params.clearAllVisualDraft) {
    nextVisualDraft = { ...(params.currentSettings.visualDraft || {}) };
    (params.clearDraftKeys || []).forEach((k) => {
      delete nextVisualDraft[k];
    });
    nextVisualDraft.updatedAtIso = nowIso;
  }

  const prevMeta = params.currentSettings.publishMeta;
  const versionStamp = `pub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const publishMeta: PublishMetaSettings = {
    lastPublishedAtIso: nowIso,
    lastPublishedBy: actorName,
    publishedVersionId: versionStamp,
    publishedCount: (prevMeta?.publishedCount || 0) + 1,
    lastDraftSavedAtIso: prevMeta?.lastDraftSavedAtIso,
    lastDraftSavedBy: prevMeta?.lastDraftSavedBy,
  };

  let nextBuilderHistory: BuilderHistorySettings | undefined;
  if (params.saveBuilderHistory && normalizedUpdates.builderPublished) {
    const entry = {
      id: `ver-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: (params.builderHistoryLabel || params.actionLabelBn || 'Published').slice(0, 80),
      savedAtIso: nowIso,
      savedBy: actorName,
      config: normalizedUpdates.builderPublished,
    };
    nextBuilderHistory = {
      versions: [entry, ...(params.currentSettings.builderHistory?.versions || [])].slice(0, 10),
    };
    normalizedUpdates.builderHistory = nextBuilderHistory;
  }

  const batch = writeBatch(db);
  (Object.entries(normalizedUpdates) as [keyof AllSettings, unknown][]).forEach(([key, data]) => {
    if (data !== undefined) {
      batch.set(doc(db, 'settings', key), {
        key,
        data: stripUndefined(data),
        updatedAt: serverTimestamp(),
      });
    }
  });

  batch.set(doc(db, 'settings', 'visualDraft'), {
    key: 'visualDraft',
    data: stripUndefined(nextVisualDraft),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'settings', 'publishMeta'), {
    key: 'publishMeta',
    data: stripUndefined(publishMeta),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();

    // Server read-back verification so offline/failed silent writes are never treated as published
    const verifySnap = await getDocFromServer(doc(db, 'settings', 'publishMeta'));
    const verifiedMeta = verifySnap.data()?.data as PublishMetaSettings | undefined;
    if (!verifySnap.exists() || verifiedMeta?.publishedVersionId !== versionStamp) {
      throw new Error(
        'Publish confirmation could not be verified on Firestore server. Please check connection and retry.'
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/publishMeta');
  }

  const nextSettings: AllSettings = {
    ...params.currentSettings,
    ...normalizedUpdates,
    visualDraft: nextVisualDraft,
    publishMeta,
  };

  await recordGlobalVersion({
    nextSettings,
    previousSettings: params.currentSettings,
    actor: params.actor,
    actionLabelBn: params.actionLabelBn,
    actionLabelEn: params.actionLabelEn,
    module: params.module,
  });

  broadcastCustomizationPublished({
    versionId: versionStamp,
    publishedAtIso: nowIso,
  });

  return { publishMeta, nextSettings };
}

export async function saveBuilderPublishWithHistory(
  publishedConfig: BuilderConfig,
  prevHistory: BuilderHistorySettings | undefined,
  actorName: string,
  label = 'Published update'
): Promise<BuilderHistorySettings> {
  const nextPublished: BuilderConfig = {
    ...publishedConfig,
    updatedAtIso: new Date().toISOString(),
  };
  const entry = {
    id: `ver-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: label.slice(0, 80),
    savedAtIso: new Date().toISOString(),
    savedBy: (actorName || 'Admin').slice(0, 80),
    config: nextPublished,
  };
  const nextHistory: BuilderHistorySettings = {
    versions: [entry, ...(prevHistory?.versions || [])].slice(0, 10),
  };
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'settings', 'builderDraft'), {
      key: 'builderDraft',
      data: stripUndefined(nextPublished),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'settings', 'builderPublished'), {
      key: 'builderPublished',
      data: stripUndefined(nextPublished),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'settings', 'builderHistory'), {
      key: 'builderHistory',
      data: stripUndefined(nextHistory),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    broadcastCustomizationPublished({ publishedAtIso: nextPublished.updatedAtIso });
    return nextHistory;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/builderPublished');
  }
}

export async function fetchFullDatabaseBackupAdmin() {
  const safeGet = async (colName: string) => {
    try {
      const snap = await getDocs(collection(db, colName));
      return snap.docs.map((d) => ({ _docId: d.id, ...d.data() }));
    } catch {
      return [];
    }
  };
  const [
    products,
    categories,
    banners,
    orders,
    customers,
    reviews,
    coupons,
    locations,
    settings,
    newsletterSubscribers,
  ] = await Promise.all([
    safeGet('products'),
    safeGet('categories'),
    safeGet('banners'),
    safeGet('orders'),
    safeGet('customers'),
    safeGet('reviews'),
    safeGet('coupons'),
    safeGet('locations'),
    safeGet('settings'),
    safeGet('newsletterSubscribers'),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    project: 'DHR Bazar',
    collections: {
      products,
      categories,
      banners,
      orders,
      customers,
      reviews,
      coupons,
      locations,
      settings,
      newsletterSubscribers,
    },
  };
}

export async function moderateReviewAdmin(review: Review) {
  const path = `reviews/${review.id}`;
  try {
    await setDoc(doc(db, 'reviews', review.id), review);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReviewAdmin(reviewId: string) {
  const path = `reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteReviewsBulkAdmin(reviewIds: string[]) {
  if (reviewIds.length === 0) return;
  try {
    for (let i = 0; i < reviewIds.length; i += 400) {
      const batch = writeBatch(db);
      reviewIds.slice(i, i + 400).forEach((id) => {
        batch.delete(doc(db, 'reviews', id));
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'reviews');
  }
}

export async function markNotificationReadAdmin(notifId: string) {
  const path = `adminNotifications/${notifId}`;
  try {
    await updateDoc(doc(db, 'adminNotifications', notifId), {
      read: true,
      readAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsReadAdmin(notifIds: string[]) {
  if (notifIds.length === 0) return;
  try {
    for (let i = 0; i < notifIds.length; i += 400) {
      const batch = writeBatch(db);
      notifIds.slice(i, i + 400).forEach((id) => {
        batch.update(doc(db, 'adminNotifications', id), {
          read: true,
          readAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'adminNotifications');
  }
}

export async function deleteNotificationAdmin(notifId: string) {
  const path = `adminNotifications/${notifId}`;
  try {
    await deleteDoc(doc(db, 'adminNotifications', notifId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearNotificationsAdmin(notifIds: string[]) {
  if (notifIds.length === 0) return;
  try {
    for (let i = 0; i < notifIds.length; i += 400) {
      const batch = writeBatch(db);
      notifIds.slice(i, i + 400).forEach((id) => {
        batch.delete(doc(db, 'adminNotifications', id));
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'adminNotifications');
  }
}

export async function saveAdminUserDoc(adminUser: AdminUser, isNew: boolean) {
  const path = `admins/${adminUser.uid}`;
  const isOwnerDoc = isSuperAdminEmail(adminUser.email) && adminUser.role === 'super_admin';
  const safePerms = isOwnerDoc
    ? ALL_SUPER_ADMIN_PERMISSIONS
    : (adminUser.permissions || []).filter((p) => p !== 'admins');
  const safeRole = isOwnerDoc
    ? 'super_admin'
    : adminUser.role === 'super_admin'
    ? 'admin'
    : adminUser.role;
  const legacyIsActive = (adminUser as AdminUser & { isActive?: boolean }).isActive;
  const normalizedActive =
    typeof adminUser.active === 'boolean'
      ? adminUser.active
      : typeof legacyIsActive === 'boolean'
      ? legacyIsActive
      : true;
  try {
    await setDoc(doc(db, 'admins', adminUser.uid), {
      ...adminUser,
      photoURL: (adminUser.photoURL || '').trim().slice(0, 900),
      role: safeRole,
      permissions: safePerms,
      active: normalizedActive,
      createdAt: isNew ? serverTimestamp() : adminUser.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveAdminInviteDoc(invite: AdminInvite) {
  const lower = invite.email.toLowerCase();
  const path = `adminInvites/${lower}`;
  const safeRole =
    invite.role === 'admin' || invite.role === 'manager' ? invite.role : 'staff';
  const safePerms = (invite.permissions || []).filter((p) => p !== 'admins');
  try {
    await setDoc(doc(db, 'adminInvites', lower), {
      ...invite,
      email: lower,
      role: safeRole,
      permissions: safePerms,
      active: invite.active !== false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAdminInviteDoc(email: string) {
  const lower = email.toLowerCase();
  try {
    await deleteDoc(doc(db, 'adminInvites', lower));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `adminInvites/${lower}`);
  }
}

export async function deleteAdminUserDoc(uid: string) {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordAdminAuditLog(
  actor: Pick<AdminUser, 'uid' | 'name' | 'role'>,
  action: string,
  targetType: string,
  details: string,
  targetId?: string
) {
  const logId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const payload: AdminAuditLog = {
    id: logId,
    actorUid: actor.uid,
    actorName: (actor.name || 'Admin').slice(0, 120),
    actorRole: actor.role,
    action: action.slice(0, 80),
    targetType: targetType.slice(0, 60),
    targetId: targetId ? targetId.slice(0, 120) : '',
    details: details.slice(0, 300),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'adminAuditLogs', logId), payload);
  } catch (err) {
    console.warn('Audit log write skipped:', err instanceof Error ? err.message : err);
  }
}

export function subscribeAdminAuditLogs(onData: (logs: AdminAuditLog[]) => void) {
  const q = query(collection(db, 'adminAuditLogs'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.slice(0, 50).map((d) => d.data() as AdminAuditLog));
    },
    (error) => {
      console.warn('Audit logs snapshot warning:', error.message);
    }
  );
}

export async function deleteAuditLogAdmin(logId: string) {
  const path = `adminAuditLogs/${logId}`;
  try {
    await deleteDoc(doc(db, 'adminAuditLogs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAuditLogsAdmin(logIds: string[]) {
  if (logIds.length === 0) return;
  try {
    for (let i = 0; i < logIds.length; i += 400) {
      const batch = writeBatch(db);
      logIds.slice(i, i + 400).forEach((id) => {
        batch.delete(doc(db, 'adminAuditLogs', id));
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'adminAuditLogs');
  }
}

// ---------------------------------------------------------------------------
// Cloudinary Signed Media Upload (Replaces legacy Firebase Storage)
// ---------------------------------------------------------------------------
export async function uploadProductMedia(
  file: File,
  folder: 'products' | 'banners' | 'logos' | 'categories' | 'videos' | 'reviews',
  onProgress?: (pct: number) => void,
  resourceType: CloudinaryResourceType = 'image',
  signal?: AbortSignal
): Promise<string> {
  const folderMap: Record<typeof folder, CloudinaryFolder> = {
    products: 'dhr-bazar/products',
    banners: 'dhr-bazar/banners',
    logos: 'dhr-bazar/logos',
    categories: 'dhr-bazar/categories',
    videos: 'dhr-bazar/videos',
    reviews: 'dhr-bazar/reviews',
  };
  return uploadMediaToCloudinary(
    file,
    folderMap[folder],
    resourceType,
    onProgress,
    signal
  );
}

// ---------------------------------------------------------------------------
// Initial Storefront Seed (Admin Only)
// ---------------------------------------------------------------------------
let inflightSeed: Promise<boolean> | null = null;

export function seedInitialStorefrontData(force = false): Promise<boolean> {
  if (!force && inflightSeed) {
    return inflightSeed;
  }

  const run = (async (): Promise<boolean> => {
    if (!auth.currentUser) {
      return false;
    }
    try {
      const existingProducts = await getDocs(collection(db, 'products'));
      if (!force && !existingProducts.empty) {
        return false;
      }
      if (!auth.currentUser) {
        return false;
      }

      const existingCreatedAtMap = new Map<string, unknown>();
      existingProducts.docs.forEach((d) => {
        const data = d.data();
        if (data?.createdAt) {
          existingCreatedAtMap.set(d.id, data.createdAt);
        }
      });

      const batch = writeBatch(db);

      for (const cat of INITIAL_CATEGORIES) {
        batch.set(doc(db, 'categories', cat.id), cat);
      }
      for (const ban of INITIAL_BANNERS) {
        batch.set(doc(db, 'banners', ban.id), ban);
      }
      for (const prod of INITIAL_PRODUCTS) {
        batch.set(doc(db, 'products', prod.id), {
          ...prod,
          createdAt: existingCreatedAtMap.get(prod.id) || serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const cpn of INITIAL_COUPONS) {
        batch.set(doc(db, 'coupons', cpn.id), cpn);
      }
      for (const div of BANGLADESH_DIVISIONS) {
        batch.set(doc(db, 'locations', div.id), buildCompactDivisionOverride(div));
      }
      (Object.keys(DEFAULT_SETTINGS) as (keyof AllSettings)[]).forEach((key) => {
        batch.set(doc(db, 'settings', key), {
          key,
          data: DEFAULT_SETTINGS[key],
          updatedAt: serverTimestamp(),
        });
      });

      await batch.commit();
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'seed');
    }
  })();

  if (!force) {
    inflightSeed = run;
    run.finally(() => {
      if (inflightSeed === run) {
        inflightSeed = null;
      }
    });
  }
  return run;
}

// ------------------------------------------------------------------
// Admin Wishlist Management, Reward Points & Customer Notifications
// ------------------------------------------------------------------

export async function updateCustomerWishlistAdmin(uid: string, wishlistIds: string[]) {
  const path = `customers/${uid}`;
  try {
    const clean = Array.from(new Set(wishlistIds.filter(Boolean))).slice(0, 100);
    await updateDoc(doc(db, 'customers', uid), {
      wishlistIds: clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeAllRewardTransactionsAdmin(
  onData: (txs: RewardTransaction[]) => void
) {
  const q = query(
    collection(db, 'rewardTransactions'),
    orderBy('createdAt', 'desc'),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as RewardTransaction));
    },
    (error) => {
      console.warn('Reward transactions subscription skipped:', error?.message || error);
      onData([]);
    }
  );
}

export function subscribeRewardTransactionsForUser(
  uid: string,
  onData: (txs: RewardTransaction[]) => void
) {
  const q = query(
    collection(db, 'rewardTransactions'),
    where('userId', '==', uid),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as RewardTransaction)
        .sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt));
      onData(items);
    },
    (error) => {
      console.warn('User reward transactions error:', error?.message || error);
      onData([]);
    }
  );
}

export async function adjustCustomerRewardPointsAdmin(params: {
  customer: CustomerProfile;
  delta: number;
  type: 'earn' | 'redeem' | 'admin_adjust';
  reason: string;
  orderId?: string;
  createdBy?: string;
}) {
  const { customer, delta, type, reason, orderId, createdBy } = params;
  const currentPoints = Math.max(0, Number(customer.rewardPoints || 0));
  const nextPoints = Math.max(0, Math.round(currentPoints + delta));
  const txId = orderId && type === 'earn'
    ? `earn_${orderId.replace(/[^a-zA-Z0-9_-]/g, '_')}`
    : `rw_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const txDoc: Record<string, unknown> = {
    id: txId,
    userId: customer.uid,
    customerName: (customer.name || customer.email || 'Customer').slice(0, 120),
    delta: Math.round(delta),
    type,
    reason: reason.slice(0, 240),
    createdAt: serverTimestamp(),
  };
  if (orderId) txDoc.orderId = orderId.slice(0, 128);
  if (createdBy) txDoc.createdBy = createdBy.slice(0, 120);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'customers', customer.uid), {
      rewardPoints: nextPoints,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'rewardTransactions', txId), txDoc);
    await batch.commit();
    return nextPoints;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rewardTransactions/${txId}`);
  }
}

export async function redeemRewardPointsForOrder(params: {
  uid: string;
  customerName: string;
  currentPoints: number;
  pointsToRedeem: number;
  orderId: string;
}) {
  const redeem = Math.max(0, Math.floor(params.pointsToRedeem));
  if (redeem <= 0) return params.currentPoints;
  const nextPoints = Math.max(0, Math.floor(params.currentPoints) - redeem);
  const txId = `redeem_${params.orderId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'customers', params.uid), {
      rewardPoints: nextPoints,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'rewardTransactions', txId), {
      id: txId,
      userId: params.uid,
      customerName: params.customerName.slice(0, 120),
      delta: -redeem,
      type: 'redeem',
      reason: `Redeemed on order ${params.orderId}`,
      orderId: params.orderId.slice(0, 128),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return nextPoints;
  } catch (error) {
    console.warn('Reward redemption failed:', error);
    throw error;
  }
}

export function subscribeCustomerNotifications(
  uid: string | null,
  onData: (items: CustomerNotification[]) => void
) {
  let broadcast: CustomerNotification[] = [];
  let personal: CustomerNotification[] = [];
  const emit = () => {
    const merged = new Map<string, CustomerNotification>();
    [...broadcast, ...personal].forEach((n) => merged.set(n.id, n));
    onData(
      Array.from(merged.values()).sort(
        (a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt)
      )
    );
  };

  const unsubAll = onSnapshot(
    query(collection(db, 'customerNotifications'), where('userId', '==', 'all'), limit(40)),
    (snap) => {
      broadcast = snap.docs.map((d) => d.data() as CustomerNotification);
      emit();
    },
    () => {
      broadcast = [];
      emit();
    }
  );

  const unsubOwn = uid
    ? onSnapshot(
        query(collection(db, 'customerNotifications'), where('userId', '==', uid), limit(40)),
        (snap) => {
          personal = snap.docs.map((d) => d.data() as CustomerNotification);
          emit();
        },
        () => {
          personal = [];
          emit();
        }
      )
    : () => {};

  return () => {
    unsubAll();
    unsubOwn();
  };
}

export function subscribeAllCustomerNotificationsAdmin(
  onData: (items: CustomerNotification[]) => void
) {
  return onSnapshot(
    query(collection(db, 'customerNotifications'), orderBy('createdAt', 'desc'), limit(120)),
    (snap) => {
      onData(snap.docs.map((d) => d.data() as CustomerNotification));
    },
    (error) => {
      console.warn('Customer notifications admin subscription skipped:', error?.message || error);
      onData([]);
    }
  );
}

export async function createCustomerNotificationAdmin(params: {
  userId: string;
  titleEn: string;
  titleBn: string;
  messageEn: string;
  messageBn: string;
  type: CustomerNotification['type'];
  link?: string;
  createdBy?: string;
}) {
  const id = `cn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const docData: Record<string, unknown> = {
    id,
    userId: params.userId.trim() || 'all',
    titleEn: params.titleEn.trim().slice(0, 160),
    titleBn: params.titleBn.trim().slice(0, 160),
    messageEn: params.messageEn.trim().slice(0, 600),
    messageBn: params.messageBn.trim().slice(0, 600),
    type: params.type,
    createdAt: serverTimestamp(),
  };
  if (params.link?.trim()) docData.link = params.link.trim().slice(0, 240);
  if (params.createdBy?.trim()) docData.createdBy = params.createdBy.trim().slice(0, 120);

  try {
    await setDoc(doc(db, 'customerNotifications', id), docData);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `customerNotifications/${id}`);
  }
}

export async function deleteCustomerNotificationAdmin(notifId: string) {
  try {
    await deleteDoc(doc(db, 'customerNotifications', notifId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `customerNotifications/${notifId}`);
  }
}
