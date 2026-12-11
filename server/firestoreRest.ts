import {
  ApiHttpError,
  loadFirebaseMeta,
  VerifiedFirebaseUser,
} from './firebaseAuthVerify.js';

export interface FirestoreProjectMeta {
  projectId: string;
  firestoreDatabaseId: string;
}

export function getFirestoreProjectMeta(): FirestoreProjectMeta {
  return loadFirebaseMeta();
}

function getBaseApiUrl(meta: FirestoreProjectMeta): string {
  const dbId = meta.firestoreDatabaseId || '(default)';
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    meta.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents`;
}

function getDocResourcePath(meta: FirestoreProjectMeta, docPath: string): string {
  const dbId = meta.firestoreDatabaseId || '(default)';
  return `projects/${meta.projectId}/databases/${dbId}/documents/${docPath.replace(/^\/+/, '')}`;
}

export interface FirestoreValue {
  nullValue?: null;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  timestampValue?: string;
  stringValue?: string;
  arrayValue?: { values?: FirestoreValue[] };
  mapValue?: { fields?: Record<string, FirestoreValue> };
}

export interface RawFirestoreDoc {
  name: string;
  fields?: Record<string, FirestoreValue>;
  createTime?: string;
  updateTime?: string;
}

export function fromFirestoreValue(val: FirestoreValue | undefined): unknown {
  if (!val || typeof val !== 'object') return undefined;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('stringValue' in val) return val.stringValue;
  if ('arrayValue' in val) {
    return (val.arrayValue?.values || []).map((v) => fromFirestoreValue(v));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    const fields = val.mapValue?.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      const decoded = fromFirestoreValue(v);
      if (decoded !== undefined) {
        out[k] = decoded;
      }
    }
    return out;
  }
  return undefined;
}

export function fromFirestoreDocument(doc: RawFirestoreDoc): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const fields = doc.fields || {};
  for (const [k, v] of Object.entries(fields)) {
    const decoded = fromFirestoreValue(v);
    if (decoded !== undefined) {
      out[k] = decoded;
    }
  }
  if (!out.id && doc.name) {
    const parts = doc.name.split('/');
    out.id = parts[parts.length - 1];
  }
  return out;
}

export function toFirestoreValue(val: unknown): FirestoreValue | undefined {
  if (val === undefined) return undefined;
  if (val === null) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { integerValue: '0' };
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    const values: FirestoreValue[] = [];
    for (const item of val) {
      const encoded = toFirestoreValue(item);
      if (encoded !== undefined) values.push(encoded);
    }
    return { arrayValue: { values } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      const encoded = toFirestoreValue(v);
      if (encoded !== undefined) {
        fields[k] = encoded;
      }
    }
    return { mapValue: { fields } };
  }
  return undefined;
}

export function toFirestoreFields(obj: Record<string, unknown>): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    const encoded = toFirestoreValue(v);
    if (encoded !== undefined) {
      fields[k] = encoded;
    }
  }
  return fields;
}

async function fetchFirestoreSafe(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (err) {
    const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    throw new ApiHttpError(
      isTimeout ? 504 : 502,
      isTimeout
        ? 'Firestore request timed out. Please retry in a moment.'
        : 'Unable to reach Firestore REST API.',
      isTimeout ? 'UPSTREAM_TIMEOUT' : 'FIRESTORE_NETWORK_ERROR'
    );
  }
}

export async function getRawFirestoreDoc(
  token: string,
  docPath: string
): Promise<RawFirestoreDoc | null> {
  const meta = getFirestoreProjectMeta();
  const url = `${getBaseApiUrl(meta)}/${docPath.replace(/^\/+/, '')}`;
  const res = await fetchFirestoreSafe(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new ApiHttpError(
      res.status === 403 ? 403 : 502,
      res.status === 403
        ? `Permission denied when reading "${docPath}" from Firestore.`
        : `Firestore read failed (${res.status}): ${errText.slice(0, 180)}`,
      res.status === 403 ? 'FIRESTORE_PERMISSION_DENIED' : 'FIRESTORE_READ_ERROR'
    );
  }
  return (await res.json()) as RawFirestoreDoc;
}

export async function listFirestoreCollection(
  token: string,
  collectionPath: string,
  maxDocs = 400
): Promise<Record<string, unknown>[]> {
  const meta = getFirestoreProjectMeta();
  const baseUrl = `${getBaseApiUrl(meta)}/${collectionPath.replace(/^\/+/, '')}`;
  const results: Record<string, unknown>[] = [];
  let pageToken: string | undefined;

  while (results.length < maxDocs) {
    const pageSize = Math.min(150, maxDocs - results.length);
    const url = new URL(baseUrl);
    url.searchParams.set('pageSize', String(pageSize));
    if (pageToken) {
      url.searchParams.set('pageToken', pageToken);
    }

    const res = await fetchFirestoreSafe(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(9000),
    });
    if (res.status === 404) break;
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      if (res.status === 403) {
        throw new ApiHttpError(
          403,
          `Permission denied when reading "${collectionPath}" from Firestore. Please make sure hardened Firestore rules are deployed and your account is an active admin.`,
          'FIRESTORE_PERMISSION_DENIED'
        );
      }
      throw new ApiHttpError(
        502,
        `Firestore collection query failed (${res.status}) on "${collectionPath}": ${errText.slice(0, 180)}`,
        'FIRESTORE_QUERY_ERROR'
      );
    }
    const json = (await res.json()) as {
      documents?: RawFirestoreDoc[];
      nextPageToken?: string;
    };
    const docs = json.documents || [];
    for (const d of docs) {
      results.push(fromFirestoreDocument(d));
    }
    if (!json.nextPageToken || docs.length === 0) break;
    pageToken = json.nextPageToken;
  }

  return results;
}

export async function commitFirestoreWrites(
  token: string,
  writes: Array<{
    docPath: string;
    fields: Record<string, FirestoreValue>;
    serverTimestampFields?: string[];
  }>
): Promise<void> {
  const meta = getFirestoreProjectMeta();
  const dbId = meta.firestoreDatabaseId || '(default)';
  const commitUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    meta.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents:commit`;

  const bodyWrites = writes.map((w) => {
    const resourceName = getDocResourcePath(meta, w.docPath);
    const writeObj: Record<string, unknown> = {
      update: {
        name: resourceName,
        fields: w.fields,
      },
    };
    if (w.serverTimestampFields && w.serverTimestampFields.length > 0) {
      writeObj.updateTransforms = w.serverTimestampFields.map((fieldPath) => ({
        fieldPath,
        setToServerValue: 'REQUEST_TIME',
      }));
    }
    return writeObj;
  });

  const res = await fetchFirestoreSafe(commitUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ writes: bodyWrites }),
    signal: AbortSignal.timeout(9000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new ApiHttpError(
      res.status === 403 ? 403 : res.status === 400 ? 400 : 502,
      `Firestore write rejected (${res.status}): ${errText.slice(0, 220)}`,
      'FIRESTORE_WRITE_ERROR'
    );
  }
}

// ---------------------------------------------------------------------------
// Admin RBAC Profile Loader
// ---------------------------------------------------------------------------
export interface AdminAccessProfile {
  uid: string;
  name: string;
  role: 'super_admin' | 'admin' | 'manager' | 'staff';
  isSuperAdmin: boolean;
  permissions: string[];
  hasExplicitPermissions: boolean;
}

