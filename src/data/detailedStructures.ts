import type { AnatomyStructure, BodyRegion, Vec3Tuple } from '../types/anatomy';
import { mirrorVec3 } from './skeletonAnchors';

function midlineBone(
  baseId: string,
  latinName: string,
  turkishName: string,
  region: BodyRegion,
  subregionTurkish: string,
  educationalSummary: string,
  boundsCenter: Vec3Tuple,
): AnatomyStructure {
  return {
    id: baseId,
    baseId,
    latinName,
    turkishName,
    system: 'bone',
    region,
    laterality: 'midline',
    subregionTurkish,
    educationalSummary,
    layerDepth: 1,
    boundsCenter,
  };
}

function pairedBone(
  baseId: string,
  latinName: string,
  turkishName: string,
  region: BodyRegion,
  subregionTurkish: string,
  educationalSummary: string,
  leftCenter: Vec3Tuple,
): [AnatomyStructure, AnatomyStructure] {
  const shared = {
    baseId,
    latinName,
    turkishName,
    system: 'bone' as const,
    region,
    subregionTurkish,
    educationalSummary,
    layerDepth: 1,
  };
  return [
    { ...shared, id: `${baseId}_r`, laterality: 'right', boundsCenter: mirrorVec3('right', leftCenter) },
    { ...shared, id: `${baseId}_l`, laterality: 'left', boundsCenter: mirrorVec3('left', leftCenter) },
  ];
}

function pairedMuscle(
  baseId: string,
  latinName: string,
  turkishName: string,
  region: BodyRegion,
  subregionTurkish: string,
  educationalSummary: string,
  layerDepth: number,
  leftCenter: Vec3Tuple,
): [AnatomyStructure, AnatomyStructure] {
  const shared = {
    baseId,
    latinName,
    turkishName,
    system: 'muscle' as const,
    region,
    subregionTurkish,
    educationalSummary,
    layerDepth,
  };
  return [
    { ...shared, id: `${baseId}_r`, laterality: 'right', boundsCenter: mirrorVec3('right', leftCenter) },
    { ...shared, id: `${baseId}_l`, laterality: 'left', boundsCenter: mirrorVec3('left', leftCenter) },
  ];
}

// ============================================================================
// 1. SERVİKAL, TORAKAL VE LUMBAL OMURLAR (24 ayrı omur)
// ============================================================================
export const CERVICAL_VERTEBRAE_STRUCTURES: AnatomyStructure[] = [
  midlineBone('bone_hn_atlas', 'Atlas (C1)', 'Atlas (1. Boyun Omuru - C1)', 'head_neck', 'Boyun',
    'Gövdesi ve spinöz çıkıntısı olmayan halka şeklindeki 1. boyun omurudur; oksipital kondillerle atlanto-oksipital eklemi oluşturur.', [0, 1.56, -0.02]),
  midlineBone('bone_hn_axis', 'Axis (C2)', 'Axis (2. Boyun Omuru - C2)', 'head_neck', 'Boyun',
    'Dens axis (odontoid çıkıntı) sayesinde başın rotasyon hareketini sağlayan 2. boyun omurudur.', [0, 1.545, -0.02]),
  midlineBone('bone_hn_vertebra_c3', 'Vertebra cervicalis III (C3)', '3. Boyun Omuru (C3)', 'head_neck', 'Boyun',
    'Tipik boyun omurudur; foramen transversarium içinden vertebral arter geçer.', [0, 1.53, -0.02]),
  midlineBone('bone_hn_vertebra_c4', 'Vertebra cervicalis IV (C4)', '4. Boyun Omuru (C4)', 'head_neck', 'Boyun',
    'Boyun orta düzeyinde yer alan tipik servikal omurdur; karotis bifurkasyonu komşuluğundadır.', [0, 1.515, -0.02]),
  midlineBone('bone_hn_vertebra_c5', 'Vertebra cervicalis V (C5)', '5. Boyun Omuru (C5)', 'head_neck', 'Boyun',
    'Tipik servikal omurdur; brakiyal pleksusun üst kökleri bu düzeyden çıkar.', [0, 1.5, -0.02]),
  midlineBone('bone_hn_vertebra_c6', 'Vertebra cervicalis VI (C6)', '6. Boyun Omuru (C6)', 'head_neck', 'Boyun',
    'Transvers çıkıntısında belirgin tuberculum caroticum (Chassaignac tüberkülü) bulunur.', [0, 1.485, -0.02]),
  midlineBone('bone_hn_vertebra_c7', 'Vertebra prominens (C7)', '7. Boyun Omuru (C7 - Vertebra Prominens)', 'head_neck', 'Boyun',
    'Uzun ve çatalsız spinöz çıkıntısı ense tabanında cilt altından kolayca palpe edilebilir.', [0, 1.468, -0.025]),
];

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export const THORACIC_VERTEBRAE_STRUCTURES: AnatomyStructure[] = Array.from({ length: 12 }, (_, idx) => {
  const n = idx + 1;
  return midlineBone(
    `bone_tr_vertebra_t${n}`,
    `Vertebra thoracica ${ROMAN[n]} (T${n})`,
    `${n}. Göğüs Omuru (T${n})`,
    'trunk',
    'Omurga',
    `Göğüs kafesinin arka duvarına katılan ${n}. torakal omurdur; ${n}. kaburga ile kostovertebral eklem yapar.`,
    [0, 1.44 - idx * 0.026, -0.06],
  );
});

