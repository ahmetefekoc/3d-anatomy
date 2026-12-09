import type {
  AnatomicalSystem,
  AnatomyStructure,
  BodyRegion,
  Vec3Tuple,
  VesselKind,
} from '../types/anatomy';
import { midpointVec3, mirrorVec3 } from './skeletonAnchors';
import { SKELETON_ANCHORS } from './skeletonAnchors';
import {
  CERVICAL_VERTEBRAE_STRUCTURES,
  ERECTOR_SPINAE_STRUCTURES,
  FOOT_BONE_STRUCTURES,
  HAND_BONE_STRUCTURES,
  LOWER_LIMB_DETAILED_MUSCLES,
  LUMBAR_VERTEBRAE_STRUCTURES,
  RIB_STRUCTURES,
  SCALENE_MUSCLE_STRUCTURES,
  STERNUM_STRUCTURES,
  THORACIC_VERTEBRAE_STRUCTURES,
  UPPER_LIMB_DETAILED_MUSCLES,
} from './detailedStructures';

interface MidlineConceptInput {
  baseId: string;
  latinName: string;
  turkishName: string;
  system: AnatomicalSystem;
  vesselKind?: VesselKind;
  region: BodyRegion;
  subregionTurkish: string;
  educationalSummary: string;
  layerDepth: number;
  boundsCenter: Vec3Tuple;
  laterality?: 'midline' | 'right' | 'left';
}

interface PairedConceptInput {
  baseId: string;
  latinName: string;
  turkishName: string;
  system: AnatomicalSystem;
  vesselKind?: VesselKind;
  region: BodyRegion;
  subregionTurkish: string;
  educationalSummary: string;
  layerDepth: number;
  canonicalLeftCenter: Vec3Tuple;
}

function defineMidlineOrSingleConcept(input: MidlineConceptInput): AnatomyStructure {
  return {
    id: input.baseId,
    baseId: input.baseId,
    latinName: input.latinName,
    turkishName: input.turkishName,
    system: input.system,
    ...(input.vesselKind ? { vesselKind: input.vesselKind } : {}),
    region: input.region,
    laterality: input.laterality ?? 'midline',
    subregionTurkish: input.subregionTurkish,
    educationalSummary: input.educationalSummary,
    layerDepth: input.layerDepth,
    boundsCenter: input.boundsCenter,
  };
}

function definePairedConcept(input: PairedConceptInput): [AnatomyStructure, AnatomyStructure] {
  const shared = {
    baseId: input.baseId,
    latinName: input.latinName,
    turkishName: input.turkishName,
    system: input.system,
    ...(input.vesselKind ? { vesselKind: input.vesselKind } : {}),
    region: input.region,
    subregionTurkish: input.subregionTurkish,
    educationalSummary: input.educationalSummary,
    layerDepth: input.layerDepth,
  };

  return [
    {
      ...shared,
      id: `${input.baseId}_r`,
      laterality: 'right',
      boundsCenter: mirrorVec3('right', input.canonicalLeftCenter),
    },
    {
      ...shared,
      id: `${input.baseId}_l`,
      laterality: 'left',
      boundsCenter: mirrorVec3('left', input.canonicalLeftCenter),
    },
  ];
}

const { head, spine, thorax, pelvis, upperLimb, lowerLimb, vascularTrunks } = SKELETON_ANCHORS;

