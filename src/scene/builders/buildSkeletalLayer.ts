import * as THREE from 'three';
import { ANATOMY_STRUCTURES } from '../../data/anatomyRegistry';
import { SKELETON_ANCHORS } from '../../data/skeletonAnchors';
import type { AnatomyStructure, Vec3Tuple } from '../../types/anatomy';
import type { AnatomyMaterialPalette } from '../materials/anatomyMaterials';
import {
  createCurvedSheetMuscleGeometry,
  createSculptedEllipsoidGeometry,
  createSphericalPatchShellGeometry,
  createSweptLoftGeometry,
  mergeAnatomyGeometries,
  mirrorGeometryX,
  registerStructureMesh,
  tagAnatomyMesh,
} from './geometryHelpers';

const { head, spine, thorax, pelvis, upperLimb, lowerLimb } = SKELETON_ANCHORS;

function buildFrontalBone(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Frontal squama dome
  parts.push(
    createSphericalPatchShellGeometry({
      center: [0, 1.66, 0.004],
      radii: [0.068, 0.088, 0.082],
      thickness: 0.006,
      phiMin: -0.92,
      phiMax: 0.92,
      thetaMin: 0.24,
      thetaMax: 1.06,
      uSegments: 10,
      vSegments: 12,
    }),
  );

  // Bilateral supraorbital brow ridges + glabella bridge
  parts.push(
    createSweptLoftGeometry({
      points: [
        [-0.044, 1.668, 0.066],
        [-0.024, 1.674, 0.078],
        [0, 1.67, 0.081],
        [0.024, 1.674, 0.078],
        [0.044, 1.668, 0.066],
      ],
      stations: [
        { t: 0, rx: 0.005, rz: 0.006 },
        { t: 0.5, rx: 0.007, rz: 0.008 },
        { t: 1, rx: 0.005, rz: 0.006 },
      ],
      tubularSegments: 16,
      radialSegments: 10,
      referenceAxis: [0, 1, 0],
    }),
  );

  // Nasal bridge stub
  parts.push(
    createSweptLoftGeometry({
      points: [
        [0, 1.666, 0.08],
        [0, 1.646, 0.086],
      ],
      stations: [
        { t: 0, rx: 0.007, rz: 0.006 },
        { t: 1, rx: 0.0055, rz: 0.0045 },
      ],
      tubularSegments: 8,
      radialSegments: 8,
      referenceAxis: [0, 0, 1],
    }),
  );

  return mergeAnatomyGeometries(parts);
}

function buildLeftParietalBone(): THREE.BufferGeometry {
  // Top reaches Y = 1.66 + 0.097 + 0.003 = 1.760 (cranial vertex)
  return createSphericalPatchShellGeometry({
    center: [0, 1.66, -0.005],
    radii: [0.073, 0.097, 0.087],
    thickness: 0.006,
    phiMin: 0.05,
    phiMax: 1.48,
    thetaMin: 0.08,
    thetaMax: 0.96,
    uSegments: 10,
    vSegments: 12,
  });
}

function buildLeftTemporalBone(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Squamous temporal plate
  parts.push(
    createSphericalPatchShellGeometry({
      center: [0, 1.64, -0.008],
      radii: [0.074, 0.082, 0.084],
      thickness: 0.0055,
      phiMin: 1.25,
      phiMax: 2.15,
      thetaMin: 0.98,
      thetaMax: 1.62,
      uSegments: 8,
      vSegments: 10,
    }),
  );

  // Mastoid process at SKELETON_ANCHORS.head.mastoid
  const mastoid = createSculptedEllipsoidGeometry([0.011, 0.018, 0.011], 10, 10, (v) => {
    if (v.y < 0) {
      v.x *= 0.65;
      v.z *= 0.65;
    }
  });
  mastoid.translate(head.mastoid[0], head.mastoid[1] - 0.004, head.mastoid[2]);
  parts.push(mastoid);

  // Zygomatic process bridging temporal squama to TMJ / zygomatic arch
  parts.push(
    createSweptLoftGeometry({
      points: [
        [0.071, 1.612, -0.004],
        [0.068, 1.612, 0.014],
        [0.065, 1.614, 0.034],
      ],
      stations: [
        { t: 0, rx: 0.004, rz: 0.006 },
        { t: 1, rx: 0.0035, rz: 0.005 },
      ],
      tubularSegments: 10,
      radialSegments: 8,
      referenceAxis: [0, 1, 0],
    }),
  );

  return mergeAnatomyGeometries(parts);
}

function buildOccipitalBone(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Posterior-inferior cranial vault shell
  parts.push(
    createSphericalPatchShellGeometry({
      center: [0, 1.655, -0.008],
      radii: [0.068, 0.088, 0.082],
      thickness: 0.006,
      phiMin: 2.25,
      phiMax: 4.03,
      thetaMin: 0.92,
      thetaMax: 1.78,
      uSegments: 10,
      vSegments: 12,
    }),
  );

  // External occipital protuberance
  const eop = createSculptedEllipsoidGeometry([0.016, 0.014, 0.01], 10, 8);
  eop.translate(
    head.occipitalProtuberance[0],
    head.occipitalProtuberance[1],
    head.occipitalProtuberance[2] + 0.004,
  );
  parts.push(eop);

  // Foramen magnum base ring above C1 (wide enough to clear a. vertebralis & v. jugularis interna by >= 4 mm)
  parts.push(
    createSweptLoftGeometry({
      points: [
        [-0.032, 1.575, -0.038],
        [-0.027, 1.573, -0.019],
        [0, 1.57, -0.013],
        [0.027, 1.573, -0.019],
        [0.032, 1.575, -0.038],
      ],
      stations: [
        { t: 0, rx: 0.005, rz: 0.005 },
        { t: 0.5, rx: 0.006, rz: 0.005 },
        { t: 1, rx: 0.005, rz: 0.005 },
      ],
      tubularSegments: 16,
      radialSegments: 8,
      referenceAxis: [0, 1, 0],
    }),
  );

  return mergeAnatomyGeometries(parts);
}

