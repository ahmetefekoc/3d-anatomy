import * as THREE from 'three';
import { getAllActiveStructures, getStructureById } from '../data/anatomyRegistry';
import { BONE_LANDMARK_INSTANCES } from '../data/boneLandmarks';
import type {
  AnatomicalSystem,
  BodyRegion,
  Laterality,
  Vec3Tuple,
  VesselKind,
} from '../types/anatomy';
import type { AnatomyLayerGroups, LayerManager } from './LayerManager';
import type { RaycastController } from './RaycastController';

export interface RenderableStructureInfo {
  id: string;
  system: AnatomicalSystem;
  vesselKind?: VesselKind;
  region: BodyRegion;
  laterality: Laterality;
  latinName: string;
  turkishName: string;
}

export interface BoneLandmarkInfo {
  instanceId: string;
  definitionId: string;
  boneStructureId: string;
  boneLatinName: string;
  boneTurkishName: string;
  latinName: string;
  turkishName: string;
  region: BodyRegion;
  laterality: Laterality;
}

export interface ScreenProjectionResult {
  x: number;
  y: number;
  visible: boolean;
  occluded: boolean;
  hitId: string | null;
}

export interface AnatomyDebugBridge {
  isReady: () => boolean;
  getCameraState: () => { position: Vec3Tuple; target: Vec3Tuple; fov: number };
  getVisibleLayerIds: () => AnatomicalSystem[];
  getSelectedStructureId: () => string | null;
  getSelectedLandmarkId: () => string | null;
  listRenderableStructures: () => RenderableStructureInfo[];
  listBoneLandmarks: () => BoneLandmarkInfo[];
  projectStructureToScreen: (id: string) => ScreenProjectionResult | null;
  projectLandmarkToScreen: (instanceId: string) => ScreenProjectionResult | null;
  focusStructure: (id: string) => boolean;
  focusLandmark: (instanceId: string) => boolean;
  setCameraView: (position: Vec3Tuple, target: Vec3Tuple) => void;
}

export interface TestBridgeTarget {
  isReady: () => boolean;
  getCameraState: () => { position: Vec3Tuple; target: Vec3Tuple; fov: number };
  getVisibleLayerIds: () => AnatomicalSystem[];
  getSelectedStructureId: () => string | null;
  getSelectedLandmarkId?: () => string | null;
  getLayers: () => AnatomyLayerGroups | null;
  getCamera: () => THREE.Camera;
  getDomElement: () => {
    getBoundingClientRect: () => { left: number; top: number; width: number; height: number };
  };
  getLayerManager: () => LayerManager;
  getRaycastController: () => RaycastController;
  focusStructure: (id: string) => boolean;
  focusLandmark?: (instanceId: string) => boolean;
  setCameraView: (position: Vec3Tuple, target: Vec3Tuple) => void;
}

declare global {
  interface Window {
    __ANATOMY_DEBUG__?: AnatomyDebugBridge;
  }
}

const MIN_TOTAL_SURFACE_SAMPLES = 48;
const MIN_SCAN_TRIANGLES_PER_MESH = 12;

function pickEvenly<T>(items: T[], maxCount: number): T[] {
  if (items.length <= maxCount) {
    return items;
  }
  const picked: T[] = [];
  for (let i = 0; i < maxCount; i += 1) {
    const idx = Math.floor((i * items.length) / maxCount);
    picked.push(items[idx]);
  }
  return picked;
}

function interleaveSamples(perMeshLists: THREE.Vector3[][], maxTotal: number): THREE.Vector3[] {
  const result: THREE.Vector3[] = [];
  let round = 0;
  while (result.length < maxTotal) {
    let addedInRound = false;
    for (const list of perMeshLists) {
      if (round < list.length) {
        result.push(list[round]);
        addedInRound = true;
        if (result.length >= maxTotal) {
          break;
        }
      }
    }
    if (!addedInRound) {
      break;
    }
    round += 1;
  }
  return result;
}

function isMeshObject(obj: THREE.Object3D): obj is THREE.Mesh {
  return Boolean((obj as THREE.Mesh).isMesh);
}

function isMaterialDoubleSided(material: THREE.Material | THREE.Material[] | undefined): boolean {
  if (!material) {
    return false;
  }
  if (Array.isArray(material)) {
    return material.some((m) => m.side !== THREE.FrontSide);
  }
  return material.side !== THREE.FrontSide;
}

export class TestBridge implements AnatomyDebugBridge {
  private readonly target: TestBridgeTarget;
  readonly bridge: AnatomyDebugBridge;
  private disposed = false;

