import React, { useEffect } from 'react';
import { useStore } from '../context/StoreContext';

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

export const SeoManager: React.FC = () => {
  const { currentPath, lang, settings, products, categories } = useStore();
  const seo = settings.seo;

  useEffect(() => {
    if (!seo) return;

    const baseOrigin = (seo.canonicalBaseUrl || window.location.origin).replace(/\/+$/, '');
    const storeName = lang === 'bn' ? settings.website.storeNameBn : settings.website.storeNameEn;

    let title = (lang === 'bn' ? seo.siteTitleBn : seo.siteTitleEn) || storeName;
    let description = (lang === 'bn' ? seo.metaDescriptionBn : seo.metaDescriptionEn) || '';
    let ogImage = seo.ogImageUrl || settings.logo.desktopLogoUrl || '';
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

    // Dynamic Product SEO & Schema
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
          ogImage = matchedProduct.images[0];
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
        if (cat.image) ogImage = cat.image;
      }
    } else if (currentPath === '/track') {
      title = `${lang === 'bn' ? 'অর্ডার ট্র্যাকিং' : 'Track Your Order'} — ${storeName}`;
    } else if (currentPath === '/about') {
      title = `${lang === 'bn' ? 'আমাদের সম্পর্কে' : 'About Us'} — ${storeName}`;
    } else if (currentPath === '/contact') {
      title = `${lang === 'bn' ? 'যোগাযোগ করুন' : 'Contact Us'} — ${storeName}`;
    }

    document.title = title;
    const canonicalUrl = `${baseOrigin}${currentPath === '' ? '/' : currentPath}`;

    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow');
    upsertMeta('name', 'google-site-verification', seo.googleVerificationCode?.trim() || '');
    upsertLink('canonical', canonicalUrl);

    upsertMeta('property', 'og:type', matchedProduct ? 'product' : 'website');
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:site_name', storeName);
    if (ogImage) upsertMeta('property', 'og:image', ogImage);

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    if (ogImage) upsertMeta('name', 'twitter:image', ogImage);

    // Schema.org JSON-LD (Organization + WebSite + optional Product)
    const graph: Record<string, unknown>[] = [
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: settings.website.storeNameEn,
        url: baseOrigin,
        email: settings.contact.email,
        telephone: settings.contact.phone,
        address: {
          '@type': 'PostalAddress',
          streetAddress: settings.contact.addressEn,
          addressCountry: 'BD',
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: settings.website.storeNameEn,
        url: baseOrigin,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${baseOrigin}/shop?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    ];

    if (matchedProduct) {
      const price = matchedProduct.discountPrice ?? matchedProduct.price;
      graph.push({
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: matchedProduct.nameEn,
        sku: matchedProduct.sku,
        image: matchedProduct.images,
        description: matchedProduct.descriptionEn.slice(0, 400),
        category: matchedProduct.categoryEn,
        brand: matchedProduct.brand
          ? { '@type': 'Brand', name: matchedProduct.brand }
          : { '@type': 'Brand', name: settings.website.storeNameEn },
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
        aggregateRating:
          matchedProduct.reviewCount > 0
            ? {
                '@type': 'AggregateRating',
                ratingValue: matchedProduct.rating.toFixed(1),
                reviewCount: matchedProduct.reviewCount,
              }
            : undefined,
      });
    }

    let ldScript = document.getElementById('dhr-jsonld-seo') as HTMLScriptElement | null;
    if (!ldScript) {
      ldScript = document.createElement('script');
      ldScript.id = 'dhr-jsonld-seo';
      ldScript.type = 'application/ld+json';
      document.head.appendChild(ldScript);
    }
    // Escape '<' to prevent script injection
    ldScript.textContent = JSON.stringify(graph).replace(/</g, '\\u003c');
  }, [seo, currentPath, lang, settings.website, settings.contact, settings.logo, products, categories]);

  return null;
};
