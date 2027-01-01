import divisionsRaw from './bangladesh/divisions.json';
import districtsRaw from './bangladesh/districts.json';
import upazilasRaw from './bangladesh/upazilas.json';
import cityCorpsRaw from './bangladesh/cityCorporations.json';
import postcodesRaw from './bangladesh/postcodes.json';
import { LocationArea, LocationDistrict, LocationDivision, LocationUpazila } from '../types';

export interface BdDivisionRecord {
  id: string;
  bbsCode: string;
  nameEn: string;
  nameBn: string;
  isActive: boolean;
}

export interface BdDistrictRecord {
  id: string;
  divisionId: string;
  bbsCode: string;
  nameEn: string;
  nameBn: string;
  isActive: boolean;
}

export interface BdUpazilaRecord {
  id: string;
  districtId: string;
  cityCorporationId?: string;
  bbsCode: string;
  nameEn: string;
  nameBn: string;
  locationType: 'upazila' | 'thana';
  isActive: boolean;
}

export interface BdCityCorporationRecord {
  id: string;
  divisionId: string;
  districtId: string;
  bbsCode: string;
  nameEn: string;
  nameBn: string;
  isActive: boolean;
}

export interface BdUnionRecord {
  id: string;
  upazilaId: string;
  bbsCode: string;
  nameEn: string;
  nameBn: string;
  isActive: boolean;
}

export interface BdPostcodeRecord {
  id: string;
  divisionId: string;
  districtId: string;
  upazilaId?: string;
  cityCorporationId?: string;
  thanaName: string;
  postOffice: string;
  postcode: string;
  linkMethod: string;
}

export const BD_DIVISIONS: BdDivisionRecord[] = divisionsRaw as BdDivisionRecord[];
export const BD_DISTRICTS: BdDistrictRecord[] = districtsRaw as BdDistrictRecord[];
export const BD_UPAZILAS: BdUpazilaRecord[] = upazilasRaw as BdUpazilaRecord[];
export const BD_CITY_CORPORATIONS: BdCityCorporationRecord[] =
  cityCorpsRaw as BdCityCorporationRecord[];
export const BD_POSTCODES: BdPostcodeRecord[] = postcodesRaw as BdPostcodeRecord[];

// Alternative spelling aliases for accurate EN/BN search matching
export const BD_SPELLING_ALIASES: Record<string, string[]> = {
  chattogram: ['chittagong', 'ctg'],
  cumilla: ['comilla'],
  bogura: ['bogra'],
  jashore: ['jessore'],
  barishal: ['barisal'],
  paltan: ['palton'],
  lalbagh: ['lalbag'],
  sabujbagh: ['sabujbag'],
  senbagh: ['senbag'],
  noakhali: ['noakali', 'maijdee'],
  brahmanbaria: ['bbaria', 'b-baria'],
  coxsbazar: ["cox's bazar", 'coxs bazar', 'cox bazar'],
  narayanganj: ['narayongonj', 'nganj'],
  mymensingh: ['mymensing'],
  netrokona: ['netrakona'],
  jhalokati: ['jhalakathi', 'jhalokathi'],
  chapainawabganj: ['nawabganj', 'chapai'],
  savar: ['ashulia', 'nabinagar', 'hemayetpur', 'baipail'],
};