function buildLeftZygomaticBone(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Malar prominence
  const body = createSculptedEllipsoidGeometry([0.014, 0.016, 0.012], 12, 10);
  body.translate(head.zygomatic[0], head.zygomatic[1], head.zygomatic[2]);
  parts.push(body);

  // Lateral orbital rim + frontal process
  parts.push(
    createSweptLoftGeometry({
      points: [
        [0.034, 1.628, 0.077],
        [0.052, 1.632, 0.072],
        [0.056, 1.652, 0.068],
      ],
      stations: [
        { t: 0, rx: 0.004, rz: 0.005 },
        { t: 0.5, rx: 0.005, rz: 0.006 },
        { t: 1, rx: 0.004, rz: 0.005 },
      ],
      tubularSegments: 10,
      radialSegments: 8,
      referenceAxis: [0, 0, 1],
    }),
  );

  // Zygomatic arch connecting posteriorly to temporal process
  parts.push(
    createSweptLoftGeometry({
      points: [
        [0.062, 1.616, 0.062],
        [0.066, 1.615, 0.048],
        [0.065, 1.614, 0.032],
      ],
      stations: [
        { t: 0, rx: 0.004, rz: 0.006 },
        { t: 1, rx: 0.0035, rz: 0.005 },
      ],
      tubularSegments: 10,
      radialSegments: 8,
      referenceAxis: [0, 1, 0],
    }),
  );

  return mergeAnatomyGeometries(parts);
}

function buildMaxillaBone(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Horseshoe upper alveolar arch
  parts.push(
    createSweptLoftGeometry({
      points: [
        [-0.032, 1.592, 0.046],
        [-0.025, 1.592, 0.07],
        [0, 1.592, 0.082],
        [0.025, 1.592, 0.07],
        [0.032, 1.592, 0.046],
      ],
      stations: [
        { t: 0, rx: 0.007, rz: 0.011 },
        { t: 0.5, rx: 0.009, rz: 0.012 },
        { t: 1, rx: 0.007, rz: 0.011 },
      ],
      tubularSegments: 18,
      radialSegments: 10,
      referenceAxis: [0, 1, 0],
    }),
  );

  // Bilateral frontal processes + infraorbital bodies framing piriform aperture
  for (const s of [-1, 1] as const) {
    parts.push(
      createSweptLoftGeometry({
        points: [
          [s * 0.022, 1.598, 0.074],
          [s * 0.024, 1.622, 0.075],
          [s * 0.012, 1.644, 0.078],
        ],
        stations: [
          { t: 0, rx: 0.012, rz: 0.008 },
          { t: 0.5, rx: 0.014, rz: 0.008 },
          { t: 1, rx: 0.007, rz: 0.006 },
        ],
        tubularSegments: 10,
        radialSegments: 10,
        referenceAxis: [0, 0, 1],
      }),
    );
  }

  return mergeAnatomyGeometries(parts);
}

function buildMandibleBone(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Continuous U-shaped mandibular arch + ascending rami from right TMJ to left TMJ
  parts.push(
    createSweptLoftGeometry({
      points: [
        [-head.tmj[0], head.tmj[1], head.tmj[2]],
        [-head.mandibleAngle[0], head.mandibleAngle[1], head.mandibleAngle[2]],
        [-0.034, 1.542, 0.064],
        [head.mandibleChin[0], head.mandibleChin[1], head.mandibleChin[2]],
        [0.034, 1.542, 0.064],
        [head.mandibleAngle[0], head.mandibleAngle[1], head.mandibleAngle[2]],
        [head.tmj[0], head.tmj[1], head.tmj[2]],
      ],
      stations: [
        { t: 0, rx: 0.007, rz: 0.007 },
        { t: 0.17, rx: 0.007, rz: 0.012 },
        { t: 0.35, rx: 0.007, rz: 0.011 },
        { t: 0.5, rx: 0.008, rz: 0.013 },
        { t: 0.65, rx: 0.007, rz: 0.011 },
        { t: 0.83, rx: 0.007, rz: 0.012 },
        { t: 1, rx: 0.007, rz: 0.007 },
      ],
      tubularSegments: 32,
      radialSegments: 10,
      referenceAxis: [0, 1, 0],
    }),
  );

  // Bilateral coronoid processes
  for (const s of [-1, 1] as const) {
    parts.push(
      createSweptLoftGeometry({
        points: [
          [s * 0.056, 1.575, 0.025],
          [s * 0.057, 1.602, 0.03],
        ],
        stations: [
          { t: 0, rx: 0.005, rz: 0.008 },
          { t: 1, rx: 0.003, rz: 0.004 },
        ],
        tubularSegments: 6,
        radialSegments: 8,
        referenceAxis: [0, 0, 1],
      }),
    );
  }

  return mergeAnatomyGeometries(parts);
}

