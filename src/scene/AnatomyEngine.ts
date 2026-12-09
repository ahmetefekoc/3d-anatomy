import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { getStructureById } from '../data/anatomyRegistry';
import {
  getBoneLandmarkInstanceById,
  type BoneLandmarkInstance,
} from '../data/boneLandmarks';
import { HUMAN_ANTHROPOMETRY } from '../data/skeletonAnchors';
import type {
  AnatomyStructure,
  CameraPresetId,
  LayerVisibilityState,
  Vec3Tuple,
} from '../types/anatomy';
import { LayerManager, type AnatomyLayerGroups } from './LayerManager';
import { RaycastController, type RaycastControllerCallbacks } from './RaycastController';
import { TestBridge } from './TestBridge';

export type { AnatomyLayerGroups };

export interface CameraState {
  position: Vec3Tuple;
  target: Vec3Tuple;
  fov: number;
}

export interface AnatomyEngineOptions {
  onHover?: (structure: AnatomyStructure | null, screenPos?: { x: number; y: number }) => void;
  onSelect?: (structure: AnatomyStructure | null) => void;
  onHoverLandmark?: (
    landmark: BoneLandmarkInstance | null,
    screenPos?: { x: number; y: number },
  ) => void;
  onSelectLandmark?: (landmark: BoneLandmarkInstance | null) => void;
  onContextError?: (message: string) => void;
}

interface PresetFrameSpec {
  target: Vec3Tuple;
  width: number;
  height: number;
  dir: Vec3Tuple;
  padding: number;
}

const PRESET_SPECS: Record<CameraPresetId, PresetFrameSpec> = {
  all: {
    target: [0, HUMAN_ANTHROPOMETRY.HEIGHT_M * 0.5, 0],
    width: HUMAN_ANTHROPOMETRY.MAX_HALF_WIDTH_X * 2,
    height: HUMAN_ANTHROPOMETRY.HEIGHT_M,
    dir: [0.18, 0.08, 1.0],
    padding: 1.15,
  },
  front: {
    target: [0, HUMAN_ANTHROPOMETRY.HEIGHT_M * 0.5, 0],
    width: HUMAN_ANTHROPOMETRY.MAX_HALF_WIDTH_X * 2,
    height: HUMAN_ANTHROPOMETRY.HEIGHT_M,
    dir: [0, 0, 1],
    padding: 1.15,
  },
  back: {
    target: [0, HUMAN_ANTHROPOMETRY.HEIGHT_M * 0.5, 0],
    width: HUMAN_ANTHROPOMETRY.MAX_HALF_WIDTH_X * 2,
    height: HUMAN_ANTHROPOMETRY.HEIGHT_M,
    dir: [0, 0, -1],
    padding: 1.15,
  },
  head_neck: {
    target: [0, 1.56, 0.01],
    width: 0.28,
    height: 0.4,
    dir: [0.22, 0.08, 1.0],
    padding: 1.2,
  },
  trunk: {
    target: [0, 1.16, 0.01],
    width: 0.44,
    height: 0.78,
    dir: [0.18, 0.07, 1.0],
    padding: 1.18,
  },
  upper_limb: {
    target: [0, 1.08, 0.01],
    width: 0.68,
    height: 0.85,
    dir: [0.14, 0.06, 1.0],
    padding: 1.16,
  },
  lower_limb: {
    target: [0, 0.49, 0.02],
    width: 0.38,
    height: 1.02,
    dir: [0.16, 0.06, 1.0],
    padding: 1.16,
  },
};

export class AnatomyEngine {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: OrbitControls;
  readonly layerManager: LayerManager;
  readonly raycastController: RaycastController;

  private readonly container: HTMLElement;
  private readonly testBridge: TestBridge;
  private readonly resizeObserver: ResizeObserver | null = null;
  private readonly tempBox = new THREE.Box3();
  private readonly tempCenter = new THREE.Vector3();
  private readonly tempSize = new THREE.Vector3();

  private layers: AnatomyLayerGroups | null = null;
  private selectedLandmarkId: string | null = null;
  private rafId: number | null = null;
  private contextLost = false;
  private disposed = false;
  private onContextError?: (message: string) => void;

