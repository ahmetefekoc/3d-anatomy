import * as THREE from 'three';
import { ANATOMY_STRUCTURES } from '../../data/anatomyRegistry';
import { SKELETON_ANCHORS } from '../../data/skeletonAnchors';
import type { AnatomyStructure, Vec3Tuple } from '../../types/anatomy';
import type { AnatomyMaterialPalette } from '../materials/anatomyMaterials';
import {
  createAnnularMuscleGeometry,
  createCurvedSheetMuscleGeometry,
  createFusiformMuscleGeometry,
  createSculptedEllipsoidGeometry,
  createSheetMuscleGeometry,
  mergeAnatomyGeometries,
  mirrorGeometryX,
  registerStructureMesh,
  tagAnatomyMesh,
} from './geometryHelpers';

const { head, thorax, pelvis, upperLimb, lowerLimb } = SKELETON_ANCHORS;

function smoothEdgeTendon(u: number, v: number, uThresh = 0.16, vThresh = 0.18): number {
  const du = Math.min(u, 1 - u);
  const dv = Math.min(v, 1 - v);
  const tu = du < uThresh ? 1 - du / uThresh : 0;
  const tv = dv < vThresh ? 1 - dv / vThresh : 0;
  return Math.max(tu, tv);
}

function buildFrontalisMuscle(): THREE.BufferGeometry {
  return createCurvedSheetMuscleGeometry({
    uSegments: 8,
    vSegments: 6,
    vertexColors: true,
    sampleSurface: (u, v) => {
      // u: -X -> +X, v: brow -> hairline
      const x = -0.046 + u * 0.092;
      const y = 1.676 + v * 0.058;
      const curveZ = 0.086 - (x * x) * 3.8 - v * 0.016;
      const centerSplit = Math.abs(x) < 0.008 ? 0.6 : 1.0;
      const tendon = v > 0.72 ? (v - 0.72) / 0.28 : v < 0.12 ? 0.35 : 0;
      return {
        position: [x, y, curveZ],
        thickness: 0.004 * centerSplit,
        tendon,
      };
    },
  });
}

function buildLeftTemporalisMuscle(): THREE.BufferGeometry {
  return createCurvedSheetMuscleGeometry({
    uSegments: 6,
    vSegments: 6,
    vertexColors: true,
    sampleSurface: (u, v) => {
      // Fan-shaped origin on temporal fossa converging down onto coronoid process
      const fanWidth = 0.088 * (0.22 + 0.78 * v);
      const zCenter = 0.005 + (1 - v) * 0.02;
      const z = zCenter + (u - 0.5) * fanWidth;
      const y = 1.595 + v * 0.1;
      const x = 0.079 - (1 - v) * 0.016 + Math.sin(v * Math.PI) * 0.005;
      const tendon = v < 0.28 ? 1 - v / 0.28 : v > 0.84 ? (v - 0.84) / 0.16 : 0;
      return {
        position: [x, y, z],
        thickness: 0.0055 + Math.sin(v * Math.PI) * 0.003,
        tendon,
      };
    },
  });
}

function buildLeftMasseterMuscle(): THREE.BufferGeometry {
  return createFusiformMuscleGeometry(
    [
      [0.064, 1.615, 0.048],
      [0.066, 1.582, 0.042],
      [0.061, 1.548, 0.032],
    ],
    0.0085,
    0.016,
    {
      tendonStart: 0.2,
      tendonEnd: 0.82,
      startScale: 0.75,
      endScale: 0.72,
      referenceAxis: [0, 0, 1],
    },
  );
}

function buildLeftOrbicularisOculiMuscle(): THREE.BufferGeometry {
  return createAnnularMuscleGeometry(
    [head.orbit[0], head.orbit[1], head.orbit[2] + 0.008],
    0.017,
    0.013,
    0.0042,
    0.55,
  );
}

function buildOrbicularisOrisMuscle(): THREE.BufferGeometry {
  return createAnnularMuscleGeometry(
    [0, head.mouth[1], head.mouth[2] + 0.004],
    0.022,
    0.01,
    0.0048,
    0.58,
  );
}

