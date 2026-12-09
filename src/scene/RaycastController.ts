import * as THREE from 'three';
import { getStructureById } from '../data/anatomyRegistry';
import {
  getBoneLandmarkInstanceById,
  type BoneLandmarkInstance,
} from '../data/boneLandmarks';
import type { AnatomyStructure } from '../types/anatomy';
import {
  isObjectVisibleInHierarchy,
  type AnatomyLayerGroups,
  type LayerManager,
} from './LayerManager';

export { isObjectVisibleInHierarchy };

export interface PointerSurface {
  getBoundingClientRect: () => { left: number; top: number; width: number; height: number };
  addEventListener: (
    type: string,
    listener: (event: PointerEventLike) => void,
    options?: AddEventListenerOptions | boolean,
  ) => void;
  removeEventListener: (
    type: string,
    listener: (event: PointerEventLike) => void,
    options?: AddEventListenerOptions | boolean,
  ) => void;
  style?: { cursor: string };
}

export interface PointerEventLike {
  clientX: number;
  clientY: number;
  button?: number;
  buttons?: number;
  pointerId?: number;
  pointerType?: string;
}

export interface RaycastControllerCallbacks {
  onHover?: (structure: AnatomyStructure | null, screenPos?: { x: number; y: number }) => void;
  onSelect?: (structure: AnatomyStructure | null) => void;
  onHoverLandmark?: (
    landmark: BoneLandmarkInstance | null,
    screenPos?: { x: number; y: number },
  ) => void;
  onSelectLandmark?: (landmark: BoneLandmarkInstance | null) => void;
}

export interface RaycastHitResult {
  object: THREE.Object3D;
  structure: AnatomyStructure;
  point: THREE.Vector3;
  distance: number;
  landmark?: BoneLandmarkInstance;
}

interface HighlightMaterialBaseline {
  hasEmissive: boolean;
  emissive?: THREE.Color;
  emissiveIntensity?: number;
  hasColor: boolean;
  color?: THREE.Color;
}

const CLICK_DRAG_THRESHOLD_PX = 5;
const TOUCH_TAP_THRESHOLD_PX = 14;
const SELECTED_EMISSIVE_COLOR = 0x00d8ff;
const SELECTED_EMISSIVE_INTENSITY = 0.72;
const HOVER_EMISSIVE_COLOR = 0xffb703;
const HOVER_EMISSIVE_INTENSITY = 0.45;

function isMeshObject(obj: THREE.Object3D): obj is THREE.Mesh {
  return Boolean((obj as THREE.Mesh).isMesh);
}

function hasEmissiveMaterial(
  mat: THREE.Material,
): mat is THREE.Material & { emissive: THREE.Color; emissiveIntensity?: number } {
  const candidate = mat as unknown as { emissive?: unknown };
  return Boolean(candidate.emissive && candidate.emissive instanceof THREE.Color);
}

function hasColorMaterial(mat: THREE.Material): mat is THREE.Material & { color: THREE.Color } {
  const candidate = mat as unknown as { color?: unknown };
  return Boolean(candidate.color && candidate.color instanceof THREE.Color);
}

function resolveStructureId(object: THREE.Object3D, root: THREE.Object3D): string | null {
  let curr: THREE.Object3D | null = object;
  while (curr !== null) {
    const id = curr.userData?.structureId;
    if (typeof id === 'string' && id.length > 0) {
      return id;
    }
    if (curr === root) {
      break;
    }
    curr = curr.parent;
  }
  return null;
}

function resolveLandmark(object: THREE.Object3D): BoneLandmarkInstance | null {
  let curr: THREE.Object3D | null = object;
  while (curr !== null) {
    const id = curr.userData?.landmarkId;
    if (typeof id === 'string' && id.length > 0) {
      return getBoneLandmarkInstanceById(id) ?? null;
    }
    curr = curr.parent;
  }
  return null;
}

export class RaycastController {
  private readonly camera: THREE.Camera;
  private readonly layerManager: LayerManager;
  private readonly domElement: PointerSurface | null;
  private callbacks: RaycastControllerCallbacks;

