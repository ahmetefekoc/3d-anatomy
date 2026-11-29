import { describe, expect, it } from 'vitest';
import {
  ensureStructureVisible,
  setSystemOpacity,
  toggleSystemLayer,
  toggleVesselKind,
} from '../../src/components/LayerControlPanel';
import {
  filterAnatomyStructures,
  normalizeTurkishSearchText,
} from '../../src/components/StructureSearchList';
import { ANATOMY_STRUCTURES, getStructureById } from '../../src/data/anatomyRegistry';
import { cloneLayerVisibilityState } from '../../src/scene/LayerManager';
import { DEFAULT_LAYER_VISIBILITY } from '../../src/types/anatomy';

describe('StructureSearchList Turkish normalization & filtering', () => {
  it('folds Turkish dotted/dotless I, diacritics, and expands anatomical abbreviations with or without trailing space', () => {
    expect(normalizeTurkishSearchText('İliak')).toBe('iliak');
    expect(normalizeTurkishSearchText('iliak')).toBe('iliak');
    expect(normalizeTurkishSearchText('Işık')).toBe('isik');
    expect(normalizeTurkishSearchText('Göğüs')).toBe('gogus');
    expect(normalizeTurkishSearchText('Köprücük')).toBe('koprucuk');
    expect(normalizeTurkishSearchText('M. biceps brachii')).toBe('musculus biceps brachii');
    expect(normalizeTurkishSearchText('A. femoralis')).toBe('arteria femoralis');
    expect(normalizeTurkishSearchText('V. saphena magna')).toBe('vena saphena magna');
    expect(normalizeTurkishSearchText('m.biceps')).toBe('musculus biceps');
    expect(normalizeTurkishSearchText('a.femoralis')).toBe('arteria femoralis');
    expect(normalizeTurkishSearchText('v.saphena')).toBe('vena saphena');
    expect(normalizeTurkishSearchText('aa.intercostales')).toBe('arteriae intercostales');
    expect(normalizeTurkishSearchText('vv.cavae')).toBe('venae cavae');
    expect(normalizeTurkishSearchText('(a.)')).toBe('(a.)');
  });

  it('returns all 382 structures when query and filters are default', () => {
    const all = filterAnatomyStructures(ANATOMY_STRUCTURES, '');
    expect(all.length).toBe(382);
    expect(filterAnatomyStructures(ANATOMY_STRUCTURES, '   ').length).toBe(382);
  });

  it('matches Femur case-insensitively and handles Turkish diacritic queries', () => {
    const femurMatches = filterAnatomyStructures(ANATOMY_STRUCTURES, 'Femur');
    expect(femurMatches.length).toBe(2);
    expect(
      femurMatches.every(
        (s) =>
          normalizeTurkishSearchText(s.latinName).includes('femur') ||
          normalizeTurkishSearchText(s.turkishName).includes('femur'),
      ),
    ).toBe(true);

    const femurUpper = filterAnatomyStructures(ANATOMY_STRUCTURES, 'FEMUR');
    expect(femurUpper.map((s) => s.id)).toEqual(femurMatches.map((s) => s.id));

    const iliacMatches = filterAnatomyStructures(ANATOMY_STRUCTURES, 'İliak');
    expect(iliacMatches.length).toBeGreaterThan(0);

    const chestMatches = filterAnatomyStructures(ANATOMY_STRUCTURES, 'göğüs');
    expect(chestMatches.length).toBeGreaterThan(0);

    const clavicleMatches = filterAnatomyStructures(ANATOMY_STRUCTURES, 'köprücük');
    expect(clavicleMatches.length).toBe(6);
    expect(clavicleMatches.some((s) => s.id === 'bone_ul_clavicula_r')).toBe(true);
    expect(filterAnatomyStructures(ANATOMY_STRUCTURES, 'köprücük', 'all', 'bone').length).toBe(2);
  });

  it('handles regex meta-characters safely without throwing', () => {
    for (const badQuery of ['(a.)', '[test]*', '\\', '++?', '^$.|()']) {
      expect(() => filterAnatomyStructures(ANATOMY_STRUCTURES, badQuery)).not.toThrow();
    }
  });

  it('combines region and system filters with query text', () => {
    const lowerBones = filterAnatomyStructures(ANATOMY_STRUCTURES, '', 'lower_limb', 'bone');
    expect(lowerBones.length).toBeGreaterThan(0);
    expect(lowerBones.every((s) => s.region === 'lower_limb' && s.system === 'bone')).toBe(true);

    const muscleAbbrev = filterAnatomyStructures(ANATOMY_STRUCTURES, 'M. ', 'upper_limb', 'muscle');
    expect(muscleAbbrev.length).toBeGreaterThan(0);
    expect(muscleAbbrev.every((s) => s.region === 'upper_limb' && s.system === 'muscle')).toBe(true);
  });

  it('matches anatomical structures when abbreviations omit space after the dot', () => {
    const bicepsNoSpace = filterAnatomyStructures(ANATOMY_STRUCTURES, 'm.biceps');
    const bicepsWithSpace = filterAnatomyStructures(ANATOMY_STRUCTURES, 'm. biceps');
    expect(bicepsNoSpace.length).toBeGreaterThanOrEqual(2);
    expect(bicepsNoSpace.map((s) => s.id)).toEqual(bicepsWithSpace.map((s) => s.id));
    expect(bicepsNoSpace.some((s) => s.id === 'muscle_ul_biceps_brachii_r')).toBe(true);

    const femoralNoSpace = filterAnatomyStructures(ANATOMY_STRUCTURES, 'a.femoralis');
    const femoralWithSpace = filterAnatomyStructures(ANATOMY_STRUCTURES, 'a. femoralis');
    expect(femoralNoSpace.length).toBe(2);
    expect(femoralNoSpace.map((s) => s.id)).toEqual(femoralWithSpace.map((s) => s.id));

    const saphenaNoSpace = filterAnatomyStructures(ANATOMY_STRUCTURES, 'v.saphena');
    const saphenaWithSpace = filterAnatomyStructures(ANATOMY_STRUCTURES, 'v. saphena');
    expect(saphenaNoSpace.length).toBe(2);
    expect(saphenaNoSpace.map((s) => s.id)).toEqual(saphenaWithSpace.map((s) => s.id));
  });
});