export async function getAdminAccessProfile(
  user: VerifiedFirebaseUser
): Promise<AdminAccessProfile> {
  if (user.isOwner) {
    return {
      uid: user.uid,
      name: user.adminProfile?.name || user.email || 'Store Owner',
      role: 'super_admin',
      isSuperAdmin: true,
      permissions: ['*'],
      hasExplicitPermissions: true,
    };
  }
  if (user.adminProfile) {
    return {
      uid: user.uid,
      name: user.adminProfile.name,
      role: user.adminProfile.role,
      isSuperAdmin: false,
      permissions: user.adminProfile.permissions,
      hasExplicitPermissions: user.adminProfile.hasExplicitPermissions,
    };
  }
  const raw = await getRawFirestoreDoc(user.token, `admins/${encodeURIComponent(user.uid)}`);
  if (!raw) {
    throw new ApiHttpError(403, 'Admin account record not found.', 'FORBIDDEN');
  }
  const docData = fromFirestoreDocument(raw);
  const role = String(docData.role || 'staff') as AdminAccessProfile['role'];
  const hasExplicitPermissions = Array.isArray(docData.permissions);
  const perms = hasExplicitPermissions
    ? (docData.permissions as unknown[]).map((p) => String(p)).filter((p) => p !== 'admins')
    : [];
  const active = docData.active === true || docData.isActive === true;
  if (!active || !['admin', 'manager', 'staff'].includes(role)) {
    throw new ApiHttpError(403, 'Admin account is inactive or lacks valid role.', 'ADMIN_INACTIVE');
  }
  return {
    uid: user.uid,
    name: String(docData.name || user.email || 'Admin'),
    role,
    isSuperAdmin: false,
    permissions: perms,
    hasExplicitPermissions,
  };
}

export function hasAdminPerm(profile: AdminAccessProfile, perm: string): boolean {
  return (
    profile.isSuperAdmin ||
    profile.permissions.includes('*') ||
    (!profile.hasExplicitPermissions && profile.role === 'admin') ||
    profile.permissions.includes(perm)
  );
}

export function hasAdminReadAccess(profile: AdminAccessProfile): boolean {
  return (
    profile.isSuperAdmin ||
    ['super_admin', 'admin', 'manager', 'staff'].includes(profile.role)
  );
}

// ---------------------------------------------------------------------------
// Dhaka Calendar Helpers (Asia/Dhaka UTC+6)
// ---------------------------------------------------------------------------
function getDhakaDateParts(date = new Date()): {
  dateKey: string;
  monthKey: string;
  hourKey: string;
} {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const y = map.year || '2026';
  const m = map.month || '01';
  const d = map.day || '01';
  const h = map.hour === '24' ? '00' : map.hour || '00';
  return {
    dateKey: `${y}-${m}-${d}`,
    monthKey: `${y}-${m}`,
    hourKey: `${y}-${m}-${d}T${h}`,
  };
}