export function normalizeBdSearchText(value: string): string {
  return (value || '')
    .toLowerCase()
    .replace(/['’`\-_,.()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesBdLocationQuery(
  item: { nameEn: string; nameBn: string; extra?: string },
  rawQuery: string
): boolean {
  const q = normalizeBdSearchText(rawQuery);
  if (!q) return true;
  const enNorm = normalizeBdSearchText(item.nameEn);
  const bnNorm = normalizeBdSearchText(item.nameBn);
  const extraNorm = item.extra ? normalizeBdSearchText(item.extra) : '';
  if (enNorm.includes(q) || bnNorm.includes(q) || (extraNorm && extraNorm.includes(q))) {
    return true;
  }
  const aliasKey = enNorm.replace(/\s+/g, '');
  const aliases = BD_SPELLING_ALIASES[aliasKey] || BD_SPELLING_ALIASES[enNorm] || [];
  if (aliases.some((alias) => normalizeBdSearchText(alias).includes(q) || q.includes(normalizeBdSearchText(alias)))) {
    return true;
  }
  // Check any alias entry where value contains enNorm
  for (const [canonical, list] of Object.entries(BD_SPELLING_ALIASES)) {
    if (enNorm.includes(canonical) && list.some((a) => normalizeBdSearchText(a).includes(q))) {
      return true;
    }
  }
  return false;
}

// Preserved curated quick-pick localities for popular urban hubs (backward compatibility with existing checkout drafts)
const CURATED_POPULAR_AREAS: Record<string, LocationArea[]> = {
  'upz-savar': [
    { id: 'ar-nabinagar', nameEn: 'Nabinagar', nameBn: 'নবীনগর', isActive: true },
    { id: 'ar-ashulia', nameEn: 'Ashulia', nameBn: 'আশুলিয়া', isActive: true },
    { id: 'ar-savar-bazar', nameEn: 'Savar Bazar Bus Stand', nameBn: 'সাভার বাজার বাসস্ট্যান্ড', isActive: true },
    { id: 'ar-hemayetpur', nameEn: 'Hemayetpur', nameBn: 'হেমায়েতপুর', isActive: true },
    { id: 'ar-baipail', nameEn: 'Baipail', nameBn: 'বাইপাইল', isActive: true },
    { id: 'ar-zirani', nameEn: 'Zirani Bazar', nameBn: 'জিরানী বাজার', isActive: true },
  ],
  'thana-dhanmondi': [
    { id: 'ar-dhan-27', nameEn: 'Dhanmondi 27 / 15', nameBn: 'ধানমন্ডি ২৭ / ১৫', isActive: true },
    { id: 'ar-jigatala', nameEn: 'Jigatala', nameBn: 'জিগাতলা', isActive: true },
    { id: 'ar-kalabagan', nameEn: 'Kalabagan', nameBn: 'কলাবাগান', isActive: true },
    { id: 'ar-shankar', nameEn: 'Shankar', nameBn: 'শংকর', isActive: true },
  ],
  'thana-gulshan': [
    { id: 'ar-gulshan-1', nameEn: 'Gulshan 1', nameBn: 'গুলশান ১', isActive: true },
    { id: 'ar-gulshan-2', nameEn: 'Gulshan 2', nameBn: 'গুলশান ২', isActive: true },
    { id: 'ar-banani', nameEn: 'Banani', nameBn: 'বনানী', isActive: true },
    { id: 'ar-baridhara', nameEn: 'Baridhara', nameBn: 'বারিধারা', isActive: true },
  ],
  'thana-uttara': [
    { id: 'ar-utt-1-7', nameEn: 'Sector 1 - 7', nameBn: 'সেক্টর ১ - ৭', isActive: true },
    { id: 'ar-utt-8-14', nameEn: 'Sector 8 - 14', nameBn: 'সেক্টর ৮ - ১৪', isActive: true },
    { id: 'ar-diabari', nameEn: 'Diabari', nameBn: 'দিয়াবাড়ি', isActive: true },
    { id: 'ar-airport', nameEn: 'Airport / Kawlar', nameBn: 'এয়ারপোর্ট / কাওলার', isActive: true },
  ],
  'thana-mirpur': [
    { id: 'ar-mirpur-1', nameEn: 'Mirpur 1', nameBn: 'মিরপুর ১', isActive: true },
    { id: 'ar-mirpur-10', nameEn: 'Mirpur 10', nameBn: 'মিরপুর ১০', isActive: true },
    { id: 'ar-mirpur-12', nameEn: 'Mirpur 12 / Pallabi', nameBn: 'মিরপুর ১২ / পল্লবী', isActive: true },
    { id: 'ar-kazipara', nameEn: 'Kazipara / Shewrapara', nameBn: 'কাজীপাড়া / শেওড়াপাড়া', isActive: true },
  ],
  'thana-mohammadpur': [
    { id: 'ar-lalmatia', nameEn: 'Lalmatia', nameBn: 'লালমাটিয়া', isActive: true },
    { id: 'ar-bosila', nameEn: 'Bosila', nameBn: 'বছিলা', isActive: true },
    { id: 'ar-adabor', nameEn: 'Adabor', nameBn: 'আদাবর', isActive: true },
  ],
  'thana-motijheel': [
    { id: 'ar-motijheel', nameEn: 'Motijheel Commercial Area', nameBn: 'মতিঝিল বাণিজ্যিক এলাকা', isActive: true },
    { id: 'ar-paltan', nameEn: 'Paltan / Kakrail', nameBn: 'পল্টন / কাকরাইল', isActive: true },
  ],
};

// Build fast lookup maps once at module init
const postcodesByUpazila = new Map<string, BdPostcodeRecord[]>();
const postcodesByDistrict = new Map<string, BdPostcodeRecord[]>();
for (const pc of BD_POSTCODES) {
  if (pc.upazilaId) {
    const arr = postcodesByUpazila.get(pc.upazilaId) || [];
    arr.push(pc);
    postcodesByUpazila.set(pc.upazilaId, arr);
  }
  if (pc.districtId) {
    const arr = postcodesByDistrict.get(pc.districtId) || [];
    arr.push(pc);
    postcodesByDistrict.set(pc.districtId, arr);
  }
}

export function getPostcodesForUpazila(upazilaId: string): BdPostcodeRecord[] {
  return postcodesByUpazila.get(upazilaId) || [];
}

export function getPostcodesForDistrict(districtId: string): BdPostcodeRecord[] {
  return postcodesByDistrict.get(districtId) || [];
}

export function getCityCorporationsForDistrict(districtId: string): BdCityCorporationRecord[] {
  return BD_CITY_CORPORATIONS.filter((cc) => cc.districtId === districtId && cc.isActive);
}

// Lazy-load verified 4,541 unions dataset from /data/bd-unions.json
let unionsPromise: Promise<BdUnionRecord[]> | null = null;
let unionsCache: BdUnionRecord[] | null = null;

export function loadAllBdUnions(): Promise<BdUnionRecord[]> {
  if (unionsCache) return Promise.resolve(unionsCache);
  if (unionsPromise) return unionsPromise;
  unionsPromise = fetch('/data/bd-unions.json')
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as BdUnionRecord[];
      unionsCache = Array.isArray(data) ? data : [];
      return unionsCache;
    })
    .catch((err) => {
      console.warn('Could not load verified Bangladesh unions JSON:', err);
      unionsPromise = null;
      return [];
    });
  return unionsPromise;
}

