import { generateRobotsTxt, generateSitemapXml } from '../server/seoFeed.js';

function resolveSeoType(req: any): 'sitemap' | 'robots' | '' {
  const qType = req.query?.type || req.query?.route;
  if (typeof qType === 'string') {
    const val = qType.trim().toLowerCase();
    if (val === 'sitemap' || val === 'robots') return val;
  }
  const rawUrl = String(req.url || '');
  const pathname = rawUrl.split('?')[0].replace(/\/+$/, '').toLowerCase();
  if (pathname === '/sitemap.xml' || pathname === '/api/sitemap') return 'sitemap';
  if (pathname === '/robots.txt' || pathname === '/api/robots') return 'robots';
  return '';
}

export default async function handler(req: any, res: any) {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).send('Method Not Allowed');
    return;
  }

  const type = resolveSeoType(req);
  const proto = req.headers?.['x-forwarded-proto'] || 'https';
  const host = req.headers?.host;
  const origin = host ? `${proto}://${host}` : undefined;

  if (type === 'robots') {
    try {
      const txt = await generateRobotsTxt(origin);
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
    return;
  }

  if (type === 'sitemap') {
    try {
      const xml = await generateSitemapXml(origin);
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600, stale-while-revalidate=300');
      res.status(200).send(req.method === 'HEAD' ? '' : xml);
    } catch {
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res
        .status(500)
        .send(
          '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>'
        );
    }
    return;
  }

  res.status(404).send('Not Found');
}