function parseOrderDate(rawCreatedAt: unknown): Date | null {
  if (typeof rawCreatedAt === 'string' && rawCreatedAt) {
    const dt = new Date(rawCreatedAt);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Real Store Analytics Queries (Zero Fake Data, Zero PII Exposed)
// ---------------------------------------------------------------------------
export interface ProductCompactSummary {
  id: string;
  sku: string;
  nameEn: string;
  nameBn: string;
  categoryId: string;
  categoryEn: string;
  categoryBn: string;
  price: number;
  discountPrice?: number;
  totalStock: number;
  isPublished: boolean;
  sizes: string[];
  colors: string[];
  image?: string;
}

function toCompactProduct(p: Record<string, unknown>): ProductCompactSummary {
  const images = Array.isArray(p.images) ? p.images.map(String) : [];
  const sizes = Array.isArray(p.sizes) ? p.sizes.map(String) : [];
  const colors = Array.isArray(p.colors)
    ? p.colors.map((c) => {
        if (typeof c === 'string') return c;
        if (c && typeof c === 'object') {
          return String((c as Record<string, unknown>).nameEn || 'Default');
        }
        return 'Default';
      })
    : [];
  return {
    id: String(p.id || ''),
    sku: String(p.sku || ''),
    nameEn: String(p.nameEn || ''),
    nameBn: String(p.nameBn || ''),
    categoryId: String(p.categoryId || ''),
    categoryEn: String(p.categoryEn || ''),
    categoryBn: String(p.categoryBn || ''),
    price: Number(p.price || 0),
    discountPrice:
      typeof p.discountPrice === 'number' && p.discountPrice > 0
        ? p.discountPrice
        : undefined,
    totalStock: Number(p.totalStock || 0),
    isPublished: p.isPublished === true,
    sizes,
    colors,
    image: images[0],
  };
}

export async function queryInventorySummary(token: string) {
  const [rawProducts, websiteSettingRaw] = await Promise.all([
    listFirestoreCollection(token, 'products', 500),
    getRawFirestoreDoc(token, 'settings/website').catch(() => null),
  ]);

  let lowStockThreshold = 5;
  if (websiteSettingRaw) {
    const parsedSetting = fromFirestoreDocument(websiteSettingRaw);
    const dataObj = parsedSetting.data as Record<string, unknown> | undefined;
    if (dataObj && typeof dataObj.lowStockThreshold === 'number' && dataObj.lowStockThreshold >= 1) {
      lowStockThreshold = dataObj.lowStockThreshold;
    }
  }

  const all = rawProducts.map(toCompactProduct);
  const published = all.filter((p) => p.isPublished);
  const drafts = all.filter((p) => !p.isPublished);
  const inStock = all.filter((p) => p.totalStock > 0);
  const outOfStock = all.filter((p) => p.totalStock <= 0);
  const lowStock = all
    .filter((p) => p.totalStock > 0 && p.totalStock <= lowStockThreshold)
    .sort((a, b) => a.totalStock - b.totalStock);

  const totalUnits = all.reduce((s, p) => s + Math.max(0, p.totalStock), 0);
  const inventoryValueBdt = all.reduce(
    (s, p) => s + Math.max(0, p.totalStock) * (p.discountPrice ?? p.price),
    0
  );

  const categoryCounts: Record<string, { nameEn: string; nameBn: string; count: number; totalStock: number }> = {};
  for (const p of all) {
    const key = p.categoryEn || 'General';
    if (!categoryCounts[key]) {
      categoryCounts[key] = {
        nameEn: p.categoryEn || 'General',
        nameBn: p.categoryBn || p.categoryEn || 'সাধারণ',
        count: 0,
        totalStock: 0,
      };
    }
    categoryCounts[key].count += 1;
    categoryCounts[key].totalStock += Math.max(0, p.totalStock);
  }

  return {
    totalProducts: all.length,
    publishedCount: published.length,
    draftCount: drafts.length,
    inStockCount: inStock.length,
    outOfStockCount: outOfStock.length,
    lowStockThreshold,
    lowStockCount: lowStock.length,
    totalUnitsInStock: totalUnits,
    estimatedInventoryValueBdt: Math.round(inventoryValueBdt),
    outOfStockProducts: outOfStock.slice(0, 20),
    lowStockProducts: lowStock.slice(0, 20),
    categoryBreakdown: Object.values(categoryCounts).sort((a, b) => b.count - a.count),
  };
}

export async function queryOrderAndSalesStats(
  token: string,
  range: 'today' | '7d' | '30d' | 'month' | 'all' = 'all'
) {
  const rawOrders = await listFirestoreCollection(token, 'orders', 500);
  const now = new Date();
  const dhakaNow = getDhakaDateParts(now);
  const sevenDaysAgo = now.getTime() - 7 * 86400_000;
  const thirtyDaysAgo = now.getTime() - 30 * 86400_000;

  let todayOrders = 0;
  let todaySalesBdt = 0;
  let todayPendingOrders = 0;
  let monthOrders = 0;
  let monthSalesBdt = 0;
  let validAllOrders = 0;
  let validAllSalesBdt = 0;

  let filteredOrdersCount = 0;
  let filteredSalesBdt = 0;

  const statusBreakdown: Record<string, number> = {};
  const productSalesMap = new Map<
    string,
    { productId: string; sku: string; nameEn: string; nameBn: string; unitsSold: number; revenueBdt: number }
  >();
  const recentOrderNonPii: Array<{
    trackingId: string;
    status: string;
    division: string;
    itemCount: number;
    total: number;
    createdAtIso: string;
  }> = [];

  for (const ord of rawOrders) {
    const status = String(ord.status || 'Order Received');
    const total = Number(ord.total || 0);
    const isCancelledOrReturned = status === 'Cancelled' || status === 'Returned';
    statusBreakdown[status] = (statusBreakdown[status] || 0) + 1;

    const createdDate = parseOrderDate(ord.createdAt);
    const createdDhaka = createdDate ? getDhakaDateParts(createdDate) : null;

    if (!isCancelledOrReturned) {
      validAllOrders += 1;
      validAllSalesBdt += total;

      if (createdDhaka?.dateKey === dhakaNow.dateKey) {
        todayOrders += 1;
        todaySalesBdt += total;
      }
      if (createdDhaka?.monthKey === dhakaNow.monthKey) {
        monthOrders += 1;
        monthSalesBdt += total;
      }
    }

    if (createdDhaka?.dateKey === dhakaNow.dateKey && status === 'Order Received') {
      todayPendingOrders += 1;
    }

    let matchesRange = true;
    if (range === 'today') {
      matchesRange = createdDhaka?.dateKey === dhakaNow.dateKey;
    } else if (range === 'month') {
      matchesRange = createdDhaka?.monthKey === dhakaNow.monthKey;
    } else if (range === '7d') {
      matchesRange = Boolean(createdDate && createdDate.getTime() >= sevenDaysAgo);
    } else if (range === '30d') {
      matchesRange = Boolean(createdDate && createdDate.getTime() >= thirtyDaysAgo);
    }

    if (matchesRange) {
      filteredOrdersCount += 1;
      if (!isCancelledOrReturned) {
        filteredSalesBdt += total;
      }
    }

    const items = Array.isArray(ord.items) ? ord.items : [];
    let itemCount = 0;
    for (const rawItem of items) {
      const it = (rawItem || {}) as Record<string, unknown>;
      const qty = Math.max(0, Number(it.quantity || 0));
      const unitPrice = Math.max(0, Number(it.unitPrice || 0));
      itemCount += qty;
      if (!isCancelledOrReturned && qty > 0) {
        const pid = String(it.productId || it.sku || it.nameEn || 'unknown');
        const prev = productSalesMap.get(pid) || {
          productId: String(it.productId || ''),
          sku: String(it.sku || ''),
          nameEn: String(it.nameEn || 'Product'),
          nameBn: String(it.nameBn || it.nameEn || 'পণ্য'),
          unitsSold: 0,
          revenueBdt: 0,
        };
        prev.unitsSold += qty;
        prev.revenueBdt += qty * unitPrice;
        productSalesMap.set(pid, prev);
      }
    }

    recentOrderNonPii.push({
      trackingId: String(ord.trackingId || ord.id || ''),
      status,
      division: String(ord.division || ''),
      itemCount,
      total,
      createdAtIso: createdDate ? createdDate.toISOString() : '',
    });
  }

  recentOrderNonPii.sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));

  const topSellingProducts = Array.from(productSalesMap.values())
    .sort((a, b) => b.unitsSold - a.unitsSold || b.revenueBdt - a.revenueBdt)
    .slice(0, 10)
    .map((p) => ({ ...p, revenueBdt: Math.round(p.revenueBdt) }));

  return {
    dhakaDate: dhakaNow.dateKey,
    dhakaMonth: dhakaNow.monthKey,
    requestedRange: range,
    totalOrdersAllTime: rawOrders.length,
    pendingOrdersCount: statusBreakdown['Order Received'] || 0,
    confirmedOrdersCount: statusBreakdown['Confirmed'] || 0,
    packagingOrdersCount: statusBreakdown['Packaging in Progress'] || 0,
    shippedOrdersCount: statusBreakdown['Shipped to Courier'] || 0,
    deliveredOrdersCount: statusBreakdown['Delivered'] || 0,
    returnedOrdersCount: statusBreakdown['Returned'] || 0,
    cancelledOrdersCount: statusBreakdown['Cancelled'] || 0,
    statusBreakdown,
    todayOrders,
    todayPendingOrders,
    todaySalesBdt: Math.round(todaySalesBdt),
    monthOrders,
    monthSalesBdt: Math.round(monthSalesBdt),
    validAllOrders,
    validAllSalesBdt: Math.round(validAllSalesBdt),
    averageOrderValueBdt: validAllOrders > 0 ? Math.round(validAllSalesBdt / validAllOrders) : 0,
    filteredOrdersCount,
    filteredSalesBdt: Math.round(filteredSalesBdt),
    topSellingProducts,
    recentOrdersZeroPii: recentOrderNonPii.slice(0, 8),
  };
}

