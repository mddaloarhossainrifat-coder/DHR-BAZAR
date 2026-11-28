import {
  collection,
  deleteDoc,
  doc,
  DocumentReference,
  DocumentSnapshot,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { auth, db, handleFirestoreError, isSuperAdminEmail, OperationType, storage, SUPER_ADMIN_EMAIL } from '../firebase';
import {
  AdminAuditLog,
  AdminInvite,
  AdminModuleKey,
  AdminNotification,
  AdminUser,
  AllSettings,
  Banner,
  Category,
  Coupon,
  CustomerProfile,
  LocationDivision,
  Order,
  OrderStatus,
  Product,
  Review,
  TrackingLookup,
} from '../types';
import {
  DEFAULT_SETTINGS,
  INITIAL_BANNERS,
  INITIAL_CATEGORIES,
  INITIAL_COUPONS,
  INITIAL_PRODUCTS,
} from '../data/initialData';
import { BANGLADESH_DIVISIONS } from '../data/bangladeshLocations';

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
  onData: (products: Product[]) => void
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
    },
    (error) => {
      // Allow graceful handling when rules aren't seeded or offline
      console.warn('Products snapshot warning:', error.message);
    }
  );
}

export function subscribeCategories(includeInactive: boolean, onData: (cats: Category[]) => void) {
  const path = 'categories';
  const q = includeInactive
    ? query(collection(db, path), orderBy('order', 'asc'))
    : query(collection(db, path), where('isActive', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as Category).sort((a, b) => a.order - b.order);
      onData(list);
    },
    (error) => {
      console.warn('Categories snapshot warning:', error.message);
    }
  );
}

