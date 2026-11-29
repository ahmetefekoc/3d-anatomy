import { describe, expect, it } from 'vitest';
import {
  ANATOMICAL_SYSTEMS,
  BODY_REGIONS,
  type AnatomicalSystem,
  type BodyRegion,
} from '../../src/types/anatomy';
import {
  ANATOMY_BY_ID,
  ANATOMY_CONCEPT_COUNT,
  ANATOMY_STRUCTURES,
  getStructureById,
  getStructuresByBaseId,
} from '../../src/data/anatomyRegistry';
import {
  HUMAN_ANTHROPOMETRY,
  SKELETON_ANCHORS,
  sideX,
} from '../../src/data/skeletonAnchors';

describe('Anatomi 3B — Anatomical Catalog & Landmark Validation', () => {
  it('1. maintains exact total counts (213 concepts / 382 structures) and unique IDs', () => {
    expect(ANATOMY_STRUCTURES).toHaveLength(382);
    expect(ANATOMY_CONCEPT_COUNT).toBe(213);
    expect(ANATOMY_BY_ID.size).toBe(382);

    const ids = ANATOMY_STRUCTURES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ANATOMY_STRUCTURES.length);

    const baseIds = ANATOMY_STRUCTURES.map((s) => s.baseId);
    expect(new Set(baseIds).size).toBe(213);

    for (const structure of ANATOMY_STRUCTURES) {
      expect(getStructureById(structure.id)).toBe(structure);
    }
  });

  it('2. covers all 12 cells of the region x system matrix with exact counts', () => {
    const expectedMatrix: Record<BodyRegion, Record<AnatomicalSystem, number>> = {
      head_neck: { bone: 29, muscle: 16, vessel: 12 },
      trunk: { bone: 47, muscle: 20, vessel: 16 },
      upper_limb: { bone: 64, muscle: 46, vessel: 18 },
      lower_limb: { bone: 60, muscle: 38, vessel: 16 },
    };

    for (const region of BODY_REGIONS) {
      for (const system of ANATOMICAL_SYSTEMS) {
        const cellItems = ANATOMY_STRUCTURES.filter(
          (s) => s.region === region && s.system === system,
        );
        expect(cellItems.length).toBeGreaterThan(0);
        expect(cellItems.length).toBe(expectedMatrix[region][system]);
      }
    }

    const boneCount = ANATOMY_STRUCTURES.filter((s) => s.system === 'bone').length;
    const muscleCount = ANATOMY_STRUCTURES.filter((s) => s.system === 'muscle').length;
    const vesselCount = ANATOMY_STRUCTURES.filter((s) => s.system === 'vessel').length;

    expect(boneCount).toBe(200);
    expect(muscleCount).toBe(120);
    expect(vesselCount).toBe(62);
  });

  it('3. enforces valid bilingual TA Latin & Turkish UTF-8 nomenclature', () => {
    const turkishSpecificChars = /[çğıİöşüÇĞÖŞÜ]/;
    const seenTurkishChars = new Set<string>();

    for (const s of ANATOMY_STRUCTURES) {
      expect(s.latinName.trim().length).toBeGreaterThan(0);
      expect(s.turkishName.trim().length).toBeGreaterThan(0);
      expect(s.subregionTurkish.trim().length).toBeGreaterThan(0);
      expect(s.educationalSummary.trim().length).toBeGreaterThanOrEqual(15);

      expect(s.latinName).not.toMatch(turkishSpecificChars);
      expect(s.latinName).not.toContain('\uFFFD');
      expect(s.turkishName).not.toContain('\uFFFD');
      expect(s.educationalSummary).not.toContain('\uFFFD');
      expect(s.turkishName).not.toBe(s.latinName);

      for (const ch of s.turkishName + s.educationalSummary) {
        if ('çğıİöşü'.includes(ch)) {
          seenTurkishChars.add(ch);
        }
      }
    }

    for (const expectedChar of ['ç', 'ğ', 'ı', 'İ', 'ö', 'ş', 'ü']) {
      expect(seenTurkishChars.has(expectedChar)).toBe(true);
    }
  });

  it('4. enforces system-specific vesselKind and layerDepth invariants', () => {
    const arteries = ANATOMY_STRUCTURES.filter(
      (s) => s.system === 'vessel' && s.vesselKind === 'artery',
    );
    const veins = ANATOMY_STRUCTURES.filter(
      (s) => s.system === 'vessel' && s.vesselKind === 'vein',
    );

    expect(arteries).toHaveLength(36);
    expect(veins).toHaveLength(26);

    for (const s of ANATOMY_STRUCTURES) {
      if (s.system === 'vessel') {
        expect(s.vesselKind === 'artery' || s.vesselKind === 'vein').toBe(true);
        expect(s.layerDepth === 2 || s.layerDepth === 3).toBe(true);
      } else {
        expect(s.vesselKind).toBeUndefined();
      }

      if (s.system === 'bone') {
        expect(s.layerDepth).toBe(1);
      } else if (s.system === 'muscle') {
        expect(s.layerDepth === 3 || s.layerDepth === 4).toBe(true);
      }
    }
  });

  it('5. enforces laterality, bilateral symmetry, and unpaired right brachiocephalic trunk', () => {
    const byBaseId = new Map<string, typeof ANATOMY_STRUCTURES[number][]>();

    for (const s of ANATOMY_STRUCTURES) {
      const list = byBaseId.get(s.baseId) ?? [];
      list.push(s);
      byBaseId.set(s.baseId, list);

      if (s.id.endsWith('_r')) {
        expect(s.laterality).toBe('right');
        expect(s.boundsCenter[0]).toBeLessThan(0);
      } else if (s.id.endsWith('_l')) {
        expect(s.laterality).toBe('left');
        expect(s.boundsCenter[0]).toBeGreaterThan(0);
      }

      if (s.laterality === 'right') {
        expect(s.boundsCenter[0]).toBeLessThan(0);
      } else if (s.laterality === 'left') {
        expect(s.boundsCenter[0]).toBeGreaterThan(0);
      } else {
        expect(Math.abs(s.boundsCenter[0])).toBeLessThanOrEqual(0.025);
        expect(s.id.endsWith('_r') || s.id.endsWith('_l')).toBe(false);
      }
    }

    expect(byBaseId.size).toBe(213);

    for (const [baseId, group] of byBaseId.entries()) {
      expect(group.length === 1 || group.length === 2).toBe(true);
      expect(getStructuresByBaseId(baseId)).toHaveLength(group.length);

      if (group.length === 2) {
        const right = group.find((item) => item.laterality === 'right');
        const left = group.find((item) => item.laterality === 'left');
        expect(right).toBeDefined();
        expect(left).toBeDefined();

        if (right && left) {
          expect(right.id).toBe(`${baseId}_r`);
          expect(left.id).toBe(`${baseId}_l`);
          expect(right.latinName).toBe(left.latinName);
          expect(right.turkishName).toBe(left.turkishName);
          expect(right.system).toBe(left.system);
          expect(right.region).toBe(left.region);
          expect(right.vesselKind).toBe(left.vesselKind);
          expect(right.layerDepth).toBe(left.layerDepth);
          expect(Math.abs(right.boundsCenter[0] + left.boundsCenter[0])).toBeLessThan(1e-6);
          expect(right.boundsCenter[1]).toBe(left.boundsCenter[1]);
          expect(right.boundsCenter[2]).toBe(left.boundsCenter[2]);
        }
      }
    }

    const brachiocephalic = getStructureById('vessel_tr_truncus_brachiocephalicus');
    expect(brachiocephalic).toBeDefined();
    expect(brachiocephalic?.laterality).toBe('right');
    expect(brachiocephalic?.vesselKind).toBe('artery');
    expect(brachiocephalic?.boundsCenter[0]).toBeLessThan(0);
  });

  it('6. keeps all boundsCenter coordinates within 1.76 m human envelope and regional Y bands', () => {
    for (const s of ANATOMY_STRUCTURES) {
      const [x, y, z] = s.boundsCenter;
      expect(Number.isFinite(x)).toBe(true);
      expect(Number.isFinite(y)).toBe(true);
      expect(Number.isFinite(z)).toBe(true);

      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(HUMAN_ANTHROPOMETRY.HEIGHT_M);
      expect(Math.abs(x)).toBeLessThanOrEqual(HUMAN_ANTHROPOMETRY.MAX_HALF_WIDTH_X);
      expect(Math.abs(z)).toBeLessThanOrEqual(HUMAN_ANTHROPOMETRY.MAX_HALF_DEPTH_Z);

      switch (s.region) {
        case 'head_neck':
          expect(y).toBeGreaterThanOrEqual(1.38);
          expect(y).toBeLessThanOrEqual(1.76);
          break;
        case 'trunk':
          expect(y).toBeGreaterThanOrEqual(0.8);
          expect(y).toBeLessThanOrEqual(1.55);
          break;
        case 'upper_limb':
          expect(y).toBeGreaterThanOrEqual(0.65);
          expect(y).toBeLessThanOrEqual(1.46);
          expect(Math.abs(x)).toBeGreaterThanOrEqual(0.07);
          break;
        case 'lower_limb':
          expect(y).toBeGreaterThanOrEqual(0.0);
          expect(y).toBeLessThanOrEqual(1.0);
          break;
      }
    }
  });

  it('7. verifies skeletonAnchors anthropometric continuity and anatomical position', () => {
    expect(HUMAN_ANTHROPOMETRY.HEIGHT_M).toBe(1.76);
    expect(HUMAN_ANTHROPOMETRY.GROUND_Y).toBe(0);
    expect(HUMAN_ANTHROPOMETRY.VERTEX_Y).toBe(1.76);

    const { spine, thorax, upperLimb, lowerLimb } = SKELETON_ANCHORS;

    expect(spine.cervical).toHaveLength(7);
    expect(spine.thoracic).toHaveLength(12);
    expect(spine.lumbar).toHaveLength(5);

    const fullSpineY = [
      ...spine.cervical.map((p) => p[1]),
      ...spine.thoracic.map((p) => p[1]),
      ...spine.lumbar.map((p) => p[1]),
      spine.sacrumTop[1],
      spine.sacrumApex[1],
    ];
    for (let i = 1; i < fullSpineY.length; i++) {
      expect(fullSpineY[i]).toBeLessThan(fullSpineY[i - 1]);
    }

    expect(thorax.ribs).toHaveLength(12);
    for (let i = 1; i < thorax.ribs.length; i++) {
      expect(thorax.ribs[i].yBack).toBeLessThan(thorax.ribs[i - 1].yBack);
      expect(thorax.ribs[i].yFront).toBeLessThan(thorax.ribs[i - 1].yFront);
    }

    expect(upperLimb.glenoid[1]).toBeGreaterThan(upperLimb.elbowCenter[1]);
    expect(upperLimb.elbowCenter[1]).toBeGreaterThan(upperLimb.wristCenter[1]);
    expect(upperLimb.wristCenter[1]).toBeGreaterThan(upperLimb.handCenter[1]);
    expect(upperLimb.handCenter[1]).toBeGreaterThan(upperLimb.fingertipDistal[1]);
    expect(upperLimb.radiusDistal[0]).toBeGreaterThan(upperLimb.ulnaDistal[0]);

    expect(lowerLimb.femoralHead[1]).toBeGreaterThan(lowerLimb.kneeCenter[1]);
    expect(lowerLimb.kneeCenter[1]).toBeGreaterThan(lowerLimb.ankleCenter[1]);
    expect(lowerLimb.ankleCenter[1]).toBeGreaterThan(lowerLimb.calcaneusHeel[1]);
    expect(lowerLimb.calcaneusHeel[1]).toBeGreaterThanOrEqual(0);
    expect(lowerLimb.fibulaProximal[0]).toBeGreaterThan(lowerLimb.tibiaProximal[0]);

    expect(sideX('right', 0.1)).toBe(-0.1);
    expect(sideX('left', 0.1)).toBe(0.1);
  });
});
