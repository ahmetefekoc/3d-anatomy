import * as THREE from 'three';
import { ANATOMY_STRUCTURES } from '../../data/anatomyRegistry';
import type { AnatomicalSystem } from '../../types/anatomy';
import type { AnatomyMaterialPalette } from '../materials/anatomyMaterials';
import { registerStructureMesh, tagAnatomyMesh } from './geometryHelpers';

/**
 * Gerçek anatomik mesh verisi.
 * Kaynak: BodyParts3D (DBCLS, CC BY-SA 2.1 JP) — FMA tabanlı bölümlenmiş insan anatomisi.
 * Elde edilemeyen birkaç yapı (m. masseter, m. temporalis, m. orbicularis, m. frontalis,
 * m. latissimus dorsi, m. rectus abdominis, a. carotis externa, v. jugularis externa,
 * a. profunda femoris) gerçek kemik/damar/kas geometrisine oturtularak türetilmiştir.
 */
export interface RealMeshItem {
  positions: Float32Array;
  indices: Uint32Array;
  center: [number, number, number];
}

export type AnatomyMeshData = Map<string, RealMeshItem>;

interface Manifest {
  vertexFloats: number;
  indexCount: number;
  items: Record<string, [number, number, number, number, [number, number, number]]>;
}

let cached: Promise<AnatomyMeshData> | null = null;

export function loadAnatomyMeshData(): Promise<AnatomyMeshData> {
  if (cached) {
    return cached;
  }
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  cached = (async () => {
    const [manRes, binRes] = await Promise.all([
      fetch(`${base}anatomy/meshes.json`),
      fetch(`${base}anatomy/meshes.bin`),
    ]);
    if (!manRes.ok || !binRes.ok) {
      throw new Error('Anatomi mesh verisi yüklenemedi.');
    }
    const manifest = (await manRes.json()) as Manifest;
    const buffer = await binRes.arrayBuffer();
    const verts = new Float32Array(buffer, 0, manifest.vertexFloats);
    const indices = new Uint32Array(buffer, manifest.vertexFloats * 4, manifest.indexCount);
    const data: AnatomyMeshData = new Map();
    for (const [id, [vOff, vCount, iOff, iCount, center]] of Object.entries(manifest.items)) {
      data.set(id, {
        positions: verts.subarray(vOff * 3, (vOff + vCount) * 3),
        indices: indices.subarray(iOff, iOff + iCount),
        center,
      });
    }
    // Kamera odaklama ve test köprüsü için yapı merkezlerini gerçek geometriye göre güncelle.
    for (const s of ANATOMY_STRUCTURES) {
      const item = data.get(s.id);
      if (item) {
        (s as { boundsCenter: [number, number, number] }).boundsCenter = [...item.center];
      }
    }
    return data;
  })();
  cached.catch(() => {
    cached = null;
  });
  return cached;
}

const MUSCLE_BELLY = new THREE.Color('#b0353b');

function makeGeometry(item: RealMeshItem, system: AnatomicalSystem): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(item.positions.slice(), 3));
  geometry.setIndex(new THREE.BufferAttribute(item.indices.slice(), 1));
  geometry.computeVertexNormals();
  if (system === 'muscle') {
    const n = item.positions.length / 3;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = item.positions[i * 3]!;
      const y = item.positions[i * 3 + 1]!;
      const z = item.positions[i * 3 + 2]!;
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

function prepareMaterial(material: THREE.MeshStandardMaterial): void {
  material.map = null;
  material.bumpMap = null;
  material.side = THREE.DoubleSide;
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

  for (const structure of ANATOMY_STRUCTURES) {
    if (structure.system !== system) {
      continue;
    }
    const item = data.get(structure.id);
    if (!item) {
      throw new Error(`Gerçek mesh verisi eksik: "${structure.id}"`);
    }
    const geometry = makeGeometry(item, system);
    const material = palette.createMaterialForStructure(structure);
    prepareMaterial(material);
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