  private readonly raycaster = new THREE.Raycaster();
  private readonly ndcVec = new THREE.Vector2();
  private layers: AnatomyLayerGroups | null = null;

  private selectedStructureId: string | null = null;
  private hoveredStructureId: string | null = null;
  private pointerDownState: { x: number; y: number; pointerId?: number } | null = null;

  private readonly meshOriginals = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private readonly ownedClones = new Set<THREE.Material>();
  private readonly cloneBaselines = new WeakMap<THREE.Material, HighlightMaterialBaseline>();

  private readonly unsubscribeVisibility: () => void;
  private disposed = false;

  private readonly boundPointerDown = (event: PointerEventLike): void => {
    this.handlePointerDown(event.clientX, event.clientY, event.button, event.pointerId);
  };

  private readonly boundPointerUp = (event: PointerEventLike): void => {
    this.handlePointerUp(
      event.clientX,
      event.clientY,
      event.button,
      event.pointerId,
      event.pointerType,
    );
  };

  private readonly boundPointerMove = (event: PointerEventLike): void => {
    if (event.pointerType === 'touch') {
      return;
    }
    this.handlePointerMove(event.clientX, event.clientY, event.buttons);
  };

  private readonly boundPointerLeave = (): void => {
    this.handlePointerLeave();
  };

  constructor(
    camera: THREE.Camera,
    layerManager: LayerManager,
    domElement?: PointerSurface | null,
    callbacks: RaycastControllerCallbacks = {},
  ) {
    this.camera = camera;
    this.layerManager = layerManager;
    this.domElement = domElement ?? null;
    this.callbacks = callbacks;

    if (this.domElement) {
      this.domElement.addEventListener('pointerdown', this.boundPointerDown);
      this.domElement.addEventListener('pointerup', this.boundPointerUp);
      this.domElement.addEventListener('pointermove', this.boundPointerMove);
      this.domElement.addEventListener('pointerleave', this.boundPointerLeave);
      this.domElement.addEventListener('pointercancel', this.boundPointerLeave);
    }

    this.unsubscribeVisibility = this.layerManager.onVisibilityChange(() => {
      this.reconcileVisibilityChange();
    });
  }

  setCallbacks(callbacks: RaycastControllerCallbacks): void {
    this.callbacks = callbacks;
  }

  setLayers(layers: AnatomyLayerGroups | null): void {
    this.restoreClonedMaterials();
    this.layers = layers;
    if (this.layers) {
      if (this.hoveredStructureId) {
        this.applyVisualState(this.hoveredStructureId);
      }
      if (this.selectedStructureId) {
        this.applyVisualState(this.selectedStructureId);
      }
    }
  }

  setSelectedStructureId(id: string | null): void {
    if (this.selectedStructureId === id) {
      return;
    }
    const prevId = this.selectedStructureId;
    this.selectedStructureId = id;
    if (prevId) {
      this.applyVisualState(prevId);
    }
    if (id) {
      this.applyVisualState(id);
    }
  }

  getSelectedStructureId(): string | null {
    return this.selectedStructureId;
  }

  getHoveredStructureId(): string | null {
    return this.hoveredStructureId;
  }

  /**
   * Yalnızca gerçekten görünür olan kemik bölümü işaretçilerini döndürür.
   * Tüm işaretçi grubunu ışın testine sokmak, gizli yüzlerce mesh nedeniyle
   * her hover'ı yavaşlatır.
   */
  private getVisibleLandmarkRoots(): THREE.Object3D[] {
    const group = this.layers?.landmarkGroup;
    const markers = this.layers?.landmarkMarkers;
    if (!group || !markers || !group.visible) {
      return [];
    }
    const roots: THREE.Object3D[] = [];
    for (const marker of markers.values()) {
      if (marker.visible) {
        roots.push(marker);
      }
    }
    return roots;
  }