function buildCervicalVertebrae(): THREE.BufferGeometry {
  // Must keep transverse processes compact (|X| <= 0.015) so a. vertebralis at |X| ~ 0.022..0.023
  // maintains >= 4 mm periosteal clearance.
  const parts: THREE.BufferGeometry[] = [];

  spine.cervical.forEach((center, idx) => {
    // Vertebral body (compact rx <= 0.011)
    const rx = idx === 0 ? 0.012 : 0.01 + idx * 0.0002;
    const rz = 0.0085;
    const body = createSculptedEllipsoidGeometry([rx, 0.007, rz], 12, 8);
    body.translate(center[0], center[1], center[2]);
    parts.push(body);

    // Compact transverse stubs clearing vertebral artery plane (|X| <= 0.015)
    parts.push(
      createSweptLoftGeometry({
        points: [
          [-0.015, center[1], center[2] - 0.003],
          [0, center[1], center[2] - 0.004],
          [0.015, center[1], center[2] - 0.003],
        ],
        stations: [
          { t: 0, rx: 0.003, rz: 0.003 },
          { t: 0.5, rx: 0.0035, rz: 0.0035 },
          { t: 1, rx: 0.003, rz: 0.003 },
        ],
        tubularSegments: 8,
        radialSegments: 6,
        referenceAxis: [0, 1, 0],
      }),
    );

    // Posterior neural arch & spinous process
    const spinousLen = idx === 6 ? 0.028 : 0.02;
    parts.push(
      createSweptLoftGeometry({
        points: [
          [0, center[1], center[2] - 0.008],
          [0, center[1] - 0.002, center[2] - 0.008 - spinousLen],
        ],
        stations: [
          { t: 0, rx: 0.005, rz: 0.0045 },
          { t: 1, rx: 0.003, rz: 0.003 },
        ],
        tubularSegments: 6,
        radialSegments: 8,
        referenceAxis: [0, 1, 0],
      }),
    );
  });

  // C2 dens (odontoid process)
  const dens = createSculptedEllipsoidGeometry([0.0045, 0.012, 0.0045], 8, 8);
  dens.translate(spine.cervical[1][0], spine.cervical[1][1] + 0.012, spine.cervical[1][2] - 0.003);
  parts.push(dens);

  return mergeAnatomyGeometries(parts);
}

function buildSternumBone(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Manubrium + body + xiphoid continuous swept plate
  parts.push(
    createSweptLoftGeometry({
      points: [
        [0, 1.425, 0.098],
        [0, 1.385, 0.108],
        [0, 1.325, 0.106],
        [0, 1.272, 0.104],
        [0, 1.245, 0.102],
      ],
      stations: [
        { t: 0, rx: 0.026, rz: 0.0065 },
        { t: 0.22, rx: 0.019, rz: 0.0065 },
        { t: 0.56, rx: 0.018, rz: 0.006 },
        { t: 0.85, rx: 0.014, rz: 0.005 },
        { t: 1, rx: 0.006, rz: 0.0035 },
      ],
      tubularSegments: 20,
      radialSegments: 12,
      referenceAxis: [0, 0, 1],
    }),
  );

  return mergeAnatomyGeometries(parts);
}

function buildLeftRibcage(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  thorax.ribs.forEach((rib, idx) => {
    const tAnchor = spine.thoracic[idx];
    const yMid = (rib.yBack + rib.yFront) * 0.5;
    const zMid = (rib.zBack + rib.zFront) * 0.5 + 0.01;
    const xStart = 0.02;
    const xPosterolateral = rib.maxHalfX * 0.72;
    const xLateral = rib.maxHalfX;
    const xAnterolateral = rib.maxHalfX * 0.76;

    const points: Vec3Tuple[] = [
      [xStart, rib.yBack, rib.zBack],
      [xPosterolateral, rib.yBack - 0.006, rib.zBack - 0.012],
      [xLateral, yMid, zMid],
      [xAnterolateral, rib.yFront + 0.006, rib.zFront - 0.008],
    ];

    if (rib.category === 'true') {
      const sternalX = idx === 0 ? 0.022 : 0.017;
      points.push([sternalX, rib.yFront, rib.zFront]);
    } else if (rib.category === 'false') {
      const marginX = 0.038 + (idx - 7) * 0.016;
      points.push([marginX, rib.yFront + 0.014, rib.zFront + 0.01]);
    } else {
      points.push([rib.maxHalfX * 0.82, rib.yFront, rib.zFront]);
    }

    // Also include slight posterior angle around tAnchor level
    void tAnchor;

    parts.push(
      createSweptLoftGeometry({
        points,
        stations: [
          { t: 0, rx: 0.0045, rz: 0.0065 },
          { t: 0.5, rx: 0.0045, rz: 0.0075 },
          { t: 1, rx: 0.004, rz: 0.0065 },
        ],
        tubularSegments: 18,
        radialSegments: 8,
        referenceAxis: [0, 1, 0],
      }),
    );
  });

  return mergeAnatomyGeometries(parts);
}

function buildThoracicVertebrae(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  spine.thoracic.forEach((center, idx) => {
    const scale = 1 + idx * 0.028;
    const body = createSculptedEllipsoidGeometry(
      [0.0145 * scale, 0.0105, 0.0115 * scale],
      12,
      8,
    );
    body.translate(center[0], center[1], center[2]);
    parts.push(body);

    // Transverse processes meeting costal tubercles
    parts.push(
      createSweptLoftGeometry({
        points: [
          [-0.026 * scale, center[1] + 0.002, center[2] - 0.008],
          [0, center[1] + 0.002, center[2] - 0.012],
          [0.026 * scale, center[1] + 0.002, center[2] - 0.008],
        ],
        stations: [
          { t: 0, rx: 0.004, rz: 0.004 },
          { t: 0.5, rx: 0.005, rz: 0.005 },
          { t: 1, rx: 0.004, rz: 0.004 },
        ],
        tubularSegments: 8,
        radialSegments: 6,
        referenceAxis: [0, 1, 0],
      }),
    );

    // Downward-sloping thoracic spinous process
    parts.push(
      createSweptLoftGeometry({
        points: [
          [0, center[1] + 0.001, center[2] - 0.01],
          [0, center[1] - 0.014, center[2] - 0.032],
        ],
        stations: [
          { t: 0, rx: 0.0045, rz: 0.005 },
          { t: 1, rx: 0.0028, rz: 0.0032 },
        ],
        tubularSegments: 6,
        radialSegments: 6,
        referenceAxis: [0, 1, 0],
      }),
    );
  });

  return mergeAnatomyGeometries(parts);
}

