import * as THREE from 'three';
import { ANATOMY_STRUCTURES } from '../../data/anatomyRegistry';
import { SKELETON_ANCHORS } from '../../data/skeletonAnchors';
import type { AnatomyStructure, Vec3Tuple } from '../../types/anatomy';
import type { AnatomyMaterialPalette } from '../materials/anatomyMaterials';
import {
  createJunctionCollarGeometry,
  createVesselTubeGeometry,
  mergeAnatomyGeometries,
  mirrorGeometryX,
  registerStructureMesh,
  tagAnatomyMesh,
} from './geometryHelpers';

const { vascularTrunks } = SKELETON_ANCHORS;

function buildVesselFromParts(
  segments: Array<{
    points: readonly Vec3Tuple[];
    rStart: number;
    rEnd: number;
    referenceAxis?: Vec3Tuple;
  }>,
  collars: Array<{ center: Vec3Tuple; radius: number; stretch?: Vec3Tuple }> = [],
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const seg of segments) {
    parts.push(
      createVesselTubeGeometry(seg.points, seg.rStart, seg.rEnd, {
        referenceAxis: seg.referenceAxis ?? [0, 0, 1],
      }),
    );
  }
  for (const collar of collars) {
    parts.push(createJunctionCollarGeometry(collar.center, collar.radius, collar.stretch));
  }
  return parts.length === 1 ? parts[0] : mergeAnatomyGeometries(parts);
}

