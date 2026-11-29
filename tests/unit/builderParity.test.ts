import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ANATOMY_BY_ID, ANATOMY_STRUCTURES } from '../../src/data/anatomyRegistry';
import { buildAnatomyLayers, type AnatomyLayerGroups } from '../../src/scene/builders';
import { setMaterialHighlight } from '../../src/scene/materials/anatomyMaterials';
import type { AnatomicalSystem } from '../../src/types/anatomy';

function getStructureMesh(layers: AnatomyLayerGroups, id: string): THREE.Mesh {
  const objs = layers.meshByStructureId.get(id);
  expect(objs, `Missing mesh for ${id}`).toBeDefined();
  expect(objs!.length).toBeGreaterThanOrEqual(1);
  const mesh = objs![0];
  expect(mesh).toBeInstanceOf(THREE.Mesh);
  return mesh as THREE.Mesh;
}

function getMeshWorldBox(mesh: THREE.Mesh): THREE.Box3 {
  mesh.updateWorldMatrix(true, false);
  return new THREE.Box3().setFromObject(mesh);
}

interface TriBBox {
  a: THREE.Vector3;
  b: THREE.Vector3;
  c: THREE.Vector3;
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
}

interface MeshCollisionData {
  verts: THREE.Vector3[];
  tris: TriBBox[];
  box: THREE.Box3;
}

function extractMeshCollisionData(mesh: THREE.Mesh): MeshCollisionData {
  mesh.updateWorldMatrix(true, false);
  const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const idx = mesh.geometry.getIndex();

  const rawVerts: THREE.Vector3[] = [];
  const uniqMap = new Map<string, THREE.Vector3>();
  const uniqVerts: THREE.Vector3[] = [];

  for (let i = 0; i < pos.count; i++) {
    const v = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(
      mesh.matrixWorld,
    );
    rawVerts.push(v);
    const key = `${Math.round(v.x * 1e5)},${Math.round(v.y * 1e5)},${Math.round(v.z * 1e5)}`;
    if (!uniqMap.has(key)) {
      uniqMap.set(key, v);
      uniqVerts.push(v);
    }
  }

  const tris: TriBBox[] = [];
  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    tris.push({
      a,
      b,
      c,
      minX: Math.min(a.x, b.x, c.x),
      minY: Math.min(a.y, b.y, c.y),
      minZ: Math.min(a.z, b.z, c.z),
      maxX: Math.max(a.x, b.x, c.x),
      maxY: Math.max(a.y, b.y, c.y),
      maxZ: Math.max(a.z, b.z, c.z),
    });
  };

  if (idx) {
    for (let i = 0; i < idx.count; i += 3) {
      pushTri(rawVerts[idx.getX(i)], rawVerts[idx.getX(i + 1)], rawVerts[idx.getX(i + 2)]);
    }
  } else {
    for (let i = 0; i < rawVerts.length; i += 3) {
      pushTri(rawVerts[i], rawVerts[i + 1], rawVerts[i + 2]);
    }
  }

  return {
    verts: uniqVerts,
    tris,
    box: new THREE.Box3().setFromObject(mesh),
  };
}

const PARITY_DIRS = [
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(0.37, 0.91, 0.19).normalize(),
  new THREE.Vector3(0.11, -0.29, 0.95).normalize(),
];
const _edge1 = new THREE.Vector3();
const _edge2 = new THREE.Vector3();
const _h = new THREE.Vector3();
const _s = new THREE.Vector3();
const _q = new THREE.Vector3();
const _tri = new THREE.Triangle();
const _closest = new THREE.Vector3();

function countRayHits(orig: THREE.Vector3, dir: THREE.Vector3, tris: TriBBox[]): number {
  let count = 0;
  for (const t of tris) {
    if (dir.x > 0.9) {
      if (
        orig.y < t.minY ||
        orig.y > t.maxY ||
        orig.z < t.minZ ||
        orig.z > t.maxZ ||
        orig.x > t.maxX
      ) {
        continue;
      }
    }
    _edge1.subVectors(t.b, t.a);
    _edge2.subVectors(t.c, t.a);
    _h.crossVectors(dir, _edge2);
    const a = _edge1.dot(_h);
    if (Math.abs(a) < 1e-10) continue;
    const f = 1.0 / a;
    _s.subVectors(orig, t.a);
    const u = f * _s.dot(_h);
    if (u < 0 || u > 1) continue;
    _q.crossVectors(_s, _edge1);
    const v = f * dir.dot(_q);
    if (v < 0 || u + v > 1) continue;
    const dist = f * _edge2.dot(_q);
    if (dist > 1e-7) count += 1;
  }
  return count;
}