function buildLumbarVertebrae(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  spine.lumbar.forEach((center, idx) => {
    const scale = 1 + idx * 0.03;
    const body = createSculptedEllipsoidGeometry(
      [0.021 * scale, 0.014, 0.0145 * scale],
      14,
      10,
    );
    body.translate(center[0], center[1], center[2]);
    parts.push(body);

    // Broad lumbar transverse processes
    parts.push(
      createSweptLoftGeometry({
        points: [
          [-0.034 * scale, center[1], center[2] - 0.012],
          [0, center[1], center[2] - 0.014],
          [0.034 * scale, center[1], center[2] - 0.012],
        ],
        stations: [
          { t: 0, rx: 0.0045, rz: 0.0045 },
          { t: 0.5, rx: 0.006, rz: 0.006 },
          { t: 1, rx: 0.0045, rz: 0.0045 },
        ],
        tubularSegments: 8,
        radialSegments: 6,
        referenceAxis: [0, 1, 0],
      }),
    );

    // Squared lumbar spinous process
    parts.push(
      createSweptLoftGeometry({
        points: [
          [0, center[1], center[2] - 0.013],
          [0, center[1] - 0.003, center[2] - 0.038],
        ],
        stations: [
          { t: 0, rx: 0.005, rz: 0.007 },
          { t: 1, rx: 0.004, rz: 0.0065 },
        ],
        tubularSegments: 6,
        radialSegments: 6,
        referenceAxis: [0, 1, 0],
      }),
    );
  });

  return mergeAnatomyGeometries(parts);
}

function buildSacrumBone(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Curved triangular sacral body + coccyx
  parts.push(
    createSweptLoftGeometry({
      points: [
        [0, 0.96, -0.036],
        [0, 0.925, -0.056],
        [0, 0.885, -0.069],
        [0, 0.855, -0.072],
        [0, 0.836, -0.066],
      ],
      stations: [
        { t: 0, rx: 0.052, rz: 0.016 },
        { t: 0.35, rx: 0.042, rz: 0.013 },
        { t: 0.7, rx: 0.024, rz: 0.009 },
        { t: 0.88, rx: 0.011, rz: 0.006 },
        { t: 1, rx: 0.006, rz: 0.004 },
      ],
      tubularSegments: 16,
      radialSegments: 12,
      referenceAxis: [0, 0, 1],
    }),
  );

  // Median sacral crest
  parts.push(
    createSweptLoftGeometry({
      points: [
        [0, 0.955, -0.052],
        [0, 0.91, -0.072],
        [0, 0.87, -0.078],
      ],
      stations: [
        { t: 0, rx: 0.005, rz: 0.006 },
        { t: 1, rx: 0.003, rz: 0.004 },
      ],
      tubularSegments: 10,
      radialSegments: 8,
      referenceAxis: [0, 0, 1],
    }),
  );

  return mergeAnatomyGeometries(parts);
}

function buildLeftCoxaBone(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Curved iliac wing (SI joint posteriorly -> iliac crest peak -> ASIS anteriorly)
  parts.push(
    createCurvedSheetMuscleGeometry({
      uSegments: 8,
      vSegments: 8,
      vertexColors: false,
      sampleSurface: (u, v) => {
        // u: posterior (-0.065) -> anterior (+0.068)
        // v: acetabulum neck (0) -> iliac crest peak (1)
        const angle = (u - 0.5) * 1.65;
        const flare = 0.052 + v * 0.088;
        const x = flare * Math.cos(angle * 0.55) + 0.028 * (1 - v);
        const y = 0.91 + v * (1.035 - 0.91 - Math.abs(u - 0.5) * 0.045);
        const z = -0.058 + u * (0.068 + 0.058) - (1 - v) * 0.012;
        return {
          position: [x, y, z],
          thickness: 0.011 - v * 0.002,
        };
      },
    }),
  );

  // Iliac crest rim thickening
  parts.push(
    createSweptLoftGeometry({
      points: [
        [0.054, 0.965, -0.056],
        [0.105, 1.02, -0.032],
        pelvis.iliacCrestPeak,
        pelvis.asis,
      ],
      stations: [
        { t: 0, rx: 0.008, rz: 0.008 },
        { t: 0.5, rx: 0.009, rz: 0.009 },
        { t: 1, rx: 0.008, rz: 0.008 },
      ],
      tubularSegments: 16,
      radialSegments: 8,
      referenceAxis: [0, 1, 0],
    }),
  );

  // Acetabulum cup rim
  const acetabulum = createSculptedEllipsoidGeometry([0.02, 0.024, 0.022], 12, 10);
  acetabulum.translate(pelvis.acetabulum[0], pelvis.acetabulum[1], pelvis.acetabulum[2]);
  parts.push(acetabulum);

  // Superior & inferior pubic rami stopping cleanly at X = 0.004 (symphysis gap)
  parts.push(
    createSweptLoftGeometry({
      points: [
        pelvis.acetabulum,
        [0.052, 0.882, 0.042],
        [0.006, 0.868, 0.065],
        [0.006, 0.848, 0.06],
        [0.038, 0.828, 0.012],
        pelvis.ischialTuberosity,
        [0.088, 0.87, -0.012],
      ],
      stations: [
        { t: 0, rx: 0.012, rz: 0.012 },
        { t: 0.35, rx: 0.008, rz: 0.011 },
        { t: 0.55, rx: 0.008, rz: 0.01 },
        { t: 0.85, rx: 0.012, rz: 0.013 },
        { t: 1, rx: 0.012, rz: 0.012 },
      ],
      tubularSegments: 24,
      radialSegments: 10,
      referenceAxis: [0, 1, 0],
    }),
  );

  return mergeAnatomyGeometries(parts);
}

