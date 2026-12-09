import type * as THREE from 'three';
import { getStructureById } from '../data/anatomyRegistry';
import {
  ANATOMICAL_SYSTEMS,
  DEFAULT_LAYER_VISIBILITY,
  type AnatomicalSystem,
  type AnatomyStructure,
  type LayerVisibilityState,
  type VesselKind,
} from '../types/anatomy';

export interface AnatomyLayerGroups {
  root: THREE.Group;
  groups: Record<AnatomicalSystem, THREE.Group>;
  meshByStructureId: Map<string, THREE.Object3D[]>;
  landmarkGroup?: THREE.Group;
  landmarkMarkers?: Map<string, THREE.Object3D>;
  dispose: () => void;
}

export interface MaterialBaseline {
  transparent: boolean;
  opacity: number;
  depthWrite: boolean;
}

export type LayerVisibilityListener = (state: LayerVisibilityState) => void;

const LAYER_BASELINE_KEY = '__layerBaseline';

function clampOpacity(value: number): number {
  if (!Number.isFinite(value)) {
    return 1.0;
  }
  return Math.max(0, Math.min(1, value));
}

export function cloneLayerVisibilityState(state: LayerVisibilityState): LayerVisibilityState {
  return {
    bone: Boolean(state.bone),
    muscle: Boolean(state.muscle),
    vessel: Boolean(state.vessel),
    artery: Boolean(state.artery),
    vein: Boolean(state.vein),
    opacity: {
      bone: clampOpacity(state.opacity.bone),
      muscle: clampOpacity(state.opacity.muscle),
      vessel: clampOpacity(state.opacity.vessel),
    },
  };
}

function isAnatomicalSystem(value: unknown): value is AnatomicalSystem {
  return value === 'bone' || value === 'muscle' || value === 'vessel';
}

function isVesselKind(value: unknown): value is VesselKind {
  return value === 'artery' || value === 'vein';
}

function isMeshObject(obj: THREE.Object3D): obj is THREE.Mesh {
  return Boolean((obj as THREE.Mesh).isMesh);
}

/**
 * Checks whether an Object3D and all of its ancestors are visible and not fully transparent.
 * Required in three@0.187.0 because THREE.Raycaster ignores Object3D.visible during traversal.
 */
export function isObjectVisibleInHierarchy(
  obj: THREE.Object3D,
  state?: LayerVisibilityState,
): boolean {
  let curr: THREE.Object3D | null = obj;
  while (curr !== null) {
    if (!curr.visible) {
      return false;
    }

    if (state) {
      const sys = curr.userData?.system;
      if (isAnatomicalSystem(sys)) {
        if (!state[sys] || state.opacity[sys] <= 0) {
          return false;
        }
      }

      const kind = curr.userData?.vesselKind;
      if (kind === 'artery' && (!state.vessel || !state.artery)) {
        return false;
      }
      if (kind === 'vein' && (!state.vessel || !state.vein)) {
        return false;
      }
    }

    curr = curr.parent;
  }

  if (isMeshObject(obj) && obj.material) {
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    if (mats.length > 0 && mats.every((m) => !m.visible || m.opacity <= 0)) {
      return false;
    }
  }

  return true;
}

export class LayerManager {
  private state: LayerVisibilityState;
  private layers: AnatomyLayerGroups | null = null;
  private readonly materialBaselines = new WeakMap<THREE.Material, MaterialBaseline>();
  private readonly crossSystemClones = new Set<THREE.Material>();
  private readonly listeners = new Set<LayerVisibilityListener>();

  constructor(initialState: LayerVisibilityState = DEFAULT_LAYER_VISIBILITY) {
    this.state = cloneLayerVisibilityState(initialState);
  }

  setLayers(layers: AnatomyLayerGroups | null): void {
    this.disposeCrossSystemClones();
    this.layers = layers;

    if (this.layers) {
      this.captureBaselinesAndIsolateSystems(this.layers);
      this.applyVisibilityToLayers();
    }
  }

  getLayers(): AnatomyLayerGroups | null {
    return this.layers;
  }

