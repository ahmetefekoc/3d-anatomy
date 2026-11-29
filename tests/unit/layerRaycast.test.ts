import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  LayerManager,
  isObjectVisibleInHierarchy,
  type AnatomyLayerGroups,
} from '../../src/scene/LayerManager';
import {
  RaycastController,
  isObjectVisibleInHierarchy as isVisibleFromRaycast,
  type PointerEventLike,
  type PointerSurface,
} from '../../src/scene/RaycastController';
import { TestBridge } from '../../src/scene/TestBridge';
import {
  DEFAULT_LAYER_VISIBILITY,
  type AnatomyStructure,
  type LayerVisibilityState,
} from '../../src/types/anatomy';

interface FixtureContext {
  layers: AnatomyLayerGroups;
  camera: THREE.PerspectiveCamera;
  quadricepsMesh: THREE.Mesh;
  sartoriusMesh: THREE.Mesh;
  arteryMesh: THREE.Mesh;
  veinMesh: THREE.Mesh;
  femurMesh: THREE.Mesh;
  costaeGroup: THREE.Group;
  costaeMeshA: THREE.Mesh;
  costaeMeshB: THREE.Mesh;
  helperMesh: THREE.Mesh;
  transparentBoneMesh: THREE.Mesh;
  crossSysMesh: THREE.Mesh;
  sharedMuscleMaterial: THREE.MeshStandardMaterial;
  sharedCrossSystemMaterial: THREE.MeshBasicMaterial;
}

function createMockPointerSurface(width = 800, height = 600): {
  surface: PointerSurface;
  emit: (type: string, event: PointerEventLike) => void;
} {
  const listeners = new Map<string, Set<(event: PointerEventLike) => void>>();
  const surface: PointerSurface = {
    style: { cursor: 'grab' },
    getBoundingClientRect: () => ({ left: 100, top: 50, width, height }),
    addEventListener: (type, listener) => {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(listener);
    },
    removeEventListener: (type, listener) => {
      listeners.get(type)?.delete(listener);
    },
  };

  return {
    surface,
    emit: (type, event) => {
      for (const listener of listeners.get(type) ?? []) {
        listener(event);
      }
    },
  };
}

