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

export type Vec3Tuple = [number, number, number];

export interface AnatomyStructure {
  id: string;
  baseId: string;
  latinName: string;
  turkishName: string;
  system: AnatomicalSystem;
  vesselKind?: VesselKind;
  region: BodyRegion;
  laterality: Laterality;
  subregionTurkish: string;
  educationalSummary: string;
  layerDepth: number; // 1=bone, 2=deep vessel, 3=superficial vessel/deep muscle, 4=superficial muscle
  boundsCenter: [number, number, number];
}

export interface LayerVisibilityState {
  bone: boolean;
  muscle: boolean;
  vessel: boolean;
  artery: boolean;
  vein: boolean;
  opacity: Record<AnatomicalSystem, number>; // 1.0 opaque, e.g. 0.25 translucent
}

export const BODY_REGIONS: readonly BodyRegion[] = [
  'head_neck',
  'trunk',
  'upper_limb',
  'lower_limb',
] as const;

export const ANATOMICAL_SYSTEMS: readonly AnatomicalSystem[] = [
  'bone',
  'muscle',
  'vessel',
] as const;

export const BODY_REGION_LABELS_TR: Record<BodyRegion, string> = {
  head_neck: 'Baş ve Boyun',
  trunk: 'Gövde',
  upper_limb: 'Üst Ekstremite',
  lower_limb: 'Alt Ekstremite',
};

export const SYSTEM_LABELS_TR: Record<AnatomicalSystem, string> = {
  bone: 'Kemik Sistemi',
  muscle: 'Kas Sistemi',
  vessel: 'Damar Sistemi',
};

export const SYSTEM_SHORT_LABELS_TR: Record<AnatomicalSystem, string> = {
  bone: 'Kemik',
  muscle: 'Kas',
  vessel: 'Damar',
};

export const VESSEL_KIND_LABELS_TR: Record<VesselKind, string> = {
  artery: 'Atardamar (Arter)',
  vein: 'Toplardamar (Ven)',
};

export const LATERALITY_LABELS_TR: Record<Laterality, string> = {
  midline: 'Orta Hat',
  left: 'Sol',
  right: 'Sağ',
};

export const DEFAULT_LAYER_VISIBILITY: LayerVisibilityState = {
  bone: true,
  muscle: true,
  vessel: true,
  artery: true,
  vein: true,
  opacity: {
    bone: 1.0,
    muscle: 1.0,
    vessel: 1.0,
  },
};
