import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANATOMY_STRUCTURES } from '../../src/data/anatomyRegistry';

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

describe('Gerçek anatomi mesh verisi (BodyParts3D tabanlı)', () => {
  it('her yapı için boş olmayan mesh içerir', () => {
    for (const s of ANATOMY_STRUCTURES) {
      const item = manifest.items[s.id];
      expect(item, s.id).toBeDefined();
      expect(item![1], s.id).toBeGreaterThan(8);
      expect(item![3], s.id).toBeGreaterThanOrEqual(3 * 8);
    }
  });

  it('indeksler geçerli aralıkta ve koordinatlar sonlu', () => {
    const bad: string[] = [];
    for (const s of ANATOMY_STRUCTURES) {
      const [vOff, vCount, iOff, iCount] = manifest.items[s.id]!;
      for (let i = 0; i < iCount; i++) {
        if (idx[iOff + i]! >= vCount) {
          bad.push(`${s.id}: indeks aralık dışı`);
          break;
        }
      }
      for (let i = vOff * 3; i < (vOff + vCount) * 3; i++) {
        if (!Number.isFinite(verts[i]!)) {
          bad.push(`${s.id}: sonlu olmayan koordinat`);
          break;
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('sağ yapılar x<0, sol yapılar x>0 tarafında; vücut ~1.76 m boyunda', () => {
    for (const s of ANATOMY_STRUCTURES) {
      const cx = manifest.items[s.id]![4][0];
      if (s.laterality === 'left') expect(cx, s.id).toBeGreaterThan(0);
      if (s.laterality === 'right') expect(cx, s.id).toBeLessThan(0.01);
    }
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 1; i < verts.length; i += 3) {
      minY = Math.min(minY, verts[i]!);
      maxY = Math.max(maxY, verts[i]!);
    }
    expect(minY).toBeGreaterThan(-0.01);
    expect(maxY).toBeGreaterThan(1.7);
    expect(maxY).toBeLessThan(1.82);
  });
});
