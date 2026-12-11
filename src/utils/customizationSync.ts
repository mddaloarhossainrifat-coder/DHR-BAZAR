import {
  AllSettings,
  BuilderConfig,
  BuilderDesignTokens,
  BuilderSectionBlock,
  HomeSectionConfig,
  VisualDraftOverrides,
} from '../types';
import { DEFAULT_BUILDER_CONFIG, DEFAULT_SECTIONS } from '../data/initialData';

export const SETTINGS_SYNC_CHANNEL = 'dhr_bazar_settings_sync_v1';
export const PUBLISHED_SETTINGS_CACHE_KEY = 'dhr_bazar_published_visual_cache_v1';
const SETTINGS_SYNC_STORAGE_KEY = 'dhr_bazar_settings_sync_ping';

export type CachedPublishedSettingsSubset = Partial<
  Pick<
    AllSettings,
    | 'theme'
    | 'logo'
    | 'website'
    | 'menuDesign'
    | 'interactiveExperience'
    | 'loadingExperience'
    | 'layoutSize'
    | 'builderPublished'
    | 'sections'
    | 'navigation'
    | 'announcement'
    | 'promotions'
    | 'footer'
    | 'animations'
    | 'publishMeta'
  >
>;

export function broadcastCustomizationPublished(meta?: { versionId?: string; publishedAtIso?: string }) {
  const payload = {
    type: 'DHR_SETTINGS_PUBLISHED',
    versionId: meta?.versionId || '',
    publishedAtIso: meta?.publishedAtIso || new Date().toISOString(),
  };
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(SETTINGS_SYNC_CHANNEL);
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // Ignore BroadcastChannel unavailable in restricted environments
  }
  try {
    localStorage.setItem(SETTINGS_SYNC_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore localStorage quota/restriction
  }
}

