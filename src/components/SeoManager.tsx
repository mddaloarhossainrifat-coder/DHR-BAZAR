import React, { useEffect } from 'react';
import { useStore } from '../context/StoreContext';

const LEGACY_HOMEPAGE_EN_TITLES = new Set([
  'DHR Bazar — Modern Bangladeshi Online Store & Lifestyle Catalog',
  'DHR Bazar — Online Shopping in Bangladesh | Cash on Delivery',
]);

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!content) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = content;
}

function upsertLink(rel: string, href: string) {
  let el = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!href) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    document.head.appendChild(el);
  }
  el.href = href;
}

function toAbsoluteUrl(urlOrPath: string, baseOrigin: string): string {
  const trimmed = urlOrPath.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return `${baseOrigin}${trimmed}`;
  return `${baseOrigin}/${trimmed}`;
}

export const SeoManager: React.FC = () => {
  const { currentPath, lang, settings, products, categories } = useStore();
  const seo = settings.seo;

  useEffect(() => {
    if (!seo) return;

    const baseOrigin = (seo.canonicalBaseUrl || 'https://dhr-bazar.vercel.app').replace(/\/+$/, '');
    const brandNameEn = (settings.website.storeNameEn || 'DHR Bazar').trim() || 'DHR Bazar';
    const storeName = lang === 'bn' ? settings.website.storeNameBn || brandNameEn : brandNameEn;

    let title =
      (lang === 'bn' ? seo.siteTitleBn : seo.siteTitleEn) ||
      'DHR Bazar | Modern Bangladeshi Online Store';
    let description = (lang === 'bn' ? seo.metaDescriptionBn : seo.metaDescriptionEn) || '';
    const rawOgCandidate =
      seo.ogImageUrl?.trim() ||
      settings.logo.desktopLogoUrl?.trim() ||
      '/brand/dhr-bazar-og.png';
    let ogImage = toAbsoluteUrl(rawOgCandidate, baseOrigin);

    let noIndex =
      !seo.robotsAllowIndexing ||
      currentPath.startsWith('/admin') ||
      currentPath === '/cart' ||
      currentPath === '/checkout' ||
      currentPath === '/order-confirmation' ||
      currentPath === '/account' ||
      currentPath === '/wishlist';

    // Page-specific overrides
    const override = (seo.pageOverrides || []).find((o) => o.path === currentPath);
    if (override) {
      title = (lang === 'bn' ? override.titleBn : override.titleEn) || title;
      description = (lang === 'bn' ? override.descriptionBn : override.descriptionEn) || description;
      if (override.noIndex) noIndex = true;
    }

    // Upgrade legacy starter placeholder titles on `/` to official branded title
    if (currentPath === '/' && lang === 'en' && LEGACY_HOMEPAGE_EN_TITLES.has(title.trim())) {
      title = 'DHR Bazar | Modern Bangladeshi Online Store';
    }

    // Dynamic Product / Category SEO & Schema
    let matchedProduct = null;
    if (currentPath.startsWith('/product/')) {
      const slugOrId = decodeURIComponent(currentPath.replace('/product/', ''));
      matchedProduct = products.find((p) => p.id === slugOrId || p.slug === slugOrId) || null;
      if (matchedProduct) {
        const pName = lang === 'bn' ? matchedProduct.nameBn : matchedProduct.nameEn;
        title = matchedProduct.seoTitle || `${pName} — ${storeName}`;
        description =
          matchedProduct.seoDescription ||
          (lang === 'bn'
            ? matchedProduct.shortDescriptionBn || matchedProduct.descriptionBn
            : matchedProduct.shortDescriptionEn || matchedProduct.descriptionEn
          ).slice(0, 160);
        if (matchedProduct.images[0]) {
          ogImage = toAbsoluteUrl(matchedProduct.images[0], baseOrigin);
        }
      }
    } else if (currentPath.startsWith('/category/')) {
      const catSlug = decodeURIComponent(currentPath.replace('/category/', ''));
      const cat = categories.find((c) => c.slug === catSlug || c.id === catSlug);
      if (cat) {
        const cName = lang === 'bn' ? cat.nameBn : cat.nameEn;
        title = `${cName} — ${storeName}`;
        description =
          (lang === 'bn' ? cat.descriptionBn : cat.descriptionEn) ||
          `Browse ${cat.nameEn} products with Cash on Delivery across Bangladesh on ${storeName}.`;
        if (cat.image) ogImage = toAbsoluteUrl(cat.image, baseOrigin);
      }
    } else if (currentPath === '/track') {
      title = `${lang === 'bn' ? 'অর্ডার ট্র্যাকিং' : 'Track Your Order'} — ${storeName}`;
    } else if (currentPath === '/about') {
      title = `${lang === 'bn' ? 'আমাদের সম্পর্কে' : 'About Us'} — ${storeName}`;
    } else if (currentPath === '/contact') {
      title = `${lang === 'bn' ? 'যোগাযোগ করুন' : 'Contact Us'} — ${storeName}`;
    }

    document.title = title;
    const normalizedPath = currentPath === '' || currentPath === '/' ? '/' : currentPath;
    const canonicalUrl = `${baseOrigin}${normalizedPath}`;
    const orgLogoUrl = toAbsoluteUrl(
      settings.logo.desktopLogoUrl?.trim() || '/brand/dhr-bazar-logo.png',
      baseOrigin
    );

    upsertMeta('name', 'application-name', brandNameEn);
    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow');

    // Only overwrite Google Search Console meta tag if admin provides an explicit token; preserve index.html tag otherwise
    if (seo.googleVerificationCode?.trim()) {
      upsertMeta('name', 'google-site-verification', seo.googleVerificationCode.trim());
    }

    upsertLink('canonical', canonicalUrl);

    upsertMeta('property', 'og:type', matchedProduct ? 'product' : 'website');
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:site_name', brandNameEn);
    if (ogImage) upsertMeta('property', 'og:image', ogImage);

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    if (ogImage) upsertMeta('name', 'twitter:image', ogImage);

    // Schema.org JSON-LD (Single unified @graph: WebSite + Organization + optional Product)
    const graphNodes: Record<string, unknown>[] = [
      {
        '@type': 'WebSite',
        '@id': `${baseOrigin}/#website`,
        name: brandNameEn,
        alternateName: `${brandNameEn} Online Store`,
        url: `${baseOrigin}/`,
        publisher: {
          '@id': `${baseOrigin}/#organization`,
        },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${baseOrigin}/shop?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'Organization',
        '@id': `${baseOrigin}/#organization`,
        name: brandNameEn,
        url: `${baseOrigin}/`,
        logo: {
          '@type': 'ImageObject',
          url: orgLogoUrl,
        },
        email: settings.contact.email,
        telephone: settings.contact.phone,
        address: {
          '@type': 'PostalAddress',
          streetAddress: settings.contact.addressEn,
          addressCountry: 'BD',
        },
      },
    ];

    if (matchedProduct) {
      const price = matchedProduct.discountPrice ?? matchedProduct.price;
      graphNodes.push({
        '@type': 'Product',
        name: matchedProduct.nameEn,
        sku: matchedProduct.sku,
        image: matchedProduct.images.map((img) => toAbsoluteUrl(img, baseOrigin)),
        description: matchedProduct.descriptionEn.slice(0, 400),
        category: matchedProduct.categoryEn,
        brand: matchedProduct.brand
          ? { '@type': 'Brand', name: matchedProduct.brand }
          : { '@type': 'Brand', name: brandNameEn },
        offers: {
          '@type': 'Offer',
          url: canonicalUrl,
          priceCurrency: 'BDT',
          price: String(price),
          availability:
            matchedProduct.totalStock > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
        },
        ...(matchedProduct.reviewCount > 0
          ? {
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: matchedProduct.rating.toFixed(1),
                reviewCount: matchedProduct.reviewCount,
              },
            }
          : {}),
      });
    }

    // Deduplicate any stray ld+json nodes, keeping #dhr-jsonld-seo as single source of truth
    document.head
      .querySelectorAll('script[type="application/ld+json"]:not(#dhr-jsonld-seo)')
      .forEach((node) => node.remove());

    let ldScript = document.getElementById('dhr-jsonld-seo') as HTMLScriptElement | null;
    if (!ldScript) {
      ldScript = document.createElement('script');
      ldScript.id = 'dhr-jsonld-seo';
      ldScript.type = 'application/ld+json';
      document.head.appendChild(ldScript);
    }

    const payload = {
      '@context': 'https://schema.org',
      '@graph': graphNodes,
    };
    ldScript.textContent = JSON.stringify(payload).replace(/</g, '\\u003c');
  }, [seo, currentPath, lang, settings.website, settings.contact, settings.logo, products, categories]);

  return null;
};