function buildLeftClavicleBone(): THREE.BufferGeometry {
  // S-shaped clavicle bowing anteriorly medially, posteriorly laterally
  return createSweptLoftGeometry({
    points: [
      upperLimb.sternoclavicular,
      [0.068, 1.434, 0.092],
      [0.125, 1.436, 0.045],
      [0.16, 1.438, 0.012],
      upperLimb.acromioclavicular,
    ],
    stations: [
      { t: 0, rx: 0.009, rz: 0.009 },
      { t: 0.25, rx: 0.007, rz: 0.0065 },
      { t: 0.6, rx: 0.007, rz: 0.0065 },
      { t: 1, rx: 0.01, rz: 0.0055 },
    ],
    tubularSegments: 20,
    radialSegments: 10,
    referenceAxis: [0, 1, 0],
  });
}

function buildLeftScapulaBone(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Dorsal triangular blade clearing posterior ribcage (Z <= -0.082)
  parts.push(
    createCurvedSheetMuscleGeometry({
      uSegments: 6,
      vSegments: 6,
      vertexColors: false,
      sampleSurface: (u, v) => {
        // v=0 inferior angle -> v=1 superior border; u=0 medial border -> u=1 lateral/glenoid
        const xMed = 0.062 + (1 - v) * 0.033;
        const xLat = 0.095 + v * (upperLimb.glenoid[0] - 0.095);
        const x = xMed + u * (xLat - xMed);
        const yMed = 1.25 + v * (1.415 - 1.25);
        const yLat = 1.25 + v * (upperLimb.glenoid[1] - 1.25);
        const y = yMed + u * (yLat - yMed);
        const zMed = -0.094;
        const zLat = -0.088 + v * (upperLimb.glenoid[2] + 0.088);
        const z = zMed + u * (zLat - zMed) - (1 - u) * 0.004;
        return {
          position: [x, y, z],
          thickness: 0.0065 + u * 0.003,
        };
      },
    }),
  );

  // Scapular spine rising to acromion overhang meeting clavicle
  parts.push(
    createSweptLoftGeometry({
      points: [
        [0.066, 1.385, -0.096],
        [0.128, 1.405, -0.068],
        [0.184, 1.434, -0.022],
        upperLimb.acromioclavicular,
      ],
      stations: [
        { t: 0, rx: 0.005, rz: 0.007 },
        { t: 0.5, rx: 0.006, rz: 0.01 },
        { t: 1, rx: 0.011, rz: 0.006 },
      ],
      tubularSegments: 16,
      radialSegments: 8,
      referenceAxis: [0, 1, 0],
    }),
  );

  // Glenoid socket + coracoid process
  const glenoid = createSculptedEllipsoidGeometry([0.011, 0.017, 0.014], 10, 10);
  glenoid.translate(upperLimb.glenoid[0], upperLimb.glenoid[1], upperLimb.glenoid[2]);
  parts.push(glenoid);

  parts.push(
    createSweptLoftGeometry({
      points: [
        [0.178, 1.418, -0.01],
        [0.168, 1.422, 0.016],
      ],
      stations: [
        { t: 0, rx: 0.005, rz: 0.005 },
        { t: 1, rx: 0.004, rz: 0.004 },
      ],
      tubularSegments: 6,
      radialSegments: 8,
      referenceAxis: [0, 1, 0],
    }),
  );

  return mergeAnatomyGeometries(parts);
}

function buildLeftHumerusBone(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Humeral head sphere
  const headSphere = createSculptedEllipsoidGeometry([0.02, 0.022, 0.02], 14, 12);
  headSphere.translate(upperLimb.humeralHead[0], upperLimb.humeralHead[1], upperLimb.humeralHead[2]);
  parts.push(headSphere);

  // Greater tubercle
  const tubercle = createSculptedEllipsoidGeometry([0.012, 0.014, 0.012], 10, 8);
  tubercle.translate(upperLimb.humeralHead[0] + 0.014, upperLimb.humeralHead[1] + 0.003, 0.002);
  parts.push(tubercle);

  // Diaphysis with deltoid tuberosity swell + distal epicondylar flare
  parts.push(
    createSweptLoftGeometry({
      points: [
        [upperLimb.humeralHead[0] + 0.006, 1.39, -0.002],
        upperLimb.deltoidTuberosity,
        [0.214, 1.2, 0.002],
        upperLimb.elbowCenter,
      ],
      stations: [
        { t: 0, rx: 0.014, rz: 0.014 },
        { t: 0.34, rx: 0.012, rz: 0.011 },
        { t: 0.68, rx: 0.0105, rz: 0.0105 },
        { t: 1, rx: 0.018, rz: 0.011 },
      ],
      tubularSegments: 22,
      radialSegments: 12,
      referenceAxis: [0, 0, 1],
    }),
  );

  // Medial & lateral epicondyle bar
  parts.push(
    createSweptLoftGeometry({
      points: [upperLimb.medialEpicondyle, upperLimb.elbowCenter, upperLimb.lateralEpicondyle],
      stations: [
        { t: 0, rx: 0.008, rz: 0.008 },
        { t: 0.5, rx: 0.01, rz: 0.011 },
        { t: 1, rx: 0.008, rz: 0.008 },
      ],
      tubularSegments: 8,
      radialSegments: 10,
      referenceAxis: [0, 1, 0],
    }),
  );

  return mergeAnatomyGeometries(parts);
}

