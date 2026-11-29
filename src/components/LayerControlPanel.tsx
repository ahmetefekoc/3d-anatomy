import { cloneLayerVisibilityState } from '../scene/LayerManager';
import {
  ANATOMICAL_SYSTEMS,
  SYSTEM_LABELS_TR,
  VESSEL_KIND_LABELS_TR,
  type AnatomicalSystem,
  type AnatomyStructure,
  type LayerVisibilityState,
  type VesselKind,
} from '../types/anatomy';

export interface LayerControlPanelProps {
  visibility: LayerVisibilityState;
  onToggleSystem: (system: AnatomicalSystem) => void;
  onToggleVesselKind: (kind: VesselKind) => void;
  onChangeOpacity: (system: AnatomicalSystem, opacity: number) => void;
  onShowAll: () => void;
}

const SYSTEM_ACCENT_CLASS: Record<AnatomicalSystem, string> = {
  bone: 'system-dot--bone',
  muscle: 'system-dot--muscle',
  vessel: 'system-dot--vessel',
};

export function isStructureVisibleInLayerState(
  state: LayerVisibilityState,
  structure: Pick<AnatomyStructure, 'system' | 'vesselKind'>,
): boolean {
  if (!state[structure.system] || state.opacity[structure.system] <= 0) {
    return false;
  }
  if (structure.system === 'vessel') {
    if (structure.vesselKind === 'artery') {
      return state.artery;
    }
    if (structure.vesselKind === 'vein') {
      return state.vein;
    }
    return state.artery || state.vein;
  }
  return true;
}

export function toggleSystemLayer(
  state: LayerVisibilityState,
  system: AnatomicalSystem,
): LayerVisibilityState {
  const next = cloneLayerVisibilityState(state);

  if (system === 'vessel') {
    const currentlyActive = next.vessel && (next.artery || next.vein);
    if (currentlyActive) {
      next.vessel = false;
    } else {
      next.vessel = true;
      if (!next.artery && !next.vein) {
        next.artery = true;
        next.vein = true;
      }
      if (next.opacity.vessel <= 0) {
        next.opacity.vessel = 1.0;
      }
    }
    return next;
  }

  const nextVisible = !next[system];
  next[system] = nextVisible;
  if (nextVisible && next.opacity[system] <= 0) {
    next.opacity[system] = 1.0;
  }
  return next;
}

export function toggleVesselKind(
  state: LayerVisibilityState,
  kind: VesselKind,
): LayerVisibilityState {
  const next = cloneLayerVisibilityState(state);
  const nextVal = !next[kind];
  next[kind] = nextVal;
  if (nextVal && !next.vessel) {
    next.vessel = true;
  }
  return next;
}

export function setSystemOpacity(
  state: LayerVisibilityState,
  system: AnatomicalSystem,
  opacity: number,
): LayerVisibilityState {
  const next = cloneLayerVisibilityState(state);
  const clamped = Number.isFinite(opacity) ? Math.max(0, Math.min(1, opacity)) : 1.0;
  next.opacity[system] = clamped;
  return next;
}

export function ensureStructureVisible(
  state: LayerVisibilityState,
  structure: Pick<AnatomyStructure, 'system' | 'vesselKind'>,
): LayerVisibilityState {
  if (isStructureVisibleInLayerState(state, structure)) {
    return state;
  }

  const next = cloneLayerVisibilityState(state);
  next[structure.system] = true;
  if (next.opacity[structure.system] <= 0) {
    next.opacity[structure.system] = 1.0;
  }
  if (structure.system === 'vessel') {
    if (structure.vesselKind === 'artery') {
      next.artery = true;
    } else if (structure.vesselKind === 'vein') {
      next.vein = true;
    } else if (!next.artery && !next.vein) {
      next.artery = true;
      next.vein = true;
    }
  }
  return next;
}

export function LayerControlPanel({
  visibility,
  onToggleSystem,
  onToggleVesselKind,
  onChangeOpacity,
  onShowAll,
}: LayerControlPanelProps) {
  return (
    <section className="panel-card layer-panel" aria-label="Anatomik Katman Kontrolleri">
      <div className="panel-header">
        <h2 className="panel-title">Katman Kontrolleri</h2>
        <button
          type="button"
          className="btn-ghost-sm"
          data-testid="layer-show-all"
          onClick={onShowAll}
        >
          Tüm Katmanları Göster
        </button>
      </div>

      <div className="layer-list">
        {ANATOMICAL_SYSTEMS.map((sys) => {
          const isActive =
            sys === 'vessel'
              ? visibility.vessel && (visibility.artery || visibility.vein)
              : visibility[sys];
          const opacityVal = visibility.opacity[sys];
          const opacityPct = Math.round(opacityVal * 100);

          return (
            <div key={sys} className={`layer-group ${isActive ? 'is-active' : 'is-hidden'}`}>
              <div className="layer-row-top">
                <button
                  type="button"
                  className={`layer-toggle-btn ${isActive ? 'is-pressed' : ''}`}
                  data-testid={`layer-toggle-${sys}`}
                  aria-pressed={isActive}
                  onClick={() => onToggleSystem(sys)}
                >
                  <span className={`system-dot ${SYSTEM_ACCENT_CLASS[sys]}`} aria-hidden="true" />
                  <span className="layer-toggle-label">{SYSTEM_LABELS_TR[sys]}</span>
                  <span className="layer-toggle-state">{isActive ? 'Açık' : 'Gizli'}</span>
                </button>
              </div>

              <div className="layer-opacity-row">
                <label className="opacity-label" htmlFor={`opacity-slider-${sys}`}>
                  Saydamlık
                </label>
                <input
                  id={`opacity-slider-${sys}`}
                  type="range"
                  className="opacity-slider"
                  data-testid={`layer-opacity-${sys}`}
                  min={0}
                  max={1}
                  step={0.05}
                  value={opacityVal}
                  aria-label={`${SYSTEM_LABELS_TR[sys]} Saydamlık`}
                  onChange={(event) => onChangeOpacity(sys, Number(event.target.value))}
                />
                <span className="opacity-readout">{opacityPct}%</span>
              </div>

              {sys === 'vessel' && (
                <div className="vessel-subfilters" role="group" aria-label="Damar alt filtreleri">
                  <button
                    type="button"
                    className={`subfilter-btn subfilter-btn--artery ${
                      visibility.vessel && visibility.artery ? 'is-pressed' : ''
                    }`}
                    data-testid="layer-toggle-artery"
                    aria-pressed={visibility.vessel && visibility.artery}
                    disabled={!visibility.vessel}
                    onClick={() => onToggleVesselKind('artery')}
                  >
                    <span className="subfilter-dot subfilter-dot--artery" aria-hidden="true" />
                    {VESSEL_KIND_LABELS_TR.artery}
                  </button>
                  <button
                    type="button"
                    className={`subfilter-btn subfilter-btn--vein ${
                      visibility.vessel && visibility.vein ? 'is-pressed' : ''
                    }`}
                    data-testid="layer-toggle-vein"
                    aria-pressed={visibility.vessel && visibility.vein}
                    disabled={!visibility.vessel}
                    onClick={() => onToggleVesselKind('vein')}
                  >
                    <span className="subfilter-dot subfilter-dot--vein" aria-hidden="true" />
                    {VESSEL_KIND_LABELS_TR.vein}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