function createSyntheticAnatomyFixture(): FixtureContext {
  const root = new THREE.Group();
  const boneGroup = new THREE.Group();
  const muscleGroup = new THREE.Group();
  const vesselGroup = new THREE.Group();
  root.add(boneGroup, muscleGroup, vesselGroup);

  const camera = new THREE.PerspectiveCamera(45, 800 / 600, 0.1, 100);
  camera.position.set(0, 0, 5);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();

  const sharedMuscleMaterial = new THREE.MeshStandardMaterial({ color: 0xb23a48 });
  const sharedCrossSystemMaterial = new THREE.MeshBasicMaterial({ color: 0x123456 });

  const boxGeom = new THREE.BoxGeometry(0.8, 0.8, 0.2);

  // Stacked along the center ray (NDC 0, 0):
  // z = 2.0 helper (no structureId) -> z = 1.4 quadriceps -> z = 0.8 artery -> z = 0.4 vein -> z = 0.0 femur
  const helperMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.4, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x999999 }),
  );
  helperMesh.position.set(0, 0, 2.0);
  muscleGroup.add(helperMesh);

  const quadricepsMesh = new THREE.Mesh(boxGeom, sharedMuscleMaterial);
  quadricepsMesh.position.set(0, 0, 1.4);
  quadricepsMesh.userData.structureId = 'muscle_ll_rectus_femoris_l';
  quadricepsMesh.userData.system = 'muscle';
  muscleGroup.add(quadricepsMesh);

  // Off-center muscle sharing the exact same MeshStandardMaterial instance
  const sartoriusMesh = new THREE.Mesh(boxGeom, sharedMuscleMaterial);
  sartoriusMesh.position.set(2.2, 0, 1.0);
  sartoriusMesh.userData.structureId = 'muscle_ll_sartorius_l';
  sartoriusMesh.userData.system = 'muscle';
  muscleGroup.add(sartoriusMesh);

  // Vessel container group (neutral parent without vesselKind)
  const vesselSubContainer = new THREE.Group();
  vesselGroup.add(vesselSubContainer);

  const arteryMat = new THREE.MeshPhysicalMaterial({ color: 0xd62828 });
  const arteryMesh = new THREE.Mesh(boxGeom, arteryMat);
  arteryMesh.position.set(0, 0, 0.8);
  arteryMesh.userData.structureId = 'vessel_ll_femoralis_a_l';
  arteryMesh.userData.system = 'vessel';
  arteryMesh.userData.vesselKind = 'artery';
  vesselSubContainer.add(arteryMesh);

  const veinMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8 });
  const veinMesh = new THREE.Mesh(boxGeom, veinMat);
  veinMesh.position.set(0, 0, 0.4);
  veinMesh.userData.structureId = 'vessel_ll_saphena_magna_v_l';
  veinMesh.userData.system = 'vessel';
  veinMesh.userData.vesselKind = 'vein';
  vesselSubContainer.add(veinMesh);

  const femurMesh = new THREE.Mesh(boxGeom, new THREE.MeshStandardMaterial({ color: 0xeae2b7 }));
  femurMesh.position.set(0, 0, 0.0);
  femurMesh.userData.structureId = 'bone_ll_femur_l';
  femurMesh.userData.system = 'bone';
  boneGroup.add(femurMesh);

  // Multi-mesh group + multi-material array + MeshPhysicalMaterial
  const costaeGroup = new THREE.Group();
  costaeGroup.position.set(-1.6, 0.4, 0.2);
  costaeGroup.userData.structureId = 'bone_tr_costa_1_l';
  costaeGroup.userData.system = 'bone';

  const costaeMeshA = new THREE.Mesh(boxGeom, [
    new THREE.MeshPhysicalMaterial({ color: 0xf4f1de }),
    new THREE.MeshStandardMaterial({ color: 0xd9d4b8 }),
  ]);
  costaeMeshA.position.set(0, 0.2, 0);
  costaeMeshA.userData.structureId = 'bone_tr_costa_1_l';
  costaeMeshA.userData.system = 'bone';

  const costaeMeshB = new THREE.Mesh(boxGeom, sharedCrossSystemMaterial);
  costaeMeshB.position.set(0, -0.2, 0);
  costaeMeshB.userData.structureId = 'bone_tr_costa_1_l';
  costaeMeshB.userData.system = 'bone';
  costaeGroup.add(costaeMeshA, costaeMeshB);
  boneGroup.add(costaeGroup);

  // Originally transparent mesh (e.g. cartilage / fascia) + cross-system shared material test
  const transparentBoneMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.4, 0.1),
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    }),
  );
  transparentBoneMesh.position.set(-2.5, -0.8, 0.0);
  transparentBoneMesh.userData.structureId = 'bone_tr_corpus_sterni';
  transparentBoneMesh.userData.system = 'bone';
  boneGroup.add(transparentBoneMesh);

  // Also put sharedCrossSystemMaterial on a muscle helper to test cross-system baseline isolation
  const crossSysMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), sharedCrossSystemMaterial);
  crossSysMesh.position.set(5, 5, 0);
  muscleGroup.add(crossSysMesh);

  root.updateMatrixWorld(true);

  const meshByStructureId = new Map<string, THREE.Object3D[]>([
    ['muscle_ll_rectus_femoris_l', [quadricepsMesh]],
    ['muscle_ll_sartorius_l', [sartoriusMesh]],
    ['vessel_ll_femoralis_a_l', [arteryMesh]],
    ['vessel_ll_saphena_magna_v_l', [veinMesh]],
    ['bone_ll_femur_l', [femurMesh]],
    ['bone_tr_costa_1_l', [costaeGroup]],
    ['bone_tr_corpus_sterni', [transparentBoneMesh]],
  ]);

  const layers: AnatomyLayerGroups = {
    root,
    groups: {
      bone: boneGroup,
      muscle: muscleGroup,
      vessel: vesselGroup,
    },
    meshByStructureId,
    dispose: () => {
      boxGeom.dispose();
    },
  };

  return {
    layers,
    camera,
    quadricepsMesh,
    sartoriusMesh,
    arteryMesh,
    veinMesh,
    femurMesh,
    costaeGroup,
    costaeMeshA,
    costaeMeshB,
    helperMesh,
    transparentBoneMesh,
    crossSysMesh,
    sharedMuscleMaterial,
    sharedCrossSystemMaterial,
  };
}

