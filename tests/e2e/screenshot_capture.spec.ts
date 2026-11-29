import { test } from '@playwright/test';
import {
  SELECTORS,
  assertInspectorMatchesStructure,
  clickStructureOnCanvas,
  findClickableStructure,
  getScreenshotOutputDir,
  gotoAndWaitReady,
  orbitCanvas,
  setLayerVisible,
  waitFrames,
} from './helpers';

test.describe('M5 Visual Agent-as-Judge — Multi-Angle & Multi-Layer Screenshot Capture', () => {
  const outDir = getScreenshotOutputDir();

  test('SC-01: 01_full_body_anterior.png', async ({ page }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await page.locator(SELECTORS.cameraResetBtn).click();
    await waitFrames(page, 5);
    await page.screenshot({ path: `${outDir}/01_full_body_anterior.png` });
    guards.assertNoRuntimeErrors();
  });

  test('SC-02: 02_full_body_posterior.png', async ({ page }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await page.locator(SELECTORS.cameraBackBtn).click();
    await waitFrames(page, 5);
    await page.screenshot({ path: `${outDir}/02_full_body_posterior.png` });
    guards.assertNoRuntimeErrors();
  });

  test('SC-03: 03_full_body_oblique_lateral.png', async ({ page }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await orbitCanvas(page, 160, -25, 14);
    await waitFrames(page, 4);
    await page.screenshot({ path: `${outDir}/03_full_body_oblique_lateral.png` });
    guards.assertNoRuntimeErrors();
  });

  test('SC-04: 04_region_head_neck.png', async ({ page }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await page.locator(SELECTORS.regionPreset('head_neck')).click();
    await waitFrames(page, 5);
    await page.screenshot({ path: `${outDir}/04_region_head_neck.png` });
    guards.assertNoRuntimeErrors();
  });

  test('SC-05: 05_region_trunk.png', async ({ page }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await page.locator(SELECTORS.regionPreset('trunk')).click();
    await waitFrames(page, 5);
    await page.screenshot({ path: `${outDir}/05_region_trunk.png` });
    guards.assertNoRuntimeErrors();
  });

  test('SC-06: 06_region_upper_limb.png', async ({ page }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await page.locator(SELECTORS.regionPreset('upper_limb')).click();
    await waitFrames(page, 5);
    await page.screenshot({ path: `${outDir}/06_region_upper_limb.png` });
    guards.assertNoRuntimeErrors();
  });

  test('SC-07: 07_region_lower_limb.png', async ({ page }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await page.locator(SELECTORS.regionPreset('lower_limb')).click();
    await waitFrames(page, 5);
    await page.screenshot({ path: `${outDir}/07_region_lower_limb.png` });
    guards.assertNoRuntimeErrors();
  });

  test('SC-08: 08_layers_vessels_and_bones.png', async ({ page }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await setLayerVisible(page, 'muscle', false);
    await waitFrames(page, 4);
    await page.screenshot({ path: `${outDir}/08_layers_vessels_and_bones.png` });
    guards.assertNoRuntimeErrors();
  });

  test('SC-09: 09_layers_bones_only.png', async ({ page }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await setLayerVisible(page, 'muscle', false);
    await setLayerVisible(page, 'vessel', false);
    await waitFrames(page, 4);
    await page.screenshot({ path: `${outDir}/09_layers_bones_only.png` });
    guards.assertNoRuntimeErrors();
  });

  test('SC-10: 10_selected_bone_inspector.png', async ({ page }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await setLayerVisible(page, 'muscle', false);
    await setLayerVisible(page, 'vessel', false);
    const { structure } = await findClickableStructure(
      page,
      { system: 'bone', names: ['Femur', 'Sternum', 'Humerus'] },
      { tryFocus: true }
    );
    await clickStructureOnCanvas(page, structure.id, { focus: true });
    await assertInspectorMatchesStructure(page, structure);
    await page.screenshot({ path: `${outDir}/10_selected_bone_inspector.png` });
    guards.assertNoRuntimeErrors();
  });

  test('SC-11: 11_selected_muscle_inspector.png', async ({ page }) => {
    const guards = await gotoAndWaitReady(page, '/');
    const { structure } = await findClickableStructure(
      page,
      { system: 'muscle', names: ['M. biceps brachii', 'M. pectoralis major', 'M. rectus femoris'] },
      { tryFocus: true }
    );
    await clickStructureOnCanvas(page, structure.id, { focus: true });
    await assertInspectorMatchesStructure(page, structure);
    await page.screenshot({ path: `${outDir}/11_selected_muscle_inspector.png` });
    guards.assertNoRuntimeErrors();
  });

  test('SC-12: 12_selected_vessel_inspector.png', async ({ page }) => {
    const guards = await gotoAndWaitReady(page, '/');
    await setLayerVisible(page, 'muscle', false);
    const { structure } = await findClickableStructure(
      page,
      { system: 'vessel', names: ['Arcus aortae', 'Aorta', 'A. femoralis', 'A. brachialis'] },
      { tryFocus: true }
    );
    await clickStructureOnCanvas(page, structure.id, { focus: true });
    await assertInspectorMatchesStructure(page, structure);
    await page.screenshot({ path: `${outDir}/12_selected_vessel_inspector.png` });
    guards.assertNoRuntimeErrors();
  });
});