  constructor(target: TestBridgeTarget) {
    this.target = target;
    this.bridge = {
      isReady: () => this.isReady(),
      getCameraState: () => this.getCameraState(),
      getVisibleLayerIds: () => this.getVisibleLayerIds(),
      getSelectedStructureId: () => this.getSelectedStructureId(),
      getSelectedLandmarkId: () => this.getSelectedLandmarkId(),
      listRenderableStructures: () => this.listRenderableStructures(),
      listBoneLandmarks: () => this.listBoneLandmarks(),
      projectStructureToScreen: (id: string) => this.projectStructureToScreen(id),
      projectLandmarkToScreen: (instanceId: string) =>
        this.projectLandmarkToScreen(instanceId),
      focusStructure: (id: string) => this.focusStructure(id),
      focusLandmark: (instanceId: string) => this.focusLandmark(instanceId),
      setCameraView: (position: Vec3Tuple, targetPos: Vec3Tuple) =>
        this.setCameraView(position, targetPos),
    };

    if (typeof window !== 'undefined') {
      window.__ANATOMY_DEBUG__ = this.bridge;
    }
  }

  isReady(): boolean {
    return !this.disposed && this.target.isReady();
  }

  getCameraState(): { position: Vec3Tuple; target: Vec3Tuple; fov: number } {
    return this.target.getCameraState();
  }

  getVisibleLayerIds(): AnatomicalSystem[] {
    return this.target.getVisibleLayerIds();
  }

  getSelectedStructureId(): string | null {
    return this.target.getSelectedStructureId();
  }

  getSelectedLandmarkId(): string | null {
    return this.target.getSelectedLandmarkId?.() ?? null;
  }

  focusStructure(id: string): boolean {
    return this.target.focusStructure(id);
  }

  focusLandmark(instanceId: string): boolean {
    return this.target.focusLandmark?.(instanceId) ?? false;
  }

  setCameraView(position: Vec3Tuple, targetPos: Vec3Tuple): void {
    this.target.setCameraView(position, targetPos);
  }

  listRenderableStructures(): RenderableStructureInfo[] {
    const layers = this.target.getLayers();
    if (!layers) {
      return [];
    }

    const result: RenderableStructureInfo[] = [];
    for (const s of getAllActiveStructures()) {
      if (!layers.meshByStructureId.has(s.id)) {
        continue;
      }
      result.push({
        id: s.id,
        system: s.system,
        ...(s.vesselKind ? { vesselKind: s.vesselKind } : {}),
        region: s.region,
        laterality: s.laterality,
        latinName: s.latinName,
        turkishName: s.turkishName,
      });
    }
    return result;
  }

  listBoneLandmarks(): BoneLandmarkInfo[] {
    return BONE_LANDMARK_INSTANCES.map((instance) => ({
      instanceId: instance.instanceId,
      definitionId: instance.definitionId,
      boneStructureId: instance.boneStructureId,
      boneLatinName: instance.boneLatinName,
      boneTurkishName: instance.boneTurkishName,
      latinName: instance.latinName,
      turkishName: instance.turkishName,
      region: instance.boneRegion,
      laterality: instance.laterality,
    }));
  }

  projectStructureToScreen(id: string): ScreenProjectionResult | null {
    if (this.disposed) {
      return null;
    }

    const structure = getStructureById(id);
    const layers = this.target.getLayers();
    if (!structure || !layers) {
      return null;
    }

    const objects = layers.meshByStructureId.get(id);
    if (!objects || objects.length === 0) {
      return null;
    }

    const rect = this.target.getDomElement().getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }

    const camera = this.target.getCamera();
    const layerManager = this.target.getLayerManager();
    const raycastController = this.target.getRaycastController();

    camera.updateMatrixWorld();
    layers.root.updateMatrixWorld(true);

    const visibleMeshes: THREE.Mesh[] = [];
    const seenMeshes = new Set<THREE.Mesh>();
    for (const obj of objects) {
      obj.traverse((child) => {
        if (
          isMeshObject(child) &&
          !seenMeshes.has(child) &&
          layerManager.isObjectVisibleInHierarchy(child)
        ) {
          seenMeshes.add(child);
          visibleMeshes.push(child);
        }
      });
    }

    const projectWorldPoint = (worldPos: THREE.Vector3) => {
      const ndc = worldPos.clone().project(camera);
      const x = rect.left + (ndc.x * 0.5 + 0.5) * rect.width;
      const y = rect.top + (-ndc.y * 0.5 + 0.5) * rect.height;
      const inFrustum =
        ndc.z >= -1 &&
        ndc.z <= 1 &&
        Math.abs(ndc.x) <= 0.99 &&
        Math.abs(ndc.y) <= 0.99 &&
        x >= rect.left + 1 &&
        x <= rect.left + rect.width - 1 &&
        y >= rect.top + 1 &&
        y <= rect.top + rect.height - 1;

      const hits = raycastController.raycastAllAtNdc(ndc.x, ndc.y);
      const firstHitId = hits[0]?.structure.id ?? null;
      const containsTarget = hits.some((h) => h.structure.id === id);

      return { x, y, inFrustum, firstHitId, containsTarget };
    };