export function subscribeBanners(includeInactive: boolean, onData: (banners: Banner[]) => void) {
  const path = 'banners';
  const q = includeInactive
    ? query(collection(db, path), orderBy('order', 'asc'))
    : query(collection(db, path), where('isActive', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as Banner).sort((a, b) => a.order - b.order);
      onData(list);
    },
    (error) => {
      console.warn('Banners snapshot warning:', error.message);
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

export function subscribeSettings(onData: (settings: Partial<AllSettings>) => void) {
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
    },
    (error) => {
      console.warn('Settings snapshot warning:', error.message);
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
  guestWishlist: string[] = []
): Promise<CustomerProfile> {
  const path = `customers/${uid}`;
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Authentication session ended before customer profile sync.');
  }

  const safeWishlist = Array.from(
    new Set(guestWishlist.filter((id) => typeof id === 'string' && id.trim().length > 0))
  ).slice(0, 100);
  const safeName = (name || 'DHR Customer').trim().slice(0, 120) || 'DHR Customer';
  const safeEmail = (email || '').trim().slice(0, 160);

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
    if (mergedWishlist.length !== (existing.wishlistIds || []).length) {
      try {
        await updateDoc(doc(db, 'customers', uid), {
          wishlistIds: mergedWishlist,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }
    return { ...existing, wishlistIds: mergedWishlist };
  }

  const profile: CustomerProfile = {
    uid,
    name: safeName,
    email: safeEmail,
    phone: '',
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
export async function placeOrderAtomic(
  orderInput: Omit<Order, 'createdAt' | 'updatedAt' | 'status' | 'statusHistory'>
): Promise<Order> {
  const orderPath = `orders/${orderInput.id}`;
  const lookupKey = `${orderInput.trackingId}_${orderInput.phoneLast4}`;
  const notifId = `notif-${orderInput.id}`;

  const nowIso = new Date().toISOString();
  const initialStep = {
    status: 'Order Received' as OrderStatus,
    timestamp: nowIso,
    noteEn: 'Order placed via Cash on Delivery.',
    noteBn: 'ক্যাশ অন ডেলিভারির মাধ্যমে অর্ডার সম্পন্ন হয়েছে।',
  };

  const orderDoc: Record<string, unknown> = {
    ...orderInput,
    status: 'Order Received',
    statusHistory: [initialStep],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (orderInput.isGuest || !orderInput.userId) {
    delete orderDoc.userId;
  }
  if (!orderInput.couponCode) {
    delete orderDoc.couponCode;
  }
  if (!orderInput.instructions) {
    delete orderDoc.instructions;
  }

  const trackingDoc: TrackingLookup = {
    lookupKey,
    trackingId: orderInput.trackingId,
    orderId: orderInput.id,
    division: orderInput.division,
    itemCount: orderInput.items.reduce((sum, item) => sum + item.quantity, 0),
    total: orderInput.total,
    status: 'Order Received',
    statusHistory: [initialStep],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const notifDoc: AdminNotification = {
    id: notifId,
    type: 'new_order',
    titleEn: `New Order ${orderInput.id}`,
    titleBn: `নতুন অর্ডার ${orderInput.id}`,
    messageEn: `${orderInput.customerName} (${orderInput.division}) placed a COD order of ৳${orderInput.total}.`,
    messageBn: `${orderInput.customerName} (${orderInput.division}) ৳${orderInput.total} টাকার অর্ডার করেছেন।`,
    relatedId: orderInput.id,
    read: false,
    createdAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderInput.id), orderDoc);
    batch.set(doc(db, 'trackingLookups', lookupKey), trackingDoc);
    batch.set(doc(db, 'adminNotifications', notifId), notifDoc);
    await batch.commit();
    return {
      ...(orderDoc as unknown as Order),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, orderPath);
  }
}

export async function lookupOrderTracking(
  trackingId: string,
  phoneLast4: string
): Promise<TrackingLookup | null> {
  const cleanTrack = trackingId.trim().toUpperCase();
  const cleanLast4 = phoneLast4.trim();
  const lookupKey = `${cleanTrack}_${cleanLast4}`;
  const path = `trackingLookups/${lookupKey}`;
  try {
    const snap = await getDocResilient(doc(db, 'trackingLookups', lookupKey));
    if (!snap.exists()) return null;
    return snap.data() as TrackingLookup;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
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
  'preview',
  'products',
  'categories',
  'orders',
  'customers',
  'reviews',
  'coupons',
  'inventory',
  'banners',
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
      const adminData = adminSnap.data() as AdminUser;
      // Only SUPER_ADMIN_EMAIL may hold super_admin role
      if (!adminData.active || adminData.role === 'super_admin') {
        return null;
      }

      const sanitizedPerms = (adminData.permissions || []).filter((p) => p !== 'admins');
      const normalizedData: AdminUser = {
        ...adminData,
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
export function subscribeAllOrders(onData: (orders: Order[]) => void) {
  return onSnapshot(
    collection(db, 'orders'),
    (snap) => {
      onData(snap.docs.map((d) => d.data() as Order));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'orders')
  );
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

export function subscribeAdminNotifications(onData: (notifs: AdminNotification[]) => void) {
  return onSnapshot(
    collection(db, 'adminNotifications'),
    (snap) => {
      onData(snap.docs.map((d) => d.data() as AdminNotification));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'adminNotifications')
  );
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

export async function updateOrderStatusAdmin(order: Order, nextStatus: OrderStatus) {
  const orderPath = `orders/${order.id}`;
  const lookupKey = `${order.trackingId}_${order.phoneLast4}`;
  const nowIso = new Date().toISOString();
  const nextStep = {
    status: nextStatus,
    timestamp: nowIso,
    noteEn: `Updated to ${nextStatus} by store admin.`,
    noteBn: `স্টোর অ্যাডমিন দ্বারা ${nextStatus} অবস্থায় আপডেট হয়েছে।`,
  };
  const updatedHistory = [...(order.statusHistory || []), nextStep].slice(-20);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      status: nextStatus,
      statusHistory: updatedHistory,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'trackingLookups', lookupKey), {
      status: nextStatus,
      statusHistory: updatedHistory,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, orderPath);
  }
}

export async function saveProductAdmin(product: Product, isNew: boolean) {
  const path = `products/${product.id}`;
  try {
    const payload: Record<string, unknown> = {
      ...product,
      createdAt: isNew ? serverTimestamp() : product.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof payload.discountPrice === 'number' && payload.discountPrice > (payload.price as number)) {
      payload.discountPrice = payload.price;
    }
    await setDoc(doc(db, 'products', product.id), payload);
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
  const lookupKey = `${order.trackingId}_${order.phoneLast4}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'orders', order.id));
    batch.delete(doc(db, 'trackingLookups', lookupKey));
    batch.delete(doc(db, 'adminNotifications', `notif-${order.id}`));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteOrdersBulkAdmin(ordersList: Order[]) {
  if (ordersList.length === 0) return;
  try {
    // 3 deletes per order -> chunk by 150 orders (450 ops < 500 batch limit)
    for (let i = 0; i < ordersList.length; i += 150) {
      const batch = writeBatch(db);
      ordersList.slice(i, i + 150).forEach((ord) => {
        const lookupKey = `${ord.trackingId}_${ord.phoneLast4}`;
        batch.delete(doc(db, 'orders', ord.id));
        batch.delete(doc(db, 'trackingLookups', lookupKey));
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
    await setDoc(doc(db, 'categories', cat.id), cat);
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
    await setDoc(doc(db, 'banners', banner.id), banner);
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
    await setDoc(doc(db, 'locations', division.id), division);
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
    await setDoc(doc(db, 'settings', key), {
      key,
      data,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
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
    await updateDoc(doc(db, 'adminNotifications', notifId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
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
  try {
    await setDoc(doc(db, 'admins', adminUser.uid), {
      ...adminUser,
      photoURL: (adminUser.photoURL || '').trim().slice(0, 900),
      role: safeRole,
      permissions: safePerms,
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
  try {
    await setDoc(doc(db, 'adminInvites', lower), {
      ...invite,
      email: lower,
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
// Firebase Storage Upload
// ---------------------------------------------------------------------------
function formatStorageUploadError(err: unknown): string {
  const code = (err as { code?: string } | null)?.code || '';
  const msg = err instanceof Error ? err.message : String(err);
  if (code === 'storage/unauthorized') {
    return 'Permission denied (storage/unauthorized). Deploy storage.rules or verify your admin email.';
  }
  if (code === 'storage/bucket-not-found' || code === 'storage/project-not-found') {
    return 'Firebase Storage bucket not found. Enable Firebase Storage in Firebase Console.';
  }
  if (code === 'storage/retry-limit-exceeded') {
    return 'Upload timed out contacting Firebase Storage. Verify Storage is enabled and CORS allows this domain.';
  }
  if (code === 'storage/canceled') {
    return 'Upload timed out or was cancelled. Check Firebase Storage bucket activation & CORS settings.';
  }
  if (code === 'storage/quota-exceeded') {
    return 'Firebase Storage quota exceeded for this project.';
  }
  return msg || 'Firebase Storage upload failed.';
}

export async function uploadProductMedia(
  file: File,
  folder: 'products' | 'banners' | 'logos',
  onProgress?: (pct: number) => void
): Promise<string> {
  if (!auth.currentUser) {
    throw new Error('You must be signed in to upload images.');
  }
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (PNG, JPG, WebP, or GIF).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image size must be under 10 MB.');
  }
  if (!storage.app.options.storageBucket) {
    throw new Error('Firebase Storage bucket is not configured.');
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storageRef = ref(storage, `${folder}/${Date.now()}_${safeName}`);
  const task = uploadBytesResumable(storageRef, file, {
    contentType: file.type || 'image/jpeg',
    cacheControl: 'public,max-age=31536000',
  });

  return new Promise((resolve, reject) => {
    let settled = false;
    let lastBytes = -1;
    let stallTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanupTimer = () => {
      if (stallTimer) {
        clearTimeout(stallTimer);
        stallTimer = null;
      }
    };

    const resetStallTimer = () => {
      cleanupTimer();
      stallTimer = setTimeout(() => {
        if (settled) return;
        settled = true;
        try {
          task.cancel();
        } catch {
          // ignore cancel errors
        }
        reject(
          new Error(
            'Upload timed out (no response from Firebase Storage). Please ensure Firebase Storage is enabled in Firebase Console and CORS allows this site.'
          )
        );
      }, 15000);
    };

    resetStallTimer();
    onProgress?.(5);

    task.on(
      'state_changed',
      (snap) => {
        if (snap.bytesTransferred > lastBytes) {
          lastBytes = snap.bytesTransferred;
          resetStallTimer();
        }
        if (onProgress && snap.totalBytes > 0) {
          onProgress(Math.max(5, Math.round((snap.bytesTransferred / snap.totalBytes) * 100)));
        }
      },
      (err) => {
        if (settled) return;
        settled = true;
        cleanupTimer();
        reject(new Error(formatStorageUploadError(err)));
      },
      async () => {
        if (settled) return;
        cleanupTimer();
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          settled = true;
          onProgress?.(100);
          resolve(url);
        } catch (err) {
          settled = true;
          reject(new Error(formatStorageUploadError(err)));
        }
      }
    );
  });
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
        batch.set(doc(db, 'locations', div.id), div);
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