export const LUMBAR_VERTEBRAE_STRUCTURES: AnatomyStructure[] = Array.from({ length: 5 }, (_, idx) => {
  const n = idx + 1;
  return midlineBone(
    `bone_tr_vertebra_l${n}`,
    `Vertebra lumbalis ${ROMAN[n]} (L${n})`,
    `${n}. Bel Omuru (L${n})`,
    'trunk',
    'Omurga',
    `Gövde ağırlığını taşımaya uyarlanmış geniş gövdeli ${n}. bel omurudur.`,
    [0, 1.11 - idx * 0.032, -0.03],
  );
});

// ============================================================================
// 2. STERNUM BÖLÜMLERİ (3 ayrı parça) VE KABURGALAR (12 çift kaburga)
// ============================================================================
export const STERNUM_STRUCTURES: AnatomyStructure[] = [
  midlineBone('bone_tr_manubrium_sterni', 'Manubrium sterni', 'Göğüs Kemiği Sapı (Manubrium Sterni)', 'trunk', 'Göğüs Kafesi',
    'Sternumun üst geniş bölümüdür; klavikulalar ve 1. kaburga kıkırdakları ile eklemleşir, üst kenarında incisura jugularis bulunur.', [0, 1.38, 0.09]),
  midlineBone('bone_tr_corpus_sterni', 'Corpus sterni', 'Göğüs Kemiği Gövdesi (Corpus Sterni)', 'trunk', 'Göğüs Kafesi',
    'Sternumun uzun orta bölümüdür; 2–7. kaburga kıkırdakları yan kenarlarındaki çentiklere tutunur.', [0, 1.31, 0.1]),
  midlineBone('bone_tr_processus_xiphoideus', 'Processus xiphoideus', 'Kılıçsı Çıkıntı (Processus Xiphoideus)', 'trunk', 'Göğüs Kafesi',
    'Sternumun en alt küçük bölümüdür; diyafram ve karın ön duvarı kaslarının (linea alba) tutunma noktasıdır.', [0, 1.24, 0.1]),
];

export const RIB_STRUCTURES: AnatomyStructure[] = Array.from({ length: 12 }, (_, idx) => {
  const n = idx + 1;
  const kind = n <= 7 ? 'gerçek kaburga (costa vera)' : n <= 10 ? 'yalancı kaburga (costa spuria)' : 'yüzen kaburga (costa fluctuans)';
  return pairedBone(
    `bone_tr_costa_${n}`,
    `Costa ${ROMAN[n]}`,
    `${n}. Kaburga (Costa ${ROMAN[n]})`,
    'trunk',
    'Göğüs Kafesi',
    `Göğüs kafesini oluşturan ${n}. kaburgadır; ${kind} sınıfındadır.`,
    [0.125, 1.38 - idx * 0.026, -0.02],
  );
}).flat();

// ============================================================================
// 3. EL KEMİKLERİ (27 ayrı kemik x 2 = 54 yapı)
// ============================================================================
const FINGER_LATIN = ['', 'pollicis', 'digiti II', 'digiti III', 'digiti IV', 'digiti V'];
const FINGER_TR = ['', 'Başparmak', 'İşaret Parmağı', 'Orta Parmak', 'Yüzük Parmağı', 'Serçe Parmağı'];

