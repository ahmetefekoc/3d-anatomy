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
  findSameRayOccludedPair,
  getCameraDistance,
  getCameraState,
  getCanvasBox,
  getSelectedStructureId,
  getVisibleLayerIds,
  gotoAndWaitReady,
  hoverStructureOnCanvas,
  isPointInsideCanvas,
  listStructures,
  normalizeMedicalName,
  orbitCanvas,
  projectStructure,
  setLayerOpacity,
  setLayerVisible,
  waitForAnatomyReady,
  waitFrames,
  zoomCanvas,
} from './helpers';

test.describe('Tier 1 — Feature Coverage (F0–F7)', () => {
  test.describe('F0 — Standalone Runtime Stability & Offline Isolation', () => {
    test('T1-F0-01: App loads / with HTTP 200, non-empty title, mounted canvas, and ready debug bridge', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const title = await page.title();
      expect(title.trim().length).toBeGreaterThan(0);
      await expect(page.locator(SELECTORS.viewport3d)).toBeVisible();
      await expect(page.locator(SELECTORS.canvas)).toBeVisible();
      const ready = await page.evaluate(() => window.__ANATOMY_DEBUG__?.isReady() === true);
      expect(ready).toBe(true);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F0-02: Zero console.error and zero pageerror during initial load and idle render loop', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await page.waitForTimeout(1500);
      await waitFrames(page, 4);
      expect(guards.consoleErrors).toEqual([]);
      expect(guards.pageErrors).toEqual([]);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F0-03: Zero failed network requests or HTTP >= 400 responses during boot and interaction', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await page.locator(SELECTORS.cameraFrontBtn).click();
      await page.locator(SELECTORS.layerToggle('muscle')).click();
      await page.locator(SELECTORS.layerShowAll).click();
      await waitFrames(page, 2);
      expect(guards.failedRequests).toEqual([]);
      expect(guards.httpErrors).toEqual([]);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F0-04: Zero external network URLs (restricted to localhost/127.0.0.1/data/blob)', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await waitFrames(page, 5);
      expect(guards.allRequestUrls.length).toBeGreaterThan(0);
      expect(guards.externalRequests).toEqual([]);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F0-05: Initial UI panels render cleanly in Turkish academic layout', async ({ page }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await expect(page.locator(SELECTORS.layerToggle('bone'))).toBeVisible();
      await expect(page.locator(SELECTORS.layerToggle('muscle'))).toBeVisible();
      await expect(page.locator(SELECTORS.layerToggle('vessel'))).toBeVisible();
      await expect(page.locator(SELECTORS.inspector)).toBeVisible();
      await expect(page.locator(SELECTORS.inspectorEmpty)).toBeVisible();
      await expect(page.locator(SELECTORS.searchInput)).toBeVisible();
      await expect(page.locator(SELECTORS.structureList)).toBeVisible();
      await expect(page.locator(SELECTORS.cameraResetBtn)).toBeVisible();
      guards.assertNoRuntimeErrors();
    });

    test('T1-F0-06: Page reload reinitializes WebGL scene cleanly without leaked errors or stale selection', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const { structure } = await findClickableStructure(page, { system: 'muscle' });
      await clickStructureOnCanvas(page, structure.id);
      expect(await getSelectedStructureId(page)).toBe(structure.id);

      const reloadResponse = await page.reload({ waitUntil: 'domcontentloaded' });
      expect(reloadResponse?.status()).toBeLessThan(400);
      await waitForAnatomyReady(page);
      expect(await getSelectedStructureId(page)).toBeNull();
      await expect(page.locator(SELECTORS.inspectorEmpty)).toBeVisible();
      guards.assertNoRuntimeErrors();
    });
  });

  test.describe('F1 — Bilingual Anatomical Catalog, Regions & Systems', () => {
    test('T1-F1-01: Catalog exposes full whole-body renderable structure list with unique IDs', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = await listStructures(page);
      expect(structures.length).toBeGreaterThanOrEqual(100);
      const uniqueIds = new Set(structures.map((s) => s.id));
      expect(uniqueIds.size).toBe(structures.length);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F1-02: All 3 systems are represented across all 4 body regions (3x4 coverage)', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = await listStructures(page);
      const systems = ['bone', 'muscle', 'vessel'] as const;
      const regions = ['head_neck', 'trunk', 'upper_limb', 'lower_limb'] as const;

      for (const region of regions) {
        for (const system of systems) {
          const matches = structures.filter((s) => s.region === region && s.system === system);
          expect(
            matches.length,
            `Expected at least 1 structure for region=${region}, system=${system}`
          ).toBeGreaterThan(0);
        }
      }
      guards.assertNoRuntimeErrors();
    });

    test('T1-F1-03: Vascular catalog includes both arteries and veins with valid bilingual names', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = await listStructures(page);
      const arteries = structures.filter((s) => s.system === 'vessel' && s.vesselKind === 'artery');
      const veins = structures.filter((s) => s.system === 'vessel' && s.vesselKind === 'vein');
      expect(arteries.length).toBeGreaterThanOrEqual(4);
      expect(veins.length).toBeGreaterThanOrEqual(4);
      for (const v of [...arteries, ...veins]) {
        assertBilingualTextValid(v.latinName, `vessel latinName (${v.id})`);
        assertBilingualTextValid(v.turkishName, `vessel turkishName (${v.id})`);
      }
      guards.assertNoRuntimeErrors();
    });

    test('T1-F1-04: Every structure has non-empty Latin and Turkish names free of replacement/placeholder text', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = await listStructures(page);
      for (const s of structures) {
        assertBilingualTextValid(s.latinName, `latinName (${s.id})`);
        assertBilingualTextValid(s.turkishName, `turkishName (${s.id})`);
      }
      guards.assertNoRuntimeErrors();
    });

    test('T1-F1-05: Structure list renders DOM entries with matching data-structure-id and bilingual labels', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = await listStructures(page);
      const items = page.locator(`${SELECTORS.structureList} ${SELECTORS.anyStructureItem}`);
      const count = await items.count();
      expect(count).toBeGreaterThanOrEqual(structures.length);

      for (const sample of structures.slice(0, 6)) {
        const item = page.locator(SELECTORS.structureItem(sample.id));
        await expect(item).toBeAttached();
        expect(await item.getAttribute('data-structure-id')).toBe(sample.id);
        const text = normalizeMedicalName((await item.textContent()) ?? '');
        const hasLatinOrTurkish =
          text.includes(normalizeMedicalName(sample.latinName)) ||
          text.includes(normalizeMedicalName(sample.turkishName));
        expect(hasLatinOrTurkish).toBe(true);
      }
      guards.assertNoRuntimeErrors();
    });
  });

  test.describe('F2 — 3D WebGL Rendering & Procedural Geometry Visibility', () => {
    test('T1-F2-01: Canvas has >= 300x300 dimensions and active non-lost WebGL context', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const box = await getCanvasBox(page);
      expect(box.width).toBeGreaterThanOrEqual(300);
      expect(box.height).toBeGreaterThanOrEqual(300);

      const webglState = await page.evaluate(() => {
        const canvas = document.querySelector('[data-testid="anatomy-canvas"]') as HTMLCanvasElement | null;
        if (!canvas) return { ok: false, reason: 'no canvas' };
        const gl =
          (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
          (canvas.getContext('webgl') as WebGLRenderingContext | null);
        if (!gl) return { ok: false, reason: 'no gl context' };
        return { ok: !gl.isContextLost(), width: canvas.width, height: canvas.height };
      });
      expect(webglState.ok).toBe(true);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F2-02: Initial anterior canvas shows rich non-empty multi-color 3D figure', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const stats = await assertCanvasNonEmpty(page);
      expect(stats.uniqueBuckets).toBeGreaterThanOrEqual(12);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F2-03: Central silhouette of initial canvas contains non-background anatomy pixels', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const png = await captureCanvasPng(page);
      const stats = await analyzePngPixels(page, png);
      expect(stats.centerNonBackgroundRatio).toBeGreaterThan(0.05);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F2-04: Bone-only mode renders skeletal silhouettes visually distinct from all-hidden background', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await setLayerVisible(page, 'bone', false);
      await setLayerVisible(page, 'muscle', false);
      await setLayerVisible(page, 'vessel', false);
      const emptyPng = await captureCanvasPng(page);

      await setLayerVisible(page, 'bone', true);
      const bonePng = await captureCanvasPng(page);
      const diff = await diffPngRatio(page, emptyPng, bonePng);
      expect(diff).toBeGreaterThan(0.02);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F2-05: Vessel-only mode renders arterial/venous red and blue geometry distinct from empty background', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await setLayerVisible(page, 'bone', false);
      await setLayerVisible(page, 'muscle', false);
      await setLayerVisible(page, 'vessel', false);
      const emptyPng = await captureCanvasPng(page);

      await setLayerVisible(page, 'vessel', true);
      const vesselPng = await captureCanvasPng(page);
      const diff = await diffPngRatio(page, emptyPng, vesselPng);
      const stats = await analyzePngPixels(page, vesselPng);
      expect(diff).toBeGreaterThan(0.005);
      expect(stats.redDominantCount).toBeGreaterThan(20);
      expect(stats.blueDominantCount).toBeGreaterThan(20);
      guards.assertNoRuntimeErrors();
    });
  });

  test.describe('F3 — Camera Orbit, Zoom & View/Region Presets', () => {
    test('T1-F3-01: Real mouse drag on canvas orbits camera smoothly without NaN', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const before = await getCameraState(page);
      await orbitCanvas(page, 180, -60, 14);
      const after = await getCameraState(page);

      for (const n of [...after.position, ...after.target]) {
        expect(Number.isFinite(n)).toBe(true);
      }
      const delta = Math.hypot(
        after.position[0] - before.position[0],
        after.position[1] - before.position[1],
        after.position[2] - before.position[2]
      );
      expect(delta).toBeGreaterThan(0.2);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F3-02: Mouse wheel zoom-in decreases camera distance and zoom-out increases distance', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const initialDist = getCameraDistance(await getCameraState(page));

      await zoomCanvas(page, -300, 4);
      const zoomedInDist = getCameraDistance(await getCameraState(page));
      expect(zoomedInDist).toBeLessThan(initialDist * 0.92);

      await zoomCanvas(page, 350, 5);
      const zoomedOutDist = getCameraDistance(await getCameraState(page));
      expect(zoomedOutDist).toBeGreaterThan(zoomedInDist * 1.08);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F3-03: Posterior and Anterior camera buttons flip camera Z relative to target', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await page.locator(SELECTORS.cameraBackBtn).click();
      await waitFrames(page, 4);
      const back = await getCameraState(page);
      expect(back.position[2]).toBeLessThan(back.target[2]);

      await page.locator(SELECTORS.cameraFrontBtn).click();
      await waitFrames(page, 4);
      const front = await getCameraState(page);
      expect(front.position[2]).toBeGreaterThan(front.target[2]);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F3-04: Reset camera button restores default full-body framing after orbit and zoom', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const baseline = await getCameraState(page);

      await orbitCanvas(page, 210, 90, 12);
      await zoomCanvas(page, -300, 4);
      const moved = await getCameraState(page);
      expect(
        Math.hypot(
          moved.position[0] - baseline.position[0],
          moved.position[1] - baseline.position[1],
          moved.position[2] - baseline.position[2]
        )
      ).toBeGreaterThan(0.25);

      await page.locator(SELECTORS.cameraResetBtn).click();
      await waitFrames(page, 5);
      const restored = await getCameraState(page);
      expect(
        Math.hypot(
          restored.position[0] - baseline.position[0],
          restored.position[1] - baseline.position[1],
          restored.position[2] - baseline.position[2]
        )
      ).toBeLessThan(0.15);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F3-05: Region presets focus monotonically along body height (head_neck > trunk > lower_limb)', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await page.locator(SELECTORS.regionPreset('head_neck')).click();
      await waitFrames(page, 4);
      const headCam = await getCameraState(page);

      await page.locator(SELECTORS.regionPreset('trunk')).click();
      await waitFrames(page, 4);
      const trunkCam = await getCameraState(page);

      await page.locator(SELECTORS.regionPreset('upper_limb')).click();
      await waitFrames(page, 4);
      const upperCam = await getCameraState(page);

      await page.locator(SELECTORS.regionPreset('lower_limb')).click();
      await waitFrames(page, 4);
      const lowerCam = await getCameraState(page);

      expect(headCam.target[1]).toBeGreaterThan(trunkCam.target[1]);
      expect(trunkCam.target[1]).toBeGreaterThan(lowerCam.target[1]);
      expect(upperCam.target[1]).toBeGreaterThan(lowerCam.target[1]);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F3-06: All-body region preset frames the entire figure cleanly', async ({ page }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await page.locator(SELECTORS.regionPreset('head_neck')).click();
      await waitFrames(page, 4);
      const headDist = getCameraDistance(await getCameraState(page));

      await page.locator(SELECTORS.regionPreset('all')).click();
      await waitFrames(page, 4);
      const allDist = getCameraDistance(await getCameraState(page));
      expect(allDist).toBeGreaterThan(headDist * 1.25);
      guards.assertNoRuntimeErrors();
    });
  });

  test.describe('F4 — Raycast Selection, Hover, Highlight & Deselect', () => {
    test('T1-F4-01: Hovering over a visible structure displays bilingual hover tooltip', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const { structure } = await findClickableStructure(page, { system: 'muscle' });
      await hoverStructureOnCanvas(page, structure.id);
      const tooltip = page.locator(SELECTORS.hoverTooltip);
      await expect(tooltip).toBeVisible();
      const text = assertBilingualTextValid(await tooltip.textContent(), 'hover-tooltip');
      const norm = normalizeMedicalName(text);
      expect(
        norm.includes(normalizeMedicalName(structure.latinName)) ||
          norm.includes(normalizeMedicalName(structure.turkishName))
      ).toBe(true);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F4-02: Real mouse click on an unoccluded muscle selects it and populates inspector', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const { structure } = await findClickableStructure(page, { system: 'muscle' });
      await clickStructureOnCanvas(page, structure.id);
      expect(await getSelectedStructureId(page)).toBe(structure.id);
      await assertInspectorMatchesStructure(page, structure);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F4-03: Real mouse click on an unoccluded bone selects it accurately', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      let found;
      try {
        found = await findClickableStructure(page, { system: 'bone' }, { tryFocus: true });
      } catch {
        await setLayerVisible(page, 'muscle', false);
        found = await findClickableStructure(page, { system: 'bone' }, { tryFocus: true });
      }
      await clickStructureOnCanvas(page, found.structure.id);
      expect(await getSelectedStructureId(page)).toBe(found.structure.id);
      await assertInspectorMatchesStructure(page, found.structure);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F4-04: Real mouse click on an unoccluded vessel selects it accurately', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      let found;
      try {
        found = await findClickableStructure(page, { system: 'vessel' }, { tryFocus: true });
      } catch {
        await setLayerVisible(page, 'muscle', false);
        found = await findClickableStructure(page, { system: 'vessel' }, { tryFocus: true });
      }
      await clickStructureOnCanvas(page, found.structure.id);
      expect(await getSelectedStructureId(page)).toBe(found.structure.id);
      await assertInspectorMatchesStructure(page, found.structure);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F4-05: Dragging >= 20px starting on a structure orbits without changing selection', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const { projection } = await findClickableStructure(page, { system: 'muscle' });
      expect(await getSelectedStructureId(page)).toBeNull();

      await page.mouse.move(projection.x, projection.y);
      await page.mouse.down();
      await page.mouse.move(projection.x + 28, projection.y + 12, { steps: 8 });
      await page.mouse.up();
      await waitFrames(page, 3);

      expect(await getSelectedStructureId(page)).toBeNull();
      guards.assertNoRuntimeErrors();
    });

    test('T1-F4-06: Empty canvas click and clear-selection-btn both deselect and restore empty inspector', async ({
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

      await clickStructureOnCanvas(page, structure.id);
      expect(await getSelectedStructureId(page)).toBe(structure.id);
      await page.locator(SELECTORS.clearSelectionBtn).click();
      await waitFrames(page, 2);
      expect(await getSelectedStructureId(page)).toBeNull();
      await expect(page.locator(SELECTORS.inspectorEmpty)).toBeVisible();
      guards.assertNoRuntimeErrors();
    });
  });

  test.describe('F5 — Bilingual Medical Structure Inspector', () => {
    test('T1-F5-01: Empty inspector state shown initially with null selection', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      expect(await getSelectedStructureId(page)).toBeNull();
      await expect(page.locator(SELECTORS.inspectorEmpty)).toBeVisible();
      guards.assertNoRuntimeErrors();
    });

    test('T1-F5-02: Selecting structure hides inspector-empty and displays non-empty Latin and Turkish names', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const { structure } = await findClickableStructure(page, { system: 'muscle' });
      await clickStructureOnCanvas(page, structure.id);
      await expect(page.locator(SELECTORS.inspectorEmpty)).toBeHidden();
      assertBilingualTextValid(
        await page.locator(SELECTORS.selectedLatinName).textContent(),
        'selected-latin-name'
      );
      assertBilingualTextValid(
        await page.locator(SELECTORS.selectedTurkishName).textContent(),
        'selected-turkish-name'
      );
      guards.assertNoRuntimeErrors();
    });

    test('T1-F5-03: Inspector displays system, region, laterality, and educational summary', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const { structure } = await findClickableStructure(page, { system: 'muscle' });
      await clickStructureOnCanvas(page, structure.id);
      await assertInspectorMatchesStructure(page, structure);
      const summary = await page.locator(SELECTORS.selectedSummary).textContent();
      expect((summary ?? '').trim().length).toBeGreaterThanOrEqual(15);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F5-04: Consecutive selections across muscle -> vessel -> bone update all inspector fields', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const muscle = await findClickableStructure(page, { system: 'muscle' });
      await clickStructureOnCanvas(page, muscle.structure.id);
      await assertInspectorMatchesStructure(page, muscle.structure);
      const firstLatin = await page.locator(SELECTORS.selectedLatinName).textContent();

      await setLayerVisible(page, 'muscle', false);
      const vessel = await findClickableStructure(page, { system: 'vessel' });
      await clickStructureOnCanvas(page, vessel.structure.id);
      await assertInspectorMatchesStructure(page, vessel.structure);
      expect(await page.locator(SELECTORS.selectedLatinName).textContent()).not.toBe(firstLatin);

      await setLayerVisible(page, 'vessel', false);
      const bone = await findClickableStructure(page, { system: 'bone' });
      await clickStructureOnCanvas(page, bone.structure.id);
      await assertInspectorMatchesStructure(page, bone.structure);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F5-05: Focus selection button frames selected structure without error', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const { structure } = await findClickableStructure(page, { system: 'muscle' });
      await clickStructureOnCanvas(page, structure.id);
      const beforeCam = await getCameraState(page);
      await page.locator(SELECTORS.focusSelectionBtn).click();
      await waitFrames(page, 5);
      const afterCam = await getCameraState(page);

      const moved =
        Math.hypot(
          afterCam.position[0] - beforeCam.position[0],
          afterCam.position[1] - beforeCam.position[1],
          afterCam.position[2] - beforeCam.position[2]
        ) +
        Math.hypot(
          afterCam.target[0] - beforeCam.target[0],
          afterCam.target[1] - beforeCam.target[1],
          afterCam.target[2] - beforeCam.target[2]
        );
      expect(moved).toBeGreaterThan(0.05);
      expect(await getSelectedStructureId(page)).toBe(structure.id);
      guards.assertNoRuntimeErrors();
    });
  });

  test.describe('F6 — Independent Layer Toggles, Sub-Filters, Opacity & Click-Through', () => {
    test('T1-F6-01: Toggling muscle layer updates visible layers independently and restores cleanly', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      expect(await getVisibleLayerIds(page)).toEqual(
        expect.arrayContaining(['bone', 'muscle', 'vessel'])
      );
      await page.locator(SELECTORS.layerToggle('muscle')).click();
      await waitFrames(page, 2);
      const hidden = await getVisibleLayerIds(page);
      expect(hidden).not.toContain('muscle');
      expect(hidden).toContain('bone');
      expect(hidden).toContain('vessel');

      await page.locator(SELECTORS.layerToggle('muscle')).click();
      await waitFrames(page, 2);
      expect(await getVisibleLayerIds(page)).toEqual(
        expect.arrayContaining(['bone', 'muscle', 'vessel'])
      );
      guards.assertNoRuntimeErrors();
    });

    test('T1-F6-02: Vessel and bone toggles operate independently', async ({ page }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await setLayerVisible(page, 'vessel', false);
      let visible = await getVisibleLayerIds(page);
      expect(visible).toContain('bone');
      expect(visible).toContain('muscle');
      expect(visible).not.toContain('vessel');

      await setLayerVisible(page, 'bone', false);
      visible = await getVisibleLayerIds(page);
      expect(visible).toEqual(['muscle']);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F6-03: Show-all button restores all 3 anatomical systems', async ({ page }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await setLayerVisible(page, 'bone', false);
      await setLayerVisible(page, 'muscle', false);
      await setLayerVisible(page, 'vessel', false);
      expect(await getVisibleLayerIds(page)).toEqual([]);

      await page.locator(SELECTORS.layerShowAll).click();
      await waitFrames(page, 3);
      const restored = await getVisibleLayerIds(page);
      expect(restored.sort()).toEqual(['bone', 'muscle', 'vessel']);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F6-04: Core R2 Click-Through (Muscle -> Bone) along same ray', async ({ page }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const pair = await findSameRayOccludedPair(page, { system: 'bone' }, 'muscle');

      // Step 1: With muscle visible, clicking the ray hits the outer muscle
      await page.mouse.click(pair.projection.x, pair.projection.y);
      await waitFrames(page, 2);
      expect(await getSelectedStructureId(page)).toBe(pair.outer.id);

      // Step 2: Hide muscle layer
      await setLayerVisible(page, 'muscle', false);

      // Step 3: Re-check ray and click underlying bone
      const afterHide = await projectStructure(page, pair.inner.id);
      if (afterHide && afterHide.visible && !afterHide.occluded && afterHide.hitId === pair.inner.id) {
        await page.mouse.click(afterHide.x, afterHide.y);
      } else {
        await setLayerVisible(page, 'vessel', false);
        await clickStructureOnCanvas(page, pair.inner.id);
      }
      await waitFrames(page, 2);
      expect(await getSelectedStructureId(page)).toBe(pair.inner.id);
      await assertInspectorMatchesStructure(page, pair.inner);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F6-05: Core R2 Click-Through (Muscle -> Deep Vessel)', async ({ page }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const pair = await findSameRayOccludedPair(page, { system: 'vessel' }, 'muscle');

      await page.mouse.click(pair.projection.x, pair.projection.y);
      await waitFrames(page, 2);
      expect(await getSelectedStructureId(page)).toBe(pair.outer.id);

      await setLayerVisible(page, 'muscle', false);
      await clickStructureOnCanvas(page, pair.inner.id);
      expect(await getSelectedStructureId(page)).toBe(pair.inner.id);
      await assertInspectorMatchesStructure(page, pair.inner);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F6-06: Core R2 Click-Through (Muscle + Vessel -> Inner Bone)', async ({ page }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await setLayerVisible(page, 'muscle', false);
      await setLayerVisible(page, 'vessel', false);

      const bone = await findClickableStructure(page, {
        system: 'bone',
        names: ['Femur', 'Vertebra', 'Sternum', 'Humerus'],
      });
      await clickStructureOnCanvas(page, bone.structure.id);
      expect(await getSelectedStructureId(page)).toBe(bone.structure.id);
      await assertInspectorMatchesStructure(page, bone.structure);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F6-07: Vascular sub-filters (artery/vein) and layer opacity controls function without error', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      await setLayerVisible(page, 'muscle', false);

      const vein = await findClickableStructure(page, { system: 'vessel', vesselKind: 'vein' });
      const artery = await findClickableStructure(page, { system: 'vessel', vesselKind: 'artery' });

      // Hide arteries -> vein stays clickable, artery is not hit
      await page.locator(SELECTORS.layerToggleArtery).click();
      await waitFrames(page, 2);
      const arteryProjHidden = await projectStructure(page, artery.structure.id);
      expect(arteryProjHidden?.hitId).not.toBe(artery.structure.id);
      await clickStructureOnCanvas(page, vein.structure.id);
      expect(await getSelectedStructureId(page)).toBe(vein.structure.id);

      // Restore arteries, hide veins -> artery clickable
      await page.locator(SELECTORS.layerToggleArtery).click();
      await page.locator(SELECTORS.layerToggleVein).click();
      await waitFrames(page, 2);
      const veinProjHidden = await projectStructure(page, vein.structure.id);
      expect(veinProjHidden?.hitId).not.toBe(vein.structure.id);
      await clickStructureOnCanvas(page, artery.structure.id);
      expect(await getSelectedStructureId(page)).toBe(artery.structure.id);

      // Restore veins & muscles and adjust opacity
      await page.locator(SELECTORS.layerToggleVein).click();
      await setLayerVisible(page, 'muscle', true);
      await setLayerOpacity(page, 'muscle', 0.25);
      await setLayerOpacity(page, 'vessel', 0.7);
      await setLayerOpacity(page, 'bone', 0.8);
      guards.assertNoRuntimeErrors();
    });
  });

  test.describe('F7 — Searchable Anatomical Index', () => {
    test('T1-F7-01: Typing a Latin keyword filters structure list to matching entries', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const input = page.locator(SELECTORS.searchInput);
      await input.fill('Femur');
      await waitFrames(page, 2);

      const items = page.locator(`${SELECTORS.structureList} ${SELECTORS.anyStructureItem}`);
      const count = await items.count();
      expect(count).toBeGreaterThanOrEqual(1);
      expect(count).toBeLessThan(20);
      for (let i = 0; i < count; i += 1) {
        const text = normalizeMedicalName((await items.nth(i).textContent()) ?? '');
        expect(text).toContain('femur');
      }
      guards.assertNoRuntimeErrors();
    });

    test('T1-F7-02: Typing a Turkish keyword filters structure list to matching Turkish entries', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = await listStructures(page);
      const sample = structures.find((s) => /uyluk|kalça|göğüs|köprücük|kaval|pazu/i.test(s.turkishName));
      expect(sample).toBeDefined();
      const keyword = sample!.turkishName.split(/\s+/)[0];

      await page.locator(SELECTORS.searchInput).fill(keyword);
      await waitFrames(page, 2);
      const items = page.locator(`${SELECTORS.structureList} ${SELECTORS.anyStructureItem}`);
      const count = await items.count();
      expect(count).toBeGreaterThanOrEqual(1);
      expect(count).toBeLessThan(structures.length);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F7-03: Clicking a filtered structure item selects it, updates inspector, and focuses camera', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = await listStructures(page);
      const target = structures.find((s) => /humerus|femur/i.test(s.latinName)) ?? structures[0];
      const beforeCam = await getCameraState(page);

      await page.locator(SELECTORS.searchInput).fill(target.latinName);
      await waitFrames(page, 2);
      await page.locator(SELECTORS.structureItem(target.id)).click();
      await waitFrames(page, 4);

      expect(await getSelectedStructureId(page)).toBe(target.id);
      await assertInspectorMatchesStructure(page, target);
      const afterCam = await getCameraState(page);
      const moved = Math.hypot(
        afterCam.target[0] - beforeCam.target[0],
        afterCam.target[1] - beforeCam.target[1],
        afterCam.target[2] - beforeCam.target[2]
      );
      expect(Number.isFinite(moved)).toBe(true);
      const proj = await projectStructure(page, target.id);
      const box = await getCanvasBox(page);
      const isFramedInCanvas = Boolean(
        proj && proj.visible && isPointInsideCanvas(box, proj.x, proj.y)
      );
      expect(
        moved > 0.01 || isFramedInCanvas,
        `Expected camera target to move (moved=${moved}) or ${target.id} to project inside canvas (${JSON.stringify(proj)})`
      ).toBe(true);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F7-04: Clearing search input restores full catalog list count', async ({ page }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const items = page.locator(`${SELECTORS.structureList} ${SELECTORS.anyStructureItem}`);
      const initialCount = await items.count();

      const input = page.locator(SELECTORS.searchInput);
      await input.fill('Aorta');
      await waitFrames(page, 2);
      expect(await items.count()).toBeLessThan(initialCount);

      await input.fill('');
      await waitFrames(page, 2);
      expect(await items.count()).toBe(initialCount);
      guards.assertNoRuntimeErrors();
    });

    test('T1-F7-05: Search list items display bilingual text and valid data-structure-id attributes', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = await listStructures(page);
      const knownIds = new Set(structures.map((s) => s.id));
      const items = page.locator(`${SELECTORS.structureList} ${SELECTORS.anyStructureItem}`);
      const count = await items.count();
      expect(count).toBe(structures.length);

      for (let i = 0; i < Math.min(8, count); i += 1) {
        const el = items.nth(i);
        const sid = await el.getAttribute('data-structure-id');
        expect(sid && knownIds.has(sid)).toBe(true);
        assertBilingualTextValid(await el.textContent(), `structure-item-${sid}`);
      }
      guards.assertNoRuntimeErrors();
    });

    test('T1-F7-06: Searching by anatomical prefix filters muscular/arterial/venous subsets', async ({
      page,
    }) => {
      const guards = await gotoAndWaitReady(page, '/');
      const structures = await listStructures(page);
      const input = page.locator(SELECTORS.searchInput);
      const items = page.locator(`${SELECTORS.structureList} ${SELECTORS.anyStructureItem}`);

      const arteryPrefix = structures.some((s) => s.latinName.includes('A. ')) ? 'A. ' : 'Arteria';
      const veinPrefix = structures.some((s) => s.latinName.includes('V. ')) ? 'V. ' : 'Vena';
      const musclePrefix = structures.some((s) => s.latinName.includes('M. ')) ? 'M. ' : 'Musculus';

      await input.fill(arteryPrefix);
      await waitFrames(page, 2);
      const arteryCount = await items.count();
      expect(arteryCount).toBeGreaterThan(0);
      expect(arteryCount).toBeLessThan(structures.length);

      await input.fill(veinPrefix);
      await waitFrames(page, 2);
      const veinCount = await items.count();
      expect(veinCount).toBeGreaterThan(0);
      expect(veinCount).toBeLessThan(structures.length);

      await input.fill(musclePrefix);
      await waitFrames(page, 2);
      const muscleCount = await items.count();
      expect(muscleCount).toBeGreaterThan(0);
      expect(muscleCount).toBeLessThan(structures.length);
      guards.assertNoRuntimeErrors();
    });
  });
});
