import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ANATOMY_BY_ID, ANATOMY_STRUCTURES } from '../../src/data/anatomyRegistry';
import {
  BONE_LANDMARK_DEFINITIONS,
  BONE_LANDMARK_INSTANCES,
  getBoneLandmarkInstanceById,
  getBoneLandmarkProbeDirection,
  getBoneLandmarksForStructure,
  projectLandmarkToSide,
} from '../../src/data/boneLandmarks';
import { buildBoneLandmarkMarkers } from '../../src/scene/builders/boneLandmarkMarkers';

interface Manifest {
  vertexFloats: number;
  indexCount: number;
  items: Record<string, [number, number, number, number, [number, number, number]]>;
}

const manifest = JSON.parse(readFileSync('public/anatomy/meshes.json', 'utf8')) as Manifest;
const bin = readFileSync('public/anatomy/meshes.bin');
const buf = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength);
const verts = new Float32Array(buf, 0, manifest.vertexFloats);
const idx = new Uint32Array(buf, manifest.vertexFloats * 4, manifest.indexCount);

function makeRealMesh(structureId: string): THREE.Mesh {
  const entry = manifest.items[structureId]!;
  const [vOff, vCount, iOff, iCount] = entry;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(verts.slice(vOff * 3, (vOff + vCount) * 3), 3),
  );
  geometry.setIndex(new THREE.BufferAttribute(idx.slice(iOff, iOff + iCount), 1));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial());
  mesh.userData.structureId = structureId;
  return mesh;
}

describe('Kemik bölümü (landmark) kayıt bütünlüğü', () => {
  it('her tanım gerçek bir kemik baseId değerine bağlıdır', () => {
    const boneBaseIds = new Set(
      ANATOMY_STRUCTURES.filter((s) => s.system === 'bone').map((s) => s.baseId),
    );
    const seenPerBase = new Map<string, Set<string>>();
    for (const definition of BONE_LANDMARK_DEFINITIONS) {
      expect(boneBaseIds.has(definition.boneBaseId), definition.id).toBe(true);
      expect(definition.latinName.length).toBeGreaterThan(0);
      expect(definition.turkishName.length).toBeGreaterThan(0);
      expect(definition.description.length).toBeGreaterThan(20);
      expect(definition.u).toBeGreaterThanOrEqual(0);
      expect(definition.u).toBeLessThanOrEqual(1);
      expect(definition.v).toBeGreaterThanOrEqual(0);
      expect(definition.v).toBeLessThanOrEqual(1);
      expect(definition.w).toBeGreaterThanOrEqual(0);
      expect(definition.w).toBeLessThanOrEqual(1);

      const ids = seenPerBase.get(definition.boneBaseId) ?? new Set<string>();
      expect(ids.has(definition.id), `${definition.boneBaseId}: ${definition.id}`).toBe(false);
      ids.add(definition.id);
      seenPerBase.set(definition.boneBaseId, ids);
    }
  });

  it('örnek kimlikleri benzersizdir ve gerçek kemik yapılarına çözümlenir', () => {
    const seen = new Set<string>();
    for (const instance of BONE_LANDMARK_INSTANCES) {
      expect(seen.has(instance.instanceId), instance.instanceId).toBe(false);
      seen.add(instance.instanceId);

      const bone = ANATOMY_BY_ID.get(instance.boneStructureId);
      expect(bone, instance.instanceId).toBeDefined();
      expect(bone!.system).toBe('bone');
      expect(bone!.baseId).toBe(instance.boneBaseId);
      expect(instance.boneLatinName).toBe(bone!.latinName);
      expect(instance.boneTurkishName).toBe(bone!.turkishName);
      expect(instance.boneRegion).toBe(bone!.region);
      expect(instance.laterality).toBe(bone!.laterality);
    }
  });

  it('çift taraflı kemiklerde sol ve sağ örnekleri üretir', () => {
    expect(BONE_LANDMARK_INSTANCES.length).toBeGreaterThan(0);

    const humerus = BONE_LANDMARK_INSTANCES.filter(
      (instance) => instance.boneBaseId === 'bone_ul_humerus',
    );
    expect(humerus.some((instance) => instance.laterality === 'left')).toBe(true);
    expect(humerus.some((instance) => instance.laterality === 'right')).toBe(true);

    const left = humerus.find((instance) => instance.laterality === 'left')!;
    const right = getBoneLandmarksForStructure(
      left.boneStructureId.replace(/_l$/, '_r'),
    ).find((instance) => instance.definitionId === left.definitionId);
    expect(right).toBeDefined();
    expect(right!.instanceId).toBe(`lm_${right!.boneStructureId}_${left.definitionId}`);
  });

  it('sağ taraf için u koordinatı aynalanır', () => {
    const left = { laterality: 'left' as const, u: 0.2 };
    const right = { laterality: 'right' as const, u: 0.2 };
    expect(projectLandmarkToSide(left)).toBe(0.2);
    expect(projectLandmarkToSide(right)).toBeCloseTo(0.8, 10);
  });

  it('medial/lateral yönleri tarafa göre x ekseninde ters işaretlidir', () => {
    expect(getBoneLandmarkProbeDirection({ surface: 'medial', laterality: 'left' })).toEqual({
      axis: 'x',
      sign: -1,
    });
    expect(getBoneLandmarkProbeDirection({ surface: 'medial', laterality: 'right' })).toEqual({
      axis: 'x',
      sign: 1,
    });
    expect(getBoneLandmarkProbeDirection({ surface: 'lateral', laterality: 'left' })).toEqual({
      axis: 'x',
      sign: 1,
    });
    expect(getBoneLandmarkProbeDirection({ surface: 'lateral', laterality: 'right' })).toEqual({
      axis: 'x',
      sign: -1,
    });
    expect(getBoneLandmarkProbeDirection({ surface: 'anterior', laterality: 'left' })).toEqual({
      axis: 'z',
      sign: 1,
    });
    expect(getBoneLandmarkProbeDirection({ surface: 'inferior', laterality: 'left' })).toEqual({
      axis: 'y',
      sign: -1,
    });
  });

  it('örnek kimliğiyle tek tek erişilebilir', () => {
    const sample = BONE_LANDMARK_INSTANCES[0]!;
    expect(getBoneLandmarkInstanceById(sample.instanceId)).toBe(sample);
    expect(getBoneLandmarkInstanceById('yok_boyle_bir_sey')).toBeUndefined();
  });
});

