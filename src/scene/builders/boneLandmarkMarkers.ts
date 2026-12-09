import * as THREE from 'three';
import {
  BONE_LANDMARK_INSTANCES,
  getBoneLandmarkProbeDirection,
  projectLandmarkToSide,
  type BoneLandmarkInstance,
} from '../../data/boneLandmarks';

/**
 * Kemik yüzeyine oturtulmuş tıklanabilir bölüm işaretçileri.
 *
 * İşaretçiler `anatomy_root` altına eklenmez; böylece yapı/mesh sayısı
 * sözleşmeleri (382 yapı, 3 kök katman) değişmeden kalır. Motor bu grubu
 * ayrı olarak sahneye ekler ve yalnızca seçili kemiğin işaretçilerini gösterir.
 */

export interface BoneLandmarkMarkerLayer {
  group: THREE.Group;
  markersById: Map<string, THREE.Object3D>;
}

interface BoneSurfaceSource {
  box: THREE.Box3;
  center: THREE.Vector3;
  maxDim: number;
  vertices: Float32Array;
  triangles: Float32Array;
}

const MARKER_COLOR = 0x00d8ff;
const SELECTED_MARKER_COLOR = 0xffb703;
const MARKER_HIGHLIGHT_COLOR = 0xffb703;

function collectMeshes(entries: THREE.Object3D[] | undefined): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  const seen = new Set<THREE.Mesh>();
  for (const entry of entries ?? []) {
    entry.traverse((child) => {
      if ((child as THREE.Mesh).isMesh && !seen.has(child as THREE.Mesh)) {
        seen.add(child as THREE.Mesh);
        meshes.push(child as THREE.Mesh);
      }
    });
  }
  return meshes;
}

function buildSurfaceSource(meshes: THREE.Mesh[]): BoneSurfaceSource | null {
  if (meshes.length === 0) {
    return null;
  }

  const box = new THREE.Box3();
  const vertexList: number[] = [];
  const triangleList: number[] = [];
  const v = new THREE.Vector3();

  for (const mesh of meshes) {
    mesh.updateWorldMatrix(true, false);
    const position = mesh.geometry?.getAttribute('position');
    if (!position || position.count === 0) {
      continue;
    }

    const index = mesh.geometry.getIndex();
    const baseOffset = vertexList.length / 3;

    for (let i = 0; i < position.count; i += 1) {
      v.fromBufferAttribute(position as THREE.BufferAttribute, i).applyMatrix4(mesh.matrixWorld);
      vertexList.push(v.x, v.y, v.z);
      box.expandByPoint(v);
    }

    const pushTriangleVertex = (vertexIndex: number): void => {
      const x = vertexList[baseOffset * 3 + vertexIndex * 3];
      const y = vertexList[baseOffset * 3 + vertexIndex * 3 + 1];
      const z = vertexList[baseOffset * 3 + vertexIndex * 3 + 2];
      triangleList.push(x!, y!, z!);
    };

    if (index) {
      for (let i = 0; i + 2 < index.count; i += 3) {
        pushTriangleVertex(index.getX(i));
        pushTriangleVertex(index.getX(i + 1));
        pushTriangleVertex(index.getX(i + 2));
      }
    } else {
      for (let i = 0; i + 2 < position.count; i += 3) {
        pushTriangleVertex(i);
        pushTriangleVertex(i + 1);
        pushTriangleVertex(i + 2);
      }
    }
  }

  if (vertexList.length === 0) {
    return null;
  }

  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  return {
    box,
    center,
    maxDim: Math.max(size.x, size.y, size.z, 0.01),
    vertices: Float32Array.from(vertexList),
    triangles: Float32Array.from(triangleList),
  };
}

function vertexAt(vertices: Float32Array, index: number): THREE.Vector3 {
  return new THREE.Vector3(vertices[index]!, vertices[index + 1]!, vertices[index + 2]!);
}

function nearestVertex3D(source: BoneSurfaceSource, target: THREE.Vector3): THREE.Vector3 {
  const { vertices } = source;
  let bestOffset = 0;
  let bestDistSq = Infinity;
  for (let i = 0; i < vertices.length; i += 3) {
    const dx = vertices[i]! - target.x;
    const dy = vertices[i + 1]! - target.y;
    const dz = vertices[i + 2]! - target.z;
    const distSq = dx * dx + dy * dy + dz * dz;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestOffset = i;
    }
  }
  return vertexAt(vertices, bestOffset);
}

/**
 * Probe noktasını gerçek kemik yüzeyine oturtur. u/v/w hedefi kemik sınır
 * kutusu içinde bir noktaya çevrilir ve en yakın gerçek mesh köşesine
 * yapıştırılır. `surface` bilgisi işaretçinin kamera yönünü (dışa bakan
 * normal) belirler; böylece fossa gibi oluşumlar doğru yüzden incelenir.
 */
function resolveMarkerPosition(
  instance: BoneLandmarkInstance,
  source: BoneSurfaceSource,
): { position: THREE.Vector3; normal: THREE.Vector3 } {
  const { box } = source;
  const u = projectLandmarkToSide(instance);
  const size = box.getSize(new THREE.Vector3());
  const target = new THREE.Vector3(
    box.min.x + u * size.x,
    box.min.y + instance.v * size.y,
    box.min.z + instance.w * size.z,
  );

  const snapped = nearestVertex3D(source, target);
  const probe = getBoneLandmarkProbeDirection(instance);
  let normal: THREE.Vector3;
  if (probe) {
    normal = new THREE.Vector3(
      probe.axis === 'x' ? probe.sign : 0,
      probe.axis === 'y' ? probe.sign : 0,
      probe.axis === 'z' ? probe.sign : 0,
    );
  } else {
    normal = snapped.clone().sub(source.center);
    if (normal.lengthSq() < 1e-10) {
      normal.set(0, 0, 1);
    } else {
      normal.normalize();
    }
  }

  return { position: snapped, normal };
}