describe('LayerControlPanel pure state reducers', () => {
  it('toggles systems independently without mutating DEFAULT_LAYER_VISIBILITY', () => {
    const base = cloneLayerVisibilityState(DEFAULT_LAYER_VISIBILITY);
    const hiddenMuscle = toggleSystemLayer(base, 'muscle');
    expect(hiddenMuscle.muscle).toBe(false);
    expect(hiddenMuscle.bone).toBe(true);
    expect(hiddenMuscle.vessel).toBe(true);
    expect(DEFAULT_LAYER_VISIBILITY.muscle).toBe(true);
  });

  it('auto-restores artery and vein when turning vessel back on after both were disabled', () => {
    const base = cloneLayerVisibilityState(DEFAULT_LAYER_VISIBILITY);
    const noArtery = toggleVesselKind(base, 'artery');
    const noVein = toggleVesselKind(noArtery, 'vein');
    expect(noVein.artery).toBe(false);
    expect(noVein.vein).toBe(false);

    const restoredVessel = toggleSystemLayer(noVein, 'vessel');
    expect(restoredVessel.vessel).toBe(true);
    expect(restoredVessel.artery).toBe(true);
    expect(restoredVessel.vein).toBe(true);
  });

  it('clamps system opacity between 0 and 1', () => {
    const base = cloneLayerVisibilityState(DEFAULT_LAYER_VISIBILITY);
    expect(setSystemOpacity(base, 'muscle', 0.25).opacity.muscle).toBe(0.25);
    expect(setSystemOpacity(base, 'muscle', -0.5).opacity.muscle).toBe(0);
    expect(setSystemOpacity(base, 'muscle', 1.8).opacity.muscle).toBe(1);
  });

  it('ensureStructureVisible preserves bone-only mode when selecting a bone, and only unhides target layer when hidden', () => {
    const boneOnly = {
      bone: true,
      muscle: false,
      vessel: false,
      artery: true,
      vein: true,
      opacity: { bone: 1, muscle: 1, vessel: 1 },
    };

    const femur = getStructureById('bone_ll_femur_r');
    expect(femur).toBeDefined();
    if (!femur) return;

    const afterBone = ensureStructureVisible(boneOnly, femur);
    expect(afterBone).toBe(boneOnly);
    expect(afterBone.muscle).toBe(false);
    expect(afterBone.vessel).toBe(false);

    const biceps = getStructureById('muscle_ul_biceps_brachii_r');
    expect(biceps).toBeDefined();
    if (!biceps) return;

    const afterMuscle = ensureStructureVisible(boneOnly, biceps);
    expect(afterMuscle.muscle).toBe(true);
    expect(afterMuscle.bone).toBe(true);
    expect(afterMuscle.vessel).toBe(false);
  });
});