    if (!layerManager.isStructureVisible(structure) || visibleMeshes.length === 0) {
      const fallback = projectWorldPoint(new THREE.Vector3(...structure.boundsCenter));
      return {
        x: fallback.x,
        y: fallback.y,
        visible: false,
        occluded: fallback.firstHitId !== null,
        hitId: fallback.firstHitId,
      };
    }

    const candidates = this.sampleSurfacePoints(visibleMeshes, camera.position);
    let bestOccludedWithTarget: ScreenProjectionResult | null = null;
    let bestOccludedAny: ScreenProjectionResult | null = null;
    let bestOnScreenMiss: ScreenProjectionResult | null = null;

    for (const point of candidates) {
      const evaluated = projectWorldPoint(point);
      if (!evaluated.inFrustum) {
        continue;
      }

      if (evaluated.firstHitId === id) {
        return {
          x: evaluated.x,
          y: evaluated.y,
          visible: true,
          occluded: false,
          hitId: id,
        };
      }

      if (evaluated.firstHitId !== null) {
        const occludedResult: ScreenProjectionResult = {
          x: evaluated.x,
          y: evaluated.y,
          visible: true,
          occluded: true,
          hitId: evaluated.firstHitId,
        };
        if (evaluated.containsTarget && !bestOccludedWithTarget) {
          bestOccludedWithTarget = occludedResult;
        } else if (!bestOccludedAny) {
          bestOccludedAny = occludedResult;
        }
      } else if (!bestOnScreenMiss) {
        bestOnScreenMiss = {
          x: evaluated.x,
          y: evaluated.y,
          visible: true,
          occluded: false,
          hitId: null,
        };
      }
    }

    if (bestOccludedWithTarget) {
      return bestOccludedWithTarget;
    }
    if (bestOccludedAny) {
      return bestOccludedAny;
    }
    if (bestOnScreenMiss) {
      return bestOnScreenMiss;
    }

