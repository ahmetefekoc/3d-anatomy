import * as THREE from 'three';
import { ANATOMY_STRUCTURES } from '../../data/anatomyRegistry';
import type { AnatomicalSystem } from '../../types/anatomy';
import { createAnatomyMaterialPalette } from '../materials/anatomyMaterials';
import { buildMuscularLayer } from './buildMuscularLayer';
import { buildSkeletalLayer } from './buildSkeletalLayer';
import { buildVascularLayer } from './buildVascularLayer';
import { buildBoneLandmarkMarkers } from './boneLandmarkMarkers';
import { disposeObject3DResources } from './geometryHelpers';
import { buildRealLayer, type AnatomyMeshData } from './realMeshes';

export interface AnatomyLayerGroups {
  root: THREE.Group;
  groups: Record<AnatomicalSystem, THREE.Group>;
  meshByStructureId: Map<string, THREE.Object3D[]>;
  landmarkGroup?: THREE.Group;
  landmarkMarkers?: Map<string, THREE.Object3D>;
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
  root.updateMatrixWorld(true);

  const groups: Record<AnatomicalSystem, THREE.Group> = {
    bone: boneGroup,
    muscle: muscleGroup,
    vessel: vesselGroup,
  };

  const expectedStructures =
    meshData?.softTissueStructures
      ? [...ANATOMY_STRUCTURES.filter((s) => s.system === 'bone'), ...meshData.softTissueStructures]
      : ANATOMY_STRUCTURES;

  for (const structure of expectedStructures) {
    const meshes = meshByStructureId.get(structure.id);
    if (!meshes || meshes.length === 0) {
      throw new Error(`Missing built mesh for anatomy structure "${structure.id}".`);
    }
  }

  const landmarkLayer = buildBoneLandmarkMarkers(meshByStructureId);

  let disposed = false;

  return {
    root,
    groups,
    meshByStructureId,
    landmarkGroup: landmarkLayer.group,
    landmarkMarkers: landmarkLayer.markersById,
    dispose(): void {
      if (disposed) {
        return;
      }
      disposed = true;
      disposeObject3DResources(root);
      disposeObject3DResources(landmarkLayer.group);
      palette.dispose();
      meshByStructureId.clear();
      boneGroup.clear();
      vesselGroup.clear();
      muscleGroup.clear();
      landmarkLayer.markersById.clear();
      landmarkLayer.group.clear();
      root.clear();
    },
  };
}

export { loadAnatomyMeshData } from './realMeshes';
export type { AnatomyMeshData } from './realMeshes';
