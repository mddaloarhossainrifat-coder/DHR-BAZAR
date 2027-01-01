import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  MapPin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Language, LocationDivision } from '../../types';
import {
  BD_CITY_CORPORATIONS,
  BD_POSTCODES,
  BdUnionRecord,
  getCityCorporationsForDistrict,
  getPostcodesForUpazila,
  loadAllBdUnions,
  matchesBdLocationQuery,
} from '../../data/bangladeshLocations';
import { runBdAddressValidation } from '../../utils/bdAddressValidator';

interface AdminAddressManagementPanelProps {
  lang: Language;
  locations: LocationDivision[];
  onSaveDivision: (division: LocationDivision) => Promise<void> | void;
}

export const AdminAddressManagementPanel: React.FC<AdminAddressManagementPanelProps> = ({
  lang,
  locations,
  onSaveDivision,
}) => {
  const [unions, setUnions] = useState<BdUnionRecord[] | null>(null);
  const [loadingUnions, setLoadingUnions] = useState(true);
  const [selectedDivId, setSelectedDivId] = useState('div-chattogram');
  const [selectedDistId, setSelectedDistId] = useState('dist-noakhali');
  const [selectedUpzId, setSelectedUpzId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [newAreaEn, setNewAreaEn] = useState('');
  const [newAreaBn, setNewAreaBn] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    loadAllBdUnions()
      .then((list) => {
        if (active) setUnions(list);
      })
      .finally(() => {
        if (active) setLoadingUnions(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const report = useMemo(() => runBdAddressValidation(unions), [unions]);

  const selectedDivision = useMemo(
    () => locations.find((d) => d.id === selectedDivId) || locations[0],
    [locations, selectedDivId]
  );

  const filteredDistricts = useMemo(() => {
    const list = selectedDivision?.districts || [];
    if (!searchQuery.trim()) return list;
    return list.filter((d) => matchesBdLocationQuery({ nameEn: d.nameEn, nameBn: d.nameBn }, searchQuery));
  }, [selectedDivision, searchQuery]);

  const selectedDistrict = useMemo(
    () => selectedDivision?.districts.find((d) => d.id === selectedDistId) || selectedDivision?.districts[0],
    [selectedDivision, selectedDistId]
  );

  const districtCityCorps = useMemo(
    () => (selectedDistrict ? getCityCorporationsForDistrict(selectedDistrict.id) : []),
    [selectedDistrict]
  );

  const selectedUpazila = useMemo(
    () => selectedDistrict?.upazilas.find((u) => u.id === selectedUpzId) || selectedDistrict?.upazilas[0],
    [selectedDistrict, selectedUpzId]
  );

  const upazilaUnions = useMemo(() => {
    if (!unions || !selectedUpazila) return [];
    return unions.filter((u) => u.upazilaId === selectedUpazila.id);
  }, [unions, selectedUpazila]);

  const upazilaPostcodes = useMemo(
    () => (selectedUpazila ? getPostcodesForUpazila(selectedUpazila.id) : []),
    [selectedUpazila]
  );

  const handleToggleDivisionActive = async (div: LocationDivision) => {
    setSaving(true);
    try {
      await onSaveDivision({ ...div, isActive: !div.isActive });
    } finally {
      setSaving(false);
    }
  };

  const handleAddCustomArea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDivision || !selectedDistrict || !selectedUpazila || !newAreaEn.trim()) return;
    setSaving(true);
    try {
      const areaId = `ar-custom-${Date.now()}`;
      const nextArea = {
        id: areaId,
        nameEn: newAreaEn.trim(),
        nameBn: (newAreaBn.trim() || newAreaEn.trim()),
        isActive: true,
      };
      const updatedDiv: LocationDivision = {
        ...selectedDivision,
        districts: selectedDivision.districts.map((dist) =>
          dist.id !== selectedDistrict.id
            ? dist
            : {
                ...dist,
                upazilas: dist.upazilas.map((upz) =>
                  upz.id !== selectedUpazila.id
                    ? upz
                    : { ...upz, areas: [...upz.areas, nextArea] }
                ),
              }
        ),
      };
      await onSaveDivision(updatedDiv);
      setNewAreaEn('');
      setNewAreaBn('');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCustomArea = async (areaId: string) => {
    if (!selectedDivision || !selectedDistrict || !selectedUpazila) return;
    setSaving(true);
    try {
      const updatedDiv: LocationDivision = {
        ...selectedDivision,
        districts: selectedDivision.districts.map((dist) =>
          dist.id !== selectedDistrict.id
            ? dist
            : {
                ...dist,
                upazilas: dist.upazilas.map((upz) =>
                  upz.id !== selectedUpazila.id
                    ? upz
                    : { ...upz, areas: upz.areas.filter((a) => a.id !== areaId) }
                ),
              }
        ),
      };
      await onSaveDivision(updatedDiv);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Verified Dataset Summary & Validation Report */}
      <div className="bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Database className="w-5 h-5 text-[var(--dhr-accent)]" />
              <span>
                {lang === 'bn'
                  ? 'বাংলাদেশ সম্পূর্ণ ঠিকানা ডেটাবেস ম্যানেজমেন্ট'
                  : 'Bangladesh Complete Address Management'}
              </span>
            </h2>
            <p className="text-xs text-[var(--dhr-muted)] mt-0.5">
              Sources: nuhil/bangladesh-geocode (MIT) &amp; open-admin-data/bangladesh-administrative-divisions (CC BY 4.0)
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
              report.isValid
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {report.isValid ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <AlertTriangle className="w-4 h-4" />
            )}
            <span>{report.isValid ? 'Dataset Validated' : 'Validation Issues Found'}</span>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Divisions', value: report.counts.divisions },
            { label: 'Districts', value: report.counts.districts },
            { label: 'Upazilas', value: report.counts.upazilas },
            { label: 'Metro Thanas', value: report.counts.metroThanas },
            { label: 'City Corps', value: BD_CITY_CORPORATIONS.length },
            { label: 'Unions', value: loadingUnions ? '…' : (report.counts.unions ?? 0) },
          ].map((stat) => (
            <div
              key={stat.label}
              className="p-3 rounded-xl bg-[var(--dhr-surface)]/70 border border-[var(--dhr-border)]"
            >
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--dhr-muted)]">
                {stat.label}
              </div>
              <div className="text-xl font-bold tabular-nums mt-0.5">{stat.value}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] space-y-1">
            <div className="font-bold">
              Chattogram Division Districts ({report.chattogramDistricts.length})
            </div>
            <p className="text-[var(--dhr-muted)] leading-relaxed">
              {report.chattogramDistricts.join(', ')}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] space-y-1">
            <div className="font-bold">
              Noakhali District Upazilas ({report.noakhaliUpazilas.length}) · Postcodes ({BD_POSTCODES.length})
            </div>
            <p className="text-[var(--dhr-muted)] leading-relaxed">
              {report.noakhaliUpazilas.join(', ')}
            </p>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 space-y-1">
          <div className="font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Manual Fallback Coverage Notes</span>
          </div>
          <ul className="list-disc pl-4 space-y-0.5">
            {report.incompleteLevels.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Hierarchy Browser & Custom Area Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Column 1: Divisions */}
        <div className="lg:col-span-3 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--dhr-muted)]">
            1. Divisions ({locations.length})
          </h3>
          <div className="space-y-1.5">
            {locations.map((div) => (
              <div
                key={div.id}
                onClick={() => {
                  setSelectedDivId(div.id);
                  setSelectedDistId(div.districts[0]?.id || '');
                  setSelectedUpzId('');
                }}
                className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  selectedDivision?.id === div.id
                    ? 'bg-[var(--dhr-accent)]/10 border-[var(--dhr-accent)] font-semibold'
                    : 'bg-[var(--dhr-canvas)] border-[var(--dhr-border)] hover:bg-[var(--dhr-surface)]'
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate">{div.nameEn}</div>
                  <div className="text-[10px] text-[var(--dhr-muted)] truncate">
                    {div.nameBn} · {div.districts.length} districts
                  </div>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleDivisionActive(div);
                  }}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 cursor-pointer ${
                    div.isActive
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {div.isActive ? 'ON' : 'OFF'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Column 2: Districts */}
        <div className="lg:col-span-3 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--dhr-muted)]">
              2. Districts ({selectedDivision?.districts.length || 0})
            </h3>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--dhr-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter district..."
              className="w-full h-8 pl-8 pr-2 rounded-lg bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-xs focus:outline-none focus:border-[var(--dhr-accent)]"
            />
          </div>
          <div className="space-y-1 max-h-96 overflow-y-auto pr-1">
            {filteredDistricts.map((dist) => (
              <button
                key={dist.id}
                type="button"
                onClick={() => {
                  setSelectedDistId(dist.id);
                  setSelectedUpzId(dist.upazilas[0]?.id || '');
                }}
                className={`w-full p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                  selectedDistrict?.id === dist.id
                    ? 'bg-[var(--dhr-accent)]/10 border-[var(--dhr-accent)] font-semibold'
                    : 'bg-[var(--dhr-canvas)] border-[var(--dhr-border)] hover:bg-[var(--dhr-surface)]'
                }`}
              >
                <div className="truncate">{dist.nameEn}</div>
                <div className="text-[10px] text-[var(--dhr-muted)] truncate">
                  {dist.nameBn} · {dist.upazilas.length} upazila/thana
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Column 3: Upazilas / Thanas + Details */}
        <div className="lg:col-span-6 bg-[var(--dhr-card)] border border-[var(--dhr-border)] rounded-2xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--dhr-muted)]">
              3. Upazilas / Thanas in {selectedDistrict?.nameEn || '—'} ({selectedDistrict?.upazilas.length || 0})
            </h3>
            {districtCityCorps.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {districtCityCorps.map((cc) => (
                  <span
                    key={cc.id}
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200"
                  >
                    {cc.nameEn}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
            {(selectedDistrict?.upazilas || []).map((upz) => (
              <button
                key={upz.id}
                type="button"
                onClick={() => setSelectedUpzId(upz.id)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer ${
                  selectedUpazila?.id === upz.id
                    ? 'bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] border-[var(--dhr-accent)] font-semibold'
                    : 'bg-[var(--dhr-canvas)] border-[var(--dhr-border)] hover:bg-[var(--dhr-surface)]'
                }`}
              >
                <span>{upz.nameEn}</span>
                {upz.locationType === 'thana' && (
                  <span
                    className={`text-[9px] px-1 rounded ${
                      selectedUpazila?.id === upz.id
                        ? 'bg-white/20 text-white'
                        : 'bg-[var(--dhr-surface)] text-[var(--dhr-muted)]'
                    }`}
                  >
                    Thana
                  </span>
                )}
              </button>
            ))}
          </div>

          {selectedUpazila && (
            <div className="pt-3 border-t border-[var(--dhr-border)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="font-bold flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[var(--dhr-accent)]" />
                  <span>
                    {selectedUpazila.nameEn} ({selectedUpazila.nameBn})
                  </span>
                </div>
                <span className="text-[var(--dhr-muted)]">
                  {upazilaUnions.length} unions · {upazilaPostcodes.length} postcodes
                </span>
              </div>

              {/* Verified Unions */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[var(--dhr-muted)]">
                  Verified Unions ({upazilaUnions.length})
                </div>
                {loadingUnions ? (
                  <p className="text-xs text-[var(--dhr-muted)]">Loading unions...</p>
                ) : upazilaUnions.length === 0 ? (
                  <p className="text-xs text-[var(--dhr-muted)]">
                    No rural union rows (typical for metropolitan thanas; manual/city corp entry supported).
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                    {upazilaUnions.map((un) => (
                      <span
                        key={un.id}
                        className="text-[11px] px-2 py-0.5 rounded bg-[var(--dhr-surface)] border border-[var(--dhr-border)]"
                      >
                        {un.nameEn}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Add Custom Area Override (Saved Compactly to Firestore) */}
              <form onSubmit={handleAddCustomArea} className="space-y-2 pt-3 border-t border-[var(--dhr-border)]">
                <div className="text-[11px] font-semibold">
                  Add Custom Local Area / Mohalla Override (Saved to Firestore)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={newAreaEn}
                    onChange={(e) => setNewAreaEn(e.target.value)}
                    placeholder="Area name (English)"
                    className="h-9 px-3 rounded-lg bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-xs"
                  />
                  <input
                    type="text"
                    value={newAreaBn}
                    onChange={(e) => setNewAreaBn(e.target.value)}
                    placeholder="এলাকার নাম (বাংলা)"
                    className="h-9 px-3 rounded-lg bg-[var(--dhr-canvas)] border border-[var(--dhr-border)] text-xs"
                  />
                  <button
                    type="submit"
                    disabled={saving || !newAreaEn.trim()}
                    className="h-9 px-3 rounded-lg bg-[var(--dhr-accent)] text-[var(--dhr-accent-fg)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Area</span>
                  </button>
                </div>
              </form>

              {/* Custom Areas List */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[var(--dhr-muted)]">
                  Areas &amp; Post Offices ({selectedUpazila.areas.length})
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                  {selectedUpazila.areas.map((ar) => {
                    const isCustom = ar.id.startsWith('ar-custom-');
                    return (
                      <span
                        key={ar.id}
                        className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded border ${
                          isCustom
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-[var(--dhr-canvas)] border-[var(--dhr-border)]'
                        }`}
                      >
                        <span>{ar.nameEn}</span>
                        {isCustom && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleDeleteCustomArea(ar.id)}
                            className="text-red-600 hover:text-red-800 cursor-pointer"
                            title="Remove custom area"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
