import { expect, type Page, type Locator } from '@playwright/test';

export type BodyRegion = 'head_neck' | 'trunk' | 'upper_limb' | 'lower_limb';
export type AnatomicalSystem = 'bone' | 'muscle' | 'vessel';
export type VesselKind = 'artery' | 'vein';
export type Laterality = 'midline' | 'left' | 'right';
export type CameraPresetId =
  | 'all'
  | 'front'
  | 'back'
  | 'head_neck'
  | 'trunk'
  | 'upper_limb'
  | 'lower_limb';

export interface RenderableStructure {
  id: string;
  system: AnatomicalSystem;
  vesselKind?: VesselKind;
  region: BodyRegion;
  laterality?: Laterality;
  latinName: string;
  turkishName: string;
}

export interface CameraState {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface ScreenProjection {
  x: number;
  y: number;
  visible: boolean;
  occluded: boolean;
  hitId: string | null;
}

export interface AnatomyDebugBridge {
  isReady: () => boolean;
  getCameraState: () => CameraState;
  getVisibleLayerIds: () => AnatomicalSystem[];
  getSelectedStructureId: () => string | null;
  listRenderableStructures: () => RenderableStructure[];
  projectStructureToScreen: (id: string) => ScreenProjection | null;
  focusStructure: (id: string) => boolean;
  setCameraView: (position: [number, number, number], target: [number, number, number]) => void;
}

declare global {
  interface Window {
    __ANATOMY_DEBUG__?: AnatomyDebugBridge;
  }
}

export const SELECTORS = {
  viewport3d: '[data-testid="viewport-3d"]',
  canvas: '[data-testid="anatomy-canvas"]',
  hoverTooltip: '[data-testid="hover-tooltip"]',
  layerToggle: (system: AnatomicalSystem) => `[data-testid="layer-toggle-${system}"]`,
  layerToggleArtery: '[data-testid="layer-toggle-artery"]',
  layerToggleVein: '[data-testid="layer-toggle-vein"]',
  layerOpacity: (system: AnatomicalSystem) => `[data-testid="layer-opacity-${system}"]`,
  layerShowAll: '[data-testid="layer-show-all"]',
  cameraResetBtn: '[data-testid="camera-reset-btn"]',
  cameraFrontBtn: '[data-testid="camera-front-btn"]',
  cameraBackBtn: '[data-testid="camera-back-btn"]',
  regionPreset: (region: 'all' | BodyRegion) => `[data-testid="region-preset-${region}"]`,
  inspector: '[data-testid="structure-inspector"]',
  inspectorEmpty: '[data-testid="inspector-empty"]',
  selectedTurkishName: '[data-testid="selected-turkish-name"]',
  selectedLatinName: '[data-testid="selected-latin-name"]',
  selectedSystem: '[data-testid="selected-system"]',
  selectedRegion: '[data-testid="selected-region"]',
  selectedLaterality: '[data-testid="selected-laterality"]',
  selectedSummary: '[data-testid="selected-summary"]',
  focusSelectionBtn: '[data-testid="focus-selection-btn"]',
  clearSelectionBtn: '[data-testid="clear-selection-btn"]',
  searchInput: '[data-testid="structure-search-input"]',
  structureList: '[data-testid="structure-list"]',
  structureItem: (id: string) => `[data-testid="structure-item-${id}"]`,
  anyStructureItem: '[data-structure-id]',
} as const;

export interface RuntimeGuardHandle {
  consoleErrors: string[];
  pageErrors: string[];
  failedRequests: string[];
  httpErrors: string[];
  externalRequests: string[];
  allRequestUrls: string[];
  assertNoRuntimeErrors: () => void;
}

export function isLocalOrInlineUrl(url: string): boolean {
  return (
    url.startsWith('http://127.0.0.1') ||
    url.startsWith('http://localhost') ||
    url.startsWith('data:') ||
    url.startsWith('blob:')
  );
}

export function attachRuntimeGuards(page: Page): RuntimeGuardHandle {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];
  const httpErrors: string[] = [];
  const externalRequests: string[] = [];
  const allRequestUrls: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  page.on('pageerror', (err) => {
    pageErrors.push(err.message || String(err));
  });

  page.on('request', (req) => {
    const url = req.url();
    allRequestUrls.push(url);
    if (!isLocalOrInlineUrl(url)) {
      externalRequests.push(url);
    }
  });

  page.on('requestfailed', (req) => {
    const reason = req.failure()?.errorText ?? 'unknown';
    failedRequests.push(`${req.url()} (${reason})`);
  });

  page.on('response', (res) => {
    if (res.status() >= 400) {
      httpErrors.push(`${res.status()} ${res.url()}`);
    }
  });

