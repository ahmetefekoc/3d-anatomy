import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { getStructureById } from '../data/anatomyRegistry';
import { AnatomyEngine } from '../scene/AnatomyEngine';
import { buildAnatomyLayers, loadAnatomyMeshData } from '../scene/builders';
import {
  LATERALITY_LABELS_TR,
  SYSTEM_SHORT_LABELS_TR,
  type AnatomyStructure,
  type CameraPresetId,
  type LayerVisibilityState,
} from '../types/anatomy';

export interface Viewport3DHandle {
  focusPreset: (preset: CameraPresetId) => void;
  focusStructure: (id: string) => boolean;
}

export interface Viewport3DProps {
  visibility: LayerVisibilityState;
  selectedStructureId: string | null;
  onSelect: (structure: AnatomyStructure | null) => void;
  onOpenInspector?: () => void;
  onClearSelection?: () => void;
}

interface HoverTooltipState {
  structure: AnatomyStructure;
  x: number;
  y: number;
}

export const Viewport3D = forwardRef<Viewport3DHandle, Viewport3DProps>(function Viewport3D(
  { visibility, selectedStructureId, onSelect, onOpenInspector, onClearSelection },
  ref,
) {
  const viewportRef = useRef<HTMLElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AnatomyEngine | null>(null);

  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const visibilityRef = useRef(visibility);
  visibilityRef.current = visibility;

  const selectedStructureIdRef = useRef(selectedStructureId);
  selectedStructureIdRef.current = selectedStructureId;

  const [hoverInfo, setHoverInfo] = useState<HoverTooltipState | null>(null);
  const [contextError, setContextError] = useState<string | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      focusPreset(preset: CameraPresetId): void {
        engineRef.current?.focusPreset(preset);
      },
      focusStructure(id: string): boolean {
        return engineRef.current?.focusStructure(id) ?? false;
      },
    }),
    [],
  );

  // Effect 1: Engine lifecycle (must precede visibility/selection sync effects for StrictMode safety)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) {
      return;
    }

    let disposed = false;
    let engine: AnatomyEngine | null = null;

    try {
      engine = new AnatomyEngine(container, {
        onHover: (structure, screenPos) => {
          if (disposed) {
            return;
          }
          if (!structure || !screenPos) {
            setHoverInfo(null);
            return;
          }
          setHoverInfo({
            structure,
            x: screenPos.x,
            y: screenPos.y,
          });
        },
        onSelect: (structure) => {
          if (disposed) {
            return;
          }
          onSelectRef.current(structure);
        },
        onContextError: (message) => {
          if (disposed) {
            return;
          }
          setContextError(message);
        },
      });
    } catch (error) {
      if (!disposed) {
        const message =
          error instanceof Error && error.message
            ? error.message
            : '3B WebGL görüntüleyici başlatılamadı.';
        setContextError(message);
      }
      return;
    }

    const activeEngine = engine;
    engineRef.current = activeEngine;
    void (async () => {
      let layers;
      try {
        const meshData = await loadAnatomyMeshData();
        layers = buildAnatomyLayers(meshData);
      } catch (error) {
        console.warn('Gerçek anatomi verisi yüklenemedi, yedek model kullanılıyor.', error);
        layers = buildAnatomyLayers();
      }
      if (disposed) {
        layers.dispose();
        return;
      }
      activeEngine.setAnatomyLayers(layers);
      activeEngine.setLayerVisibility(visibilityRef.current);
      activeEngine.setSelectedStructureId(selectedStructureIdRef.current);
      setContextError(null);
    })();

    return () => {
      disposed = true;
      engineRef.current = null;
      setHoverInfo(null);
      engine?.dispose();
    };
  }, []);

  // Effect 2: Sync layer visibility state to engine
  useEffect(() => {
    engineRef.current?.setLayerVisibility(visibility);
  }, [visibility]);

  // Effect 3: Sync selected structure highlight to engine
  useEffect(() => {
    engineRef.current?.setSelectedStructureId(selectedStructureId);
  }, [selectedStructureId]);

  const vw = viewportRef.current?.clientWidth ?? 800;
  const vh = viewportRef.current?.clientHeight ?? 600;
  const estW = 248;
  const estH = 74;
  const margin = 8;
  const offset = 14;

  const tooltipLeft = hoverInfo
    ? Math.max(margin, Math.min(hoverInfo.x + offset, vw - estW - margin))
    : 0;
  const tooltipTop = hoverInfo
    ? hoverInfo.y + offset + estH + margin > vh
      ? Math.max(margin, hoverInfo.y - estH - 12)
      : Math.max(margin, hoverInfo.y + offset)
    : 0;

  const selectedStructure = selectedStructureId
    ? (getStructureById(selectedStructureId) ?? null)
    : null;

  return (
    <section
      ref={viewportRef}
      className="viewport-stage"
      data-testid="viewport-3d"
      aria-label="3B Etkileşimli Anatomi Sahnesi"
    >
      <div ref={mountRef} className="viewport-canvas-host" />

      {hoverInfo && !contextError && (
        <div
          className="hover-tooltip"
          data-testid="hover-tooltip"
          role="status"
          style={{
            left: `${tooltipLeft}px`,
            top: `${tooltipTop}px`,
          }}
        >
          <span className="hover-tooltip-header">
            <span className="hover-tooltip-system">
              {SYSTEM_SHORT_LABELS_TR[hoverInfo.structure.system]}
            </span>
          </span>
          {' '}
          <span className="hover-tooltip-tr">{hoverInfo.structure.turkishName}</span>
          {' '}
          <span className="hover-tooltip-la">{hoverInfo.structure.latinName}</span>
        </div>
      )}

      {selectedStructure && !contextError && (
        <div
          className="mobile-selection-banner"
          data-testid="mobile-selection-banner"
          role="status"
          aria-live="polite"
        >
          <div className="mobile-selection-text">
            <span className="mobile-selection-meta">
              {SYSTEM_SHORT_LABELS_TR[selectedStructure.system]}
              {selectedStructure.laterality !== 'midline'
                ? ` · ${LATERALITY_LABELS_TR[selectedStructure.laterality]}`
                : ''}
            </span>
            <span className="mobile-selection-tr">{selectedStructure.turkishName}</span>
            <span className="mobile-selection-la">{selectedStructure.latinName}</span>
          </div>
          <div className="mobile-selection-actions">
            {onOpenInspector && (
              <button
                type="button"
                className="mobile-selection-detail-btn"
                onClick={onOpenInspector}
              >
                Detay
              </button>
            )}
            {onClearSelection && (
              <button
                type="button"
                className="mobile-selection-close-btn"
                aria-label="Seçimi temizle"
                onClick={onClearSelection}
              >
                ×
              </button>
            )}
          </div>
        </div>
      )}

      {contextError && (
        <div className="viewport-error-fallback" role="alert">
          <div className="viewport-error-card">
            <h2>3B Görüntüleme Başlatılamadı</h2>
            <p>
              Tarayıcınızda WebGL 3B hızlandırma bağlamı oluşturulamadı veya kesintiye uğradı.
            </p>
            <p className="viewport-error-detail">{contextError}</p>
          </div>
        </div>
      )}
    </section>
  );
});