export async function getUnionsForUpazila(upazilaId: string): Promise<BdUnionRecord[]> {
  if (!upazilaId) return [];
  const all = await loadAllBdUnions();
  return all.filter((u) => u.upazilaId === upazilaId && u.isActive);
}

// Build complete verified 8-division / 64-district / 515 upazila+thana tree
export function buildCompleteBangladeshLocations(): LocationDivision[] {
  const upazilasByDistrict = new Map<string, LocationUpazila[]>();

  for (const u of BD_UPAZILAS) {
    const curated = CURATED_POPULAR_AREAS[u.id] || [];
    const postOffices = (postcodesByUpazila.get(u.id) || []).map((pc) => ({
      id: `ar-${pc.id}`,
      nameEn: `${pc.postOffice}${pc.postcode ? ` (${pc.postcode})` : ''}`,
      nameBn: `${pc.postOffice}${pc.postcode ? ` (${pc.postcode})` : ''}`,
      isActive: true,
    }));

    // Merge curated popular areas + verified post offices (deduped by lowercased nameEn)
    const seen = new Set<string>();
    const mergedAreas: LocationArea[] = [];
    for (const a of [...curated, ...postOffices]) {
      const k = normalizeBdSearchText(a.nameEn);
      if (k && !seen.has(k)) {
        seen.add(k);
        mergedAreas.push(a);
      }
    }

    const upzNode: LocationUpazila = {
      id: u.id,
      nameEn: u.nameEn,
      nameBn: u.nameBn,
      isActive: u.isActive,
      locationType: u.locationType,
      cityCorporationId: u.cityCorporationId,
      bbsCode: u.bbsCode,
      areas: mergedAreas,
    };

    const list = upazilasByDistrict.get(u.districtId) || [];
    list.push(upzNode);
    upazilasByDistrict.set(u.districtId, list);
  }

  const districtsByDivision = new Map<string, LocationDistrict[]>();
  for (const d of BD_DISTRICTS) {
    const upzs = (upazilasByDistrict.get(d.id) || []).sort((a, b) => {
      // Show upazilas & metro thanas cleanly sorted by name
      return a.nameEn.localeCompare(b.nameEn);
    });
    const distNode: LocationDistrict = {
      id: d.id,
      nameEn: d.nameEn,
      nameBn: d.nameBn,
      isActive: d.isActive,
      bbsCode: d.bbsCode,
      upazilas: upzs,
    };
    const list = districtsByDivision.get(d.divisionId) || [];
    list.push(distNode);
    districtsByDivision.set(d.divisionId, list);
  }

  return BD_DIVISIONS.map((div) => ({
    id: div.id,
    nameEn: div.nameEn,
    nameBn: div.nameBn,
    isActive: div.isActive,
    bbsCode: div.bbsCode,
    districts: (districtsByDivision.get(div.id) || []).sort((a, b) =>
      a.nameEn.localeCompare(b.nameEn)
    ),
  }));
}