function buildLeftScmMuscle(): THREE.BufferGeometry {
  // Strictly superficial and lateral to vessel_hn_jugularis_interna (|X|~0.034, Z~0.011),
  // and deep to vessel_hn_jugularis_externa (|X|~0.056, Z~0.034) at Y in [1.48, 1.55].
  const sternalHead = createFusiformMuscleGeometry(
    [
      [0.017, thorax.manubriumTop[1], 0.09],
      [0.048, 1.515, 0.027],
      [head.mastoid[0], head.mastoid[1], head.mastoid[2]],
    ],
    0.0085,
    0.006,
    {
      tendonStart: 0.16,
      tendonEnd: 0.84,
      startScale: 0.45,
      endScale: 0.55,
    },
  );

  const clavicularHead = createFusiformMuscleGeometry(
    [
      [0.048, 1.434, 0.072],
      [0.052, 1.515, 0.024],
      [head.mastoid[0], head.mastoid[1], head.mastoid[2]],
    ],
    0.008,
    0.0055,
    {
      tendonStart: 0.18,
      tendonEnd: 0.84,
      startScale: 0.55,
      endScale: 0.5,
    },
  );

  return mergeAnatomyGeometries([sternalHead, clavicularHead]);
}

function buildLeftScaleniMuscle(): THREE.BufferGeometry {
  // Deep lateral neck muscles (depth 3) between cervical transverse processes and ribs 1-2
  const ant = createFusiformMuscleGeometry(
    [
      [0.026, 1.522, -0.007],
      [0.04, 1.472, 0.008],
      [0.054, 1.422, 0.015],
    ],
    0.006,
    0.0055,
    { tendonStart: 0.18, tendonEnd: 0.82 },
  );
  const med = createFusiformMuscleGeometry(
    [
      [0.026, 1.53, -0.016],
      [0.044, 1.475, -0.01],
      [0.062, 1.424, -0.009],
    ],
    0.0065,
    0.006,
    { tendonStart: 0.18, tendonEnd: 0.82 },
  );
  const post = createFusiformMuscleGeometry(
    [
      [0.0275, 1.495, -0.022],
      [0.046, 1.448, -0.017],
      [0.066, 1.404, -0.016],
    ],
    0.0058,
    0.0058,
    { tendonStart: 0.18, tendonEnd: 0.82 },
  );

  return mergeAnatomyGeometries([ant, med, post]);
}

function buildLeftPectoralisMajorMuscle(): THREE.BufferGeometry {
  // Curved fan sheet from clavicle/sternum over ribcage (+18 mm outside ribs) to humerus
  const grid: Vec3Tuple[][] = [
    [
      [0.014, 1.42, 0.114],
      [0.075, 1.43, 0.108],
      [0.14, 1.41, 0.078],
      [0.195, 1.352, 0.024],
    ],
    [
      [0.014, 1.365, 0.125],
      [0.088, 1.365, 0.128],
      [0.148, 1.36, 0.086],
      [0.195, 1.345, 0.022],
    ],
    [
      [0.014, 1.31, 0.124],
      [0.088, 1.315, 0.126],
      [0.146, 1.325, 0.084],
      [0.195, 1.338, 0.02],
    ],
    [
      [0.018, 1.26, 0.116],
      [0.082, 1.27, 0.116],
      [0.138, 1.3, 0.076],
      [0.195, 1.332, 0.02],
    ],
  ];

  return createSheetMuscleGeometry(
    grid,
    (u, v) => 0.009 + Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.011,
    (u, v) => {
      if (u > 0.78) return (u - 0.78) / 0.22;
      if (u < 0.14) return (0.14 - u) / 0.14;
      return smoothEdgeTendon(u, v, 0.12, 0.12) * 0.6;
    },
    { uSegments: 10, vSegments: 8 },
  );
}

function buildLeftRectusAbdominisMuscle(): THREE.BufferGeometry {
  // Segmented strap with 3 tendinous intersections
  return createFusiformMuscleGeometry(
    [
      [0.042, 1.24, 0.106],
      [0.038, 1.15, 0.11],
      [0.034, 1.055, 0.108],
      [0.03, 0.96, 0.095],
      [0.024, 0.875, 0.072],
    ],
    0.026,
    0.01,
    {
      tendonStart: 0.14,
      tendonEnd: 0.84,
      intersections: [0.24, 0.48, 0.72],
      startScale: 0.65,
      endScale: 0.5,
    },
  );
}

