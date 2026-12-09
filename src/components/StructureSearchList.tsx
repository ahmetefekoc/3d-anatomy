import { useMemo } from 'react';
import type { BoneLandmarkInstance } from '../data/boneLandmarks';
import {
  ANATOMICAL_SYSTEMS,
  BODY_REGIONS,
  BODY_REGION_LABELS_TR,
  LATERALITY_LABELS_TR,
  SYSTEM_SHORT_LABELS_TR,
  type AnatomicalSystem,
  type AnatomyStructure,
  type BodyRegion,
} from '../types/anatomy';

export interface StructureSearchListProps {
  structures: readonly AnatomyStructure[];
  landmarks?: readonly BoneLandmarkInstance[];
  selectedId: string | null;
  selectedLandmarkId?: string | null;
  searchQuery: string;
  regionFilter: 'all' | BodyRegion;
  systemFilter: 'all' | AnatomicalSystem;
  onSearchQueryChange: (query: string) => void;
  onRegionFilterChange: (region: 'all' | BodyRegion) => void;
  onSystemFilterChange: (system: 'all' | AnatomicalSystem) => void;
  onSelectStructure: (structure: AnatomyStructure) => void;
  onSelectLandmark?: (landmark: BoneLandmarkInstance) => void;
}

export function normalizeTurkishSearchText(raw: string): string {
  return raw
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/ı/g, 'i')
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/ı/g, 'i')
    .replace(/\bm\.(?=\s|[a-z])\s*/g, 'musculus ')
    .replace(/\ba\.(?=\s|[a-z])\s*/g, 'arteria ')
    .replace(/\bv\.(?=\s|[a-z])\s*/g, 'vena ')
    .replace(/\baa\.(?=\s|[a-z])\s*/g, 'arteriae ')
    .replace(/\bvv\.(?=\s|[a-z])\s*/g, 'venae ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function filterAnatomyStructures(
  structures: readonly AnatomyStructure[],
  query: string,
  regionFilter: 'all' | BodyRegion = 'all',
  systemFilter: 'all' | AnatomicalSystem = 'all',
): AnatomyStructure[] {
  const normalizedQuery = normalizeTurkishSearchText(query);

  return structures.filter((structure) => {
    if (regionFilter !== 'all' && structure.region !== regionFilter) {
      return false;
    }
    if (systemFilter !== 'all' && structure.system !== systemFilter) {
      return false;
    }
    if (normalizedQuery.length === 0) {
      return true;
    }

    const normLatin = normalizeTurkishSearchText(structure.latinName);
    const normTurkish = normalizeTurkishSearchText(structure.turkishName);
    return normLatin.includes(normalizedQuery) || normTurkish.includes(normalizedQuery);
  });
}

/**
 * Kemik bölümlerini yalnızca anlamlı bir arama sorgusu varken listeler.
 * Boş sorguda yüzlerce işaretçi dizini doldurmasın diye boş dizi döner.
 */
export function filterBoneLandmarks(
  landmarks: readonly BoneLandmarkInstance[],
  query: string,
  regionFilter: 'all' | BodyRegion = 'all',
  systemFilter: 'all' | AnatomicalSystem = 'all',
): BoneLandmarkInstance[] {
  if (systemFilter !== 'all' && systemFilter !== 'bone') {
    return [];
  }
  const normalizedQuery = normalizeTurkishSearchText(query);
  if (normalizedQuery.length === 0) {
    return [];
  }

  return landmarks.filter((landmark) => {
    if (regionFilter !== 'all' && landmark.boneRegion !== regionFilter) {
      return false;
    }
    const haystack = [
      landmark.latinName,
      landmark.turkishName,
      landmark.boneLatinName,
      landmark.boneTurkishName,
      landmark.description,
    ]
      .map((part) => normalizeTurkishSearchText(part))
      .join(' ');
    return haystack.includes(normalizedQuery);
  });
}

const SHORT_REGION_LABELS: Record<BodyRegion, string> = {
  head_neck: 'Baş/Boyun',
  trunk: 'Gövde',
  upper_limb: 'Üst Ekst.',
  lower_limb: 'Alt Ekst.',
};