function buildLeftRadiusBone(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Radial head disc
  const headDisc = createSculptedEllipsoidGeometry([0.0095, 0.007, 0.0095], 10, 8);
  headDisc.translate(upperLimb.radiusProximal[0], upperLimb.radiusProximal[1], upperLimb.radiusProximal[2]);
  parts.push(headDisc);

  // Laterally bowed radial shaft expanding to broad distal carpal end
  parts.push(
    createSweptLoftGeometry({
      points: [
        upperLimb.radiusProximal,
        [0.246, 1.01, 0.012],
        [0.256, 0.93, 0.016],
        upperLimb.radiusDistal,
      ],
      stations: [
        { t: 0, rx: 0.0075, rz: 0.0075 },
        { t: 0.45, rx: 0.007, rz: 0.0068 },
        { t: 0.85, rx: 0.0085, rz: 0.0075 },
        { t: 1, rx: 0.012, rz: 0.0085 },
      ],
      tubularSegments: 20,
      radialSegments: 10,
      referenceAxis: [0, 0, 1],
    }),
  );

  return mergeAnatomyGeometries(parts);
}

function buildLeftUlnaBone(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Proximal olecranon hook
  const olecranon = createSculptedEllipsoidGeometry([0.0095, 0.014, 0.011], 10, 8);
  olecranon.translate(upperLimb.olecranon[0], upperLimb.olecranon[1], upperLimb.olecranon[2]);
  parts.push(olecranon);

  // Tapered ulnar shaft
  parts.push(
    createSweptLoftGeometry({
      points: [
        upperLimb.ulnaProximal,
        [0.219, 1.01, 0.00],
        [0.227, 0.92, 0.005],
        upperLimb.ulnaDistal,
      ],
      stations: [
        { t: 0, rx: 0.0095, rz: 0.01 },
        { t: 0.4, rx: 0.0072, rz: 0.0072 },
        { t: 0.85, rx: 0.006, rz: 0.006 },
        { t: 1, rx: 0.0075, rz: 0.0075 },
      ],
      tubularSegments: 20,
      radialSegments: 10,
      referenceAxis: [0, 0, 1],
    }),
  );

  return mergeAnatomyGeometries(parts);
}

function buildLeftManusBone(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Carpus nodule cluster
  const carpus = createSculptedEllipsoidGeometry([0.022, 0.013, 0.009], 12, 8);
  carpus.translate(upperLimb.wristCenter[0], upperLimb.wristCenter[1] - 0.014, upperLimb.wristCenter[2] + 0.002);
  parts.push(carpus);

  // 5 rays: thumb (lateral, +X) -> index -> middle -> ring -> little (medial)
  const fingerSpecs = [
    { xBase: 0.273, xTip: 0.296, yMcp: 0.785, yTip: 0.728, zTip: 0.036, r: 0.0042 }, // Thumb
    { xBase: 0.268, xTip: 0.278, yMcp: 0.76, yTip: 0.682, zTip: 0.032, r: 0.0038 }, // Index
    { xBase: 0.26, xTip: 0.268, yMcp: 0.755, yTip: 0.67, zTip: 0.032, r: 0.004 }, // Middle (fingertipDistal)
    { xBase: 0.252, xTip: 0.258, yMcp: 0.758, yTip: 0.678, zTip: 0.031, r: 0.0036 }, // Ring
    { xBase: 0.244, xTip: 0.248, yMcp: 0.765, yTip: 0.696, zTip: 0.029, r: 0.0032 }, // Little
  ];

  for (const f of fingerSpecs) {
    parts.push(
      createSweptLoftGeometry({
        points: [
          [upperLimb.wristCenter[0] + (f.xBase - 0.26) * 0.5, 0.812, 0.02],
          [f.xBase, f.yMcp, 0.026],
          [f.xTip, f.yTip, f.zTip],
        ],
        stations: [
          { t: 0, rx: f.r, rz: f.r },
          { t: 0.45, rx: f.r * 0.95, rz: f.r * 0.95 },
          { t: 1, rx: f.r * 0.65, rz: f.r * 0.65 },
        ],
        tubularSegments: 10,
        radialSegments: 6,
        referenceAxis: [0, 0, 1],
      }),
    );
  }

  return mergeAnatomyGeometries(parts);
}

function buildLeftFemurBone(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Femoral head sphere seated in acetabulum
  const headBall = createSculptedEllipsoidGeometry([0.021, 0.021, 0.021], 14, 12);
  headBall.translate(lowerLimb.femoralHead[0], lowerLimb.femoralHead[1], lowerLimb.femoralHead[2]);
  parts.push(headBall);

  // Femoral neck connecting head to greater trochanter
  parts.push(
    createSweptLoftGeometry({
      points: [
        lowerLimb.femoralHead,
        [0.118, 0.888, -0.001],
        [0.136, 0.875, -0.004],
      ],
      stations: [
        { t: 0, rx: 0.013, rz: 0.013 },
        { t: 0.5, rx: 0.012, rz: 0.012 },
        { t: 1, rx: 0.016, rz: 0.015 },
      ],
      tubularSegments: 10,
      radialSegments: 10,
      referenceAxis: [0, 1, 0],
    }),
  );

  // Greater trochanter
  const trochanter = createSculptedEllipsoidGeometry([0.017, 0.022, 0.017], 12, 10);
  trochanter.translate(
    lowerLimb.greaterTrochanter[0],
    lowerLimb.greaterTrochanter[1],
    lowerLimb.greaterTrochanter[2],
  );
  parts.push(trochanter);

  // Anteriorly bowed & medially inclined shaft + bicondylar distal flare
  parts.push(
    createSweptLoftGeometry({
      points: [
        [0.132, 0.868, -0.004],
        [0.116, 0.76, 0.006],
        [0.104, 0.65, 0.007],
        lowerLimb.kneeCenter,
      ],
      stations: [
        { t: 0, rx: 0.017, rz: 0.016 },
        { t: 0.35, rx: 0.014, rz: 0.014 },
        { t: 0.72, rx: 0.0145, rz: 0.0145 },
        { t: 1, rx: 0.032, rz: 0.022 },
      ],
      tubularSegments: 24,
      radialSegments: 14,
      referenceAxis: [0, 0, 1],
    }),
  );

  return mergeAnatomyGeometries(parts);
}