describe('LayerManager, RaycastController & TestBridge (pure Node)', () => {
  it('deep-clones DEFAULT_LAYER_VISIBILITY on init, setVisibility, and getVisibility', () => {
    const manager = new LayerManager();
    const state = manager.getVisibility();
    state.muscle = false;
    state.opacity.muscle = 0.2;

    expect(DEFAULT_LAYER_VISIBILITY.muscle).toBe(true);
    expect(DEFAULT_LAYER_VISIBILITY.opacity.muscle).toBe(1.0);
    expect(manager.getVisibility().muscle).toBe(true);
    expect(manager.getVisibility().opacity.muscle).toBe(1.0);

    const custom: LayerVisibilityState = {
      bone: true,
      muscle: false,
      vessel: true,
      artery: true,
      vein: false,
      opacity: { bone: 1.0, muscle: 0.4, vessel: 0.8 },
    };
    manager.setVisibility(custom);
    custom.opacity.vessel = 0.1;

    expect(manager.getVisibility().opacity.vessel).toBe(0.8);
    expect(DEFAULT_LAYER_VISIBILITY.opacity.vessel).toBe(1.0);
    manager.dispose();
  });

  it('toggles bone/muscle/vessel layers and artery/vein sub-filters without hiding neutral parents', () => {
    const fx = createSyntheticAnatomyFixture();
    const manager = new LayerManager();
    manager.setLayers(fx.layers);

    expect(manager.getVisibleLayerIds()).toEqual(['bone', 'muscle', 'vessel']);
    expect(manager.getVisibleRaycastRoots()).toHaveLength(3);

    // Hide veins only: vessel group stays visible, artery visible, vein hidden
    manager.setVisibility({
      ...manager.getVisibility(),
      vein: false,
    });
    expect(fx.layers.groups.vessel.visible).toBe(true);
    expect(fx.arteryMesh.visible).toBe(true);
    expect(fx.veinMesh.visible).toBe(false);
    expect(fx.veinMesh.parent?.visible).toBe(true);
    expect(manager.getVisibleLayerIds()).toEqual(['bone', 'muscle', 'vessel']);

    // Hide both artery and vein: vessel group becomes hidden & excluded from raycast roots
    manager.setVisibility({
      ...manager.getVisibility(),
      artery: false,
      vein: false,
    });
    expect(fx.layers.groups.vessel.visible).toBe(false);
    expect(manager.getVisibleRaycastRoots()).not.toContain(fx.layers.groups.vessel);
    expect(manager.getVisibleLayerIds()).toEqual(['bone', 'muscle']);

    // Restore artery, hide whole vessel layer
    manager.setVisibility({
      ...manager.getVisibility(),
      vessel: false,
      artery: true,
      vein: true,
    });
    expect(fx.layers.groups.vessel.visible).toBe(false);
    expect(manager.getVisibleRaycastRoots()).toEqual([
      fx.layers.groups.bone,
      fx.layers.groups.muscle,
    ]);

    manager.dispose();
    fx.layers.dispose();
  });

  it('manages per-system opacity, depthWrite (<0.99), baseline restoration, and cross-system isolation', () => {
    const fx = createSyntheticAnatomyFixture();
    const manager = new LayerManager();
    manager.setLayers(fx.layers);

    const transparentMat = fx.transparentBoneMesh.material as THREE.MeshStandardMaterial;
    const femurMat = fx.femurMesh.material as THREE.MeshStandardMaterial;
    const muscleMat = fx.quadricepsMesh.material as THREE.MeshStandardMaterial;

    expect(transparentMat.transparent).toBe(true);
    expect(transparentMat.opacity).toBeCloseTo(0.6);
    expect(transparentMat.depthWrite).toBe(false);
    expect(femurMat.transparent).toBe(false);
    expect(femurMat.depthWrite).toBe(true);

    // Set bone opacity to 0.5 -> transparent=true, depthWrite=false, transparentMat scales from 0.6 -> 0.3
    manager.setVisibility({
      ...manager.getVisibility(),
      opacity: { bone: 0.5, muscle: 0.995, vessel: 1.0 },
    });

    expect(femurMat.transparent).toBe(true);
    expect(femurMat.opacity).toBeCloseTo(0.5);
    expect(femurMat.depthWrite).toBe(false);
    expect(transparentMat.opacity).toBeCloseTo(0.3);
    expect(transparentMat.depthWrite).toBe(false);
    // muscle opacity 0.995 >= 0.99 preserves baseline depthWrite (true) while setting transparent=true
    expect(muscleMat.transparent).toBe(true);
    expect(muscleMat.depthWrite).toBe(true);
    // Cross-system shared material between bone (costaeMeshB) and muscle (crossSysMesh) is isolated
    expect(fx.costaeMeshB.material).not.toBe(fx.crossSysMesh.material);
    expect((fx.costaeMeshB.material as THREE.Material).opacity).toBeCloseTo(0.5);
    expect((fx.crossSysMesh.material as THREE.Material).opacity).toBeCloseTo(0.995);

    // Set bone opacity to 0 -> excluded from raycast roots and hierarchy visibility
    manager.setVisibility({
      ...manager.getVisibility(),
      opacity: { bone: 0, muscle: 1.0, vessel: 1.0 },
    });
    expect(manager.getVisibleRaycastRoots()).not.toContain(fx.layers.groups.bone);
    expect(manager.isObjectVisibleInHierarchy(fx.femurMesh)).toBe(false);

    // Restore bone opacity to 1.0 -> exact original baselines restored
    manager.setVisibility({
      ...manager.getVisibility(),
      opacity: { bone: 1.0, muscle: 1.0, vessel: 1.0 },
    });
    expect(femurMat.transparent).toBe(false);
    expect(femurMat.opacity).toBeCloseTo(1.0);
    expect(femurMat.depthWrite).toBe(true);
    expect(transparentMat.transparent).toBe(true);
    expect(transparentMat.opacity).toBeCloseTo(0.6);
    expect(transparentMat.depthWrite).toBe(false);

    manager.dispose();
    fx.layers.dispose();
  });

  it('enforces isObjectVisibleInHierarchy and performs click-through raycasting past hidden layers & helper meshes', () => {
    const fx = createSyntheticAnatomyFixture();
    const manager = new LayerManager();
    manager.setLayers(fx.layers);

    const raycaster = new RaycastController(fx.camera, manager, null);
    raycaster.setLayers(fx.layers);

    expect(isObjectVisibleInHierarchy).toBe(isVisibleFromRaycast);

    // Non-clickable helper mesh at z=2.0 is skipped; first valid hit is quadriceps at z=1.4
    expect(raycaster.raycastAtNdc(0, 0)?.structure.id).toBe('muscle_ll_rectus_femoris_l');

    // Manually hiding ancestor group breaks raw Three.js Raycaster, but isObjectVisibleInHierarchy catches it
    fx.layers.groups.muscle.visible = false;
    expect(isObjectVisibleInHierarchy(fx.quadricepsMesh)).toBe(false);
    fx.layers.groups.muscle.visible = true;

    // Hide muscle layer via LayerManager -> click-through reaches artery at z=0.8
    manager.setVisibility({ ...manager.getVisibility(), muscle: false });
    expect(raycaster.raycastAtNdc(0, 0)?.structure.id).toBe('vessel_ll_femoralis_a_l');

    // Hide artery sub-filter -> click-through reaches vein at z=0.4
    manager.setVisibility({ ...manager.getVisibility(), artery: false });
    expect(raycaster.raycastAtNdc(0, 0)?.structure.id).toBe('vessel_ll_saphena_magna_v_l');

    // Hide vein sub-filter -> click-through reaches bone (femur) at z=0.0
    manager.setVisibility({ ...manager.getVisibility(), vein: false });
    expect(raycaster.raycastAtNdc(0, 0)?.structure.id).toBe('bone_ll_femur_l');

    // Hide bone -> empty hit (null)
    manager.setVisibility({ ...manager.getVisibility(), bone: false });
    expect(raycaster.raycastAtNdc(0, 0)).toBeNull();

    raycaster.dispose();
    manager.dispose();
    fx.layers.dispose();
  });

  it('guards against drag (>5px) and right-click, keeps re-click idempotent, and deselects on empty click', () => {
    const fx = createSyntheticAnatomyFixture();
    const manager = new LayerManager();
    manager.setLayers(fx.layers);

    const { surface, emit } = createMockPointerSurface(800, 600);
    const onSelect = vi.fn<(s: AnatomyStructure | null) => void>();
    const onHover = vi.fn<(s: AnatomyStructure | null, pos?: { x: number; y: number }) => void>();

    const raycaster = new RaycastController(fx.camera, manager, surface, { onSelect, onHover });
    raycaster.setLayers(fx.layers);

    // Canvas rect is left=100, top=50, width=800, height=600 -> center is (500, 350)
    // 1. Right-click must not select
    emit('pointerdown', { clientX: 500, clientY: 350, button: 2, pointerId: 1 });
    emit('pointerup', { clientX: 500, clientY: 350, button: 2, pointerId: 1 });
    expect(raycaster.getSelectedStructureId()).toBeNull();
    expect(onSelect).not.toHaveBeenCalled();

    // 2. Orbit drag (> 5px, e.g., hypot(6, 0) = 6) must not select
    emit('pointerdown', { clientX: 500, clientY: 350, button: 0, pointerId: 1 });
    emit('pointerup', { clientX: 506, clientY: 350, button: 0, pointerId: 1 });
    expect(raycaster.getSelectedStructureId()).toBeNull();
    expect(onSelect).not.toHaveBeenCalled();

    // 3. Micro-jitter (dx=3, dy=4 => hypot=5 <= 5) MUST select
    emit('pointerdown', { clientX: 500, clientY: 350, button: 0, pointerId: 1 });
    emit('pointerup', { clientX: 503, clientY: 354, button: 0, pointerId: 1 });
    expect(raycaster.getSelectedStructureId()).toBe('muscle_ll_rectus_femoris_l');
    expect(onSelect).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: 'muscle_ll_rectus_femoris_l' }),
    );

    // 4. Re-clicking same structure keeps it selected (idempotent)
    emit('pointerdown', { clientX: 500, clientY: 350, button: 0, pointerId: 1 });
    emit('pointerup', { clientX: 500, clientY: 350, button: 0, pointerId: 1 });
    expect(raycaster.getSelectedStructureId()).toBe('muscle_ll_rectus_femoris_l');

    // 5. Hover emits canvas-relative screenPos, pointermove with buttons!=0 clears hover, pointerleave clears
    emit('pointermove', { clientX: 500, clientY: 350, buttons: 0 });
    expect(onHover).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: 'muscle_ll_rectus_femoris_l' }),
      { x: 400, y: 300 },
    );
    expect(surface.style?.cursor).toBe('pointer');

    emit('pointermove', { clientX: 500, clientY: 350, buttons: 1 });
    expect(onHover).toHaveBeenLastCalledWith(null);

    emit('pointermove', { clientX: 500, clientY: 350, buttons: 0 });
    emit('pointerleave', { clientX: 500, clientY: 350 });
    expect(onHover).toHaveBeenLastCalledWith(null);
    expect(surface.style?.cursor).toBe('grab');

    // 6. Clicking empty corner (110, 60) deselects
    emit('pointerdown', { clientX: 110, clientY: 60, button: 0, pointerId: 1 });
    emit('pointerup', { clientX: 110, clientY: 60, button: 0, pointerId: 1 });
    expect(raycaster.getSelectedStructureId()).toBeNull();
    expect(onSelect).toHaveBeenLastCalledWith(null);

    raycaster.dispose();
    manager.dispose();
    fx.layers.dispose();
  });

  it('isolates emissive highlights across shared materials and supports Group/Material[]/MeshPhysicalMaterial', () => {
    const fx = createSyntheticAnatomyFixture();
    const manager = new LayerManager();
    manager.setLayers(fx.layers);

    const raycaster = new RaycastController(fx.camera, manager, null);
    raycaster.setLayers(fx.layers);

    // Selecting quadriceps clones its material so sartorius (same shared material) stays unhighlighted
    raycaster.setSelectedStructureId('muscle_ll_rectus_femoris_l');
    const quadMat = fx.quadricepsMesh.material as THREE.MeshStandardMaterial;
    const sartMat = fx.sartoriusMesh.material as THREE.MeshStandardMaterial;

    expect(quadMat).not.toBe(sartMat);
    expect(quadMat.emissive.getHex()).toBe(0x00d8ff);
    expect(quadMat.emissiveIntensity).toBeCloseTo(0.72);
    expect(sartMat.emissive.getHex()).toBe(0x000000);

    // Multi-mesh group + Material[] + MeshPhysicalMaterial highlight
    raycaster.setSelectedStructureId('bone_tr_costa_1_l');
    expect(quadMat.emissive.getHex()).toBe(0x000000);

    const costaeMats = fx.costaeMeshA.material as THREE.Material[];
    expect((costaeMats[0] as THREE.MeshPhysicalMaterial).emissive.getHex()).toBe(0x00d8ff);
    expect((costaeMats[1] as THREE.MeshStandardMaterial).emissive.getHex()).toBe(0x00d8ff);

    // Layer opacity still composes cleanly on the lazily cloned material & restores to 1.0
    manager.setVisibility({
      ...manager.getVisibility(),
      opacity: { bone: 0.35, muscle: 1.0, vessel: 1.0 },
    });
    expect(costaeMats[0].transparent).toBe(true);
    expect(costaeMats[0].opacity).toBeCloseTo(0.35);

    manager.setVisibility({
      ...manager.getVisibility(),
      opacity: { bone: 1.0, muscle: 1.0, vessel: 1.0 },
    });
    expect(costaeMats[0].transparent).toBe(false);
    expect(costaeMats[0].opacity).toBeCloseTo(1.0);

    raycaster.dispose();
    // Dispose restores original material reference on meshes
    expect(fx.quadricepsMesh.material).toBe(fx.sharedMuscleMaterial);

    manager.dispose();
    fx.layers.dispose();
  });

  it('auto-clears selection when its layer or vesselKind hides while keeping artery selected if only vein hides', () => {
    const fx = createSyntheticAnatomyFixture();
    const manager = new LayerManager();
    manager.setLayers(fx.layers);

    const onSelect = vi.fn<(s: AnatomyStructure | null) => void>();
    const raycaster = new RaycastController(fx.camera, manager, null, { onSelect });
    raycaster.setLayers(fx.layers);

    raycaster.setSelectedStructureId('vessel_ll_femoralis_a_l');
    expect(raycaster.getSelectedStructureId()).toBe('vessel_ll_femoralis_a_l');

    // Hiding vein must keep artery selected
    manager.setVisibility({ ...manager.getVisibility(), vein: false });
    expect(raycaster.getSelectedStructureId()).toBe('vessel_ll_femoralis_a_l');
    expect(onSelect).not.toHaveBeenCalled();

    // Hiding artery must auto-clear artery selection and emit onSelect(null)
    manager.setVisibility({ ...manager.getVisibility(), artery: false });
    expect(raycaster.getSelectedStructureId()).toBeNull();
    expect(onSelect).toHaveBeenCalledWith(null);

    raycaster.dispose();
    manager.dispose();
    fx.layers.dispose();
  });

  it('exposes accurate TestBridge queries and viewport-coordinate projectStructureToScreen with occlusion detection', () => {
    const fx = createSyntheticAnatomyFixture();
    const manager = new LayerManager();
    manager.setLayers(fx.layers);
    const { surface } = createMockPointerSurface(800, 600);
    const raycaster = new RaycastController(fx.camera, manager, surface);
    raycaster.setLayers(fx.layers);

    const bridge = new TestBridge({
      isReady: () => true,
      getCameraState: () => ({
        position: [fx.camera.position.x, fx.camera.position.y, fx.camera.position.z],
        target: [0, 0, 0],
        fov: fx.camera.fov,
      }),
      getVisibleLayerIds: () => manager.getVisibleLayerIds(),
      getSelectedStructureId: () => raycaster.getSelectedStructureId(),
      getLayers: () => fx.layers,
      getCamera: () => fx.camera,
      getDomElement: () => surface,
      getLayerManager: () => manager,
      getRaycastController: () => raycaster,
      focusStructure: () => true,
      setCameraView: () => {},
    });

    const list = bridge.listRenderableStructures();
    expect(list.map((s) => s.id)).toContain('bone_ll_femur_l');
    expect(list.find((s) => s.id === 'bone_ll_femur_l')?.laterality).toBe('left');
    expect(bridge.getVisibleLayerIds()).toEqual(['bone', 'muscle', 'vessel']);

    // With muscle visible, quadriceps at (0, 0, 1.4) projects to canvas center (100+400=500, 50+300=350) unoccluded
    const quadProj = bridge.projectStructureToScreen('muscle_ll_rectus_femoris_l');
    expect(quadProj).not.toBeNull();
    expect(quadProj?.visible).toBe(true);
    expect(quadProj?.occluded).toBe(false);
    expect(quadProj?.hitId).toBe('muscle_ll_rectus_femoris_l');
    expect(quadProj?.x).toBeGreaterThan(300);
    expect(quadProj?.x).toBeLessThan(700);

    // Femur behind quadriceps is visible in layer state, but occluded by muscle_ll_rectus_femoris_l
    const femurOccluded = bridge.projectStructureToScreen('bone_ll_femur_l');
    expect(femurOccluded).not.toBeNull();
    expect(femurOccluded?.visible).toBe(true);
    expect(femurOccluded?.occluded).toBe(true);
    expect(femurOccluded?.hitId).toBe('muscle_ll_rectus_femoris_l');

    // Hiding muscle and vessel exposes femur unoccluded at the same ray
    manager.setVisibility({ ...manager.getVisibility(), muscle: false, vessel: false });
    const femurExposed = bridge.projectStructureToScreen('bone_ll_femur_l');
    expect(femurExposed?.visible).toBe(true);
    expect(femurExposed?.occluded).toBe(false);
    expect(femurExposed?.hitId).toBe('bone_ll_femur_l');

    // Hidden structure returns visible: false
    const hiddenQuad = bridge.projectStructureToScreen('muscle_ll_rectus_femoris_l');
    expect(hiddenQuad?.visible).toBe(false);

    // Missing structure returns null
    expect(bridge.projectStructureToScreen('non_existent_id')).toBeNull();

    bridge.dispose();
    raycaster.dispose();
    manager.dispose();
    fx.layers.dispose();
  });

  it('samples across all meshes in 12-mesh bone_tr_costa_1_l without starving meshes[10..11]', () => {
    const root = new THREE.Group();
    const boneGroup = new THREE.Group();
    const muscleGroup = new THREE.Group();
    const vesselGroup = new THREE.Group();
    root.add(boneGroup, muscleGroup, vesselGroup);

    const camera = new THREE.PerspectiveCamera(45, 800 / 600, 0.1, 100);
    camera.position.set(0, 0, 5);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();

    const blockerGeom = new THREE.BoxGeometry(1.4, 1.4, 0.1);
    const blockerMat = new THREE.MeshStandardMaterial({ color: 0xb23a48 });
    const blockerMesh = new THREE.Mesh(blockerGeom, blockerMat);
    blockerMesh.position.set(-0.4, 0, 1.5);
    blockerMesh.userData.structureId = 'muscle_ll_rectus_femoris_l';
    blockerMesh.userData.system = 'muscle';
    muscleGroup.add(blockerMesh);

    const ribGeom = new THREE.PlaneGeometry(0.3, 0.1, 4, 4);
    const ribMat = new THREE.MeshStandardMaterial({ color: 0xf4f1de, side: THREE.FrontSide });
    const ribMeshes: THREE.Mesh[] = [];

    for (let i = 0; i < 12; i += 1) {
      const rib = new THREE.Mesh(ribGeom, ribMat);
      if (i < 10) {
        // Completely behind blocker (x in [-1.1, 0.3], y in [-0.7, 0.7])
        rib.position.set(-0.7 + (i % 5) * 0.15, -0.25 + Math.floor(i / 5) * 0.5, 0.2);
      } else {
        // Completely exposed in open view to the right of blocker
        rib.position.set(1.0 + (i - 10) * 0.35, 0.2 - (i - 10) * 0.4, 0.2);
      }
      rib.userData.structureId = 'bone_tr_costa_1_l';
      rib.userData.system = 'bone';
      boneGroup.add(rib);
      ribMeshes.push(rib);
    }

    root.updateMatrixWorld(true);

    const layers: AnatomyLayerGroups = {
      root,
      groups: { bone: boneGroup, muscle: muscleGroup, vessel: vesselGroup },
      meshByStructureId: new Map<string, THREE.Object3D[]>([
        ['muscle_ll_rectus_femoris_l', [blockerMesh]],
        ['bone_tr_costa_1_l', ribMeshes],
      ]),
      dispose: () => {
        blockerGeom.dispose();
        blockerMat.dispose();
        ribGeom.dispose();
        ribMat.dispose();
      },
    };

    const manager = new LayerManager();
    manager.setLayers(layers);
    const { surface } = createMockPointerSurface(800, 600);
    const raycaster = new RaycastController(camera, manager, surface);
    raycaster.setLayers(layers);

    const bridge = new TestBridge({
      isReady: () => true,
      getCameraState: () => ({ position: [0, 0, 5], target: [0, 0, 0], fov: 45 }),
      getVisibleLayerIds: () => manager.getVisibleLayerIds(),
      getSelectedStructureId: () => raycaster.getSelectedStructureId(),
      getLayers: () => layers,
      getCamera: () => camera,
      getDomElement: () => surface,
      getLayerManager: () => manager,
      getRaycastController: () => raycaster,
      focusStructure: () => true,
      setCameraView: () => {},
    });

    const proj = bridge.projectStructureToScreen('bone_tr_costa_1_l');
    expect(proj).not.toBeNull();
    expect(proj?.visible).toBe(true);
    expect(proj?.occluded).toBe(false);
    expect(proj?.hitId).toBe('bone_tr_costa_1_l');
    expect(proj?.x).toBeGreaterThan(100);
    expect(proj?.x).toBeLessThan(900);
    expect(proj?.y).toBeGreaterThan(50);
    expect(proj?.y).toBeLessThan(650);

    bridge.dispose();
    raycaster.dispose();
    manager.dispose();
    layers.dispose();
  });

  it('handles negative-determinant matrixWorld on mirrored FrontSide meshes without rejecting front faces', () => {
    const root = new THREE.Group();
    const boneGroup = new THREE.Group();
    const muscleGroup = new THREE.Group();
    const vesselGroup = new THREE.Group();
    root.add(boneGroup, muscleGroup, vesselGroup);

    const camera = new THREE.PerspectiveCamera(45, 800 / 600, 0.1, 100);
    camera.position.set(0, 0, 5);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();

    // Narrow cap (r=0.2) faces +Z at z=+0.5; wide cap (r=0.8) faces -Z at z=-0.5; mirrored on X
    const cylGeom = new THREE.CylinderGeometry(0.2, 0.8, 1.0, 16, 1, false);
    const cylMat = new THREE.MeshStandardMaterial({ color: 0xb23a48, side: THREE.FrontSide });
    const mirroredMuscle = new THREE.Mesh(cylGeom, cylMat);
    mirroredMuscle.rotation.x = Math.PI / 2;
    mirroredMuscle.scale.set(-1, 1, 1);
    mirroredMuscle.userData.structureId = 'muscle_ll_sartorius_l';
    mirroredMuscle.userData.system = 'muscle';
    muscleGroup.add(mirroredMuscle);

    // Annular occluder covers r in [0.25, 2.0] (back cap/outer walls) while leaving narrow front cap open
    const ringGeom = new THREE.RingGeometry(0.25, 2.0, 32);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xeae2b7, side: THREE.DoubleSide });
    const occluderMesh = new THREE.Mesh(ringGeom, ringMat);
    occluderMesh.position.set(0, 0, 0.6);
    occluderMesh.userData.structureId = 'bone_tr_corpus_sterni';
    occluderMesh.userData.system = 'bone';
    boneGroup.add(occluderMesh);

    root.updateMatrixWorld(true);
    expect(mirroredMuscle.matrixWorld.determinant()).toBeLessThan(0);

    const layers: AnatomyLayerGroups = {
      root,
      groups: { bone: boneGroup, muscle: muscleGroup, vessel: vesselGroup },
      meshByStructureId: new Map<string, THREE.Object3D[]>([
        ['muscle_ll_sartorius_l', [mirroredMuscle]],
        ['bone_tr_corpus_sterni', [occluderMesh]],
      ]),
      dispose: () => {
        cylGeom.dispose();
        cylMat.dispose();
        ringGeom.dispose();
        ringMat.dispose();
      },
    };

    const manager = new LayerManager();
    manager.setLayers(layers);
    const { surface } = createMockPointerSurface(800, 600);
    const raycaster = new RaycastController(camera, manager, surface);
    raycaster.setLayers(layers);

    expect(raycaster.raycastAtNdc(0, 0)?.structure.id).toBe('muscle_ll_sartorius_l');

    const bridge = new TestBridge({
      isReady: () => true,
      getCameraState: () => ({ position: [0, 0, 5], target: [0, 0, 0], fov: 45 }),
      getVisibleLayerIds: () => manager.getVisibleLayerIds(),
      getSelectedStructureId: () => raycaster.getSelectedStructureId(),
      getLayers: () => layers,
      getCamera: () => camera,
      getDomElement: () => surface,
      getLayerManager: () => manager,
      getRaycastController: () => raycaster,
      focusStructure: () => true,
      setCameraView: () => {},
    });

    const proj = bridge.projectStructureToScreen('muscle_ll_sartorius_l');
    expect(proj).not.toBeNull();
    expect(proj?.visible).toBe(true);
    expect(proj?.occluded).toBe(false);
    expect(proj?.hitId).toBe('muscle_ll_sartorius_l');

    bridge.dispose();
    raycaster.dispose();
    manager.dispose();
    layers.dispose();
  });
});
