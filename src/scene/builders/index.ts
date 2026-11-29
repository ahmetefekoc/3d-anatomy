import * as THREE from 'three';
import { ANATOMY_STRUCTURES } from '../../data/anatomyRegistry';
import type { AnatomicalSystem } from '../../types/anatomy';
import { createAnatomyMaterialPalette } from '../materials/anatomyMaterials';
import { buildMuscularLayer } from './buildMuscularLayer';
import { buildSkeletalLayer } from './buildSkeletalLayer';
import { buildVascularLayer } from './buildVascularLayer';
import { disposeObject3DResources } from './geometryHelpers';
import { buildRealLayer, type AnatomyMeshData } from './realMeshes';

export interface AnatomyLayerGroups {
  root: THREE.Group;
  groups: Record<AnatomicalSystem, THREE.Group>;
  meshByStructureId: Map<string, THREE.Object3D[]>;
  dispose: () => void;
}

export function buildAnatomyLayers(meshData?: AnatomyMeshData): AnatomyLayerGroups {
  const palette = createAnatomyMaterialPalette();
  const meshByStructureId = new Map<string, THREE.Object3D[]>();

  const boneGroup = meshData
    ? buildRealLayer('bone', meshData, palette, meshByStructureId)
    : buildSkeletalLayer(palette, meshByStructureId);
  const vesselGroup = meshData
    ? buildRealLayer('vessel', meshData, palette, meshByStructureId)
    : buildVascularLayer(palette, meshByStructureId);
  const muscleGroup = meshData
    ? buildRealLayer('muscle', meshData, palette, meshByStructureId)
    : buildMuscularLayer(palette, meshByStructureId);

  const root = new THREE.Group();
  root.name = 'anatomy_root';
  root.add(boneGroup, vesselGroup, muscleGroup);

  const groups: Record<AnatomicalSystem, THREE.Group> = {
    bone: boneGroup,
    muscle: muscleGroup,
    vessel: vesselGroup,
  };

  for (const structure of ANATOMY_STRUCTURES) {
    const meshes = meshByStructureId.get(structure.id);
    if (!meshes || meshes.length === 0) {
      throw new Error(`Missing built mesh for anatomy structure "${structure.id}".`);
    }
  }

  let disposed = false;

  return {
    root,
    groups,
    meshByStructureId,
    dispose(): void {
      if (disposed) {
        return;
      }
      disposed = true;
      disposeObject3DResources(root);
      palette.dispose();
      meshByStructureId.clear();
      boneGroup.clear();
      vesselGroup.clear();
      muscleGroup.clear();
      root.clear();
    },
  };
}

export { loadAnatomyMeshData } from './realMeshes';
export type { AnatomyMeshData } from './realMeshes';