function countVerticesInsideMesh(
  verts: THREE.Vector3[],
  target: MeshCollisionData,
): number {
  let inside = 0;
  for (const v of verts) {
    if (!target.box.containsPoint(v)) continue;
    let votes = 0;
    for (const d of PARITY_DIRS) {
      if (countRayHits(v, d, target.tris) % 2 === 1) {
        votes += 1;
      }
    }
    if (votes >= 2) {
      inside += 1;
    }
  }
  return inside;
}

function minSurfaceDistance(a: MeshCollisionData, b: MeshCollisionData): number {
  let minSq = Infinity;
  const scan = (verts: THREE.Vector3[], tris: TriBBox[], targetBox: THREE.Box3) => {
    for (const p of verts) {
      const dxBox = p.x < targetBox.min.x ? targetBox.min.x - p.x : p.x > targetBox.max.x ? p.x - targetBox.max.x : 0;
      const dyBox = p.y < targetBox.min.y ? targetBox.min.y - p.y : p.y > targetBox.max.y ? p.y - targetBox.max.y : 0;
      const dzBox = p.z < targetBox.min.z ? targetBox.min.z - p.z : p.z > targetBox.max.z ? p.z - targetBox.max.z : 0;
      if (dxBox * dxBox + dyBox * dyBox + dzBox * dzBox >= minSq) continue;

      for (const t of tris) {
        const dx = p.x < t.minX ? t.minX - p.x : p.x > t.maxX ? p.x - t.maxX : 0;
        if (dx * dx >= minSq) continue;
        const dy = p.y < t.minY ? t.minY - p.y : p.y > t.maxY ? p.y - t.maxY : 0;
        if (dx * dx + dy * dy >= minSq) continue;
        const dz = p.z < t.minZ ? t.minZ - p.z : p.z > t.maxZ ? p.z - t.maxZ : 0;
        if (dx * dx + dy * dy + dz * dz >= minSq) continue;

        _tri.set(t.a, t.b, t.c);
        _tri.closestPointToPoint(p, _closest);
        const dSq = p.distanceToSquared(_closest);
        if (dSq < minSq) {
          minSq = dSq;
        }
      }
    }
  };
  scan(a.verts, b.tris, b.box);
  scan(b.verts, a.tris, a.box);
  return Math.sqrt(minSq);
}

