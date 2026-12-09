import { useCallback, useMemo, useRef, useState } from 'react';
import {
  LayerControlPanel,
  ensureStructureVisible,
  setSystemOpacity,
  toggleSystemLayer,
  toggleVesselKind,
} from './components/LayerControlPanel';
import { StructureInspector } from './components/StructureInspector';
import { StructureSearchList } from './components/StructureSearchList';
import { Viewport3D, type Viewport3DHandle } from './components/Viewport3D';
import { ANATOMY_STRUCTURES, getStructureById } from './data/anatomyRegistry';
import {
  BONE_LANDMARK_INSTANCES,
  getBoneLandmarkInstanceById,
  getBoneLandmarksForStructure,
  type BoneLandmarkInstance,
} from './data/boneLandmarks';
import { cloneLayerVisibilityState } from './scene/LayerManager';
import {
  BODY_REGIONS,
  BODY_REGION_LABELS_TR,
  DEFAULT_LAYER_VISIBILITY,
  type AnatomicalSystem,
  type AnatomyStructure,
  type BodyRegion,
  type CameraPresetId,
  type LayerVisibilityState,
  type VesselKind,
} from './types/anatomy';

type MobileDrawer = 'none' | 'left' | 'right';

export function App() {
  const viewportRef = useRef<Viewport3DHandle | null>(null);

  const [catalogStructures, setCatalogStructures] =
    useState<readonly AnatomyStructure[]>(ANATOMY_STRUCTURES);
  const [visibility, setVisibility] = useState<LayerVisibilityState>(() =>
    cloneLayerVisibilityState(DEFAULT_LAYER_VISIBILITY),
  );
  const [selectedStructureId, setSelectedStructureId] = useState<string | null>(null);
  const [selectedLandmarkId, setSelectedLandmarkId] = useState<string | null>(null);
  const [activeCameraPreset, setActiveCameraPreset] = useState<CameraPresetId>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [regionFilter, setRegionFilter] = useState<'all' | BodyRegion>('all');
  const [systemFilter, setSystemFilter] = useState<'all' | AnatomicalSystem>('all');
  const [mobileDrawer, setMobileDrawer] = useState<MobileDrawer>('none');

  const selectedStructure = useMemo(
    () => (selectedStructureId ? (getStructureById(selectedStructureId) ?? null) : null),
    [selectedStructureId],
  );

  const selectedLandmark = useMemo(
    () =>
      selectedLandmarkId ? (getBoneLandmarkInstanceById(selectedLandmarkId) ?? null) : null,
    [selectedLandmarkId],
  );

  const selectedStructureLandmarks = useMemo(
    () => (selectedStructureId ? getBoneLandmarksForStructure(selectedStructureId) : []),
    [selectedStructureId],
  );

  const handleToggleSystem = useCallback((system: AnatomicalSystem) => {
    setVisibility((prev) => toggleSystemLayer(prev, system));
  }, []);

  const handleToggleVesselKind = useCallback((kind: VesselKind) => {
    setVisibility((prev) => toggleVesselKind(prev, kind));
  }, []);

  const handleChangeOpacity = useCallback((system: AnatomicalSystem, opacity: number) => {
    setVisibility((prev) => setSystemOpacity(prev, system, opacity));
  }, []);

  const handleShowAllLayers = useCallback(() => {
    setVisibility(cloneLayerVisibilityState(DEFAULT_LAYER_VISIBILITY));
  }, []);

  const handleCanvasSelect = useCallback((structure: AnatomyStructure | null) => {
    setSelectedStructureId(structure?.id ?? null);
    setSelectedLandmarkId(null);
  }, []);

  const handleCanvasSelectLandmark = useCallback(
    (landmark: BoneLandmarkInstance | null) => {
      setSelectedLandmarkId(landmark?.instanceId ?? null);
    },
    [],
  );

  const handleSelectFromList = useCallback((structure: AnatomyStructure) => {
    setVisibility((prev) => ensureStructureVisible(prev, structure));
    setSelectedStructureId(structure.id);
    setSelectedLandmarkId(null);
    viewportRef.current?.focusStructure(structure.id);
    setMobileDrawer('none');
  }, []);

  const handleSelectLandmark = useCallback((landmark: BoneLandmarkInstance) => {
    const bone = getStructureById(landmark.boneStructureId);
    if (bone) {
      setVisibility((prev) => ensureStructureVisible(prev, bone));
      setSelectedStructureId(bone.id);
    }
    setSelectedLandmarkId(landmark.instanceId);
    const focused = viewportRef.current?.focusLandmark(landmark.instanceId) ?? false;
    if (!focused && bone) {
      viewportRef.current?.focusStructure(bone.id);
    }
    setMobileDrawer('none');
  }, []);

  const handleFocusPreset = useCallback((preset: CameraPresetId) => {
    setActiveCameraPreset(preset);
    viewportRef.current?.focusPreset(preset);
  }, []);

  const handleFocusSelection = useCallback(() => {
    if (selectedLandmarkId && viewportRef.current?.focusLandmark(selectedLandmarkId)) {
      return;
    }
    if (selectedStructureId) {
      viewportRef.current?.focusStructure(selectedStructureId);
    }
  }, [selectedLandmarkId, selectedStructureId]);

  const handleClearSelection = useCallback(() => {
    setSelectedStructureId(null);
    setSelectedLandmarkId(null);
  }, []);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-brand">
          <div className="app-brand-mark" aria-hidden="true">
            3B
          </div>
          <div className="app-brand-text">
            <h1 className="app-title">Anatomi 3B — Tıp Fakültesi İnteraktif Atlası</h1>
            <p className="app-subtitle">
              Tüm Vücut Kemik, Kas ve Damar Sistemleri · Terminologia Anatomica
            </p>
          </div>
        </div>

        <nav className="camera-toolbar" aria-label="Kamera ve Bölge Odak Kontrolleri">
          <div className="toolbar-group" role="group" aria-label="Kamera açıları">
            <button
              type="button"
              className={`toolbar-pill ${activeCameraPreset === 'front' ? 'is-active' : ''}`}
              data-testid="camera-front-btn"
              aria-pressed={activeCameraPreset === 'front'}
              onClick={() => handleFocusPreset('front')}
            >
              Ön
            </button>
            <button
              type="button"
              className={`toolbar-pill ${activeCameraPreset === 'back' ? 'is-active' : ''}`}
              data-testid="camera-back-btn"
              aria-pressed={activeCameraPreset === 'back'}
              onClick={() => handleFocusPreset('back')}
            >
              Arka
            </button>
            <button
              type="button"
              className="toolbar-pill toolbar-pill--reset"
              data-testid="camera-reset-btn"
              onClick={() => handleFocusPreset('all')}
            >
              Sıfırla
            </button>
          </div>

          <span className="toolbar-divider" aria-hidden="true" />

          <div className="toolbar-group" role="group" aria-label="Vücut bölgesi odakları">
            <button
              type="button"
              className={`toolbar-pill ${activeCameraPreset === 'all' ? 'is-active' : ''}`}
              data-testid="region-preset-all"
              aria-pressed={activeCameraPreset === 'all'}
              onClick={() => handleFocusPreset('all')}
            >
              Tüm Vücut
            </button>
            {BODY_REGIONS.map((region) => (
              <button
                key={region}
                type="button"
                className={`toolbar-pill ${activeCameraPreset === region ? 'is-active' : ''}`}
                data-testid={`region-preset-${region}`}
                aria-pressed={activeCameraPreset === region}
                onClick={() => handleFocusPreset(region)}
              >
                {BODY_REGION_LABELS_TR[region]}
              </button>
            ))}
          </div>
        </nav>
      </header>

      <div className="mobile-drawer-bar" role="region" aria-label="Mobil panel geçişleri">
        <button
          type="button"
          className={`mobile-drawer-btn ${mobileDrawer === 'left' ? 'is-active' : ''}`}
          aria-expanded={mobileDrawer === 'left'}
          onClick={() => setMobileDrawer((prev) => (prev === 'left' ? 'none' : 'left'))}
        >
          Katmanlar ve Dizin
        </button>
        <button
          type="button"
          className={`mobile-drawer-btn ${mobileDrawer === 'right' ? 'is-active' : ''}`}
          aria-expanded={mobileDrawer === 'right'}
          onClick={() => setMobileDrawer((prev) => (prev === 'right' ? 'none' : 'right'))}
        >
          Yapı İnceleme
        </button>
      </div>

      <main className="workspace-grid">
        <aside
          className={`sidebar-left ${mobileDrawer === 'left' ? 'is-mobile-open' : ''}`}
          aria-label="Katman Kontrolleri ve Yapı Dizini"
        >
          {mobileDrawer === 'left' && (
            <div className="mobile-drawer-header">
              <span>Katmanlar ve Dizin</span>
              <button
                type="button"
                className="btn-ghost-sm"
                onClick={() => setMobileDrawer('none')}
              >
                Kapat
              </button>
            </div>
          )}
          <LayerControlPanel
            visibility={visibility}
            onToggleSystem={handleToggleSystem}
            onToggleVesselKind={handleToggleVesselKind}
            onChangeOpacity={handleChangeOpacity}
            onShowAll={handleShowAllLayers}
          />
          <StructureSearchList
            structures={catalogStructures}
            landmarks={BONE_LANDMARK_INSTANCES}
            selectedId={selectedStructureId}
            selectedLandmarkId={selectedLandmarkId}
            searchQuery={searchQuery}
            regionFilter={regionFilter}
            systemFilter={systemFilter}
            onSearchQueryChange={setSearchQuery}
            onRegionFilterChange={setRegionFilter}
            onSystemFilterChange={setSystemFilter}
            onSelectStructure={handleSelectFromList}
            onSelectLandmark={handleSelectLandmark}
          />
        </aside>

        <Viewport3D
          ref={viewportRef}
          visibility={visibility}
          selectedStructureId={selectedStructureId}
          selectedLandmarkId={selectedLandmarkId}
          onSelect={handleCanvasSelect}
          onSelectLandmark={handleCanvasSelectLandmark}
          onStructuresLoaded={setCatalogStructures}
          onOpenInspector={() => setMobileDrawer('right')}
          onClearSelection={handleClearSelection}
        />

        <div className={`sidebar-right ${mobileDrawer === 'right' ? 'is-mobile-open' : ''}`}>
          {mobileDrawer === 'right' && (
            <div className="mobile-drawer-header">
              <span>Yapı İnceleme</span>
              <button
                type="button"
                className="btn-ghost-sm"
                onClick={() => setMobileDrawer('none')}
              >
                Kapat
              </button>
            </div>
          )}
          <StructureInspector
            structure={selectedStructure}
            landmark={selectedLandmark}
            landmarks={selectedStructureLandmarks}
            onSelectLandmark={handleSelectLandmark}
            onFocusSelection={handleFocusSelection}
            onClearSelection={handleClearSelection}
          />
        </div>
      </main>
    </div>
  );
}

export default App;
