import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AnatomyStructure, Vec3Tuple } from '../../types/anatomy';

export const DEFAULT_MUSCLE_BELLY_COLOR = new THREE.Color('#a82c32');
export const DEFAULT_MUSCLE_TENDON_COLOR = new THREE.Color('#e6dcc4');

export interface LoftStation {
  t: number;
  rx: number;
  rz: number;
  offsetX?: number;
  offsetZ?: number;
  twist?: number;
  tendon?: number;
}

export interface SweptLoftOptions {
  points: readonly Vec3Tuple[];
  stations: readonly LoftStation[];
  tubularSegments?: number;
  radialSegments?: number;
  curveType?: 'centripetal' | 'chordal' | 'catmullrom';
  tension?: number;
  referenceAxis?: Vec3Tuple;
  shapeModulator?: (theta: number, t: number) => number;
  capStart?: boolean;
  capEnd?: boolean;
  vertexColors?: boolean;
  bellyColor?: THREE.Color;
  tendonColor?: THREE.Color;
}

export interface SheetSurfaceSample {
  position: Vec3Tuple;
  thickness: number;
  tendon?: number;
}

export interface SheetSurfaceOptions {
  uSegments: number;
  vSegments: number;
  sampleSurface: (u: number, v: number) => SheetSurfaceSample;
  vertexColors?: boolean;
  bellyColor?: THREE.Color;
  tendonColor?: THREE.Color;
}

export interface SphericalPatchShellOptions {
  center: Vec3Tuple;
  radii: Vec3Tuple;
  thickness: number;
  phiMin: number;
  phiMax: number;
  thetaMin: number;
  thetaMax: number;
  uSegments?: number;
  vSegments?: number;
  deform?: (u: number, v: number, pos: THREE.Vector3) => void;
}

export interface FusiformMuscleOptions {
  tendonStart?: number;
  tendonEnd?: number;
  twistAngle?: number;
  intersections?: readonly number[];
  radialSegments?: number;
  tubularSegments?: number;
  referenceAxis?: Vec3Tuple;
  startScale?: number;
  endScale?: number;
  striationAmp?: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) {
    return x >= edge1 ? 1 : 0;
  }
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function sampleStations(
  stations: readonly LoftStation[],
  t: number,
): Required<LoftStation> {
  if (stations.length === 0) {
    return { t, rx: 0.01, rz: 0.01, offsetX: 0, offsetZ: 0, twist: 0, tendon: 0 };
  }
  const sorted =
    stations.length === 1
      ? stations
      : [...stations].sort((a, b) => a.t - b.t);

  if (t <= sorted[0].t) {
    const s = sorted[0];
    return {
      t,
      rx: s.rx,
      rz: s.rz,
      offsetX: s.offsetX ?? 0,
      offsetZ: s.offsetZ ?? 0,
      twist: s.twist ?? 0,
      tendon: s.tendon ?? 0,
    };
  }
  const last = sorted[sorted.length - 1];
  if (t >= last.t) {
    return {
      t,
      rx: last.rx,
      rz: last.rz,
      offsetX: last.offsetX ?? 0,
      offsetZ: last.offsetZ ?? 0,
      twist: last.twist ?? 0,
      tendon: last.tendon ?? 0,
    };
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (t >= a.t && t <= b.t) {
      const span = b.t - a.t;
      const localT = span > 1e-6 ? (t - a.t) / span : 0;
      return {
        t,
        rx: lerp(a.rx, b.rx, localT),
        rz: lerp(a.rz, b.rz, localT),
        offsetX: lerp(a.offsetX ?? 0, b.offsetX ?? 0, localT),
        offsetZ: lerp(a.offsetZ ?? 0, b.offsetZ ?? 0, localT),
        twist: lerp(a.twist ?? 0, b.twist ?? 0, localT),
        tendon: lerp(a.tendon ?? 0, b.tendon ?? 0, localT),
      };
    }
  }

  return {
    t,
    rx: last.rx,
    rz: last.rz,
    offsetX: last.offsetX ?? 0,
    offsetZ: last.offsetZ ?? 0,
    twist: last.twist ?? 0,
    tendon: last.tendon ?? 0,
  };
}

