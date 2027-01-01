import {
  BD_CITY_CORPORATIONS,
  BD_DISTRICTS,
  BD_DIVISIONS,
  BD_POSTCODES,
  BD_UPAZILAS,
  BdUnionRecord,
} from '../data/bangladeshLocations';

export interface BdAddressValidationIssue {
  level: 'division' | 'district' | 'upazila' | 'city_corporation' | 'union' | 'postcode';
  severity: 'error' | 'warning';
  code: string;
  message: string;
}

export interface BdAddressValidationReport {
  checkedAtIso: string;
  counts: {
    divisions: number;
    districts: number;
    upazilas: number;
    metroThanas: number;
    cityCorporations: number;
    unions: number | null;
    postcodes: number;
  };
  chattogramDistricts: string[];
  noakhaliUpazilas: string[];
  dhakaUpazilasAndThanas: { nameEn: string; locationType: 'upazila' | 'thana' }[];
  issues: BdAddressValidationIssue[];
  isValid: boolean;
  incompleteLevels: string[];
}

export function runBdAddressValidation(unions?: BdUnionRecord[] | null): BdAddressValidationReport {
  const issues: BdAddressValidationIssue[] = [];

  if (BD_DIVISIONS.length !== 8) {
    issues.push({
      level: 'division',
      severity: 'error',
      code: 'DIVISION_COUNT_MISMATCH',
      message: `Expected 8 divisions, found ${BD_DIVISIONS.length}.`,
    });
  }
  if (BD_DISTRICTS.length !== 64) {
    issues.push({
      level: 'district',
      severity: 'error',
      code: 'DISTRICT_COUNT_MISMATCH',
      message: `Expected 64 districts, found ${BD_DISTRICTS.length}.`,
    });
  }

  const divIds = new Set<string>();
  for (const d of BD_DIVISIONS) {
    if (divIds.has(d.id)) {
      issues.push({
        level: 'division',
        severity: 'error',
        code: 'DUPLICATE_DIVISION_ID',
        message: `Duplicate division ID: ${d.id}`,
      });
    }
    divIds.add(d.id);
    if (!d.nameEn || !d.nameBn) {
      issues.push({
        level: 'division',
        severity: 'warning',
        code: 'MISSING_DIVISION_LABEL',
        message: `Division ${d.id} missing EN or BN label.`,
      });
    }
  }

  const distIds = new Set<string>();
  const distNameSet = new Set<string>();
  for (const dist of BD_DISTRICTS) {
    if (distIds.has(dist.id)) {
      issues.push({
        level: 'district',
        severity: 'error',
        code: 'DUPLICATE_DISTRICT_ID',
        message: `Duplicate district ID: ${dist.id}`,
      });
    }
    distIds.add(dist.id);
    const nameKey = `${dist.divisionId}:${dist.nameEn.toLowerCase()}`;
    if (distNameSet.has(nameKey)) {
      issues.push({
        level: 'district',
        severity: 'warning',
        code: 'DUPLICATE_DISTRICT_NAME',
        message: `Duplicate district name "${dist.nameEn}" in division ${dist.divisionId}.`,
      });
    }
    distNameSet.add(nameKey);
    if (!dist.divisionId || !divIds.has(dist.divisionId)) {
      issues.push({
        level: 'district',
        severity: 'error',
        code: 'ORPHAN_DISTRICT',
        message: `District ${dist.nameEn} (${dist.id}) has invalid divisionId "${dist.divisionId}".`,
      });
    }
  }

  const upzIds = new Set<string>();
  let upazilaCount = 0;
  let thanaCount = 0;
  for (const u of BD_UPAZILAS) {
    if (u.locationType === 'thana') thanaCount++;
    else upazilaCount++;

    if (upzIds.has(u.id)) {
      issues.push({
        level: 'upazila',
        severity: 'error',
        code: 'DUPLICATE_UPAZILA_ID',
        message: `Duplicate upazila/thana ID: ${u.id}`,
      });
    }
    upzIds.add(u.id);
    if (!u.districtId || !distIds.has(u.districtId)) {
      issues.push({
        level: 'upazila',
        severity: 'error',
        code: 'ORPHAN_UPAZILA',
        message: `Upazila/Thana ${u.nameEn} (${u.id}) has invalid districtId "${u.districtId}".`,
      });
    }
  }

  for (const cc of BD_CITY_CORPORATIONS) {
    if (!divIds.has(cc.divisionId) || !distIds.has(cc.districtId)) {
      issues.push({
        level: 'city_corporation',
        severity: 'error',
        code: 'ORPHAN_CITY_CORP',
        message: `City Corporation ${cc.nameEn} has invalid parent division/district.`,
      });
    }
  }

  if (Array.isArray(unions)) {
    const unionIds = new Set<string>();
    let orphanUnions = 0;
    for (const un of unions) {
      if (unionIds.has(un.id)) {
        issues.push({
          level: 'union',
          severity: 'warning',
          code: 'DUPLICATE_UNION_ID',
          message: `Duplicate union ID: ${un.id}`,
        });
      }
      unionIds.add(un.id);
      if (!un.upazilaId || !upzIds.has(un.upazilaId)) {
        orphanUnions++;
      }
    }
    if (orphanUnions > 0) {
      issues.push({
        level: 'union',
        severity: 'error',
        code: 'ORPHAN_UNIONS',
        message: `${orphanUnions} union records reference missing upazila IDs.`,
      });
    }
  }

  const unlinkedPostcodes = BD_POSTCODES.filter((pc) => !distIds.has(pc.districtId)).length;
  if (unlinkedPostcodes > 0) {
    issues.push({
      level: 'postcode',
      severity: 'error',
      code: 'ORPHAN_POSTCODES',
      message: `${unlinkedPostcodes} postcode records reference missing district IDs.`,
    });
  }

  const chattogramDistricts = BD_DISTRICTS.filter((d) => d.divisionId === 'div-chattogram').map(
    (d) => d.nameEn
  );
  const noakhaliUpazilas = BD_UPAZILAS.filter((u) => u.districtId === 'dist-noakhali').map(
    (u) => u.nameEn
  );
  const dhakaUpazilasAndThanas = BD_UPAZILAS.filter((u) => u.districtId === 'dist-dhaka').map(
    (u) => ({ nameEn: u.nameEn, locationType: u.locationType })
  );

  const hasErrors = issues.some((i) => i.severity === 'error');

  return {
    checkedAtIso: new Date().toISOString(),
    counts: {
      divisions: BD_DIVISIONS.length,
      districts: BD_DISTRICTS.length,
      upazilas: upazilaCount,
      metroThanas: thanaCount,
      cityCorporations: BD_CITY_CORPORATIONS.length,
      unions: Array.isArray(unions) ? unions.length : null,
      postcodes: BD_POSTCODES.length,
    },
    chattogramDistricts,
    noakhaliUpazilas,
    dhakaUpazilasAndThanas,
    issues,
    isValid: !hasErrors,
    incompleteLevels: [
      'Metropolitan police stations outside Dhaka/Khulna (manual entry + Admin Address Management fallback)',
      'Municipalities / Paurashavas (manual input supported at Level 5)',
      'Ward numbers, Villages, Mauzas, Mohallas & Road/Street names (no complete open national DB; searchable post offices + manual entry fallback provided)',
    ],
  };
}
