import type { Vec3Tuple } from '../types/anatomy';

/**
 * Standard standing anatomical figure anthropometry:
 * 1.0 unit = 1.0 meter, Y-up, +Z anterior, -Z posterior, -X anatomical right, +X anatomical left, palms anterior (+Z).
 */
export const HUMAN_ANTHROPOMETRY = {
  HEIGHT_M: 1.76,
  GROUND_Y: 0.0,
  VERTEX_Y: 1.76,
  MAX_HALF_WIDTH_X: 0.35,
  MAX_HALF_DEPTH_Z: 0.25,
  BODY_CENTER: [0, 0.9, 0] as Vec3Tuple,
} as const;

export function sideX(side: 'right' | 'left', absX: number): number {
  const magnitude = Math.abs(absX);
  return side === 'right' ? -magnitude : magnitude;
}

export function mirrorVec3(side: 'right' | 'left', posXPoint: Vec3Tuple): Vec3Tuple {
  return [sideX(side, posXPoint[0]), posXPoint[1], posXPoint[2]];
}

export function midpointVec3(a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple {
  return [
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
    (a[2] + b[2]) / 2,
  ];
}

export interface RibAnchor {
  level: number;
  yBack: number;
  yFront: number;
  maxHalfX: number;
  zBack: number;
  zFront: number;
  category: 'true' | 'false' | 'floating';
}

export const SKELETON_ANCHORS = {
  head: {
    cranialVertex: [0, 1.76, 0.0] as Vec3Tuple,
    cranialCenter: [0, 1.66, 0.0] as Vec3Tuple,
    frontalBoss: [0, 1.7, 0.072] as Vec3Tuple,
    parietal: [0.06, 1.7, -0.01] as Vec3Tuple,
    temporal: [0.073, 1.62, -0.01] as Vec3Tuple,
    mastoid: [0.062, 1.59, -0.02] as Vec3Tuple,
    occipitalProtuberance: [0, 1.62, -0.088] as Vec3Tuple,
    foramenMagnum: [0, 1.565, -0.025] as Vec3Tuple,
    zygomatic: [0.06, 1.62, 0.065] as Vec3Tuple,
    orbit: [0.034, 1.65, 0.082] as Vec3Tuple,
    maxilla: [0, 1.6, 0.074] as Vec3Tuple,
    mouth: [0, 1.575, 0.09] as Vec3Tuple,
    mandibleChin: [0, 1.535, 0.082] as Vec3Tuple,
    mandibleAngle: [0.055, 1.555, 0.025] as Vec3Tuple,
    tmj: [0.062, 1.605, 0.012] as Vec3Tuple,
  },

  spine: {
    cervical: [
      [0, 1.56, -0.025], // C1 (Atlas)
      [0, 1.542, -0.02], // C2 (Axis)
      [0, 1.524, -0.015], // C3
      [0, 1.505, -0.012], // C4 (Lordosis apex)
      [0, 1.485, -0.015], // C5
      [0, 1.465, -0.021], // C6
      [0, 1.445, -0.028], // C7
    ] as readonly Vec3Tuple[],
    thoracic: [
      [0, 1.43, -0.035], // T1
      [0, 1.404, -0.045], // T2
      [0, 1.378, -0.055], // T3
      [0, 1.352, -0.064], // T4
      [0, 1.326, -0.071], // T5
      [0, 1.3, -0.075], // T6
      [0, 1.274, -0.076], // T7 (Kyphosis apex)
      [0, 1.248, -0.073], // T8
      [0, 1.222, -0.067], // T9
      [0, 1.196, -0.058], // T10
      [0, 1.17, -0.048], // T11
      [0, 1.145, -0.038], // T12
    ] as readonly Vec3Tuple[],
    lumbar: [
      [0, 1.12, -0.032], // L1
      [0, 1.088, -0.026], // L2
      [0, 1.055, -0.021], // L3
      [0, 1.012, -0.02], // L4 (Lordosis apex)
      [0, 0.97, -0.032], // L5
    ] as readonly Vec3Tuple[],
    sacrumTop: [0, 0.955, -0.038] as Vec3Tuple,
    sacrumApex: [0, 0.855, -0.072] as Vec3Tuple,
  },

  thorax: {
    manubriumTop: [0, 1.425, 0.098] as Vec3Tuple,
    sternalAngle: [0, 1.385, 0.108] as Vec3Tuple,
    xiphoidTip: [0, 1.245, 0.102] as Vec3Tuple,
    ribs: [
      { level: 1, yBack: 1.43, yFront: 1.41, maxHalfX: 0.075, zBack: -0.035, zFront: 0.088, category: 'true' },
      { level: 2, yBack: 1.406, yFront: 1.385, maxHalfX: 0.1, zBack: -0.048, zFront: 0.102, category: 'true' },
      { level: 3, yBack: 1.382, yFront: 1.358, maxHalfX: 0.118, zBack: -0.06, zFront: 0.104, category: 'true' },
      { level: 4, yBack: 1.356, yFront: 1.33, maxHalfX: 0.132, zBack: -0.07, zFront: 0.104, category: 'true' },
      { level: 5, yBack: 1.33, yFront: 1.3, maxHalfX: 0.14, zBack: -0.078, zFront: 0.102, category: 'true' },
      { level: 6, yBack: 1.304, yFront: 1.272, maxHalfX: 0.144, zBack: -0.082, zFront: 0.098, category: 'true' },
      { level: 7, yBack: 1.278, yFront: 1.248, maxHalfX: 0.145, zBack: -0.08, zFront: 0.092, category: 'true' },
      { level: 8, yBack: 1.252, yFront: 1.225, maxHalfX: 0.142, zBack: -0.074, zFront: 0.08, category: 'false' },
      { level: 9, yBack: 1.226, yFront: 1.202, maxHalfX: 0.136, zBack: -0.068, zFront: 0.065, category: 'false' },
      { level: 10, yBack: 1.2, yFront: 1.18, maxHalfX: 0.128, zBack: -0.06, zFront: 0.045, category: 'false' },
      { level: 11, yBack: 1.174, yFront: 1.16, maxHalfX: 0.116, zBack: -0.052, zFront: 0.015, category: 'floating' },
      { level: 12, yBack: 1.148, yFront: 1.14, maxHalfX: 0.098, zBack: -0.044, zFront: -0.01, category: 'floating' },
    ] as readonly RibAnchor[],
  },

  pelvis: {
    iliacCrestPeak: [0.14, 1.035, 0.0] as Vec3Tuple,
    asis: [0.125, 0.99, 0.068] as Vec3Tuple,
    ischialTuberosity: [0.065, 0.825, -0.045] as Vec3Tuple,
    pubicSymphysis: [0.0, 0.865, 0.065] as Vec3Tuple,
    acetabulum: [0.095, 0.9, 0.005] as Vec3Tuple,
  },

  upperLimb: {
    sternoclavicular: [0.022, 1.43, 0.092] as Vec3Tuple,
    acromioclavicular: [0.185, 1.44, 0.002] as Vec3Tuple,
    scapulaSuperiorMedial: [0.062, 1.415, -0.088] as Vec3Tuple,
    scapulaInferiorAngle: [0.095, 1.25, -0.092] as Vec3Tuple,
    glenoid: [0.192, 1.41, -0.006] as Vec3Tuple,
    humeralHead: [0.198, 1.408, -0.004] as Vec3Tuple,
    deltoidTuberosity: [0.212, 1.285, 0.005] as Vec3Tuple,
    elbowCenter: [0.222, 1.095, 0.004] as Vec3Tuple,
    medialEpicondyle: [0.205, 1.095, 0.002] as Vec3Tuple,
    lateralEpicondyle: [0.238, 1.095, 0.004] as Vec3Tuple,
    olecranon: [0.215, 1.1, -0.012] as Vec3Tuple,
    radiusProximal: [0.232, 1.088, 0.006] as Vec3Tuple,
    radiusDistal: [0.268, 0.835, 0.022] as Vec3Tuple,
    ulnaProximal: [0.212, 1.095, -0.006] as Vec3Tuple,
    ulnaDistal: [0.236, 0.835, 0.012] as Vec3Tuple,
    wristCenter: [0.252, 0.832, 0.018] as Vec3Tuple,
    handCenter: [0.26, 0.755, 0.026] as Vec3Tuple,
    fingertipDistal: [0.268, 0.67, 0.032] as Vec3Tuple,
  },

  lowerLimb: {
    femoralHead: [0.095, 0.9, 0.004] as Vec3Tuple,
    greaterTrochanter: [0.145, 0.892, -0.006] as Vec3Tuple,
    kneeCenter: [0.09, 0.495, 0.002] as Vec3Tuple,
    patellaCenter: [0.09, 0.505, 0.048] as Vec3Tuple,
    tibiaProximal: [0.085, 0.488, 0.005] as Vec3Tuple,
    tibiaDistal: [0.082, 0.082, 0.005] as Vec3Tuple,
    fibulaProximal: [0.118, 0.468, -0.01] as Vec3Tuple,
    fibulaDistal: [0.115, 0.076, -0.01] as Vec3Tuple,
    ankleCenter: [0.096, 0.08, 0.0] as Vec3Tuple,
    calcaneusHeel: [0.096, 0.025, -0.048] as Vec3Tuple,
    metatarsalHead: [0.096, 0.02, 0.125] as Vec3Tuple,
    toeTip: [0.096, 0.015, 0.178] as Vec3Tuple,
  },

  vascularTrunks: {
    aorticArchPath: [
      [-0.005, 1.335, 0.028],
      [0.0, 1.385, 0.02],
      [0.012, 1.402, 0.002],
      [0.02, 1.382, -0.02],
    ] as readonly Vec3Tuple[],
    brachiocephalicArteryPath: [
      [-0.004, 1.382, 0.02],
      [-0.015, 1.408, 0.02],
      [-0.025, 1.43, 0.018],
    ] as readonly Vec3Tuple[],
    thoracicAortaPath: [
      [0.02, 1.382, -0.02],
      [0.016, 1.28, -0.026],
      [0.01, 1.15, -0.012],
    ] as readonly Vec3Tuple[],
    abdominalAortaPath: [
      [0.01, 1.15, -0.012],
      [0.008, 1.06, 0.004],
      [0.005, 0.98, 0.008],
    ] as readonly Vec3Tuple[],
    svcPath: [
      [-0.02, 1.39, 0.032],
      [-0.02, 1.35, 0.032],
      [-0.02, 1.31, 0.03],
    ] as readonly Vec3Tuple[],
    ivcPath: [
      [-0.014, 0.96, 0.006],
      [-0.014, 1.12, 0.008],
      [-0.016, 1.28, 0.018],
    ] as readonly Vec3Tuple[],
    aorticBifurcation: [0.005, 0.98, 0.008] as Vec3Tuple,
    ivcConfluence: [-0.014, 0.96, 0.006] as Vec3Tuple,
    carotidBifurcationY: 1.54,
    carotidHalfX: 0.026,
    inguinalLigamentY: 0.85,
    adductorHiatusY: 0.56,
  },
} as const;