export const BANGLADESH_DIVISIONS: LocationDivision[] = buildCompleteBangladeshLocations();

/**
 * Merges Firestore admin overrides (division active flags & admin-added custom localities)
 * ON TOP OF the complete verified 8-division / 64-district / 497-upazila + 18-thana dataset.
 * This guarantees legacy/partial Firestore seeds (e.g. only 19 districts) can NEVER hide
 * verified districts like Noakhali or any of the 64 districts!
 */
export function mergeLocationsWithFirestoreOverrides(
  fsLocations: LocationDivision[]
): LocationDivision[] {
  if (!Array.isArray(fsLocations) || fsLocations.length === 0) {
    return BANGLADESH_DIVISIONS;
  }

  const fsDivMap = new Map<string, LocationDivision>();
  for (const div of fsLocations) {
    fsDivMap.set(div.id, div);
  }

  return BANGLADESH_DIVISIONS.map((baseDiv) => {
    const fsDiv = fsDivMap.get(baseDiv.id);
    if (!fsDiv) return baseDiv;

    const fsDistMap = new Map<string, LocationDistrict>();
    for (const dist of fsDiv.districts || []) {
      fsDistMap.set(dist.id, dist);
    }

    const mergedDistricts = baseDiv.districts.map((baseDist) => {
      const fsDist = fsDistMap.get(baseDist.id);
      if (!fsDist) return baseDist;

      const fsUpzMap = new Map<string, LocationUpazila>();
      for (const upz of fsDist.upazilas || []) {
        fsUpzMap.set(upz.id, upz);
      }

      const mergedUpazilas = baseDist.upazilas.map((baseUpz) => {
        const fsUpz = fsUpzMap.get(baseUpz.id);
        if (!fsUpz) return baseUpz;

        const existingAreaIds = new Set(baseUpz.areas.map((a) => a.id));
        const customAreas = (fsUpz.areas || []).filter(
          (a) => a?.id && !existingAreaIds.has(a.id)
        );
        return {
          ...baseUpz,
          isActive: typeof fsUpz.isActive === 'boolean' ? fsUpz.isActive : baseUpz.isActive,
          areas: [...customAreas, ...baseUpz.areas],
        };
      });

      // Preserve any admin-created custom upazila not in base dataset
      const baseUpzIds = new Set(baseDist.upazilas.map((u) => u.id));
      const customUpzs = (fsDist.upazilas || []).filter((u) => u?.id && !baseUpzIds.has(u.id));

      return {
        ...baseDist,
        isActive: typeof fsDist.isActive === 'boolean' ? fsDist.isActive : baseDist.isActive,
        upazilas: [...mergedUpazilas, ...customUpzs],
      };
    });

    return {
      ...baseDiv,
      isActive: typeof fsDiv.isActive === 'boolean' ? fsDiv.isActive : baseDiv.isActive,
      districts: mergedDistricts,
    };
  });
}

// Keep legacy helper for building compact Firestore override doc when admin edits a division
export function buildCompactDivisionOverride(div: LocationDivision): LocationDivision {
  // Store only divisions/districts/upazilas that contain custom/non-postcode areas, OR store minimal active flag
  // to stay well under Firestore's 1MB document limit and `districts.size() <= 40` rule!
  return {
    id: div.id,
    nameEn: div.nameEn,
    nameBn: div.nameBn,
    isActive: div.isActive,
    districts: div.districts
      .map((dist) => ({
        id: dist.id,
        nameEn: dist.nameEn,
        nameBn: dist.nameBn,
        isActive: dist.isActive,
        upazilas: dist.upazilas
          .map((upz) => ({
            id: upz.id,
            nameEn: upz.nameEn,
            nameBn: upz.nameBn,
            isActive: upz.isActive,
            areas: upz.areas.filter((a) => !a.id.startsWith('ar-pc-')),
          }))
          .filter((u) => u.areas.length > 0 || !u.isActive),
      }))
      .filter((d) => d.upazilas.length > 0 || !d.isActive),
  };
}