    const fallback = projectWorldPoint(new THREE.Vector3(...structure.boundsCenter));
    return {
      x: fallback.x,
      y: fallback.y,
      visible: fallback.inFrustum,
      occluded: fallback.inFrustum && fallback.firstHitId !== null && fallback.firstHitId !== id,
      hitId: fallback.firstHitId,
    };
  }

  projectLandmarkToScreen(instanceId: string): ScreenProjectionResult | null {
    if (this.disposed) {
      return null;
    }

    const layers = this.target.getLayers();
    const marker = layers?.landmarkMarkers?.get(instanceId);
    const group = layers?.landmarkGroup;
    if (!layers || !marker || !group) {
      return null;
    }

    const rect = this.target.getDomElement().getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }

    const camera = this.target.getCamera();
    const layerManager = this.target.getLayerManager();
    const raycastController = this.target.getRaycastController();

    camera.updateMatrixWorld();
    group.updateMatrixWorld(true);

    const worldPos = marker.getWorldPosition(new THREE.Vector3());
    const ndc = worldPos.clone().project(camera);
    const x = rect.left + (ndc.x * 0.5 + 0.5) * rect.width;
    const y = rect.top + (-ndc.y * 0.5 + 0.5) * rect.height;
    const inFrustum =
      ndc.z >= -1 &&
      ndc.z <= 1 &&
      Math.abs(ndc.x) <= 0.99 &&
      Math.abs(ndc.y) <= 0.99 &&
      x >= rect.left + 1 &&
      x <= rect.left + rect.width - 1 &&
      y >= rect.top + 1 &&
      y <= rect.top + rect.height - 1;
    const markerVisible = layerManager.isObjectVisibleInHierarchy(marker);

    const hit = inFrustum ? raycastController.raycastAtNdc(ndc.x, ndc.y) : null;
    const hitId = hit?.structure.id ?? null;
    const hitLandmarkId = hit?.landmark?.instanceId ?? null;

    return {
      x,
      y,
      visible: markerVisible && inFrustum,
      occluded: hitLandmarkId !== null ? hitLandmarkId !== instanceId : hit !== null,
      hitId,
    };
  }

  dispose(): void {
    this.disposed = true;
    if (typeof window !== 'undefined' && window.__ANATOMY_DEBUG__ === this.bridge) {
      delete window.__ANATOMY_DEBUG__;
    }
  }

  private sampleSurfacePoints(meshes: THREE.Mesh[], cameraPosition: THREE.Vector3): THREE.Vector3[] {
    if (meshes.length === 0) {
      return [];
    }

    const perMeshCap = Math.max(2, Math.ceil(MIN_TOTAL_SURFACE_SAMPLES / meshes.length));
    const totalLimit = Math.max(MIN_TOTAL_SURFACE_SAMPLES, meshes.length * 3);
    const perMeshFront: THREE.Vector3[][] = [];
    const perMeshBackup: THREE.Vector3[][] = [];

    const vA = new THREE.Vector3();
    const vB = new THREE.Vector3();
    const vC = new THREE.Vector3();
    const edge1 = new THREE.Vector3();
    const edge2 = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const toCam = new THREE.Vector3();
    const tempBox = new THREE.Box3();
    const meshCenter = new THREE.Vector3();

    for (const mesh of meshes) {
      const rawMeshFront: THREE.Vector3[] = [];
      const rawMeshBackup: THREE.Vector3[] = [];

      tempBox.setFromObject(mesh);
      const hasMeshCenter = !tempBox.isEmpty();
      if (hasMeshCenter) {
        tempBox.getCenter(meshCenter);
      }

      const posAttr = mesh.geometry?.getAttribute('position');
      if (!posAttr || posAttr.count === 0) {
        if (hasMeshCenter) {
          rawMeshBackup.push(meshCenter.clone());
        }
        perMeshFront.push(rawMeshFront);
        perMeshBackup.push(rawMeshBackup);
        continue;
      }

      const index = mesh.geometry.getIndex();
      const triCount = index ? Math.floor(index.count / 3) : Math.floor(posAttr.count / 3);
      const doubleSided = isMaterialDoubleSided(mesh.material);
      const flipWinding = mesh.matrixWorld.determinant() < 0;

      if (triCount <= 0) {
        const step = Math.max(1, Math.floor(posAttr.count / perMeshCap));
        for (let i = 0; i < posAttr.count && rawMeshBackup.length < perMeshCap; i += step) {
          vA.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
          rawMeshBackup.push(vA.clone());
        }
        if (hasMeshCenter) {
          rawMeshBackup.sort(
            (a, b) => a.distanceToSquared(meshCenter) - b.distanceToSquared(meshCenter)
          );
        }
        perMeshFront.push(rawMeshFront);
        perMeshBackup.push(rawMeshBackup);
        continue;
      }

      const scanBudget = Math.max(MIN_SCAN_TRIANGLES_PER_MESH, perMeshCap * 4);
      const step = Math.max(1, Math.floor(triCount / scanBudget));
      for (let t = 0; t < triCount; t += step) {
        const ia = index ? index.getX(t * 3) : t * 3;
        const ib = index ? index.getX(t * 3 + 1) : t * 3 + 1;
        const ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;

        vA.fromBufferAttribute(posAttr, ia).applyMatrix4(mesh.matrixWorld);
        vB.fromBufferAttribute(posAttr, ib).applyMatrix4(mesh.matrixWorld);
        vC.fromBufferAttribute(posAttr, ic).applyMatrix4(mesh.matrixWorld);

        const centroid = new THREE.Vector3()
          .copy(vA)
          .add(vB)
          .add(vC)
          .multiplyScalar(1 / 3);

        edge1.subVectors(vB, vA);
        edge2.subVectors(vC, vA);
        normal.crossVectors(edge1, edge2);
        if (flipWinding) {
          normal.negate();
        }

        if (!doubleSided && normal.lengthSq() > 1e-12) {
          toCam.subVectors(cameraPosition, centroid);
          if (normal.dot(toCam) <= 0) {
            rawMeshBackup.push(centroid);
            continue;
          }
        }

        rawMeshFront.push(centroid);
      }

      if (hasMeshCenter) {
        rawMeshBackup.push(meshCenter.clone());
      }

      const pickedFront = pickEvenly(rawMeshFront, perMeshCap);
      const pickedBackup = pickEvenly(rawMeshBackup, perMeshCap);
      if (hasMeshCenter) {
        const sortByCenterDistSq = (a: THREE.Vector3, b: THREE.Vector3) =>
          a.distanceToSquared(meshCenter) - b.distanceToSquared(meshCenter);
        pickedFront.sort(sortByCenterDistSq);
        pickedBackup.sort(sortByCenterDistSq);
      }

      perMeshFront.push(pickedFront);
      perMeshBackup.push(pickedBackup);
    }

    const frontSamples = interleaveSamples(perMeshFront, totalLimit);
    if (frontSamples.length > 0) {
      return frontSamples;
    }
    return interleaveSamples(perMeshBackup, totalLimit);
  }
}