function buildLeftObliquusExternusMuscle(): THREE.BufferGeometry {
  // Lateral abdominal wall sheet from lower ribs to iliac crest & linea semilunaris
  const grid: Vec3Tuple[][] = [
    [
      [0.14, 1.23, 0.04],
      [0.115, 1.23, 0.085],
      [0.072, 1.225, 0.102],
    ],
    [
      [0.142, 1.12, 0.015],
      [0.124, 1.115, 0.066],
      [0.072, 1.105, 0.1],
    ],
    [
      [0.138, 1.025, 0.005],
      [0.125, 0.995, 0.068],
      [0.066, 0.96, 0.092],
    ],
  ];

  return createSheetMuscleGeometry(
    grid,
    (u, v) => 0.008 + Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.007,
    (u, v) => {
      // Anterior aponeurosis toward linea semilunaris (u > 0.72)
      if (u > 0.72) return (u - 0.72) / 0.28;
      return smoothEdgeTendon(u, v, 0.15, 0.16) * 0.7;
    },
    { uSegments: 8, vSegments: 8 },
  );
}

function buildLeftSerratusAnteriorMuscle(): THREE.BufferGeometry {
  // Lateral chest wall (depth 3) between upper 8 ribs and medial scapula
  const grid: Vec3Tuple[][] = [
    [
      [0.085, 1.385, -0.072],
      [0.138, 1.375, -0.01],
      [0.128, 1.35, 0.055],
    ],
    [
      [0.092, 1.315, -0.084],
      [0.15, 1.295, -0.005],
      [0.14, 1.275, 0.06],
    ],
    [
      [0.098, 1.245, -0.082],
      [0.148, 1.22, -0.002],
      [0.135, 1.195, 0.052],
    ],
  ];

  return createSheetMuscleGeometry(
    grid,
    (u, v) => 0.007 + Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.005,
    (u, v) => smoothEdgeTendon(u, v, 0.18, 0.18),
    { uSegments: 8, vSegments: 8 },
  );
}

function buildLeftTrapeziusMuscle(): THREE.BufferGeometry {
  // Diamond dorsal sheet from occipital/C7-T12 to acromion/scapular spine
  const grid: Vec3Tuple[][] = [
    [
      [0.008, 1.6, -0.086],
      [0.036, 1.54, -0.068],
      [0.072, 1.465, -0.038],
    ],
    [
      [0.01, 1.445, -0.074],
      [0.095, 1.435, -0.065],
      [0.18, 1.435, -0.022],
    ],
    [
      [0.01, 1.31, -0.096],
      [0.072, 1.355, -0.098],
      [0.125, 1.395, -0.074],
    ],
    [
      [0.01, 1.155, -0.082],
      [0.042, 1.26, -0.096],
      [0.078, 1.36, -0.096],
    ],
  ];

  return createSheetMuscleGeometry(
    grid,
    (u, v) => 0.007 + Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.007,
    (u, v) => {
      if (u < 0.18) return 1 - u / 0.18;
      if (u > 0.84) return (u - 0.84) / 0.16;
      return smoothEdgeTendon(u, v, 0.15, 0.15) * 0.7;
    },
    { uSegments: 8, vSegments: 10 },
  );
}

function buildLeftLatissimusDorsiMuscle(): THREE.BufferGeometry {
  // Broad lower-back sheet from thoracolumbar fascia / iliac crest to proximal humerus
  const grid: Vec3Tuple[][] = [
    [
      [0.016, 1.25, -0.086],
      [0.1, 1.275, -0.088],
      [0.19, 1.33, -0.006],
    ],
    [
      [0.018, 1.13, -0.075],
      [0.105, 1.175, -0.078],
      [0.175, 1.28, -0.025],
    ],
    [
      [0.02, 1.0, -0.068],
      [0.095, 1.04, -0.062],
      [0.14, 1.13, -0.035],
    ],
  ];

  return createSheetMuscleGeometry(
    grid,
    (u, v) => 0.007 + Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.006,
    (u, v) => {
      // Thoracolumbar fascia aponeurosis (u < 0.28, v > 0.45) + humeral tendon (u > 0.8)
      if (u < 0.25 && v > 0.4) return 0.9;
      if (u > 0.82) return (u - 0.82) / 0.18;
      return smoothEdgeTendon(u, v, 0.16, 0.16) * 0.7;
    },
    { uSegments: 8, vSegments: 8 },
  );
}