export const ANATOMY_STRUCTURES: readonly AnatomyStructure[] = [
  // =========================================================================
  // REGION 1: BAŞ VE BOYUN (head_neck) — 21 concepts / 35 structures
  // =========================================================================

  // --- Head & Neck Bones (8 concepts / 11 structures) ---
  defineMidlineOrSingleConcept({
    baseId: 'bone_hn_frontale',
    latinName: 'Os frontale',
    turkishName: 'Alın Kemiği (Frontal Kemik)',
    system: 'bone',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      'Alın bölgesini ve göz çukurunun tavanını oluşturur; içinde frontal sinüs bulunur.',
    layerDepth: 1,
    boundsCenter: head.frontalBoss,
  }),
  ...definePairedConcept({
    baseId: 'bone_hn_parietale',
    latinName: 'Os parietale',
    turkishName: 'Çeper Kemiği (Parietal Kemik)',
    system: 'bone',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      'Kafatası kubbesinin (calvaria) üst ve yan duvarlarını oluşturur; sagittal ve koronal sütürlerle birleşir.',
    layerDepth: 1,
    canonicalLeftCenter: head.parietal,
  }),
  ...definePairedConcept({
    baseId: 'bone_hn_temporale',
    latinName: 'Os temporale',
    turkishName: 'Şakak Kemiği (Temporal Kemik)',
    system: 'bone',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      'İşitme ve denge organlarını (meatus acusticus, mastoid çıkıntı) barındırır; zigomatik kemerle eklemleşir.',
    layerDepth: 1,
    canonicalLeftCenter: head.temporal,
  }),
  defineMidlineOrSingleConcept({
    baseId: 'bone_hn_occipitale',
    latinName: 'Os occipitale',
    turkishName: 'Artkafa Kemiği (Oksipital Kemik)',
    system: 'bone',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      'Kafatasının arka-alt kısmını oluşturur; foramen magnum aracılığıyla omurilik geçişini sağlar.',
    layerDepth: 1,
    boundsCenter: head.occipitalProtuberance,
  }),
  ...definePairedConcept({
    baseId: 'bone_hn_zygomaticum',
    latinName: 'Os zygomaticum',
    turkishName: 'Elmacık Kemiği (Zigomatik Kemik)',
    system: 'bone',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      'Yanak çıkıntısını ve göz çukurunun dış-alt kenarını oluşturur.',
    layerDepth: 1,
    canonicalLeftCenter: head.zygomatic,
  }),
  defineMidlineOrSingleConcept({
    baseId: 'bone_hn_maxilla',
    latinName: 'Maxilla',
    turkishName: 'Üst Çene Kemiği (Maksilla)',
    system: 'bone',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      'Üst dişleri taşır, sert damağın ön bölümünü ve burun boşluğu yan duvarını oluşturur.',
    layerDepth: 1,
    boundsCenter: head.maxilla,
  }),
  defineMidlineOrSingleConcept({
    baseId: 'bone_hn_mandibula',
    latinName: 'Mandibula',
    turkishName: 'Alt Çene Kemiği (Mandibula)',
    system: 'bone',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      'Kafatasının tek hareketli kemiğidir; çiğneme kaslarının tutunma yeri olup temporomandibular eklem (TME) ile eklemleşir.',
    layerDepth: 1,
    boundsCenter: midpointVec3(head.mandibleChin, [0, head.tmj[1], head.tmj[2]]),
  }),
  defineMidlineOrSingleConcept({
    baseId: 'bone_hn_sphenoidale',
    latinName: 'Os sphenoidale',
    turkishName: 'Temel Kemik (Sfenoid Kemik)',
    system: 'bone',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      'Kafa tabanının merkezinde yer alan kelebek şeklindeki kemiktir; sella turcica hipofiz bezini barındırır ve orbita arka duvarına katılır.',
    layerDepth: 1,
    boundsCenter: [0, 1.62, 0.01],
  }),
  defineMidlineOrSingleConcept({
    baseId: 'bone_hn_ethmoidale',
    latinName: 'Os ethmoidale',
    turkishName: 'Kalbur Kemik (Etmoid Kemik)',
    system: 'bone',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      'İki orbita arasında yer alır; lamina cribrosa üzerinden koku siniri (CN I) lifleri geçer, burun bölmesinin üst kısmını oluşturur.',
    layerDepth: 1,
    boundsCenter: [0, 1.63, 0.04],
  }),
  ...definePairedConcept({
    baseId: 'bone_hn_nasale',
    latinName: 'Os nasale',
    turkishName: 'Burun Kemiği (Nazal Kemik)',
    system: 'bone',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      'Burun sırtının üst kemik çatısını oluşturan çift yassı kemiktir; frontal kemik ve maksilla ile eklemleşir.',
    layerDepth: 1,
    canonicalLeftCenter: [0.008, 1.635, 0.075],
  }),
  ...definePairedConcept({
    baseId: 'bone_hn_lacrimale',
    latinName: 'Os lacrimale',
    turkishName: 'Gözyaşı Kemiği (Lakrimal Kemik)',
    system: 'bone',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      'Yüz kemiklerinin en küçüğüdür; göz çukurunun iç duvarının ön bölümünü oluşturur ve gözyaşı kesesine yataklık eder.',
    layerDepth: 1,
    canonicalLeftCenter: [0.016, 1.625, 0.055],
  }),
  ...definePairedConcept({
    baseId: 'bone_hn_palatinum',
    latinName: 'Os palatinum',
    turkishName: 'Damak Kemiği (Palatin Kemik)',
    system: 'bone',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      'L şeklindeki çift kemiktir; sert damağın arka üçte birini, burun boşluğunun yan duvarını ve orbita tabanının arka kısmını oluşturur.',
    layerDepth: 1,
    canonicalLeftCenter: [0.012, 1.59, 0.035],
  }),
  defineMidlineOrSingleConcept({
    baseId: 'bone_hn_vomer',
    latinName: 'Vomer',
    turkishName: 'Sapan Kemiği (Vomer)',
    system: 'bone',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      'Kemik burun bölmesinin (septum nasi osseum) alt-arka bölümünü oluşturan ince, tek orta hat kemiğidir.',
    layerDepth: 1,
    boundsCenter: [0, 1.605, 0.04],
  }),
  ...definePairedConcept({
    baseId: 'bone_hn_concha_nasalis_inferior',
    latinName: 'Concha nasalis inferior',
    turkishName: 'Alt Burun Konkası',
    system: 'bone',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      'Burun boşluğu yan duvarında yer alan bağımsız kemiktir; solunan havanın ısıtılması ve nemlendirilmesi için yüzey alanını artırır.',
    layerDepth: 1,
    canonicalLeftCenter: [0.013, 1.6, 0.045],
  }),
  defineMidlineOrSingleConcept({
    baseId: 'bone_hn_hyoideum',
    latinName: 'Os hyoideum',
    turkishName: 'Dil Kemiği (Hiyoid Kemik)',
    system: 'bone',
    region: 'head_neck',
    subregionTurkish: 'Boyun',
    educationalSummary:
      'Diğer kemiklerle doğrudan eklem yapmayan U şeklinde tek boyun kemiğidir; dil, yutak ve supra/infrahiyoid kaslara tutunma sağlar.',
    layerDepth: 1,
    boundsCenter: [0, 1.52, 0.02],
  }),
  ...CERVICAL_VERTEBRAE_STRUCTURES,

  // --- Head & Neck Muscles (7 concepts / 12 structures) ---
  defineMidlineOrSingleConcept({
    baseId: 'muscle_hn_frontalis',
    latinName: 'Musculus occipitofrontalis (Venter frontalis)',
    turkishName: 'Alın Kası (Frontal Karın)',
    system: 'muscle',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      'Kaşları kaldırır ve alında yatay kırışıklık oluşturur; n. facialis (CN VII) tarafından uyarılır.',
    layerDepth: 4,
    boundsCenter: [0, head.frontalBoss[1], head.frontalBoss[2] + 0.012],
  }),
  ...definePairedConcept({
    baseId: 'muscle_hn_temporalis',
    latinName: 'Musculus temporalis',
    turkishName: 'Şakak Kası (Temporal Kas)',
    system: 'muscle',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      "Fossa temporalis'ten başlayıp mandibulanın koronoid çıkıntısına tutunur; çeneyi güçlü kapatır (CN V3).",
    layerDepth: 4,
    canonicalLeftCenter: [head.temporal[0] + 0.006, 1.645, 0.005],
  }),
  ...definePairedConcept({
    baseId: 'muscle_hn_masseter',
    latinName: 'Musculus masseter',
    turkishName: 'Çiğneme Kası (Masseter)',
    system: 'muscle',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      "Arcus zygomaticus'tan mandibula köşesine uzanır; alt çeneyi yukarı çeker (n. mandibularis, CN V3).",
    layerDepth: 4,
    canonicalLeftCenter: [head.mandibleAngle[0] + 0.008, 1.58, 0.042],
  }),
  ...definePairedConcept({
    baseId: 'muscle_hn_orbicularis_oculi',
    latinName: 'Musculus orbicularis oculi',
    turkishName: 'Göz Çevresi Kası',
    system: 'muscle',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      'Göz kapaklarını kapatır ve gözyaşı drenajına yardım eder (n. facialis, CN VII).',
    layerDepth: 4,
    canonicalLeftCenter: [head.orbit[0], head.orbit[1], head.orbit[2] + 0.008],
  }),
  defineMidlineOrSingleConcept({
    baseId: 'muscle_hn_orbicularis_oris',
    latinName: 'Musculus orbicularis oris',
    turkishName: 'Ağız Çevresi Kası',
    system: 'muscle',
    region: 'head_neck',
    subregionTurkish: 'Kafatası',
    educationalSummary:
      'Dudakları büzer ve kapatır; konuşma ve beslenmede görevlidir (n. facialis, CN VII).',
    layerDepth: 4,
    boundsCenter: [0, head.mouth[1], head.mouth[2] + 0.004],
  }),
  ...definePairedConcept({
    baseId: 'muscle_hn_scm',
    latinName: 'Musculus sternocleidomastoideus',
    turkishName: 'Sternokleidomastoid Kas',
    system: 'muscle',
    region: 'head_neck',
    subregionTurkish: 'Boyun',
    educationalSummary:
      'Sternum ve klavikuladan mastoid çıkıntıya uzanır; başı karşı tarafa çevirir (n. accessorius, CN XI).',
    layerDepth: 4,
    canonicalLeftCenter: midpointVec3(
      [0.018, thorax.manubriumTop[1], 0.045],
      head.mastoid,
    ),
  }),
  ...SCALENE_MUSCLE_STRUCTURES,

  // --- Head & Neck Vessels (6 concepts / 12 structures) ---
  ...definePairedConcept({
    baseId: 'vessel_hn_carotis_communis',
    latinName: 'Arteria carotis communis',
    turkishName: 'Ortak Şah Atardamarı (Ortak Karotis Arter)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'head_neck',
    subregionTurkish: 'Boyun',
    educationalSummary:
      'Sağda brakiyosefalik trunkustan, solda doğrudan arkus aortadan çıkar; C4 düzeyinde iç ve dış dallara ayrılır.',
    layerDepth: 2,
    canonicalLeftCenter: [vascularTrunks.carotidHalfX, 1.47, 0.012],
  }),
  ...definePairedConcept({
    baseId: 'vessel_hn_carotis_interna',
    latinName: 'Arteria carotis interna',
    turkishName: 'İç Şah Atardamarı (İnternal Karotis Arter)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'head_neck',
    subregionTurkish: 'Boyun',
    educationalSummary:
      'Boyunda dal vermeden canalis caroticus ile kafatasına girer ve beyin ile gözü besler.',
    layerDepth: 2,
    canonicalLeftCenter: [vascularTrunks.carotidHalfX + 0.002, 1.585, 0.008],
  }),
  ...definePairedConcept({
    baseId: 'vessel_hn_carotis_externa',
    latinName: 'Arteria carotis externa',
    turkishName: 'Dış Şah Atardamarı (Eksternal Karotis Arter)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'head_neck',
    subregionTurkish: 'Boyun',
    educationalSummary:
      'Tiroid, dil, yüz ve saçlı deriyi besleyen dalları verir (a. facialis, a. temporalis superficialis).',
    layerDepth: 2,
    canonicalLeftCenter: [vascularTrunks.carotidHalfX + 0.01, 1.59, 0.024],
  }),
  ...definePairedConcept({
    baseId: 'vessel_hn_vertebralis',
    latinName: 'Arteria vertebralis',
    turkishName: 'Omurga Atardamarı (Vertebral Arter)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'head_neck',
    subregionTurkish: 'Boyun',
    educationalSummary:
      'Subklavyen arterden çıkar, C6-C1 transvers deliklerinden geçip foramen magnum ile beyin sapına ulaşır.',
    layerDepth: 2,
    canonicalLeftCenter: [0.018, spine.cervical[3][1], -0.022],
  }),
  ...definePairedConcept({
    baseId: 'vessel_hn_jugularis_interna',
    latinName: 'Vena jugularis interna',
    turkishName: 'İç Boyun Toplardamarı (İnternal Juguler Ven)',
    system: 'vessel',
    vesselKind: 'vein',
    region: 'head_neck',
    subregionTurkish: 'Boyun',
    educationalSummary:
      'Beyin ve derin yüz yapılarının venöz kanını toplar; SCM derininde seyredip subklavyen ven ile birleşir.',
    layerDepth: 2,
    canonicalLeftCenter: [0.034, 1.515, 0.016],
  }),
  ...definePairedConcept({
    baseId: 'vessel_hn_jugularis_externa',
    latinName: 'Vena jugularis externa',
    turkishName: 'Dış Boyun Toplardamarı (Eksternal Juguler Ven)',
    system: 'vessel',
    vesselKind: 'vein',
    region: 'head_neck',
    subregionTurkish: 'Boyun',
    educationalSummary:
      'Yüzeyel baş-boyun venöz drenajını taşır ve SCM yüzeyelinde çapraz seyrederek subklavyen vene dökülür.',
    layerDepth: 3,
    canonicalLeftCenter: [0.048, 1.51, 0.018],
  }),

  // =========================================================================
  // REGION 2: GÖVDE (trunk) — 25 concepts / 40 structures
  // =========================================================================

  // --- Trunk Bones (6 concepts / 8 structures) ---
  ...STERNUM_STRUCTURES,
  ...RIB_STRUCTURES,
  ...THORACIC_VERTEBRAE_STRUCTURES,
  ...LUMBAR_VERTEBRAE_STRUCTURES,
  defineMidlineOrSingleConcept({
    baseId: 'bone_tr_sacrum',
    latinName: 'Os sacrum (et Os coccygis)',
    turkishName: 'Kuyruk Sokumu Kemiği (Sakrum ve Koksiks)',
    system: 'bone',
    region: 'trunk',
    subregionTurkish: 'Pelvis',
    educationalSummary:
      'Beş kaynaşmış sakral omurdan oluşur; sakroiliak eklemle yükü pelvise ve alt ekstremiteye iletir.',
    layerDepth: 1,
    boundsCenter: midpointVec3(spine.sacrumTop, spine.sacrumApex),
  }),
  ...definePairedConcept({
    baseId: 'bone_tr_coxae',
    latinName: 'Os coxae',
    turkishName: 'Kalça Kemiği (Koksa)',
    system: 'bone',
    region: 'trunk',
    subregionTurkish: 'Pelvis',
    educationalSummary:
      "Ilium, ischium ve pubis'in kaynaşmasıyla oluşur; acetabulum'da femur başı ile kalça eklemini yapar.",
    layerDepth: 1,
    canonicalLeftCenter: pelvis.acetabulum,
  }),

  // --- Trunk Muscles (8 concepts / 16 structures) ---
  ...definePairedConcept({
    baseId: 'muscle_tr_pectoralis_major',
    latinName: 'Musculus pectoralis major',
    turkishName: 'Büyük Göğüs Kası (Pektoralis Majör)',
    system: 'muscle',
    region: 'trunk',
    subregionTurkish: 'Göğüs Kafesi',
    educationalSummary:
      'Klavikula ve sternumdan humerusa uzanır; kola adduksiyon ve iç rotasyon yaptırır.',
    layerDepth: 4,
    canonicalLeftCenter: [0.098, 1.34, 0.115],
  }),
  ...definePairedConcept({
    baseId: 'muscle_tr_rectus_abdominis',
    latinName: 'Musculus rectus abdominis',
    turkishName: 'Karın Düz Kası (Rektus Abdominis)',
    system: 'muscle',
    region: 'trunk',
    subregionTurkish: 'Karın',
    educationalSummary:
      "Pubis'ten 5-7. kıkırdak kaburgalara uzanır; tendinöz kesintileriyle gövdeyi öne büker.",
    layerDepth: 4,
    canonicalLeftCenter: [0.034, 1.055, 0.105],
  }),
  ...definePairedConcept({
    baseId: 'muscle_tr_obliquus_externus',
    latinName: 'Musculus obliquus externus abdominis',
    turkishName: 'Dış Eğik Karın Kası (Eksternal Oblik)',
    system: 'muscle',
    region: 'trunk',
    subregionTurkish: 'Karın',
    educationalSummary:
      'Alt 8 kaburgadan iliak kristaya uzanır; gövde rotasyonu ve karın içi basınç artışında görev alır.',
    layerDepth: 4,
    canonicalLeftCenter: [0.105, 1.085, 0.045],
  }),
  ...definePairedConcept({
    baseId: 'muscle_tr_serratus_anterior',
    latinName: 'Musculus serratus anterior',
    turkishName: 'Ön Dişli Kas (Serratus Anterior)',
    system: 'muscle',
    region: 'trunk',
    subregionTurkish: 'Göğüs Kafesi',
    educationalSummary:
      'Üst 8-9 kaburgadan skapulanın iç kenarına uzanır; skapulayı göğüs duvarına sabitler (n. thoracicus longus).',
    layerDepth: 3,
    canonicalLeftCenter: [0.145, 1.27, 0.01],
  }),
  ...definePairedConcept({
    baseId: 'muscle_tr_trapezius',
    latinName: 'Musculus trapezius',
    turkishName: 'Yamuk Kas (Trapez Kası)',
    system: 'muscle',
    region: 'trunk',
    subregionTurkish: 'Omurga ve Sırt',
    educationalSummary:
      "Oksipital kemik ve C7-T12'den klavikula ve skapula dikenine uzanır; omuzu kaldırır ve skapulayı çeker (CN XI).",
    layerDepth: 4,
    canonicalLeftCenter: [0.075, 1.38, -0.085],
  }),
  ...definePairedConcept({
    baseId: 'muscle_tr_latissimus_dorsi',
    latinName: 'Musculus latissimus dorsi',
    turkishName: 'Geniş Sırt Kası (Latissimus Dorsi)',
    system: 'muscle',
    region: 'trunk',
    subregionTurkish: 'Omurga ve Sırt',
    educationalSummary:
      'Torakolumbal fasyadan humerusa uzanır; kola ekstansiyon, adduksiyon ve iç rotasyon yaptırır.',
    layerDepth: 4,
    canonicalLeftCenter: [0.092, 1.14, -0.075],
  }),
  ...ERECTOR_SPINAE_STRUCTURES,
  ...definePairedConcept({
    baseId: 'muscle_tr_intercostales',
    latinName: 'Musculi intercostales externi',
    turkishName: 'Kaburgalar Arası Dış Kaslar',
    system: 'muscle',
    region: 'trunk',
    subregionTurkish: 'Göğüs Kafesi',
    educationalSummary:
      'Kaburga aralıklarını doldurur; inspirasyonda kaburgaları yukarı çekerek göğüs hacmini artırır.',
    layerDepth: 3,
    canonicalLeftCenter: [0.115, 1.29, 0.015],
  }),

  // --- Trunk Vessels (11 concepts / 16 structures) ---
  defineMidlineOrSingleConcept({
    baseId: 'vessel_tr_arcus_aortae',
    latinName: 'Arcus aortae',
    turkishName: 'Aort Kavsi (Arkus Aorta)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'trunk',
    subregionTurkish: 'Mediastinum',
    educationalSummary:
      'Kalpten çıkan çıkan aortun T4 düzeyindeki kavsidir; baş ve üst ekstremite ana dallarını verir.',
    layerDepth: 2,
    boundsCenter: vascularTrunks.aorticArchPath[2],
  }),
  defineMidlineOrSingleConcept({
    baseId: 'vessel_tr_truncus_brachiocephalicus',
    latinName: 'Truncus brachiocephalicus',
    turkishName: 'Kol-Baş Atardamar Kütüğü (Brakiyosefalik Trunkus)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'trunk',
    laterality: 'right',
    subregionTurkish: 'Mediastinum',
    educationalSummary:
      'Arkus aortanın ilk dalıdır; sağ sternoklaviküler eklem arkasında sağ ortak karotis ve sağ subklavyen artere ayrılır.',
    layerDepth: 2,
    boundsCenter: vascularTrunks.brachiocephalicArteryPath[1],
  }),
  defineMidlineOrSingleConcept({
    baseId: 'vessel_tr_aorta_thoracica',
    latinName: 'Aorta thoracica',
    turkishName: 'Göğüs Aortası (Torasik Aort)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'trunk',
    subregionTurkish: 'Mediastinum',
    educationalSummary:
      'T4-T12 arasında arka mediastende omurganın sol ön yüzü boyunca inen ana atardamardır.',
    layerDepth: 2,
    boundsCenter: vascularTrunks.thoracicAortaPath[1],
  }),
  defineMidlineOrSingleConcept({
    baseId: 'vessel_tr_aorta_abdominalis',
    latinName: 'Aorta abdominalis',
    turkishName: 'Karın Aortası (Abdominal Aort)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'trunk',
    subregionTurkish: 'Karın',
    educationalSummary:
      'T12 diyafram hiatustan L4 düzeyine kadar retroperitoneal ilerler; çölyak, mezenterik ve renal dalları verir.',
    layerDepth: 2,
    boundsCenter: vascularTrunks.abdominalAortaPath[1],
  }),
  ...definePairedConcept({
    baseId: 'vessel_tr_iliaca_communis_a',
    latinName: 'Arteria iliaca communis',
    turkishName: 'Ortak Kalça Atardamarı (Ortak İliak Arter)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'trunk',
    subregionTurkish: 'Pelvis',
    educationalSummary:
      'L4 düzeyinde abdominal aort bifurkasyonundan doğar ve sakroiliak eklem önünde iç-dış dallara ayrılır.',
    layerDepth: 2,
    canonicalLeftCenter: [0.028, 0.945, 0.016],
  }),
  ...definePairedConcept({
    baseId: 'vessel_tr_iliaca_externa_a',
    latinName: 'Arteria iliaca externa',
    turkishName: 'Dış Kalça Atardamarı (Eksternal İliak Arter)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'trunk',
    subregionTurkish: 'Pelvis',
    educationalSummary:
      'Psoas kenarı boyunca inguinal ligamente iner ve ligamentin altında femoral arter olarak devam eder.',
    layerDepth: 2,
    canonicalLeftCenter: [0.063, 0.88, 0.038],
  }),
  defineMidlineOrSingleConcept({
    baseId: 'vessel_tr_vena_cava_superior',
    latinName: 'Vena cava superior',
    turkishName: 'Üst Ana Toplardamar (Süperior Vena Kava)',
    system: 'vessel',
    vesselKind: 'vein',
    region: 'trunk',
    subregionTurkish: 'Mediastinum',
    educationalSummary:
      'Sağ ve sol brakiyosefalik venlerin birleşimiyle oluşur; baş, boyun ve üst ekstremite kanını sağ atriyuma taşır.',
    layerDepth: 2,
    boundsCenter: vascularTrunks.svcPath[1],
  }),
  ...definePairedConcept({
    baseId: 'vessel_tr_brachiocephalica_v',
    latinName: 'Vena brachiocephalica',
    turkishName: 'Kol-Baş Toplardamarı (Brakiyosefalik Ven)',
    system: 'vessel',
    vesselKind: 'vein',
    region: 'trunk',
    subregionTurkish: 'Mediastinum',
    educationalSummary:
      'İç juguler ven ile subklavyen venin birleştiği venöz açıdan (angulus venosus) oluşur.',
    layerDepth: 2,
    canonicalLeftCenter: [0.031, 1.405, 0.032],
  }),
  defineMidlineOrSingleConcept({
    baseId: 'vessel_tr_vena_cava_inferior',
    latinName: 'Vena cava inferior',
    turkishName: 'Alt Ana Toplardamar (İnferior Vena Kava)',
    system: 'vessel',
    vesselKind: 'vein',
    region: 'trunk',
    subregionTurkish: 'Karın',
    educationalSummary:
      "L5'te ortak iliak venlerin birleşmesiyle doğar; aortanın sağında yükselerek karaciğer arkasından sağ atriyuma açılır.",
    layerDepth: 2,
    boundsCenter: vascularTrunks.ivcPath[1],
  }),
  ...definePairedConcept({
    baseId: 'vessel_tr_iliaca_communis_v',
    latinName: 'Vena iliaca communis',
    turkishName: 'Ortak Kalça Toplardamarı (Ortak İliak Ven)',
    system: 'vessel',
    vesselKind: 'vein',
    region: 'trunk',
    subregionTurkish: 'Pelvis',
    educationalSummary:
      'Alt ekstremite ve pelvis venöz kanını inferior vena kavaya iletir.',
    layerDepth: 2,
    canonicalLeftCenter: [0.034, 0.93, 0.013],
  }),
  ...definePairedConcept({
    baseId: 'vessel_tr_iliaca_externa_v',
    latinName: 'Vena iliaca externa',
    turkishName: 'Dış Kalça Toplardamarı (Eksternal İliak Ven)',
    system: 'vessel',
    vesselKind: 'vein',
    region: 'trunk',
    subregionTurkish: 'Pelvis',
    educationalSummary:
      'Femoral venin inguinal ligament üzerindeki devamıdır; eksternal iliak arterin iç yanında seyreder.',
    layerDepth: 2,
    canonicalLeftCenter: [0.061, 0.875, 0.034],
  }),

  // =========================================================================
  // REGION 3: ÜST EKSTREMİTE (upper_limb) — 21 concepts / 42 structures
  // =========================================================================

  // --- Upper Limb Bones (6 concepts / 12 structures) ---
  ...definePairedConcept({
    baseId: 'bone_ul_clavicula',
    latinName: 'Clavicula',
    turkishName: 'Köprücük Kemiği (Klavikula)',
    system: 'bone',
    region: 'upper_limb',
    subregionTurkish: 'Omuz Kavşağı',
    educationalSummary:
      'S biçimli kemik olup üst ekstremiteyi aksiyel iskelete (sternuma) bağlayan tek kemik köprüdür.',
    layerDepth: 1,
    canonicalLeftCenter: midpointVec3(
      upperLimb.sternoclavicular,
      upperLimb.acromioclavicular,
    ),
  }),
  ...definePairedConcept({
    baseId: 'bone_ul_scapula',
    latinName: 'Scapula',
    turkishName: 'Kürek Kemiği (Skapula)',
    system: 'bone',
    region: 'upper_limb',
    subregionTurkish: 'Omuz Kavşağı',
    educationalSummary:
      'Üçgen yassı kemiktir; glenoid boşluğuyla humerus başıyla omuz eklemini oluşturur.',
    layerDepth: 1,
    canonicalLeftCenter: [
      (upperLimb.scapulaSuperiorMedial[0] +
        upperLimb.scapulaInferiorAngle[0] +
        upperLimb.glenoid[0]) /
        3,
      (upperLimb.scapulaSuperiorMedial[1] +
        upperLimb.scapulaInferiorAngle[1] +
        upperLimb.glenoid[1]) /
        3,
      (upperLimb.scapulaSuperiorMedial[2] +
        upperLimb.scapulaInferiorAngle[2] +
        upperLimb.glenoid[2]) /
        3,
    ],
  }),
  ...definePairedConcept({
    baseId: 'bone_ul_humerus',
    latinName: 'Humerus',
    turkishName: 'Kol Kemiği (Humerus)',
    system: 'bone',
    region: 'upper_limb',
    subregionTurkish: 'Kol',
    educationalSummary:
      'Üst ekstremitenin en uzun kemiğidir; proksimalde omuz, distalde radius ve ulna ile dirsek eklemini yapar.',
    layerDepth: 1,
    canonicalLeftCenter: midpointVec3(
      upperLimb.humeralHead,
      upperLimb.elbowCenter,
    ),
  }),
  ...definePairedConcept({
    baseId: 'bone_ul_radius',
    latinName: 'Radius',
    turkishName: 'Döner Kemik (Radius)',
    system: 'bone',
    region: 'upper_limb',
    subregionTurkish: 'Ön Kol',
    educationalSummary:
      'Ön kolun dış (lateral) kemiğidir; pronasyon-supinasyon hareketinde ulna etrafında döner ve el bileği ekleminin ana taşıyıcısıdır.',
    layerDepth: 1,
    canonicalLeftCenter: midpointVec3(
      upperLimb.radiusProximal,
      upperLimb.radiusDistal,
    ),
  }),
  ...definePairedConcept({
    baseId: 'bone_ul_ulna',
    latinName: 'Ulna',
    turkishName: 'Dirsek Kemiği (Ulna)',
    system: 'bone',
    region: 'upper_limb',
    subregionTurkish: 'Ön Kol',
    educationalSummary:
      'Ön kolun iç (medial) kemiğidir; proksimaldeki olecranon dirsek çıkıntısını oluşturur.',
    layerDepth: 1,
    canonicalLeftCenter: midpointVec3(
      upperLimb.ulnaProximal,
      upperLimb.ulnaDistal,
    ),
  }),
  ...HAND_BONE_STRUCTURES,

  // --- Upper Limb Muscles (6 concepts / 12 structures) ---
  ...definePairedConcept({
    baseId: 'muscle_ul_deltoideus',
    latinName: 'Musculus deltoideus',
    turkishName: 'Omuz Kası (Deltoid Kas)',
    system: 'muscle',
    region: 'upper_limb',
    subregionTurkish: 'Omuz Kavşağı',
    educationalSummary:
      "Klavikula ve akromiondan humerusun tuberositas deltoidea'sına uzanır; kolun ana abduktorudur (n. axillaris).",
    layerDepth: 4,
    canonicalLeftCenter: [0.212, 1.37, 0.0],
  }),
  ...UPPER_LIMB_DETAILED_MUSCLES,
  ...definePairedConcept({
    baseId: 'muscle_ul_triceps_brachii',
    latinName: 'Musculus triceps brachii',
    turkishName: 'Üç Başlı Kol Kası (Triseps Brakii)',
    system: 'muscle',
    region: 'upper_limb',
    subregionTurkish: 'Kol',
    educationalSummary:
      'Kolun arka yüzünü kaplar ve olecranona tutunur; dirsek ekleminin ana ekstansörüdür (n. radialis).',
    layerDepth: 4,
    canonicalLeftCenter: [0.212, 1.24, -0.028],
  }),
  ...definePairedConcept({
    baseId: 'muscle_ul_brachioradialis',
    latinName: 'Musculus brachioradialis',
    turkishName: 'Kol-Döner Kemik Kası (Brakiyoradiyal Kas)',
    system: 'muscle',
    region: 'upper_limb',
    subregionTurkish: 'Ön Kol',
    educationalSummary:
      'Humerustan radius stiloid çıkıntısına uzanır; yarı pronasyonda ön kolu büker (n. radialis).',
    layerDepth: 4,
    canonicalLeftCenter: [0.255, 1.005, 0.022],
  }),

  // --- Upper Limb Vessels (9 concepts / 18 structures) ---
  ...definePairedConcept({
    baseId: 'vessel_ul_subclavia_a',
    latinName: 'Arteria subclavia',
    turkishName: 'Köprücük Altı Atardamarı (Subklavyen Arter)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'upper_limb',
    subregionTurkish: 'Omuz Kavşağı',
    educationalSummary:
      'Skalen kaslar arasından ve klavikula altından geçerek 1. kaburga dış kenarında aksiller arter adını alır.',
    layerDepth: 2,
    canonicalLeftCenter: [0.085, 1.42, 0.005],
  }),
  ...definePairedConcept({
    baseId: 'vessel_ul_axillaris_a',
    latinName: 'Arteria axillaris',
    turkishName: 'Koltuk Altı Atardamarı (Aksiller Arter)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'upper_limb',
    subregionTurkish: 'Omuz Kavşağı',
    educationalSummary:
      'Koltuk altı çukurundan geçip teres major alt kenarında brakiyal artere dönüşür.',
    layerDepth: 2,
    canonicalLeftCenter: [0.166, 1.365, 0.008],
  }),
  ...definePairedConcept({
    baseId: 'vessel_ul_brachialis_a',
    latinName: 'Arteria brachialis',
    turkishName: 'Kol Atardamarı (Brakiyal Arter)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'upper_limb',
    subregionTurkish: 'Kol',
    educationalSummary:
      'Humerus iç yanında ve biseps oluğunda iner; dirsek çukurunda radyal ve ulnar dallara ayrılır (tansiyon ölçüm yeri).',
    layerDepth: 2,
    canonicalLeftCenter: [0.203, 1.21, 0.015],
  }),
  ...definePairedConcept({
    baseId: 'vessel_ul_radialis_a',
    latinName: 'Arteria radialis',
    turkishName: 'Ön Kol Dış Atardamarı (Radyal Arter)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'upper_limb',
    subregionTurkish: 'Ön Kol',
    educationalSummary:
      'Radius boyunca dış tarafta seyreder; el bileği dış-ön yüzünde nabız alınan klasik arterdir.',
    layerDepth: 2,
    canonicalLeftCenter: [0.242, 0.96, 0.024],
  }),
  ...definePairedConcept({
    baseId: 'vessel_ul_ulnaris_a',
    latinName: 'Arteria ulnaris',
    turkishName: 'Ön Kol İç Atardamarı (Ulnar Arter)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'upper_limb',
    subregionTurkish: 'Ön Kol',
    educationalSummary:
      'Ulna boyunca iç tarafta ilerleyip elde yüzeyel palmar arkın ana kaynağını oluşturur.',
    layerDepth: 2,
    canonicalLeftCenter: [0.225, 0.96, 0.018],
  }),
  ...definePairedConcept({
    baseId: 'vessel_ul_subclavia_v',
    latinName: 'Vena subclavia',
    turkishName: 'Köprücük Altı Toplardamarı (Subklavyen Ven)',
    system: 'vessel',
    vesselKind: 'vein',
    region: 'upper_limb',
    subregionTurkish: 'Omuz Kavşağı',
    educationalSummary:
      'Birinci kaburga üzerinden geçip internal juguler venle birleşerek brakiyosefalik veni oluşturur (santral kateter yeri).',
    layerDepth: 2,
    canonicalLeftCenter: [0.088, 1.415, 0.022],
  }),
  ...definePairedConcept({
    baseId: 'vessel_ul_axillaris_v',
    latinName: 'Vena axillaris',
    turkishName: 'Koltuk Altı Toplardamarı (Aksiller Ven)',
    system: 'vessel',
    vesselKind: 'vein',
    region: 'upper_limb',
    subregionTurkish: 'Omuz Kavşağı',
    educationalSummary:
      'Bazilik ve brakiyal venlerin birleşimiyle oluşur; aksiller arterin iç yanında seyreder.',
    layerDepth: 2,
    canonicalLeftCenter: [0.162, 1.365, 0.018],
  }),
  ...definePairedConcept({
    baseId: 'vessel_ul_cephalica_v',
    latinName: 'Vena cephalica',
    turkishName: 'Sefalik Toplardamar (Vena Sefalika)',
    system: 'vessel',
    vesselKind: 'vein',
    region: 'upper_limb',
    subregionTurkish: 'Kol',
    educationalSummary:
      'El sırtı dış yanından ön kol ve kolun dış yüzü boyunca yükselip deltopektoral olukta aksiller vene dökülür.',
    layerDepth: 3,
    canonicalLeftCenter: [0.235, 1.1, 0.028],
  }),
  ...definePairedConcept({
    baseId: 'vessel_ul_basilica_v',
    latinName: 'Vena basilica',
    turkishName: 'Bazilik Toplardamar (Vena Bazilika)',
    system: 'vessel',
    vesselKind: 'vein',
    region: 'upper_limb',
    subregionTurkish: 'Kol',
    educationalSummary:
      'Ön kol ve kolun iç yüzünde seyreder; kol ortasında derin fasyayı delip aksiller veni oluşturur.',
    layerDepth: 3,
    canonicalLeftCenter: [0.205, 1.08, 0.01],
  }),

  // =========================================================================
  // REGION 4: ALT EKSTREMİTE (lower_limb) — 21 concepts / 42 structures
  // =========================================================================

  // --- Lower Limb Bones (5 concepts / 10 structures) ---
  ...definePairedConcept({
    baseId: 'bone_ll_femur',
    latinName: 'Femur',
    turkishName: 'Uyluk Kemiği (Femur)',
    system: 'bone',
    region: 'lower_limb',
    subregionTurkish: 'Uyluk',
    educationalSummary:
      'İnsan vücudunun en uzun ve en güçlü kemiğidir; başı acetabulum ile, kondilleri tibia ile eklemleşir.',
    layerDepth: 1,
    canonicalLeftCenter: midpointVec3(
      lowerLimb.femoralHead,
      lowerLimb.kneeCenter,
    ),
  }),
  ...definePairedConcept({
    baseId: 'bone_ll_patella',
    latinName: 'Patella',
    turkishName: 'Diz Kapağı Kemiği (Patella)',
    system: 'bone',
    region: 'lower_limb',
    subregionTurkish: 'Diz',
    educationalSummary:
      'Vücudun en büyük sesamoid kemiğidir; kuadriseps tendonunun içinde yer alır ve kaldıraç kolunu uzatır.',
    layerDepth: 1,
    canonicalLeftCenter: lowerLimb.patellaCenter,
  }),
  ...definePairedConcept({
    baseId: 'bone_ll_tibia',
    latinName: 'Tibia',
    turkishName: 'Kaval Kemiği (Tibia)',
    system: 'bone',
    region: 'lower_limb',
    subregionTurkish: 'Bacak',
    educationalSummary:
      'Bacağın iç (medial) yük taşıyan ana kemiğidir; distalde medial malleolü oluşturur.',
    layerDepth: 1,
    canonicalLeftCenter: midpointVec3(
      lowerLimb.tibiaProximal,
      lowerLimb.tibiaDistal,
    ),
  }),
  ...definePairedConcept({
    baseId: 'bone_ll_fibula',
    latinName: 'Fibula',
    turkishName: 'Kamış Kemiği (Fibula)',
    system: 'bone',
    region: 'lower_limb',
    subregionTurkish: 'Bacak',
    educationalSummary:
      'Bacağın dış (lateral) ince kemiğidir; yük taşımaz, kas tutunması ve lateral malleol ile ayak bileği stabilitesi sağlar.',
    layerDepth: 1,
    canonicalLeftCenter: midpointVec3(
      lowerLimb.fibulaProximal,
      lowerLimb.fibulaDistal,
    ),
  }),
  ...FOOT_BONE_STRUCTURES,

  // --- Lower Limb Muscles (8 concepts / 16 structures) ---
  ...definePairedConcept({
    baseId: 'muscle_ll_gluteus_maximus',
    latinName: 'Musculus gluteus maximus',
    turkishName: 'Büyük Kalça Kası (Gluteus Maksimus)',
    system: 'muscle',
    region: 'lower_limb',
    subregionTurkish: 'Kalça Bölgesi',
    educationalSummary:
      'Kalça bölgesinin en yüzeyel ve güçlü kasıdır; uyluğa güçlü ekstansiyon ve dış rotasyon yaptırır (n. gluteus inferior).',
    layerDepth: 4,
    canonicalLeftCenter: [0.092, 0.89, -0.075],
  }),
  ...LOWER_LIMB_DETAILED_MUSCLES,
  ...definePairedConcept({
    baseId: 'muscle_ll_sartorius',
    latinName: 'Musculus sartorius',
    turkishName: 'Terzi Kası (Sartorius)',
    system: 'muscle',
    region: 'lower_limb',
    subregionTurkish: 'Uyluk',
    educationalSummary:
      "Vücudun en uzun kasıdır; spina iliaca anterior superior (SIAS)'tan tibia iç yüzüne çapraz iner (kalça ve diz fleksiyonu).",
    layerDepth: 4,
    canonicalLeftCenter: [0.095, 0.725, 0.045],
  }),
  ...definePairedConcept({
    baseId: 'muscle_ll_tibialis_anterior',
    latinName: 'Musculus tibialis anterior',
    turkishName: 'Ön Kaval Kası (Tibialis Anterior)',
    system: 'muscle',
    region: 'lower_limb',
    subregionTurkish: 'Bacak',
    educationalSummary:
      'Tibia dış yüzünden ayağın iç kenarına uzanır; ayağa dorsifleksiyon ve inversiyon yaptırır (n. fibularis profundus).',
    layerDepth: 4,
    canonicalLeftCenter: [0.106, 0.29, 0.036],
  }),

  // --- Lower Limb Vessels (8 concepts / 16 structures) ---
  ...definePairedConcept({
    baseId: 'vessel_ll_femoralis_a',
    latinName: 'Arteria femoralis',
    turkishName: 'Uyluk Atardamarı (Femoral Arter)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'lower_limb',
    subregionTurkish: 'Uyluk',
    educationalSummary:
      'Eksternal iliak arterin inguinal ligament altındaki devamıdır; femoral üçgenden adduktör kanala iner.',
    layerDepth: 2,
    canonicalLeftCenter: [0.075, 0.705, 0.024],
  }),
  ...definePairedConcept({
    baseId: 'vessel_ll_profunda_femoris_a',
    latinName: 'Arteria profunda femoris',
    turkishName: 'Derin Uyluk Atardamarı (Profunda Femoris Arter)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'lower_limb',
    subregionTurkish: 'Uyluk',
    educationalSummary:
      'Femoral arterin ana derin dalıdır; uyluk kaslarını ve femur başını besler.',
    layerDepth: 2,
    canonicalLeftCenter: [0.082, 0.715, 0.008],
  }),
  ...definePairedConcept({
    baseId: 'vessel_ll_poplitea_a',
    latinName: 'Arteria poplitea',
    turkishName: 'Diz Arkası Atardamarı (Popliteal Arter)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'lower_limb',
    subregionTurkish: 'Diz',
    educationalSummary:
      'Adduktör hiatustan çıkıp diz arkası çukurunda seyreder; diz altında ön ve arka tibial arterlere ayrılır.',
    layerDepth: 2,
    canonicalLeftCenter: [0.085, 0.5, -0.022],
  }),
  ...definePairedConcept({
    baseId: 'vessel_ll_tibialis_anterior_a',
    latinName: 'Arteria tibialis anterior',
    turkishName: 'Ön Kaval Atardamarı (Anterior Tibial Arter)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'lower_limb',
    subregionTurkish: 'Bacak',
    educationalSummary:
      'İnterosseöz membrandan öne geçip ön kompartmanda iner ve ayakta a. dorsalis pedis olarak devam eder.',
    layerDepth: 2,
    canonicalLeftCenter: [0.098, 0.26, 0.025],
  }),
  ...definePairedConcept({
    baseId: 'vessel_ll_tibialis_posterior_a',
    latinName: 'Arteria tibialis posterior',
    turkishName: 'Arka Kaval Atardamarı (Posterior Tibial Arter)',
    system: 'vessel',
    vesselKind: 'artery',
    region: 'lower_limb',
    subregionTurkish: 'Bacak',
    educationalSummary:
      'Arka bacak kompartmanında iner; medial malleol arkasından geçerek nabzı palpe edilir.',
    layerDepth: 2,
    canonicalLeftCenter: [0.082, 0.26, -0.018],
  }),
  ...definePairedConcept({
    baseId: 'vessel_ll_femoralis_v',
    latinName: 'Vena femoralis',
    turkishName: 'Uyluk Toplardamarı (Femoral Ven)',
    system: 'vessel',
    vesselKind: 'vein',
    region: 'lower_limb',
    subregionTurkish: 'Uyluk',
    educationalSummary:
      'Popliteal venin adduktör kanaldaki devamıdır; femoral üçgende femoral arterin iç yanında bulunur.',
    layerDepth: 2,
    canonicalLeftCenter: [0.067, 0.705, 0.02],
  }),
  ...definePairedConcept({
    baseId: 'vessel_ll_poplitea_v',
    latinName: 'Vena poplitea',
    turkishName: 'Diz Arkası Toplardamarı (Popliteal Ven)',
    system: 'vessel',
    vesselKind: 'vein',
    region: 'lower_limb',
    subregionTurkish: 'Diz',
    educationalSummary:
      'Diz arkası çukurunda popliteal arterin yüzeyelinde seyreder.',
    layerDepth: 2,
    canonicalLeftCenter: [0.08, 0.5, -0.028],
  }),
  ...definePairedConcept({
    baseId: 'vessel_ll_saphena_magna_v',
    latinName: 'Vena saphena magna',
    turkishName: 'Büyük Safen Toplardamarı (Vena Safena Magna)',
    system: 'vessel',
    vesselKind: 'vein',
    region: 'lower_limb',
    subregionTurkish: 'Uyluk',
    educationalSummary:
      'Vücudun en uzun yüzeyel toplardamarıdır; medial malleol önünden yükselip femoral üçgende femoral vene dökülür.',
    layerDepth: 3,
    canonicalLeftCenter: [0.064, 0.45, 0.04],
  }),
];