describe('Anatomi 3B — Procedural 3D Geometry Builders & Parity', () => {
  let layers: AnatomyLayerGroups;

  beforeAll(() => {
    layers = buildAnatomyLayers();
    layers.root.updateMatrixWorld(true);
  });

  afterAll(() => {
    layers.dispose();
  });

  it('1. maintains 100% 1:1 parity across all 382 structures with zero orphaned meshes', () => {
    expect(layers.meshByStructureId.size).toBe(382);
    expect(layers.meshByStructureId.size).toBe(ANATOMY_STRUCTURES.length);

    const systemCounts: Record<AnatomicalSystem, number> = {
      bone: 0,
      muscle: 0,
      vessel: 0,
    };
    let arteryCount = 0;
    let veinCount = 0;

    for (const structure of ANATOMY_STRUCTURES) {
      const mesh = getStructureMesh(layers, structure.id);
      systemCounts[structure.system] += 1;
      if (structure.vesselKind === 'artery') arteryCount += 1;
      if (structure.vesselKind === 'vein') veinCount += 1;

      let insideSystemGroup = false;
      let parent: THREE.Object3D | null = mesh.parent;
      while (parent) {
        if (parent === layers.groups[structure.system]) {
          insideSystemGroup = true;
          break;
        }
        parent = parent.parent;
      }
      expect(
        insideSystemGroup,
        `${structure.id} must reside inside groups.${structure.system}`,
      ).toBe(true);
    }

    expect(systemCounts.bone).toBe(200);
    expect(systemCounts.muscle).toBe(120);
    expect(systemCounts.vessel).toBe(62);
    expect(arteryCount).toBe(36);
    expect(veinCount).toBe(26);

    let totalMeshesInRoot = 0;
    layers.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        totalMeshesInRoot += 1;
        expect(typeof obj.userData.structureId).toBe('string');
        expect(ANATOMY_BY_ID.has(obj.userData.structureId)).toBe(true);
      }
    });
    expect(totalMeshesInRoot).toBe(382);
  });

  it('2. satisfies userData contract and per-structure material isolation', () => {
    const seenMaterials = new Set<THREE.Material>();

    for (const structure of ANATOMY_STRUCTURES) {
      const mesh = getStructureMesh(layers, structure.id);
      expect(mesh.userData.structureId).toBe(structure.id);
      expect(mesh.userData.system).toBe(structure.system);
      if (structure.system === 'vessel') {
        expect(mesh.userData.vesselKind).toBe(structure.vesselKind);
      } else {
        expect(mesh.userData.vesselKind).toBeUndefined();
      }

      const mat = mesh.material as THREE.MeshStandardMaterial;
      expect(mat).toBeInstanceOf(THREE.MeshStandardMaterial);
      expect(seenMaterials.has(mat)).toBe(false);
      seenMaterials.add(mat);

      expect(mat.emissive.getHex()).toBe(0x000000);
      expect(mat.emissiveIntensity).toBe(0);

      if (structure.system === 'muscle') {
        expect(mat.color.getHex()).toBe(0xffffff);
        expect(mat.vertexColors).toBe(true);
        expect(mesh.geometry.getAttribute('color')).toBeDefined();
      }
    }

    // Highlight mutation on one mesh must not affect sibling meshes
    const target = getStructureMesh(layers, 'bone_ll_femur_l');
    const sibling = getStructureMesh(layers, 'bone_ll_femur_r');
    setMaterialHighlight(target.material as THREE.Material, 'selected');
    expect((target.material as THREE.MeshStandardMaterial).emissiveIntensity).toBeGreaterThan(0);
    expect((sibling.material as THREE.MeshStandardMaterial).emissiveIntensity).toBe(0);
    setMaterialHighlight(target.material as THREE.Material, 'none');
    expect((target.material as THREE.MeshStandardMaterial).emissiveIntensity).toBe(0);
  });

  it('3. verifies geometry buffers have finite attributes, non-zero triangles, and valid Box3', () => {
    for (const structure of ANATOMY_STRUCTURES) {
      const mesh = getStructureMesh(layers, structure.id);
      const geom = mesh.geometry;
      const pos = geom.getAttribute('position') as THREE.BufferAttribute;
      const norm = geom.getAttribute('normal') as THREE.BufferAttribute;
      const uv = geom.getAttribute('uv') as THREE.BufferAttribute;

      expect(pos).toBeDefined();
      expect(norm).toBeDefined();
      expect(uv).toBeDefined();
      expect(pos.count).toBeGreaterThanOrEqual(12);

      const triCount = geom.index ? geom.index.count / 3 : pos.count / 3;
      expect(triCount).toBeGreaterThanOrEqual(4);

      let allFinite = true;
      for (let i = 0; i < pos.count; i++) {
        if (
          !Number.isFinite(pos.getX(i)) ||
          !Number.isFinite(pos.getY(i)) ||
          !Number.isFinite(pos.getZ(i)) ||
          !Number.isFinite(norm.getX(i)) ||
          !Number.isFinite(norm.getY(i)) ||
          !Number.isFinite(norm.getZ(i)) ||
          !Number.isFinite(uv.getX(i)) ||
          !Number.isFinite(uv.getY(i))
        ) {
          allFinite = false;
          break;
        }
      }
      expect(allFinite, `${structure.id} has non-finite attribute`).toBe(true);

      const box = getMeshWorldBox(mesh);
      expect(box.isEmpty()).toBe(false);
      const size = new THREE.Vector3();
      box.getSize(size);
      expect(size.x, `${structure.id} size.x`).toBeGreaterThan(0.001);
      expect(size.y, `${structure.id} size.y`).toBeGreaterThan(0.001);
      expect(size.z, `${structure.id} size.z`).toBeGreaterThan(0.001);
    }
  });

  it('4. maintains 1.76 m human envelope and boundsCenter proximity for all structures', () => {
    const rootBox = new THREE.Box3().setFromObject(layers.root);
    const height = rootBox.max.y - rootBox.min.y;
    expect(rootBox.min.y).toBeGreaterThanOrEqual(-0.005);
    expect(rootBox.max.y).toBeGreaterThanOrEqual(1.75);
    expect(rootBox.max.y).toBeLessThanOrEqual(1.78);
    expect(height).toBeGreaterThanOrEqual(1.73);
    expect(height).toBeLessThanOrEqual(1.78);
    expect(rootBox.min.x).toBeGreaterThanOrEqual(-0.38);
    expect(rootBox.max.x).toBeLessThanOrEqual(0.38);

    const center = new THREE.Vector3();
    for (const structure of ANATOMY_STRUCTURES) {
      const mesh = getStructureMesh(layers, structure.id);
      const box = getMeshWorldBox(mesh);
      box.getCenter(center);
      const target = new THREE.Vector3(...structure.boundsCenter);
      const dist = center.distanceTo(target);
      expect(
        dist,
        `${structure.id} Box3 center ${center.toArray().map((n) => n.toFixed(3))} too far from boundsCenter ${structure.boundsCenter}`,
      ).toBeLessThanOrEqual(0.085);
    }
  });

  it('5. enforces concentric radial depth, mediastinum enclosure, full-overlap IJV/SCM/EJV layering, zero bone penetration, and >= 4 mm full-curve periosteal clearance', () => {
    // Hollow ribcage enclosing thoracic mediastinum (|X| < 0.09)
    const sternumBox = getMeshWorldBox(getStructureMesh(layers, 'bone_tr_corpus_sterni'));
    const thoracicSpineBox = getMeshWorldBox(
      getStructureMesh(layers, 'bone_tr_vertebra_t6'),
    );
    const leftRibsBox = getMeshWorldBox(getStructureMesh(layers, 'bone_tr_costa_5_l'));
    const rightRibsBox = getMeshWorldBox(getStructureMesh(layers, 'bone_tr_costa_5_r'));

    expect(leftRibsBox.max.x).toBeGreaterThan(0.11);
    expect(rightRibsBox.min.x).toBeLessThan(-0.11);

    const mediastinalIds = [
      'vessel_tr_arcus_aortae',
      'vessel_tr_truncus_brachiocephalicus',
      'vessel_tr_aorta_thoracica',
      'vessel_tr_vena_cava_superior',
      'vessel_tr_brachiocephalica_v_r',
      'vessel_tr_brachiocephalica_v_l',
    ];
    for (const id of mediastinalIds) {
      const b = getMeshWorldBox(getStructureMesh(layers, id));
      expect(Math.abs(b.min.x), `${id} minX`).toBeLessThan(0.09);
      expect(Math.abs(b.max.x), `${id} maxX`).toBeLessThan(0.09);
      expect(b.max.z, `${id} behind sternum`).toBeLessThan(sternumBox.max.z);
      expect(b.min.z, `${id} anterior to spine`).toBeGreaterThan(thoracicSpineBox.min.z);
    }

    // Unpaired right brachiocephalic trunk
    const truncusBox = getMeshWorldBox(
      getStructureMesh(layers, 'vessel_tr_truncus_brachiocephalicus'),
    );
    expect(truncusBox.max.x).toBeLessThan(0);

    // Precompute collision data for all 41 bones and 62 vessels
    const boneData = new Map<string, MeshCollisionData>();
    const vesselData = new Map<string, MeshCollisionData>();
    for (const s of ANATOMY_STRUCTURES) {
      if (s.system === 'bone') {
        boneData.set(s.id, extractMeshCollisionData(getStructureMesh(layers, s.id)));
      } else if (s.system === 'vessel') {
        vesselData.set(s.id, extractMeshCollisionData(getStructureMesh(layers, s.id)));
      }
    }

    // IJV strictly deep/medial to SCM; EJV strictly superficial to SCM across full overlap Y in [1.45, 1.56]
    // with zero vertices inside SCM
    for (const side of ['l', 'r'] as const) {
      const scm = extractMeshCollisionData(getStructureMesh(layers, `muscle_hn_scm_${side}`));
      const ijv = vesselData.get(`vessel_hn_jugularis_interna_${side}`)!;
      const ejv = vesselData.get(`vessel_hn_jugularis_externa_${side}`)!;

      expect(
        countVerticesInsideMesh(ejv.verts, scm),
        `EJV_${side} penetrates SCM_${side}`,
      ).toBe(0);
      expect(
        countVerticesInsideMesh(ijv.verts, scm),
        `IJV_${side} penetrates SCM_${side}`,
      ).toBe(0);

      const sliceCount = 6;
      const sliceSpan = (1.56 - 1.45) / sliceCount;
      for (let i = 0; i < sliceCount; i++) {
        const y0 = 1.45 + i * sliceSpan;
        const y1 = y0 + sliceSpan;
        const ijvBand = ijv.verts.filter((v) => v.y >= y0 && v.y <= y1);
        const scmBand = scm.verts.filter((v) => v.y >= y0 && v.y <= y1);
        const ejvBand = ejv.verts.filter((v) => v.y >= y0 && v.y <= y1);

        expect(ijvBand.length, `IJV_${side} empty in [${y0},${y1}]`).toBeGreaterThan(0);
        expect(scmBand.length, `SCM_${side} empty in [${y0},${y1}]`).toBeGreaterThan(0);
        expect(ejvBand.length, `EJV_${side} empty in [${y0},${y1}]`).toBeGreaterThan(0);

        const stats = (verts: THREE.Vector3[]) => {
          let sumAbsX = 0;
          let sumZ = 0;
          let sumR = 0;
          let maxR = 0;
          for (const v of verts) {
            sumAbsX += Math.abs(v.x);
            sumZ += v.z;
            const r = Math.hypot(v.x, v.z + 0.005);
            sumR += r;
            if (r > maxR) maxR = r;
          }
          return {
            meanAbsX: sumAbsX / verts.length,
            meanZ: sumZ / verts.length,
            meanR: sumR / verts.length,
            maxR,
          };
        };

        const ijvS = stats(ijvBand);
        const scmS = stats(scmBand);
        const ejvS = stats(ejvBand);

        expect(
          ijvS.meanAbsX,
          `IJV_${side} meanAbsX at Y=[${y0.toFixed(3)},${y1.toFixed(3)}]`,
        ).toBeLessThan(scmS.meanAbsX);
        expect(
          ijvS.meanR,
          `IJV_${side} meanR at Y=[${y0.toFixed(3)},${y1.toFixed(3)}]`,
        ).toBeLessThan(scmS.meanR);
        if (y1 <= 1.55) {
          expect(
            ijvS.meanZ,
            `IJV_${side} meanZ at Y=[${y0.toFixed(3)},${y1.toFixed(3)}]`,
          ).toBeLessThan(scmS.meanZ);
        }
        expect(
          ejvS.meanR,
          `EJV_${side} must remain superficial to SCM_${side} outer radius at Y=[${y0.toFixed(3)},${y1.toFixed(3)}]`,
        ).toBeGreaterThan(scmS.maxR);
      }
    }

    // Superficial muscles wrap externally to bones and deep vessels
    const femurL = getMeshWorldBox(getStructureMesh(layers, 'bone_ll_femur_l'));
    const quadL = getMeshWorldBox(getStructureMesh(layers, 'muscle_ll_rectus_femoris_l'));
    const hamL = getMeshWorldBox(getStructureMesh(layers, 'muscle_ll_biceps_femoris_l'));
    expect(quadL.max.z).toBeGreaterThan(femurL.max.z);
    expect(hamL.min.z).toBeLessThan(femurL.min.z);

    const humerusL = getMeshWorldBox(getStructureMesh(layers, 'bone_ul_humerus_l'));
    const brachialisAL = getMeshWorldBox(getStructureMesh(layers, 'vessel_ul_brachialis_a_l'));
    const bicepsL = getMeshWorldBox(getStructureMesh(layers, 'muscle_ul_biceps_brachii_l'));
    expect(bicepsL.max.z).toBeGreaterThan(brachialisAL.max.z);
    expect(brachialisAL.max.z).toBeGreaterThan(humerusL.max.z);

    const tibiaL = getMeshWorldBox(getStructureMesh(layers, 'bone_ll_tibia_l'));
    const postTibAL = getMeshWorldBox(
      getStructureMesh(layers, 'vessel_ll_tibialis_posterior_a_l'),
    );
    const tricepsSuraeL = getMeshWorldBox(getStructureMesh(layers, 'muscle_ll_gastrocnemius_l'));
    expect(tricepsSuraeL.min.z).toBeLessThan(postTibAL.min.z);
    expect(postTibAL.min.z).toBeLessThan(tibiaL.min.z);

    const pecL = getMeshWorldBox(getStructureMesh(layers, 'muscle_tr_pectoralis_major_l'));
    expect(pecL.max.z).toBeGreaterThan(leftRibsBox.max.z);

    // Zero vertices of ANY vessel (62/62) may penetrate ANY bone mesh (41/41),
    // and every nearby vessel-bone pair must maintain >= 4.0 mm (0.004 m) surface clearance
    for (const [vesselId, vessel] of vesselData) {
      for (const [boneId, bone] of boneData) {
        const expandedBoneBox = bone.box.clone().expandByScalar(0.005);
        if (!expandedBoneBox.intersectsBox(vessel.box)) continue;

        if (bone.box.intersectsBox(vessel.box)) {
          const insideCount = countVerticesInsideMesh(vessel.verts, bone);
          expect(
            insideCount,
            `${vesselId} has ${insideCount} vertices inside ${boneId}`,
          ).toBe(0);
        }

        const clearance = minSurfaceDistance(vessel, bone);
        expect(
          clearance,
          `${vesselId} vs ${boneId} full-curve clearance ${(clearance * 1000).toFixed(2)} mm < 4.00 mm`,
        ).toBeGreaterThanOrEqual(0.004);
      }
    }

    // Explicit full-curve >= 4.0 mm (0.004 m) periosteal clearance checks across all key anatomical pairs
    const fullCurveClearancePairs: Array<[string, string]> = [
      ['vessel_hn_vertebralis_l', 'bone_hn_vertebra_c4'],
      ['vessel_hn_vertebralis_r', 'bone_hn_vertebra_c4'],
      ['vessel_hn_vertebralis_l', 'bone_hn_occipitale'],
      ['vessel_hn_vertebralis_r', 'bone_hn_occipitale'],
      ['vessel_hn_jugularis_externa_l', 'bone_hn_mandibula'],
      ['vessel_hn_jugularis_externa_r', 'bone_hn_mandibula'],
      ['vessel_ul_subclavia_a_l', 'bone_tr_costa_1_l'],
      ['vessel_ul_subclavia_a_r', 'bone_tr_costa_1_r'],
      ['vessel_ul_subclavia_v_l', 'bone_tr_costa_1_l'],
      ['vessel_ul_subclavia_v_r', 'bone_tr_costa_1_r'],
      ['vessel_tr_aorta_thoracica', 'bone_tr_vertebra_t6'],
      ['vessel_tr_aorta_abdominalis', 'bone_tr_vertebra_l3'],
      ['vessel_tr_iliaca_externa_a_l', 'bone_tr_coxae_l'],
      ['vessel_tr_iliaca_externa_a_r', 'bone_tr_coxae_r'],
      ['vessel_tr_iliaca_externa_v_l', 'bone_tr_coxae_l'],
      ['vessel_tr_iliaca_externa_v_r', 'bone_tr_coxae_r'],
      ['vessel_ul_brachialis_a_l', 'bone_ul_humerus_l'],
      ['vessel_ul_brachialis_a_r', 'bone_ul_humerus_r'],
      ['vessel_ul_radialis_a_l', 'bone_ul_radius_l'],
      ['vessel_ul_radialis_a_r', 'bone_ul_radius_r'],
      ['vessel_ul_radialis_a_l', 'bone_ul_humerus_l'],
      ['vessel_ul_ulnaris_a_l', 'bone_ul_ulna_l'],
      ['vessel_ul_ulnaris_a_r', 'bone_ul_ulna_r'],
      ['vessel_ul_ulnaris_a_l', 'bone_ul_pisiforme_l'],
      ['vessel_ul_ulnaris_a_r', 'bone_ul_pisiforme_r'],
      ['vessel_ul_basilica_v_l', 'bone_ul_ulna_l'],
      ['vessel_ul_basilica_v_l', 'bone_ul_humerus_l'],
      ['vessel_ul_cephalica_v_l', 'bone_ul_radius_l'],
      ['vessel_ll_femoralis_a_l', 'bone_ll_femur_l'],
      ['vessel_ll_femoralis_a_r', 'bone_ll_femur_r'],
      ['vessel_ll_profunda_femoris_a_l', 'bone_ll_femur_l'],
      ['vessel_ll_poplitea_a_l', 'bone_ll_femur_l'],
      ['vessel_ll_poplitea_a_r', 'bone_ll_femur_r'],
      ['vessel_ll_poplitea_a_l', 'bone_ll_tibia_l'],
      ['vessel_ll_tibialis_anterior_a_l', 'bone_ll_tibia_l'],
      ['vessel_ll_tibialis_anterior_a_r', 'bone_ll_tibia_r'],
      ['vessel_ll_tibialis_anterior_a_l', 'bone_ll_fibula_l'],
      ['vessel_ll_tibialis_anterior_a_r', 'bone_ll_fibula_r'],
      ['vessel_ll_tibialis_posterior_a_l', 'bone_ll_tibia_l'],
      ['vessel_ll_tibialis_posterior_a_r', 'bone_ll_tibia_r'],
      ['vessel_ll_saphena_magna_v_l', 'bone_ll_femur_l'],
      ['vessel_ll_saphena_magna_v_l', 'bone_ll_tibia_l'],
    ];

    for (const [vesselId, boneId] of fullCurveClearancePairs) {
      const clearance = minSurfaceDistance(vesselData.get(vesselId)!, boneData.get(boneId)!);
      expect(
        clearance,
        `${vesselId} vs ${boneId} full-curve clearance ${(clearance * 1000).toFixed(2)} mm < 4.00 mm`,
      ).toBeGreaterThanOrEqual(0.004);
    }

    // Explicit vertebral <-> subclavian junction continuity (<= 0.5 mm surface contact)
    for (const side of ['l', 'r'] as const) {
      const vert = vesselData.get(`vessel_hn_vertebralis_${side}`)!;
      const subA = vesselData.get(`vessel_ul_subclavia_a_${side}`)!;
      const junctionDist = minSurfaceDistance(vert, subA);
      expect(
        junctionDist,
        `vessel_hn_vertebralis_${side} <-> vessel_ul_subclavia_a_${side} gap ${(junctionDist * 1000).toFixed(2)} mm > 0.50 mm`,
      ).toBeLessThanOrEqual(0.0005);
    }

    // Full vascular connected-component continuity (<= 0.5 mm arterial, <= 1.5 mm venous surface contact)
    const computeConnectedComponentSizes = (vesselIds: string[], contactThresholdM = 0.0015): number[] => {
      const n = vesselIds.length;
      const adj: number[][] = Array.from({ length: n }, () => []);
      for (let i = 0; i < n; i++) {
        const a = vesselData.get(vesselIds[i])!;
        for (let j = i + 1; j < n; j++) {
          const b = vesselData.get(vesselIds[j])!;
          const expandedA = a.box.clone().expandByScalar(contactThresholdM);
          if (!expandedA.intersectsBox(b.box)) continue;
          if (minSurfaceDistance(a, b) <= contactThresholdM) {
            adj[i].push(j);
            adj[j].push(i);
          }
        }
      }
      const visited = new Array<boolean>(n).fill(false);
      const sizes: number[] = [];
      for (let i = 0; i < n; i++) {
        if (visited[i]) continue;
        const queue = [i];
        visited[i] = true;
        let count = 0;
        while (queue.length > 0) {
          const cur = queue.shift()!;
          count += 1;
          for (const nxt of adj[cur]) {
            if (!visited[nxt]) {
              visited[nxt] = true;
              queue.push(nxt);
            }
          }
        }
        sizes.push(count);
      }
      return sizes.sort((x, y) => y - x);
    };

    const arteryIds = ANATOMY_STRUCTURES.filter(
      (s) => s.system === 'vessel' && s.vesselKind === 'artery',
    ).map((s) => s.id);
    const veinIds = ANATOMY_STRUCTURES.filter(
      (s) => s.system === 'vessel' && s.vesselKind === 'vein',
    ).map((s) => s.id);

    const arteryComponents = computeConnectedComponentSizes(arteryIds, 0.0005);
    expect(
      arteryComponents,
      `Arteries (${arteryIds.length}) must form 1 connected tree, got ${JSON.stringify(arteryComponents)}`,
    ).toEqual([36]);

    const veinComponents = computeConnectedComponentSizes(veinIds, 0.0015);
    expect(
      veinComponents,
      `Veins (${veinIds.length}) must form 2 connected trees (15 SVC + 11 IVC), got ${JSON.stringify(veinComponents)}`,
    ).toEqual([15, 11]);

    // Superficial subcutaneous veins must remain strictly outside superficial muscles (0 inside vertices)
    const muscleCollisionCache = new Map<string, MeshCollisionData>();
    const getMuscleData = (muscleId: string) => {
      let cached = muscleCollisionCache.get(muscleId);
      if (!cached) {
        cached = extractMeshCollisionData(getStructureMesh(layers, muscleId));
        muscleCollisionCache.set(muscleId, cached);
      }
      return cached;
    };

    const superficialPairs: Array<[string, string[]]> = [
      ['vessel_hn_jugularis_externa', ['muscle_hn_scm']],
      [
        'vessel_ul_cephalica_v',
        ['muscle_ul_biceps_brachii', 'muscle_ul_deltoideus', 'muscle_ul_brachioradialis', 'muscle_tr_pectoralis_major'],
      ],
      ['vessel_ul_basilica_v', ['muscle_ul_biceps_brachii', 'muscle_ul_flexor_carpi_radialis', 'muscle_tr_pectoralis_major']],
      ['vessel_ll_saphena_magna_v', ['muscle_ll_rectus_femoris', 'muscle_ll_sartorius', 'muscle_ll_gastrocnemius']],
    ];

    for (const side of ['l', 'r'] as const) {
      for (const [veinBase, muscleBases] of superficialPairs) {
        const vein = vesselData.get(`${veinBase}_${side}`)!;
        for (const muscleBase of muscleBases) {
          const muscle = getMuscleData(`${muscleBase}_${side}`);
          const inside = countVerticesInsideMesh(vein.verts, muscle);
          expect(
            inside,
            `${veinBase}_${side} has ${inside} vertices inside ${muscleBase}_${side}`,
          ).toBe(0);
        }
      }
    }

    // Bidirectional 0-inside-vertex clearance for subclavia_a_{l,r} and vertebralis_{l,r}
    // against scaleni_{l,r}, jugularis_interna_{l,r}, and non-bifurcating carotis_communis
    const expectZeroBidirectionalOverlap = (
      idA: string,
      dataA: MeshCollisionData,
      idB: string,
      dataB: MeshCollisionData,
    ) => {
      const inAB = countVerticesInsideMesh(dataA.verts, dataB);
      const inBA = countVerticesInsideMesh(dataB.verts, dataA);
      expect(inAB, `${idA} has ${inAB} vertices inside ${idB}`).toBe(0);
      expect(inBA, `${idB} has ${inBA} vertices inside ${idA}`).toBe(0);
    };

    for (const side of ['l', 'r'] as const) {
      const subA = vesselData.get(`vessel_ul_subclavia_a_${side}`)!;
      const vert = vesselData.get(`vessel_hn_vertebralis_${side}`)!;
      const scaleni = getMuscleData(`muscle_hn_scalenus_anterior_${side}`);
      const ijv = vesselData.get(`vessel_hn_jugularis_interna_${side}`)!;

      expectZeroBidirectionalOverlap(`vessel_ul_subclavia_a_${side}`, subA, `muscle_hn_scalenus_anterior_${side}`, scaleni);
      expectZeroBidirectionalOverlap(`vessel_hn_vertebralis_${side}`, vert, `muscle_hn_scalenus_anterior_${side}`, scaleni);
      expectZeroBidirectionalOverlap(`vessel_ul_subclavia_a_${side}`, subA, `vessel_hn_jugularis_interna_${side}`, ijv);
      expectZeroBidirectionalOverlap(`vessel_hn_vertebralis_${side}`, vert, `vessel_hn_jugularis_interna_${side}`, ijv);
    }

    expectZeroBidirectionalOverlap(
      'vessel_ul_subclavia_a_l',
      vesselData.get('vessel_ul_subclavia_a_l')!,
      'vessel_hn_carotis_communis_l',
      vesselData.get('vessel_hn_carotis_communis_l')!,
    );
    expectZeroBidirectionalOverlap(
      'vessel_hn_vertebralis_l',
      vesselData.get('vessel_hn_vertebralis_l')!,
      'vessel_hn_carotis_communis_l',
      vesselData.get('vessel_hn_carotis_communis_l')!,
    );
    expectZeroBidirectionalOverlap(
      'vessel_hn_vertebralis_r',
      vesselData.get('vessel_hn_vertebralis_r')!,
      'vessel_hn_carotis_communis_r',
      vesselData.get('vessel_hn_carotis_communis_r')!,
    );
  });

  it('6. verifies exact bilateral mirror symmetry on all symmetric paired structures', () => {
    const asymmetricBaseIds = new Set([
      'vessel_tr_brachiocephalica_v',
      'vessel_tr_iliaca_communis_v',
      'vessel_hn_carotis_communis',
      'vessel_ul_subclavia_a',
    ]);

    const pairedBases = new Set(
      ANATOMY_STRUCTURES.filter((s) => s.id.endsWith('_l')).map((s) => s.baseId),
    );

    for (const baseId of pairedBases) {
      const boxL = getMeshWorldBox(getStructureMesh(layers, `${baseId}_l`));
      const boxR = getMeshWorldBox(getStructureMesh(layers, `${baseId}_r`));

      if (asymmetricBaseIds.has(baseId)) {
        // Asymmetric proximal origins/confluences, still opposite sides of midline
        expect(boxL.max.x).toBeGreaterThan(0);
        expect(boxR.min.x).toBeLessThan(0);
        continue;
      }

      expect(Math.abs(boxR.min.x + boxL.max.x), `${baseId} minX/maxX`).toBeLessThan(1e-4);
      expect(Math.abs(boxR.max.x + boxL.min.x), `${baseId} maxX/minX`).toBeLessThan(1e-4);
      expect(Math.abs(boxR.min.y - boxL.min.y), `${baseId} minY`).toBeLessThan(1e-4);
      expect(Math.abs(boxR.max.y - boxL.max.y), `${baseId} maxY`).toBeLessThan(1e-4);
      expect(Math.abs(boxR.min.z - boxL.min.z), `${baseId} minZ`).toBeLessThan(1e-4);
      expect(Math.abs(boxR.max.z - boxL.max.z), `${baseId} maxZ`).toBeLessThan(1e-4);
    }
  });

  it('7. supports clean idempotent dispose()', () => {
    const temp = buildAnatomyLayers();
    expect(temp.meshByStructureId.size).toBe(382);
    expect(temp.root.children.length).toBe(3);

    temp.dispose();
    expect(temp.meshByStructureId.size).toBe(0);
    expect(temp.root.children.length).toBe(0);

    // Second dispose call must be a safe no-op
    expect(() => temp.dispose()).not.toThrow();
  });
});
