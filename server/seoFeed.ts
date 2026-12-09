import fs from 'node:fs';
import { resolveConfigFilePath } from './firebaseAuthVerify.js';

interface FirestoreValue {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  timestampValue?: string;
  mapValue?: { fields?: Record<string, FirestoreValue> };
  arrayValue?: { values?: FirestoreValue[] };
}

interface SeoPageOverrideLite {
  path?: string;
  noIndex?: boolean;
}

interface SeoFeedConfig {
  sitemapEnabled: boolean;
  includeProductsInSitemap: boolean;
  includeCategoriesInSitemap: boolean;
  robotsAllowIndexing: boolean;
  canonicalBaseUrl: string;
  pageOverrides: SeoPageOverrideLite[];
}

const PRODUCTION_CANONICAL_ORIGIN = 'https://dhr-bazar.vercel.app';

const DEFAULT_SEO_FEED: SeoFeedConfig = {
  sitemapEnabled: true,
  includeProductsInSitemap: true,
  includeCategoriesInSitemap: true,
  robotsAllowIndexing: true,
  canonicalBaseUrl: PRODUCTION_CANONICAL_ORIGIN,
  pageOverrides: [],
};

function getFirebaseIds(): { projectId: string; databaseId: string } {
  try {
    const cfgPath = resolveConfigFilePath('firebase-applet-config.json');
    if (cfgPath) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
      if (parsed.projectId) {
        return {
          projectId: String(parsed.projectId),
          databaseId: String(parsed.firestoreDatabaseId || '(default)'),
        };
      }
    }
  } catch {
    // Fallback below
  }
  return {
    projectId:
      process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'dhr-bazar',
    databaseId:
      process.env.FIREBASE_FIRESTORE_DATABASE_ID ||
      process.env.FIRESTORE_DATABASE_ID ||
      process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
      'ai-studio-ca32800d-c241-4ba1-bb45-39347df5d153',
  };
}

function decodeValue(val?: FirestoreValue): unknown {
  if (!val) return undefined;
  if (val.stringValue !== undefined) return val.stringValue;
  if (val.booleanValue !== undefined) return val.booleanValue;
  if (val.integerValue !== undefined) return Number(val.integerValue);
  if (val.doubleValue !== undefined) return val.doubleValue;
  if (val.timestampValue !== undefined) return val.timestampValue;
  if (val.mapValue?.fields) {
    const obj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields)) {
      obj[k] = decodeValue(v);
    }
    return obj;
  }
  if (val.arrayValue?.values) {
    return val.arrayValue.values.map((v) => decodeValue(v));
  }
  return undefined;
}

function decodeFields(fields?: Record<string, FirestoreValue>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeValue(v);
  }
  return out;
}

function isLocalOrPreviewHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.run.app') ||
    lower.endsWith('.local')
  );
}

function normalizeCanonicalOrigin(configuredUrl?: string, requestOrigin?: string): string {
  const candidateRaw = (configuredUrl || process.env.CANONICAL_SITE_URL || '').trim();
  if (candidateRaw) {
    try {
      const withScheme = /^https?:\/\//i.test(candidateRaw)
        ? candidateRaw
        : `https://${candidateRaw}`;
      const parsed = new URL(withScheme);
      if (!isLocalOrPreviewHost(parsed.hostname)) {
        return `https://${parsed.host}`.replace(/\/+$/, '');
      }
    } catch {
      // Ignore invalid configured URL and fall through
    }
  }

  if (requestOrigin) {
    try {
      const parsedReq = new URL(requestOrigin);
      if (
        parsedReq.protocol === 'https:' &&
        !isLocalOrPreviewHost(parsedReq.hostname) &&
        !parsedReq.hostname.endsWith('-vercel.app')
      ) {
        return `https://${parsedReq.host}`.replace(/\/+$/, '');
      }
    } catch {
      // Fallback to canonical production domain
    }
  }

  return PRODUCTION_CANONICAL_ORIGIN;
}