function buildLeftErectorSpinaeMuscle(): THREE.BufferGeometry {
  // Paraspinal column (depth 3) from sacrum/ilium along lumbar & thoracic spine to upper neck
  return createFusiformMuscleGeometry(
    [
      [0.032, 0.94, -0.056],
      [0.036, 1.08, -0.052],
      [0.036, 1.26, -0.086],
      [0.034, 1.41, -0.056],
      [0.032, 1.49, -0.036],
    ],
    0.018,
    0.014,
    {
      tendonStart: 0.14,
      tendonEnd: 0.88,
      startScale: 0.75,
      endScale: 0.45,
      tubularSegments: 28,
    },
  );
}

function buildLeftIntercostalesMuscle(): THREE.BufferGeometry {
  // 10 curved rib-space muscle bands filling spaces between ribs 1..11
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 10; i++) {
    const rTop = thorax.ribs[i];
    const rBot = thorax.ribs[i + 1];
    const halfXTop = rTop.maxHalfX - 0.004;
    const halfXBot = rBot.maxHalfX - 0.004;

    const grid: Vec3Tuple[][] = [
      [
        [0.035, rTop.yBack - 0.002, rTop.zBack + 0.002],
        [halfXTop, (rTop.yBack + rTop.yFront) * 0.5, (rTop.zBack + rTop.zFront) * 0.5 + 0.008],
        [0.032, rTop.yFront, rTop.zFront - 0.002],
      ],
      [
        [0.035, rBot.yBack + 0.002, rBot.zBack + 0.002],
        [halfXBot, (rBot.yBack + rBot.yFront) * 0.5, (rBot.zBack + rBot.zFront) * 0.5 + 0.008],
        [0.032, rBot.yFront, rBot.zFront - 0.002],
      ],
    ];

    parts.push(
      createSheetMuscleGeometry(
        grid,
        () => 0.0045,
        (u, v) => smoothEdgeTendon(u, v, 0.12, 0.25) * 0.5,
        { uSegments: 8, vSegments: 3 },
      ),
    );
  }
  return mergeAnatomyGeometries(parts);
}

function buildLeftDeltoideusMuscle(): THREE.BufferGeometry {
  // 3 heads (anterior clavicular, lateral acromial, posterior spinal) converging to deltoidTuberosity
  const ant = createFusiformMuscleGeometry(
    [
      [0.145, 1.435, 0.034],
      [0.205, 1.385, 0.028],
      upperLimb.deltoidTuberosity,
    ],
    0.015,
    0.014,
    { tendonStart: 0.14, tendonEnd: 0.84, startScale: 0.65, endScale: 0.4 },
  );

  const mid = createFusiformMuscleGeometry(
    [
      [0.186, 1.442, 0.002],
      [0.228, 1.375, 0.002],
      upperLimb.deltoidTuberosity,
    ],
    0.018,
    0.018,
    { tendonStart: 0.14, tendonEnd: 0.84, startScale: 0.65, endScale: 0.4 },
  );

  const post = createFusiformMuscleGeometry(
    [
      [0.135, 1.412, -0.056],
      [0.205, 1.375, -0.028],
      upperLimb.deltoidTuberosity,
    ],
    0.015,
    0.014,
    { tendonStart: 0.14, tendonEnd: 0.84, startScale: 0.65, endScale: 0.4 },
  );

  return mergeAnatomyGeometries([ant, mid, post]);
}

function buildLeftBicepsBrachiiMuscle(): THREE.BufferGeometry {
  // Anterior arm (wraps outside a. brachialis [maxZ ~ 0.021] and humerus [maxZ ~ 0.015])
  const shortHead = createFusiformMuscleGeometry(
    [
      [0.172, 1.405, 0.018],
      [0.208, 1.24, 0.034],
      [0.228, 1.09, 0.018],
    ],
    0.014,
    0.015,
    { tendonStart: 0.18, tendonEnd: 0.82, startScale: 0.35, endScale: 0.3 },
  );

  const longHead = createFusiformMuscleGeometry(
    [
      [0.202, 1.405, 0.01],
      [0.222, 1.24, 0.034],
      [0.23, 1.088, 0.015],
    ],
    0.015,
    0.015,
    { tendonStart: 0.2, tendonEnd: 0.82, startScale: 0.32, endScale: 0.3 },
  );

  return mergeAnatomyGeometries([shortHead, longHead]);
}