export const HAND_BONE_STRUCTURES: AnatomyStructure[] = [
  // 8 Karpal (Bilek) Kemiği
  ...pairedBone('bone_ul_scaphoideum', 'Os scaphoideum', 'Sandal Kemik (Os Scaphoideum)', 'upper_limb', 'El Bileği (Karpal)',
    'Proksimal karpal sıranın en dış (radial) ve en sık kırılan bilek kemiğidir; radius ile eklemleşir.', [0.27, 0.8, 0.02]),
  ...pairedBone('bone_ul_lunatum', 'Os lunatum', 'Ay Kemik (Os Lunatum)', 'upper_limb', 'El Bileği (Karpal)',
    'Proksimal karpal sırada skafoid ile trikuetral arasında yer alan yarımay şeklindeki bilek kemiğidir.', [0.26, 0.8, 0.02]),
  ...pairedBone('bone_ul_triquetrum', 'Os triquetrum', 'Üçgen Kemik (Os Triquetrum)', 'upper_limb', 'El Bileği (Karpal)',
    'Proksimal karpal sıranın ulnar (iç) tarafında yer alan piramit şeklindeki bilek kemiğidir.', [0.25, 0.8, 0.02]),
  ...pairedBone('bone_ul_pisiforme', 'Os pisiforme', 'Bezelye Kemik (Os Pisiforme)', 'upper_limb', 'El Bileği (Karpal)',
    'M. flexor carpi ulnaris tendonu içinde yer alan sesamoid yapılı küçük bilek kemiğidir.', [0.245, 0.798, 0.03]),
  ...pairedBone('bone_ul_trapezium', 'Os trapezium', 'Büyük Çokgen Kemik (Os Trapezium)', 'upper_limb', 'El Bileği (Karpal)',
    'Distal karpal sıranın en dış kemiğidir; 1. metakarpal ile başparmağın eyer (sellar) eklemini yapar.', [0.275, 0.785, 0.025]),
  ...pairedBone('bone_ul_trapezoideum', 'Os trapezoideum', 'Küçük Çokgen Kemik (Os Trapezoideum)', 'upper_limb', 'El Bileği (Karpal)',
    'Distal karpal sırada trapezium ile kapitatum arasında yer alan kama şeklindeki bilek kemiğidir.', [0.268, 0.785, 0.022]),
  ...pairedBone('bone_ul_capitatum', 'Os capitatum', 'Başlı Kemik (Os Capitatum)', 'upper_limb', 'El Bileği (Karpal)',
    'Karpal kemiklerin en büyüğüdür; distal sıranın merkezinde yer alır ve 3. metakarpal ile eklemleşir.', [0.26, 0.785, 0.02]),
  ...pairedBone('bone_ul_hamatum', 'Os hamatum', 'Çengelli Kemik (Os Hamatum)', 'upper_limb', 'El Bileği (Karpal)',
    'Distal karpal sıranın en iç (ulnar) kemiğidir; palmar yüzünde hamulus ossis hamati çıkıntısı bulunur.', [0.25, 0.785, 0.02]),

  // 5 Metakarpal Kemik
  ...Array.from({ length: 5 }, (_, idx) => {
    const n = idx + 1;
    return pairedBone(
      `bone_ul_metacarpale_${n}`,
      `Os metacarpi ${ROMAN[n]}`,
      `${n}. El Tarağı Kemiği (${n}. Metakarpal)`,
      'upper_limb',
      'El Tarağı (Metakarp)',
      `${FINGER_TR[n]} ekseninde avuç içi iskeletini oluşturan ${n}. metakarpal kemiktir.`,
      [0.275 - idx * 0.008, 0.755, 0.03],
    );
  }).flat(),

  // 14 El Falanksı
  ...Array.from({ length: 5 }, (_, idx) => {
    const n = idx + 1;
    const out: AnatomyStructure[] = [];
    out.push(
      ...pairedBone(
        `bone_ul_phalanx_prox_${n}`,
        `Phalanx proximalis ${FINGER_LATIN[n]}`,
        `${FINGER_TR[n]} Proksimal Falanksı`,
        'upper_limb',
        'El Parmak Kemikleri',
        `${FINGER_TR[n]} için metakarpofalangeal ekleme katılan proksimal parmak kemiğidir.`,
        [0.28 - idx * 0.01, 0.72, 0.035],
      ),
    );
    if (n >= 2) {
      out.push(
        ...pairedBone(
          `bone_ul_phalanx_med_${n}`,
          `Phalanx media ${FINGER_LATIN[n]}`,
          `${FINGER_TR[n]} Orta Falanksı`,
          'upper_limb',
          'El Parmak Kemikleri',
          `${FINGER_TR[n]} orta boğumunu oluşturan orta parmak kemiğidir.`,
          [0.28 - idx * 0.01, 0.7, 0.038],
        ),
      );
    }
    out.push(
      ...pairedBone(
        `bone_ul_phalanx_dist_${n}`,
        `Phalanx distalis ${FINGER_LATIN[n]}`,
        `${FINGER_TR[n]} Distal Falanksı`,
        'upper_limb',
        'El Parmak Kemikleri',
        `${FINGER_TR[n]} uç boğumunu oluşturan distal parmak kemiğidir.`,
        [0.28 - idx * 0.01, 0.68, 0.04],
      ),
    );
    return out;
  }).flat(),
];

