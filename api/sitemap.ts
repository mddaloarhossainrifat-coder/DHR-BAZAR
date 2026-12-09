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

const PRODUCTION_CANONICAL_ORIGIN = 'https://dhr-bazar.vercel.app';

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
      // Ignore invalid configured URL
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
      // Fallback below
    }
  }

  return PRODUCTION_CANONICAL_ORIGIN;
}

function toIsoDate(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const datePart = raw.trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return datePart;
  const parsed = Date.parse(raw);
  if (!Number.isNaN(parsed)) return new Date(parsed).toISOString().slice(0, 10);
  return undefined;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function fetchJsonSafe(url: string, init?: RequestInit): Promise<any | null> {
  try {
    const res = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(4000),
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

async function buildSitemapXml(requestOrigin?: string): Promise<string> {
  const projectId =
    process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'dhr-bazar';
  const databaseId =
    process.env.FIREBASE_FIRESTORE_DATABASE_ID ||
    process.env.FIRESTORE_DATABASE_ID ||
    process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
    'ai-studio-ca32800d-c241-4ba1-bb45-39347df5d153';
  const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents`;

  const [seoDoc, productDocs, categoryDocs] = await Promise.all([
    fetchJsonSafe(`${base}/settings/seo`),
    runPublicCollectionQuery(base, 'products', 'isPublished', 2000),
    runPublicCollectionQuery(base, 'categories', 'isActive', 1000),
  ]);

  let sitemapEnabled = true;
  let includeProductsInSitemap = true;
  let includeCategoriesInSitemap = true;
  let canonicalBaseUrl = normalizeCanonicalOrigin(undefined, requestOrigin);
  let pageOverrides: SeoPageOverrideLite[] = [];

  if (seoDoc?.fields) {
    const decoded = decodeFields(seoDoc.fields);
    const data = (decoded.data || {}) as Record<string, unknown>;
    if (typeof data.sitemapEnabled === 'boolean') sitemapEnabled = data.sitemapEnabled;
    if (typeof data.includeProductsInSitemap === 'boolean') {
      includeProductsInSitemap = data.includeProductsInSitemap;
    }
    if (typeof data.includeCategoriesInSitemap === 'boolean') {
      includeCategoriesInSitemap = data.includeCategoriesInSitemap;
    }
    canonicalBaseUrl = normalizeCanonicalOrigin(
      typeof data.canonicalBaseUrl === 'string' ? data.canonicalBaseUrl : undefined,
      requestOrigin
    );
    if (Array.isArray(data.pageOverrides)) {
      pageOverrides = data.pageOverrides as SeoPageOverrideLite[];
    }
  }

  if (!sitemapEnabled) {
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>\n';
  }

  const today = new Date().toISOString().slice(0, 10);
  const noIndexPaths = new Set(
    pageOverrides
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
    const fullUrl = pathUrl === '/' ? `${canonicalBaseUrl}/` : `${canonicalBaseUrl}${pathUrl}`;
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

  if (includeCategoriesInSitemap) {
    for (const docItem of categoryDocs) {
      const f = decodeFields(docItem.fields);
      if (f.isActive !== true || f.isDeleted === true || Boolean(f.deletedAt)) continue;
      const docId = typeof docItem.name === 'string' ? docItem.name.split('/').pop() || '' : '';
      const slugOrId =
        typeof f.slug === 'string' && f.slug.trim()
          ? f.slug.trim()
          : typeof f.id === 'string' && f.id.trim()
          ? f.id.trim()
          : docId;
      if (!slugOrId) continue;
      const loc = `/category/${encodeURIComponent(slugOrId)}`;
      if (noIndexPaths.has(loc)) continue;
      pushEntry(loc, toIsoDate(f.updatedAt) || toIsoDate(docItem.updateTime) || today, 'weekly', '0.8');
    }
  }

  if (includeProductsInSitemap) {
    for (const docItem of productDocs) {
      const f = decodeFields(docItem.fields);
      if (f.isPublished !== true || f.isDeleted === true || Boolean(f.deletedAt)) continue;
      const docId = typeof docItem.name === 'string' ? docItem.name.split('/').pop() || '' : '';
      const slugOrId =
        typeof f.slug === 'string' && f.slug.trim()
          ? f.slug.trim()
          : typeof f.id === 'string' && f.id.trim()
          ? f.id.trim()
          : docId;
      if (!slugOrId) continue;
      const loc = `/product/${encodeURIComponent(slugOrId)}`;
      if (noIndexPaths.has(loc)) continue;
      pushEntry(loc, toIsoDate(f.updatedAt) || toIsoDate(docItem.updateTime) || today, 'weekly', '0.8');
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
}

export default async function handler(req: any, res: any) {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).send('Method Not Allowed');
    return;
  }

  try {
    const proto = req.headers?.['x-forwarded-proto'] || 'https';
    const host = req.headers?.host;
    const origin = host ? `${proto}://${host}` : undefined;
    const xml = await buildSitemapXml(origin);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600, stale-while-revalidate=300');
    res.status(200).send(req.method === 'HEAD' ? '' : xml);
  } catch {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res
      .status(500)
      .send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>');
  }
}
