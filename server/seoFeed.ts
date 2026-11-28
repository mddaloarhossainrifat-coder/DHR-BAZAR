import fs from 'node:fs';
import path from 'node:path';

interface FirestoreValue {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  mapValue?: { fields?: Record<string, FirestoreValue> };
  arrayValue?: { values?: FirestoreValue[] };
}

interface SeoFeedConfig {
  sitemapEnabled: boolean;
  includeProductsInSitemap: boolean;
  includeCategoriesInSitemap: boolean;
  robotsAllowIndexing: boolean;
  canonicalBaseUrl: string;
}

const DEFAULT_SEO_FEED: SeoFeedConfig = {
  sitemapEnabled: true,
  includeProductsInSitemap: true,
  includeCategoriesInSitemap: true,
  robotsAllowIndexing: true,
  canonicalBaseUrl: 'https://dhr-bazar.vercel.app',
};

function getFirebaseIds(): { projectId: string; databaseId: string } {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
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
    projectId: process.env.FIREBASE_PROJECT_ID || 'dhr-bazar',
    databaseId: process.env.FIRESTORE_DATABASE_ID || 'ai-studio-ca32800d-c241-4ba1-bb45-39347df5d153',
  };
}

function decodeValue(val?: FirestoreValue): unknown {
  if (!val) return undefined;
  if (val.stringValue !== undefined) return val.stringValue;
  if (val.booleanValue !== undefined) return val.booleanValue;
  if (val.integerValue !== undefined) return Number(val.integerValue);
  if (val.doubleValue !== undefined) return val.doubleValue;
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

async function fetchJsonSafe(url: string): Promise<any | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(2500),
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function loadSeoAndCatalog(requestOrigin?: string) {
  const { projectId, databaseId } = getFirebaseIds();
  const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents`;

  const [seoDoc, productsRes, categoriesRes] = await Promise.all([
    fetchJsonSafe(`${base}/settings/seo`),
    fetchJsonSafe(`${base}/products?pageSize=200`),
    fetchJsonSafe(`${base}/categories?pageSize=100`),
  ]);

  let seoConfig = { ...DEFAULT_SEO_FEED };
  if (seoDoc?.fields) {
    const decoded = decodeFields(seoDoc.fields);
    const data = (decoded.data || {}) as Partial<SeoFeedConfig>;
    seoConfig = {
      sitemapEnabled: data.sitemapEnabled ?? DEFAULT_SEO_FEED.sitemapEnabled,
      includeProductsInSitemap: data.includeProductsInSitemap ?? DEFAULT_SEO_FEED.includeProductsInSitemap,
      includeCategoriesInSitemap: data.includeCategoriesInSitemap ?? DEFAULT_SEO_FEED.includeCategoriesInSitemap,
      robotsAllowIndexing: data.robotsAllowIndexing ?? DEFAULT_SEO_FEED.robotsAllowIndexing,
      canonicalBaseUrl:
        (typeof data.canonicalBaseUrl === 'string' && data.canonicalBaseUrl.trim()) ||
        requestOrigin ||
        DEFAULT_SEO_FEED.canonicalBaseUrl,
    };
  } else if (requestOrigin) {
    seoConfig.canonicalBaseUrl = requestOrigin;
  }

  seoConfig.canonicalBaseUrl = seoConfig.canonicalBaseUrl.replace(/\/+$/, '');

  const productPaths: { loc: string; lastmod?: string }[] = [];
  if (Array.isArray(productsRes?.documents)) {
    for (const docItem of productsRes.documents) {
      const f = decodeFields(docItem.fields);
      if (f.isPublished !== false) {
        const slugOrId =
          typeof f.slug === 'string' && f.slug.trim()
            ? f.slug.trim()
            : typeof f.id === 'string'
            ? f.id
            : '';
        if (slugOrId) {
          productPaths.push({
            loc: `/product/${encodeURIComponent(slugOrId)}`,
            lastmod: typeof docItem.updateTime === 'string' ? docItem.updateTime.slice(0, 10) : undefined,
          });
        }
      }
    }
  }

  const categoryPaths: { loc: string; lastmod?: string }[] = [];
  if (Array.isArray(categoriesRes?.documents)) {
    for (const docItem of categoriesRes.documents) {
      const f = decodeFields(docItem.fields);
      if (f.isActive !== false && typeof f.slug === 'string' && f.slug.trim()) {
        categoryPaths.push({
          loc: `/category/${encodeURIComponent(f.slug.trim())}`,
          lastmod: typeof docItem.updateTime === 'string' ? docItem.updateTime.slice(0, 10) : undefined,
        });
      }
    }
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

  const entries: string[] = [];
  for (const r of staticRoutes) {
    entries.push(
      `  <url>\n    <loc>${escapeXml(`${origin}${r.loc}`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${r.changefreq}</changefreq>\n    <priority>${r.priority}</priority>\n  </url>`
    );
  }

  if (seoConfig.includeCategoriesInSitemap) {
    for (const c of categoryPaths) {
      entries.push(
        `  <url>\n    <loc>${escapeXml(`${origin}${c.loc}`)}</loc>\n    <lastmod>${c.lastmod || today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`
      );
    }
  }

  if (seoConfig.includeProductsInSitemap) {
    for (const p of productPaths) {
      entries.push(
        `  <url>\n    <loc>${escapeXml(`${origin}${p.loc}`)}</loc>\n    <lastmod>${p.lastmod || today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`
      );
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
    'Disallow: /checkout',
    'Disallow: /order-confirmation',
    'Disallow: /api/',
    '',
  ];
  if (seoConfig.sitemapEnabled) {
    lines.push(`Sitemap: ${origin}/sitemap.xml`);
  }
  return `${lines.join('\n')}\n`;
}