// ============================================================================
// 4. AYAK KEMİKLERİ (26 ayrı kemik x 2 = 52 yapı)
// ============================================================================
const TOE_LATIN = ['', 'hallucis', 'digiti pedis II', 'digiti pedis III', 'digiti pedis IV', 'digiti pedis V'];
const TOE_TR = ['', 'Ayak Başparmağı', '2. Ayak Parmağı', '3. Ayak Parmağı', '4. Ayak Parmağı', '5. Ayak Parmağı'];

export const FOOT_BONE_STRUCTURES: AnatomyStructure[] = [
  // 7 Tarsal (Ayak Bileği) Kemiği
  ...pairedBone('bone_ll_talus', 'Talus', 'Aşık Kemiği (Talus)', 'lower_limb', 'Ayak Bileği (Tarsal)',
    'Tibia ve fibula ile ayak bileği (talokrural) eklemini yapan, kas tutunması olmayan tarsal kemiktir.', [0.09, 0.055, 0.0]),
  ...pairedBone('bone_ll_calcaneus', 'Calcaneus', 'Topuk Kemiği (Kalkaneus)', 'lower_limb', 'Ayak Bileği (Tarsal)',
    'Ayak bileğinin en büyük kemiğidir; vücut ağırlığını zemine iletir ve Aşil tendonunun tutunma yeridir.', [0.09, 0.025, -0.03]),
  ...pairedBone('bone_ll_naviculare', 'Os naviculare', 'Sandal Kemik (Os Naviculare)', 'lower_limb', 'Ayak Bileği (Tarsal)',
    'Ayak iç kenarında talus ile üç küneiform kemik arasında yer alan tekne şeklindeki tarsal kemiktir.', [0.085, 0.04, 0.03]),
  ...pairedBone('bone_ll_cuboideum', 'Os cuboideum', 'Küp Kemik (Os Cuboideum)', 'lower_limb', 'Ayak Bileği (Tarsal)',
    'Ayak dış kenarında kalkaneus ile 4. ve 5. metatarsallar arasında yer alan tarsal kemiktir.', [0.12, 0.03, 0.03]),
  ...pairedBone('bone_ll_cuneiforme_mediale', 'Os cuneiforme mediale', 'İç Kama Kemiği (Medial Küneiform)', 'lower_limb', 'Ayak Bileği (Tarsal)',
    'Üç kama kemiğinin en büyüğüdür; naviküler ile 1. metatarsal arasında yer alır.', [0.08, 0.035, 0.055]),
  ...pairedBone('bone_ll_cuneiforme_intermedium', 'Os cuneiforme intermedium', 'Orta Kama Kemiği (İntermediate Küneiform)', 'lower_limb', 'Ayak Bileği (Tarsal)',
    'Üç kama kemiğinin en küçüğüdür; medial ve lateral küneiformlar arasında, 2. metatarsal arkasında yer alır.', [0.095, 0.035, 0.055]),
  ...pairedBone('bone_ll_cuneiforme_laterale', 'Os cuneiforme laterale', 'Dış Kama Kemiği (Lateral Küneiform)', 'lower_limb', 'Ayak Bileği (Tarsal)',
    'İntermediate küneiform ile kuboid arasında, 3. metatarsal arkasında yer alan kama kemiğidir.', [0.11, 0.035, 0.055]),

  // 5 Metatarsal Kemik
  ...Array.from({ length: 5 }, (_, idx) => {
    const n = idx + 1;
    return pairedBone(
      `bone_ll_metatarsale_${n}`,
      `Os metatarsi ${ROMAN[n]}`,
      `${n}. Ayak Tarağı Kemiği (${n}. Metatarsal)`,
      'lower_limb',
      'Ayak Tarağı (Metatars)',
      `${TOE_TR[n]} ekseninde ayak tarağı kemerini oluşturan ${n}. metatarsal kemiktir.`,
      [0.08 + idx * 0.012, 0.025, 0.095],
    );
  }).flat(),

  // 14 Ayak Falanksı
  ...Array.from({ length: 5 }, (_, idx) => {
    const n = idx + 1;
    const out: AnatomyStructure[] = [];
    out.push(
      ...pairedBone(
        `bone_ll_phalanx_prox_${n}`,
        `Phalanx proximalis ${TOE_LATIN[n]}`,
        `${TOE_TR[n]} Proksimal Falanksı`,
        'lower_limb',
        'Ayak Parmak Kemikleri',
        `${TOE_TR[n]} için metatarsofalangeal ekleme katılan proksimal parmak kemiğidir.`,
        [0.08 + idx * 0.014, 0.015, 0.13],
      ),
    );
    if (n >= 2) {
      out.push(
        ...pairedBone(
          `bone_ll_phalanx_med_${n}`,
          `Phalanx media ${TOE_LATIN[n]}`,
          `${TOE_TR[n]} Orta Falanksı`,
          'lower_limb',
          'Ayak Parmak Kemikleri',
          `${TOE_TR[n]} orta boğumunu oluşturan orta parmak kemiğidir.`,
          [0.08 + idx * 0.014, 0.012, 0.145],
        ),
      );
    }
    out.push(
      ...pairedBone(
        `bone_ll_phalanx_dist_${n}`,
        `Phalanx distalis ${TOE_LATIN[n]}`,
        `${TOE_TR[n]} Distal Falanksı`,
        'lower_limb',
        'Ayak Parmak Kemikleri',
        `${TOE_TR[n]} uç boğumunu oluşturan distal parmak kemiğidir.`,
        [0.08 + idx * 0.014, 0.01, 0.155],
      ),
    );
    return out;
  }).flat(),
];

