import { test, expect } from '@playwright/test';
import {
  SELECTORS,
  assertBilingualTextValid,
  assertInspectorMatchesStructure,
  clickStructureOnCanvas,
  findClickableStructure,
  getSelectedStructureId,
  getVisibleLayerIds,
  gotoAndWaitReady,
  hoverStructureOnCanvas,
  isLeftStructure,
  isRightStructure,
  listStructures,
  orbitCanvas,
  resolveAllMatchingStructures,
  resolveStructure,
  setLayerOpacity,
  setLayerVisible,
  waitFrames,
} from './helpers';

test.describe('Tier 4 — Real-World Turkish Medical Student Scenarios (6 workflows)', () => {
  test('T4-S01: Upper Limb Dissection & Neurovascular Study (Üst Ekstremite)', async ({ page }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await page.locator(SELECTORS.regionPreset('upper_limb')).click();
    await waitFrames(page, 4);

    // Inspect superficial upper limb muscles (M. biceps brachii, M. deltoideus)
    const biceps = await resolveStructure(page, {
      region: 'upper_limb',
      system: 'muscle',
      names: ['M. biceps brachii', 'Musculus biceps brachii', 'biceps brachii'],
      preferVisible: true,
    });
    await hoverStructureOnCanvas(page, biceps.id, { focus: true });
    await expect(page.locator(SELECTORS.hoverTooltip)).toBeVisible();
    await clickStructureOnCanvas(page, biceps.id, { focus: true });
    await assertInspectorMatchesStructure(page, biceps);

    const deltoid = await resolveStructure(page, {
      region: 'upper_limb',
      system: 'muscle',
      names: ['M. deltoideus', 'Musculus deltoideus', 'deltoideus'],
      preferVisible: true,
    });
    await clickStructureOnCanvas(page, deltoid.id, { focus: true });
    await assertInspectorMatchesStructure(page, deltoid);

    // Hide muscular layer to expose upper limb neurovascular bundle
    await setLayerVisible(page, 'muscle', false);

    const brachialis = await resolveStructure(page, {
      region: 'upper_limb',
      system: 'vessel',
      vesselKind: 'artery',
      names: ['A. brachialis', 'Arteria brachialis', 'brachialis'],
      preferVisible: true,
    });
    await clickStructureOnCanvas(page, brachialis.id, { focus: true });
    await assertInspectorMatchesStructure(page, brachialis);

    const cephalica = await resolveStructure(page, {
      region: 'upper_limb',
      system: 'vessel',
      vesselKind: 'vein',
      names: ['V. cephalica', 'Vena cephalica', 'cephalica'],
      preferVisible: true,
    });
    await clickStructureOnCanvas(page, cephalica.id, { focus: true });
    await assertInspectorMatchesStructure(page, cephalica);

    // Hide vessels to inspect Humerus
    await setLayerVisible(page, 'vessel', false);
    const humerus = await resolveStructure(page, {
      region: 'upper_limb',
      system: 'bone',
      names: ['Humerus'],
      preferVisible: true,
    });
    await clickStructureOnCanvas(page, humerus.id, { focus: true });
    await assertInspectorMatchesStructure(page, humerus);
    guards.assertNoRuntimeErrors();
  });

  test('T4-S02: Lower Limb Femoral Triangle & Saphenous Study (Alt Ekstremite)', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await page.locator(SELECTORS.regionPreset('lower_limb')).click();
    await waitFrames(page, 4);

    // Click M. quadriceps femoris / M. rectus femoris
    const quad = await resolveStructure(page, {
      region: 'lower_limb',
      system: 'muscle',
      names: ['M. quadriceps femoris', 'Musculus quadriceps femoris', 'M. rectus femoris', 'quadriceps', 'rectus femoris'],
      preferVisible: true,
    });
    await clickStructureOnCanvas(page, quad.id, { focus: true });
    await assertInspectorMatchesStructure(page, quad);

    // Use muscle translucency first, then hide muscles
    await setLayerOpacity(page, 'muscle', 0.25);
    await setLayerVisible(page, 'muscle', false);

    // Inspect V. saphena magna & A. femoralis with vascular sub-filters
    const saphena = await resolveStructure(page, {
      region: 'lower_limb',
      system: 'vessel',
      vesselKind: 'vein',
      names: ['V. saphena magna', 'Vena saphena magna', 'saphena magna'],
      preferVisible: true,
    });
    await clickStructureOnCanvas(page, saphena.id, { focus: true });
    await assertInspectorMatchesStructure(page, saphena);

    const femoralis = await resolveStructure(page, {
      region: 'lower_limb',
      system: 'vessel',
      vesselKind: 'artery',
      names: ['A. femoralis', 'Arteria femoralis', 'femoralis'],
      preferVisible: true,
    });
    await page.locator(SELECTORS.layerToggleVein).click();
    await waitFrames(page, 2);
    await clickStructureOnCanvas(page, femoralis.id, { focus: true });
    await assertInspectorMatchesStructure(page, femoralis);

    // Hide vessels and inspect Femur & Patella
    await page.locator(SELECTORS.layerToggleVein).click();
    await setLayerVisible(page, 'vessel', false);

    const femur = await resolveStructure(page, {
      region: 'lower_limb',
      system: 'bone',
      names: ['Femur', 'Uyluk kemiği'],
      preferVisible: true,
    });
    await clickStructureOnCanvas(page, femur.id, { focus: true });
    await assertInspectorMatchesStructure(page, femur);

    const patella = await resolveStructure(page, {
      region: 'lower_limb',
      system: 'bone',
      names: ['Patella', 'Diz kapağı'],
      preferVisible: true,
    });
    await clickStructureOnCanvas(page, patella.id, { focus: true });
    await assertInspectorMatchesStructure(page, patella);
    guards.assertNoRuntimeErrors();
  });

  test('T4-S03: Thoracic Cage & Great Vessels Mediastinal Exploration (Gövde)', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await page.locator(SELECTORS.regionPreset('trunk')).click();
    await waitFrames(page, 4);

    // Click M. pectoralis major
    const pec = await resolveStructure(page, {
      region: 'trunk',
      system: 'muscle',
      names: ['M. pectoralis major', 'Musculus pectoralis major', 'pectoralis major'],
      preferVisible: true,
    });
    await clickStructureOnCanvas(page, pec.id, { focus: true });
    await assertInspectorMatchesStructure(page, pec);

    // Hide muscles to inspect Sternum, Costae, Arcus aortae, Vena cava superior
    await setLayerVisible(page, 'muscle', false);

    const sternum = await resolveStructure(page, {
      region: 'trunk',
      system: 'bone',
      names: ['Sternum', 'Göğüs kemiği'],
      preferVisible: true,
    });
    await clickStructureOnCanvas(page, sternum.id, { focus: true });
    await assertInspectorMatchesStructure(page, sternum);

    const costae = await resolveStructure(page, {
      region: 'trunk',
      system: 'bone',
      names: ['Costae', 'Costa', 'Kaburga'],
      preferVisible: true,
    });
    await clickStructureOnCanvas(page, costae.id, { focus: true });
    await assertInspectorMatchesStructure(page, costae);

    const aorta = await resolveStructure(page, {
      region: 'trunk',
      system: 'vessel',
      vesselKind: 'artery',
      names: ['Arcus aortae', 'Aort yayı', 'Aorta'],
      preferVisible: true,
    });
    await clickStructureOnCanvas(page, aorta.id, { focus: true });
    await assertInspectorMatchesStructure(page, aorta);

    const vcs = await resolveStructure(page, {
      region: 'trunk',
      system: 'vessel',
      vesselKind: 'vein',
      names: ['Vena cava superior', 'V. cava superior', 'Üst ana toplardamar'],
      preferVisible: true,
    });
    await clickStructureOnCanvas(page, vcs.id, { focus: true });
    await assertInspectorMatchesStructure(page, vcs);
    const summary = assertBilingualTextValid(
      await page.locator(SELECTORS.selectedSummary).textContent(),
      'selected-summary'
    );
    expect(summary.length).toBeGreaterThanOrEqual(15);
    guards.assertNoRuntimeErrors();
  });

  test('T4-S04: Head & Neck Cranial-Carotid-SCM Study (Baş ve Boyun)', async ({ page }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await page.locator(SELECTORS.regionPreset('head_neck')).click();
    await waitFrames(page, 4);

    // Inspect M. sternocleidomastoideus, Os frontale, Mandibula
    const scm = await resolveStructure(page, {
      region: 'head_neck',
      system: 'muscle',
      names: ['M. sternocleidomastoideus', 'Musculus sternocleidomastoideus', 'sternocleidomastoideus'],
      preferVisible: true,
    });
    await clickStructureOnCanvas(page, scm.id, { focus: true });
    await assertInspectorMatchesStructure(page, scm);

    const frontale = await resolveStructure(page, {
      region: 'head_neck',
      system: 'bone',
      names: ['Os frontale', 'Frontale', 'Alın kemiği', 'Cranium'],
      preferVisible: true,
    });
    await clickStructureOnCanvas(page, frontale.id, { focus: true });
    await assertInspectorMatchesStructure(page, frontale);

    const mandibula = await resolveStructure(page, {
      region: 'head_neck',
      system: 'bone',
      names: ['Mandibula', 'Alt çene'],
      preferVisible: true,
    });
    await clickStructureOnCanvas(page, mandibula.id, { focus: true });
    await assertInspectorMatchesStructure(page, mandibula);

    // Hide muscle layer to inspect A. carotis communis & V. jugularis interna
    await setLayerVisible(page, 'muscle', false);

    const carotis = await resolveStructure(page, {
      region: 'head_neck',
      system: 'vessel',
      vesselKind: 'artery',
      names: ['A. carotis communis', 'Arteria carotis communis', 'carotis communis'],
      preferVisible: true,
    });
    await clickStructureOnCanvas(page, carotis.id, { focus: true });
    await assertInspectorMatchesStructure(page, carotis);

    const jugularis = await resolveStructure(page, {
      region: 'head_neck',
      system: 'vessel',
      vesselKind: 'vein',
      names: ['V. jugularis interna', 'Vena jugularis interna', 'jugularis interna'],
      preferVisible: true,
    });
    await clickStructureOnCanvas(page, jugularis.id, { focus: true });
    await assertInspectorMatchesStructure(page, jugularis);

    // Restore muscle and switch to posterior view for M. trapezius
    await setLayerVisible(page, 'muscle', true);
    await page.locator(SELECTORS.cameraBackBtn).click();
    await waitFrames(page, 4);
    const trapezius = await findClickableStructure(
      page,
      {
        system: 'muscle',
        names: ['M. trapezius', 'Musculus trapezius', 'trapezius'],
      },
      { tryFocus: true }
    );
    await clickStructureOnCanvas(page, trapezius.structure.id);
    await assertInspectorMatchesStructure(page, trapezius.structure);
    guards.assertNoRuntimeErrors();
  });

  test('T4-S05: Bilateral Symmetry & Turkish-Latin Exam Drill (Sınav Hazırlığı)', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    const structures = await listStructures(page);
    const input = page.locator(SELECTORS.searchInput);

    // Bilingual Turkish search drill
    const drillKeywords = ['Köprücük', 'Uyluk', 'Pazu', 'Kaval'].filter((kw) =>
      structures.some((s) =>
        s.turkishName.toLocaleLowerCase('tr-TR').includes(kw.toLocaleLowerCase('tr-TR'))
      )
    );
    expect(drillKeywords.length).toBeGreaterThanOrEqual(2);

    for (const kw of drillKeywords) {
      await input.fill(kw);
      await waitFrames(page, 2);
      const firstItem = page.locator(`${SELECTORS.structureList} ${SELECTORS.anyStructureItem}`).first();
      await expect(firstItem).toBeVisible();
      const targetId = await firstItem.getAttribute('data-structure-id');
      expect(targetId).toBeTruthy();
      await firstItem.click();
      await waitFrames(page, 3);
      expect(await getSelectedStructureId(page)).toBe(targetId);
      await page.locator(SELECTORS.focusSelectionBtn).click();
      await waitFrames(page, 3);
      assertBilingualTextValid(
        await page.locator(SELECTORS.selectedLatinName).textContent(),
        'drill-latin'
      );
    }

    // Clear search, reset camera, compare left vs right bilateral click laterality
    await input.fill('');
    await page.locator(SELECTORS.cameraResetBtn).click();
    await setLayerVisible(page, 'muscle', false);
    const pairPool = await resolveAllMatchingStructures(page, {
      system: 'bone',
      names: ['Clavicula', 'Femur', 'Humerus'],
    });
    const leftBone = pairPool.find((s) => isLeftStructure(s));
    const rightBone = pairPool.find((s) => isRightStructure(s));
    expect(leftBone && rightBone).toBeTruthy();

    await clickStructureOnCanvas(page, leftBone!.id, { focus: true });
    const leftLat = ((await page.locator(SELECTORS.selectedLaterality).textContent()) ?? '').trim();
    await clickStructureOnCanvas(page, rightBone!.id, { focus: true });
    const rightLat = ((await page.locator(SELECTORS.selectedLaterality).textContent()) ?? '').trim();
    expect(leftLat).not.toBe(rightLat);
    guards.assertNoRuntimeErrors();
  });

  test('T4-S06: Full-Body Anterior-to-Posterior Multi-System Review', async ({ page }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await page.locator(SELECTORS.regionPreset('all')).click();
    await waitFrames(page, 4);

    // Anterior: muscle, then vessel, then bone
    const antMuscle = await findClickableStructure(page, { system: 'muscle' });
    await clickStructureOnCanvas(page, antMuscle.structure.id);
    await assertInspectorMatchesStructure(page, antMuscle.structure);

    await setLayerVisible(page, 'muscle', false);
    const antVessel = await findClickableStructure(page, { system: 'vessel' });
    await clickStructureOnCanvas(page, antVessel.structure.id);
    await assertInspectorMatchesStructure(page, antVessel.structure);

    await setLayerVisible(page, 'vessel', false);
    const antBone = await findClickableStructure(page, { system: 'bone' });
    await clickStructureOnCanvas(page, antBone.structure.id);
    await assertInspectorMatchesStructure(page, antBone.structure);

    // Restore all layers, flip posterior, orbit slightly, and click posterior muscle
    await page.locator(SELECTORS.layerShowAll).click();
    await page.locator(SELECTORS.cameraBackBtn).click();
    await orbitCanvas(page, 40, -10, 8);

    const postMuscle = await findClickableStructure(
      page,
      {
        system: 'muscle',
        names: ['M. gluteus maximus', 'M. latissimus dorsi', 'M. trapezius'],
      },
      { tryFocus: true }
    );
    await clickStructureOnCanvas(page, postMuscle.structure.id);
    await assertInspectorMatchesStructure(page, postMuscle.structure);

    // Clear selection & confirm intact full-layer offline state
    await page.locator(SELECTORS.clearSelectionBtn).click();
    await waitFrames(page, 2);
    expect(await getSelectedStructureId(page)).toBeNull();
    expect((await getVisibleLayerIds(page)).sort()).toEqual(['bone', 'muscle', 'vessel']);
    guards.assertNoRuntimeErrors();
  });
});