describe('Kemik bölümü işaretçileri', () => {
  const humerusLeftId = 'bone_ul_humerus_l';
  const humerusRightId = 'bone_ul_humerus_r';

  it('işaretçi grubu kök/temel yapı grubundan ayrıdır ve başlangıçta gizlidir', () => {
    const mesh = makeRealMesh(humerusLeftId);
    const layer = buildBoneLandmarkMarkers(new Map([[humerusLeftId, [mesh]]]));
    expect(layer.group.name).toBe('bone_landmarks');
    expect(layer.group.visible).toBe(false);
    expect(layer.group.parent).toBeNull();
  });

  it('her bölüm için işaretçi üretir ve kemik sınır kutusu içine oturtur', () => {
    for (const id of [humerusLeftId, humerusRightId]) {
      const mesh = makeRealMesh(id);
      mesh.updateMatrixWorld(true);
      const layer = buildBoneLandmarkMarkers(new Map([[id, [mesh]]]));
      const instances = getBoneLandmarksForStructure(id);
      expect(instances.length).toBeGreaterThan(0);
      expect(layer.markersById.size).toBe(instances.length);

      const box = new THREE.Box3().setFromBufferAttribute(
        mesh.geometry.getAttribute('position') as THREE.BufferAttribute,
      );
      const margin = 1e-4;

      for (const instance of instances) {
        const marker = layer.markersById.get(instance.instanceId);
        expect(marker, instance.instanceId).toBeDefined();
        expect(marker!.userData.landmarkId).toBe(instance.instanceId);
        expect(marker!.userData.structureId).toBe(id);
        expect(marker!.userData.boneStructureId).toBe(id);
        expect(marker!.visible).toBe(false);

        const p = marker!.position;
        expect(p.x).toBeGreaterThanOrEqual(box.min.x - margin);
        expect(p.x).toBeLessThanOrEqual(box.max.x + margin);
        expect(p.y).toBeGreaterThanOrEqual(box.min.y - margin);
        expect(p.y).toBeLessThanOrEqual(box.max.y + margin);
        expect(p.z).toBeGreaterThanOrEqual(box.min.z - margin);
        expect(p.z).toBeLessThanOrEqual(box.max.z + margin);

        const normal = marker!.userData.surfaceNormal as number[];
        expect(normal).toHaveLength(3);
        expect(Math.hypot(normal[0]!, normal[1]!, normal[2]!)).toBeCloseTo(1, 5);
      }
    }
  });

  it('sol ve sağ humerus işaretçileri aynalanır', () => {
    const leftLayer = buildBoneLandmarkMarkers(
      new Map([[humerusLeftId, [makeRealMesh(humerusLeftId)]]]),
    );
    const rightLayer = buildBoneLandmarkMarkers(
      new Map([[humerusRightId, [makeRealMesh(humerusRightId)]]]),
    );

    const leftInstances = getBoneLandmarksForStructure(humerusLeftId);
    for (const leftInstance of leftInstances) {
      const rightInstance = getBoneLandmarksForStructure(humerusRightId).find(
        (instance) => instance.definitionId === leftInstance.definitionId,
      );
      expect(rightInstance).toBeDefined();
      const leftMarker = leftLayer.markersById.get(leftInstance.instanceId)!;
      const rightMarker = rightLayer.markersById.get(rightInstance!.instanceId)!;
      expect(rightMarker.position.x).toBeCloseTo(-leftMarker.position.x, 1);
      expect(rightMarker.position.y).toBeCloseTo(leftMarker.position.y, 1);
    }
  });

  it('mesh verisi olmayan yapı için işaretçi üretmez', () => {
    const layer = buildBoneLandmarkMarkers(new Map());
    expect(layer.group.children).toHaveLength(0);
    expect(layer.markersById.size).toBe(0);
  });

  it('gerçek mesh verisiyle tanımlı tüm bölümler için işaretçi üretir', () => {
    const bonesWithLandmarks = new Set(
      BONE_LANDMARK_INSTANCES.map((instance) => instance.boneStructureId),
    );
    const meshes = new Map<string, THREE.Object3D[]>();
    for (const id of bonesWithLandmarks) {
      meshes.set(id, [makeRealMesh(id)]);
    }

    const layer = buildBoneLandmarkMarkers(meshes);
    expect(layer.markersById.size).toBe(BONE_LANDMARK_INSTANCES.length);
    expect(layer.group.children).toHaveLength(BONE_LANDMARK_INSTANCES.length);
  });
});