  raycastAtNdc(ndcX: number, ndcY: number): RaycastHitResult | null {
    if (this.disposed || !this.layers || !Number.isFinite(ndcX) || !Number.isFinite(ndcY)) {
      return null;
    }
    const roots = this.layerManager.getVisibleRaycastRoots();
    const landmarkRoots = this.getVisibleLandmarkRoots();
    if (roots.length === 0 && landmarkRoots.length === 0) {
      return null;
    }
    roots.push(...landmarkRoots);

    this.camera.updateMatrixWorld();
    this.layers.root.updateMatrixWorld(true);
    if (landmarkRoots.length > 0) {
      this.layers.landmarkGroup?.updateMatrixWorld(true);
    }

    this.ndcVec.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.ndcVec, this.camera);

    const rawHits = this.raycaster.intersectObjects(roots, true);
    for (const hit of rawHits) {
      if (!this.layerManager.isObjectVisibleInHierarchy(hit.object)) {
        continue;
      }
      const landmark = resolveLandmark(hit.object);
      if (landmark) {
        const structure = getStructureById(landmark.boneStructureId);
        if (!structure || !this.layerManager.isStructureVisible(structure)) {
          continue;
        }
        return {
          object: hit.object,
          structure,
          point: hit.point.clone(),
          distance: hit.distance,
          landmark,
        };
      }
      const structureId = resolveStructureId(hit.object, this.layers.root);
      if (!structureId) {
        continue;
      }
      const structure = getStructureById(structureId);
      if (!structure || !this.layerManager.isStructureVisible(structure)) {
        continue;
      }
      return {
        object: hit.object,
        structure,
        point: hit.point.clone(),
        distance: hit.distance,
      };
    }