export function StructureSearchList({
  structures,
  landmarks = [],
  selectedId,
  selectedLandmarkId = null,
  searchQuery,
  regionFilter,
  systemFilter,
  onSearchQueryChange,
  onRegionFilterChange,
  onSystemFilterChange,
  onSelectStructure,
  onSelectLandmark,
}: StructureSearchListProps) {
  const filteredStructures = useMemo(
    () => filterAnatomyStructures(structures, searchQuery, regionFilter, systemFilter),
    [structures, searchQuery, regionFilter, systemFilter],
  );

  const filteredLandmarks = useMemo(
    () => filterBoneLandmarks(landmarks, searchQuery, regionFilter, systemFilter),
    [landmarks, searchQuery, regionFilter, systemFilter],
  );

  return (
    <section
      className="panel-card search-panel"
      aria-label="Anatomik Yapı Arama ve Dizini"
    >
      <div className="panel-header">
        <h2 className="panel-title">Yapı Dizini</h2>
        <span className="count-badge">
          {filteredStructures.length} / {structures.length} yapı
        </span>
      </div>

      <div className="search-controls">
        <input
          type="search"
          className="search-input"
          data-testid="structure-search-input"
          value={searchQuery}
          placeholder="Yapı ara (Latince veya Türkçe)..."
          aria-label="Anatomik yapı ara"
          onChange={(event) => onSearchQueryChange(event.target.value)}
        />

        <div className="chip-row" role="group" aria-label="Sistem filtresi">
          <button
            type="button"
            className={`filter-chip ${systemFilter === 'all' ? 'is-active' : ''}`}
            data-testid="search-filter-system-all"
            aria-pressed={systemFilter === 'all'}
            onClick={() => onSystemFilterChange('all')}
          >
            Tümü
          </button>
          {ANATOMICAL_SYSTEMS.map((sys) => (
            <button
              key={sys}
              type="button"
              className={`filter-chip ${systemFilter === sys ? 'is-active' : ''}`}
              data-testid={`search-filter-system-${sys}`}
              aria-pressed={systemFilter === sys}
              onClick={() => onSystemFilterChange(sys)}
            >
              {SYSTEM_SHORT_LABELS_TR[sys]}
            </button>
          ))}
        </div>

        <div className="chip-row" role="group" aria-label="Bölge filtresi">
          <button
            type="button"
            className={`filter-chip ${regionFilter === 'all' ? 'is-active' : ''}`}
            data-testid="search-filter-region-all"
            aria-pressed={regionFilter === 'all'}
            onClick={() => onRegionFilterChange('all')}
          >
            Tüm Bölgeler
          </button>
          {BODY_REGIONS.map((region) => (
            <button
              key={region}
              type="button"
              className={`filter-chip ${regionFilter === region ? 'is-active' : ''}`}
              data-testid={`search-filter-region-${region}`}
              aria-pressed={regionFilter === region}
              title={BODY_REGION_LABELS_TR[region]}
              onClick={() => onRegionFilterChange(region)}
            >
              {SHORT_REGION_LABELS[region]}
            </button>
          ))}
        </div>
      </div>

      <div
        className="structure-list"
        data-testid="structure-list"
        role="listbox"
        aria-label="Anatomik yapılar listesi"
      >
        {filteredStructures.length === 0 && filteredLandmarks.length === 0 ? (
          <div className="structure-list-empty">
            Eşleşen anatomik yapı bulunamadı.
          </div>
        ) : (
          <>
            {filteredStructures.slice(0, 200).map((structure) => {
              const isSelected = selectedId === structure.id;
              return (
                <button
                  key={structure.id}
                  type="button"
                  role="option"
                  className={`structure-item ${isSelected ? 'is-selected' : ''}`}
                  data-testid={`structure-item-${structure.id}`}
                  data-structure-id={structure.id}
                  aria-selected={isSelected}
                  onClick={() => onSelectStructure(structure)}
                >
                  <span className="structure-item-main">
                    <span className="structure-item-tr">{structure.turkishName}</span>
                    <span className="structure-item-la">{structure.latinName}</span>
                  </span>
                  <span className="structure-item-meta">
                    <span className={`tag tag--${structure.system}`}>
                      {SYSTEM_SHORT_LABELS_TR[structure.system]}
                    </span>
                    {structure.laterality !== 'midline' && (
                      <span className="tag tag--lat">
                        {LATERALITY_LABELS_TR[structure.laterality]}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
            {filteredStructures.length > 200 && (
              <div className="landmark-search-more">
                +{filteredStructures.length - 200} yapı daha; aramayı veya filtreyi daraltın.
              </div>
            )}

            {filteredLandmarks.length > 0 && (
              <div className="landmark-search-section" data-testid="landmark-search-results">
                <div className="landmark-search-heading">
                  <span>Kemik Bölümleri</span>
                  <span className="landmark-search-count">{filteredLandmarks.length}</span>
                </div>
                {filteredLandmarks.slice(0, 80).map((landmark) => {
                  const isSelected = selectedLandmarkId === landmark.instanceId;
                  return (
                    <button
                      key={landmark.instanceId}
                      type="button"
                      className={`landmark-search-item ${isSelected ? 'is-selected' : ''}`}
                      data-testid={`landmark-item-${landmark.instanceId}`}
                      data-landmark-id={landmark.instanceId}
                      aria-pressed={isSelected}
                      onClick={() => onSelectLandmark?.(landmark)}
                    >
                      <span className="landmark-search-main">
                        <span className="landmark-search-tr">{landmark.turkishName}</span>
                        <span className="landmark-search-la">{landmark.latinName}</span>
                      </span>
                      <span className="landmark-search-bone">{landmark.boneTurkishName}</span>
                    </button>
                  );
                })}
                {filteredLandmarks.length > 80 && (
                  <div className="landmark-search-more">
                    +{filteredLandmarks.length - 80} bölüm daha; aramayı daraltın.
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