export async function querySearchProducts(
  token: string,
  params: {
    query?: string;
    category?: string;
    stockFilter?: 'all' | 'in_stock' | 'out_of_stock' | 'low_stock';
    publishedFilter?: 'all' | 'published' | 'draft';
    limit?: number;
  }
) {
  const rawProducts = await listFirestoreCollection(token, 'products', 500);
  const all = rawProducts.map(toCompactProduct);
  const q = (params.query || '').trim().toLowerCase();
  const catQ = (params.category || '').trim().toLowerCase();
  const stockFilter = params.stockFilter || 'all';
  const pubFilter = params.publishedFilter || 'all';
  const maxLimit = Math.min(30, Math.max(1, Number(params.limit || 12)));

  const matched = all.filter((p) => {
    if (pubFilter === 'published' && !p.isPublished) return false;
    if (pubFilter === 'draft' && p.isPublished) return false;
    if (stockFilter === 'in_stock' && p.totalStock <= 0) return false;
    if (stockFilter === 'out_of_stock' && p.totalStock > 0) return false;
    if (stockFilter === 'low_stock' && (p.totalStock <= 0 || p.totalStock > 5)) return false;

    if (catQ) {
      const catMatch =
        p.categoryId.toLowerCase().includes(catQ) ||
        p.categoryEn.toLowerCase().includes(catQ) ||
        p.categoryBn.toLowerCase().includes(catQ);
      if (!catMatch) return false;
    }

    if (q) {
      return (
        p.nameEn.toLowerCase().includes(q) ||
        p.nameBn.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.categoryEn.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return {
    totalMatched: matched.length,
    products: matched.slice(0, maxLimit),
  };
}

export async function queryCategoriesList(token: string) {
  const rawCats = await listFirestoreCollection(token, 'categories', 200);
  const categories = rawCats
    .map((c) => ({
      id: String(c.id || ''),
      nameEn: String(c.nameEn || ''),
      nameBn: String(c.nameBn || ''),
      slug: String(c.slug || ''),
      parentId: c.parentId ? String(c.parentId) : undefined,
      isFeatured: Boolean(c.isFeatured),
      order: Number(c.order || 0),
      isActive: c.isActive === true,
    }))
    .sort((a, b) => a.order - b.order);

  return {
    totalCategories: categories.length,
    activeCount: categories.filter((c) => c.isActive).length,
    categories,
  };
}

// ---------------------------------------------------------------------------
// Persistent API Usage Tracking (aiUsage/{uid})
// ---------------------------------------------------------------------------
export interface PersistentAiUsage {
  uid: string;
  dateKey: string;
  hourKey: string;
  hourRequests: number;
  todayRequests: number;
  totalRequests: number;
  promptTokensEstimate: number;
  responseTokensEstimate: number;
  lastModel: string;
  limitPerHour: number;
  remainingThisHour: number;
}

export async function readPersistentAiUsage(
  token: string,
  uid: string,
  hourlyLimit = 60
): Promise<PersistentAiUsage> {
  const { dateKey, hourKey } = getDhakaDateParts();
  try {
    const raw = await getRawFirestoreDoc(token, `aiUsage/${encodeURIComponent(uid)}`);
    if (!raw) {
      return {
        uid,
        dateKey,
        hourKey,
        hourRequests: 0,
        todayRequests: 0,
        totalRequests: 0,
        promptTokensEstimate: 0,
        responseTokensEstimate: 0,
        lastModel: process.env.GEMINI_MODEL?.trim().replace(/^models\//i, '') || 'gemini-2.5-flash',
        limitPerHour: hourlyLimit,
        remainingThisHour: hourlyLimit,
      };
    }
    const d = fromFirestoreDocument(raw);
    const sameHour = d.hourKey === hourKey;
    const sameDate = d.dateKey === dateKey;
    const hourRequests = sameHour ? Number(d.hourRequests || 0) : 0;
    const todayRequests = sameDate ? Number(d.todayRequests || 0) : 0;
    return {
      uid,
      dateKey,
      hourKey,
      hourRequests,
      todayRequests,
      totalRequests: Number(d.totalRequests || 0),
      promptTokensEstimate: Number(d.promptTokensEstimate || 0),
      responseTokensEstimate: Number(d.responseTokensEstimate || 0),
      lastModel: String(d.lastModel || 'gemini-2.5-flash'),
      limitPerHour: hourlyLimit,
      remainingThisHour: Math.max(0, hourlyLimit - hourRequests),
    };
  } catch {
    return {
      uid,
      dateKey,
      hourKey,
      hourRequests: 0,
      todayRequests: 0,
      totalRequests: 0,
      promptTokensEstimate: 0,
      responseTokensEstimate: 0,
      lastModel: 'gemini-2.5-flash',
      limitPerHour: hourlyLimit,
      remainingThisHour: hourlyLimit,
    };
  }
}

export async function checkPersistentHourlyQuota(
  token: string,
  uid: string,
  hourlyLimit = 60
): Promise<PersistentAiUsage> {
  const current = await readPersistentAiUsage(token, uid, hourlyLimit);
  if (current.hourRequests >= hourlyLimit) {
    throw new ApiHttpError(
      429,
      `Hourly AI Manager request limit (${hourlyLimit}/hr) reached. Please wait until the next hour window.`,
      'RATE_LIMIT_HOURLY'
    );
  }
  return current;
}

export async function recordPersistentAiUsage(
  token: string,
  uid: string,
  model: string,
  promptTokensEstimate: number,
  responseTokensEstimate: number,
  hourlyLimit = 60
): Promise<PersistentAiUsage> {
  const prev = await readPersistentAiUsage(token, uid, hourlyLimit);
  const next: PersistentAiUsage = {
    uid,
    dateKey: prev.dateKey,
    hourKey: prev.hourKey,
    hourRequests: prev.hourRequests + 1,
    todayRequests: prev.todayRequests + 1,
    totalRequests: prev.totalRequests + 1,
    promptTokensEstimate: prev.promptTokensEstimate + Math.max(0, Math.round(promptTokensEstimate)),
    responseTokensEstimate:
      prev.responseTokensEstimate + Math.max(0, Math.round(responseTokensEstimate)),
    lastModel: model.slice(0, 80),
    limitPerHour: hourlyLimit,
    remainingThisHour: Math.max(0, hourlyLimit - (prev.hourRequests + 1)),
  };

  try {
    await commitFirestoreWrites(token, [
      {
        docPath: `aiUsage/${uid}`,
        fields: toFirestoreFields({
          uid: next.uid,
          dateKey: next.dateKey,
          hourKey: next.hourKey,
          hourRequests: next.hourRequests,
          todayRequests: next.todayRequests,
          totalRequests: next.totalRequests,
          promptTokensEstimate: next.promptTokensEstimate,
          responseTokensEstimate: next.responseTokensEstimate,
          lastModel: next.lastModel,
        }),
        serverTimestampFields: ['updatedAt'],
      },
    ]);
  } catch (err) {
    console.warn('Persistent AI usage log skipped:', err instanceof Error ? err.message : err);
  }
  return next;
}

// ---------------------------------------------------------------------------
// Verified Server-Side Mutation Executors (Always Explicitly Confirmed)
// ---------------------------------------------------------------------------
function slugifyText(input: string): string {
  return (input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
}

function isSafeImageUrl(url: string): boolean {
  const clean = url.trim();
  if (!clean || clean.length > 1000) return false;
  if (clean.startsWith('/')) return true;
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeId(raw: string, prefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').slice(0, 90);
  return cleaned || `${prefix}-${Date.now()}`;
}

export interface ProductDraftPayload {
  id?: string;
  sku?: string;
  nameEn: string;
  nameBn: string;
  shortDescriptionEn?: string;
  shortDescriptionBn?: string;
  descriptionEn: string;
  descriptionBn: string;
  seoTitle?: string;
  seoDescription?: string;
  categoryId?: string;
  categoryName?: string;
  brand?: string;
  material?: string;
  tags?: string[];
  price: number;
  discountPrice?: number;
  images?: string[];
  sizes?: string[];
  colors?: Array<{ nameEn: string; nameBn?: string; hex?: string }>;
  stockQuantity: number;
}

export async function executeCreateProductServer(
  user: VerifiedFirebaseUser,
  profile: AdminAccessProfile,
  draft: ProductDraftPayload,
  publishNow: boolean
) {
  if (!hasAdminPerm(profile, 'products')) {
    throw new ApiHttpError(403, 'Missing "products" permission for this action.', 'FORBIDDEN');
  }

  const nameEn = String(draft.nameEn || '').trim().slice(0, 180);
  const nameBn = String(draft.nameBn || draft.nameEn || '').trim().slice(0, 180);
  const price = Number(draft.price);
  const rawDiscount =
    draft.discountPrice !== undefined && draft.discountPrice !== null
      ? Number(draft.discountPrice)
      : undefined;
  const stockQty = Math.max(0, Math.min(100000, Math.round(Number(draft.stockQuantity ?? 10))));

  if (!nameEn || !Number.isFinite(price) || price < 0 || price > 1000000) {
    throw new ApiHttpError(
      400,
      'Invalid product draft: nameEn and a valid price (0 - 1,000,000 BDT) are required.',
      'INVALID_INPUT'
    );
  }

  const discountPrice =
    rawDiscount !== undefined && Number.isFinite(rawDiscount) && rawDiscount > 0
      ? Math.min(price, Math.max(0, rawDiscount))
      : undefined;

  // Match category from Firestore categories collection
  const cats = (await queryCategoriesList(user.token)).categories;
  const requestedCatId = (draft.categoryId || '').trim();
  const requestedCatName = (draft.categoryName || '').trim().toLowerCase();
  const matchedCat =
    cats.find((c) => c.id === requestedCatId) ||
    cats.find(
      (c) =>
        c.nameEn.toLowerCase() === requestedCatName ||
        c.nameBn.toLowerCase() === requestedCatName ||
        c.nameEn.toLowerCase().includes(requestedCatName)
    ) ||
    cats.find((c) => !c.parentId) ||
    cats[0];

  if (!matchedCat) {
    throw new ApiHttpError(
      400,
      'No product category exists in Firestore yet. Please create a category first.',
      'CATEGORY_REQUIRED'
    );
  }

  const productId = sanitizeId(
    draft.id || `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    'prod'
  );
  const sku = String(draft.sku || `DHR-${Math.floor(1000 + Math.random() * 9000)}`)
    .trim()
    .slice(0, 64);
  const slug = slugifyText(`${nameEn}-${sku}`) || productId;

  const images = Array.isArray(draft.images)
    ? draft.images.map((u) => String(u).trim()).filter(isSafeImageUrl).slice(0, 20)
    : [];

  if (publishNow && images.length === 0) {
    throw new ApiHttpError(
      400,
      'At least one product image is required before publishing. Upload an image or save as Draft first.',
      'IMAGE_REQUIRED_FOR_PUBLISH'
    );
  }

  const sizes = Array.isArray(draft.sizes)
    ? draft.sizes.map((s) => String(s).trim()).filter(Boolean).slice(0, 20)
    : [];
  const colors =
    Array.isArray(draft.colors) && draft.colors.length > 0
      ? draft.colors.slice(0, 15).map((c) => ({
          nameEn: String(c.nameEn || 'Default').trim().slice(0, 60),
          nameBn: String(c.nameBn || c.nameEn || 'ডিফল্ট').trim().slice(0, 60),
          hex: /^#[0-9a-fA-F]{3,8}$/.test(String(c.hex || '')) ? String(c.hex) : '#7A4E2D',
        }))
      : [{ nameEn: 'Default', nameBn: 'ডিফল্ট', hex: '#7A4E2D' }];

  const effectiveSizes = sizes.length > 0 ? sizes : ['Standard'];
  const variantStock: Record<string, number> = {};
  const comboCount = effectiveSizes.length * colors.length;
  const perComboStock = comboCount > 0 ? Math.max(0, Math.floor(stockQty / comboCount)) : stockQty;
  let remainder = comboCount > 0 ? stockQty % comboCount : 0;

  for (const sz of effectiveSizes) {
    for (const col of colors) {
      const bonus = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder -= 1;
      variantStock[`${sz}_${col.nameEn}`] = perComboStock + bonus;
    }
  }

  const totalStock = Object.values(variantStock).reduce((s, n) => s + n, 0);

  const productDoc: Record<string, unknown> = {
    id: productId,
    sku,
    slug,
    nameEn,
    nameBn,
    shortDescriptionEn: String(draft.shortDescriptionEn || '').trim().slice(0, 1000),
    shortDescriptionBn: String(draft.shortDescriptionBn || '').trim().slice(0, 1000),
    descriptionEn: String(draft.descriptionEn || nameEn).trim().slice(0, 10000),
    descriptionBn: String(draft.descriptionBn || nameBn).trim().slice(0, 10000),
    seoTitle: String(draft.seoTitle || `${nameEn} | DHR Bazar`).trim().slice(0, 160),
    seoDescription: String(draft.seoDescription || draft.shortDescriptionEn || nameEn)
      .trim()
      .slice(0, 400),
    categoryId: matchedCat.id,
    categoryEn: matchedCat.nameEn,
    categoryBn: matchedCat.nameBn,
    brand: String(draft.brand || 'DHR Bazar').trim().slice(0, 120),
    material: String(draft.material || '').trim().slice(0, 160),
    tags: Array.isArray(draft.tags)
      ? draft.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 20)
      : [],
    price,
    ...(discountPrice !== undefined ? { discountPrice } : {}),
    images,
    videoUrl: '',
    videos: [],
    sizes,
    colors,
    attributes: [],
    variantStock,
    variantPrices: {},
    totalStock,
    rating: 5,
    reviewCount: 0,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: false,
    isSpecialOffer: Boolean(discountPrice && discountPrice < price),
    isPublished: publishNow,
    isDemo: false,
  };

  const auditId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const auditDoc: Record<string, unknown> = {
    id: auditId,
    actorUid: user.uid,
    actorName: profile.name.slice(0, 120),
    actorRole: profile.role,
    action: publishNow ? 'AI Manager Published Product' : 'AI Manager Saved Product Draft',
    targetType: 'product',
    targetId: productId,
    details: `${nameEn} (৳${discountPrice ?? price}, Stock: ${totalStock})`,
  };

  await commitFirestoreWrites(user.token, [
    {
      docPath: `products/${productId}`,
      fields: toFirestoreFields(productDoc),
      serverTimestampFields: ['createdAt', 'updatedAt'],
    },
    {
      docPath: `adminAuditLogs/${auditId}`,
      fields: toFirestoreFields(auditDoc),
      serverTimestampFields: ['createdAt'],
    },
  ]);

  return {
    productId,
    sku,
    nameEn,
    nameBn,
    isPublished: publishNow,
    totalStock,
    price,
    discountPrice,
  };
}

export interface ProductUpdatePatch {
  price?: number;
  discountPrice?: number | null;
  totalStock?: number;
  isPublished?: boolean;
  nameEn?: string;
  nameBn?: string;
  shortDescriptionEn?: string;
  shortDescriptionBn?: string;
}

export async function executeUpdateProductServer(
  user: VerifiedFirebaseUser,
  profile: AdminAccessProfile,
  productId: string,
  patch: ProductUpdatePatch
) {
  if (!hasAdminPerm(profile, 'products') && !hasAdminPerm(profile, 'inventory')) {
    throw new ApiHttpError(
      403,
      'Missing "products" or "inventory" permission for this action.',
      'FORBIDDEN'
    );
  }

  const cleanId = sanitizeId(productId, '');
  if (!cleanId) {
    throw new ApiHttpError(400, 'Valid product ID is required.', 'INVALID_INPUT');
  }

  const rawDoc = await getRawFirestoreDoc(user.token, `products/${encodeURIComponent(cleanId)}`);
  if (!rawDoc || !rawDoc.fields) {
    throw new ApiHttpError(404, `Product "${cleanId}" not found.`, 'NOT_FOUND');
  }

  const existing = fromFirestoreDocument(rawDoc);
  const existingCreatedAtField = rawDoc.fields.createdAt;
  if (!existingCreatedAtField) {
    throw new ApiHttpError(400, 'Existing product is missing createdAt timestamp.', 'INVALID_DOC');
  }

  const nextPrice =
    patch.price !== undefined && Number.isFinite(Number(patch.price))
      ? Math.max(0, Math.min(1000000, Number(patch.price)))
      : Number(existing.price || 0);

  let nextDiscount =
    typeof existing.discountPrice === 'number' ? existing.discountPrice : undefined;
  if (patch.discountPrice === null) {
    nextDiscount = undefined;
  } else if (patch.discountPrice !== undefined && Number.isFinite(Number(patch.discountPrice))) {
    nextDiscount = Math.max(0, Math.min(nextPrice, Number(patch.discountPrice)));
  } else if (nextDiscount !== undefined && nextDiscount > nextPrice) {
    nextDiscount = nextPrice;
  }

  let nextVariantStock = (existing.variantStock as Record<string, number>) || { Standard_Default: 0 };
  let nextTotalStock = Number(existing.totalStock || 0);

  if (patch.totalStock !== undefined && Number.isFinite(Number(patch.totalStock))) {
    const targetStock = Math.max(0, Math.min(100000, Math.round(Number(patch.totalStock))));
    const keys = Object.keys(nextVariantStock);
    if (keys.length === 0) {
      nextVariantStock = { Standard_Default: targetStock };
    } else {
      const updatedMap: Record<string, number> = {};
      const perKey = Math.floor(targetStock / keys.length);
      let rem = targetStock % keys.length;
      for (const k of keys) {
        const extra = rem > 0 ? 1 : 0;
        if (rem > 0) rem -= 1;
        updatedMap[k] = perKey + extra;
      }
      nextVariantStock = updatedMap;
    }
    nextTotalStock = targetStock;
  }

  const nextPublished =
    typeof patch.isPublished === 'boolean' ? patch.isPublished : existing.isPublished === true;

  const updatedDoc: Record<string, unknown> = {
    ...existing,
    price: nextPrice,
    totalStock: nextTotalStock,
    variantStock: nextVariantStock,
    isPublished: nextPublished,
    ...(patch.nameEn ? { nameEn: String(patch.nameEn).trim().slice(0, 180) } : {}),
    ...(patch.nameBn ? { nameBn: String(patch.nameBn).trim().slice(0, 180) } : {}),
    ...(patch.shortDescriptionEn !== undefined
      ? { shortDescriptionEn: String(patch.shortDescriptionEn).trim().slice(0, 1000) }
      : {}),
    ...(patch.shortDescriptionBn !== undefined
      ? { shortDescriptionBn: String(patch.shortDescriptionBn).trim().slice(0, 1000) }
      : {}),
  };

  if (nextDiscount !== undefined) {
    updatedDoc.discountPrice = nextDiscount;
  } else {
    delete updatedDoc.discountPrice;
  }
  delete updatedDoc.createdAt;
  delete updatedDoc.updatedAt;

  const fields = toFirestoreFields(updatedDoc);
  fields.createdAt = existingCreatedAtField;

  const auditId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const auditDoc: Record<string, unknown> = {
    id: auditId,
    actorUid: user.uid,
    actorName: profile.name.slice(0, 120),
    actorRole: profile.role,
    action: 'AI Manager Updated Product',
    targetType: 'product',
    targetId: cleanId,
    details: `${String(updatedDoc.nameEn)} -> ৳${nextDiscount ?? nextPrice}, Stock: ${nextTotalStock}, Published: ${nextPublished}`,
  };

  await commitFirestoreWrites(user.token, [
    {
      docPath: `products/${cleanId}`,
      fields,
      serverTimestampFields: ['updatedAt'],
    },
    {
      docPath: `adminAuditLogs/${auditId}`,
      fields: toFirestoreFields(auditDoc),
      serverTimestampFields: ['createdAt'],
    },
  ]);

  return {
    productId: cleanId,
    nameEn: String(updatedDoc.nameEn),
    price: nextPrice,
    discountPrice: nextDiscount,
    totalStock: nextTotalStock,
    isPublished: nextPublished,
  };
}

export async function executeCreateCategoryServer(
  user: VerifiedFirebaseUser,
  profile: AdminAccessProfile,
  payload: {
    nameEn: string;
    nameBn: string;
    descriptionEn?: string;
    descriptionBn?: string;
    isFeatured?: boolean;
    isActive?: boolean;
  }
) {
  if (!hasAdminPerm(profile, 'categories')) {
    throw new ApiHttpError(403, 'Missing "categories" permission for this action.', 'FORBIDDEN');
  }
  const nameEn = String(payload.nameEn || '').trim().slice(0, 100);
  const nameBn = String(payload.nameBn || payload.nameEn || '').trim().slice(0, 100);
  if (!nameEn) {
    throw new ApiHttpError(400, 'Category English name is required.', 'INVALID_INPUT');
  }
  const existingCats = (await queryCategoriesList(user.token)).categories;
  const maxOrder = existingCats.reduce((m, c) => Math.max(m, c.order), 0);
  const slug = slugifyText(nameEn).slice(0, 100) || `cat-${Date.now()}`;
  const catId = sanitizeId(`cat-${slug}`, 'cat');

  const catDoc: Record<string, unknown> = {
    id: catId,
    nameEn,
    nameBn,
    slug,
    descriptionEn: String(payload.descriptionEn || '').trim().slice(0, 500),
    descriptionBn: String(payload.descriptionBn || '').trim().slice(0, 500),
    isFeatured: Boolean(payload.isFeatured ?? true),
    order: maxOrder + 1,
    isActive: payload.isActive !== false,
  };

  const auditId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const auditDoc: Record<string, unknown> = {
    id: auditId,
    actorUid: user.uid,
    actorName: profile.name.slice(0, 120),
    actorRole: profile.role,
    action: 'AI Manager Created Category',
    targetType: 'category',
    targetId: catId,
    details: `${nameEn} / ${nameBn}`,
  };

  await commitFirestoreWrites(user.token, [
    {
      docPath: `categories/${catId}`,
      fields: toFirestoreFields(catDoc),
      serverTimestampFields: ['createdAt', 'updatedAt'],
    },
    {
      docPath: `adminAuditLogs/${auditId}`,
      fields: toFirestoreFields(auditDoc),
      serverTimestampFields: ['createdAt'],
    },
  ]);

  return catDoc;
}

// ---------------------------------------------------------------------------
// AIRA Persistent Memory, Settings & Proactive Business Digest Helpers
// ---------------------------------------------------------------------------
async function runFirestoreStructuredQuery(
  token: string,
  structuredQuery: Record<string, unknown>
): Promise<Record<string, unknown>[]> {
  const meta = getFirestoreProjectMeta();
  const dbId = meta.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    meta.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents:runQuery`;

  const res = await fetchFirestoreSafe(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ structuredQuery }),
    signal: AbortSignal.timeout(9000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    if (res.status === 403) {
      throw new ApiHttpError(
        403,
        'Permission denied querying Firestore.',
        'FIRESTORE_PERMISSION_DENIED'
      );
    }
    throw new ApiHttpError(
      502,
      `Firestore runQuery failed (${res.status}): ${errText.slice(0, 180)}`,
      'FIRESTORE_QUERY_ERROR'
    );
  }

  const rows = (await res.json()) as Array<{ document?: RawFirestoreDoc }>;
  const docs: Record<string, unknown>[] = [];
  for (const r of rows) {
    if (r.document) {
      docs.push(fromFirestoreDocument(r.document));
    }
  }
  return docs;
}

export interface ServerAiMemoryRecord {
  id: string;
  ownerUid: string;
  scope: 'personal' | 'business';
  category: 'style' | 'goal' | 'business' | 'task' | 'decision' | 'topic' | 'preference';
  title: string;
  content: string;
  importance: 'high' | 'medium' | 'low';
  status: 'active' | 'completed' | 'archived';
  sourceConversationId?: string;
  tags?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export async function queryAiMemoriesServer(
  token: string,
  ownerUid: string,
  isOwner: boolean,
  maxItems = 40
): Promise<ServerAiMemoryRecord[]> {
  const filters: Array<Record<string, unknown>> = [
    {
      fieldFilter: {
        field: { fieldPath: 'ownerUid' },
        op: 'EQUAL',
        value: { stringValue: ownerUid },
      },
    },
  ];
  if (!isOwner) {
    filters.push({
      fieldFilter: {
        field: { fieldPath: 'scope' },
        op: 'EQUAL',
        value: { stringValue: 'business' },
      },
    });
  }

  const whereClause =
    filters.length === 1
      ? filters[0]
      : { compositeFilter: { op: 'AND', filters } };

  try {
    const docs = await runFirestoreStructuredQuery(token, {
      from: [{ collectionId: 'aiMemories' }],
      where: whereClause,
      limit: Math.min(80, Math.max(1, maxItems)),
    });
    return docs
      .map((d) => ({
        id: String(d.id || ''),
        ownerUid: String(d.ownerUid || ownerUid),
        scope: (d.scope === 'personal' && isOwner ? 'personal' : 'business') as
          | 'personal'
          | 'business',
        category: String(d.category || 'preference') as ServerAiMemoryRecord['category'],
        title: String(d.title || ''),
        content: String(d.content || ''),
        importance: (['high', 'medium', 'low'].includes(String(d.importance))
          ? String(d.importance)
          : 'medium') as 'high' | 'medium' | 'low',
        status: (['active', 'completed', 'archived'].includes(String(d.status))
          ? String(d.status)
          : 'active') as 'active' | 'completed' | 'archived',
        sourceConversationId: d.sourceConversationId
          ? String(d.sourceConversationId)
          : undefined,
        tags: Array.isArray(d.tags) ? d.tags.map(String).slice(0, 8) : undefined,
        createdAt: typeof d.createdAt === 'string' ? d.createdAt : undefined,
        updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : undefined,
      }))
      .filter((m) => m.id && m.title && m.status !== 'archived')
      .sort((a, b) => {
        const impWeight = (v: string) => (v === 'high' ? 3 : v === 'medium' ? 2 : 1);
        const diff = impWeight(b.importance) - impWeight(a.importance);
        if (diff !== 0) return diff;
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      });
  } catch (err) {
    console.warn('AI memories query fallback:', err instanceof Error ? err.message : err);
    return [];
  }
}

export async function saveAiMemoryServer(
  token: string,
  ownerUid: string,
  isOwner: boolean,
  input: {
    scope: 'personal' | 'business';
    category: 'style' | 'goal' | 'business' | 'task' | 'decision' | 'topic' | 'preference';
    title: string;
    content: string;
    importance?: 'high' | 'medium' | 'low';
    sourceConversationId?: string;
    tags?: string[];
  }
): Promise<{ id: string; title: string; category: string; scope: 'personal' | 'business' }> {
  const effectiveScope: 'personal' | 'business' =
    input.scope === 'personal' && isOwner ? 'personal' : 'business';
  const validCategories = [
    'style',
    'goal',
    'business',
    'task',
    'decision',
    'topic',
    'preference',
  ];
  const category = validCategories.includes(input.category)
    ? input.category
    : 'preference';
  const importance = ['high', 'medium', 'low'].includes(String(input.importance))
    ? (input.importance as 'high' | 'medium' | 'low')
    : 'medium';

  const title = String(input.title || '').trim().slice(0, 160);
  const content = String(input.content || '').trim().slice(0, 1500);
  if (!title || !content) {
    throw new ApiHttpError(400, 'Memory title and content are required.', 'INVALID_INPUT');
  }

  const memId = `mem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const docPayload: Record<string, unknown> = {
    id: memId,
    ownerUid,
    scope: effectiveScope,
    category,
    title,
    content,
    importance,
    status: 'active',
    ...(input.sourceConversationId
      ? { sourceConversationId: String(input.sourceConversationId).slice(0, 128) }
      : {}),
    ...(Array.isArray(input.tags) && input.tags.length > 0
      ? { tags: input.tags.map((t) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 8) }
      : {}),
  };

  await commitFirestoreWrites(token, [
    {
      docPath: `aiMemories/${memId}`,
      fields: toFirestoreFields(docPayload),
      serverTimestampFields: ['createdAt', 'updatedAt'],
    },
  ]);

  return { id: memId, title, category, scope: effectiveScope };
}

export async function updateAiMemoryStatusServer(
  token: string,
  ownerUid: string,
  isOwner: boolean,
  memoryId: string,
  status: 'active' | 'completed' | 'archived'
): Promise<boolean> {
  const cleanId = sanitizeId(memoryId, '');
  if (!cleanId) return false;
  const raw = await getRawFirestoreDoc(token, `aiMemories/${encodeURIComponent(cleanId)}`);
  if (!raw || !raw.fields) return false;
  const existing = fromFirestoreDocument(raw);
  if (String(existing.ownerUid || '') !== ownerUid) return false;
  if (!isOwner && existing.scope === 'personal') return false;

  const createdAtField = raw.fields.createdAt;
  if (!createdAtField) return false;

  const updated: Record<string, unknown> = { ...existing, status };
  delete updated.createdAt;
  delete updated.updatedAt;
  const fields = toFirestoreFields(updated);
  fields.createdAt = createdAtField;

  await commitFirestoreWrites(token, [
    {
      docPath: `aiMemories/${cleanId}`,
      fields,
      serverTimestampFields: ['updatedAt'],
    },
  ]);
  return true;
}

export interface ServerAiAssistantSettings {
  uid: string;
  preferredLanguage: 'auto' | 'bn' | 'en' | 'banglish';
  toneStyle: 'warm' | 'balanced' | 'concise';
  humorEnabled: boolean;
  proactiveGreetingsEnabled: boolean;
  businessAlertsEnabled: boolean;
  dailyCheckInEnabled: boolean;
  dailyCheckInTime: string;
  notificationFrequency: 'each_visit' | 'hourly_cooldown' | 'daily_only';
  browserNotificationsEnabled: boolean;
  lastVisitAtIso?: string;
  lastProactiveAtIso?: string;
  lastDailyCheckInDateKey?: string;
}

export function defaultAiAssistantSettings(uid: string): ServerAiAssistantSettings {
  return {
    uid,
    preferredLanguage: 'auto',
    toneStyle: 'warm',
    humorEnabled: true,
    proactiveGreetingsEnabled: true,
    businessAlertsEnabled: true,
    dailyCheckInEnabled: false,
    dailyCheckInTime: '09:00',
    notificationFrequency: 'hourly_cooldown',
    browserNotificationsEnabled: false,
  };
}

export async function readAiSettingsServer(
  token: string,
  uid: string
): Promise<ServerAiAssistantSettings> {
  const defaults = defaultAiAssistantSettings(uid);
  try {
    const raw = await getRawFirestoreDoc(token, `aiSettings/${encodeURIComponent(uid)}`);
    if (!raw) return defaults;
    const d = fromFirestoreDocument(raw);
    return {
      uid,
      preferredLanguage: (['auto', 'bn', 'en', 'banglish'].includes(String(d.preferredLanguage))
        ? String(d.preferredLanguage)
        : 'auto') as ServerAiAssistantSettings['preferredLanguage'],
      toneStyle: (['warm', 'balanced', 'concise'].includes(String(d.toneStyle))
        ? String(d.toneStyle)
        : 'warm') as ServerAiAssistantSettings['toneStyle'],
      humorEnabled: typeof d.humorEnabled === 'boolean' ? d.humorEnabled : true,
      proactiveGreetingsEnabled:
        typeof d.proactiveGreetingsEnabled === 'boolean' ? d.proactiveGreetingsEnabled : true,
      businessAlertsEnabled:
        typeof d.businessAlertsEnabled === 'boolean' ? d.businessAlertsEnabled : true,
      dailyCheckInEnabled:
        typeof d.dailyCheckInEnabled === 'boolean' ? d.dailyCheckInEnabled : false,
      dailyCheckInTime:
        typeof d.dailyCheckInTime === 'string' && /^[0-2][0-9]:[0-5][0-9]$/.test(d.dailyCheckInTime)
          ? d.dailyCheckInTime
          : '09:00',
      notificationFrequency: (['each_visit', 'hourly_cooldown', 'daily_only'].includes(
        String(d.notificationFrequency)
      )
        ? String(d.notificationFrequency)
        : 'hourly_cooldown') as ServerAiAssistantSettings['notificationFrequency'],
      browserNotificationsEnabled:
        typeof d.browserNotificationsEnabled === 'boolean'
          ? d.browserNotificationsEnabled
          : false,
      lastVisitAtIso: typeof d.lastVisitAtIso === 'string' ? d.lastVisitAtIso : undefined,
      lastProactiveAtIso:
        typeof d.lastProactiveAtIso === 'string' ? d.lastProactiveAtIso : undefined,
      lastDailyCheckInDateKey:
        typeof d.lastDailyCheckInDateKey === 'string' ? d.lastDailyCheckInDateKey : undefined,
    };
  } catch {
    return defaults;
  }
}

export async function saveAiSettingsServer(
  token: string,
  uid: string,
  patch: Partial<ServerAiAssistantSettings>
): Promise<ServerAiAssistantSettings> {
  const prev = await readAiSettingsServer(token, uid);
  const next: ServerAiAssistantSettings = {
    ...prev,
    ...patch,
    uid,
  };
  const payload: Record<string, unknown> = {
    uid: next.uid,
    preferredLanguage: next.preferredLanguage,
    toneStyle: next.toneStyle,
    humorEnabled: next.humorEnabled,
    proactiveGreetingsEnabled: next.proactiveGreetingsEnabled,
    businessAlertsEnabled: next.businessAlertsEnabled,
    dailyCheckInEnabled: next.dailyCheckInEnabled,
    dailyCheckInTime: next.dailyCheckInTime,
    notificationFrequency: next.notificationFrequency,
    browserNotificationsEnabled: next.browserNotificationsEnabled,
    ...(next.lastVisitAtIso ? { lastVisitAtIso: next.lastVisitAtIso.slice(0, 64) } : {}),
    ...(next.lastProactiveAtIso
      ? { lastProactiveAtIso: next.lastProactiveAtIso.slice(0, 64) }
      : {}),
    ...(next.lastDailyCheckInDateKey
      ? { lastDailyCheckInDateKey: next.lastDailyCheckInDateKey.slice(0, 16) }
      : {}),
  };

  await commitFirestoreWrites(token, [
    {
      docPath: `aiSettings/${uid}`,
      fields: toFirestoreFields(payload),
      serverTimestampFields: ['updatedAt'],
    },
  ]);

  return next;
}

export function getDhakaNowDetail(): {
  dateKey: string;
  hour24: number;
  minute: number;
  hhmm: string;
} {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(new Date());
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const y = map.year || '2026';
  const m = map.month || '01';
  const d = map.day || '01';
  const hStr = map.hour === '24' ? '00' : map.hour || '00';
  const minStr = map.minute || '00';
  return {
    dateKey: `${y}-${m}-${d}`,
    hour24: Number(hStr),
    minute: Number(minStr),
    hhmm: `${hStr}:${minStr}`,
  };
}

export async function queryProactiveBusinessDigest(
  token: string,
  profile: AdminAccessProfile
): Promise<{
  canReadOrders: boolean;
  canReadInventory: boolean;
  pendingOrdersCount: number;
  todayOrders: number;
  todaySalesBdt: number;
  lowStockCount: number;
  outOfStockCount: number;
  topAlertProduct?: string;
  ordersErrorCode?: string;
  inventoryErrorCode?: string;
}> {
  const canReadOrders =
    hasAdminReadAccess(profile) || hasAdminPerm(profile, 'orders') || hasAdminPerm(profile, 'reports');
  const canReadInventory =
    hasAdminReadAccess(profile) || hasAdminPerm(profile, 'products') || hasAdminPerm(profile, 'inventory');

  let pendingOrdersCount = 0;
  let todayOrders = 0;
  let todaySalesBdt = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let topAlertProduct: string | undefined;
  let ordersErrorCode: string | undefined;
  let inventoryErrorCode: string | undefined;

  const tasks: Promise<void>[] = [];
  if (canReadOrders) {
    tasks.push(
      queryOrderAndSalesStats(token, 'today')
        .then((stats) => {
          pendingOrdersCount = stats.pendingOrdersCount;
          todayOrders = stats.todayOrders;
          todaySalesBdt = stats.todaySalesBdt;
        })
        .catch((err) => {
          ordersErrorCode = err instanceof ApiHttpError ? err.code : 'ORDERS_DIGEST_ERROR';
          console.warn(
            'Proactive digest orders query error:',
            err instanceof Error ? err.message : err
          );
        })
    );
  }
  if (canReadInventory) {
    tasks.push(
      queryInventorySummary(token)
        .then((inv) => {
          lowStockCount = inv.lowStockCount;
          outOfStockCount = inv.outOfStockCount;
          const firstItem = inv.outOfStockProducts[0] || inv.lowStockProducts[0];
          if (firstItem) {
            topAlertProduct = firstItem.nameEn;
          }
        })
        .catch((err) => {
          inventoryErrorCode = err instanceof ApiHttpError ? err.code : 'INVENTORY_DIGEST_ERROR';
          console.warn(
            'Proactive digest inventory query error:',
            err instanceof Error ? err.message : err
          );
        })
    );
  }
  await Promise.all(tasks);

  return {
    canReadOrders,
    canReadInventory,
    pendingOrdersCount,
    todayOrders,
    todaySalesBdt,
    lowStockCount,
    outOfStockCount,
    topAlertProduct,
    ...(ordersErrorCode ? { ordersErrorCode } : {}),
    ...(inventoryErrorCode ? { inventoryErrorCode } : {}),
  };
}