    return null;
  }

  raycastAllAtNdc(ndcX: number, ndcY: number): RaycastHitResult[] {
    if (this.disposed || !this.layers || !Number.isFinite(ndcX) || !Number.isFinite(ndcY)) {
      return [];
    }
    const roots = this.layerManager.getVisibleRaycastRoots();
    if (roots.length === 0) {
      return [];
    }

    this.camera.updateMatrixWorld();
    this.layers.root.updateMatrixWorld(true);

    this.ndcVec.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.ndcVec, this.camera);

    const rawHits = this.raycaster.intersectObjects(roots, true);
    const results: RaycastHitResult[] = [];
    for (const hit of rawHits) {
      if (!this.layerManager.isObjectVisibleInHierarchy(hit.object)) {
        continue;
      }
      const structureId = resolveStructureId(hit.object, this.layers.root);
      if (!structureId) {
        continue;
      }
      const structure = getStructureById(structureId);
      if (!structure || !this.layerManager.isStructureVisible(structure)) {
        continue;
      }
      results.push({
        object: hit.object,
        structure,
        point: hit.point.clone(),
        distance: hit.distance,
      });
    }

    return results;
  }

  handlePointerDown(clientX: number, clientY: number, button = 0, pointerId?: number): void {
    if (this.disposed || button !== 0) {
      return;
    }
    this.pointerDownState = { x: clientX, y: clientY, pointerId };
  }

  handlePointerUp(
    clientX: number,
    clientY: number,
    button = 0,
    pointerId?: number,
    pointerType?: string,
  ): void {
    if (this.disposed || button !== 0 || !this.pointerDownState) {
      return;
    }

    if (
      this.pointerDownState.pointerId !== undefined &&
      pointerId !== undefined &&
      this.pointerDownState.pointerId !== pointerId
    ) {
      return;
    }

    const dragDistance = Math.hypot(
      clientX - this.pointerDownState.x,
      clientY - this.pointerDownState.y,
    );
    this.pointerDownState = null;

    const threshold = pointerType === 'touch' ? TOUCH_TAP_THRESHOLD_PX : CLICK_DRAG_THRESHOLD_PX;
    if (dragDistance > threshold) {
      return;
    }

    const coords = this.clientToNdc(clientX, clientY);
    if (!coords) {
      return;
    }

    const hit = this.raycastAtNdc(coords.ndcX, coords.ndcY);
    if (hit) {
      this.setSelectedStructureId(hit.structure.id);
      this.callbacks.onSelect?.(hit.structure);
      this.callbacks.onSelectLandmark?.(hit.landmark ?? null);
    } else {
      this.setSelectedStructureId(null);
      this.callbacks.onSelect?.(null);
      this.callbacks.onSelectLandmark?.(null);
    }
  }

  /**
   * Emits canvas-relative { x: clientX - rect.left, y: clientY - rect.top } in onHover
   * so absolute tooltips inside [data-testid="viewport-3d"] track the pointer accurately.
   */
  handlePointerMove(clientX: number, clientY: number, buttons = 0): void {
    if (this.disposed) {
      return;
    }

    if (buttons !== 0) {
      this.clearHover();
      return;
    }

    const coords = this.clientToNdc(clientX, clientY);
    if (!coords) {
      this.clearHover();
      return;
    }

    const hit = this.raycastAtNdc(coords.ndcX, coords.ndcY);
    if (hit) {
      const prevHovered = this.hoveredStructureId;
      this.hoveredStructureId = hit.structure.id;
      if (prevHovered && prevHovered !== hit.structure.id) {
        this.applyVisualState(prevHovered);
      }
      this.applyVisualState(hit.structure.id);
      this.setCursor('pointer');
      this.callbacks.onHover?.(hit.structure, coords.screenPos);
      this.callbacks.onHoverLandmark?.(hit.landmark ?? null, coords.screenPos);
    } else {
      this.clearHover();
    }
  }

  handlePointerLeave(): void {
    this.pointerDownState = null;
    this.clearHover();
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;

    if (this.domElement) {
      this.domElement.removeEventListener('pointerdown', this.boundPointerDown);
      this.domElement.removeEventListener('pointerup', this.boundPointerUp);
      this.domElement.removeEventListener('pointermove', this.boundPointerMove);
      this.domElement.removeEventListener('pointerleave', this.boundPointerLeave);
      this.domElement.removeEventListener('pointercancel', this.boundPointerLeave);
    }

    this.unsubscribeVisibility();
    this.setCursor('grab');
    this.restoreClonedMaterials();
    this.selectedStructureId = null;
    this.hoveredStructureId = null;
    this.pointerDownState = null;
    this.layers = null;
  }

  private clearHover(): void {
    const prevHovered = this.hoveredStructureId;
    if (prevHovered !== null) {
      this.hoveredStructureId = null;
      this.applyVisualState(prevHovered);
      this.setCursor('grab');
      this.callbacks.onHover?.(null);
      this.callbacks.onHoverLandmark?.(null);
    } else {
      this.setCursor('grab');
    }
  }

  private setCursor(cursor: string): void {
    if (this.domElement?.style) {
      this.domElement.style.cursor = cursor;
    }
  }

  private clientToNdc(
    clientX: number,
    clientY: number,
  ): { ndcX: number; ndcY: number; screenPos: { x: number; y: number } } | null {
    if (!this.domElement) {
      return null;
    }
    const rect = this.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }

    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    return {
      ndcX: (localX / rect.width) * 2 - 1,
      ndcY: -(localY / rect.height) * 2 + 1,
      screenPos: { x: localX, y: localY },
    };
  }

  private reconcileVisibilityChange(): void {
    if (this.hoveredStructureId) {
      const hoveredStructure = getStructureById(this.hoveredStructureId);
      if (!hoveredStructure || !this.layerManager.isStructureVisible(hoveredStructure)) {
        this.clearHover();
      }
    }

    if (this.selectedStructureId) {
      const selectedStructure = getStructureById(this.selectedStructureId);
      if (!selectedStructure || !this.layerManager.isStructureVisible(selectedStructure)) {
        const prevId = this.selectedStructureId;
        this.selectedStructureId = null;
        this.applyVisualState(prevId);
        this.callbacks.onSelect?.(null);
      }
    }
  }

  private collectStructureMeshes(structureId: string): THREE.Mesh[] {
    if (!this.layers) {
      return [];
    }
    const entries = this.layers.meshByStructureId.get(structureId);
    if (!entries || entries.length === 0) {
      return [];
    }

    const meshes: THREE.Mesh[] = [];
    const seen = new Set<THREE.Mesh>();
    for (const rootObj of entries) {
      rootObj.traverse((child) => {
        if (isMeshObject(child) && !seen.has(child)) {
          seen.add(child);
          meshes.push(child);
        }
      });
    }
    return meshes;
  }

  private ensureIsolatedMeshMaterials(mesh: THREE.Mesh): THREE.Material[] {
    if (!mesh.material) {
      return [];
    }

    if (!this.meshOriginals.has(mesh)) {
      this.meshOriginals.set(mesh, mesh.material);
      if (Array.isArray(mesh.material)) {
        const clones = mesh.material.map((m) => this.cloneMaterialWithBaseline(m));
        mesh.material = clones;
        return clones;
      }
      const cloned = this.cloneMaterialWithBaseline(mesh.material);
      mesh.material = cloned;
      return [cloned];
    }

    return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  }

  private cloneMaterialWithBaseline(source: THREE.Material): THREE.Material {
    const cloned = source.clone();
    this.ownedClones.add(cloned);

    const baseline: HighlightMaterialBaseline = {
      hasEmissive: hasEmissiveMaterial(cloned),
      hasColor: hasColorMaterial(cloned),
    };
    if (hasEmissiveMaterial(cloned)) {
      baseline.emissive = cloned.emissive.clone();
      baseline.emissiveIntensity =
        typeof cloned.emissiveIntensity === 'number' ? cloned.emissiveIntensity : 1;
    }
    if (hasColorMaterial(cloned)) {
      baseline.color = cloned.color.clone();
    }
    this.cloneBaselines.set(cloned, baseline);
    return cloned;
  }

  private applyVisualState(structureId: string): void {
    const meshes = this.collectStructureMeshes(structureId);
    if (meshes.length === 0) {
      return;
    }

    const isSelected = this.selectedStructureId === structureId;
    const isHovered = this.hoveredStructureId === structureId;

    if (!isSelected && !isHovered) {
      for (const mesh of meshes) {
        if (!this.meshOriginals.has(mesh) || !mesh.material) {
          continue;
        }
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
          const baseline = this.cloneBaselines.get(mat);
          if (!baseline) {
            continue;
          }
          if (baseline.hasEmissive && hasEmissiveMaterial(mat) && baseline.emissive) {
            mat.emissive.copy(baseline.emissive);
            if (baseline.emissiveIntensity !== undefined) {
              mat.emissiveIntensity = baseline.emissiveIntensity;
            }
          } else if (baseline.hasColor && hasColorMaterial(mat) && baseline.color) {
            mat.color.copy(baseline.color);
          }
        }
      }
      return;
    }

    const highlightHex = isSelected ? SELECTED_EMISSIVE_COLOR : HOVER_EMISSIVE_COLOR;
    const highlightIntensity = isSelected ? SELECTED_EMISSIVE_INTENSITY : HOVER_EMISSIVE_INTENSITY;

    for (const mesh of meshes) {
      const mats = this.ensureIsolatedMeshMaterials(mesh);
      for (const mat of mats) {
        const baseline = this.cloneBaselines.get(mat);
        if (hasEmissiveMaterial(mat)) {
          mat.emissive.setHex(highlightHex);
          mat.emissiveIntensity = highlightIntensity;
        } else if (baseline?.hasColor && hasColorMaterial(mat) && baseline.color) {
          mat.color.copy(baseline.color).lerp(new THREE.Color(highlightHex), isSelected ? 0.55 : 0.38);
        }
      }
    }
  }

  private restoreClonedMaterials(): void {
    for (const [mesh, original] of this.meshOriginals.entries()) {
      mesh.material = original;
    }
    this.meshOriginals.clear();
    for (const clone of this.ownedClones) {
      clone.dispose();
    }
    this.ownedClones.clear();
  }
}