function buildLeftTricepsBrachiiMuscle(): THREE.BufferGeometry {
  const longHead = createFusiformMuscleGeometry(
    [
      [0.186, 1.385, -0.014],
      [0.205, 1.24, -0.03],
      upperLimb.olecranon,
    ],
    0.015,
    0.014,
    { tendonStart: 0.16, tendonEnd: 0.78 },
  );

  const lateralHead = createFusiformMuscleGeometry(
    [
      [0.222, 1.34, -0.016],
      [0.226, 1.23, -0.026],
      upperLimb.olecranon,
    ],
    0.014,
    0.013,
    { tendonStart: 0.16, tendonEnd: 0.78 },
  );

  const medialHead = createFusiformMuscleGeometry(
    [
      [0.212, 1.28, -0.016],
      [0.214, 1.19, -0.02],
      upperLimb.olecranon,
    ],
    0.013,
    0.011,
    { tendonStart: 0.16, tendonEnd: 0.8 },
  );

  return mergeAnatomyGeometries([longHead, lateralHead, medialHead]);
}

function buildLeftBrachioradialisMuscle(): THREE.BufferGeometry {
  return createFusiformMuscleGeometry(
    [
      [0.236, 1.135, 0.008],
      [0.258, 1.01, 0.022],
      [0.27, 0.855, 0.022],
    ],
    0.012,
    0.011,
    { tendonStart: 0.14, tendonEnd: 0.72, startScale: 0.4, endScale: 0.28 },
  );
}

function buildLeftFlexoresAntebrachiiMuscle(): THREE.BufferGeometry {
  const radialFlexor = createFusiformMuscleGeometry(
    [
      upperLimb.medialEpicondyle,
      [0.23, 0.98, 0.032],
      [0.252, 0.84, 0.026],
    ],
    0.013,
    0.012,
    { tendonStart: 0.14, tendonEnd: 0.74 },
  );

  const ulnarFlexor = createFusiformMuscleGeometry(
    [
      upperLimb.medialEpicondyle,
      [0.224, 0.96, 0.024],
      [0.238, 0.84, 0.02],
    ],
    0.012,
    0.011,
    { tendonStart: 0.14, tendonEnd: 0.74 },
  );

  return mergeAnatomyGeometries([radialFlexor, ulnarFlexor]);
}

function buildLeftExtensoresAntebrachiiMuscle(): THREE.BufferGeometry {
  const radialExt = createFusiformMuscleGeometry(
    [
      upperLimb.lateralEpicondyle,
      [0.246, 0.98, -0.012],
      [0.258, 0.835, 0.006],
    ],
    0.012,
    0.011,
    { tendonStart: 0.14, tendonEnd: 0.74 },
  );

  const ulnarExt = createFusiformMuscleGeometry(
    [
      upperLimb.lateralEpicondyle,
      [0.235, 0.96, -0.016],
      [0.242, 0.835, 0.002],
    ],
    0.011,
    0.01,
    { tendonStart: 0.14, tendonEnd: 0.74 },
  );

  return mergeAnatomyGeometries([radialExt, ulnarExt]);
}

function buildLeftGluteusMaximusMuscle(): THREE.BufferGeometry {
  const grid: Vec3Tuple[][] = [
    [
      [0.028, 0.96, -0.068],
      [0.095, 0.955, -0.072],
      [0.148, 0.92, -0.035],
    ],
    [
      [0.032, 0.895, -0.078],
      [0.098, 0.89, -0.088],
      [0.156, 0.875, -0.028],
    ],
    [
      [0.048, 0.825, -0.065],
      [0.102, 0.82, -0.072],
      [0.148, 0.825, -0.018],
    ],
  ];

  return createSheetMuscleGeometry(
    grid,
    (u, v) => 0.012 + Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.016,
    (u, v) => {
      if (u > 0.8) return (u - 0.8) / 0.2;
      return smoothEdgeTendon(u, v, 0.15, 0.15) * 0.6;
    },
    { uSegments: 8, vSegments: 8 },
  );
}