function buildVesselGeometryById(structure: AnatomyStructure): THREE.BufferGeometry {
  const { id, baseId, laterality } = structure;

  // --- Asymmetric / Midline / Special-origin Vessels ---
  switch (id) {
    case 'vessel_tr_arcus_aortae':
      return buildVesselFromParts(
        [
          {
            points: vascularTrunks.aorticArchPath,
            rStart: 0.0115,
            rEnd: 0.0105,
            referenceAxis: [0, 1, 0],
          },
        ],
        [
          { center: vascularTrunks.aorticArchPath[0], radius: 0.012 },
          { center: vascularTrunks.aorticArchPath[2], radius: 0.0115 },
        ],
      );

    case 'vessel_tr_truncus_brachiocephalicus':
      // Unpaired right trunk: keep maxX strictly < 0 inside mediastinum
      return buildVesselFromParts(
        [
          {
            points: [
              [-0.008, 1.382, 0.02],
              [-0.016, 1.408, 0.02],
              [-0.025, 1.43, 0.018],
            ],
            rStart: 0.0062,
            rEnd: 0.0056,
          },
        ],
        [{ center: [-0.025, 1.43, 0.018], radius: 0.0062 }],
      );

    case 'vessel_tr_aorta_thoracica':
      return buildVesselFromParts([
        {
          points: [
            [0.02, 1.382, -0.02],
            [0.016, 1.28, -0.022],
            [0.01, 1.15, -0.004],
          ],
          rStart: 0.0105,
          rEnd: 0.0085,
        },
      ]);

    case 'vessel_tr_aorta_abdominalis':
      return buildVesselFromParts(
        [
          {
            points: [
              [0.01, 1.15, -0.004],
              [0.008, 1.06, 0.013],
              [0.005, 0.98, 0.012],
            ],
            rStart: 0.0085,
            rEnd: 0.0072,
          },
          // Celiac trunk stub
          {
            points: [
              [0.009, 1.125, 0.002],
              [0.006, 1.125, 0.022],
            ],
            rStart: 0.0036,
            rEnd: 0.0028,
            referenceAxis: [0, 1, 0],
          },
          // Left & right renal artery stubs
          {
            points: [
              [0.008, 1.08, 0.01],
              [0.038, 1.082, 0.006],
            ],
            rStart: 0.003,
            rEnd: 0.0024,
            referenceAxis: [0, 1, 0],
          },
          {
            points: [
              [0.008, 1.08, 0.01],
              [-0.038, 1.082, 0.006],
            ],
            rStart: 0.003,
            rEnd: 0.0024,
            referenceAxis: [0, 1, 0],
          },
        ],
        [{ center: [0.005, 0.98, 0.012], radius: 0.0078 }],
      );

    case 'vessel_tr_vena_cava_superior':
      return buildVesselFromParts(
        [
          {
            points: vascularTrunks.svcPath,
            rStart: 0.0088,
            rEnd: 0.0098,
          },
        ],
        [{ center: vascularTrunks.svcPath[0], radius: 0.0095 }],
      );

    case 'vessel_tr_vena_cava_inferior':
      return buildVesselFromParts(
        [
          {
            points: vascularTrunks.ivcPath,
            rStart: 0.009,
            rEnd: 0.0105,
          },
        ],
        [{ center: vascularTrunks.ivcConfluence, radius: 0.0095 }],
      );

    case 'vessel_tr_brachiocephalica_v_r':
      return buildVesselFromParts(
        [
          {
            points: [
              [-0.032, 1.425, 0.024],
              [-0.027, 1.406, 0.03],
              [-0.02, 1.39, 0.032],
            ],
            rStart: 0.0062,
            rEnd: 0.007,
          },
        ],
        [{ center: [-0.032, 1.425, 0.024], radius: 0.0065 }],
      );

    case 'vessel_tr_brachiocephalica_v_l':
      return buildVesselFromParts(
        [
          {
            points: [
              [0.032, 1.425, 0.024],
              [0.012, 1.408, 0.035],
              [-0.018, 1.39, 0.032],
            ],
            rStart: 0.0062,
            rEnd: 0.007,
            referenceAxis: [0, 1, 0],
          },
        ],
        [{ center: [0.032, 1.425, 0.024], radius: 0.0065 }],
      );

    case 'vessel_hn_carotis_communis_r':
      return buildVesselFromParts(
        [
          {
            points: [
              [-0.025, 1.43, 0.018],
              [-0.026, 1.475, 0.012],
              [-0.026, 1.54, 0.012],
            ],
            rStart: 0.0046,
            rEnd: 0.004,
          },
        ],
        [{ center: [-0.026, 1.54, 0.012], radius: 0.0048 }],
      );

    case 'vessel_hn_carotis_communis_l':
      return buildVesselFromParts(
        [
          {
            points: [
              [0.012, 1.402, 0.002],
              [0.022, 1.438, 0.011],
              [0.026, 1.478, 0.012],
              [0.026, 1.54, 0.012],
            ],
            rStart: 0.0048,
            rEnd: 0.004,
          },
        ],
        [{ center: [0.026, 1.54, 0.012], radius: 0.0048 }],
      );

    case 'vessel_ul_subclavia_a_r':
      return buildVesselFromParts([
        {
          points: [
            [-0.025, 1.43, 0.018],
            [-0.023, 1.432, 0.002],
            [-0.036, 1.438, 0.0],
            [-0.056, 1.442, 0.001],
            [-0.082, 1.438, 0.005],
            [-0.115, 1.416, 0.006],
          ],
          rStart: 0.0046,
          rEnd: 0.0042,
          referenceAxis: [0, 1, 0],
        },
      ]);

    case 'vessel_ul_subclavia_a_l':
      return buildVesselFromParts([
        {
          points: [
            [0.02, 1.392, -0.012],
            [0.036, 1.438, 0.0],
            [0.056, 1.442, 0.001],
            [0.082, 1.438, 0.005],
            [0.115, 1.416, 0.006],
          ],
          rStart: 0.0046,
          rEnd: 0.0042,
          referenceAxis: [0, 1, 0],
        },
      ]);
  }

  // --- Bilaterally Symmetric Vessels (build canonical left +X, mirror for right -X) ---
  let leftGeom: THREE.BufferGeometry;

  switch (baseId) {
    case 'vessel_tr_iliaca_communis_a':
      leftGeom = buildVesselFromParts(
        [
          {
            points: [
              [0.005, 0.98, 0.012],
              [0.024, 0.948, 0.016],
              [0.036, 0.925, 0.022],
            ],
            rStart: 0.0054,
            rEnd: 0.0048,
          },
          // Internal iliac arterial branch stub
          {
            points: [
              [0.036, 0.925, 0.022],
              [0.035, 0.895, 0.005],
            ],
            rStart: 0.0034,
            rEnd: 0.0024,
          },
        ],
        [{ center: [0.036, 0.925, 0.022], radius: 0.005 }],
      );
      break;

    case 'vessel_tr_iliaca_externa_a':
      leftGeom = buildVesselFromParts([
        {
          points: [
            [0.036, 0.925, 0.022],
            [0.054, 0.908, 0.046],
            [0.068, 0.884, 0.057],
            [0.076, 0.85, 0.055],
          ],
          rStart: 0.0046,
          rEnd: 0.0042,
        },
      ]);
      break;

    case 'vessel_tr_iliaca_communis_v':
      leftGeom = buildVesselFromParts(
        [
          {
            points: [
              [-0.014, 0.96, 0.006],
              [0.024, 0.938, 0.012],
              [0.042, 0.915, 0.018],
            ],
            rStart: 0.0064,
            rEnd: 0.0055,
            referenceAxis: [0, 1, 0],
          },
          // Internal iliac vein stub
          {
            points: [
              [0.042, 0.915, 0.018],
              [0.038, 0.888, 0.002],
            ],
            rStart: 0.0036,
            rEnd: 0.0026,
          },
        ],
        [{ center: [0.042, 0.915, 0.018], radius: 0.0058 }],
      );
      // Note: common iliac veins converge asymmetrically to right-sided IVC confluence;
      // build exact right/left paths directly so right common iliac does not mirror across X=0!
      if (laterality === 'right') {
        leftGeom.dispose();
        return buildVesselFromParts(
          [
            {
              points: [
                [-0.014, 0.96, 0.006],
                [-0.028, 0.938, 0.012],
                [-0.042, 0.915, 0.018],
              ],
              rStart: 0.0064,
              rEnd: 0.0055,
              referenceAxis: [0, 1, 0],
            },
            {
              points: [
                [-0.042, 0.915, 0.018],
                [-0.038, 0.888, 0.002],
              ],
              rStart: 0.0036,
              rEnd: 0.0026,
            },
          ],
          [{ center: [-0.042, 0.915, 0.018], radius: 0.0058 }],
        );
      }
      return leftGeom;

    case 'vessel_tr_iliaca_externa_v':
      leftGeom = buildVesselFromParts([
        {
          points: [
            [0.042, 0.915, 0.018],
            [0.052, 0.91, 0.052],
            [0.062, 0.885, 0.064],
            [0.068, 0.85, 0.058],
          ],
          rStart: 0.0054,
          rEnd: 0.0046,
        },
      ]);
      break;

    case 'vessel_hn_carotis_interna':
      leftGeom = buildVesselFromParts([
        {
          points: [
            [0.026, 1.54, 0.012],
            [0.027, 1.585, 0.006],
            [0.028, 1.625, 0.002],
          ],
          rStart: 0.0035,
          rEnd: 0.0028,
        },
      ]);
      break;

    case 'vessel_hn_carotis_externa':
      leftGeom = buildVesselFromParts(
        [
          {
            points: [
              [0.026, 1.54, 0.012],
              [0.034, 1.58, 0.024],
              [0.044, 1.625, 0.018],
            ],
            rStart: 0.0033,
            rEnd: 0.0022,
          },
          // Facial artery branch stub
          {
            points: [
              [0.033, 1.572, 0.022],
              [0.038, 1.575, 0.055],
            ],
            rStart: 0.0022,
            rEnd: 0.0015,
          },
        ],
        [{ center: [0.033, 1.572, 0.022], radius: 0.003 }],
      );
      break;

    case 'vessel_hn_vertebralis':
      // Arises symmetrically from 1st part of subclavia_a medial to scaleni_ant; >= 4.5 mm bone clearance
      leftGeom = buildVesselFromParts(
        [
          {
            points: [
              [0.036, 1.438, 0.0],
              [0.023, 1.47, -0.019],
              [0.023, 1.525, -0.021],
              [0.024, 1.556, -0.025],
              [0.016, 1.576, -0.029],
              [0.006, 1.588, -0.029],
            ],
            rStart: 0.0022,
            rEnd: 0.0018,
          },
        ],
        [{ center: [0.0355, 1.441, -0.0005], radius: 0.0028 }],
      );
      break;

    case 'vessel_hn_jugularis_interna':
      // Strictly deep and medial to muscle_hn_scm
      leftGeom = buildVesselFromParts([
        {
          points: [
            [0.037, 1.575, -0.003],
            [0.034, 1.515, 0.011],
            [0.033, 1.465, 0.019],
            [0.032, 1.425, 0.024],
          ],
          rStart: 0.0048,
          rEnd: 0.0058,
        },
      ]);
      break;

    case 'vessel_hn_jugularis_externa':
      // Subcutaneous plane strictly superficial to muscle_hn_scm and clear of mandibula
      leftGeom = buildVesselFromParts([
        {
          points: [
            [0.07, 1.562, 0.002],
            [0.068, 1.525, 0.034],
            [0.068, 1.485, 0.052],
            [0.068, 1.455, 0.062],
            [0.068, 1.442, 0.048],
            [0.064, 1.438, 0.028],
          ],
          rStart: 0.0028,
          rEnd: 0.0032,
        },
      ]);
      break;

    case 'vessel_ul_axillaris_a':
      leftGeom = buildVesselFromParts([
        {
          points: [
            [0.115, 1.416, 0.006],
            [0.166, 1.365, 0.008],
            [0.19, 1.32, 0.012],
          ],
          rStart: 0.0042,
          rEnd: 0.0036,
          referenceAxis: [0, 1, 0],
        },
      ]);
      break;

    case 'vessel_ul_brachialis_a':
      leftGeom = buildVesselFromParts(
        [
          {
            points: [
              [0.19, 1.32, 0.012],
              [0.195, 1.21, 0.02],
              [0.216, 1.1, 0.025],
            ],
            rStart: 0.0036,
            rEnd: 0.003,
          },
        ],
        [{ center: [0.216, 1.1, 0.025], radius: 0.0034 }],
      );
      break;

    case 'vessel_ul_radialis_a':
      leftGeom = buildVesselFromParts([
        {
          points: [
            [0.216, 1.1, 0.025],
            [0.238, 1.03, 0.029],
            [0.247, 0.96, 0.032],
            [0.26, 0.84, 0.038],
          ],
          rStart: 0.0023,
          rEnd: 0.0018,
        },
      ]);
      break;

    case 'vessel_ul_ulnaris_a':
      leftGeom = buildVesselFromParts(
        [
          {
            points: [
              [0.216, 1.1, 0.025],
              [0.221, 1.03, 0.024],
              [0.226, 0.96, 0.025],
              [0.238, 0.84, 0.032],
            ],
            rStart: 0.0023,
            rEnd: 0.0018,
          },
          // Superficial palmar arch stub (volar to carpus/metacarpals)
          {
            points: [
              [0.238, 0.84, 0.032],
              [0.243, 0.816, 0.038],
              [0.248, 0.79, 0.039],
              [0.264, 0.782, 0.039],
            ],
            rStart: 0.0016,
            rEnd: 0.0013,
          },
        ],
        [{ center: [0.238, 0.84, 0.032], radius: 0.002 }],
      );
      break;

    case 'vessel_ul_subclavia_v':
      leftGeom = buildVesselFromParts([
        {
          points: [
            [0.118, 1.414, 0.022],
            [0.085, 1.439, 0.024],
            [0.056, 1.439, 0.025],
            [0.032, 1.425, 0.024],
          ],
          rStart: 0.005,
          rEnd: 0.0056,
          referenceAxis: [0, 1, 0],
        },
      ]);
      break;

    case 'vessel_ul_axillaris_v':
      leftGeom = buildVesselFromParts([
        {
          points: [
            [0.186, 1.315, 0.018],
            [0.162, 1.368, 0.018],
            [0.118, 1.414, 0.022],
          ],
          rStart: 0.0042,
          rEnd: 0.005,
          referenceAxis: [0, 1, 0],
        },
      ]);
      break;

    case 'vessel_ul_cephalica_v':
      leftGeom = buildVesselFromParts([
        {
          points: [
            [0.288, 0.84, 0.028],
            [0.268, 1.06, 0.036],
            [0.248, 1.22, 0.048],
            [0.232, 1.305, 0.056],
            [0.194, 1.374, 0.048],
            [0.158, 1.38, 0.022],
          ],
          rStart: 0.0022,
          rEnd: 0.003,
        },
      ]);
      break;

    case 'vessel_ul_basilica_v':
      leftGeom = buildVesselFromParts([
        {
          points: [
            [0.22, 0.84, 0.022],
            [0.198, 0.96, 0.02],
            [0.192, 1.095, 0.018],
            [0.181, 1.22, 0.018],
            [0.172, 1.335, 0.018],
          ],
          rStart: 0.0022,
          rEnd: 0.0032,
        },
      ]);
      break;

    case 'vessel_ll_femoralis_a':
      leftGeom = buildVesselFromParts(
        [
          {
            points: [
              [0.076, 0.85, 0.055],
              [0.075, 0.78, 0.038],
              [0.072, 0.705, 0.026],
              [0.074, 0.56, -0.024],
            ],
            rStart: 0.0044,
            rEnd: 0.0038,
          },
        ],
        [{ center: [0.075, 0.79, 0.038], radius: 0.0045 }],
      );
      break;

    case 'vessel_ll_profunda_femoris_a':
      leftGeom = buildVesselFromParts([
        {
          points: [
            [0.075, 0.79, 0.038],
            [0.076, 0.715, 0.016],
            [0.078, 0.63, -0.004],
          ],
          rStart: 0.003,
          rEnd: 0.0022,
        },
      ]);
      break;

    case 'vessel_ll_poplitea_a':
      leftGeom = buildVesselFromParts(
        [
          {
            points: [
              [0.074, 0.56, -0.024],
              [0.084, 0.5, -0.029],
              [0.086, 0.44, -0.026],
            ],
            rStart: 0.0038,
            rEnd: 0.0032,
          },
        ],
        [{ center: [0.086, 0.44, -0.026], radius: 0.0035 }],
      );
      break;

    case 'vessel_ll_tibialis_anterior_a':
      leftGeom = buildVesselFromParts([
        {
          points: [
            [0.086, 0.44, -0.026],
            [0.096, 0.405, -0.024],
            [0.103, 0.35, -0.018],
            [0.1045, 0.3, 0.014],
            [0.102, 0.24, 0.028],
            [0.096, 0.085, 0.03],
            [0.096, 0.046, 0.085],
          ],
          rStart: 0.0025,
          rEnd: 0.0018,
        },
      ]);
      break;

    case 'vessel_ll_tibialis_posterior_a':
      leftGeom = buildVesselFromParts([
        {
          points: [
            [0.086, 0.44, -0.026],
            [0.082, 0.26, -0.019],
            [0.072, 0.085, -0.022],
          ],
          rStart: 0.0025,
          rEnd: 0.0018,
        },
      ]);
      break;

    case 'vessel_ll_femoralis_v':
      leftGeom = buildVesselFromParts([
        {
          points: [
            [0.072, 0.56, -0.018],
            [0.067, 0.705, 0.02],
            [0.068, 0.85, 0.058],
          ],
          rStart: 0.0042,
          rEnd: 0.0052,
        },
      ]);
      break;

    case 'vessel_ll_poplitea_v':
      leftGeom = buildVesselFromParts([
        {
          points: [
            [0.081, 0.44, -0.028],
            [0.08, 0.5, -0.029],
            [0.072, 0.56, -0.018],
          ],
          rStart: 0.0038,
          rEnd: 0.0042,
        },
      ]);
      break;

    case 'vessel_ll_saphena_magna_v':
      leftGeom = buildVesselFromParts([
        {
          points: [
            [0.06, 0.09, 0.03],
            [0.056, 0.28, 0.026],
            [0.048, 0.43, 0.002],
            [0.046, 0.47, -0.014],
            [0.046, 0.505, -0.016],
            [0.052, 0.545, 0.004],
            [0.058, 0.7, 0.042],
            [0.068, 0.82, 0.054],
          ],
          rStart: 0.0022,
          rEnd: 0.0034,
        },
      ]);
      break;

    default:
      throw new Error(`Unhandled vessel structure: ${id} (baseId=${baseId})`);
  }

  if (laterality === 'right') {
    const mirrored = mirrorGeometryX(leftGeom);
    leftGeom.dispose();
    return mirrored;
  }
  return leftGeom;
}

export function buildVascularLayer(
  palette: AnatomyMaterialPalette,
  meshByStructureId: Map<string, THREE.Object3D[]>,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'layer_vessel';

  const arteryGroup = new THREE.Group();
  arteryGroup.name = 'vessel_arteries';
  const veinGroup = new THREE.Group();
  veinGroup.name = 'vessel_veins';
  group.add(arteryGroup, veinGroup);

  const vesselStructures = ANATOMY_STRUCTURES.filter((s) => s.system === 'vessel');

  for (const structure of vesselStructures) {
    const geometry = buildVesselGeometryById(structure);
    const material = palette.createMaterialForStructure(structure);
    const mesh = new THREE.Mesh(geometry, material);
    tagAnatomyMesh(mesh, structure);
    registerStructureMesh(meshByStructureId, structure, mesh);
    if (structure.vesselKind === 'vein') {
      veinGroup.add(mesh);
    } else {
      arteryGroup.add(mesh);
    }
  }

  return group;
}
