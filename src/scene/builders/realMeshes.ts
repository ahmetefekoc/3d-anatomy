import * as THREE from 'three';
import {
  ANATOMY_STRUCTURES,
  registerRuntimeStructures,
} from '../../data/anatomyRegistry';
import type {
  AnatomicalSystem,
  AnatomyStructure,
  BodyRegion,
  Laterality,
  VesselKind,
} from '../../types/anatomy';
import type { AnatomyMaterialPalette } from '../materials/anatomyMaterials';
import { registerStructureMesh, tagAnatomyMesh } from './geometryHelpers';

/**
 * Gerçek anatomik mesh verisi.
 * - Kemikler: BodyParts3D 4.0 yüksek çözünürlüklü (Loop alt-bölümlemeli) 200 kemik + kemik dokusu.
 * - Kaslar (402), Arterler (639) ve Venler (404): human-atlas-main (BodyParts3D 4.0) doğrudan entegre.
 */
export interface RealMeshItem {
  positions: Float32Array;
  indices: Uint32Array;
  center: [number, number, number];
}

export interface AnatomyMeshData {
  meshes: Map<string, RealMeshItem>;
  softTissueStructures: AnatomyStructure[] | null;
}

interface Manifest {
  vertexFloats: number;
  indexCount: number;
  items: Record<string, [number, number, number, number, [number, number, number]]>;
}

interface HumanAtlasPartMeta {
  id: string;
  fj: string;
  latinName: string;
  turkishName: string;
  system: 'muscle' | 'vessel';
  vesselKind: VesselKind | null;
  region: BodyRegion;
  laterality: Laterality;
  subregionTurkish: string;
  educationalSummary: string;
  layerDepth: number;
  center: [number, number, number];
  vOff: number;
  vCount: number;
  iOff: number;
  iCount: number;
}

interface HumanAtlasManifest {
  vertexFloats: number;
  indexCount: number;
  items: HumanAtlasPartMeta[];
}

let cached: Promise<AnatomyMeshData> | null = null;

const MESH_DATA_VERSION = '20261209';

export function loadAnatomyMeshData(): Promise<AnatomyMeshData> {
  if (cached) {
    return cached;
  }
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  const vq = `?v=${MESH_DATA_VERSION}`;
  cached = (async () => {
    const [manRes, binRes, haManRes, haBinRes] = await Promise.all([
      fetch(`${base}anatomy/meshes.json${vq}`),
      fetch(`${base}anatomy/meshes.bin${vq}`),
      fetch(`${base}anatomy/human_atlas_mv.json${vq}`),
      fetch(`${base}anatomy/human_atlas_mv.bin${vq}`),
    ]);
    if (!manRes.ok || !binRes.ok) {
      throw new Error('Anatomi mesh verisi yüklenemedi.');
    }
    const manifest = (await manRes.json()) as Manifest;
    const buffer = await binRes.arrayBuffer();
    const expectedBytes = (manifest.vertexFloats + manifest.indexCount) * 4;
    if (buffer.byteLength < expectedBytes) {
      throw new Error(
        `Anatomi kemik verisi eksik veya önbellek uyumsuz (${buffer.byteLength} < ${expectedBytes}).`,
      );
    }
    const verts = new Float32Array(buffer, 0, manifest.vertexFloats);
    const indices = new Uint32Array(buffer, manifest.vertexFloats * 4, manifest.indexCount);
    const meshes = new Map<string, RealMeshItem>();
    for (const [id, [vOff, vCount, iOff, iCount, center]] of Object.entries(manifest.items)) {
      meshes.set(id, {
        positions: verts.subarray(vOff * 3, (vOff + vCount) * 3),
        indices: indices.subarray(iOff, iOff + iCount),
        center,
      });
    }
    // Kemik merkezlerini gerçek geometriye göre güncelle.
    for (const s of ANATOMY_STRUCTURES) {
      const item = meshes.get(s.id);
      if (item) {
        (s as { boundsCenter: [number, number, number] }).boundsCenter = [...item.center];
      }
    }

    let softTissueStructures: AnatomyStructure[] | null = null;
    if (haManRes.ok && haBinRes.ok) {
      const haMan = (await haManRes.json()) as HumanAtlasManifest;
      const haBuf = await haBinRes.arrayBuffer();
      const haVerts = new Float32Array(haBuf, 0, haMan.vertexFloats);
      const haIdx = new Uint32Array(haBuf, haMan.vertexFloats * 4, haMan.indexCount);
      softTissueStructures = [];
      for (const item of haMan.items) {
        meshes.set(item.id, {
          positions: haVerts.subarray(item.vOff * 3, (item.vOff + item.vCount) * 3),
          indices: haIdx.subarray(item.iOff, item.iOff + item.iCount),
          center: item.center,
        });
        softTissueStructures.push({
          id: item.id,
          baseId: item.id,
          latinName: item.latinName,
          turkishName: item.turkishName,
          system: item.system,
          ...(item.vesselKind ? { vesselKind: item.vesselKind } : {}),
          region: item.region,
          laterality: item.laterality,
          subregionTurkish: item.subregionTurkish,
          educationalSummary: item.educationalSummary,
          layerDepth: item.layerDepth,
          boundsCenter: item.center,
        });
      }
      registerRuntimeStructures(softTissueStructures);
    }

    return { meshes, softTissueStructures };
  })();
  cached.catch(() => {
    cached = null;
  });
  return cached;
}