export function readPublishedSnapshotCache(): Partial<AllSettings> | null {
  try {
    const raw = localStorage.getItem(PUBLISHED_SETTINGS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      v?: number;
      data?: Partial<AllSettings>;
    };
    if (!parsed || parsed.v !== 1 || !parsed.data || typeof parsed.data !== 'object') {
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

export function writePublishedSnapshotCache(settings: Partial<AllSettings>) {
  try {
    const subset: CachedPublishedSettingsSubset = {
      theme: settings.theme,
      logo: settings.logo,
      website: settings.website,
      menuDesign: settings.menuDesign,
      interactiveExperience: settings.interactiveExperience,
      loadingExperience: settings.loadingExperience,
      layoutSize: settings.layoutSize,
      builderPublished: settings.builderPublished,
      sections: settings.sections,
      navigation: settings.navigation,
      announcement: settings.announcement,
      promotions: settings.promotions,
      footer: settings.footer,
      animations: settings.animations,
      publishMeta: settings.publishMeta,
    };
    localStorage.setItem(
      PUBLISHED_SETTINGS_CACHE_KEY,
      JSON.stringify({ v: 1, savedAtIso: new Date().toISOString(), data: subset })
    );
  } catch {
    // Ignore storage restriction
  }
}

/**
 * Bidirectional mapping between core HomeSectionConfig (`settings/sections`)
 * and BuilderSectionBlock[] (`settings/builderPublished` & `settings/builderDraft`).
 */
const SECTION_ID_TO_BUILDER_TYPE: Record<HomeSectionConfig['id'], BuilderSectionBlock['type']> = {
  banners: 'hero',
  categories: 'categories',
  quickDeal: 'quickDeal',
  featured: 'productCollection',
  trustAndReviews: 'reviews',
};

export function syncSectionsToBuilderConfig(
  sections: HomeSectionConfig[],
  baseBuilder?: BuilderConfig
): BuilderConfig {
  const builder = baseBuilder || DEFAULT_BUILDER_CONFIG;
  const sortedHomeSections = [...(sections || DEFAULT_SECTIONS)].sort((a, b) => a.order - b.order);
  const existingBlocks = [...(builder.sections || DEFAULT_BUILDER_CONFIG.sections)];
  const matchedBlockIds = new Set<string>();

  const updatedCoreBlocks: BuilderSectionBlock[] = [];
  sortedHomeSections.forEach((hs) => {
    const targetType = SECTION_ID_TO_BUILDER_TYPE[hs.id];
    let existing = existingBlocks.find(
      (b) =>
        !matchedBlockIds.has(b.id) &&
        (b.type === targetType ||
          (hs.id === 'banners' && b.id === 'sec-hero') ||
          (hs.id === 'quickDeal' && b.id === 'sec-quick-deal') ||
          (hs.id === 'featured' && b.id === 'sec-featured') ||
          (hs.id === 'trustAndReviews' && b.id === 'sec-trust-reviews'))
    );

    if (!existing && hs.id === 'featured') {
      if (!hs.enabled) return;
      existing = {
        id: 'sec-featured',
        type: 'productCollection',
        titleEn: hs.titleEn || 'Featured Collection',
        titleBn: hs.titleBn || 'ফিচার্ড কালেকশন',
        enabled: hs.enabled,
        order: hs.order,
        settings: {
          collectionSource: 'featured',
          itemLimit: 8,
          cardLayout: 'grid',
          customHeadingEn: hs.titleEn || 'Featured Collection',
          customHeadingBn: hs.titleBn || 'ফিচার্ড কালেকশন',
        },
      };
    }

    if (existing) {
      matchedBlockIds.add(existing.id);
      updatedCoreBlocks.push({
        ...existing,
        titleEn: hs.titleEn || existing.titleEn,
        titleBn: hs.titleBn || existing.titleBn,
        enabled: hs.enabled,
        order: hs.order,
        settings: {
          ...(existing.settings || {}),
          ...(hs.id === 'quickDeal' || hs.id === 'featured' || hs.id === 'trustAndReviews'
            ? {
                customHeadingEn: hs.titleEn || existing.settings?.customHeadingEn,
                customHeadingBn: hs.titleBn || existing.settings?.customHeadingBn,
              }
            : {}),
        },
      });
    }
  });

  // Preserve extra builder-only sections (promoBanner, flashSale, newsletter, customBlock, additional collections)
  const extraBlocks = existingBlocks.filter((b) => !matchedBlockIds.has(b.id));
  const combined = [...updatedCoreBlocks, ...extraBlocks]
    .sort((a, b) => a.order - b.order)
    .map((b, idx) => ({ ...b, order: idx + 1 }));

  return {
    ...builder,
    sections: combined,
    updatedAtIso: new Date().toISOString(),
  };
}

export function syncBuilderConfigToSections(
  builder: BuilderConfig,
  currentSections?: HomeSectionConfig[]
): HomeSectionConfig[] {
  const base = [...(currentSections?.length ? currentSections : DEFAULT_SECTIONS)];
  const blocks = [...(builder.sections || [])].sort((a, b) => a.order - b.order);

  const findBlockForHomeId = (id: HomeSectionConfig['id']) => {
    const type = SECTION_ID_TO_BUILDER_TYPE[id];
    return (
      blocks.find((b) => b.type === type) ||
      (id === 'banners' ? blocks.find((b) => b.id === 'sec-hero') : undefined) ||
      (id === 'featured' ? blocks.find((b) => b.id === 'sec-featured') : undefined)
    );
  };

  return base
    .map((sec) => {
      const matched = findBlockForHomeId(sec.id);
      if (!matched) return sec;
      return {
        ...sec,
        titleEn: matched.settings?.customHeadingEn || matched.titleEn || sec.titleEn,
        titleBn: matched.settings?.customHeadingBn || matched.titleBn || sec.titleBn,
        enabled: matched.enabled,
        order: matched.order,
      };
    })
    .sort((a, b) => a.order - b.order);
}

/**
 * Overlays `visualDraft` onto `baseSettings` strictly inside admin preview mode.
 */
export function resolveEffectivePreviewSettings(
  baseSettings: AllSettings,
  visualDraft?: VisualDraftOverrides,
  builderDraft?: BuilderConfig
): AllSettings {
  const vd = visualDraft || {};
  return {
    ...baseSettings,
    logo: vd.logo ? { ...baseSettings.logo, ...vd.logo } : baseSettings.logo,
    website: vd.website ? { ...baseSettings.website, ...vd.website } : baseSettings.website,
    theme: vd.theme ? { ...baseSettings.theme, ...vd.theme } : baseSettings.theme,
    footer: vd.footer ? { ...baseSettings.footer, ...vd.footer } : baseSettings.footer,
    contact: vd.contact ? { ...baseSettings.contact, ...vd.contact } : baseSettings.contact,
    delivery: vd.delivery ? { ...baseSettings.delivery, ...vd.delivery } : baseSettings.delivery,
    language: vd.language ? { ...baseSettings.language, ...vd.language } : baseSettings.language,
    announcement: vd.announcement
      ? { ...baseSettings.announcement!, ...vd.announcement }
      : baseSettings.announcement,
    promotions: vd.promotions
      ? { ...baseSettings.promotions!, ...vd.promotions }
      : baseSettings.promotions,
    sections: Array.isArray(vd.sections) && vd.sections.length > 0 ? vd.sections : baseSettings.sections,
    navigation: vd.navigation ? { ...baseSettings.navigation!, ...vd.navigation } : baseSettings.navigation,
    animations: vd.animations ? { ...baseSettings.animations, ...vd.animations } : baseSettings.animations,
    menuDesign: vd.menuDesign ? { ...baseSettings.menuDesign!, ...vd.menuDesign } : baseSettings.menuDesign,
    interactiveExperience: vd.interactiveExperience
      ? {
          ...baseSettings.interactiveExperience!,
          ...vd.interactiveExperience,
          pageVisibility: {
            ...(baseSettings.interactiveExperience?.pageVisibility || {}),
            ...(vd.interactiveExperience.pageVisibility || {}),
          } as AllSettings['interactiveExperience'] extends infer T
            ? T extends { pageVisibility: infer P }
              ? P
              : never
            : never,
        }
      : baseSettings.interactiveExperience,
    loadingExperience: vd.loadingExperience
      ? {
          ...baseSettings.loadingExperience!,
          ...vd.loadingExperience,
          pageToggles: {
            ...(baseSettings.loadingExperience?.pageToggles || {}),
            ...(vd.loadingExperience.pageToggles || {}),
          } as AllSettings['loadingExperience'] extends infer T
            ? T extends { pageToggles: infer P }
              ? P
              : never
            : never,
        }
      : baseSettings.loadingExperience,
    layoutSize: vd.layoutSize
      ? {
          ...baseSettings.layoutSize!,
          ...vd.layoutSize,
          targets: {
            ...(baseSettings.layoutSize?.targets || {}),
            ...(vd.layoutSize.targets || {}),
          } as AllSettings['layoutSize'] extends infer T
            ? T extends { targets: infer P }
              ? P
              : never
            : never,
        }
      : baseSettings.layoutSize,
    builderDraft: builderDraft || baseSettings.builderDraft,
  };
}

/**
 * Applies BuilderDesignTokens (`fontFamily`, `borderRadius`, `buttonStyle`, `cardShadow`)
 * to CSS custom properties on `:root` so global storefront pages reflect Website Builder styling.
 */
export function applyDesignTokensToRoot(design?: BuilderDesignTokens, isAdminDashboard = false) {
  if (typeof document === 'undefined' || !design) return;
  const root = document.documentElement;
  if (isAdminDashboard) {
    root.removeAttribute('data-dhr-font');
    root.removeAttribute('data-dhr-radius');
    root.removeAttribute('data-dhr-btn');
    root.removeAttribute('data-dhr-shadow');
    return;
  }

  const displayFont =
    design.fontFamily === 'modern'
      ? '"Plus Jakarta Sans", "Hind Siliguri", ui-sans-serif, system-ui, sans-serif'
      : design.fontFamily === 'classic'
      ? 'Georgia, "Noto Serif Bengali", "Times New Roman", serif'
      : '"Playfair Display", "Hind Siliguri", Georgia, serif';

  const bodyFont =
    design.fontFamily === 'classic'
      ? 'Georgia, "Hind Siliguri", serif'
      : '"Plus Jakarta Sans", "Hind Siliguri", ui-sans-serif, system-ui, sans-serif';

  const radiusVal =
    design.borderRadius === 'sharp'
      ? '0.375rem'
      : design.borderRadius === 'pill'
      ? '1.5rem'
      : '0.875rem';

  const shadowVal =
    design.cardShadow === 'none'
      ? 'none'
      : design.cardShadow === 'elevated'
      ? '0 14px 34px rgba(15, 30, 51, 0.11)'
      : '0 4px 16px rgba(15, 30, 51, 0.05)';

  root.style.setProperty('--font-display', displayFont);
  root.style.setProperty('--font-sans', bodyFont);
  root.style.setProperty('--dhr-radius', radiusVal);
  root.style.setProperty('--dhr-card-shadow', shadowVal);
  root.setAttribute('data-dhr-font', design.fontFamily || 'editorial');
  root.setAttribute('data-dhr-radius', design.borderRadius || 'rounded');
  root.setAttribute('data-dhr-btn', design.buttonStyle || 'solid');
  root.setAttribute('data-dhr-shadow', design.cardShadow || 'subtle');
}