  return {
    consoleErrors,
    pageErrors,
    failedRequests,
    httpErrors,
    externalRequests,
    allRequestUrls,
    assertNoRuntimeErrors() {
      expect(consoleErrors, `Console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
      expect(pageErrors, `Page errors: ${pageErrors.join(' | ')}`).toEqual([]);
      expect(failedRequests, `Failed requests: ${failedRequests.join(' | ')}`).toEqual([]);
      expect(httpErrors, `HTTP >=400 responses: ${httpErrors.join(' | ')}`).toEqual([]);
      expect(externalRequests, `External network requests: ${externalRequests.join(' | ')}`).toEqual([]);
    },
  };
}

export async function waitFrames(page: Page, count = 2): Promise<void> {
  await page.evaluate(
    (n) =>
      new Promise<void>((resolve) => {
        let remaining = n;
        const step = () => {
          remaining -= 1;
          if (remaining <= 0) {
            resolve();
          } else {
            requestAnimationFrame(step);
          }
        };
        requestAnimationFrame(step);
      }),
    count
  );
}

export async function waitForAnatomyReady(page: Page): Promise<void> {
  const canvas = page.locator(SELECTORS.canvas);
  await expect(canvas).toBeVisible();
  await page.waitForFunction(
    () => Boolean(window.__ANATOMY_DEBUG__ && window.__ANATOMY_DEBUG__.isReady()),
    undefined,
    { timeout: 20_000 }
  );
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="anatomy-canvas"]');
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 100 && rect.height > 100;
  });
  await waitFrames(page, 3);
}

export async function gotoAndWaitReady(
  page: Page,
  path = '/'
): Promise<RuntimeGuardHandle> {
  const guards = attachRuntimeGuards(page);
  const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
  expect(response, 'Initial navigation should receive a response').not.toBeNull();
  expect(response?.status(), 'Initial HTTP status should be < 400').toBeLessThan(400);
  await waitForAnatomyReady(page);
  return guards;
}

export function normalizeMedicalName(raw: string): string {
  const lowered = raw
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/ı/g, 'i')
    .toLowerCase()
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/\((sol|sag|left|right|tek|orta|bilateral)\)/gi, ' ')
    .replace(/\bm\.\s+/g, 'musculus ')
    .replace(/\ba\.\s+/g, 'arteria ')
    .replace(/\bv\.\s+/g, 'vena ')
    .replace(/\baa\.\s+/g, 'arteriae ')
    .replace(/\bvv\.\s+/g, 'venae ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return lowered;
}

export function isLeftStructure(
  s: Pick<RenderableStructure, 'id' | 'latinName' | 'turkishName' | 'laterality'>
): boolean {
  const lat = (s as { laterality?: string }).laterality;
  if (lat === 'left') return true;
  if (lat === 'right' || lat === 'midline') return false;
  if (/(?:^|[_-])(left|l)$/i.test(s.id)) return true;
  return /(?:^|[\s(])(sol|left|sinister|sinistra)(?:$|[\s)])/i.test(
    `${s.turkishName} ${s.latinName}`
  );
}

export function isRightStructure(
  s: Pick<RenderableStructure, 'id' | 'latinName' | 'turkishName' | 'laterality'>
): boolean {
  const lat = (s as { laterality?: string }).laterality;
  if (lat === 'right') return true;
  if (lat === 'left' || lat === 'midline') return false;
  if (/(?:^|[_-])(right|r)$/i.test(s.id)) return true;
  return /(?:^|[\s(])(sağ|sag|right|dexter|dextra)(?:$|[\s)])/i.test(
    `${s.turkishName} ${s.latinName}`
  );
}

export async function listStructures(page: Page): Promise<RenderableStructure[]> {
  return page.evaluate(() => {
    if (!window.__ANATOMY_DEBUG__) {
      throw new Error('window.__ANATOMY_DEBUG__ is not initialized');
    }
    return window.__ANATOMY_DEBUG__.listRenderableStructures();
  });
}

export async function getCameraState(page: Page): Promise<CameraState> {
  return page.evaluate(() => {
    if (!window.__ANATOMY_DEBUG__) {
      throw new Error('window.__ANATOMY_DEBUG__ is not initialized');
    }
    return window.__ANATOMY_DEBUG__.getCameraState();
  });
}

export function getCameraDistance(state: CameraState): number {
  const dx = state.position[0] - state.target[0];
  const dy = state.position[1] - state.target[1];
  const dz = state.position[2] - state.target[2];
  return Math.hypot(dx, dy, dz);
}

export async function getVisibleLayerIds(page: Page): Promise<AnatomicalSystem[]> {
  return page.evaluate(() => {
    if (!window.__ANATOMY_DEBUG__) {
      throw new Error('window.__ANATOMY_DEBUG__ is not initialized');
    }
    return window.__ANATOMY_DEBUG__.getVisibleLayerIds();
  });
}

export async function getSelectedStructureId(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    if (!window.__ANATOMY_DEBUG__) {
      throw new Error('window.__ANATOMY_DEBUG__ is not initialized');
    }
    return window.__ANATOMY_DEBUG__.getSelectedStructureId();
  });
}

export async function projectStructure(
  page: Page,
  id: string
): Promise<ScreenProjection | null> {
  return page.evaluate((structureId) => {
    if (!window.__ANATOMY_DEBUG__) return null;
    return window.__ANATOMY_DEBUG__.projectStructureToScreen(structureId);
  }, id);
}

export async function getCanvasBox(
  page: Page
): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await page.locator(SELECTORS.canvas).boundingBox();
  if (!box) {
    throw new Error('Canvas boundingBox is null');
  }
  return box;
}

export function isPointInsideCanvas(
  box: { x: number; y: number; width: number; height: number },
  x: number,
  y: number,
  margin = 2
): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    x >= box.x + margin &&
    x <= box.x + box.width - margin &&
    y >= box.y + margin &&
    y <= box.y + box.height - margin
  );
}

export interface StructureQuery {
  names?: string[];
  system?: AnatomicalSystem;
  vesselKind?: VesselKind;
  region?: BodyRegion;
  laterality?: Laterality;
  preferVisible?: boolean;
  excludeIds?: string[];
}

export async function resolveStructure(
  page: Page,
  query: StructureQuery
): Promise<RenderableStructure> {
  const all = await listStructures(page);
  const excluded = new Set(query.excludeIds ?? []);

  const pool = all.filter((item) => {
    if (excluded.has(item.id)) return false;
    if (query.system && item.system !== query.system) return false;
    if (query.vesselKind && item.vesselKind !== query.vesselKind) return false;
    if (query.region && item.region !== query.region) return false;
    if (query.laterality && item.laterality && item.laterality !== query.laterality) return false;
    return true;
  });

  let candidates = pool;
  if (query.names && query.names.length > 0) {
    const normalizedQueries = query.names.map(normalizeMedicalName).filter(Boolean);
    const scored: Array<{ item: RenderableStructure; score: number }> = [];

    for (const item of pool) {
      const latinNorm = normalizeMedicalName(item.latinName);
      const turkishNorm = normalizeMedicalName(item.turkishName);
      const idNorm = normalizeMedicalName(item.id);
      let bestScore = 0;

      for (const q of normalizedQueries) {
        if (latinNorm === q || turkishNorm === q) {
          bestScore = Math.max(bestScore, 100);
        } else if (latinNorm.startsWith(q) || turkishNorm.startsWith(q)) {
          bestScore = Math.max(bestScore, 80);
        } else if (latinNorm.includes(q) || turkishNorm.includes(q) || idNorm.includes(q)) {
          bestScore = Math.max(bestScore, 60);
        } else {
          const tokens = q.split(' ').filter((t) => t.length >= 3);
          if (
            tokens.length > 0 &&
            tokens.every((t) => latinNorm.includes(t) || turkishNorm.includes(t))
          ) {
            bestScore = Math.max(bestScore, 40);
          }
        }
      }

      if (bestScore > 0) {
        scored.push({ item, score: bestScore });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    candidates = scored.map((entry) => entry.item);
  }

  if (candidates.length === 0) {
    const sample = pool
      .slice(0, 12)
      .map((s) => `${s.id} (${s.latinName} / ${s.turkishName})`)
      .join(', ');
    throw new Error(
      `No structure matched query ${JSON.stringify(query)}. Sample in pool (${pool.length}): ${sample}`
    );
  }

  if (query.preferVisible) {
    const box = await getCanvasBox(page);
    for (const candidate of candidates) {
      const proj = await projectStructure(page, candidate.id);
      if (
        proj &&
        proj.visible &&
        !proj.occluded &&
        proj.hitId === candidate.id &&
        isPointInsideCanvas(box, proj.x, proj.y)
      ) {
        return candidate;
      }
    }
  }

  return candidates[0];
}

export async function resolveAllMatchingStructures(
  page: Page,
  query: StructureQuery
): Promise<RenderableStructure[]> {
  const all = await listStructures(page);
  const excluded = new Set(query.excludeIds ?? []);
  const pool = all.filter((item) => {
    if (excluded.has(item.id)) return false;
    if (query.system && item.system !== query.system) return false;
    if (query.vesselKind && item.vesselKind !== query.vesselKind) return false;
    if (query.region && item.region !== query.region) return false;
    if (query.laterality && item.laterality && item.laterality !== query.laterality) return false;
    return true;
  });

  if (!query.names || query.names.length === 0) {
    return pool;
  }

  const normalizedQueries = query.names.map(normalizeMedicalName).filter(Boolean);
  return pool.filter((item) => {
    const latinNorm = normalizeMedicalName(item.latinName);
    const turkishNorm = normalizeMedicalName(item.turkishName);
    const idNorm = normalizeMedicalName(item.id);
    return normalizedQueries.some(
      (q) => latinNorm.includes(q) || turkishNorm.includes(q) || idNorm.includes(q)
    );
  });
}

export async function clearSelectionIfAny(page: Page): Promise<void> {
  const current = await getSelectedStructureId(page);
  if (current !== null) {
    const clearBtn = page.locator(SELECTORS.clearSelectionBtn);
    if (await clearBtn.isVisible().catch(() => false)) {
      await clearBtn.click();
    } else {
      const emptyPoint = await findEmptyCanvasPoint(page);
      await page.mouse.click(emptyPoint.x, emptyPoint.y);
    }
    await waitFrames(page, 2);
  }
}

export async function focusCameraOnStructureForClicking(
  page: Page,
  id: string
): Promise<void> {
  await page.evaluate((structureId) => {
    window.__ANATOMY_DEBUG__?.focusStructure(structureId);
  }, id);
  await waitFrames(page, 4);
  // Ensure camera-framing never counts as pre-selecting the target structure
  await clearSelectionIfAny(page);
}

export async function findClickableStructure(
  page: Page,
  query: StructureQuery,
  options?: { tryFocus?: boolean; tryBackView?: boolean }
): Promise<{ structure: RenderableStructure; projection: ScreenProjection }> {
  const matches = await resolveAllMatchingStructures(page, query);
  if (matches.length === 0) {
    throw new Error(`No structures found for query ${JSON.stringify(query)}`);
  }

  const box = await getCanvasBox(page);

  // Pass 1: check current view without moving camera
  for (const item of matches) {
    const proj = await projectStructure(page, item.id);
    if (
      proj &&
      proj.visible &&
      !proj.occluded &&
      proj.hitId === item.id &&
      isPointInsideCanvas(box, proj.x, proj.y)
    ) {
      return { structure: item, projection: proj };
    }
  }

  // Pass 2: optionally frame via focusStructure (then clear selection)
  if (options?.tryFocus !== false) {
    for (const item of matches.slice(0, 12)) {
      await focusCameraOnStructureForClicking(page, item.id);
      const proj = await projectStructure(page, item.id);
      if (
        proj &&
        proj.visible &&
        !proj.occluded &&
        proj.hitId === item.id &&
        isPointInsideCanvas(box, proj.x, proj.y)
      ) {
        return { structure: item, projection: proj };
      }
    }
  }

  // Pass 3: optionally flip to posterior camera view
  if (options?.tryBackView) {
    await page.locator(SELECTORS.cameraBackBtn).click();
    await waitFrames(page, 4);
    for (const item of matches.slice(0, 12)) {
      const proj = await projectStructure(page, item.id);
      if (
        proj &&
        proj.visible &&
        !proj.occluded &&
        proj.hitId === item.id &&
        isPointInsideCanvas(box, proj.x, proj.y)
      ) {
        return { structure: item, projection: proj };
      }
    }
  }

  const debugDetails = await Promise.all(
    matches.slice(0, 6).map(async (m) => {
      const p = await projectStructure(page, m.id);
      return `${m.id}: ${JSON.stringify(p)}`;
    })
  );
  throw new Error(
    `No unoccluded clickable projection found for ${JSON.stringify(query)}. Sample projections: ${debugDetails.join(' | ')}`
  );
}

export async function clickStructureOnCanvas(
  page: Page,
  id: string,
  options?: { focus?: boolean }
): Promise<ScreenProjection> {
  if (options?.focus) {
    await focusCameraOnStructureForClicking(page, id);
  }

  const box = await getCanvasBox(page);
  let proj = await projectStructure(page, id);
  if (
    (!proj || !proj.visible || proj.occluded || proj.hitId !== id || !isPointInsideCanvas(box, proj.x, proj.y)) &&
    options?.focus !== false
  ) {
    await focusCameraOnStructureForClicking(page, id);
    proj = await projectStructure(page, id);
  }

  expect(proj, `Projection for ${id} should exist`).not.toBeNull();
  expect(proj?.visible, `Structure ${id} should be visible on screen`).toBe(true);
  expect(proj?.occluded, `Structure ${id} should not be occluded (${JSON.stringify(proj)})`).toBe(false);
  expect(proj?.hitId, `Raycast hitId at (${proj?.x}, ${proj?.y}) should be ${id}`).toBe(id);
  expect(
    proj ? isPointInsideCanvas(box, proj.x, proj.y) : false,
    `Projected point (${proj?.x}, ${proj?.y}) must lie inside canvas ${JSON.stringify(box)}`
  ).toBe(true);

  await page.mouse.click(proj!.x, proj!.y);
  await waitFrames(page, 2);
  return proj!;
}

export async function hoverStructureOnCanvas(
  page: Page,
  id: string,
  options?: { focus?: boolean }
): Promise<ScreenProjection> {
  if (options?.focus) {
    await focusCameraOnStructureForClicking(page, id);
  }

  const box = await getCanvasBox(page);
  const proj = await projectStructure(page, id);
  expect(proj, `Projection for ${id} should exist for hover`).not.toBeNull();
  expect(proj?.visible, `Structure ${id} should be visible for hover`).toBe(true);
  expect(proj?.occluded, `Structure ${id} should be unoccluded for hover`).toBe(false);
  expect(proj?.hitId, `Raycast hitId for hover should be ${id}`).toBe(id);
  expect(
    proj ? isPointInsideCanvas(box, proj.x, proj.y) : false,
    `Hover point must lie inside canvas`
  ).toBe(true);

  await page.mouse.move(proj!.x, proj!.y, { steps: 4 });
  await waitFrames(page, 2);
  return proj!;
}

export async function findSameRayOccludedPair(
  page: Page,
  innerQuery: StructureQuery,
  outerSystem: AnatomicalSystem
): Promise<{
  inner: RenderableStructure;
  outer: RenderableStructure;
  projection: ScreenProjection;
}> {
  const visibleLayers = await getVisibleLayerIds(page);
  if (!visibleLayers.includes(outerSystem)) {
    throw new Error(
      `Cannot find structure occluded by ${outerSystem} while ${outerSystem} layer is hidden`
    );
  }

  await clearSelectionIfAny(page);

  const all = await listStructures(page);
  const byId = new Map(all.map((s) => [s.id, s]));
  const innerCandidates = await resolveAllMatchingStructures(page, innerQuery);
  const innerIdSet = new Set(innerCandidates.map((s) => s.id));
  if (innerIdSet.size === 0) {
    throw new Error(
      `Could not find an inner structure matching ${JSON.stringify(innerQuery)} occluded by ${outerSystem}`
    );
  }

  const box = await getCanvasBox(page);
  const initialCamera = await getCameraState(page);

  const verifySameRayPair = async (
    proj: ScreenProjection,
    hitStructure: RenderableStructure
  ): Promise<{
    inner: RenderableStructure;
    outer: RenderableStructure;
    projection: ScreenProjection;
  } | null> => {
    try {
      await page.mouse.click(proj.x, proj.y);
      await waitFrames(page, 2);
      const outerSelectedId = await getSelectedStructureId(page);
      if (outerSelectedId !== hitStructure.id) {
        return null;
      }

      await setLayerVisible(page, outerSystem, false);
      await page.mouse.click(proj.x, proj.y);
      await waitFrames(page, 2);
      const innerSelectedId = await getSelectedStructureId(page);
      if (innerSelectedId && innerIdSet.has(innerSelectedId)) {
        const verifiedInner = byId.get(innerSelectedId);
        if (verifiedInner) {
          return { inner: verifiedInner, outer: hitStructure, projection: proj };
        }
      }
      return null;
    } finally {
      await clearSelectionIfAny(page);
      await setLayerVisible(page, outerSystem, true);
    }
  };

  for (const candidate of innerCandidates) {
    const proj = await projectStructure(page, candidate.id);
    if (
      proj &&
      proj.visible &&
      proj.occluded &&
      proj.hitId &&
      proj.hitId !== candidate.id &&
      isPointInsideCanvas(box, proj.x, proj.y)
    ) {
      const hitStructure = byId.get(proj.hitId);
      if (hitStructure && hitStructure.system === outerSystem) {
        const verified = await verifySameRayPair(proj, hitStructure);
        if (verified) {
          return verified;
        }
      }
    }
  }

  let cameraMoved = false;
  for (const candidate of innerCandidates.slice(0, 12)) {
    cameraMoved = true;
    await focusCameraOnStructureForClicking(page, candidate.id);
    const proj = await projectStructure(page, candidate.id);
    if (
      proj &&
      proj.visible &&
      proj.occluded &&
      proj.hitId &&
      proj.hitId !== candidate.id &&
      isPointInsideCanvas(box, proj.x, proj.y)
    ) {
      const hitStructure = byId.get(proj.hitId);
      if (hitStructure && hitStructure.system === outerSystem) {
        const verified = await verifySameRayPair(proj, hitStructure);
        if (verified) {
          return verified;
        }
      }
    }
  }

  if (cameraMoved) {
    await page.evaluate(
      ({ position, target }) => {
        window.__ANATOMY_DEBUG__?.setCameraView(position, target);
      },
      { position: initialCamera.position, target: initialCamera.target }
    );
    await waitFrames(page, 3);
  }

  const outerCandidates = all.filter((s) => s.system === outerSystem);
  if (innerQuery.region) {
    outerCandidates.sort((a, b) => {
      const aMatch = a.region === innerQuery.region ? 0 : 1;
      const bMatch = b.region === innerQuery.region ? 0 : 1;
      return aMatch - bMatch;
    });
  }

  const outerProjected: Array<{ outer: RenderableStructure; projection: ScreenProjection }> = [];
  for (const outer of outerCandidates) {
    const proj = await projectStructure(page, outer.id);
    if (
      proj &&
      proj.visible &&
      !proj.occluded &&
      proj.hitId === outer.id &&
      isPointInsideCanvas(box, proj.x, proj.y)
    ) {
      outerProjected.push({ outer, projection: proj });
    }
  }

  if (outerProjected.length > 0) {
    try {
      await setLayerVisible(page, outerSystem, false);
      for (const { outer, projection } of outerProjected) {
        await page.mouse.click(projection.x, projection.y);
        await waitFrames(page, 2);
        const selectedId = await getSelectedStructureId(page);
        if (selectedId && innerIdSet.has(selectedId)) {
          const inner = byId.get(selectedId);
          if (inner) {
            return {
              inner,
              outer,
              projection: {
                ...projection,
                occluded: true,
                hitId: outer.id,
              },
            };
          }
        }
      }
    } finally {
      await clearSelectionIfAny(page);
      await setLayerVisible(page, outerSystem, true);
    }
  }

  throw new Error(
    `Could not find an inner structure matching ${JSON.stringify(innerQuery)} occluded by ${outerSystem}`
  );
}

export async function orbitCanvas(
  page: Page,
  dx: number,
  dy: number,
  steps = 12
): Promise<void> {
  const box = await getCanvasBox(page);
  const startX = box.x + box.width * 0.5;
  const startY = box.y + box.height * 0.5;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + dx, startY + dy, { steps });
  await page.mouse.up();
  await waitFrames(page, 3);
}

export async function panCanvas(
  page: Page,
  dx: number,
  dy: number,
  steps = 12
): Promise<void> {
  const box = await getCanvasBox(page);
  const startX = box.x + box.width * 0.5;
  const startY = box.y + box.height * 0.5;
  await page.mouse.move(startX, startY);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(startX + dx, startY + dy, { steps });
  await page.mouse.up({ button: 'right' });
  await waitFrames(page, 3);
}

export async function zoomCanvas(
  page: Page,
  deltaY: number,
  repeat = 1
): Promise<void> {
  const box = await getCanvasBox(page);
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  for (let i = 0; i < repeat; i += 1) {
    await page.mouse.wheel(0, deltaY);
    await waitFrames(page, 2);
  }
  await waitFrames(page, 2);
}

export async function setLayerVisible(
  page: Page,
  system: AnatomicalSystem,
  visible: boolean
): Promise<void> {
  const current = await getVisibleLayerIds(page);
  const isCurrentlyVisible = current.includes(system);
  if (isCurrentlyVisible !== visible) {
    await page.locator(SELECTORS.layerToggle(system)).click();
    await waitFrames(page, 2);
  }
  const updated = await getVisibleLayerIds(page);
  expect(updated.includes(system)).toBe(visible);
}

export async function setLayerOpacity(
  page: Page,
  system: AnatomicalSystem,
  targetFraction: number
): Promise<void> {
  const control: Locator = page.locator(SELECTORS.layerOpacity(system));
  await expect(control).toBeVisible();
  const meta = await control.evaluate((el) => {
    const tag = el.tagName.toLowerCase();
    const input = el as HTMLInputElement;
    return {
      tag,
      type: input.type || '',
      min: Number(input.min || '0'),
      max: Number(input.max || '1'),
      step: input.step || 'any',
      value: input.value || '',
    };
  });

  if (meta.tag === 'input' && meta.type === 'range') {
    const scaled =
      meta.max > 1.5
        ? Math.round(meta.min + (meta.max - meta.min) * targetFraction)
        : Number((meta.min + (meta.max - meta.min) * targetFraction).toFixed(2));
    await control.fill(String(scaled));
    await control.dispatchEvent('change');
  } else {
    await control.click();
  }
  await waitFrames(page, 3);
}

export async function findEmptyCanvasPoint(
  page: Page
): Promise<{ x: number; y: number }> {
  const box = await getCanvasBox(page);
  const candidates = [
    { x: box.x + 12, y: box.y + 12 },
    { x: box.x + box.width - 12, y: box.y + 12 },
    { x: box.x + 12, y: box.y + box.height - 12 },
    { x: box.x + box.width - 12, y: box.y + box.height - 12 },
    { x: box.x + 16, y: box.y + box.height * 0.5 },
    { x: box.x + box.width - 16, y: box.y + box.height * 0.5 },
  ];
  const unobstructed = await page.evaluate(
    ({ selector, points }) => {
      const canvas = document.querySelector(selector);
      if (!canvas) return null;
      for (const pt of points) {
        if (document.elementFromPoint(pt.x, pt.y) === canvas) {
          return pt;
        }
      }
      return null;
    },
    { selector: SELECTORS.canvas, points: candidates }
  );
  return unobstructed ?? candidates[0];
}

export interface CanvasPixelStats {
  width: number;
  height: number;
  uniqueBuckets: number;
  nonBackgroundRatio: number;
  centerNonBackgroundRatio: number;
  redDominantCount: number;
  blueDominantCount: number;
}

export async function captureCanvasPng(page: Page): Promise<Buffer> {
  await waitFrames(page, 2);
  return page.locator(SELECTORS.canvas).screenshot({ type: 'png' });
}

export async function analyzePngPixels(
  page: Page,
  pngBuffer: Buffer
): Promise<CanvasPixelStats> {
  const b64 = pngBuffer.toString('base64');
  return page.evaluate(async (base64Png) => {
    const bin = atob(base64Png);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: 'image/png' });
    const bmp = await createImageBitmap(blob);
    const offscreen = document.createElement('canvas');
    offscreen.width = bmp.width;
    offscreen.height = bmp.height;
    const ctx = offscreen.getContext('2d');
    if (!ctx) {
      throw new Error('Could not create 2D context for PNG pixel analysis');
    }
    ctx.drawImage(bmp, 0, 0);
    bmp.close();

    const { data, width, height } = ctx.getImageData(0, 0, offscreen.width, offscreen.height);
    const inset = Math.min(20, Math.max(14, Math.floor(Math.min(width, height) * 0.05)));
    const insetX = width > 0 ? Math.max(0, Math.min(inset, Math.floor((width - 1) / 2))) : 0;
    const insetY = height > 0 ? Math.max(0, Math.min(inset, Math.floor((height - 1) / 2))) : 0;
    const cornerCoords: Array<[number, number]> =
      width > 0 && height > 0
        ? [
            [insetX, insetY],
            [width - 1 - insetX, insetY],
            [insetX, height - 1 - insetY],
            [width - 1 - insetX, height - 1 - insetY],
          ]
        : [];
    const medianChannel = (values: number[]): number => {
      if (values.length === 0) return 0;
      const sorted = [...values].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      if (sorted.length % 2 === 1) {
        return sorted[mid];
      }
      return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
    };
    const cornerIndices = cornerCoords.map(([cx, cy]) => (cy * width + cx) * 4);
    const bgR = medianChannel(cornerIndices.map((idx) => data[idx] ?? 0));
    const bgG = medianChannel(cornerIndices.map((idx) => data[idx + 1] ?? 0));
    const bgB = medianChannel(cornerIndices.map((idx) => data[idx + 2] ?? 0));

    const buckets = new Set<number>();
    let totalSampled = 0;
    let nonBgCount = 0;
    let centerSampled = 0;
    let centerNonBg = 0;
    let redDominantCount = 0;
    let blueDominantCount = 0;

    const minCx = Math.floor(width * 0.25);
    const maxCx = Math.floor(width * 0.75);
    const minCy = Math.floor(height * 0.12);
    const maxCy = Math.floor(height * 0.88);

    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width; x += 2) {
        const idx = (y * width + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];

        totalSampled += 1;
        buckets.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4));

        const diff = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
        const isNonBg = diff > 20;
        if (isNonBg) {
          nonBgCount += 1;
          if (r > g + 30 && r > b + 30) {
            redDominantCount += 1;
          }
          if (b > r + 20 && b > g + 10) {
            blueDominantCount += 1;
          }
        }

        if (x >= minCx && x <= maxCx && y >= minCy && y <= maxCy) {
          centerSampled += 1;
          if (isNonBg) {
            centerNonBg += 1;
          }
        }
      }
    }

    return {
      width,
      height,
      uniqueBuckets: buckets.size,
      nonBackgroundRatio: totalSampled > 0 ? nonBgCount / totalSampled : 0,
      centerNonBackgroundRatio: centerSampled > 0 ? centerNonBg / centerSampled : 0,
      redDominantCount,
      blueDominantCount,
    };
  }, b64);
}

export async function diffPngRatio(
  page: Page,
  pngA: Buffer,
  pngB: Buffer
): Promise<number> {
  const b64A = pngA.toString('base64');
  const b64B = pngB.toString('base64');
  return page.evaluate(
    async ([aStr, bStr]) => {
      const decode = async (s: string) => {
        const bin = atob(s);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) {
          bytes[i] = bin.charCodeAt(i);
        }
        const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const c = document.createElement('canvas');
        c.width = bmp.width;
        c.height = bmp.height;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(bmp, 0, 0);
        bmp.close();
        return ctx.getImageData(0, 0, c.width, c.height);
      };

      const imgA = await decode(aStr);
      const imgB = await decode(bStr);
      const w = Math.min(imgA.width, imgB.width);
      const h = Math.min(imgA.height, imgB.height);
      let sampled = 0;
      let changed = 0;

      for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < w; x += 2) {
          const idxA = (y * imgA.width + x) * 4;
          const idxB = (y * imgB.width + x) * 4;
          const d =
            Math.abs(imgA.data[idxA] - imgB.data[idxB]) +
            Math.abs(imgA.data[idxA + 1] - imgB.data[idxB + 1]) +
            Math.abs(imgA.data[idxA + 2] - imgB.data[idxB + 2]);
          sampled += 1;
          if (d > 24) {
            changed += 1;
          }
        }
      }

      return sampled > 0 ? changed / sampled : 0;
    },
    [b64A, b64B]
  );
}

export async function assertCanvasNonEmpty(page: Page): Promise<CanvasPixelStats> {
  const png = await captureCanvasPng(page);
  const stats = await analyzePngPixels(page, png);
  expect(stats.width).toBeGreaterThanOrEqual(200);
  expect(stats.height).toBeGreaterThanOrEqual(200);
  expect(
    stats.uniqueBuckets,
    `Canvas should have rich color diversity, got ${stats.uniqueBuckets}`
  ).toBeGreaterThanOrEqual(8);
  expect(
    stats.centerNonBackgroundRatio,
    `Canvas center should contain rendered anatomy, got ${stats.centerNonBackgroundRatio}`
  ).toBeGreaterThan(0.02);
  return stats;
}

export function assertBilingualTextValid(text: string | null, label: string): string {
  const cleaned = (text ?? '').trim();
  expect(cleaned.length, `${label} must be non-empty`).toBeGreaterThan(0);
  expect(cleaned, `${label} must not contain replacement char U+FFFD`).not.toContain('\uFFFD');
  expect(cleaned.toLowerCase(), `${label} must not contain placeholder text`).not.toMatch(
    /\b(todo|undefined|null|placeholder)\b/
  );
  return cleaned;
}

export async function assertInspectorMatchesStructure(
  page: Page,
  structure: RenderableStructure
): Promise<void> {
  await expect(page.locator(SELECTORS.inspectorEmpty)).toBeHidden();
  await expect(page.locator(SELECTORS.inspector)).toBeVisible();

  const latin = assertBilingualTextValid(
    await page.locator(SELECTORS.selectedLatinName).textContent(),
    'selected-latin-name'
  );
  const turkish = assertBilingualTextValid(
    await page.locator(SELECTORS.selectedTurkishName).textContent(),
    'selected-turkish-name'
  );
  assertBilingualTextValid(
    await page.locator(SELECTORS.selectedSystem).textContent(),
    'selected-system'
  );
  assertBilingualTextValid(
    await page.locator(SELECTORS.selectedRegion).textContent(),
    'selected-region'
  );
  assertBilingualTextValid(
    await page.locator(SELECTORS.selectedLaterality).textContent(),
    'selected-laterality'
  );
  assertBilingualTextValid(
    await page.locator(SELECTORS.selectedSummary).textContent(),
    'selected-summary'
  );

  expect(normalizeMedicalName(latin)).toContain(normalizeMedicalName(structure.latinName));
  expect(normalizeMedicalName(turkish)).toContain(normalizeMedicalName(structure.turkishName));
}

export function getScreenshotOutputDir(): string {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env;
  return (env?.E2E_SCREENSHOT_DIR || 'test-results/judge-screenshots').replace(/\/+$/, '');
}