function buildHighlightGeometry(
  source: BoneSurfaceSource,
  position: THREE.Vector3,
  radius: number,
): THREE.BufferGeometry | null {
  const { triangles } = source;
  const radiusSq = radius * radius;
  const collected: number[] = [];
  const cx = position.x;
  const cy = position.y;
  const cz = position.z;

  for (let i = 0; i < triangles.length; i += 9) {
    const ax = triangles[i]!;
    const ay = triangles[i + 1]!;
    const az = triangles[i + 2]!;
    const bx = triangles[i + 3]!;
    const by = triangles[i + 4]!;
    const bz = triangles[i + 5]!;
    const ccx = triangles[i + 6]!;
    const ccy = triangles[i + 7]!;
    const ccz = triangles[i + 8]!;

    const mx = (ax + bx + ccx) / 3 - cx;
    const my = (ay + by + ccy) / 3 - cy;
    const mz = (az + bz + ccz) / 3 - cz;
    if (mx * mx + my * my + mz * mz > radiusSq) {
      continue;
    }

    collected.push(ax, ay, az, bx, by, bz, ccx, ccy, ccz);
  }

  if (collected.length === 0) {
    return null;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(collected, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function buildBoneLandmarkMarkers(
  meshByStructureId: Map<string, THREE.Object3D[]>,
): BoneLandmarkMarkerLayer {
  const group = new THREE.Group();
  group.name = 'bone_landmarks';
  group.visible = false;

  const markersById = new Map<string, THREE.Object3D>();

  const sphereGeometry = new THREE.SphereGeometry(1, 12, 10);
  const markerMaterial = new THREE.MeshBasicMaterial({
    color: MARKER_COLOR,
    toneMapped: false,
  });
  const selectedMarkerMaterial = new THREE.MeshBasicMaterial({
    color: SELECTED_MARKER_COLOR,
    toneMapped: false,
  });
  const haloMaterial = new THREE.MeshBasicMaterial({
    color: MARKER_COLOR,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const selectedHaloMaterial = new THREE.MeshBasicMaterial({
    color: SELECTED_MARKER_COLOR,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const highlightMaterial = new THREE.MeshBasicMaterial({
    color: MARKER_HIGHLIGHT_COLOR,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    toneMapped: false,
  });

  group.userData.markerMaterial = markerMaterial;
  group.userData.selectedMarkerMaterial = selectedMarkerMaterial;
  group.userData.haloMaterial = haloMaterial;
  group.userData.selectedHaloMaterial = selectedHaloMaterial;

  const instancesByStructure = new Map<string, BoneLandmarkInstance[]>();
  for (const instance of BONE_LANDMARK_INSTANCES) {
    const list = instancesByStructure.get(instance.boneStructureId) ?? [];
    list.push(instance);
    instancesByStructure.set(instance.boneStructureId, list);
  }

  for (const [structureId, instances] of instancesByStructure) {
    if (instances.length === 0) {
      continue;
    }
    const meshes = collectMeshes(meshByStructureId.get(structureId));
    const source = buildSurfaceSource(meshes);
    if (!source) {
      continue;
    }

    for (const instance of instances) {
      const { position, normal } = resolveMarkerPosition(instance, source);
      const markerRadius = Math.max(0.0016, Math.min(0.0045, source.maxDim * 0.008));
      const haloRadius = markerRadius * 2.8;
      const highlightRadius = source.maxDim * (instance.highlightScale ?? 0.04);

      const marker = new THREE.Group();
      marker.name = `bone_landmark_${instance.instanceId}`;
      marker.position.copy(position);
      marker.visible = false;
      marker.userData.landmarkId = instance.instanceId;
      marker.userData.structureId = structureId;
      marker.userData.boneStructureId = structureId;
      marker.userData.isBoneLandmark = true;
      marker.userData.surfaceNormal = [normal.x, normal.y, normal.z];

      const sphere = new THREE.Mesh(sphereGeometry, markerMaterial);
      sphere.scale.setScalar(markerRadius);
      sphere.userData.landmarkId = instance.instanceId;
      marker.add(sphere);

      const halo = new THREE.Mesh(sphereGeometry, haloMaterial);
      halo.scale.setScalar(haloRadius);
      halo.userData.landmarkId = instance.instanceId;
      marker.add(halo);

      const patchGeometry = buildHighlightGeometry(source, position, highlightRadius);
      let highlight: THREE.Mesh | null = null;
      if (patchGeometry) {
        highlight = new THREE.Mesh(patchGeometry, highlightMaterial);
        highlight.position.copy(position).multiplyScalar(-1);
        highlight.visible = false;
        highlight.userData.landmarkId = instance.instanceId;
        marker.add(highlight);
      }

      marker.userData.markerMesh = sphere;
      marker.userData.haloMesh = halo;
      marker.userData.highlightMesh = highlight;

      group.add(marker);
      markersById.set(instance.instanceId, marker);
    }
  }

  return { group, markersById };
}