const MUSCLE_BELLY = new THREE.Color('#b0353b');

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

/**
 * Computes realistic cortical bone UVs (uniform metric scale across large & small bones)
 * and 1-ring Laplacian concavity/crevice ambient occlusion vertex colors so cranial sutures,
 * foramina, carpal articular facets, and bone grooves show crisp organic relief.
 */
function applyBoneSurfaceDetail(
  geometry: THREE.BufferGeometry,
  positions: Float32Array,
  indices: Uint32Array,
  structureId: string,
): void {
  const n = positions.length / 3;
  const normals = geometry.getAttribute('normal') as THREE.BufferAttribute;
  const normArr = normals.array as Float32Array;

  // 1. Metric-scaled UV projection (consistent cortical grain density on femur and carpals alike)
  const uvs = new Float32Array(n * 2);
  const uvScale = 6.2;
  for (let i = 0; i < n; i++) {
    const x = positions[i * 3]!;
    const y = positions[i * 3 + 1]!;
    const z = positions[i * 3 + 2]!;
    const nx = Math.abs(normArr[i * 3]!);
    const ny = Math.abs(normArr[i * 3 + 1]!);
    const nz = Math.abs(normArr[i * 3 + 2]!);

    if (ny >= nx && ny >= nz) {
      uvs[i * 2] = x * uvScale;
      uvs[i * 2 + 1] = z * uvScale;
    } else if (nx >= nz) {
      uvs[i * 2] = z * uvScale;
      uvs[i * 2 + 1] = y * uvScale;
    } else {
      uvs[i * 2] = x * uvScale;
      uvs[i * 2 + 1] = y * uvScale;
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  // 2. 1-ring Laplacian concavity / crevice AO + subtle natural per-bone tonal distinction
  const sumX = new Float32Array(n);
  const sumY = new Float32Array(n);
  const sumZ = new Float32Array(n);
  const deg = new Uint16Array(n);
  const edgeLenSum = new Float32Array(n);

  const addEdge = (u: number, v: number): void => {
    const ux = positions[u * 3]!;
    const uy = positions[u * 3 + 1]!;
    const uz = positions[u * 3 + 2]!;
    const vx = positions[v * 3]!;
    const vy = positions[v * 3 + 1]!;
    const vz = positions[v * 3 + 2]!;
    const len = Math.hypot(vx - ux, vy - uy, vz - uz);
    sumX[u] += vx;
    sumY[u] += vy;
    sumZ[u] += vz;
    deg[u] += 1;
    edgeLenSum[u] += len;
    sumX[v] += ux;
    sumY[v] += uy;
    sumZ[v] += uz;
    deg[v] += 1;
    edgeLenSum[v] += len;
  };

  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t]!;
    const b = indices[t + 1]!;
    const c = indices[t + 2]!;
    addEdge(a, b);
    addEdge(b, c);
    addEdge(c, a);
  }

  // Subtle bone-to-bone ivory tone shift (+/- 2.5%) so adjacent carpals/vertebrae read clearly
  const boneTone = 0.975 + hashString(structureId) * 0.05;
  const colors = new Float32Array(n * 3);

  for (let i = 0; i < n; i++) {
    const d = deg[i]!;
    let concavity = 0;
    if (d > 0) {
      const avgEdge = Math.max(edgeLenSum[i]! / d, 1e-5);
      const lx = sumX[i]! / d - positions[i * 3]!;
      const ly = sumY[i]! / d - positions[i * 3 + 1]!;
      const lz = sumZ[i]! / d - positions[i * 3 + 2]!;
      const dot = lx * normArr[i * 3]! + ly * normArr[i * 3 + 1]! + lz * normArr[i * 3 + 2]!;
      concavity = Math.max(-1.0, Math.min(1.0, (dot / avgEdge) * 2.4));
    }

    // Concave grooves/sutures darken warmly; convex ridges stay crisp ivory
    const ao = concavity > 0 ? 1.0 - concavity * 0.30 : 1.0 - concavity * 0.05;
    const warmCrevice = concavity > 0 ? concavity * 0.06 : 0;

    // Gentle 3D organic mottling (zero seams)
    const x = positions[i * 3]!;
    const y = positions[i * 3 + 1]!;
    const z = positions[i * 3 + 2]!;
    const organic =
      0.97 +
      0.03 * Math.sin(x * 53.0 + y * 31.0 + z * 47.0) +
      0.02 * Math.cos(x * 131.0 - y * 89.0 + z * 113.0);

    const k = boneTone * ao * organic;
    colors[i * 3] = Math.min(1.0, k * 1.0);
    colors[i * 3 + 1] = Math.min(1.0, k * (0.98 - warmCrevice * 0.45));
    colors[i * 3 + 2] = Math.min(1.0, k * (0.94 - warmCrevice * 1.1));
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function makeGeometry(
  item: RealMeshItem,
  system: AnatomicalSystem,
  structureId: string,
): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  const posCopy = item.positions.slice();
  const idxCopy = item.indices.slice();
  geometry.setAttribute('position', new THREE.BufferAttribute(posCopy, 3));
  geometry.setIndex(new THREE.BufferAttribute(idxCopy, 1));
  geometry.computeVertexNormals();

  if (system === 'bone') {
    applyBoneSurfaceDetail(geometry, posCopy, idxCopy, structureId);
  } else if (system === 'muscle') {
    const n = posCopy.length / 3;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = posCopy[i * 3]!;
      const y = posCopy[i * 3 + 1]!;
      const z = posCopy[i * 3 + 2]!;
      const noise = Math.sin(x * 211.3 + y * 97.1 + z * 151.7) * 0.5 + 0.5;
      const k = 0.9 + 0.2 * noise;
      colors[i * 3] = MUSCLE_BELLY.r * k;
      colors[i * 3 + 1] = MUSCLE_BELLY.g * k;
      colors[i * 3 + 2] = MUSCLE_BELLY.b * k;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}

function prepareMaterial(material: THREE.MeshStandardMaterial, system: AnatomicalSystem): void {
  if (system === 'bone') {
    // Keep high-res cortical bone map, bumpMap, and roughnessMap active + enable crevice AO vertexColors
    material.vertexColors = true;
    material.side = THREE.DoubleSide;
  } else {
    material.map = null;
    material.bumpMap = null;
    material.side = THREE.DoubleSide;
  }
  material.needsUpdate = true;
}

export function buildRealLayer(
  system: AnatomicalSystem,
  data: AnatomyMeshData,
  palette: AnatomyMaterialPalette,
  meshByStructureId: Map<string, THREE.Object3D[]>,
): THREE.Group {
  const group = new THREE.Group();
  group.name = `layer_${system}`;
  let arteryGroup: THREE.Group | null = null;
  let veinGroup: THREE.Group | null = null;
  if (system === 'vessel') {
    arteryGroup = new THREE.Group();
    arteryGroup.name = 'vessel_arteries';
    veinGroup = new THREE.Group();
    veinGroup.name = 'vessel_veins';
    group.add(arteryGroup, veinGroup);
  }

  const structuresToBuild =
    system !== 'bone' && data.softTissueStructures
      ? data.softTissueStructures
      : ANATOMY_STRUCTURES;

  for (const structure of structuresToBuild) {
    if (structure.system !== system) {
      continue;
    }
    const item = data.meshes.get(structure.id);
    if (!item) {
      throw new Error(`Gerçek mesh verisi eksik: "${structure.id}"`);
    }
    const geometry = makeGeometry(item, system, structure.id);
    const material = palette.createMaterialForStructure(structure);
    prepareMaterial(material, system);
    const mesh = new THREE.Mesh(geometry, material);
    tagAnatomyMesh(mesh, structure);
    registerStructureMesh(meshByStructureId, structure, mesh);
    if (system === 'vessel') {
      (structure.vesselKind === 'vein' ? veinGroup! : arteryGroup!).add(mesh);
    } else {
      group.add(mesh);
    }
  }
  return group;
}