/**
 * Parallel Transport (Bishop) frames along a CatmullRomCurve3.
 * Eliminates inflection-point flipping caused by Frenet frames.
 */
function computeBishopFrames(
  curve: THREE.Curve<THREE.Vector3>,
  segments: number,
  referenceAxis: Vec3Tuple,
): {
  centers: THREE.Vector3[];
  tangents: THREE.Vector3[];
  normals: THREE.Vector3[];
  binormals: THREE.Vector3[];
} {
  const centers: THREE.Vector3[] = [];
  const tangents: THREE.Vector3[] = [];
  const normals: THREE.Vector3[] = [];
  const binormals: THREE.Vector3[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    centers.push(curve.getPointAt(t));
    const tan = curve.getTangentAt(t);
    if (tan.lengthSq() < 1e-10) {
      tangents.push(i > 0 ? tangents[i - 1].clone() : new THREE.Vector3(0, 1, 0));
    } else {
      tangents.push(tan.normalize());
    }
  }

  const ref = new THREE.Vector3(referenceAxis[0], referenceAxis[1], referenceAxis[2]);
  if (ref.lengthSq() < 1e-8) {
    ref.set(0, 0, 1);
  } else {
    ref.normalize();
  }

  const t0 = tangents[0];
  let n0 = ref.clone().addScaledVector(t0, -ref.dot(t0));
  if (n0.lengthSq() < 1e-6) {
    const fallback = Math.abs(t0.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    n0 = fallback.addScaledVector(t0, -fallback.dot(t0));
  }
  n0.normalize();
  const b0 = new THREE.Vector3().crossVectors(t0, n0).normalize();

  normals.push(n0);
  binormals.push(b0);

  const q = new THREE.Quaternion();
  for (let i = 1; i <= segments; i++) {
    q.setFromUnitVectors(tangents[i - 1], tangents[i]);
    const ni = normals[i - 1].clone().applyQuaternion(q);
    ni.addScaledVector(tangents[i], -ni.dot(tangents[i]));
    if (ni.lengthSq() < 1e-8) {
      ni.copy(normals[i - 1]);
    }
    ni.normalize();
    const bi = new THREE.Vector3().crossVectors(tangents[i], ni).normalize();
    normals.push(ni);
    binormals.push(bi);
  }

  return { centers, tangents, normals, binormals };
}

export function createSweptLoftGeometry(options: SweptLoftOptions): THREE.BufferGeometry {
  const {
    points,
    stations,
    tubularSegments = 24,
    radialSegments = 14,
    curveType = 'centripetal',
    tension = 0.5,
    referenceAxis = [0, 0, 1],
    shapeModulator,
    capStart = true,
    capEnd = true,
    vertexColors = false,
    bellyColor = DEFAULT_MUSCLE_BELLY_COLOR,
    tendonColor = DEFAULT_MUSCLE_TENDON_COLOR,
  } = options;

  const curvePoints =
    points.length >= 2
      ? points.map((p) => new THREE.Vector3(p[0], p[1], p[2]))
      : [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.01, 0)];

  const curve = new THREE.CatmullRomCurve3(curvePoints, false, curveType, tension);
  const frames = computeBishopFrames(curve, tubularSegments, referenceAxis);

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const tmpColor = new THREE.Color();

  const ringStride = radialSegments + 1;

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const st = sampleStations(stations, t);
    const center = frames.centers[i];
    const N = frames.normals[i];
    const B = frames.binormals[i];

    const ringCenter = center
      .clone()
      .addScaledVector(N, st.offsetZ)
      .addScaledVector(B, st.offsetX);

    if (vertexColors) {
      tmpColor.copy(bellyColor).lerp(tendonColor, clamp01(st.tendon));
    }

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2 + st.twist;
      const mod = shapeModulator ? shapeModulator(theta, t) : 1.0;
      const localN = Math.cos(theta) * st.rz * mod;
      const localB = Math.sin(theta) * st.rx * mod;

      const vx = ringCenter.x + N.x * localN + B.x * localB;
      const vy = ringCenter.y + N.y * localN + B.y * localB;
      const vz = ringCenter.z + N.z * localN + B.z * localB;

      positions.push(vx, vy, vz);
      uvs.push(u, t);
      if (vertexColors) {
        colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
      }
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * ringStride + j;
      const b = i * ringStride + (j + 1);
      const c = (i + 1) * ringStride + j;
      const d = (i + 1) * ringStride + (j + 1);

      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  if (capStart) {
    const st0 = sampleStations(stations, 0);
    const c0 = frames.centers[0]
      .clone()
      .addScaledVector(frames.normals[0], st0.offsetZ)
      .addScaledVector(frames.binormals[0], st0.offsetX);
    const centerIndex = positions.length / 3;
    positions.push(c0.x, c0.y, c0.z);
    uvs.push(0.5, 0);
    if (vertexColors) {
      tmpColor.copy(bellyColor).lerp(tendonColor, clamp01(st0.tendon));
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
    for (let j = 0; j < radialSegments; j++) {
      indices.push(centerIndex, j + 1, j);
    }
  }

  if (capEnd) {
    const st1 = sampleStations(stations, 1);
    const c1 = frames.centers[tubularSegments]
      .clone()
      .addScaledVector(frames.normals[tubularSegments], st1.offsetZ)
      .addScaledVector(frames.binormals[tubularSegments], st1.offsetX);
    const centerIndex = positions.length / 3;
    positions.push(c1.x, c1.y, c1.z);
    uvs.push(0.5, 1);
    if (vertexColors) {
      tmpColor.copy(bellyColor).lerp(tendonColor, clamp01(st1.tendon));
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
    const base = tubularSegments * ringStride;
    for (let j = 0; j < radialSegments; j++) {
      indices.push(centerIndex, base + j, base + j + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (vertexColors) {
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

export function createVesselTubeGeometry(
  points: readonly Vec3Tuple[],
  radiusStart: number,
  radiusEnd: number,
  options?: {
    tubularSegments?: number;
    radialSegments?: number;
    referenceAxis?: Vec3Tuple;
    midRadiusScale?: number;
  },
): THREE.BufferGeometry {
  let totalLen = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i][0] - points[i - 1][0];
    const dy = points[i][1] - points[i - 1][1];
    const dz = points[i][2] - points[i - 1][2];
    totalLen += Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  const tubularSegments =
    options?.tubularSegments ?? Math.max(12, Math.min(48, Math.round(totalLen * 70)));
  const radialSegments = options?.radialSegments ?? 12;
  const midScale = options?.midRadiusScale ?? 1.0;
  const midR = ((radiusStart + radiusEnd) * 0.5) * midScale;

  return createSweptLoftGeometry({
    points,
    stations: [
      { t: 0, rx: radiusStart, rz: radiusStart },
      { t: 0.5, rx: midR, rz: midR },
      { t: 1, rx: radiusEnd, rz: radiusEnd },
    ],
    tubularSegments,
    radialSegments,
    referenceAxis: options?.referenceAxis ?? [0, 0, 1],
    capStart: true,
    capEnd: true,
    vertexColors: false,
  });
}

export function createJunctionCollarGeometry(
  center: Vec3Tuple,
  radius: number,
  stretch: Vec3Tuple = [1, 1, 1],
): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(radius, 12, 10);
  geom.scale(stretch[0], stretch[1], stretch[2]);
  geom.translate(center[0], center[1], center[2]);
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

export function createSculptedEllipsoidGeometry(
  radii: Vec3Tuple,
  widthSegments = 18,
  heightSegments = 14,
  deform?: (v: THREE.Vector3) => void,
): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(1, widthSegments, heightSegments);
  const pos = geom.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i) * radii[0], pos.getY(i) * radii[1], pos.getZ(i) * radii[2]);
    if (deform) {
      deform(v);
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

export function createCurvedSheetMuscleGeometry(
  options: SheetSurfaceOptions,
): THREE.BufferGeometry {
  const {
    uSegments,
    vSegments,
    sampleSurface,
    vertexColors = true,
    bellyColor = DEFAULT_MUSCLE_BELLY_COLOR,
    tendonColor = DEFAULT_MUSCLE_TENDON_COLOR,
  } = options;

  const nu = Math.max(2, uSegments);
  const nv = Math.max(2, vSegments);
  const cols = nu + 1;
  const rows = nv + 1;

  const centerGrid: THREE.Vector3[][] = [];
  const thickGrid: number[][] = [];
  const tendonGrid: number[][] = [];

  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const cRow: THREE.Vector3[] = [];
    const tRow: number[] = [];
    const tenRow: number[] = [];
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const sample = sampleSurface(u, v);
      cRow.push(new THREE.Vector3(sample.position[0], sample.position[1], sample.position[2]));
      tRow.push(Math.max(0.001, sample.thickness));
      tenRow.push(clamp01(sample.tendon ?? 0));
    }
    centerGrid.push(cRow);
    thickGrid.push(tRow);
    tendonGrid.push(tenRow);
  }

  const normalGrid: THREE.Vector3[][] = [];
  const duVec = new THREE.Vector3();
  const dvVec = new THREE.Vector3();

  for (let iv = 0; iv <= nv; iv++) {
    const nRow: THREE.Vector3[] = [];
    for (let iu = 0; iu <= nu; iu++) {
      const iu0 = Math.max(0, iu - 1);
      const iu1 = Math.min(nu, iu + 1);
      const iv0 = Math.max(0, iv - 1);
      const iv1 = Math.min(nv, iv + 1);

      duVec.subVectors(centerGrid[iv][iu1], centerGrid[iv][iu0]);
      dvVec.subVectors(centerGrid[iv1][iu], centerGrid[iv0][iu]);
      const n = new THREE.Vector3().crossVectors(duVec, dvVec);
      if (n.lengthSq() < 1e-12) {
        n.set(0, 0, 1);
      } else {
        n.normalize();
      }
      nRow.push(n);
    }
    normalGrid.push(nRow);
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const tmpColor = new THREE.Color();

  // Top vertices: [0 .. rows*cols - 1]
  // Bottom vertices: [rows*cols .. 2*rows*cols - 1]
  const topOffset = 0;
  const botOffset = rows * cols;

  for (let pass = 0; pass < 2; pass++) {
    const sign = pass === 0 ? 0.5 : -0.5;
    for (let iv = 0; iv <= nv; iv++) {
      const v = iv / nv;
      for (let iu = 0; iu <= nu; iu++) {
        const u = iu / nu;
        const c = centerGrid[iv][iu];
        const n = normalGrid[iv][iu];
        const h = thickGrid[iv][iu] * sign;
        positions.push(c.x + n.x * h, c.y + n.y * h, c.z + n.z * h);
        uvs.push(u, v);
        if (vertexColors) {
          tmpColor.copy(bellyColor).lerp(tendonColor, tendonGrid[iv][iu]);
          colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
        }
      }
    }
  }

  // Top surface (outward +n)
  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = topOffset + iv * cols + iu;
      const b = topOffset + iv * cols + (iu + 1);
      const c = topOffset + (iv + 1) * cols + iu;
      const d = topOffset + (iv + 1) * cols + (iu + 1);
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Bottom surface (outward -n)
  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = botOffset + iv * cols + iu;
      const b = botOffset + iv * cols + (iu + 1);
      const c = botOffset + (iv + 1) * cols + iu;
      const d = botOffset + (iv + 1) * cols + (iu + 1);
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // Perimeter walls (4 closed edges)
  // Edge iv = 0 (outward -dv)
  for (let iu = 0; iu < nu; iu++) {
    const t0 = topOffset + iu;
    const t1 = topOffset + iu + 1;
    const b0 = botOffset + iu;
    const b1 = botOffset + iu + 1;
    indices.push(t0, b0, t1);
    indices.push(t1, b0, b1);
  }
  // Edge iv = nv (outward +dv)
  for (let iu = 0; iu < nu; iu++) {
    const t0 = topOffset + nv * cols + iu;
    const t1 = topOffset + nv * cols + iu + 1;
    const b0 = botOffset + nv * cols + iu;
    const b1 = botOffset + nv * cols + iu + 1;
    indices.push(t0, t1, b0);
    indices.push(t1, b1, b0);
  }
  // Edge iu = 0 (outward -du)
  for (let iv = 0; iv < nv; iv++) {
    const t0 = topOffset + iv * cols;
    const t1 = topOffset + (iv + 1) * cols;
    const b0 = botOffset + iv * cols;
    const b1 = botOffset + (iv + 1) * cols;
    indices.push(t0, t1, b0);
    indices.push(t1, b1, b0);
  }
  // Edge iu = nu (outward +du)
  for (let iv = 0; iv < nv; iv++) {
    const t0 = topOffset + iv * cols + nu;
    const t1 = topOffset + (iv + 1) * cols + nu;
    const b0 = botOffset + iv * cols + nu;
    const b1 = botOffset + (iv + 1) * cols + nu;
    indices.push(t0, b0, t1);
    indices.push(t1, b0, b1);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (vertexColors) {
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

export function createSheetMuscleGeometry(
  grid: readonly (readonly Vec3Tuple[])[],
  thicknessFn: (u: number, v: number) => number,
  tendonMaskFn: (u: number, v: number) => number,
  options?: { uSegments?: number; vSegments?: number },
): THREE.BufferGeometry {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  if (rows < 2 || cols < 2) {
    throw new Error('createSheetMuscleGeometry requires at least a 2x2 grid.');
  }

  const uSegments = options?.uSegments ?? Math.max(4, (cols - 1) * 2);
  const vSegments = options?.vSegments ?? Math.max(4, (rows - 1) * 2);

  return createCurvedSheetMuscleGeometry({
    uSegments,
    vSegments,
    vertexColors: true,
    sampleSurface: (u, v) => {
      const fRow = clamp01(v) * (rows - 1);
      const fCol = clamp01(u) * (cols - 1);
      const r0 = Math.floor(fRow);
      const r1 = Math.min(rows - 1, r0 + 1);
      const c0 = Math.floor(fCol);
      const c1 = Math.min(cols - 1, c0 + 1);
      const tr = fRow - r0;
      const tc = fCol - c0;

      const p00 = grid[r0][c0];
      const p01 = grid[r0][c1];
      const p10 = grid[r1][c0];
      const p11 = grid[r1][c1];

      const x = lerp(lerp(p00[0], p01[0], tc), lerp(p10[0], p11[0], tc), tr);
      const y = lerp(lerp(p00[1], p01[1], tc), lerp(p10[1], p11[1], tc), tr);
      const z = lerp(lerp(p00[2], p01[2], tc), lerp(p10[2], p11[2], tc), tr);

      return {
        position: [x, y, z],
        thickness: thicknessFn(u, v),
        tendon: tendonMaskFn(u, v),
      };
    },
  });
}

export function createSphericalPatchShellGeometry(
  options: SphericalPatchShellOptions,
): THREE.BufferGeometry {
  const {
    center,
    radii,
    thickness,
    phiMin,
    phiMax,
    thetaMin,
    thetaMax,
    uSegments = 12,
    vSegments = 12,
    deform,
  } = options;

  const tmp = new THREE.Vector3();
  return createCurvedSheetMuscleGeometry({
    uSegments,
    vSegments,
    vertexColors: false,
    sampleSurface: (u, v) => {
      const theta = lerp(thetaMin, thetaMax, u);
      const phi = lerp(phiMin, phiMax, v);
      const sinTheta = Math.sin(theta);
      const x = center[0] + radii[0] * sinTheta * Math.sin(phi);
      const y = center[1] + radii[1] * Math.cos(theta);
      const z = center[2] + radii[2] * sinTheta * Math.cos(phi);
      tmp.set(x, y, z);
      if (deform) {
        deform(u, v, tmp);
      }
      return {
        position: [tmp.x, tmp.y, tmp.z],
        thickness,
      };
    },
  });
}

export function createFusiformMuscleGeometry(
  points: readonly Vec3Tuple[],
  maxRx: number,
  maxRz: number,
  options?: FusiformMuscleOptions,
): THREE.BufferGeometry {
  const tendonStart = options?.tendonStart ?? 0.16;
  const tendonEnd = options?.tendonEnd ?? 0.84;
  const twistAngle = options?.twistAngle ?? 0;
  const intersections = options?.intersections ?? [];
  const startScale = options?.startScale ?? 0.28;
  const endScale = options?.endScale ?? 0.28;
  const striationAmp = options?.striationAmp ?? 0.03;
  const tubularSegments = options?.tubularSegments ?? 24;
  const radialSegments = options?.radialSegments ?? 14;

  const stationCount = 16;
  const stations: LoftStation[] = [];
  for (let i = 0; i <= stationCount; i++) {
    const t = i / stationCount;
    const bell = Math.pow(Math.sin(Math.PI * t), 0.65);
    const endBlend = lerp(startScale, endScale, t);
    let scale = lerp(endBlend, 1.0, bell);

    for (const inter of intersections) {
      const dist = Math.abs(t - inter);
      if (dist < 0.06) {
        const pinch = 1 - 0.18 * Math.cos((dist / 0.06) * Math.PI * 0.5);
        scale *= pinch;
      }
    }

    const startTendon = 1 - smoothstep(0, tendonStart, t);
    const endTendon = smoothstep(tendonEnd, 1, t);
    const tendon = Math.max(startTendon, endTendon);

    stations.push({
      t,
      rx: maxRx * scale,
      rz: maxRz * scale,
      twist: twistAngle * t,
      tendon,
    });
  }

  return createSweptLoftGeometry({
    points,
    stations,
    tubularSegments,
    radialSegments,
    referenceAxis: options?.referenceAxis ?? [0, 0, 1],
    shapeModulator: (theta, t) => {
      const bellyWeight = Math.sin(Math.PI * t);
      return 1 + striationAmp * bellyWeight * Math.cos(6 * theta);
    },
    capStart: true,
    capEnd: true,
    vertexColors: true,
  });
}

export function createAnnularMuscleGeometry(
  center: Vec3Tuple,
  rx: number,
  ry: number,
  tubeR: number,
  flattenZ = 0.55,
  radialSegments = 12,
  tubularSegments = 28,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const c = new THREE.Color();
  const stride = radialSegments + 1;

  for (let iu = 0; iu <= tubularSegments; iu++) {
    const uFrac = iu / tubularSegments;
    const u = uFrac * Math.PI * 2;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);

    for (let iv = 0; iv <= radialSegments; iv++) {
      const vFrac = iv / radialSegments;
      const v = vFrac * Math.PI * 2;
      const cosV = Math.cos(v);
      const sinV = Math.sin(v);

      const x = center[0] + (rx + tubeR * cosV) * cosU;
      const y = center[1] + (ry + tubeR * cosV) * sinU;
      const z = center[2] + tubeR * flattenZ * sinV;

      positions.push(x, y, z);
      uvs.push(uFrac, vFrac);

      const tendonMix = Math.max(0, cosV) * 0.28;
      c.copy(DEFAULT_MUSCLE_BELLY_COLOR).lerp(DEFAULT_MUSCLE_TENDON_COLOR, tendonMix);
      colors.push(c.r, c.g, c.b);
    }
  }

  for (let iu = 0; iu < tubularSegments; iu++) {
    for (let iv = 0; iv < radialSegments; iv++) {
      const a = iu * stride + iv;
      const b = (iu + 1) * stride + iv;
      const cIdx = iu * stride + (iv + 1);
      const d = (iu + 1) * stride + (iv + 1);
      indices.push(a, b, cIdx);
      indices.push(b, d, cIdx);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setIndex(indices);
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

export function mergeAnatomyGeometries(
  geometries: THREE.BufferGeometry[],
): THREE.BufferGeometry {
  if (geometries.length === 0) {
    throw new Error('mergeAnatomyGeometries received an empty geometry array.');
  }

  const anyHasColor = geometries.some((g) => g.getAttribute('color') !== undefined);
  const normalized: THREE.BufferGeometry[] = [];

  for (const raw of geometries) {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();

    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }

    const posAttr = g.getAttribute('position');
    const vertexCount = posAttr.count;

    if (!g.getAttribute('uv')) {
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(vertexCount * 2), 2));
    }

    if (anyHasColor && !g.getAttribute('color')) {
      const white = new Float32Array(vertexCount * 3);
      white.fill(1);
      g.setAttribute('color', new THREE.Float32BufferAttribute(white, 3));
    }

    // Keep consistent attribute set so mergeGeometries never fails on mismatched optional attributes.
    const allowed = anyHasColor
      ? new Set(['position', 'normal', 'uv', 'color'])
      : new Set(['position', 'normal', 'uv']);
    for (const attrName of Object.keys(g.attributes)) {
      if (!allowed.has(attrName)) {
        g.deleteAttribute(attrName);
      }
    }

    normalized.push(g);
  }

  const merged = mergeGeometries(normalized, false);

  for (const g of normalized) {
    g.dispose();
  }
  for (const raw of geometries) {
    raw.dispose();
  }

  if (!merged) {
    throw new Error('mergeGeometries returned null.');
  }

  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

export function mirrorGeometryX(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const geom = source.index ? source.toNonIndexed() : source.clone();
  const pos = geom.getAttribute('position') as THREE.BufferAttribute;
  const norm = geom.getAttribute('normal') as THREE.BufferAttribute | undefined;
  const uv = geom.getAttribute('uv') as THREE.BufferAttribute | undefined;
  const col = geom.getAttribute('color') as THREE.BufferAttribute | undefined;

  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, -pos.getX(i));
    if (norm) {
      norm.setX(i, -norm.getX(i));
    }
  }

  // Flip triangle winding (swap vertex i+1 and i+2) to preserve outward normals under X reflection.
  for (let i = 0; i + 2 < pos.count; i += 3) {
    const i1 = i + 1;
    const i2 = i + 2;

    const x1 = pos.getX(i1);
    const y1 = pos.getY(i1);
    const z1 = pos.getZ(i1);
    pos.setXYZ(i1, pos.getX(i2), pos.getY(i2), pos.getZ(i2));
    pos.setXYZ(i2, x1, y1, z1);

    if (norm) {
      const nx1 = norm.getX(i1);
      const ny1 = norm.getY(i1);
      const nz1 = norm.getZ(i1);
      norm.setXYZ(i1, norm.getX(i2), norm.getY(i2), norm.getZ(i2));
      norm.setXYZ(i2, nx1, ny1, nz1);
    }

    if (uv) {
      const u1 = uv.getX(i1);
      const v1 = uv.getY(i1);
      uv.setXY(i1, uv.getX(i2), uv.getY(i2));
      uv.setXY(i2, u1, v1);
    }

    if (col) {
      const r1 = col.getX(i1);
      const g1 = col.getY(i1);
      const b1 = col.getZ(i1);
      col.setXYZ(i1, col.getX(i2), col.getY(i2), col.getZ(i2));
      col.setXYZ(i2, r1, g1, b1);
    }
  }

  pos.needsUpdate = true;
  if (norm) norm.needsUpdate = true;
  if (uv) uv.needsUpdate = true;
  if (col) col.needsUpdate = true;

  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

export function tagAnatomyMesh(
  mesh: THREE.Mesh,
  structure: AnatomyStructure,
): THREE.Mesh {
  mesh.name = structure.id;
  mesh.userData.structureId = structure.id;
  mesh.userData.system = structure.system;
  mesh.userData.layerDepth = structure.layerDepth;
  mesh.userData.region = structure.region;
  if (structure.vesselKind) {
    mesh.userData.vesselKind = structure.vesselKind;
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function registerStructureMesh(
  meshByStructureId: Map<string, THREE.Object3D[]>,
  structure: AnatomyStructure,
  mesh: THREE.Object3D,
): void {
  const existing = meshByStructureId.get(structure.id);
  if (existing) {
    existing.push(mesh);
  } else {
    meshByStructureId.set(structure.id, [mesh]);
  }
}

export function disposeObject3DResources(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry) {
        geometries.add(obj.geometry);
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) {
          continue;
        }
        materials.add(mat);
        if (mat instanceof THREE.MeshStandardMaterial) {
          if (mat.map) textures.add(mat.map);
          if (mat.bumpMap) textures.add(mat.bumpMap);
          if (mat.normalMap) textures.add(mat.normalMap);
          if (mat.roughnessMap) textures.add(mat.roughnessMap);
          if (mat.metalnessMap) textures.add(mat.metalnessMap);
          if (mat.emissiveMap) textures.add(mat.emissiveMap);
          if (mat.alphaMap) textures.add(mat.alphaMap);
        }
      }
    }
  });

  for (const geom of geometries) {
    geom.dispose();
  }
  for (const mat of materials) {
    mat.dispose();
  }
  for (const tex of textures) {
    tex.dispose();
  }
}
