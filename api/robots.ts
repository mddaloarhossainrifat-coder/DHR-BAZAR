interface FirestoreValue {
  stringValue?: string;
  booleanValue?: boolean;
  mapValue?: { fields?: Record<string, FirestoreValue> };
}

const PRODUCTION_CANONICAL_ORIGIN = 'https://dhr-bazar.vercel.app';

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
      // Ignore invalid URL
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

async function buildRobotsTxt(requestOrigin?: string): Promise<string> {
  const projectId =
    process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'dhr-bazar';
  const databaseId =
    process.env.FIREBASE_FIRESTORE_DATABASE_ID ||
    process.env.FIRESTORE_DATABASE_ID ||
    process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
    'ai-studio-ca32800d-c241-4ba1-bb45-39347df5d153';
  const seoUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/settings/seo`;

  let robotsAllowIndexing = true;
  let sitemapEnabled = true;
  let canonicalBaseUrl = normalizeCanonicalOrigin(undefined, requestOrigin);

  try {
    const res = await fetch(seoUrl, {
      signal: AbortSignal.timeout(3000),
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const doc = (await res.json()) as {
        fields?: { data?: { mapValue?: { fields?: Record<string, FirestoreValue> } } };
      };
      const dataFields = doc?.fields?.data?.mapValue?.fields;
      if (dataFields) {
        if (typeof dataFields.robotsAllowIndexing?.booleanValue === 'boolean') {
          robotsAllowIndexing = dataFields.robotsAllowIndexing.booleanValue;
        }
        if (typeof dataFields.sitemapEnabled?.booleanValue === 'boolean') {
          sitemapEnabled = dataFields.sitemapEnabled.booleanValue;
        }
        if (typeof dataFields.canonicalBaseUrl?.stringValue === 'string') {
          canonicalBaseUrl = normalizeCanonicalOrigin(
            dataFields.canonicalBaseUrl.stringValue,
            requestOrigin
          );
        }
      }
    }
  } catch {
    // Use defaults
  }

  if (!robotsAllowIndexing) {
    return 'User-agent: *\nDisallow: /\n';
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
  if (sitemapEnabled) {
    lines.push(`Sitemap: ${canonicalBaseUrl}/sitemap.xml`);
  }
  return `${lines.join('\n')}\n`;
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
    const txt = await buildRobotsTxt(origin);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600, stale-while-revalidate=300');
    res.status(200).send(req.method === 'HEAD' ? '' : txt);
  } catch {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res
      .status(200)
      .send(
        'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /cart\nDisallow: /checkout\nDisallow: /account\n\nSitemap: https://dhr-bazar.vercel.app/sitemap.xml\n'
      );
  }
}
