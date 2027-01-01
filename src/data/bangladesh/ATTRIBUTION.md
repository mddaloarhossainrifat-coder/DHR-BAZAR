# Bangladesh Administrative Data Attribution & Coverage

## Primary Sources

1. **nuhil/bangladesh-geocode** (MIT License)
   - Repository: `https://github.com/nuhil/bangladesh-geocode`
   - Copyright (c) 2014 Nuhil Mehdy
   - Used for:
     - All **8 Divisions** (`divisions.json`, BBS codes `BD10`–`BD60`, English + Bangla)
     - All **64 Districts** (`districts.json`, BBS codes, parent `divisionId`, English + Bangla)
     - All **497 Upazilas** (`upazilas.json`, BBS codes, parent `districtId`, English + Bangla)
     - **18 Metropolitan Police Stations / Thanas** extracted from `postcodes.json` (`link_method: "metro_thana"`) for urban areas (17 in Dhaka Metro, 1 in Khulna Metro), explicitly marked `locationType: "thana"` instead of mixing them with rural upazilas
     - All **12 City Corporations** (`cityCorporations.json`, BBS codes, linked to `divisionId` and `districtId`, English + Bangla)
     - All **4,541 Unions** (`public/data/bd-unions.json`, BBS codes, linked to `upazilaId`, English + Bangla) — lazy-loaded on demand
     - All **1,349 Post Offices / Postal Codes** (`postcodes.json`, linked to `divisionId`, `districtId`, and `upazilaId` / `cityCorporationId`)

2. **open-admin-data/bangladesh-administrative-divisions** (CC BY 4.0)
   - Repository: `https://github.com/open-admin-data/bangladesh-administrative-divisions`
   - Cross-validated hierarchy consistency and division/district/upazila counts.

## Coverage Notes & Manual Fallback Policy

| Administrative Level | Status | Notes |
| --- | --- | --- |
| Country | Complete | Bangladesh (preselected by default) |
| Divisions (8) | Complete & Verified | All 8 divisions with EN/BN names & BBS codes |
| Districts (64) | Complete & Verified | All 64 districts mapped to correct division |
| Upazilas (497) | Complete & Verified | Official BBS upazilas mapped to correct district |
| Metropolitan Thanas (18) | Partial (Verified) | Dhaka & Khulna metro thanas extracted from postcode data; other metro police stations can be entered via manual fallback or added in Admin Address Management |
| City Corporations (12) | Complete & Verified | All 12 city corporations mapped to district/division |
| Unions (4,541) | Complete & Verified | Rural Union Parishads lazy-loaded from `/data/bd-unions.json` |
| Municipalities (Paurashava) | Not in bundled open JSON | Supported via manual input field inside the Union / City Corp / Municipality step |
| Wards / Villages / Mauzas / Mohallas / Roads | Not universally available | No authoritative national machine-readable dataset exists in the bundled sources; customers can select verified post offices/localities or type Ward, Village/Area/Mohalla, and House/Road/Street manually |
| Postal Codes (1,349) | Verified | Auto-suggested when a matching Upazila/Thana/Post Office is selected; editable |