// ============================================================================
// 5. AYRIŞTIRILMIŞ KASLAR (Her kas tek tek tıklanabilir)
// ============================================================================
export const SCALENE_MUSCLE_STRUCTURES: AnatomyStructure[] = [
  ...pairedMuscle('muscle_hn_scalenus_anterior', 'Musculus scalenus anterior', 'Ön Skalen Kas', 'head_neck', 'Boyun',
    'Boyun yan derin kasıdır; arkasından a. subclavia ve brakiyal pleksus, önünden v. subclavia ve n. phrenicus geçer.', 3, [0.036, 1.485, 0.005]),
  ...pairedMuscle('muscle_hn_scalenus_medius', 'Musculus scalenus medius', 'Orta Skalen Kas', 'head_neck', 'Boyun',
    'Skalen kasların en büyüğüdür; 1. kaburgaya tutunur ve brakiyal pleksusun arkasında yer alır.', 3, [0.044, 1.485, -0.008]),
  ...pairedMuscle('muscle_hn_scalenus_posterior', 'Musculus scalenus posterior', 'Arka Skalen Kas', 'head_neck', 'Boyun',
    'Skalen kasların en küçüğü ve en derini olup 2. kaburgaya tutunur; boyun lateral fleksiyonuna yardımcı olur.', 3, [0.046, 1.475, -0.018]),
];

export const ERECTOR_SPINAE_STRUCTURES: AnatomyStructure[] = [
  ...pairedMuscle('muscle_tr_iliocostalis', 'Musculus iliocostalis', 'İliokostal Kas', 'trunk', 'Sırt',
    'Erector spinae grubunun en dış (lateral) sütunudur; omurgaya ekstansiyon ve lateral fleksiyon yaptırır.', 3, [0.055, 1.18, -0.08]),
  ...pairedMuscle('muscle_tr_longissimus', 'Musculus longissimus', 'Longissimus Kası', 'trunk', 'Sırt',
    'Erector spinae grubunun en uzun orta sütunudur; lumbal, torakal, servikal ve kapitis bölümlerinden oluşur.', 3, [0.035, 1.22, -0.085]),
  ...pairedMuscle('muscle_tr_spinalis', 'Musculus spinalis', 'Spinalis Kası', 'trunk', 'Sırt',
    'Erector spinae grubunun spinöz çıkıntılara en yakın iç (medial) sütunudur.', 3, [0.018, 1.24, -0.09]),
];