export const ANATOMY_BY_ID: ReadonlyMap<string, AnatomyStructure> = new Map(
  ANATOMY_STRUCTURES.map((structure) => [structure.id, structure]),
);

const runtimeStructuresById = new Map<string, AnatomyStructure>();
let activeRuntimeStructures: readonly AnatomyStructure[] | null = null;

export function registerRuntimeStructures(softTissueStructures: readonly AnatomyStructure[]): void {
  runtimeStructuresById.clear();
  for (const s of softTissueStructures) {
    runtimeStructuresById.set(s.id, s);
  }
  const bones = ANATOMY_STRUCTURES.filter((s) => s.system === 'bone');
  activeRuntimeStructures = [...bones, ...softTissueStructures];
}

export function getAllActiveStructures(): readonly AnatomyStructure[] {
  return activeRuntimeStructures ?? ANATOMY_STRUCTURES;
}

export const ANATOMY_CONCEPT_COUNT: number = new Set(
  ANATOMY_STRUCTURES.map((structure) => structure.baseId),
).size;

export function getStructureById(id: string): AnatomyStructure | undefined {
  return runtimeStructuresById.get(id) ?? ANATOMY_BY_ID.get(id);
}

export function getStructuresByBaseId(baseId: string): AnatomyStructure[] {
  const source = activeRuntimeStructures ?? ANATOMY_STRUCTURES;
  return source.filter((structure) => structure.baseId === baseId);
}
