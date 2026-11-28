import { generateSitemapXml } from '../server/seoFeed';

export default async function handler(req: any, res: any) {
  try {
    const proto = req.headers?.['x-forwarded-proto'] || 'https';
    const host = req.headers?.host;
    const origin = host ? `${proto}://${host}` : undefined;
    const xml = await generateSitemapXml(origin);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=300');
    res.status(200).send(xml);
  } catch {
    res.status(500).send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>');
  }
}