export const UPPER_LIMB_DETAILED_MUSCLES: AnatomyStructure[] = [
  ...pairedMuscle('muscle_ul_biceps_brachii', 'Musculus biceps brachii', 'İki Başlı Kol Kası (Biceps Brachii)', 'upper_limb', 'Kol',
    'Caput longum ve caput breve olmak üzere iki başlıdır; önkola güçlü supinasyon ve dirseğe fleksiyon yaptırır.', 4, [0.215, 1.23, 0.03]),
  ...pairedMuscle('muscle_ul_brachialis', 'Musculus brachialis', 'Kol Kası (Brakiyalis)', 'upper_limb', 'Kol',
    'Biceps brachii altında yer alır; önkolun pozisyonundan bağımsız olarak dirseğin en güçlü fleksörüdür.', 3, [0.212, 1.16, 0.018]),
  ...pairedMuscle('muscle_ul_coracobrachialis', 'Musculus coracobrachialis', 'Korakobrakiyal Kas', 'upper_limb', 'Kol',
    'Processus coracoideus üzerinden humerusa uzanır; içinden n. musculocutaneus geçer.', 3, [0.185, 1.31, 0.015]),

  // Önkol Fleksörleri (7 ayrı kas)
  ...pairedMuscle('muscle_ul_pronator_teres', 'Musculus pronator teres', 'Yuvarlak Pronator Kas (Pronator Teres)', 'upper_limb', 'Önkol',
    'Önkolun başlıca pronator kasıdır; iki başı arasından n. medianus geçer.', 4, [0.23, 1.07, 0.02]),
  ...pairedMuscle('muscle_ul_flexor_carpi_radialis', 'Musculus flexor carpi radialis', 'Radial El Bileği Fleksörü', 'upper_limb', 'Önkol',
    'El bileğine fleksiyon ve radial deviasyon (abduksiyon) yaptırır; tendonu radial nabız kılavuzudur.', 4, [0.242, 0.99, 0.025]),
  ...pairedMuscle('muscle_ul_palmaris_longus', 'Musculus palmaris longus', 'Uzun Avuç İçi Kası (Palmaris Longus)', 'upper_limb', 'Önkol',
    'Aponeurosis palmaris içine tutunarak el bileği fleksiyonuna yardımcı olan ince yüzeyel kastır.', 4, [0.235, 0.99, 0.028]),
  ...pairedMuscle('muscle_ul_flexor_carpi_ulnaris', 'Musculus flexor carpi ulnaris', 'Ulnar El Bileği Fleksörü', 'upper_limb', 'Önkol',
    'El bileğine fleksiyon ve ulnar deviasyon (adduksiyon) yaptırır; n. ulnaris tarafından innerve edilir.', 4, [0.22, 0.98, 0.015]),
  ...pairedMuscle('muscle_ul_flexor_digitorum_superficialis', 'Musculus flexor digitorum superficialis', 'Yüzeyel Parmak Fleksörü', 'upper_limb', 'Önkol',
    '2–5. parmakların orta falankslarına tutunarak proksimal interfalangeal (PIP) eklemlere fleksiyon yaptırır.', 3, [0.235, 0.96, 0.02]),
  ...pairedMuscle('muscle_ul_flexor_digitorum_profundus', 'Musculus flexor digitorum profundus', 'Derin Parmak Fleksörü', 'upper_limb', 'Önkol',
    '2–5. parmakların distal falankslarına tutunarak distal interfalangeal (DIP) eklemleri büken tek kastır.', 3, [0.23, 0.95, 0.01]),
  ...pairedMuscle('muscle_ul_flexor_pollicis_longus', 'Musculus flexor pollicis longus', 'Uzun Başparmak Fleksörü', 'upper_limb', 'Önkol',
    'Başparmağın distal falanksına tutunarak başparmak interfalangeal eklemine fleksiyon yaptırır.', 3, [0.245, 0.94, 0.015]),

  // Önkol Ekstensörleri (10 ayrı kas)
  ...pairedMuscle('muscle_ul_extensor_carpi_radialis_longus', 'Musculus extensor carpi radialis longus', 'Uzun Radial El Bileği Ekstensörü', 'upper_limb', 'Önkol',
    'El bileğine ekstansiyon ve radial deviasyon yaptırır; 2. metakarpal tabanına tutunur.', 4, [0.258, 1.0, -0.005]),
  ...pairedMuscle('muscle_ul_extensor_carpi_radialis_brevis', 'Musculus extensor carpi radialis brevis', 'Kısa Radial El Bileği Ekstensörü', 'upper_limb', 'Önkol',
    'El bileğine ekstansiyon yaptırır; 3. metakarpal tabanına tutunur (tenisçi dirseği ile ilişkilidir).', 4, [0.255, 0.97, -0.01]),
  ...pairedMuscle('muscle_ul_extensor_digitorum', 'Musculus extensor digitorum', 'Parmak Ekstensörü', 'upper_limb', 'Önkol',
    '2–5. parmakların ekstansör aponevrozuna tutunarak parmaklara ve el bileğine ekstansiyon yaptırır.', 4, [0.248, 0.96, -0.02]),
  ...pairedMuscle('muscle_ul_extensor_digiti_minimi', 'Musculus extensor digiti minimi', 'Serçe Parmak Ekstensörü', 'upper_limb', 'Önkol',
    '5. parmağın bağımsız ekstansiyonunu sağlayan ince arka önkol kasıdır.', 4, [0.24, 0.95, -0.022]),
  ...pairedMuscle('muscle_ul_extensor_carpi_ulnaris', 'Musculus extensor carpi ulnaris', 'Ulnar El Bileği Ekstensörü', 'upper_limb', 'Önkol',
    '5. metakarpal tabanına tutunarak el bileğine ekstansiyon ve ulnar deviasyon yaptırır.', 4, [0.232, 0.96, -0.02]),
  ...pairedMuscle('muscle_ul_anconeus', 'Musculus anconeus', 'Ankoneus Kası', 'upper_limb', 'Önkol',
    'Dirsek arkasında küçük üçgen kastır; triceps brachii ile birlikte dirsek ekstansiyonuna yardımcı olur.', 4, [0.23, 1.08, -0.03]),
  ...pairedMuscle('muscle_ul_abductor_pollicis_longus', 'Musculus abductor pollicis longus', 'Uzun Başparmak Abduktörü', 'upper_limb', 'Önkol',
    '1. metakarpale tutunarak başparmağa abduksiyon yaptırır; anatomik enfiye çukurunun ön sınırına katılır.', 3, [0.255, 0.92, -0.005]),
  ...pairedMuscle('muscle_ul_extensor_pollicis_brevis', 'Musculus extensor pollicis brevis', 'Kısa Başparmak Ekstensörü', 'upper_limb', 'Önkol',
    'Başparmak proksimal falanksına ekstansiyon yaptırır; anatomik enfiye çukurunun ön sınırını oluşturur.', 3, [0.258, 0.9, -0.005]),
  ...pairedMuscle('muscle_ul_extensor_pollicis_longus', 'Musculus extensor pollicis longus', 'Uzun Başparmak Ekstensörü', 'upper_limb', 'Önkol',
    'Başparmak distal falanksına ekstansiyon yaptırır; anatomik enfiye çukurunun arka sınırını oluşturur.', 3, [0.25, 0.91, -0.015]),
  ...pairedMuscle('muscle_ul_extensor_indicis', 'Musculus extensor indicis', 'İşaret Parmağı Ekstensörü', 'upper_limb', 'Önkol',
    'İşaret parmağının diğer parmaklardan bağımsız olarak ekstansiyonunu sağlayan derin arka önkol kasıdır.', 3, [0.245, 0.9, -0.015]),
];