function buildLeftGluteusMediusMuscle(): THREE.BufferGeometry {
  // Deep lateral hip abductor (depth 3) from iliac wing to greaterTrochanter
  const grid: Vec3Tuple[][] = [
    [
      [0.105, 1.01, -0.036],
      [0.136, 1.022, 0.0],
      [0.125, 0.995, 0.042],
    ],
    [
      [0.122, 0.955, -0.03],
      [0.148, 0.96, 0.0],
      [0.138, 0.945, 0.032],
    ],
    [
      [0.14, 0.9, -0.014],
      [pelvis.acetabulum[0] + 0.052, 0.894, -0.004],
      [0.142, 0.9, 0.008],
    ],
  ];

  return createSheetMuscleGeometry(
    grid,
    (u, v) => 0.009 + Math.sin(v * Math.PI) * Math.sin(u * Math.PI) * 0.008,
    (u, v) => (v > 0.72 ? (v - 0.72) / 0.28 : smoothEdgeTendon(u, v, 0.15, 0.14) * 0.5),
    { uSegments: 6, vSegments: 6 },
  );
}

function buildLeftQuadricepsMuscle(): THREE.BufferGeometry {
  // 4 heads wrapping anterior thigh cleanly outside femur (maxZ ~ 0.030)
  const rectusFemoris = createFusiformMuscleGeometry(
    [
      [0.115, 0.965, 0.06],
      [0.104, 0.73, 0.055],
      [lowerLimb.patellaCenter[0], lowerLimb.patellaCenter[1] + 0.01, lowerLimb.patellaCenter[2] + 0.004],
    ],
    0.02,
    0.016,
    { tendonStart: 0.16, tendonEnd: 0.78 },
  );

  const vastusLateralis = createFusiformMuscleGeometry(
    [
      [0.138, 0.87, 0.01],
      [0.134, 0.71, 0.026],
      [0.104, 0.51, 0.042],
    ],
    0.02,
    0.018,
    { tendonStart: 0.16, tendonEnd: 0.8 },
  );

  const vastusMedialis = createFusiformMuscleGeometry(
    [
      [0.09, 0.79, 0.024],
      [0.076, 0.63, 0.034],
      [0.078, 0.51, 0.04],
    ],
    0.018,
    0.016,
    { tendonStart: 0.16, tendonEnd: 0.8 },
  );

  const vastusIntermedius = createFusiformMuscleGeometry(
    [
      [0.112, 0.84, 0.026],
      [0.104, 0.68, 0.032],
      [0.09, 0.505, 0.044],
      [lowerLimb.tibiaProximal[0], 0.452, 0.03],
    ],
    0.017,
    0.013,
    { tendonStart: 0.16, tendonEnd: 0.72 },
  );

  return mergeAnatomyGeometries([
    rectusFemoris,
    vastusLateralis,
    vastusMedialis,
    vastusIntermedius,
  ]);
}

function buildLeftSartoriusMuscle(): THREE.BufferGeometry {
  // Diagonal strap from ASIS across anterior thigh to pes anserinus
  return createFusiformMuscleGeometry(
    [
      pelvis.asis,
      [0.095, 0.76, 0.058],
      [0.072, 0.6, 0.034],
      [0.07, 0.465, 0.014],
    ],
    0.011,
    0.007,
    {
      tendonStart: 0.12,
      tendonEnd: 0.82,
      startScale: 0.55,
      endScale: 0.4,
      tubularSegments: 28,
    },
  );
}

function buildLeftAdductoresMuscle(): THREE.BufferGeometry {
  // Deep medial thigh compartment (depth 3)
  const longus = createFusiformMuscleGeometry(
    [
      [0.025, 0.855, 0.05],
      [0.056, 0.75, 0.02],
      [0.092, 0.64, 0.004],
    ],
    0.016,
    0.014,
    { tendonStart: 0.16, tendonEnd: 0.82 },
  );

  const magnus = createFusiformMuscleGeometry(
    [
      [0.048, 0.83, -0.02],
      [0.062, 0.71, -0.006],
      [0.084, 0.56, -0.004],
    ],
    0.018,
    0.016,
    { tendonStart: 0.16, tendonEnd: 0.82 },
  );

  return mergeAnatomyGeometries([longus, magnus]);
}