function buildLeftPatellaBone(): THREE.BufferGeometry {
  const geom = createSculptedEllipsoidGeometry([0.019, 0.021, 0.01], 12, 10, (v) => {
    // Inverted triangle patella shape (tapered distally)
    if (v.y < 0) {
      const factor = 1 + v.y * 16;
      v.x *= Math.max(0.45, factor);
    }
  });
  geom.translate(lowerLimb.patellaCenter[0], lowerLimb.patellaCenter[1], lowerLimb.patellaCenter[2]);
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

function buildLeftTibiaBone(): THREE.BufferGeometry {
  return createSweptLoftGeometry({
    points: [
      lowerLimb.tibiaProximal,
      [0.084, 0.42, 0.007],
      [0.083, 0.26, 0.006],
      lowerLimb.tibiaDistal,
    ],
    stations: [
      { t: 0, rx: 0.029, rz: 0.021 },
      { t: 0.16, rx: 0.017, rz: 0.017 },
      { t: 0.55, rx: 0.0115, rz: 0.0125 },
      { t: 0.88, rx: 0.013, rz: 0.013 },
      { t: 1, rx: 0.02, rz: 0.016 },
    ],
    tubularSegments: 24,
    radialSegments: 14,
    referenceAxis: [0, 0, 1],
    shapeModulator: (theta, t) => {
      // Subtle prismatic anterior tibial crest along mid-shaft
      const crest = Math.sin(Math.PI * t) * Math.max(0, Math.cos(theta)) * 0.16;
      return 1 + crest;
    },
  });
}

function buildLeftFibulaBone(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Proximal fibular head
  const headKnob = createSculptedEllipsoidGeometry([0.01, 0.012, 0.01], 10, 8);
  headKnob.translate(lowerLimb.fibulaProximal[0], lowerLimb.fibulaProximal[1], lowerLimb.fibulaProximal[2]);
  parts.push(headKnob);

  // Slender shaft + lateral malleolus descending slightly below tibial plafond
  parts.push(
    createSweptLoftGeometry({
      points: [
        lowerLimb.fibulaProximal,
        [0.117, 0.27, -0.01],
        lowerLimb.fibulaDistal,
        [0.116, 0.062, -0.008],
      ],
      stations: [
        { t: 0, rx: 0.0075, rz: 0.0075 },
        { t: 0.5, rx: 0.006, rz: 0.006 },
        { t: 0.9, rx: 0.008, rz: 0.009 },
        { t: 1, rx: 0.007, rz: 0.009 },
      ],
      tubularSegments: 20,
      radialSegments: 10,
      referenceAxis: [0, 0, 1],
    }),
  );

  return mergeAnatomyGeometries(parts);
}

function buildLeftPedisBone(): THREE.BufferGeometry {
  // Plantar surface stays strictly >= 0.002 m so standing height is [0.00, 1.76]
  const parts: THREE.BufferGeometry[] = [];

  // Talus dome under ankle mortise
  const talus = createSculptedEllipsoidGeometry([0.019, 0.018, 0.022], 12, 10);
  talus.translate(lowerLimb.ankleCenter[0], 0.062, 0.002);
  parts.push(talus);

  // Calcaneus heel resting cleanly above Y = 0.003
  parts.push(
    createSweptLoftGeometry({
      points: [
        [lowerLimb.calcaneusHeel[0], 0.024, lowerLimb.calcaneusHeel[2]],
        [lowerLimb.calcaneusHeel[0], 0.036, -0.015],
        [lowerLimb.calcaneusHeel[0], 0.044, 0.022],
      ],
      stations: [
        { t: 0, rx: 0.016, rz: 0.017 },
        { t: 0.5, rx: 0.018, rz: 0.018 },
        { t: 1, rx: 0.019, rz: 0.016 },
      ],
      tubularSegments: 12,
      radialSegments: 10,
      referenceAxis: [0, 1, 0],
    }),
  );

  // 5 metatarsal + phalangeal rays (hallux medial -> 5th toe lateral)
  const toeSpecs = [
    { xMid: 0.074, xTip: 0.074, zTip: 0.178, r: 0.0075 },
    { xMid: 0.086, xTip: 0.087, zTip: 0.176, r: 0.0055 },
    { xMid: 0.097, xTip: 0.098, zTip: 0.17, r: 0.005 },
    { xMid: 0.108, xTip: 0.109, zTip: 0.162, r: 0.0046 },
    { xMid: 0.118, xTip: 0.12, zTip: 0.15, r: 0.0044 },
  ];

  for (const toe of toeSpecs) {
    parts.push(
      createSweptLoftGeometry({
        points: [
          [0.092 + (toe.xMid - 0.096) * 0.5, 0.04, 0.025],
          [toe.xMid, 0.026, 0.085],
          [toe.xMid, 0.018, 0.128],
          [toe.xTip, 0.015, toe.zTip],
        ],
        stations: [
          { t: 0, rx: toe.r * 1.15, rz: toe.r * 1.1 },
          { t: 0.5, rx: toe.r, rz: toe.r },
          { t: 0.85, rx: toe.r * 0.9, rz: toe.r * 0.85 },
          { t: 1, rx: toe.r * 0.65, rz: toe.r * 0.6 },
        ],
        tubularSegments: 12,
        radialSegments: 8,
        referenceAxis: [0, 1, 0],
      }),
    );
  }

  return mergeAnatomyGeometries(parts);
}

function buildBoneGeometryById(
  baseId: string,
  laterality: AnatomyStructure['laterality'],
  boundsCenter: Vec3Tuple,
): THREE.BufferGeometry {
  let leftGeom: THREE.BufferGeometry;

  switch (baseId) {
    case 'bone_hn_frontale':
      return buildFrontalBone();
    case 'bone_hn_occipitale':
      return buildOccipitalBone();
    case 'bone_hn_maxilla':
      return buildMaxillaBone();
    case 'bone_hn_mandibula':
      return buildMandibleBone();
    case 'bone_hn_sphenoidale':
      return createSculptedEllipsoidGeometry([0.018, 0.014, 0.016], 12, 10).translate(0, 1.62, 0.01);
    case 'bone_hn_ethmoidale':
      return createSculptedEllipsoidGeometry([0.015, 0.016, 0.018], 10, 8).translate(0, 1.63, 0.04);
    case 'bone_hn_vomer':
      return createSculptedEllipsoidGeometry([0.004, 0.016, 0.018], 8, 8).translate(0, 1.605, 0.04);
    case 'bone_hn_hyoideum':
      return createSculptedEllipsoidGeometry([0.018, 0.007, 0.014], 10, 8).translate(0, 1.52, 0.02);
    case 'bone_hn_vertebrae_cervicales':
      return buildCervicalVertebrae();
    case 'bone_tr_sternum':
      return buildSternumBone();
    case 'bone_tr_vertebrae_thoracicae':
      return buildThoracicVertebrae();
    case 'bone_tr_vertebrae_lumbales':
      return buildLumbarVertebrae();
    case 'bone_tr_sacrum':
      return buildSacrumBone();

    case 'bone_hn_parietale':
      leftGeom = buildLeftParietalBone();
      break;
    case 'bone_hn_temporale':
      leftGeom = buildLeftTemporalBone();
      break;
    case 'bone_hn_zygomaticum':
      leftGeom = buildLeftZygomaticBone();
      break;
    case 'bone_hn_nasale':
      leftGeom = createSculptedEllipsoidGeometry([0.006, 0.012, 0.005], 8, 8).translate(0.008, 1.635, 0.075);
      break;
    case 'bone_hn_lacrimale':
      leftGeom = createSculptedEllipsoidGeometry([0.004, 0.008, 0.006], 8, 8).translate(0.016, 1.625, 0.055);
      break;
    case 'bone_hn_palatinum':
      leftGeom = createSculptedEllipsoidGeometry([0.008, 0.01, 0.01], 8, 8).translate(0.012, 1.59, 0.035);
      break;
    case 'bone_hn_concha_nasalis_inferior':
      leftGeom = createSculptedEllipsoidGeometry([0.005, 0.007, 0.014], 8, 8).translate(0.013, 1.6, 0.045);
      break;
    case 'bone_tr_costae':
      leftGeom = buildLeftRibcage();
      break;
    case 'bone_tr_coxae':
      leftGeom = buildLeftCoxaBone();
      break;
    case 'bone_ul_clavicula':
      leftGeom = buildLeftClavicleBone();
      break;
    case 'bone_ul_scapula':
      leftGeom = buildLeftScapulaBone();
      break;
    case 'bone_ul_humerus':
      leftGeom = buildLeftHumerusBone();
      break;
    case 'bone_ul_radius':
      leftGeom = buildLeftRadiusBone();
      break;
    case 'bone_ul_ulna':
      leftGeom = buildLeftUlnaBone();
      break;
    case 'bone_ul_manus':
      leftGeom = buildLeftManusBone();
      break;
    case 'bone_ll_femur':
      leftGeom = buildLeftFemurBone();
      break;
    case 'bone_ll_patella':
      leftGeom = buildLeftPatellaBone();
      break;
    case 'bone_ll_tibia':
      leftGeom = buildLeftTibiaBone();
      break;
    case 'bone_ll_fibula':
      leftGeom = buildLeftFibulaBone();
      break;
    case 'bone_ll_pedis':
      leftGeom = buildLeftPedisBone();
      break;
    default: {
      if (laterality === 'midline') {
        return createSculptedEllipsoidGeometry([0.003, 0.003, 0.003], 8, 6).translate(
          boundsCenter[0],
          boundsCenter[1],
          boundsCenter[2],
        );
      }
      leftGeom = createSculptedEllipsoidGeometry([0.003, 0.003, 0.003], 8, 6).translate(
        Math.abs(boundsCenter[0]),
        boundsCenter[1],
        boundsCenter[2],
      );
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

export function buildSkeletalLayer(
  palette: AnatomyMaterialPalette,
  meshByStructureId: Map<string, THREE.Object3D[]>,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'layer_bone';

  const boneStructures = ANATOMY_STRUCTURES.filter((s) => s.system === 'bone');

  for (const structure of boneStructures) {
    const geometry = buildBoneGeometryById(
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
