import { expect, test } from '@playwright/test';
import { SELECTORS, gotoAndWaitReady } from './helpers';

interface LandmarkBridge {
  getSelectedLandmarkId: () => string | null;
  projectLandmarkToScreen: (
    instanceId: string,
  ) => { x: number; y: number; visible: boolean; occluded: boolean; hitId: string | null } | null;
}

test('Kemik bölümü listesi, araması ve işaretçi seçimi', async ({ page }) => {
  const guards = await gotoAndWaitReady(page, '/');

  await page.fill(SELECTORS.searchInput, 'humerus');
  const humerusItem = page.locator(SELECTORS.structureItem('bone_ul_humerus_l'));
  await expect(humerusItem).toBeVisible();
  await humerusItem.click();

  await expect(page.locator(SELECTORS.selectedLatinName)).toContainText('Humerus');
  await expect(page.locator('[data-testid="landmark-list"]')).toBeVisible();

  const chip = page.locator('[data-testid="landmark-chip-lm_bone_ul_humerus_l_fossa_coronoidea"]');
  await expect(chip).toBeVisible();
  await chip.click();

  await expect(page.locator('[data-testid="landmark-detail"]')).toBeVisible();
  await expect(page.locator('[data-testid="selected-landmark-latin-name"]')).toContainText(
    'Fossa coronoidea',
  );
  await expect(page.locator('[data-testid="selected-landmark-turkish-name"]')).toContainText(
    'Koronoidea',
  );
  await expect(page.locator(SELECTORS.selectedLatinName)).toContainText('Humerus');

  await page.fill(SELECTORS.searchInput, 'fossa coronoidea');
  const searchResult = page.locator(
    '[data-testid="landmark-item-lm_bone_ul_humerus_l_fossa_coronoidea"]',
  );
  await expect(searchResult).toBeVisible();
  await expect(page.locator('[data-testid="landmark-search-results"]')).toBeVisible();

  const landmarkId = 'lm_bone_ul_humerus_l_fossa_coronoidea';
  const readProjection = () =>
    page.evaluate((id) => {
      const bridge = (window as unknown as { __ANATOMY_DEBUG__: LandmarkBridge })
        .__ANATOMY_DEBUG__;
      return bridge.projectLandmarkToScreen(id);
    }, landmarkId);

  await page.locator(SELECTORS.layerToggle('muscle')).click();
  await page.waitForTimeout(250);
  const projection = await readProjection();
  expect(projection).not.toBeNull();
  expect(projection!.visible).toBe(true);
  expect(projection!.occluded).toBe(false);

  await page.mouse.click(projection!.x, projection!.y);
  const selectedLandmarkId = await page.evaluate(() => {
    const bridge = (window as unknown as { __ANATOMY_DEBUG__: LandmarkBridge })
      .__ANATOMY_DEBUG__;
    return bridge.getSelectedLandmarkId();
  });
  expect(selectedLandmarkId).toBe(landmarkId);

  guards.assertNoRuntimeErrors();
});