  setVisibility(state: LayerVisibilityState): void {
    this.state = cloneLayerVisibilityState(state);
    this.applyVisibilityToLayers();
    const snapshot = this.getVisibility();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  getVisibility(): LayerVisibilityState {
    return cloneLayerVisibilityState(this.state);
  }

  getVisibleLayerIds(): AnatomicalSystem[] {
    return ANATOMICAL_SYSTEMS.filter((sys) => {
      if (!this.state[sys]) {
        return false;
      }
      if (sys === 'vessel') {
        return this.state.artery || this.state.vein;
      }
      return true;
    });
  }

  getVisibleRaycastRoots(): THREE.Object3D[] {
    if (!this.layers) {
      return [];
    }
    const roots: THREE.Object3D[] = [];
    for (const sys of ANATOMICAL_SYSTEMS) {
      const group = this.layers.groups[sys];
      if (!group) {
        continue;
      }
      if (!this.state[sys] || !group.visible || this.state.opacity[sys] <= 0) {
        continue;
      }
      if (sys === 'vessel' && !this.state.artery && !this.state.vein) {
        continue;
      }
      roots.push(group);
    }
    return roots;
  }

  isStructureVisible(structure: Pick<AnatomyStructure, 'system' | 'vesselKind'>): boolean {
    if (!this.state[structure.system] || this.state.opacity[structure.system] <= 0) {
      return false;
    }
    if (structure.system === 'vessel') {
      if (structure.vesselKind === 'artery') {
        return this.state.artery;
      }
      if (structure.vesselKind === 'vein') {
        return this.state.vein;
      }
      return this.state.artery || this.state.vein;
    }
    return true;
  }

  isObjectVisibleInHierarchy(obj: THREE.Object3D): boolean {
    return isObjectVisibleInHierarchy(obj, this.state);
  }

  onVisibilityChange(listener: LayerVisibilityListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  dispose(): void {
    this.disposeCrossSystemClones();
    this.listeners.clear();
    this.layers = null;
  }

  private disposeCrossSystemClones(): void {
    for (const mat of this.crossSystemClones) {
      mat.dispose();
    }
    this.crossSystemClones.clear();
  }

  private captureBaselinesAndIsolateSystems(layers: AnatomyLayerGroups): void {
    const seenInSystem = new Map<THREE.Material, AnatomicalSystem>();

    for (const system of ANATOMICAL_SYSTEMS) {
      const group = layers.groups[system];
      if (!group) {
        continue;
      }

      group.traverse((obj) => {
        if (!isMeshObject(obj) || !obj.material) {
          return;
        }

        if (Array.isArray(obj.material)) {
          let replaced = false;
          const nextMaterials = obj.material.map((mat) => {
            const ownerSystem = seenInSystem.get(mat);
            if (ownerSystem && ownerSystem !== system) {
              const cloned = mat.clone();
              this.crossSystemClones.add(cloned);
              replaced = true;
              seenInSystem.set(cloned, system);
              this.recordMaterialBaseline(cloned);
              return cloned;
            }
            seenInSystem.set(mat, system);
            this.recordMaterialBaseline(mat);
            return mat;
          });
          if (replaced) {
            obj.material = nextMaterials;
          }
          return;
        }

        const mat = obj.material;
        const ownerSystem = seenInSystem.get(mat);
        if (ownerSystem && ownerSystem !== system) {
          const cloned = mat.clone();
          this.crossSystemClones.add(cloned);
          obj.material = cloned;
          seenInSystem.set(cloned, system);
          this.recordMaterialBaseline(cloned);
        } else {
          seenInSystem.set(mat, system);
          this.recordMaterialBaseline(mat);
        }
      });
    }
  }

  private recordMaterialBaseline(mat: THREE.Material): MaterialBaseline {
    const userBaseline = mat.userData?.[LAYER_BASELINE_KEY] as MaterialBaseline | undefined;
    if (
      userBaseline &&
      typeof userBaseline.transparent === 'boolean' &&
      typeof userBaseline.opacity === 'number' &&
      typeof userBaseline.depthWrite === 'boolean'
    ) {
      if (!this.materialBaselines.has(mat)) {
        this.materialBaselines.set(mat, { ...userBaseline });
      }
      return userBaseline;
    }

    const existing = this.materialBaselines.get(mat);
    if (existing) {
      if (!mat.userData) {
        mat.userData = {};
      }
      mat.userData[LAYER_BASELINE_KEY] = { ...existing };
      return existing;
    }

    const captured: MaterialBaseline = {
      transparent: Boolean(mat.transparent),
      opacity: typeof mat.opacity === 'number' && Number.isFinite(mat.opacity) ? mat.opacity : 1.0,
      depthWrite: Boolean(mat.depthWrite),
    };
    this.materialBaselines.set(mat, captured);
    if (!mat.userData) {
      mat.userData = {};
    }
    mat.userData[LAYER_BASELINE_KEY] = { ...captured };
    return captured;
  }

  private applyVisibilityToLayers(): void {
    if (!this.layers) {
      return;
    }

    for (const system of ANATOMICAL_SYSTEMS) {
      const group = this.layers.groups[system];
      if (!group) {
        continue;
      }

      const groupVisible =
        system === 'vessel'
          ? this.state.vessel && (this.state.artery || this.state.vein)
          : this.state[system];
      group.visible = groupVisible;

      const targetOpacity = clampOpacity(this.state.opacity[system]);

      group.traverse((obj) => {
        if (system === 'vessel' && obj !== group) {
          let kind: VesselKind | undefined = isVesselKind(obj.userData?.vesselKind)
            ? obj.userData.vesselKind
            : undefined;
          if (!kind && typeof obj.userData?.structureId === 'string') {
            kind = getStructureById(obj.userData.structureId)?.vesselKind;
          }
          if (kind === 'artery') {
            obj.visible = this.state.vessel && this.state.artery;
          } else if (kind === 'vein') {
            obj.visible = this.state.vessel && this.state.vein;
          }
        }

        if (!isMeshObject(obj) || !obj.material) {
          return;
        }

        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          const baseline = this.recordMaterialBaseline(mat);
          let nextTransparent: boolean;
          let nextOpacity: number;
          let nextDepthWrite: boolean;

          if (targetOpacity < 1.0) {
            nextTransparent = true;
            nextOpacity = baseline.opacity * targetOpacity;
            nextDepthWrite = targetOpacity >= 0.99 ? baseline.depthWrite : false;
          } else {
            nextTransparent = baseline.transparent;
            nextOpacity = baseline.opacity;
            nextDepthWrite = baseline.depthWrite;
          }

          const transparentChanged = mat.transparent !== nextTransparent;
          mat.transparent = nextTransparent;
          mat.opacity = nextOpacity;
          mat.depthWrite = nextDepthWrite;
          if (transparentChanged) {
            mat.needsUpdate = true;
          }
        }
      });
    }
  }
}