export const LOWER_LIMB_DETAILED_MUSCLES: AnatomyStructure[] = [
  // Kalça
  ...pairedMuscle('muscle_ll_gluteus_medius', 'Musculus gluteus medius', 'Orta Kalça Kası (Gluteus Medius)', 'lower_limb', 'Kalça',
    'Kalçanın başlıca abduktörüdür; yürüyüşte tek ayak üzerinde dururken pelvisin karşı tarafa düşmesini önler.', 4, [0.13, 0.94, -0.01]),
  ...pairedMuscle('muscle_ll_gluteus_minimus', 'Musculus gluteus minimus', 'Küçük Kalça Kası (Gluteus Minimus)', 'lower_limb', 'Kalça',
    'Gluteus medius altında yer alan derin kalça kasıdır; kalçaya abduksiyon ve iç rotasyon yaptırır.', 3, [0.115, 0.92, 0.0]),

  // Kuadriseps (4 ayrı kas)
  ...pairedMuscle('muscle_ll_rectus_femoris', 'Musculus rectus femoris', 'Düz Uyluk Kası (Rectus Femoris)', 'lower_limb', 'Uyluk Ön',
    'Kuadrisepsin iki eklem geçen (kalça fleksörü + diz ekstensörü) tek parçasıdır; spina iliaca anterior inferior (SIAI) üzerinden başlar.', 4, [0.1, 0.72, 0.055]),
  ...pairedMuscle('muscle_ll_vastus_lateralis', 'Musculus vastus lateralis', 'Dış Geniş Kas (Vastus Lateralis)', 'lower_limb', 'Uyluk Ön',
    'Kuadrisepsin en büyük ve en dış parçasıdır; diz eklemine güçlü ekstansiyon yaptırır.', 4, [0.13, 0.68, 0.025]),
  ...pairedMuscle('muscle_ll_vastus_medialis', 'Musculus vastus medialis', 'İç Geniş Kas (Vastus Medialis)', 'lower_limb', 'Uyluk Ön',
    'Uyluk ön-iç yüzünde yer alır; özellikle diz ekstansiyonunun son 15 derecesinde patellayı medialize ederek stabilize eder.', 4, [0.075, 0.62, 0.035]),
  ...pairedMuscle('muscle_ll_vastus_intermedius', 'Musculus vastus intermedius', 'Ara Geniş Kas (Vastus Intermedius)', 'lower_limb', 'Uyluk Ön',
    'Rectus femoris altında, femur ön yüzüne doğrudan yaslanan derin kuadriseps kasıdır.', 3, [0.1, 0.68, 0.03]),

  // Adduktörler (5 ayrı kas)
  ...pairedMuscle('muscle_ll_pectineus', 'Musculus pectineus', 'Tarak Kası (Pektineus)', 'lower_limb', 'Uyluk İç',
    'Femoral üçgenin tabanında yer alır; kalçaya fleksiyon ve adduksiyon yaptırır.', 3, [0.065, 0.81, 0.02]),
  ...pairedMuscle('muscle_ll_adductor_longus', 'Musculus adductor longus', 'Uzun Adduktör Kas', 'lower_limb', 'Uyluk İç',
    'Femoral üçgenin medial sınırını oluşturan yüzeyel uyluk iç kasıdır; kalçaya adduksiyon yaptırır.', 4, [0.065, 0.72, 0.02]),
  ...pairedMuscle('muscle_ll_adductor_brevis', 'Musculus adductor brevis', 'Kısa Adduktör Kas', 'lower_limb', 'Uyluk İç',
    'Adductor longus ve magnus arasında yer alır; önünden ve arkasından n. obturatorius dalları geçer.', 3, [0.06, 0.75, 0.005]),
  ...pairedMuscle('muscle_ll_adductor_magnus', 'Musculus adductor magnus', 'Büyük Adduktör Kas', 'lower_limb', 'Uyluk İç',
    'Uyluk iç kompartmanının en büyük kasıdır; hiatus adductorius içinden femoral damarlar popliteal bölgeye geçer.', 3, [0.065, 0.67, -0.01]),
  ...pairedMuscle('muscle_ll_gracilis', 'Musculus gracilis', 'İnce Kas (Grasilis)', 'lower_limb', 'Uyluk İç',
    'Uyluğun en iç ve yüzeyel uzun kasıdır; pes anserinus yapısına katılarak hem kalça adduksiyonu hem diz fleksiyonu yapar.', 4, [0.045, 0.67, 0.0]),

  // Hamstring (3 ayrı kas)
  ...pairedMuscle('muscle_ll_biceps_femoris', 'Musculus biceps femoris', 'İki Başlı Uyluk Kası (Biceps Femoris)', 'lower_limb', 'Uyluk Arka',
    'Hamstring grubunun dış (lateral) kasıdır; fibula başına tutunur, dize fleksiyon ve dış rotasyon yaptırır.', 4, [0.11, 0.65, -0.045]),
  ...pairedMuscle('muscle_ll_semitendinosus', 'Musculus semitendinosus', 'Yarı Tendinöz Kas (Semitendinosus)', 'lower_limb', 'Uyluk Arka',
    'Uzun alt tendonu ile tanınır; pes anserinus yapısına katılır, kalçaya ekstansiyon ve dize fleksiyon yaptırır.', 4, [0.075, 0.65, -0.05]),
  ...pairedMuscle('muscle_ll_semimembranosus', 'Musculus semimembranosus', 'Yarı Zarsı Kas (Semimembranosus)', 'lower_limb', 'Uyluk Arka',
    'Semitendinosus altında yer alan geniş tendonlu hamstring kasıdır; dize fleksiyon ve iç rotasyon yaptırır.', 3, [0.07, 0.64, -0.04]),

  // Baldır / Triceps Surae (2 ayrı kas)
  ...pairedMuscle('muscle_ll_gastrocnemius', 'Musculus gastrocnemius', 'İkiz Baldır Kası (Gastroknemius)', 'lower_limb', 'Bacak Arka',
    'Caput mediale ve caput laterale olmak üzere iki başlı yüzeyel baldır kasıdır; Aşil tendonu ile topuğa tutunarak plantar fleksiyon yaptırır.', 4, [0.095, 0.34, -0.05]),
  ...pairedMuscle('muscle_ll_soleus', 'Musculus soleus', 'Soleus Kası', 'lower_limb', 'Bacak Arka',
    'Gastroknemius altında yer alan güçlü yavaş kasılan baldır kasıdır; ayakta dik duruşta postürü korur ve plantar fleksiyon yapar.', 3, [0.095, 0.27, -0.038]),
];