function buildLeftHamstringsMuscle(): THREE.BufferGeometry {
  // Posterior thigh split distally around popliteal fossa so a./v. poplitea remain exposed
  const bicepsFemoris = createFusiformMuscleGeometry(
    [
      pelvis.ischialTuberosity,
      [0.108, 0.68, -0.048],
      [0.116, 0.56, -0.034],
      [lowerLimb.fibulaProximal[0], lowerLimb.fibulaProximal[1], lowerLimb.fibulaProximal[2]],
    ],
    0.018,
    0.016,
    { tendonStart: 0.16, tendonEnd: 0.78 },
  );

  const semitendinosus = createFusiformMuscleGeometry(
    [
      pelvis.ischialTuberosity,
      [0.082, 0.68, -0.046],
      [0.072, 0.56, -0.032],
      [0.072, 0.47, -0.008],
    ],
    0.017,
    0.015,
    { tendonStart: 0.16, tendonEnd: 0.76 },
  );

  return mergeAnatomyGeometries([bicepsFemoris, semitendinosus]);
}

function buildLeftTibialisAnteriorMuscle(): THREE.BufferGeometry {
  return createFusiformMuscleGeometry(
    [
      [0.102, 0.455, 0.024],
      [0.106, 0.3, 0.038],
      [0.098, 0.14, 0.026],
      [0.076, 0.042, 0.068],
    ],
    0.014,
    0.013,
    { tendonStart: 0.14, tendonEnd: 0.68, startScale: 0.45, endScale: 0.25 },
  );
}

function buildLeftTricepsSuraeMuscle(): THREE.BufferGeometry {
  // Medial + lateral gastrocnemius heads + deeper soleus tapering into Achilles tendon
  const medGastroc = createFusiformMuscleGeometry(
    [
      [0.076, 0.485, -0.016],
      [0.08, 0.36, -0.046],
      [0.094, 0.2, -0.042],
      [lowerLimb.calcaneusHeel[0], 0.034, lowerLimb.calcaneusHeel[2]],
    ],
    0.018,
    0.017,
    { tendonStart: 0.12, tendonEnd: 0.62, startScale: 0.42, endScale: 0.32 },
  );

  const latGastroc = createFusiformMuscleGeometry(
    [
      [0.112, 0.485, -0.016],
      [0.112, 0.36, -0.045],
      [0.098, 0.2, -0.042],
      [lowerLimb.calcaneusHeel[0], 0.034, lowerLimb.calcaneusHeel[2]],
    ],
    0.017,
    0.016,
    { tendonStart: 0.12, tendonEnd: 0.62, startScale: 0.42, endScale: 0.32 },
  );

  const soleus = createFusiformMuscleGeometry(
    [
      [0.098, 0.44, -0.018],
      [0.096, 0.29, -0.038],
      [lowerLimb.calcaneusHeel[0], 0.034, lowerLimb.calcaneusHeel[2]],
    ],
    0.02,
    0.014,
    { tendonStart: 0.14, tendonEnd: 0.68, startScale: 0.45, endScale: 0.32 },
  );

  return mergeAnatomyGeometries([medGastroc, latGastroc, soleus]);
}

