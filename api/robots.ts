import { generateRobotsTxt } from '../server/seoFeed';

export default async function handler(req: any, res: any) {
  try {
    const proto = req.headers?.['x-forwarded-proto'] || 'https';
    const host = req.headers?.host;
    const origin = host ? `${proto}://${host}` : undefined;
    const txt = await generateRobotsTxt(origin);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=300');
    res.status(200).send(txt);
  } catch {
    res.status(200).send('User-agent: *\nAllow: /\nDisallow: /admin\n');
  }
}
