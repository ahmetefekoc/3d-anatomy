import * as THREE from 'three';
import type { AnatomyStructure } from '../../types/anatomy';

export type MaterialKind = 'bone' | 'muscle' | 'artery' | 'vein';

export interface AnatomyMaterialPalette {
  getBaseMaterial(kind: MaterialKind): THREE.MeshStandardMaterial;
  createMaterialForStructure(
    structure: Pick<AnatomyStructure, 'system' | 'vesselKind'>,
  ): THREE.MeshStandardMaterial;
  dispose(): void;
}

export function resolveMaterialKind(
  structure: Pick<AnatomyStructure, 'system' | 'vesselKind'>,
): MaterialKind {
  if (structure.system === 'bone') {
    return 'bone';
  }
  if (structure.system === 'muscle') {
    return 'muscle';
  }
  return structure.vesselKind === 'vein' ? 'vein' : 'artery';
}

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function pseudoNoise(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

interface TexturePair {
  map: THREE.Texture;
  bumpMap: THREE.Texture;
  roughnessMap?: THREE.Texture;
}

function hash2D(ix: number, iy: number, seed: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function tileNoise(u: number, v: number, px: number, py: number, seed: number): number {
  const x = u * px;
  const y = v * py;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const ix0 = ((x0 % px) + px) % px;
  const iy0 = ((y0 % py) + py) % py;
  const ix1 = (ix0 + 1) % px;
  const iy1 = (iy0 + 1) % py;
  const a = hash2D(ix0, iy0, seed);
  const b = hash2D(ix1, iy0, seed);
  const c = hash2D(ix0, iy1, seed);
  const d = hash2D(ix1, iy1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function buildDataTexture(
  width: number,
  height: number,
  pixelFn: (x: number, y: number) => [number, number, number, number],
  colorSpace: THREE.ColorSpace,
  repeat: [number, number],
): THREE.DataTexture {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const [r, g, b, a] = pixelFn(x, y);
      data[idx] = clampByte(r);
      data[idx + 1] = clampByte(g);
      data[idx + 2] = clampByte(b);
      data[idx + 3] = clampByte(a);
    }
  }
  const texture = new THREE.DataTexture(
    data,
    width,
    height,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  texture.colorSpace = colorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function tryCreateCanvasTexture(
  width: number,
  height: number,
  drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  colorSpace: THREE.ColorSpace,
  repeat: [number, number],
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }
  drawFn(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = colorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.needsUpdate = true;
  return texture;
}

function createBoneTextures(): TexturePair {
  const isBrowser = typeof document !== 'undefined';
  const size = isBrowser ? 512 : 64;

  const sampleBone = (u: number, v: number): [number, number, number, number, number] => {
    // Broad organic ivory/ochre mottling
    const broad = tileNoise(u, v, 4, 4, 11) * 0.55 + tileNoise(u, v, 8, 8, 17) * 0.45;
    // Subtle warped longitudinal periosteal striations
    const warp = (tileNoise(u, v, 6, 6, 23) - 0.5) * 0.045;
    const striation =
      tileNoise(u + warp, v, 36, 6, 31) * 0.65 +
      tileNoise(u - warp * 0.6, v, 72, 12, 37) * 0.35;
    // Fine trabecular micro-grain
    const micro = tileNoise(u, v, 48, 48, 43) * 0.6 + tileNoise(u, v, 96, 96, 53) * 0.4;
    // Tiny Haversian/nutrient micro-pores
    const poreField = tileNoise(u, v, 64, 64, 61);
    const pore = poreField > 0.88 ? (poreField - 0.88) / 0.12 : 0;

    // Albedo in authentic anatomical warm ivory
    const lum = 232 + (broad - 0.5) * 26 + (striation - 0.5) * 16 + (micro - 0.5) * 10 - pore * 32;
    const warmShift = (broad - 0.5) * 10;
    const r = lum + warmShift * 0.4;
    const g = lum - 7 - warmShift * 0.15;
    const b = lum - 21 - warmShift * 0.8;

    // Height for bump map (striations + micro-grain - recessed pores)
    const bump = 128 + (striation - 0.5) * 64 + (micro - 0.5) * 44 + (broad - 0.5) * 22 - pore * 95;
    // Roughness map (satin cortical shafts ~0.48, porous/mottled zones ~0.74)
    const rough = 126 + (1 - broad) * 34 + (1 - striation) * 18 + pore * 65;

    return [r, g, b, bump, rough];
  };

  const mapCanvas = tryCreateCanvasTexture(
    size,
    size,
    (ctx, w, h) => {
      const img = ctx.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const [r, g, b] = sampleBone(x / w, v);
          const idx = (y * w + x) * 4;
          img.data[idx] = clampByte(r);
          img.data[idx + 1] = clampByte(g);
          img.data[idx + 2] = clampByte(b);
          img.data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    THREE.SRGBColorSpace,
    [1, 1],
  );

  const bumpCanvas = tryCreateCanvasTexture(
    size,
    size,
    (ctx, w, h) => {
      const img = ctx.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const [, , , bump] = sampleBone(x / w, v);
          const b = clampByte(bump);
          const idx = (y * w + x) * 4;
          img.data[idx] = b;
          img.data[idx + 1] = b;
          img.data[idx + 2] = b;
          img.data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    THREE.NoColorSpace,
    [1, 1],
  );

  const roughCanvas = tryCreateCanvasTexture(
    size,
    size,
    (ctx, w, h) => {
      const img = ctx.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const [, , , , rough] = sampleBone(x / w, v);
          const rv = clampByte(rough);
          const idx = (y * w + x) * 4;
          img.data[idx] = rv;
          img.data[idx + 1] = rv;
          img.data[idx + 2] = rv;
          img.data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    THREE.NoColorSpace,
    [1, 1],
  );

  if (mapCanvas && bumpCanvas && roughCanvas) {
    return { map: mapCanvas, bumpMap: bumpCanvas, roughnessMap: roughCanvas };
  }
  mapCanvas?.dispose();
  bumpCanvas?.dispose();
  roughCanvas?.dispose();

  const map = buildDataTexture(
    size,
    size,
    (x, y) => {
      const [r, g, b] = sampleBone(x / size, y / size);
      return [r, g, b, 255];
    },
    THREE.SRGBColorSpace,
    [1, 1],
  );

  const bumpMap = buildDataTexture(
    size,
    size,
    (x, y) => {
      const [, , , bump] = sampleBone(x / size, y / size);
      return [bump, bump, bump, 255];
    },
    THREE.NoColorSpace,
    [1, 1],
  );

  const roughnessMap = buildDataTexture(
    size,
    size,
    (x, y) => {
      const [, , , , rough] = sampleBone(x / size, y / size);
      return [rough, rough, rough, 255];
    },
    THREE.NoColorSpace,
    [1, 1],
  );

  return { map, bumpMap, roughnessMap };
}

function createMuscleTextures(): TexturePair {
  // Neutral-bright longitudinal fascicle pattern (luminance 212..255) so vertexColors
  // interpolate cleanly between pale tendinous insertions (#e6dcc4) and crimson belly (#a82c32).
  const size = 128;
  const evalFiber = (x: number, y: number): number => {
    const u = x / size;
    const v = y / size;
    const bundle = Math.sin(u * Math.PI * 24 + Math.sin(v * Math.PI * 2) * 0.45);
    const fine = Math.sin(u * Math.PI * 64 + Math.cos(v * Math.PI * 4) * 0.35);
    const sarcomere = Math.sin(v * Math.PI * 36) * 0.3;
    const jitter = (pseudoNoise(x * 0.6, y * 0.25, 11) - 0.5) * 0.35;
    return bundle * 0.55 + fine * 0.28 + sarcomere * 0.17 + jitter;
  };

  const mapCanvas = tryCreateCanvasTexture(
    size,
    size,
    (ctx, w, h) => {
      const img = ctx.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const f = evalFiber(x, y);
          const lum = clampByte(234 + f * 20);
          const idx = (y * w + x) * 4;
          img.data[idx] = lum;
          img.data[idx + 1] = clampByte(lum - 2);
          img.data[idx + 2] = clampByte(lum - 2);
          img.data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    THREE.SRGBColorSpace,
    [2, 3],
  );

  const bumpCanvas = tryCreateCanvasTexture(
    size,
    size,
    (ctx, w, h) => {
      const img = ctx.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const f = evalFiber(x, y);
          const b = clampByte(128 + f * 64);
          const idx = (y * w + x) * 4;
          img.data[idx] = b;
          img.data[idx + 1] = b;
          img.data[idx + 2] = b;
          img.data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    THREE.NoColorSpace,
    [2, 3],
  );

  if (mapCanvas && bumpCanvas) {
    return { map: mapCanvas, bumpMap: bumpCanvas };
  }
  mapCanvas?.dispose();
  bumpCanvas?.dispose();

  const map = buildDataTexture(
    size,
    size,
    (x, y) => {
      const f = evalFiber(x, y);
      const lum = 234 + f * 20;
      return [lum, lum - 2, lum - 2, 255];
    },
    THREE.SRGBColorSpace,
    [2, 3],
  );

  const bumpMap = buildDataTexture(
    size,
    size,
    (x, y) => {
      const f = evalFiber(x, y);
      const b = 128 + f * 64;
      return [b, b, b, 255];
    },
    THREE.NoColorSpace,
    [2, 3],
  );

  return { map, bumpMap };
}

function createVesselTextures(seed: number): TexturePair {
  const size = 64;
  const evalWall = (x: number, y: number): number => {
    const u = x / size;
    const v = y / size;
    const ring = Math.sin(v * Math.PI * 16) * 0.45;
    const sheen = Math.sin(u * Math.PI * 6) * 0.25;
    const micro = (pseudoNoise(x, y, seed) - 0.5) * 0.3;
    return ring + sheen + micro;
  };

  const mapCanvas = tryCreateCanvasTexture(
    size,
    size,
    (ctx, w, h) => {
      const img = ctx.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const val = clampByte(240 + evalWall(x, y) * 14);
          const idx = (y * w + x) * 4;
          img.data[idx] = val;
          img.data[idx + 1] = val;
          img.data[idx + 2] = val;
          img.data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    THREE.SRGBColorSpace,
    [1, 4],
  );

  const bumpCanvas = tryCreateCanvasTexture(
    size,
    size,
    (ctx, w, h) => {
      const img = ctx.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const val = clampByte(128 + evalWall(x, y) * 32);
          const idx = (y * w + x) * 4;
          img.data[idx] = val;
          img.data[idx + 1] = val;
          img.data[idx + 2] = val;
          img.data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    THREE.NoColorSpace,
    [1, 4],
  );

  if (mapCanvas && bumpCanvas) {
    return { map: mapCanvas, bumpMap: bumpCanvas };
  }
  mapCanvas?.dispose();
  bumpCanvas?.dispose();

  const map = buildDataTexture(
    size,
    size,
    (x, y) => {
      const val = 240 + evalWall(x, y) * 14;
      return [val, val, val, 255];
    },
    THREE.SRGBColorSpace,
    [1, 4],
  );

  const bumpMap = buildDataTexture(
    size,
    size,
    (x, y) => {
      const val = 128 + evalWall(x, y) * 32;
      return [val, val, val, 255];
    },
    THREE.NoColorSpace,
    [1, 4],
  );

  return { map, bumpMap };
}

export function createAnatomyMaterialPalette(): AnatomyMaterialPalette {
  const boneTex = createBoneTextures();
  const muscleTex = createMuscleTextures();
  const arteryTex = createVesselTextures(23);
  const veinTex = createVesselTextures(47);

  const baseMaterials: Record<MaterialKind, THREE.MeshStandardMaterial> = {
    bone: new THREE.MeshStandardMaterial({
      name: 'anatomy_base_bone',
      color: 0xf7f1e3,
      roughness: 0.72,
      metalness: 0.03,
      map: boneTex.map,
      bumpMap: boneTex.bumpMap,
      bumpScale: 0.0042,
      roughnessMap: boneTex.roughnessMap ?? null,
      emissive: 0x000000,
      emissiveIntensity: 0,
      side: THREE.FrontSide,
    }),
    muscle: new THREE.MeshStandardMaterial({
      name: 'anatomy_base_muscle',
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.5,
      metalness: 0.03,
      map: muscleTex.map,
      bumpMap: muscleTex.bumpMap,
      bumpScale: 0.0038,
      emissive: 0x000000,
      emissiveIntensity: 0,
      side: THREE.FrontSide,
    }),
    artery: new THREE.MeshStandardMaterial({
      name: 'anatomy_base_artery',
      color: 0xdc2626,
      roughness: 0.34,
      metalness: 0.08,
      map: arteryTex.map,
      bumpMap: arteryTex.bumpMap,
      bumpScale: 0.0015,
      emissive: 0x000000,
      emissiveIntensity: 0,
      side: THREE.FrontSide,
    }),
    vein: new THREE.MeshStandardMaterial({
      name: 'anatomy_base_vein',
      color: 0x2563eb,
      roughness: 0.38,
      metalness: 0.06,
      map: veinTex.map,
      bumpMap: veinTex.bumpMap,
      bumpScale: 0.0015,
      emissive: 0x000000,
      emissiveIntensity: 0,
      side: THREE.FrontSide,
    }),
  };

  for (const kind of Object.keys(baseMaterials) as MaterialKind[]) {
    baseMaterials[kind].userData = {
      materialKind: kind,
      baseEmissiveHex: 0x000000,
      baseEmissiveIntensity: 0,
    };
  }

  const clonedMaterials = new Set<THREE.MeshStandardMaterial>();
  let disposed = false;

  return {
    getBaseMaterial(kind: MaterialKind): THREE.MeshStandardMaterial {
      return baseMaterials[kind];
    },

    createMaterialForStructure(
      structure: Pick<AnatomyStructure, 'system' | 'vesselKind'>,
    ): THREE.MeshStandardMaterial {
      const kind = resolveMaterialKind(structure);
      const clone = baseMaterials[kind].clone();
      clone.userData = {
        materialKind: kind,
        baseEmissiveHex: 0x000000,
        baseEmissiveIntensity: 0,
      };
      clonedMaterials.add(clone);
      return clone;
    },

    dispose(): void {
      if (disposed) {
        return;
      }
      disposed = true;

      for (const mat of clonedMaterials) {
        mat.dispose();
      }
      clonedMaterials.clear();

      for (const mat of Object.values(baseMaterials)) {
        mat.dispose();
      }

      const uniqueTextures = new Set<THREE.Texture>([
        boneTex.map,
        boneTex.bumpMap,
        ...(boneTex.roughnessMap ? [boneTex.roughnessMap] : []),
        muscleTex.map,
        muscleTex.bumpMap,
        arteryTex.map,
        arteryTex.bumpMap,
        veinTex.map,
        veinTex.bumpMap,
      ]);
      for (const tex of uniqueTextures) {
        tex.dispose();
      }
    },
  };
}

export function setMaterialHighlight(
  material: THREE.Material,
  mode: 'none' | 'hover' | 'selected',
): void {
  if (!(material instanceof THREE.MeshStandardMaterial)) {
    return;
  }
  if (mode === 'selected') {
    material.emissive.setHex(0xf59e0b);
    material.emissiveIntensity = 0.55;
  } else if (mode === 'hover') {
    material.emissive.setHex(0x38bdf8);
    material.emissiveIntensity = 0.32;
  } else {
    const baseHex =
      typeof material.userData.baseEmissiveHex === 'number'
        ? material.userData.baseEmissiveHex
        : 0x000000;
    const baseIntensity =
      typeof material.userData.baseEmissiveIntensity === 'number'
        ? material.userData.baseEmissiveIntensity
        : 0;
    material.emissive.setHex(baseHex);
    material.emissiveIntensity = baseIntensity;
  }
}