function toIsoDate(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const datePart = raw.trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
    return datePart;
  }
  const parsed = Date.parse(raw);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }
  return undefined;
}

async function fetchJsonSafe(url: string, init?: RequestInit): Promise<any | null> {
  try {
    const res = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(3500),
      headers: {
        Accept: 'application/json',
        ...(init?.headers || {}),
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function runPublicCollectionQuery(
  base: string,
  collectionId: string,
  booleanField: string,
  limit = 2000
): Promise<Array<{ fields?: Record<string, FirestoreValue>; updateTime?: string; name?: string }>> {
  const rows = await fetchJsonSafe(`${base}:runQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId }],
        where: {
          fieldFilter: {
            field: { fieldPath: booleanField },
            op: 'EQUAL',
            value: { booleanValue: true },
          },
        },
        limit,
      },
    }),
  });

  if (!Array.isArray(rows)) return [];
  const docs: Array<{ fields?: Record<string, FirestoreValue>; updateTime?: string; name?: string }> = [];
  for (const row of rows) {
    if (row && typeof row === 'object' && row.document) {
      docs.push(row.document);
    }
  }
  return docs;
}

async function loadSeoAndCatalog(requestOrigin?: string) {
  const { projectId, databaseId } = getFirebaseIds();
  const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents`;

  const [seoDoc, productDocs, categoryDocs] = await Promise.all([
    fetchJsonSafe(`${base}/settings/seo`),
    runPublicCollectionQuery(base, 'products', 'isPublished', 2000),
    runPublicCollectionQuery(base, 'categories', 'isActive', 1000),
  ]);

  let seoConfig: SeoFeedConfig = { ...DEFAULT_SEO_FEED };
  if (seoDoc?.fields) {
    const decoded = decodeFields(seoDoc.fields);
    const data = (decoded.data || {}) as Partial<SeoFeedConfig>;
    seoConfig = {
      sitemapEnabled: data.sitemapEnabled ?? DEFAULT_SEO_FEED.sitemapEnabled,
      includeProductsInSitemap:
        data.includeProductsInSitemap ?? DEFAULT_SEO_FEED.includeProductsInSitemap,
      includeCategoriesInSitemap:
        data.includeCategoriesInSitemap ?? DEFAULT_SEO_FEED.includeCategoriesInSitemap,
      robotsAllowIndexing: data.robotsAllowIndexing ?? DEFAULT_SEO_FEED.robotsAllowIndexing,
      canonicalBaseUrl: normalizeCanonicalOrigin(data.canonicalBaseUrl, requestOrigin),
      pageOverrides: Array.isArray(data.pageOverrides) ? data.pageOverrides : [],
    };
  } else {
    seoConfig.canonicalBaseUrl = normalizeCanonicalOrigin(undefined, requestOrigin);
  }

  const productPaths: { loc: string; lastmod?: string }[] = [];
  for (const docItem of productDocs) {
    const f = decodeFields(docItem.fields);
    if (f.isPublished !== true || f.isDeleted === true || Boolean(f.deletedAt)) {
      continue;
    }
    const docId = typeof docItem.name === 'string' ? docItem.name.split('/').pop() || '' : '';
    const slugOrId =
      typeof f.slug === 'string' && f.slug.trim()
        ? f.slug.trim()
        : typeof f.id === 'string' && f.id.trim()
        ? f.id.trim()
        : docId;
    if (!slugOrId) continue;

    productPaths.push({
      loc: `/product/${encodeURIComponent(slugOrId)}`,
      lastmod: toIsoDate(f.updatedAt) || toIsoDate(docItem.updateTime),
    });
  }

  const categoryPaths: { loc: string; lastmod?: string }[] = [];
  for (const docItem of categoryDocs) {
    const f = decodeFields(docItem.fields);
    if (f.isActive !== true || f.isDeleted === true || Boolean(f.deletedAt)) {
      continue;
    }
    const docId = typeof docItem.name === 'string' ? docItem.name.split('/').pop() || '' : '';
    const slugOrId =
      typeof f.slug === 'string' && f.slug.trim()
        ? f.slug.trim()
        : typeof f.id === 'string' && f.id.trim()
        ? f.id.trim()
        : docId;
    if (!slugOrId) continue;

    categoryPaths.push({
      loc: `/category/${encodeURIComponent(slugOrId)}`,
      lastmod: toIsoDate(f.updatedAt) || toIsoDate(docItem.updateTime),
    });
  }

  return { seoConfig, productPaths, categoryPaths };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function generateSitemapXml(requestOrigin?: string): Promise<string> {
  const { seoConfig, productPaths, categoryPaths } = await loadSeoAndCatalog(requestOrigin);
  const origin = seoConfig.canonicalBaseUrl;
  const today = new Date().toISOString().slice(0, 10);

  if (!seoConfig.sitemapEnabled) {
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>\n`;
  }

  const noIndexPaths = new Set(
    (seoConfig.pageOverrides || [])
      .filter((o) => o && o.noIndex === true && typeof o.path === 'string')
      .map((o) => o.path!.trim())
  );

  const staticRoutes = [
    { loc: '/', changefreq: 'daily', priority: '1.0' },
    { loc: '/shop', changefreq: 'daily', priority: '0.9' },
    { loc: '/categories', changefreq: 'weekly', priority: '0.8' },
    { loc: '/track', changefreq: 'monthly', priority: '0.6' },
    { loc: '/about', changefreq: 'monthly', priority: '0.5' },
    { loc: '/contact', changefreq: 'monthly', priority: '0.5' },
    { loc: '/privacy', changefreq: 'yearly', priority: '0.3' },
    { loc: '/terms', changefreq: 'yearly', priority: '0.3' },
    { loc: '/refund', changefreq: 'yearly', priority: '0.3' },
  ];

  const seenUrls = new Set<string>();
  const entries: string[] = [];

  const pushEntry = (pathUrl: string, lastmod: string, changefreq: string, priority: string) => {
    const fullUrl = pathUrl === '/' ? `${origin}/` : `${origin}${pathUrl}`;
    if (seenUrls.has(fullUrl)) return;
    seenUrls.add(fullUrl);
    entries.push(
      `  <url>\n    <loc>${escapeXml(fullUrl)}</loc>\n    <lastmod>${escapeXml(lastmod)}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`
    );
  };

  for (const r of staticRoutes) {
    if (noIndexPaths.has(r.loc)) continue;
    pushEntry(r.loc, today, r.changefreq, r.priority);
  }

  if (seoConfig.includeCategoriesInSitemap) {
    for (const c of categoryPaths) {
      if (noIndexPaths.has(c.loc)) continue;
      pushEntry(c.loc, c.lastmod || today, 'weekly', '0.8');
    }
  }

  if (seoConfig.includeProductsInSitemap) {
    for (const p of productPaths) {
      if (noIndexPaths.has(p.loc)) continue;
      pushEntry(p.loc, p.lastmod || today, 'weekly', '0.8');
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
}

export async function generateRobotsTxt(requestOrigin?: string): Promise<string> {
  const { seoConfig } = await loadSeoAndCatalog(requestOrigin);
  const origin = seoConfig.canonicalBaseUrl;

  if (!seoConfig.robotsAllowIndexing) {
    return `User-agent: *\nDisallow: /\n`;
  }

  const lines = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /admin/',
    'Disallow: /cart',
    'Disallow: /checkout',
    'Disallow: /order-confirmation',
    'Disallow: /account',
    'Disallow: /wishlist',
    'Disallow: /api/',
    '',
  ];
  if (seoConfig.sitemapEnabled) {
    lines.push(`Sitemap: ${origin}/sitemap.xml`);
  }
  return `${lines.join('\n')}\n`;
}