function buildMuscleGeometryById(
  baseId: string,
  laterality: AnatomyStructure['laterality'],
  boundsCenter: Vec3Tuple,
): THREE.BufferGeometry {
  let leftGeom: THREE.BufferGeometry;

  switch (baseId) {
    case 'muscle_hn_frontalis':
      return buildFrontalisMuscle();
    case 'muscle_hn_orbicularis_oris':
      return buildOrbicularisOrisMuscle();

    case 'muscle_hn_temporalis':
      leftGeom = buildLeftTemporalisMuscle();
      break;
    case 'muscle_hn_masseter':
      leftGeom = buildLeftMasseterMuscle();
      break;
    case 'muscle_hn_orbicularis_oculi':
      leftGeom = buildLeftOrbicularisOculiMuscle();
      break;
    case 'muscle_hn_scm':
      leftGeom = buildLeftScmMuscle();
      break;
    case 'muscle_hn_scaleni':
      leftGeom = buildLeftScaleniMuscle();
      break;
    case 'muscle_tr_pectoralis_major':
      leftGeom = buildLeftPectoralisMajorMuscle();
      break;
    case 'muscle_tr_rectus_abdominis':
      leftGeom = buildLeftRectusAbdominisMuscle();
      break;
    case 'muscle_tr_obliquus_externus':
      leftGeom = buildLeftObliquusExternusMuscle();
      break;
    case 'muscle_tr_serratus_anterior':
      leftGeom = buildLeftSerratusAnteriorMuscle();
      break;
    case 'muscle_tr_trapezius':
      leftGeom = buildLeftTrapeziusMuscle();
      break;
    case 'muscle_tr_latissimus_dorsi':
      leftGeom = buildLeftLatissimusDorsiMuscle();
      break;
    case 'muscle_tr_erector_spinae':
      leftGeom = buildLeftErectorSpinaeMuscle();
      break;
    case 'muscle_tr_intercostales':
      leftGeom = buildLeftIntercostalesMuscle();
      break;
    case 'muscle_ul_deltoideus':
      leftGeom = buildLeftDeltoideusMuscle();
      break;
    case 'muscle_ul_biceps_brachii':
      leftGeom = buildLeftBicepsBrachiiMuscle();
      break;
    case 'muscle_ul_triceps_brachii':
      leftGeom = buildLeftTricepsBrachiiMuscle();
      break;
    case 'muscle_ul_brachioradialis':
      leftGeom = buildLeftBrachioradialisMuscle();
      break;
    case 'muscle_ul_flexores_antebrachii':
      leftGeom = buildLeftFlexoresAntebrachiiMuscle();
      break;
    case 'muscle_ul_extensores_antebrachii':
      leftGeom = buildLeftExtensoresAntebrachiiMuscle();
      break;
    case 'muscle_ll_gluteus_maximus':
      leftGeom = buildLeftGluteusMaximusMuscle();
      break;
    case 'muscle_ll_gluteus_medius':
      leftGeom = buildLeftGluteusMediusMuscle();
      break;
    case 'muscle_ll_quadriceps':
      leftGeom = buildLeftQuadricepsMuscle();
      break;
    case 'muscle_ll_sartorius':
      leftGeom = buildLeftSartoriusMuscle();
      break;
    case 'muscle_ll_adductores':
      leftGeom = buildLeftAdductoresMuscle();
      break;
    case 'muscle_ll_hamstrings':
      leftGeom = buildLeftHamstringsMuscle();
      break;
    case 'muscle_ll_tibialis_anterior':
      leftGeom = buildLeftTibialisAnteriorMuscle();
      break;
    case 'muscle_ll_triceps_surae':
      leftGeom = buildLeftTricepsSuraeMuscle();
      break;
    default: {
      const g = createSculptedEllipsoidGeometry([0.008, 0.012, 0.008], 8, 6).translate(
        laterality === 'midline' ? boundsCenter[0] : Math.abs(boundsCenter[0]),
        boundsCenter[1],
        boundsCenter[2],
      );
      const count = g.getAttribute('position').count;
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        colors[i * 3] = 0.66;
        colors[i * 3 + 1] = 0.17;
        colors[i * 3 + 2] = 0.2;
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      if (laterality === 'midline') {
        return g;
      }
      leftGeom = g;
      break;
    }
  }

  if (laterality === 'right') {
    const mirrored = mirrorGeometryX(leftGeom);
    leftGeom.dispose();
    return mirrored;
  }
  return leftGeom;
}

export function buildMuscularLayer(
  palette: AnatomyMaterialPalette,
  meshByStructureId: Map<string, THREE.Object3D[]>,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'layer_muscle';

  const muscleStructures = ANATOMY_STRUCTURES.filter((s) => s.system === 'muscle');

  for (const structure of muscleStructures) {
    const geometry = buildMuscleGeometryById(
      structure.baseId,
      structure.laterality,
      structure.boundsCenter,
    );
    const material = palette.createMaterialForStructure(structure);
    const mesh = new THREE.Mesh(geometry, material);
    tagAnatomyMesh(mesh, structure);
    registerStructureMesh(meshByStructureId, structure, mesh);
    group.add(mesh);
  }

  return group;
}
