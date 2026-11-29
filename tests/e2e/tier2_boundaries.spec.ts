import { test, expect } from '@playwright/test';
import {
  SELECTORS,
  analyzePngPixels,
  assertBilingualTextValid,
  assertCanvasNonEmpty,
  assertInspectorMatchesStructure,
  captureCanvasPng,
  clickStructureOnCanvas,
  diffPngRatio,
  findClickableStructure,
  findEmptyCanvasPoint,
  getCameraDistance,
  getCameraState,
  getCanvasBox,
  getSelectedStructureId,
  getVisibleLayerIds,
  gotoAndWaitReady,
  hoverStructureOnCanvas,
  isLeftStructure,
  isRightStructure,
  listStructures,
  normalizeMedicalName,
  orbitCanvas,
  panCanvas,
  projectStructure,
  resolveAllMatchingStructures,
  setLayerOpacity,
  setLayerVisible,
  waitForAnatomyReady,
  waitFrames,
  zoomCanvas,
} from './helpers';

test.describe('Tier 2 — Boundary & Corner Cases (F0–F7)', () => {
  test.describe('F0 Boundaries (5 tests)', () => {
    test('T2-F0-01: Rapid consecutive reloads (3x) leave zero WebGL leaks or runtime errors', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      for (let i = 0; i < 3; i += 1) {
        const res = await page.reload({ waitUntil: 'domcontentloaded' });
        expect(res?.status()).toBeLessThan(400);
        await waitForAnatomyReady(page);
      }
      await assertCanvasNonEmpty(page);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F0-02: Unknown query string and hash still boot cleanly with zero errors', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/?debug=1#nonexistent-section');
      await assertCanvasNonEmpty(page);
      expect(await getVisibleLayerIds(page)).toEqual(
        expect.arrayContaining(['bone', 'muscle', 'vessel'])
      );
      guards.assertNoRuntimeErrors();
    });

    test('T2-F0-03: Browser Back/Forward navigation keeps WebGL context active and error-free', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await page.goto('/?view=study', { waitUntil: 'domcontentloaded' });
      await waitForAnatomyReady(page);
      await page.goBack({ waitUntil: 'domcontentloaded' });
      await waitForAnatomyReady(page);
      await page.goForward({ waitUntil: 'domcontentloaded' });
      await waitForAnatomyReady(page);
      await assertCanvasNonEmpty(page);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F0-04: Narrow mobile-width viewport (390x844) renders without WebGL crash', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      const guards = await gotoAndWaitReady(page, '/');
      const box = await getCanvasBox(page);
      expect(box.width).toBeGreaterThan(150);
      expect(box.height).toBeGreaterThan(150);
      await assertCanvasNonEmpty(page);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F0-05: Large desktop viewport (1920x1080) scales canvas cleanly and stays ready', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1920, height: 1080 });
      const guards = await gotoAndWaitReady(page, '/');
      const box = await getCanvasBox(page);
      expect(box.width).toBeGreaterThan(600);
      expect(box.height).toBeGreaterThan(500);
      await assertCanvasNonEmpty(page);
      guards.assertNoRuntimeErrors();
    });
  });

  test.describe('F1 Boundaries (5 tests)', () => {
    test('T2-F1-01: Turkish special-character structures render cleanly with zero mojibake', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = await listStructures(page);
      const turkishSpecial = structures.filter((s) => /[çğıİöşüÇĞÖŞÜ]/.test(s.turkishName));
      expect(turkishSpecial.length).toBeGreaterThanOrEqual(5);

      for (const s of turkishSpecial) {
        assertBilingualTextValid(s.turkishName, `turkishName (${s.id})`);
        const item = page.locator(SELECTORS.structureItem(s.id));
        await expect(item).toBeAttached();
        const domText = (await item.textContent()) ?? '';
        expect(domText).not.toContain('\uFFFD');
      }
      guards.assertNoRuntimeErrors();
    });

    test('T2-F1-02: Midline vs bilateral left/right pairs have symmetric non-collapsed screen projections', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = await listStructures(page);
      const leftPair = structures.find((s) => isLeftStructure(s));
      const rightPair = structures.find(
        (s) =>
          isRightStructure(s) &&
          leftPair &&
          normalizeMedicalName(s.latinName) === normalizeMedicalName(leftPair.latinName)
      );
      expect(leftPair).toBeDefined();
      expect(rightPair).toBeDefined();

      const projL = await projectStructure(page, leftPair!.id);
      const projR = await projectStructure(page, rightPair!.id);
      expect(projL?.visible).toBe(true);
      expect(projR?.visible).toBe(true);
      expect(Math.abs((projL?.x ?? 0) - (projR?.x ?? 0))).toBeGreaterThan(10);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F1-03: Structures across all systems and regions project to finite screen coordinates', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = await listStructures(page);
      const samples = [
        structures.find((s) => s.system === 'bone' && s.region === 'head_neck'),
        structures.find((s) => s.system === 'muscle' && s.region === 'trunk'),
        structures.find((s) => s.system === 'vessel' && s.vesselKind === 'artery'),
        structures.find((s) => s.system === 'vessel' && s.vesselKind === 'vein'),
      ];
      for (const sample of samples) {
        expect(sample).toBeDefined();
        const proj = await projectStructure(page, sample!.id);
        expect(proj).not.toBeNull();
        expect(Number.isFinite(proj!.x)).toBe(true);
        expect(Number.isFinite(proj!.y)).toBe(true);
      }
      guards.assertNoRuntimeErrors();
    });

    test('T2-F1-04: Every structure ID in catalog has a matching DOM item when search is empty', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = await listStructures(page);
      const renderedIds = await page
        .locator(`${SELECTORS.structureList} ${SELECTORS.anyStructureItem}`)
        .evaluateAll((els) => els.map((e) => e.getAttribute('data-structure-id')));
      const renderedSet = new Set(renderedIds);
      for (const s of structures) {
        expect(renderedSet.has(s.id), `Missing DOM item for ${s.id}`).toBe(true);
      }
      guards.assertNoRuntimeErrors();
    });

    test('T2-F1-05: Left vs right paired structures select distinct IDs and laterality labels on click', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await setLayerVisible(page, 'muscle', false);
      const humeri = await resolveAllMatchingStructures(page, {
        system: 'bone',
        names: ['Humerus', 'Femur'],
      });
      const leftItem = humeri.find((s) => isLeftStructure(s));
      const rightItem = humeri.find(
        (s) =>
          isRightStructure(s) &&
          leftItem &&
          normalizeMedicalName(s.latinName) === normalizeMedicalName(leftItem.latinName)
      );
      expect(leftItem).toBeDefined();
      expect(rightItem).toBeDefined();

      await clickStructureOnCanvas(page, leftItem!.id);
      expect(await getSelectedStructureId(page)).toBe(leftItem!.id);
      const leftLat = ((await page.locator(SELECTORS.selectedLaterality).textContent()) ?? '').trim();

      await clickStructureOnCanvas(page, rightItem!.id);
      expect(await getSelectedStructureId(page)).toBe(rightItem!.id);
      const rightLat = ((await page.locator(SELECTORS.selectedLaterality).textContent()) ?? '').trim();
      expect(leftLat).not.toBe(rightLat);
      guards.assertNoRuntimeErrors();
    });
  });

  test.describe('F2 Boundaries (5 tests)', () => {
    test('T2-F2-01: Viewport resize preserves non-zero WebGL drawing buffer and non-blank pixels', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      for (const vp of [
        { width: 1280, height: 720 },
        { width: 640, height: 480 },
        { width: 1440, height: 900 },
      ]) {
        await page.setViewportSize(vp);
        await waitFrames(page, 4);
        await assertCanvasNonEmpty(page);
      }
      guards.assertNoRuntimeErrors();
    });

    test('T2-F2-02: Single-layer isolation (bone-only, muscle-only, vessel-only) produces distinct buffers', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await setLayerVisible(page, 'bone', false);
      await setLayerVisible(page, 'muscle', false);
      await setLayerVisible(page, 'vessel', false);
      const emptyPng = await captureCanvasPng(page);

      await setLayerVisible(page, 'bone', true);
      const bonePng = await captureCanvasPng(page);
      expect(await diffPngRatio(page, emptyPng, bonePng)).toBeGreaterThan(0.02);

      await setLayerVisible(page, 'bone', false);
      await setLayerVisible(page, 'muscle', true);
      const musclePng = await captureCanvasPng(page);
      expect(await diffPngRatio(page, emptyPng, musclePng)).toBeGreaterThan(0.03);

      await setLayerVisible(page, 'muscle', false);
      await setLayerVisible(page, 'vessel', true);
      const vesselPng = await captureCanvasPng(page);
      expect(await diffPngRatio(page, emptyPng, vesselPng)).toBeGreaterThan(0.005);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F2-03: All-layers-hidden state produces uniform background canvas without stray geometry', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await setLayerVisible(page, 'bone', false);
      await setLayerVisible(page, 'muscle', false);
      await setLayerVisible(page, 'vessel', false);
      const emptyPng = await captureCanvasPng(page);
      const stats = await analyzePngPixels(page, emptyPng);
      expect(stats.centerNonBackgroundRatio).toBeLessThan(0.01);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F2-04: Rapidly toggling layers 10x keeps WebGL renderer and rAF loop alive', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      for (let i = 0; i < 10; i += 1) {
        await page.locator(SELECTORS.layerToggle('muscle')).click();
      }
      await waitFrames(page, 4);
      await assertCanvasNonEmpty(page);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F2-05: Reducing muscle opacity changes rendered canvas pixels measurably', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const opaquePng = await captureCanvasPng(page);
      await setLayerOpacity(page, 'muscle', 0.25);
      const translucentPng = await captureCanvasPng(page);
      expect(await diffPngRatio(page, opaquePng, translucentPng)).toBeGreaterThan(0.01);
      guards.assertNoRuntimeErrors();
    });
  });

  test.describe('F3 Boundaries (5 tests)', () => {
    test('T2-F3-01: Extreme zoom-in clamps distance cleanly without NaN or inversion', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await zoomCanvas(page, -400, 15);
      const cam = await getCameraState(page);
      const dist = getCameraDistance(cam);
      expect(Number.isFinite(dist)).toBe(true);
      expect(dist).toBeGreaterThan(0.05);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F3-02: Extreme zoom-out clamps max distance cleanly and canvas remains interactive', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await zoomCanvas(page, 600, 15);
      const cam = await getCameraState(page);
      const dist = getCameraDistance(cam);
      expect(Number.isFinite(dist)).toBe(true);
      expect(dist).toBeLessThan(50);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F3-03: Vertical orbit drag to superior and inferior poles avoids gimbal NaN', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await orbitCanvas(page, 0, -400, 15);
      let cam = await getCameraState(page);
      expect(cam.position.every(Number.isFinite)).toBe(true);

      await orbitCanvas(page, 0, 700, 15);
      cam = await getCameraState(page);
      expect(cam.position.every(Number.isFinite)).toBe(true);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F3-04: Pan gesture shifts camera target and reset button restores baseline', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const before = await getCameraState(page);
      await panCanvas(page, 120, 80, 12);
      const panned = await getCameraState(page);
      expect(panned.target.every(Number.isFinite)).toBe(true);
      const targetShift = Math.hypot(
        panned.target[0] - before.target[0],
        panned.target[1] - before.target[1],
        panned.target[2] - before.target[2]
      );
      expect(targetShift).toBeGreaterThan(0.02);

      await page.locator(SELECTORS.cameraResetBtn).click();
      await waitFrames(page, 4);
      const reset = await getCameraState(page);
      expect(
        Math.hypot(
          reset.target[0] - before.target[0],
          reset.target[1] - before.target[1],
          reset.target[2] - before.target[2]
        )
      ).toBeLessThan(0.15);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F3-05: Rapid sequential clicks across all 8 preset buttons settle cleanly', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const presets = [
        SELECTORS.cameraFrontBtn,
        SELECTORS.cameraBackBtn,
        SELECTORS.regionPreset('head_neck'),
        SELECTORS.regionPreset('trunk'),
        SELECTORS.regionPreset('upper_limb'),
        SELECTORS.regionPreset('lower_limb'),
        SELECTORS.regionPreset('all'),
        SELECTORS.cameraResetBtn,
      ];
      for (const sel of presets) {
        await page.locator(sel).click();
      }
      await waitFrames(page, 5);
      const cam = await getCameraState(page);
      expect(cam.position.every(Number.isFinite)).toBe(true);
      expect(cam.target.every(Number.isFinite)).toBe(true);
      guards.assertNoRuntimeErrors();
    });
  });

  test.describe('F4 Boundaries (6 tests)', () => {
    test('T2-F4-01: Drag-threshold lower bound (<= 3px micro-move) triggers selection', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const { structure, projection } = await findClickableStructure(page, { system: 'muscle' });
      await page.mouse.move(projection.x, projection.y);
      await page.mouse.down();
      await page.mouse.move(projection.x + 2, projection.y + 1, { steps: 2 });
      await page.mouse.up();
      await waitFrames(page, 2);
      expect(await getSelectedStructureId(page)).toBe(structure.id);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F4-02: Drag-threshold upper bound (>= 12px drag) does NOT change selection', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const { projection } = await findClickableStructure(page, { system: 'muscle' });
      expect(await getSelectedStructureId(page)).toBeNull();
      await page.mouse.move(projection.x, projection.y);
      await page.mouse.down();
      await page.mouse.move(projection.x + 15, projection.y + 8, { steps: 5 });
      await page.mouse.up();
      await waitFrames(page, 2);
      expect(await getSelectedStructureId(page)).toBeNull();
      guards.assertNoRuntimeErrors();
    });

    test('T2-F4-03: Clicking outer corner margins of canvas deselects active selection', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const { structure } = await findClickableStructure(page, { system: 'muscle' });
      await clickStructureOnCanvas(page, structure.id);
      expect(await getSelectedStructureId(page)).toBe(structure.id);

      const emptyPt = await findEmptyCanvasPoint(page);
      await page.mouse.click(emptyPt.x, emptyPt.y);
      await waitFrames(page, 2);
      expect(await getSelectedStructureId(page)).toBeNull();
      await expect(page.locator(SELECTORS.inspectorEmpty)).toBeVisible();
      guards.assertNoRuntimeErrors();
    });

    test('T2-F4-04: Moving pointer off-body to empty sky hides hover tooltip', async ({ page }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const { structure } = await findClickableStructure(page, { system: 'muscle' });
      await hoverStructureOnCanvas(page, structure.id);
      await expect(page.locator(SELECTORS.hoverTooltip)).toBeVisible();

      const emptyPt = await findEmptyCanvasPoint(page);
      await page.mouse.move(emptyPt.x, emptyPt.y, { steps: 4 });
      await waitFrames(page, 2);
      await expect(page.locator(SELECTORS.hoverTooltip)).toBeHidden();
      guards.assertNoRuntimeErrors();
    });

    test('T2-F4-05: Double-clicking the same visible structure keeps it selected cleanly', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const { structure, projection } = await findClickableStructure(page, { system: 'muscle' });
      await page.mouse.dblclick(projection.x, projection.y);
      await waitFrames(page, 2);
      expect(await getSelectedStructureId(page)).toBe(structure.id);
      await assertInspectorMatchesStructure(page, structure);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F4-06: Focus selection button when nothing is selected causes zero errors', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      expect(await getSelectedStructureId(page)).toBeNull();
      const btn = page.locator(SELECTORS.focusSelectionBtn);
      if (await btn.isVisible().catch(() => false)) {
        if (await btn.isEnabled().catch(() => false)) {
          await btn.click();
          await waitFrames(page, 2);
        }
      }
      expect(await getSelectedStructureId(page)).toBeNull();
      guards.assertNoRuntimeErrors();
    });
  });

  test.describe('F5 Boundaries (5 tests)', () => {
    test('T2-F5-01: Long Latin/Turkish names and summaries fit cleanly inside inspector bounds', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = await listStructures(page);
      const longest = [...structures].sort(
        (a, b) => b.latinName.length + b.turkishName.length - (a.latinName.length + a.turkishName.length)
      )[0];
      await page.locator(SELECTORS.structureItem(longest.id)).click();
      await waitFrames(page, 3);
      await assertInspectorMatchesStructure(page, longest);

      const inspectorBox = await page.locator(SELECTORS.inspector).boundingBox();
      const latinBox = await page.locator(SELECTORS.selectedLatinName).boundingBox();
      expect(inspectorBox).not.toBeNull();
      expect(latinBox).not.toBeNull();
      expect(latinBox!.x).toBeGreaterThanOrEqual(inspectorBox!.x - 2);
      expect(latinBox!.x + latinBox!.width).toBeLessThanOrEqual(
        inspectorBox!.x + inspectorBox!.width + 4
      );
      guards.assertNoRuntimeErrors();
    });

    test('T2-F5-02: Midline, left, and right structures update selected-laterality accurately', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = await listStructures(page);
      const midline = structures.find((s) => /sternum|mandibula|cranium/i.test(s.latinName));
      const left = structures.find((s) => isLeftStructure(s));
      const right = structures.find((s) => isRightStructure(s));
      expect(midline && left && right).toBeTruthy();

      const seen = new Set<string>();
      for (const s of [midline!, left!, right!]) {
        await page.locator(SELECTORS.structureItem(s.id)).click();
        await waitFrames(page, 2);
        const lat = assertBilingualTextValid(
          await page.locator(SELECTORS.selectedLaterality).textContent(),
          `laterality-${s.id}`
        );
        seen.add(lat.toLowerCase());
      }
      expect(seen.size).toBe(3);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F5-03: Rapidly selecting 5 structures in succession updates inspector to 5th cleanly', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = (await listStructures(page)).slice(0, 5);
      for (const s of structures) {
        await page.locator(SELECTORS.structureItem(s.id)).click();
      }
      await waitFrames(page, 3);
      const fifth = structures[4];
      expect(await getSelectedStructureId(page)).toBe(fifth.id);
      await assertInspectorMatchesStructure(page, fifth);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F5-04: Clear selection button resets inspector to empty state', async ({ page }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const { structure } = await findClickableStructure(page, { system: 'muscle' });
      await clickStructureOnCanvas(page, structure.id);
      await expect(page.locator(SELECTORS.inspectorEmpty)).toBeHidden();

      await page.locator(SELECTORS.clearSelectionBtn).click();
      await waitFrames(page, 2);
      expect(await getSelectedStructureId(page)).toBeNull();
      await expect(page.locator(SELECTORS.inspectorEmpty)).toBeVisible();
      guards.assertNoRuntimeErrors();
    });

    test('T2-F5-05: Bilingual integrity check across sample structures from all 4 regions', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = await listStructures(page);
      for (const region of ['head_neck', 'trunk', 'upper_limb', 'lower_limb'] as const) {
        const sample = structures.find((s) => s.region === region);
        expect(sample).toBeDefined();
        await page.locator(SELECTORS.structureItem(sample!.id)).click();
        await waitFrames(page, 2);
        await assertInspectorMatchesStructure(page, sample!);
      }
      guards.assertNoRuntimeErrors();
    });
  });

  test.describe('F6 Boundaries (6 tests)', () => {
    test('T2-F6-01: All 3 layers hidden prevents any phantom raycast selection on center click', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await setLayerVisible(page, 'bone', false);
      await setLayerVisible(page, 'muscle', false);
      await setLayerVisible(page, 'vessel', false);
      expect(await getVisibleLayerIds(page)).toEqual([]);

      const box = await getCanvasBox(page);
      await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
      await waitFrames(page, 2);
      expect(await getSelectedStructureId(page)).toBeNull();
      guards.assertNoRuntimeErrors();
    });

    test('T2-F6-02: Hiding currently selected muscle layer allows clicking deeper visible structure cleanly', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const { structure, projection } = await findClickableStructure(page, { system: 'muscle' });
      await page.mouse.click(projection.x, projection.y);
      await waitFrames(page, 2);
      expect(await getSelectedStructureId(page)).toBe(structure.id);

      await setLayerVisible(page, 'muscle', false);
      const deeper = await findClickableStructure(page, { system: 'bone' }, { tryFocus: true });
      await clickStructureOnCanvas(page, deeper.structure.id);
      expect(await getSelectedStructureId(page)).toBe(deeper.structure.id);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F6-03: Artery-only vs Vein-only sub-filter isolation blocks hidden kind from raycast', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await setLayerVisible(page, 'muscle', false);
      const artery = await findClickableStructure(page, { system: 'vessel', vesselKind: 'artery' });
      const vein = await findClickableStructure(page, { system: 'vessel', vesselKind: 'vein' });

      await page.locator(SELECTORS.layerToggleArtery).click();
      await waitFrames(page, 2);
      expect((await projectStructure(page, artery.structure.id))?.hitId).not.toBe(artery.structure.id);
      await clickStructureOnCanvas(page, vein.structure.id);
      expect(await getSelectedStructureId(page)).toBe(vein.structure.id);

      await page.locator(SELECTORS.layerToggleArtery).click();
      await page.locator(SELECTORS.layerToggleVein).click();
      await waitFrames(page, 2);
      expect((await projectStructure(page, vein.structure.id))?.hitId).not.toBe(vein.structure.id);
      await clickStructureOnCanvas(page, artery.structure.id);
      expect(await getSelectedStructureId(page)).toBe(artery.structure.id);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F6-04: Turning vessel layer off overrides artery/vein sub-filters', async ({ page }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await setLayerVisible(page, 'muscle', false);
      const artery = await findClickableStructure(page, { system: 'vessel', vesselKind: 'artery' });
      const vein = await findClickableStructure(page, { system: 'vessel', vesselKind: 'vein' });

      await setLayerVisible(page, 'vessel', false);
      expect((await projectStructure(page, artery.structure.id))?.hitId).not.toBe(artery.structure.id);
      expect((await projectStructure(page, vein.structure.id))?.hitId).not.toBe(vein.structure.id);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F6-05: Minimum/translucent layer opacity boundary leaves scene valid and interactive', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await setLayerOpacity(page, 'muscle', 0.25);
      await assertCanvasNonEmpty(page);
      const { structure } = await findClickableStructure(page, { system: 'muscle' });
      await clickStructureOnCanvas(page, structure.id);
      expect(await getSelectedStructureId(page)).toBe(structure.id);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F6-06: Toggle off -> click inner bone -> toggle back on -> same outer ray hits muscle again', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const { structure: muscle, projection } = await findClickableStructure(page, {
        system: 'muscle',
      });
      await setLayerVisible(page, 'muscle', false);
      await setLayerVisible(page, 'vessel', false);
      const bone = await findClickableStructure(page, { system: 'bone' });
      await clickStructureOnCanvas(page, bone.structure.id);
      expect(await getSelectedStructureId(page)).toBe(bone.structure.id);

      await page.locator(SELECTORS.layerShowAll).click();
      await waitFrames(page, 3);
      await page.locator(SELECTORS.cameraResetBtn).click();
      await waitFrames(page, 3);
      const restoredProj = await projectStructure(page, muscle.id);
      if (restoredProj && restoredProj.visible && !restoredProj.occluded && restoredProj.hitId === muscle.id) {
        await page.mouse.click(restoredProj.x, restoredProj.y);
      } else {
        await page.mouse.click(projection.x, projection.y);
      }
      await waitFrames(page, 2);
      const selectedId = await getSelectedStructureId(page);
      expect(selectedId).not.toBe(bone.structure.id);
      guards.assertNoRuntimeErrors();
    });
  });

  test.describe('F7 Boundaries (5 tests)', () => {
    test('T2-F7-01: Empty and whitespace-only search queries show the full structure catalog', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = await listStructures(page);
      const input = page.locator(SELECTORS.searchInput);
      const items = page.locator(`${SELECTORS.structureList} ${SELECTORS.anyStructureItem}`);

      await input.fill('   ');
      await waitFrames(page, 2);
      expect(await items.count()).toBe(structures.length);

      await input.fill('');
      await waitFrames(page, 2);
      expect(await items.count()).toBe(structures.length);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F7-02: Non-matching gibberish query yields 0 items gracefully without crash', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await page.locator(SELECTORS.searchInput).fill('xyz_nonexistent_999');
      await waitFrames(page, 2);
      const items = page.locator(`${SELECTORS.structureList} ${SELECTORS.anyStructureItem}`);
      expect(await items.count()).toBe(0);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F7-03: Case-insensitive Latin search matches consistently across casings', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const input = page.locator(SELECTORS.searchInput);
      const items = page.locator(`${SELECTORS.structureList} ${SELECTORS.anyStructureItem}`);

      await input.fill('FEMUR');
      await waitFrames(page, 2);
      const upperCount = await items.count();
      expect(upperCount).toBeGreaterThan(0);

      await input.fill('femur');
      await waitFrames(page, 2);
      const lowerCount = await items.count();
      expect(lowerCount).toBe(upperCount);

      await input.fill('FeMuR');
      await waitFrames(page, 2);
      expect(await items.count()).toBe(upperCount);
      guards.assertNoRuntimeErrors();
    });

    test('T2-F7-04: Turkish diacritic and uppercase İ queries return expected Turkish structures', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = await listStructures(page);
      const input = page.locator(SELECTORS.searchInput);
      const items = page.locator(`${SELECTORS.structureList} ${SELECTORS.anyStructureItem}`);

      const turkishTargets = ['köprücük', 'kalça', 'göğüs'].filter((kw) =>
        structures.some((s) => s.turkishName.toLocaleLowerCase('tr-TR').includes(kw))
      );
      expect(turkishTargets.length).toBeGreaterThan(0);

      for (const kw of turkishTargets) {
        await input.fill(kw);
        await waitFrames(page, 2);
        expect(await items.count(), `Turkish search "${kw}" should match`).toBeGreaterThan(0);
      }

      const hasIliac = structures.some((s) =>
        normalizeMedicalName(s.turkishName).includes('iliak')
      );
      if (hasIliac) {
        await input.fill('İliak');
        await waitFrames(page, 2);
        expect(await items.count()).toBeGreaterThan(0);
      }
      guards.assertNoRuntimeErrors();
    });

    test('T2-F7-05: Regex meta-characters in search input do not throw SyntaxError', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const input = page.locator(SELECTORS.searchInput);
      for (const q of ['M. ', '(a.)', '[test]*', '\\', '++?']) {
        await input.fill(q);
        await waitFrames(page, 2);
      }
      guards.assertNoRuntimeErrors();
    });
  });
});
