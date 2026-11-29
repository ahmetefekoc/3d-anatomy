import { test, expect } from '@playwright/test';
import {
  SELECTORS,
  assertCanvasNonEmpty,
  assertInspectorMatchesStructure,
  captureCanvasPng,
  clickStructureOnCanvas,
  diffPngRatio,
  findClickableStructure,
  findEmptyCanvasPoint,
  findSameRayOccludedPair,
  getCameraDistance,
  getCameraState,
  getCanvasBox,
  getSelectedStructureId,
  getVisibleLayerIds,
  gotoAndWaitReady,
  hoverStructureOnCanvas,
  isLeftStructure,
  isPointInsideCanvas,
  listStructures,
  normalizeMedicalName,
  orbitCanvas,
  projectStructure,
  resolveStructure,
  setLayerOpacity,
  setLayerVisible,
  waitFrames,
  zoomCanvas,
} from './helpers';

test.describe('Tier 3 — Pairwise Cross-Feature Combinations (22 tests)', () => {
  test('T3-01 (F1 x F2): Structures from all 4 regions project in top-to-bottom anatomical order on screen', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    const head = await resolveStructure(page, { region: 'head_neck', preferVisible: true });
    const trunk = await resolveStructure(page, { region: 'trunk', preferVisible: true });
    const upper = await resolveStructure(page, { region: 'upper_limb', preferVisible: true });
    const lower = await resolveStructure(page, { region: 'lower_limb', preferVisible: true });

    const pHead = await projectStructure(page, head.id);
    const pTrunk = await projectStructure(page, trunk.id);
    const pUpper = await projectStructure(page, upper.id);
    const pLower = await projectStructure(page, lower.id);

    expect(pHead && pTrunk && pUpper && pLower).toBeTruthy();
    expect(pHead!.y).toBeLessThan(pTrunk!.y);
    expect(pTrunk!.y).toBeLessThan(pLower!.y);
    expect(pUpper!.y).toBeLessThan(pLower!.y);
    guards.assertNoRuntimeErrors();
  });

  test('T3-02 (F1 x F3): Region presets frame structures of each target region inside central canvas area', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    const box = await getCanvasBox(page);

    for (const region of ['head_neck', 'trunk', 'upper_limb', 'lower_limb'] as const) {
      await page.locator(SELECTORS.regionPreset(region)).click();
      await waitFrames(page, 5);
      const item = await resolveStructure(page, { region, preferVisible: true });
      const proj = await projectStructure(page, item.id);
      expect(proj?.visible).toBe(true);
      expect(isPointInsideCanvas(box, proj!.x, proj!.y, 10)).toBe(true);
    }
    guards.assertNoRuntimeErrors();
  });

  test('T3-03 (F1 x F4): Real canvas clicks select structures across all 4 anatomical regions', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    const headBone = await findClickableStructure(page, { region: 'head_neck', system: 'bone' });
    await clickStructureOnCanvas(page, headBone.structure.id);
    expect(await getSelectedStructureId(page)).toBe(headBone.structure.id);

    const trunkMuscle = await findClickableStructure(page, { region: 'trunk', system: 'muscle' });
    await clickStructureOnCanvas(page, trunkMuscle.structure.id);
    expect(await getSelectedStructureId(page)).toBe(trunkMuscle.structure.id);

    await setLayerVisible(page, 'muscle', false);
    const upperVessel = await findClickableStructure(page, { region: 'upper_limb', system: 'vessel' });
    await clickStructureOnCanvas(page, upperVessel.structure.id);
    expect(await getSelectedStructureId(page)).toBe(upperVessel.structure.id);

    const lowerBone = await findClickableStructure(page, { region: 'lower_limb', system: 'bone' });
    await clickStructureOnCanvas(page, lowerBone.structure.id);
    expect(await getSelectedStructureId(page)).toBe(lowerBone.structure.id);
    guards.assertNoRuntimeErrors();
  });

  test('T3-04 (F1 x F5): Bilateral and midline catalog entries display accurate laterality and region in inspector', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    const structures = await listStructures(page);
    const midline = structures.find((s) => /sternum|mandibula|cranium/i.test(s.latinName))!;
    const bilateral = structures.find((s) => isLeftStructure(s))!;
    expect(midline).toBeDefined();
    expect(bilateral).toBeDefined();

    await page.locator(SELECTORS.structureItem(midline.id)).click();
    await waitFrames(page, 2);
    await assertInspectorMatchesStructure(page, midline);
    const midLat = ((await page.locator(SELECTORS.selectedLaterality).textContent()) ?? '').trim();

    await page.locator(SELECTORS.structureItem(bilateral.id)).click();
    await waitFrames(page, 2);
    await assertInspectorMatchesStructure(page, bilateral);
    const biLat = ((await page.locator(SELECTORS.selectedLaterality).textContent()) ?? '').trim();
    expect(midLat).not.toBe(biLat);
    guards.assertNoRuntimeErrors();
  });

  test('T3-05 (F1 x F6): Every system in catalog responds to its toggle and drops from raycast hitId when disabled', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    const muscle = await findClickableStructure(page, { system: 'muscle' });
    await setLayerVisible(page, 'muscle', false);
    expect((await projectStructure(page, muscle.structure.id))?.hitId).not.toBe(muscle.structure.id);

    const vessel = await findClickableStructure(page, { system: 'vessel' });
    await setLayerVisible(page, 'vessel', false);
    expect((await projectStructure(page, vessel.structure.id))?.hitId).not.toBe(vessel.structure.id);

    const bone = await findClickableStructure(page, { system: 'bone' });
    await setLayerVisible(page, 'bone', false);
    expect((await projectStructure(page, bone.structure.id))?.hitId).not.toBe(bone.structure.id);
    guards.assertNoRuntimeErrors();
  });

  test('T3-06 (F1 x F7): Search matches Turkish/Latin terms from all 4 anatomical regions', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    const structures = await listStructures(page);
    const input = page.locator(SELECTORS.searchInput);

    for (const region of ['head_neck', 'trunk', 'upper_limb', 'lower_limb'] as const) {
      const target = structures.find((s) => s.region === region)!;
      const token = target.turkishName.split(/\s+/)[0];
      await input.fill(token);
      await waitFrames(page, 2);
      await expect(page.locator(SELECTORS.structureItem(target.id))).toBeVisible();
    }
    guards.assertNoRuntimeErrors();
  });

  test('T3-07 (F2 x F3): Orbiting 180 degrees via drag and zooming preserves non-blank canvas with distinct pixels', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    const anteriorPng = await captureCanvasPng(page);
    await orbitCanvas(page, 380, 0, 18);
    await zoomCanvas(page, -240, 3);
    await assertCanvasNonEmpty(page);
    const rotatedPng = await captureCanvasPng(page);
    expect(await diffPngRatio(page, anteriorPng, rotatedPng)).toBeGreaterThan(0.03);
    guards.assertNoRuntimeErrors();
  });

  test('T3-08 (F2 x F4): Zoomed-in hover and click updates canvas highlight pixels and opens inspector', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await zoomCanvas(page, -250, 3);
    const { structure } = await findClickableStructure(page, { system: 'muscle' });
    const beforePng = await captureCanvasPng(page);
    await hoverStructureOnCanvas(page, structure.id);
    await clickStructureOnCanvas(page, structure.id);
    const afterPng = await captureCanvasPng(page);
    expect(await diffPngRatio(page, beforePng, afterPng)).toBeGreaterThan(0.001);
    await assertInspectorMatchesStructure(page, structure);
    guards.assertNoRuntimeErrors();
  });

  test('T3-09 (F2 x F5): Selecting and clearing selection updates both 3D canvas highlight and inspector state', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    const { structure } = await findClickableStructure(page, { system: 'muscle' });
    await clickStructureOnCanvas(page, structure.id);
    await assertInspectorMatchesStructure(page, structure);
    const selectedPng = await captureCanvasPng(page);

    await page.locator(SELECTORS.clearSelectionBtn).click();
    await waitFrames(page, 3);
    await expect(page.locator(SELECTORS.inspectorEmpty)).toBeVisible();
    const clearedPng = await captureCanvasPng(page);
    expect(await diffPngRatio(page, selectedPng, clearedPng)).toBeGreaterThan(0.001);
    guards.assertNoRuntimeErrors();
  });

  test('T3-10 (F2 x F6): Translucent muscle opacity updates canvas pixels visibly over bones/vessels', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    const opaquePng = await captureCanvasPng(page);
    await setLayerOpacity(page, 'muscle', 0.25);
    const translucentPng = await captureCanvasPng(page);
    expect(await diffPngRatio(page, opaquePng, translucentPng)).toBeGreaterThan(0.01);
    await assertCanvasNonEmpty(page);
    guards.assertNoRuntimeErrors();
  });

  test('T3-11 (F2 x F7): Clicking a search item frames the structure inside canvas with non-empty pixels', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    const target = await resolveStructure(page, { names: ['Femur', 'Humerus'] });
    await page.locator(SELECTORS.searchInput).fill(target.latinName);
    await waitFrames(page, 2);
    await page.locator(SELECTORS.structureItem(target.id)).click();
    await waitFrames(page, 4);

    const box = await getCanvasBox(page);
    const proj = await projectStructure(page, target.id);
    expect(proj?.visible).toBe(true);
    expect(isPointInsideCanvas(box, proj!.x, proj!.y)).toBe(true);
    await assertCanvasNonEmpty(page);
    guards.assertNoRuntimeErrors();
  });

  test('T3-12 (F3 x F4): Dragging to posterior/lateral view, hovering, and real-clicking a posterior muscle', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await orbitCanvas(page, 420, 0, 20);
    const posterior = await findClickableStructure(
      page,
      { system: 'muscle', names: ['M. trapezius', 'M. gluteus maximus', 'M. latissimus dorsi'] },
      { tryFocus: true, tryBackView: true }
    );
    await hoverStructureOnCanvas(page, posterior.structure.id);
    await expect(page.locator(SELECTORS.hoverTooltip)).toBeVisible();
    await clickStructureOnCanvas(page, posterior.structure.id);
    await assertInspectorMatchesStructure(page, posterior.structure);
    guards.assertNoRuntimeErrors();
  });

  test('T3-13 (F3 x F5): Focus-selection moves camera closer while keeping inspector populated, then reset restores view', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    const initialDist = getCameraDistance(await getCameraState(page));
    const { structure } = await findClickableStructure(page, { system: 'muscle' });
    await clickStructureOnCanvas(page, structure.id);
    await page.locator(SELECTORS.focusSelectionBtn).click();
    await waitFrames(page, 4);
    const focusedDist = getCameraDistance(await getCameraState(page));
    expect(focusedDist).toBeLessThan(initialDist);
    await assertInspectorMatchesStructure(page, structure);

    await page.locator(SELECTORS.cameraResetBtn).click();
    await waitFrames(page, 4);
    expect(getCameraDistance(await getCameraState(page))).toBeGreaterThan(focusedDist);
    guards.assertNoRuntimeErrors();
  });

  test('T3-14 (F3 x F6): Trunk preset + hide muscle + posterior camera allows clicking posterior trunk bone', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await page.locator(SELECTORS.regionPreset('trunk')).click();
    await setLayerVisible(page, 'muscle', false);
    await page.locator(SELECTORS.cameraBackBtn).click();
    await waitFrames(page, 4);

    const postBone = await findClickableStructure(
      page,
      {
        region: 'trunk',
        system: 'bone',
        names: ['Vertebra', 'Columna vertebralis', 'Scapula', 'Costae', 'Costa'],
      },
      { tryFocus: true }
    );
    await clickStructureOnCanvas(page, postBone.structure.id);
    await assertInspectorMatchesStructure(page, postBone.structure);
    guards.assertNoRuntimeErrors();
  });

  test('T3-15 (F3 x F7): Search selection focuses lower limb, then head_neck preset moves target smoothly upward', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    const femur = await resolveStructure(page, { region: 'lower_limb', names: ['Femur'] });
    await page.locator(SELECTORS.searchInput).fill('Femur');
    await waitFrames(page, 2);
    await page.locator(SELECTORS.structureItem(femur.id)).click();
    await waitFrames(page, 4);
    const lowerCam = await getCameraState(page);

    await page.locator(SELECTORS.regionPreset('head_neck')).click();
    await waitFrames(page, 4);
    const headCam = await getCameraState(page);
    expect(headCam.target[1]).toBeGreaterThan(lowerCam.target[1]);
    guards.assertNoRuntimeErrors();
  });

  test('T3-16 (F4 x F5): Hover tooltip Latin/Turkish names match inspector names after clicking same structure', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    const { structure } = await findClickableStructure(page, { system: 'muscle' });
    await hoverStructureOnCanvas(page, structure.id);
    const tooltipText = normalizeMedicalName(
      (await page.locator(SELECTORS.hoverTooltip).textContent()) ?? ''
    );
    await clickStructureOnCanvas(page, structure.id);
    const latin = normalizeMedicalName(
      (await page.locator(SELECTORS.selectedLatinName).textContent()) ?? ''
    );
    const turkish = normalizeMedicalName(
      (await page.locator(SELECTORS.selectedTurkishName).textContent()) ?? ''
    );
    expect(tooltipText.includes(latin) || tooltipText.includes(turkish)).toBe(true);
    guards.assertNoRuntimeErrors();
  });

  test('T3-17 (F4 x F6): Multi-layer peel (muscle -> vessel -> bone) and show-all restoration', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    const pair = await findSameRayOccludedPair(page, { system: 'bone' }, 'muscle');

    await page.mouse.click(pair.projection.x, pair.projection.y);
    await waitFrames(page, 2);
    expect(await getSelectedStructureId(page)).toBe(pair.outer.id);

    await setLayerVisible(page, 'muscle', false);
    const vessel = await findClickableStructure(page, { system: 'vessel' });
    await clickStructureOnCanvas(page, vessel.structure.id);
    expect(await getSelectedStructureId(page)).toBe(vessel.structure.id);

    await setLayerVisible(page, 'vessel', false);
    await clickStructureOnCanvas(page, pair.inner.id);
    expect(await getSelectedStructureId(page)).toBe(pair.inner.id);

    await page.locator(SELECTORS.layerShowAll).click();
    await waitFrames(page, 3);
    expect((await getVisibleLayerIds(page)).sort()).toEqual(['bone', 'muscle', 'vessel']);
    guards.assertNoRuntimeErrors();
  });

  test('T3-18 (F4 x F7): Search aorta -> frame -> background deselect -> real-click aorta via raycast', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    const aorta = await resolveStructure(page, {
      system: 'vessel',
      names: ['Arcus aortae', 'Aorta'],
    });
    await page.locator(SELECTORS.searchInput).fill('Aorta');
    await waitFrames(page, 2);
    await page.locator(SELECTORS.structureItem(aorta.id)).click();
    await waitFrames(page, 4);

    const emptyPt = await findEmptyCanvasPoint(page);
    await page.mouse.click(emptyPt.x, emptyPt.y);
    await waitFrames(page, 2);
    expect(await getSelectedStructureId(page)).toBeNull();

    await setLayerVisible(page, 'muscle', false);
    await clickStructureOnCanvas(page, aorta.id);
    expect(await getSelectedStructureId(page)).toBe(aorta.id);
    await assertInspectorMatchesStructure(page, aorta);
    guards.assertNoRuntimeErrors();
  });

  test('T3-19 (F5 x F6): Inspect artery, hide veins, then hide vessels and click underlying bone to update inspector', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await setLayerVisible(page, 'muscle', false);
    const artery = await findClickableStructure(page, { system: 'vessel', vesselKind: 'artery' });
    await clickStructureOnCanvas(page, artery.structure.id);
    await assertInspectorMatchesStructure(page, artery.structure);

    await page.locator(SELECTORS.layerToggleVein).click();
    await waitFrames(page, 2);
    await assertInspectorMatchesStructure(page, artery.structure);

    await setLayerVisible(page, 'vessel', false);
    const bone = await findClickableStructure(page, { system: 'bone' });
    await clickStructureOnCanvas(page, bone.structure.id);
    await assertInspectorMatchesStructure(page, bone.structure);
    guards.assertNoRuntimeErrors();
  });

  test('T3-20 (F5 x F7): Sequential search selections update all inspector fields cleanly without stale data', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    const first = await resolveStructure(page, { names: ['brachii', 'brachialis', 'Humerus'] });
    const second = await resolveStructure(page, {
      names: ['tibialis', 'Tibia', 'femoralis', 'Femur'],
      excludeIds: [first.id],
    });

    const input = page.locator(SELECTORS.searchInput);
    await input.fill(first.latinName);
    await waitFrames(page, 2);
    await page.locator(SELECTORS.structureItem(first.id)).click();
    await waitFrames(page, 2);
    await assertInspectorMatchesStructure(page, first);

    await input.fill(second.latinName);
    await waitFrames(page, 2);
    await page.locator(SELECTORS.structureItem(second.id)).click();
    await waitFrames(page, 2);
    await assertInspectorMatchesStructure(page, second);
    guards.assertNoRuntimeErrors();
  });

  test('T3-21 (F6 x F7): Bone-only mode + search bone selection keeps only bone layer visible', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await setLayerVisible(page, 'muscle', false);
    await setLayerVisible(page, 'vessel', false);
    expect(await getVisibleLayerIds(page)).toEqual(['bone']);

    const bone = await resolveStructure(page, {
      system: 'bone',
      names: ['Clavicula', 'Humerus', 'Sternum'],
    });
    await page.locator(SELECTORS.searchInput).fill(bone.latinName);
    await waitFrames(page, 2);
    await page.locator(SELECTORS.structureItem(bone.id)).click();
    await waitFrames(page, 3);

    expect(await getVisibleLayerIds(page)).toEqual(['bone']);
    await assertInspectorMatchesStructure(page, bone);
    guards.assertNoRuntimeErrors();
  });

  test('T3-22 (F0 x F4/F6/F7): Full multi-step stress workflow preserves zero console/page/network errors', async ({
    page,
  }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await page.locator(SELECTORS.regionPreset('trunk')).click();
    await setLayerOpacity(page, 'muscle', 0.25);
    await setLayerVisible(page, 'muscle', false);
    const vessel = await findClickableStructure(page, { region: 'trunk', system: 'vessel' });
    await clickStructureOnCanvas(page, vessel.structure.id);
    await page.locator(SELECTORS.searchInput).fill('Femur');
    await waitFrames(page, 2);
    await page.locator(SELECTORS.searchInput).fill('');
    await page.locator(SELECTORS.layerShowAll).click();
    await page.locator(SELECTORS.cameraResetBtn).click();
    await waitFrames(page, 3);
    await assertCanvasNonEmpty(page);
    guards.assertNoRuntimeErrors();
  });
});