  private readonly handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    this.stopLoop();
    this.onContextError?.('3B görüntüleme bağlamı (WebGL) kaybedildi.');
  };

  private readonly handleContextRestored = (): void => {
    if (this.disposed) {
      return;
    }
    this.contextLost = false;
    this.renderOnce();
    this.startLoop();
  };

  constructor(container: HTMLElement, options: AnatomyEngineOptions = {}) {
    this.container = container;
    this.onContextError = options.onContextError;

    const initialWidth = Math.max(1, container.clientWidth || 800);
    const initialHeight = Math.max(1, container.clientHeight || 600);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'WebGL görüntüleyici başlatılamadı.';
      this.onContextError?.(msg);
      throw error;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = false;
    this.renderer.setPixelRatio(
      Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2),
    );
    this.renderer.setSize(initialWidth, initialHeight, false);

    const canvas = this.renderer.domElement;
    canvas.setAttribute('data-testid', 'anatomy-canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.cursor = 'grab';
    canvas.style.touchAction = 'none';
    this.container.appendChild(canvas);

    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1220);

    this.camera = new THREE.PerspectiveCamera(40, initialWidth / initialHeight, 0.03, 30);

    this.setupStudioLighting();

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.screenSpacePanning = true;
    this.controls.minDistance = 0.10;
    this.controls.maxDistance = 5.5;
    this.controls.minPolarAngle = 0.08;
    this.controls.maxPolarAngle = Math.PI - 0.08;
    this.controls.rotateSpeed = 0.85;
    this.controls.panSpeed = 0.85;
    this.controls.zoomSpeed = 1.0;

    this.layerManager = new LayerManager();
    this.raycastController = new RaycastController(this.camera, this.layerManager, canvas, {
      onHover: options.onHover,
      onSelect: options.onSelect,
      onHoverLandmark: options.onHoverLandmark,
      onSelectLandmark: options.onSelectLandmark,
    });

    this.testBridge = new TestBridge({
      isReady: () => {
        if (this.disposed || this.contextLost || !this.layers) {
          return false;
        }
        if (this.layers.meshByStructureId.size === 0) {
          return false;
        }
        const rect = canvas.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      },
      getCameraState: () => this.getCameraState(),
      getVisibleLayerIds: () => this.layerManager.getVisibleLayerIds(),
      getSelectedStructureId: () => this.raycastController.getSelectedStructureId(),
      getSelectedLandmarkId: () => this.selectedLandmarkId,
      getLayers: () => this.layers,
      getCamera: () => this.camera,
      getDomElement: () => canvas,
      getLayerManager: () => this.layerManager,
      getRaycastController: () => this.raycastController,
      focusStructure: (id: string) => this.focusStructure(id),
      focusLandmark: (instanceId: string) => this.focusLandmark(instanceId),
      setCameraView: (position: Vec3Tuple, target: Vec3Tuple) => this.setCameraView(position, target),
    });

    this.focusPreset('all');

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver((entries) => {
        if (this.disposed) {
          return;
        }
        const entry = entries[0];
        const width = entry ? entry.contentRect.width : this.container.clientWidth;
        const height = entry ? entry.contentRect.height : this.container.clientHeight;
        this.resize(width, height);
      });
      this.resizeObserver.observe(this.container);
    }

    this.renderOnce();
    this.startLoop();
  }

  getDomElement(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  setInteractionCallbacks(callbacks: RaycastControllerCallbacks): void {
    this.raycastController.setCallbacks(callbacks);
  }

  setContextErrorCallback(callback?: (message: string) => void): void {
    this.onContextError = callback;
  }

  setAnatomyLayers(layers: AnatomyLayerGroups): void {
    if (this.disposed) {
      return;
    }

    if (this.layers && this.layers !== layers) {
      this.scene.remove(this.layers.root);
      if (this.layers.landmarkGroup) {
        this.scene.remove(this.layers.landmarkGroup);
      }
      this.raycastController.setLayers(null);
      this.layerManager.setLayers(null);
      this.layers.dispose();
    }

    this.layers = layers;
    this.scene.add(layers.root);
    if (layers.landmarkGroup) {
      this.scene.add(layers.landmarkGroup);
    }
    this.layerManager.setLayers(layers);
    this.raycastController.setLayers(layers);
    this.updateLandmarkVisibility();
    this.focusPreset('all');
    this.renderOnce();
  }

  setLayerVisibility(state: LayerVisibilityState): void {
    this.layerManager.setVisibility(state);
    this.updateLandmarkVisibility();
    this.renderOnce();
  }

  getLayerVisibility(): LayerVisibilityState {
    return this.layerManager.getVisibility();
  }

  setSelectedStructureId(id: string | null): void {
    this.raycastController.setSelectedStructureId(id);
    const activeLandmark = this.selectedLandmarkId
      ? getBoneLandmarkInstanceById(this.selectedLandmarkId)
      : null;
    if (activeLandmark && activeLandmark.boneStructureId !== id) {
      this.selectedLandmarkId = null;
    }
    this.updateLandmarkVisibility();
    this.renderOnce();
  }

  setSelectedLandmarkId(id: string | null): void {
    if (this.selectedLandmarkId === id) {
      return;
    }
    this.selectedLandmarkId = id;
    this.updateLandmarkVisibility();
    this.renderOnce();
  }

  getSelectedLandmarkId(): string | null {
    return this.selectedLandmarkId;
  }

  focusPreset(preset: CameraPresetId): void {
    const spec = PRESET_SPECS[preset] ?? PRESET_SPECS.all;
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const aspect = Math.max(this.camera.aspect || 1, 0.25);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

    const distV = spec.height / 2 / Math.tan(vFov / 2);
    const distH = spec.width / 2 / Math.tan(hFov / 2);
    const distance = Math.max(distV, distH) * spec.padding;

    const target = new THREE.Vector3(...spec.target);
    const dir = new THREE.Vector3(...spec.dir).normalize();
    const position = target.clone().addScaledVector(dir, distance);

    this.applyCameraPose(position, target);
    this.renderOnce();
  }

  focusStructure(id: string): boolean {
    const structure = getStructureById(id);
    const objects = this.layers?.meshByStructureId.get(id);
    if (!structure && (!objects || objects.length === 0)) {
      return false;
    }

    this.layers?.root.updateMatrixWorld(true);
    this.tempBox.makeEmpty();

    if (objects && objects.length > 0) {
      for (const obj of objects) {
        this.tempBox.expandByObject(obj);
      }
    }

    if (this.tempBox.isEmpty()) {
      if (!structure) {
        return false;
      }
      this.tempCenter.set(...structure.boundsCenter);
      this.tempSize.set(0.14, 0.14, 0.14);
    } else {
      this.tempBox.getCenter(this.tempCenter);
      this.tempBox.getSize(this.tempSize);
    }

    const zDir = this.tempCenter.z < -0.03 ? -1 : 1;
    const xDir = this.tempCenter.x >= 0 ? 0.25 : -0.25;
    const yDir = 0.12;
    const dir = new THREE.Vector3(xDir, yDir, zDir).normalize();

    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const maxDim = Math.max(this.tempSize.x, this.tempSize.y, this.tempSize.z, 0.08);
    const distance = THREE.MathUtils.clamp((maxDim / 2 / Math.tan(vFov / 2)) * 2.4, 0.35, 1.8);

    const position = this.tempCenter.clone().addScaledVector(dir, distance);
    this.applyCameraPose(position, this.tempCenter);
    this.renderOnce();
    return true;
  }

  focusLandmark(instanceId: string): boolean {
    const marker = this.layers?.landmarkMarkers?.get(instanceId);
    if (!marker) {
      return false;
    }

    this.layers?.landmarkGroup?.updateMatrixWorld(true);
    const target = marker.getWorldPosition(new THREE.Vector3());
    const rawNormal = marker.userData.surfaceNormal as Vec3Tuple | undefined;
    const normal = rawNormal
      ? new THREE.Vector3(rawNormal[0], rawNormal[1], rawNormal[2]).normalize()
      : new THREE.Vector3(0, 0, 1);

    if (Math.abs(normal.y) > 0.92) {
      normal.x += 0.35;
      normal.z += 0.25;
      normal.normalize();
    }

    const distance = 0.24;
    const position = target.clone().addScaledVector(normal, distance);
    position.y += 0.025;
    this.applyCameraPose(position, target);
    this.renderOnce();
    return true;
  }

  getCameraState(): CameraState {
    const p = this.camera.position;
    const t = this.controls.target;
    return {
      position: [p.x, p.y, p.z],
      target: [t.x, t.y, t.z],
      fov: this.camera.fov,
    };
  }

  setCameraView(position: Vec3Tuple, target: Vec3Tuple): void {
    this.applyCameraPose(new THREE.Vector3(...position), new THREE.Vector3(...target));
    this.renderOnce();
  }

  resize(width: number, height: number): void {
    if (this.disposed || width <= 0 || height <= 0) {
      return;
    }
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.renderOnce();
  }

  renderOnce(): void {
    if (this.disposed || this.contextLost) {
      return;
    }
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;

    this.stopLoop();
    this.resizeObserver?.disconnect();

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.testBridge.dispose();
    this.raycastController.dispose();
    this.layerManager.dispose();
    this.controls.dispose();

    if (this.layers) {
      this.scene.remove(this.layers.root);
      if (this.layers.landmarkGroup) {
        this.scene.remove(this.layers.landmarkGroup);
      }
      this.layers.dispose();
      this.layers = null;
    }

    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }

  private updateLandmarkVisibility(): void {
    const group = this.layers?.landmarkGroup;
    const markers = this.layers?.landmarkMarkers;
    if (!group || !markers) {
      return;
    }

    const visibility = this.layerManager.getVisibility();
    group.visible = visibility.bone && visibility.opacity.bone > 0;
    const selectedStructureId = this.raycastController.getSelectedStructureId();
    const markerMaterial = group.userData.markerMaterial as THREE.Material | undefined;
    const selectedMarkerMaterial = group.userData.selectedMarkerMaterial as
      | THREE.Material
      | undefined;
    const haloMaterial = group.userData.haloMaterial as THREE.Material | undefined;
    const selectedHaloMaterial = group.userData.selectedHaloMaterial as
      | THREE.Material
      | undefined;

    for (const [instanceId, marker] of markers) {
      const boneStructureId = marker.userData.boneStructureId as string | undefined;
      const boneSelected = Boolean(
        selectedStructureId && boneStructureId === selectedStructureId,
      );
      marker.visible = group.visible && boneSelected;
      const isSelected = boneSelected && this.selectedLandmarkId === instanceId;

      const sphere = marker.userData.markerMesh as THREE.Mesh | undefined;
      if (sphere && markerMaterial && selectedMarkerMaterial) {
        sphere.material = isSelected ? selectedMarkerMaterial : markerMaterial;
      }
      const halo = marker.userData.haloMesh as THREE.Mesh | undefined;
      if (halo && haloMaterial && selectedHaloMaterial) {
        halo.material = isSelected ? selectedHaloMaterial : haloMaterial;
      }
      const highlight = marker.userData.highlightMesh as THREE.Mesh | null | undefined;
      if (highlight) {
        highlight.visible = isSelected;
      }
    }
  }

  private setupStudioLighting(): void {
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x334155, 0.9);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffaf0, 1.35);
    key.position.set(2.2, 3.2, 2.8);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xdbeafe, 0.7);
    fill.position.set(-2.5, 1.8, 1.6);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xe2e8f0, 0.85);
    rim.position.set(0.4, 2.4, -3.0);
    this.scene.add(rim);
  }

  private applyCameraPose(position: THREE.Vector3, target: THREE.Vector3): void {
    const prevDamping = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.controls.update();

    this.controls.target.copy(target);
    this.camera.position.copy(position);
    this.camera.lookAt(this.controls.target);

    this.controls.update();
    this.controls.enableDamping = prevDamping;

    this.camera.updateMatrixWorld(true);
  }

  private startLoop(): void {
    if (this.rafId !== null || this.disposed || typeof requestAnimationFrame === 'undefined') {
      return;
    }
    const tick = (): void => {
      if (this.disposed || this.contextLost) {
        this.rafId = null;
        return;
      }
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
