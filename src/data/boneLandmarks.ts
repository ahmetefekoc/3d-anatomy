import type { AnatomyStructure, BodyRegion, Laterality, Vec3Tuple } from '../types/anatomy';
import { ANATOMY_STRUCTURES, getStructureById } from './anatomyRegistry';

/**
 * Kemik üzerindeki tekil anatomik oluşumlar (çıkıntı, fossa, çentik, yüzey...).
 *
 * Konumlar kemik mesh'inin yerel sınır kutusuna göre normalize edilir:
 *   u: 0 = medial sınır, 1 = lateral sınır (sol taraf referansında)
 *   v: 0 = inferior sınır, 1 = superior sınır
 *   w: 0 = posterior sınır, 1 = anterior sınır
 * `surface` verildiğinde işaretçi, hedef bölgenin belirtilen yüzüne
 * (ör. fossa coronoidea için ön yüz) oturtulur.
 */
export type BoneSurfaceDirection =
  | 'anterior'
  | 'posterior'
  | 'medial'
  | 'lateral'
  | 'superior'
  | 'inferior';

export interface BoneLandmarkDefinition {
  id: string;
  boneBaseId: string;
  latinName: string;
  turkishName: string;
  description: string;
  u: number;
  v: number;
  w: number;
  surface?: BoneSurfaceDirection;
  /** Vurgu lekesinin yarıçapı; kemik boyutuna göre çarpan (varsayılan 0.04). */
  highlightScale?: number;
}

export interface BoneLandmarkInstance {
  instanceId: string;
  definitionId: string;
  boneBaseId: string;
  boneStructureId: string;
  boneLatinName: string;
  boneTurkishName: string;
  boneRegion: BodyRegion;
  laterality: Laterality;
  latinName: string;
  turkishName: string;
  description: string;
  u: number;
  v: number;
  w: number;
  surface?: BoneSurfaceDirection;
  highlightScale?: number;
}

function lm(
  boneBaseId: string,
  id: string,
  latinName: string,
  turkishName: string,
  description: string,
  u: number,
  v: number,
  w: number,
  surface?: BoneSurfaceDirection,
  highlightScale?: number,
): BoneLandmarkDefinition {
  return {
    id,
    boneBaseId,
    latinName,
    turkishName,
    description,
    u,
    v,
    w,
    ...(surface ? { surface } : {}),
    ...(highlightScale ? { highlightScale } : {}),
  };
}

// ============================================================================
// ÜST EKSTREMİTE
// ============================================================================

const HUMERUS_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_ul_humerus', 'caput_humeri', 'Caput humeri', 'Humerus Başı',
    'Glenoid boşlukla omuz eklemini yapan yuvarlak eklem yüzüdür; eklem kapsülü anatomik boyun hizasında tutunur.',
    0.12, 0.95, 0.55, 'medial'),
  lm('bone_ul_humerus', 'collum_anatomicum', 'Collum anatomicum', 'Anatomik Boyun',
    'Humerus başının hemen altındaki oluk; omuz eklemi kapsülünün yapışma yeridir.',
    0.3, 0.83, 0.55, 'anterior'),
  lm('bone_ul_humerus', 'tuberculum_majus', 'Tuberculum majus', 'Büyük Tüberkül',
    'Üst-dış yüzdeki büyük çıkıntı; m. supraspinatus, infraspinatus ve teres minor buraya tutunur.',
    0.6, 0.94, 0.55, 'lateral'),
  lm('bone_ul_humerus', 'tuberculum_minus', 'Tuberculum minus', 'Küçük Tüberkül',
    'Üst-ön-iç yüzdeki küçük çıkıntı; m. subscapularis tendonunun yapışma yeridir.',
    0.25, 0.88, 0.6, 'anterior'),
  lm('bone_ul_humerus', 'sulcus_intertubercularis', 'Sulcus intertubercularis', 'Tüberküller Arası Oluk',
    'İki tüberkül arasındaki oluk; m. biceps brachii uzun başının tendonu ve n. musculocutaneus dalı buradan geçer.',
    0.4, 0.89, 0.6, 'anterior'),
  lm('bone_ul_humerus', 'collum_chirurgicum', 'Collum chirurgicum', 'Cerrahi Boyun',
    'Tüberküllerin altında kalan dar bölge; humerusun en sık kırılan bölgesidir ve n. axillaris ile komşudur.',
    0.45, 0.76, 0.5, 'anterior'),
  lm('bone_ul_humerus', 'corpus_humeri', 'Corpus humeri', 'Humerus Gövdesi',
    'Üst ekstremitenin uzun diafiz bölümü; dış yüzünde tuberositas deltoidea, arkasında n. radialis oluğu bulunur.',
    0.55, 0.5, 0.5, 'anterior'),
  lm('bone_ul_humerus', 'tuberositas_deltoidea', 'Tuberositas deltoidea', 'Deltoid Tüberkülü',
    'Gövde dış yüzündeki pürüzlü çıkıntı; m. deltoideusun humerusa yapıştığı yerdir.',
    0.82, 0.55, 0.5, 'lateral'),
  lm('bone_ul_humerus', 'margo_medialis', 'Margo medialis', 'İç Kenar',
    'Humerus gövdesinin iç yan kenarı; medial intermuskuler septum ve bazı kas fasyaları buraya tutunur.',
    0.1, 0.45, 0.5, 'medial'),
  lm('bone_ul_humerus', 'margo_lateralis', 'Margo lateralis', 'Dış Kenar',
    'Humerus gövdesinin dış yan kenarı; lateral intermuskuler septum ve m. brachialis lifleri ile ilişkilidir.',
    0.9, 0.4, 0.5, 'lateral'),
  lm('bone_ul_humerus', 'sulcus_nervi_radialis', 'Sulcus nervi radialis', 'Radyal Sinir Oluğu',
    'Gövdenin arka yüzündeki spiral oluk; n. radialis ve a. profunda brachii buradan geçer.',
    0.55, 0.32, 0.4, 'posterior'),
  lm('bone_ul_humerus', 'fossa_coronoidea', 'Fossa coronoidea', 'Koronoidea Çukuru',
    'Distal humerusun ön yüzünde, trochlea üzerindeki çukur; dirsek tam fleksiyondayken ulnanın processus coronoideus’u buraya yerleşir.',
    0.55, 0.19, 0.5, 'anterior', 0.035),
  lm('bone_ul_humerus', 'fossa_radialis', 'Fossa radialis', 'Radyal Çukur',
    'Distal humerusun ön yüzünde, capitulum üzerindeki sığ çukur; dirsek fleksiyonunda radius başına yuva sağlar.',
    0.78, 0.19, 0.5, 'anterior', 0.032),
  lm('bone_ul_humerus', 'fossa_olecrani', 'Fossa olecrani', 'Olekranon Çukuru',
    'Distal humerusun arka yüzündeki derin çukur; dirsek ekstansiyonunda ulnanın olekranonu buraya girer.',
    0.55, 0.2, 0.5, 'posterior', 0.04),
  lm('bone_ul_humerus', 'epicondylus_medialis', 'Epicondylus medialis', 'İç Epikondil',
    'Distal humerusun iç yanındaki çıkıntı; m. flexor carpi ulnaris ve ön kol fleksörlerinin ortak başlangıcı, n. ulnaris komşuluğu.',
    0.08, 0.055, 0.5, 'medial'),
  lm('bone_ul_humerus', 'epicondylus_lateralis', 'Epicondylus lateralis', 'Dış Epikondil',
    'Distal humerusun dış yanındaki çıkıntı; ön kol ekstensörlerinin ortak başlangıç yeridir (tenisçi dirseği bölgesi).',
    0.95, 0.055, 0.5, 'lateral'),
  lm('bone_ul_humerus', 'capitulum_humeri', 'Capitulum humeri', 'Humerus Kapitulumu',
    'Distal dış taraftaki yarım küre biçimli eklem yüzü; radius başı ile humeroradial eklemi oluşturur.',
    0.78, 0.035, 0.5, 'inferior'),
  lm('bone_ul_humerus', 'trochlea_humeri', 'Trochlea humeri', 'Humerus Trohleası',
    'Distal iç taraftaki makara biçimli eklem yüzü; ulnanın incisura trochlearis’i ile humeroulnar eklemi yapar.',
    0.52, 0.035, 0.5, 'inferior'),
];

const SCAPULA_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_ul_scapula', 'acromion', 'Acromion', 'Akromiyon',
    'Skapulanın omuz üstündeki yassı çıkıntısı; klavikula ile akromioklavikular eklemi yapar.',
    0.92, 0.95, 0.5, 'superior'),
  lm('bone_ul_scapula', 'processus_coracoideus', 'Processus coracoideus', 'Korakoid Çıkıntı',
    'Öne doğru uzanan çengel biçimli çıkıntı; m. biceps brachii kısa başı, m. coracobrachialis ve pektoralis minör buraya tutunur.',
    0.9, 0.84, 0.6, 'anterior'),
  lm('bone_ul_scapula', 'cavitas_glenoidalis', 'Cavitas glenoidalis', 'Glenoid Boşluk',
    'Humerus başı ile omuz eklemini yapan sığ eklem çukuru; labrum glenoidale ile derinleşir.',
    0.98, 0.6, 0.5, 'lateral'),
  lm('bone_ul_scapula', 'spina_scapulae', 'Spina scapulae', 'Skapula Dikeni',
    'Skapulanın arka yüzündeki kemik sırt; akromiona doğru uzanır ve supra/infraspinatus fossalarını ayırır.',
    0.5, 0.84, 0.3, 'posterior'),
  lm('bone_ul_scapula', 'fossa_supraspinata', 'Fossa supraspinata', 'Üst Çukur',
    'Spina scapulae’nın üstündeki çukur; m. supraspinatus burada yer alır.',
    0.45, 0.91, 0.3, 'posterior'),
  lm('bone_ul_scapula', 'fossa_infraspinata', 'Fossa infraspinata', 'Alt Çukur',
    'Spina scapulae’nın altındaki geniş çukur; m. infraspinatus burada bulunur.',
    0.5, 0.45, 0.2, 'posterior'),
  lm('bone_ul_scapula', 'fossa_subscapularis', 'Fossa subscapularis', 'Kürek Kemiği Ön Çukuru',
    'Skapulanın ön (kostal) yüzündeki çukur; m. subscapularis bu fossada yer alır.',
    0.5, 0.55, 0.9, 'anterior'),
  lm('bone_ul_scapula', 'angulus_inferior', 'Angulus inferior', 'Alt Açı',
    'Skapulanın en alt köşesi; m. teres major ve latissimus dorsi lifleri ile ilişkilidir.',
    0.2, 0.02, 0.5, 'inferior'),
  lm('bone_ul_scapula', 'angulus_superior', 'Angulus superior', 'Üst Açı',
    'Skapulanın üst-iç köşesi; m. levator scapulae buraya tutunur.',
    0.7, 0.99, 0.5, 'superior'),
  lm('bone_ul_scapula', 'margo_medialis', 'Margo medialis', 'İç Kenar',
    'Skapulanın omurgaya bakan iç kenarı; rhomboid kaslar ve m. serratus anterior’un bazı lifleri buraya tutunur.',
    0.03, 0.4, 0.5, 'medial'),
];

const CLAVICULA_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_ul_clavicula', 'extremitas_sternalis', 'Extremitas sternalis', 'Sternal Uç',
    'Klavikulanın göğüs kemiğine bakan geniş iç ucu; sternoklavikular eklemi oluşturur.',
    0.02, 0.5, 0.5, 'medial'),
  lm('bone_ul_clavicula', 'corpus_claviculae', 'Corpus claviculae', 'Klavikula Gövdesi',
    'S biçimli kemik gövdesi; m. sternocleidomastoideus, pektoralis major ve deltoideusun yapışma alanlarını taşır.',
    0.5, 0.5, 0.5, 'superior'),
  lm('bone_ul_clavicula', 'extremitas_acromialis', 'Extremitas acromialis', 'Akromiyal Uç',
    'Klavikulanın omuz tarafındaki yassı ucu; akromion ile akromioklavikular eklemi yapar.',
    0.98, 0.5, 0.5, 'lateral'),
  lm('bone_ul_clavicula', 'tuberculum_conoideum', 'Tuberculum conoideum', 'Konoid Tüberkül',
    'Klavikula alt yüzündeki küçük çıkıntı; lig. coracoclaviculare’nin konoid parçası buraya tutunur.',
    0.78, 0.45, 0.3, 'inferior'),
];

const RADIUS_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_ul_radius', 'caput_radii', 'Caput radii', 'Radius Başı',
    'Proksimaldeki disk biçimli baş; humerusun capitulumu ve ulnanın incisura radialis’i ile eklemleşir.',
    0.5, 0.985, 0.5, 'superior'),
  lm('bone_ul_radius', 'collum_radii', 'Collum radii', 'Radius Boynu',
    'Radius başının altındaki dar boyun bölgesi; çocuklarda sık görülen radius başı kırıklarının yeridir.',
    0.5, 0.94, 0.5, 'anterior'),
  lm('bone_ul_radius', 'tuberositas_radii', 'Tuberositas radii', 'Radius Tüberkülü',
    'İç-ön yüzdeki pürüzlü çıkıntı; m. biceps brachii tendonu buraya yapışır ve ön kola supinasyon yaptırır.',
    0.25, 0.9, 0.6, 'medial'),
  lm('bone_ul_radius', 'corpus_radii', 'Corpus radii', 'Radius Gövdesi',
    'Distale doğru genişleyen ön kol kemiği gövdesi; pronator teres ve supinator gibi kasların tutunma alanlarını taşır.',
    0.55, 0.5, 0.5, 'lateral'),
  lm('bone_ul_radius', 'processus_styloideus_radii', 'Processus styloideus radii', 'Radius Stiloid Çıkıntısı',
    'Distal-dış yüzdeki küçük çıkıntı; el bileği bağları ve brakioradialis tendonu ile ilişkilidir.',
    0.88, 0.02, 0.5, 'lateral'),
  lm('bone_ul_radius', 'incisura_ulnaris', 'Incisura ulnaris', 'Ulnar Çentik',
    'Distal radiusun iç yanındaki çentik; ulna başı ile distal radioulnar eklemi oluşturur.',
    0.08, 0.1, 0.5, 'medial'),
  lm('bone_ul_radius', 'facies_articularis_carpalis', 'Facies articularis carpalis', 'Karpal Eklem Yüzü',
    'Distal radiusun el bileğine bakan eklem yüzü; skafoid ve lunatum ile radiokarpal eklemi yapar.',
    0.5, 0.01, 0.5, 'inferior'),
];

const ULNA_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_ul_ulna', 'olecranon', 'Olecranon', 'Olekranon',
    'Dirsek arkasındaki büyük çıkıntı; m. triceps brachii tendonu buraya tutunur ve dirsek ekstansiyonunda humerusun fossa olecrani’sine girer.',
    0.5, 0.98, 0.3, 'posterior'),
  lm('bone_ul_ulna', 'processus_coronoideus', 'Processus coronoideus', 'Koronoit Çıkıntı',
    'Ulnanın ön-proksimalindeki çıkıntı; dirsek fleksiyonunda humerusun fossa coronoidea’sına yerleşir.',
    0.5, 0.84, 0.7, 'anterior'),
  lm('bone_ul_ulna', 'incisura_trochlearis', 'Incisura trochlearis', 'Trohlear Çentik',
    'Proksimal ulnanın humerus trohleası ile eklemleşen büyük konkav yüzü; humeroulnar eklemi oluşturur.',
    0.55, 0.92, 0.5, 'anterior'),
  lm('bone_ul_ulna', 'tuberositas_ulnae', 'Tuberositas ulnae', 'Ulna Tüberkülü',
    'Processus coronoideus’un hemen altındaki pürüzlü alan; m. brachialis tendonu buraya yapışır.',
    0.5, 0.8, 0.7, 'anterior'),
  lm('bone_ul_ulna', 'incisura_radialis', 'Incisura radialis', 'Radyal Çentik',
    'Proksimal ulnanın dış yanındaki küçük çentik; radius başı ile proksimal radioulnar eklemi yapar.',
    0.85, 0.86, 0.5, 'lateral'),
  lm('bone_ul_ulna', 'corpus_ulnae', 'Corpus ulnae', 'Ulna Gövdesi',
    'Ön kolun iç tarafındaki uzun gövde; m. flexor digitorum profundus ve pronator quadratus gibi kaslara yapışma sağlar.',
    0.5, 0.5, 0.5, 'anterior'),
  lm('bone_ul_ulna', 'caput_ulnae', 'Caput ulnae', 'Ulna Başı',
    'Distal ulnanın yuvarlak başı; radiusun incisura ulnaris’i ve el bileği diskus eklem diski ile ilişkilidir.',
    0.5, 0.02, 0.5, 'inferior'),
  lm('bone_ul_ulna', 'processus_styloideus_ulnae', 'Processus styloideus ulnae', 'Ulna Stiloid Çıkıntısı',
    'Distal ulnanın iç yanındaki küçük çıkıntı; el bileği bağlarının tutunma noktasıdır.',
    0.2, 0.02, 0.4, 'medial'),
];

// ============================================================================
// ALT EKSTREMİTE
// ============================================================================

const FEMUR_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_ll_femur', 'caput_femoris', 'Caput femoris', 'Femur Başı',
    'Asetabuluma oturan yuvarlak eklem başı; kalça eklemini oluşturur ve vücut ağırlığını taşır.',
    0.08, 0.94, 0.55, 'medial'),
  lm('bone_ll_femur', 'fovea_capitis', 'Fovea capitis femoris', 'Femur Başı Çukuru',
    'Femur başındaki küçük çukur; lig. capitis femoris (lig. teres) buraya tutunur ve başın kanlanmasına katkı verir.',
    0.03, 0.95, 0.55, 'medial'),
  lm('bone_ll_femur', 'collum_femoris', 'Collum femoris', 'Femur Boynu',
    'Baş ile trokanterleri birleştiren boyun; yaşlılarda osteoporotik kalça kırıklarının tipik yeridir.',
    0.3, 0.9, 0.5, 'anterior'),
  lm('bone_ll_femur', 'trochanter_major', 'Trochanter major', 'Büyük Trokanter',
    'Proksimal-dış yüzdeki büyük çıkıntı; gluteus medius, minimus ve piriformis kaslarının yapışma yeridir.',
    0.9, 0.96, 0.5, 'superior'),
  lm('bone_ll_femur', 'trochanter_minor', 'Trochanter minor', 'Küçük Trokanter',
    'Proksimal-iç-arka yüzdeki küçük çıkıntı; m. iliopsoas tendonu buraya yapışır.',
    0.25, 0.8, 0.4, 'posterior'),
  lm('bone_ll_femur', 'linea_aspera', 'Linea aspera', 'Sert Çizgi',
    'Femur gövdesinin arka yüzündeki uzun kemik sırtı; adduktör kaslar ve hamstring kasları buraya tutunur.',
    0.35, 0.5, 0.4, 'posterior'),
  lm('bone_ll_femur', 'corpus_femoris', 'Corpus femoris', 'Femur Gövdesi',
    'Vücudun en güçlü kemiğinin diafiz bölümü; ön yüzünde m. quadriceps femoris yer alır.',
    0.7, 0.5, 0.5, 'anterior'),
  lm('bone_ll_femur', 'condylus_medialis', 'Condylus medialis', 'İç Kondil',
    'Distal femur iç yanındaki eklem kondili; tibia ile medial tibiofemoral eklem bölümünü oluşturur.',
    0.15, 0.04, 0.5, 'inferior'),
  lm('bone_ll_femur', 'condylus_lateralis', 'Condylus lateralis', 'Dış Kondil',
    'Distal femur dış yanındaki eklem kondili; tibia ve fibula başı ile ilişkilidir.',
    0.85, 0.04, 0.5, 'inferior'),
  lm('bone_ll_femur', 'epicondylus_medialis', 'Epicondylus medialis', 'İç Epikondil',
    'Medial kondilin yanındaki çıkıntı; lig. collaterale tibiale buraya tutunur.',
    0.03, 0.07, 0.5, 'medial'),
  lm('bone_ll_femur', 'epicondylus_lateralis', 'Epicondylus lateralis', 'Dış Epikondil',
    'Lateral kondilin yanındaki çıkıntı; lig. collaterale fibulare ve popliteus tendonu ile ilişkilidir.',
    0.97, 0.07, 0.5, 'lateral'),
  lm('bone_ll_femur', 'facies_patellaris', 'Facies patellaris', 'Patellar Yüz',
    'Distal femur ön yüzündeki patella ile eklemleşen yüzey; diz fleksiyonunda patellanın kayma yolunu oluşturur.',
    0.5, 0.13, 0.9, 'anterior'),
];

const PATELLA_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_ll_patella', 'basis_patellae', 'Basis patellae', 'Patella Tabanı',
    'Patellanın üst kenarı; m. quadriceps femoris tendonu buraya tutunur.',
    0.5, 0.95, 0.5, 'superior'),
  lm('bone_ll_patella', 'apex_patellae', 'Apex patellae', 'Patella Tepesi',
    'Patellanın alt sivri ucu; lig. patellae buradan başlayıp tuberositas tibiae’ya uzanır.',
    0.5, 0.05, 0.5, 'inferior'),
  lm('bone_ll_patella', 'facies_anterior', 'Facies anterior', 'Ön Yüz',
    'Patellanın cilt altındaki ön yüzü; bursa prepatellaris ile komşudur ve travmaya açıktır.',
    0.5, 0.5, 0.9, 'anterior'),
  lm('bone_ll_patella', 'facies_articularis', 'Facies articularis', 'Eklem Yüzü',
    'Patellanın femura bakan arka eklem yüzü; patellofemoral eklemi oluşturur.',
    0.5, 0.5, 0.1, 'posterior'),
];

const TIBIA_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_ll_tibia', 'condylus_medialis', 'Condylus medialis', 'İç Kondil',
    'Tibia proksimalindeki iç eklem kondili; femur medial kondili ile eklemleşir.',
    0.15, 0.97, 0.5, 'superior'),
  lm('bone_ll_tibia', 'condylus_lateralis', 'Condylus lateralis', 'Dış Kondil',
    'Tibia proksimalindeki dış eklem kondili; femur lateral kondili ile eklemleşir.',
    0.85, 0.97, 0.5, 'superior'),
  lm('bone_ll_tibia', 'eminentia_intercondylaris', 'Eminentia intercondylaris', 'Kondiller Arası Çıkıntı',
    'Tibia platosunun ortasındaki çift tepeli çıkıntı; çapraz bağların tutunma alanlarını ayırır.',
    0.5, 0.985, 0.5, 'superior'),
  lm('bone_ll_tibia', 'tuberositas_tibiae', 'Tuberositas tibiae', 'Tibia Tüberkülü',
    'Proksimal-ön yüzdeki pürüzlü çıkıntı; lig. patellae buraya yapışır (Osgood-Schlatter bölgesi).',
    0.5, 0.84, 0.9, 'anterior'),
  lm('bone_ll_tibia', 'margo_anterior', 'Margo anterior', 'Ön Kenar',
    'Tibia gövdesinin ön yüzündeki keskin kemik sırt; cilt altında kolayca palpe edilir (shin).',
    0.5, 0.5, 0.95, 'anterior'),
  lm('bone_ll_tibia', 'corpus_tibiae', 'Corpus tibiae', 'Tibia Gövdesi',
    'Alt bacağın ana yük taşıyan kemiği; medial yüzü cilt altında yüzeyeldir.',
    0.6, 0.5, 0.5, 'medial'),
  lm('bone_ll_tibia', 'malleolus_medialis', 'Malleolus medialis', 'İç Malleol',
    'Ayak bileği iç yanındaki çıkıntı; ayak bileği ekleminin medial duvarını oluşturur ve deltoid bağ buraya tutunur.',
    0.05, 0.04, 0.5, 'medial'),
  lm('bone_ll_tibia', 'facies_articularis_inferior', 'Facies articularis inferior', 'Alt Eklem Yüzü',
    'Tibia plafonunun talus ile eklemleşen alt yüzü; ayak bileği ekleminin üst duvarını oluşturur.',
    0.5, 0.01, 0.5, 'inferior'),
];

const FIBULA_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_ll_fibula', 'caput_fibulae', 'Caput fibulae', 'Fibula Başı',
    'Proksimaldeki yuvarlak baş; tibia lateral kondili ile proksimal tibiofibular eklemi yapar ve n. peroneus communis komşuluğundadır.',
    0.5, 0.98, 0.5, 'superior'),
  lm('bone_ll_fibula', 'collum_fibulae', 'Collum fibulae', 'Fibula Boynu',
    'Başın hemen altındaki dar bölge; n. peroneus communis burada fibulanın etrafından dolanır.',
    0.5, 0.91, 0.5, 'anterior'),
  lm('bone_ll_fibula', 'corpus_fibulae', 'Corpus fibulae', 'Fibula Gövdesi',
    'Alt bacağın ince lateral kemiği; kaslar için geniş yapışma alanları sağlar, ağırlık taşımaz.',
    0.5, 0.5, 0.5, 'lateral'),
  lm('bone_ll_fibula', 'malleolus_lateralis', 'Malleolus lateralis', 'Dış Malleol',
    'Ayak bileği dış yanındaki çıkıntı; lateral ayak bileği bağlarının tutunma yeri ve ayak bileği ekleminin lateral duvarıdır.',
    0.5, 0.04, 0.5, 'lateral'),
  lm('bone_ll_fibula', 'facies_articularis_malleoli', 'Facies articularis malleoli', 'Malleol Eklem Yüzü',
    'Dış malleolun talus ile eklemleşen iç yüzü; ayak bileği ekleminin lateral duvarını tamamlar.',
    0.15, 0.04, 0.5, 'medial'),
];

const COXA_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_tr_coxae', 'ala_ossis_ilii', 'Ala ossis ilii', 'İlium Kanadı',
    'Kalça kemiğinin yassı üst kanadı; m. gluteus medius ve minimus ile m. iliacus’un yapışma alanlarını taşır.',
    0.6, 0.82, 0.5, 'lateral'),
  lm('bone_tr_coxae', 'crista_iliaca', 'Crista iliaca', 'İliak Krest',
    'İlium kanadının üst kenarı; gövde duvarı kasları ve fasyaları buraya tutunur, kemik iliği aspirasyonunda kullanılır.',
    0.6, 0.98, 0.5, 'superior'),
  lm('bone_tr_coxae', 'spina_iliaca_anterior_superior', 'Spina iliaca anterior superior', 'Ön Üst İliak Diken',
    'İliak krestin ön ucundaki belirgin çıkıntı; m. sartorius ve lig. inguinale buraya tutunur (ASIS).',
    0.45, 0.93, 0.9, 'anterior'),
  lm('bone_tr_coxae', 'spina_iliaca_anterior_inferior', 'Spina iliaca anterior inferior', 'Ön Alt İliak Diken',
    'ASIS’in altındaki çıkıntı; m. rectus femoris başlangıcı ve iliofemoral bağ ile ilişkilidir (AİİS).',
    0.5, 0.82, 0.9, 'anterior'),
  lm('bone_tr_coxae', 'acetabulum', 'Acetabulum', 'Asetabulum',
    'Femur başını alan derin çanak; ilium, iskium ve pubisin birleşmesiyle oluşan kalça eklemi yuvasıdır.',
    0.9, 0.5, 0.5, 'lateral'),
  lm('bone_tr_coxae', 'tuber_ischiadicum', 'Tuber ischiadicum', 'İskiyal Tüber',
    'Oturma sırasında ağırlığı taşıyan iskium çıkıntısı; hamstring kaslarının başlangıç yeridir.',
    0.65, 0.04, 0.4, 'inferior'),
  lm('bone_tr_coxae', 'ramus_superior_ossis_pubis', 'Ramus superior ossis pubis', 'Üst Pubik Ramus',
    'Pubis gövdesinden asetabuluma uzanan kemik kol; femoral damarlar ve m. pectineus ile komşudur.',
    0.2, 0.3, 0.7, 'anterior'),
  lm('bone_tr_coxae', 'symphysis_pubica', 'Symphysis pubica', 'Pubik Simfiz',
    'İki kalça kemiğinin ön ortada fibrokartilaj disk ile birleştiği yüz; doğumda genişleyebilir.',
    0.02, 0.3, 0.6, 'medial'),
  lm('bone_tr_coxae', 'incisura_ischiadica_major', 'Incisura ischiadica major', 'Büyük İskiyadik Çentik',
    'İlium ile iskium arasındaki büyük çentik; n. ischiadicus ve damarlar buradan geçerek uyluğa iner.',
    0.8, 0.3, 0.2, 'posterior'),
];

// ============================================================================
// BAŞ VE BOYUN
// ============================================================================

const MANDIBULA_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_hn_mandibula', 'corpus_mandibulae', 'Corpus mandibulae', 'Mandibula Gövdesi',
    'Alt çenenin yatay gövde bölümü; dişleri taşıyan alveolar kısım ve m. masseter gibi çiğneme kaslarının yapışma alanlarını içerir.',
    0.5, 0.12, 0.5, 'anterior'),
  lm('bone_hn_mandibula', 'protuberantia_mentalis', 'Protuberantia mentalis', 'Çene Çıkıntısı',
    'Mandibulanın ön orta hattındaki çıkıntı; insanlarda konuşma ve çene morfolojisinin karakteristik yapısıdır.',
    0.5, 0.02, 0.7, 'anterior'),
  lm('bone_hn_mandibula', 'ramus_mandibulae_dexter', 'Ramus mandibulae (dexter)', 'Sağ Mandibula Ramusu',
    'Sağ tarafta gövdeden yukarı uzanan dikey kemik plaka; m. masseter ve medial pterygoid arasında yer alır.',
    0.08, 0.55, 0.3, 'posterior'),
  lm('bone_hn_mandibula', 'ramus_mandibulae_sinister', 'Ramus mandibulae (sinister)', 'Sol Mandibula Ramusu',
    'Sol tarafta gövdeden yukarı uzanan dikey kemik plaka; çiğneme kasları arasında yer alır.',
    0.92, 0.55, 0.3, 'posterior'),
  lm('bone_hn_mandibula', 'angulus_mandibulae_dexter', 'Angulus mandibulae (dexter)', 'Sağ Mandibula Açısı',
    'Sağ tarafta ramus ile gövdenin birleştiği köşe; m. masseter ve medial pterygoidin yapışma bölgesidir.',
    0.1, 0.25, 0.2, 'inferior'),
  lm('bone_hn_mandibula', 'angulus_mandibulae_sinister', 'Angulus mandibulae (sinister)', 'Sol Mandibula Açısı',
    'Sol tarafta ramus ile gövdenin birleştiği köşe; çiğneme kaslarının yapışma bölgesidir.',
    0.9, 0.25, 0.2, 'inferior'),
  lm('bone_hn_mandibula', 'processus_condylaris_dexter', 'Processus condylaris (dexter)', 'Sağ Kondiler Çıkıntı',
    'Sağ temporomandibular eklemi yapan yuvarlak çıkıntı; çene açma-kapama hareketinin ana eksenidir.',
    0.06, 0.95, 0.3, 'superior'),
  lm('bone_hn_mandibula', 'processus_condylaris_sinister', 'Processus condylaris (sinister)', 'Sol Kondiler Çıkıntı',
    'Sol temporomandibular eklemi yapan yuvarlak çıkıntı; çene hareketlerinde dönme ve kayma merkezidir.',
    0.94, 0.95, 0.3, 'superior'),
  lm('bone_hn_mandibula', 'processus_coronoideus_dexter', 'Processus coronoideus (dexter)', 'Sağ Koronoid Çıkıntı',
    'Sağ ramusun ön-üstündeki sivri çıkıntı; m. temporalis tendonu buraya tutunur.',
    0.12, 0.9, 0.6, 'anterior'),
  lm('bone_hn_mandibula', 'processus_coronoideus_sinister', 'Processus coronoideus (sinister)', 'Sol Koronoid Çıkıntı',
    'Sol ramusun ön-üstündeki sivri çıkıntı; m. temporalis tendonunun yapışma yeridir.',
    0.88, 0.9, 0.6, 'anterior'),
];

const MAXILLA_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_hn_maxilla', 'corpus_maxillae', 'Corpus maxillae', 'Maksilla Gövdesi',
    'Üst çenenin ana gövdesi; içinde sinus maxillaris bulunur ve dişleri taşıyan alveolar çıkıntıyı oluşturur.',
    0.5, 0.5, 0.5, 'anterior'),
  lm('bone_hn_maxilla', 'processus_frontalis_dexter', 'Processus frontalis (dexter)', 'Sağ Frontal Çıkıntı',
    'Sağda frontal kemiğe doğru yükselen çıkıntı; orbita medial duvarının bir bölümünü yapar.',
    0.2, 0.9, 0.6, 'anterior'),
  lm('bone_hn_maxilla', 'processus_frontalis_sinister', 'Processus frontalis (sinister)', 'Sol Frontal Çıkıntı',
    'Solda frontal kemiğe doğru yükselen çıkıntı; orbita medial duvarına katılır.',
    0.8, 0.9, 0.6, 'anterior'),
  lm('bone_hn_maxilla', 'arcus_alveolaris', 'Arcus alveolaris', 'Alveolar Kemer',
    'Üst dişleri taşıyan kemik kemer; diş köklerini barındıran alveol yuvalarını içerir.',
    0.5, 0.04, 0.5, 'inferior'),
  lm('bone_hn_maxilla', 'foramen_infraorbitale_dexter', 'Foramen infraorbitale (dexter)', 'Sağ İnfraorbital Delik',
    'Sağda orbita altındaki delik; n. infraorbitalis ve damarları yüze açılır.',
    0.25, 0.55, 0.8, 'anterior'),
  lm('bone_hn_maxilla', 'foramen_infraorbitale_sinister', 'Foramen infraorbitale (sinister)', 'Sol İnfraorbital Delik',
    'Solda orbita altındaki delik; n. infraorbitalis ve damarlarını yüze taşır.',
    0.75, 0.55, 0.8, 'anterior'),
  lm('bone_hn_maxilla', 'processus_zygomaticus_dexter', 'Processus zygomaticus (dexter)', 'Sağ Zigomatik Çıkıntı',
    'Sağda elmacık kemiğine doğru uzanan çıkıntı; zigomatik kemerin ön bölümünü oluşturur.',
    0.06, 0.6, 0.5, 'lateral'),
  lm('bone_hn_maxilla', 'processus_zygomaticus_sinister', 'Processus zygomaticus (sinister)', 'Sol Zigomatik Çıkıntı',
    'Solda elmacık kemiğine doğru uzanan çıkıntı; yüzün yan duvarına katılır.',
    0.94, 0.6, 0.5, 'lateral'),
];

const FRONTAL_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_hn_frontale', 'squama_frontalis', 'Squama frontalis', 'Frontal Kemiğin Kabuğu',
    'Alın bölgesini oluşturan geniş yassı kemik parçası; kafatası kubbesinin ön duvarıdır.',
    0.5, 0.8, 0.6, 'anterior'),
  lm('bone_hn_frontale', 'glabella', 'Glabella', 'Glabella',
    'İki kaş arkı arasındaki ortada hafif çıkıntı; frontal sinüslerin ön duvarı burada bulunur.',
    0.5, 0.44, 0.8, 'anterior'),
  lm('bone_hn_frontale', 'arcus_superciliaris_dexter', 'Arcus superciliaris (dexter)', 'Sağ Kaş Arkı',
    'Sağda orbita üstündeki kemik kabartı; kaş bölgesinin şeklini verir.',
    0.3, 0.45, 0.8, 'anterior'),
  lm('bone_hn_frontale', 'arcus_superciliaris_sinister', 'Arcus superciliaris (sinister)', 'Sol Kaş Arkı',
    'Solda orbita üstündeki kemik kabartı; kaş bölgesinin morfolojisini oluşturur.',
    0.7, 0.45, 0.8, 'anterior'),
  lm('bone_hn_frontale', 'margo_supraorbitalis_dexter', 'Margo supraorbitalis (dexter)', 'Sağ Üst Orbita Kenarı',
    'Sağ orbita tavanının ön kenarı; n. supraorbitalis bu kenardaki çentikten geçer.',
    0.3, 0.38, 0.7, 'anterior'),
  lm('bone_hn_frontale', 'margo_supraorbitalis_sinister', 'Margo supraorbitalis (sinister)', 'Sol Üst Orbita Kenarı',
    'Sol orbita tavanının ön kenarı; supraorbital sinir ve damarlar buradan yüze çıkar.',
    0.7, 0.38, 0.7, 'anterior'),
  lm('bone_hn_frontale', 'facies_orbitalis', 'Facies orbitalis', 'Orbital Yüz',
    'Frontal kemiğin orbita tavanını oluşturan alt yüzü; göz küresinin üst komşuluğudur.',
    0.5, 0.3, 0.4, 'inferior'),
];

const OCCIPITAL_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_hn_occipitale', 'squama_occipitalis', 'Squama occipitalis', 'Oksipital Kabuk',
    'Kafatasının arka-alt bölümünü oluşturan yassı kemik; ense kaslarının yapışma alanlarını taşır.',
    0.5, 0.7, 0.6, 'posterior'),
  lm('bone_hn_occipitale', 'protuberantia_occipitalis_externa', 'Protuberantia occipitalis externa', 'Dış Oksipital Çıkıntı',
    'Ense ortasındaki belirgin kemik çıkıntı; lig. nuchae ve trapezius kası buraya tutunur.',
    0.5, 0.55, 0.9, 'posterior'),
  lm('bone_hn_occipitale', 'linea_nuchae_superior', 'Linea nuchae superior', 'Üst Ense Çizgisi',
    'Dış oksipital çıkıntıdan yanlara uzanan çizgi; ense kaslarının üst grubunun yapışma yeridir.',
    0.5, 0.62, 0.8, 'posterior'),
  lm('bone_hn_occipitale', 'foramen_magnum', 'Foramen magnum', 'Büyük Delik',
    'Kafatası tabanındaki büyük delik; medulla oblongata, vertebral arterler ve spinal aksesuar sinir buradan geçer.',
    0.5, 0.06, 0.5, 'inferior'),
  lm('bone_hn_occipitale', 'condylus_occipitalis_dexter', 'Condylus occipitalis (dexter)', 'Sağ Oksipital Kondil',
    'Sağda atlas ile atlanto-oksipital eklemi yapan elipsoid eklem yüzü; başın evet-hayır hareketine katılır.',
    0.3, 0.05, 0.5, 'inferior'),
  lm('bone_hn_occipitale', 'condylus_occipitalis_sinister', 'Condylus occipitalis (sinister)', 'Sol Oksipital Kondil',
    'Solda atlas ile eklemleşen oksipital kondil; başın fleksiyon-ekstansiyonunda rol alır.',
    0.7, 0.05, 0.5, 'inferior'),
];

const TEMPORAL_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_hn_temporale', 'pars_petrosa', 'Pars petrosa', 'Petröz Parça',
    'Temporal kemiğin piramit biçimli sert parçası; iç kulak ve internal karotis arteri barındırır.',
    0.35, 0.3, 0.3, 'inferior'),
  lm('bone_hn_temporale', 'processus_mastoideus', 'Processus mastoideus', 'Mastoid Çıkıntı',
    'Kulak arkasındaki meme biçimli çıkıntı; m. sternocleidomastoideus buraya tutunur ve içinde mastoid hava hücreleri bulunur.',
    0.55, 0.1, 0.4, 'inferior'),
  lm('bone_hn_temporale', 'porus_acusticus_externus', 'Porus acusticus externus', 'Dış Kulak Yolu Ağzı',
    'Dış kulak yolunun kafatasına açılan deliği; ses dalgalarının orta kulağa iletildiği giriş kapısıdır.',
    0.6, 0.45, 0.7, 'lateral'),
  lm('bone_hn_temporale', 'processus_zygomaticus', 'Processus zygomaticus', 'Zigomatik Çıkıntı',
    'Temporal kemiğin öne uzanan çıkıntısı; zigomatik kemerle birleşerek yüz yan duvarını tamamlar.',
    0.9, 0.6, 0.6, 'lateral'),
  lm('bone_hn_temporale', 'fossa_mandibularis', 'Fossa mandibularis', 'Mandibular Fossa',
    'Temporal kemiğin alt yüzündeki eklem çukuru; mandibula kondili ile temporomandibular eklemi oluşturur.',
    0.85, 0.55, 0.5, 'inferior'),
];

const ZYGOMATIC_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_hn_zygomaticum', 'corpus_ossis_zygomatici', 'Corpus ossis zygomatici', 'Elmacık Kemiği Gövdesi',
    'Yanak çıkıntısını oluşturan kemik gövde; m. masseterin ön kenarına komşudur.',
    0.5, 0.5, 0.6, 'lateral'),
  lm('bone_hn_zygomaticum', 'processus_frontalis', 'Processus frontalis', 'Frontal Çıkıntı',
    'Zigomatik kemiğin frontal kemiğe doğru yükselen çıkıntısı; orbita dış duvarını oluşturur.',
    0.35, 0.9, 0.5, 'superior'),
  lm('bone_hn_zygomaticum', 'processus_temporalis', 'Processus temporalis', 'Temporal Çıkıntı',
    'Zigomatik kemiğin arkaya uzanan çıkıntısı; temporal kemiğin zigomatik çıkıntısı ile zigomatik kemeri tamamlar.',
    0.9, 0.5, 0.5, 'lateral'),
  lm('bone_hn_zygomaticum', 'facies_orbitalis', 'Facies orbitalis', 'Orbital Yüz',
    'Zigomatik kemiğin orbitaya bakan iç yüzü; orbita lateral duvarının ön bölümünü oluşturur.',
    0.5, 0.55, 0.6, 'medial'),
  lm('bone_hn_zygomaticum', 'foramen_zygomaticofaciale', 'Foramen zygomaticofaciale', 'Zigomatikofasiyal Delik',
    'Zigomatik kemiğin yüz yüzündeki küçük delik; n. zygomaticofacialis’in dalları buradan çıkar.',
    0.6, 0.5, 0.7, 'lateral'),
];

const PARIETAL_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_hn_parietale', 'tuber_parietale', 'Tuber parietale', 'Parietal Tüberkül',
    'Parietal kemiğin dış yüzündeki en belirgin kabartı; kafatasının en geniş noktalarından birini oluşturur.',
    0.5, 0.55, 0.7, 'lateral'),
  lm('bone_hn_parietale', 'linea_temporalis_superior', 'Linea temporalis superior', 'Üst Temporal Çizgi',
    'Parietal kemiğin dış yüzündeki üst kavisli çizgi; temporal fasyanın yapışma yeridir.',
    0.5, 0.25, 0.7, 'lateral'),
  lm('bone_hn_parietale', 'angulus_frontalis', 'Angulus frontalis', 'Frontal Açı',
    'Parietal kemiğin ön-üst köşesi; frontal kemik ve sfenoidin büyük kanadı ile sütür yapar.',
    0.3, 0.9, 0.5, 'anterior'),
  lm('bone_hn_parietale', 'angulus_occipitalis', 'Angulus occipitalis', 'Oksipital Açı',
    'Parietal kemiğin arka-üst köşesi; oksipital kemikle lambdoid sütürü oluşturur.',
    0.5, 0.85, 0.5, 'posterior'),
];

const SPHENOID_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_hn_sphenoidale', 'ala_major', 'Ala major', 'Büyük Kanat',
    'Sfenoid kemiğin yanlara uzanan büyük kanadı; orbita, temporal fossa ve orta kranial fossanın duvarlarına katılır.',
    0.9, 0.55, 0.5, 'lateral'),
  lm('bone_hn_sphenoidale', 'sella_turcica', 'Sella turcica', 'Türk Eyeri',
    'Sfenoid kemiğin üst yüzündeki eyer biçimli çukur; hipofiz bezi (hypophysis) burada yer alır.',
    0.5, 0.9, 0.4, 'superior'),
  lm('bone_hn_sphenoidale', 'processus_pterygoideus', 'Processus pterygoideus', 'Pterygoid Çıkıntı',
    'Sfenoid kemiğin aşağı uzanan kanat biçimli çıkıntısı; pterygoid kasların başlangıç yeridir.',
    0.5, 0.2, 0.4, 'inferior'),
  lm('bone_hn_sphenoidale', 'sinus_sphenoidalis', 'Sinus sphenoidalis', 'Sfenoid Sinüs',
    'Sfenoid gövde içindeki hava boşluğu; burun boşluğunun arka-üst bölümüne açılır.',
    0.5, 0.5, 0.8, 'anterior'),
];

const ETHMOID_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_hn_ethmoidale', 'lamina_cribrosa', 'Lamina cribrosa', 'Delikli Lamina',
    'Etmoid kemiğin üst yüzündeki delikli plaka; n. olfactorius lifleri buradan koku soğanına geçer.',
    0.5, 0.85, 0.5, 'superior'),
  lm('bone_hn_ethmoidale', 'crista_galli', 'Crista galli', 'Horoz İbiği',
    'Etmoid kemiğin üst-orta hattındaki küçük çıkıntı; falx cerebri’nin ön ucuna tutunma sağlar.',
    0.5, 0.95, 0.4, 'superior'),
  lm('bone_hn_ethmoidale', 'lamina_orbitalis', 'Lamina orbitalis', 'Orbital Lamina',
    'Etmoid kemiğin orbitaya bakan ince yan duvarı; orbita medial duvarının büyük bölümünü oluşturur.',
    0.85, 0.5, 0.5, 'lateral'),
  lm('bone_hn_ethmoidale', 'concha_nasalis_superior', 'Concha nasalis superior', 'Üst Burun Konkası',
    'Etmoid kemiğin burun boşluğuna uzanan üst konkası; üst burun yolu sınırını oluşturur.',
    0.5, 0.35, 0.3, 'inferior'),
];

// ============================================================================
// GÖVDE
// ============================================================================

const STERNUM_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_tr_manubrium_sterni', 'incisura_jugularis', 'Incisura jugularis', 'Boyun Çentiği',
    'Manubriumun üst kenarındaki orta çentik; boyun ön bölgesinde kolayca palpe edilir.',
    0.5, 0.95, 0.5, 'superior'),
  lm('bone_tr_manubrium_sterni', 'incisura_clavicularis_dexter', 'Incisura clavicularis (dexter)', 'Sağ Klavikular Çentik',
    'Sağ klavikula ile sternoklavikular eklemi yapan çentik; manubriumun üst-yan köşesinde yer alır.',
    0.2, 0.85, 0.5, 'superior'),
  lm('bone_tr_manubrium_sterni', 'incisura_clavicularis_sinister', 'Incisura clavicularis (sinister)', 'Sol Klavikular Çentik',
    'Sol klavikula ile eklemleşen çentik; sternoklavikular eklemin kemik yuvasını oluşturur.',
    0.8, 0.85, 0.5, 'superior'),
  lm('bone_tr_manubrium_sterni', 'synchondrosis_manubriosternalis', 'Synchondrosis manubriosternalis', 'Manubriosternal Eklem',
    'Manubrium ile corpus sterni arasındaki fibrokartilaj eklem; sternum açısını (Louis açısı) oluşturur.',
    0.5, 0.05, 0.5, 'inferior'),
  lm('bone_tr_corpus_sterni', 'facies_anterior', 'Facies anterior', 'Ön Yüz',
    'Sternum gövdesinin cilt altındaki ön yüzü; kaburga kıkırdaklarının yan kenarlardaki çentiklere tutunduğu bölgedir.',
    0.5, 0.5, 0.9, 'anterior'),
  lm('bone_tr_corpus_sterni', 'incisurae_costales', 'Incisurae costales', 'Kostal Çentikler',
    'Sternum gövdesinin yan kenarlarındaki çentikler; 2–7. kaburga kıkırdakları burada sternuma bağlanır.',
    0.9, 0.5, 0.5, 'lateral'),
  lm('bone_tr_corpus_sterni', 'synchondrosis_xiphosternalis', 'Synchondrosis xiphosternalis', 'Ksifosternal Eklem',
    'Corpus sterni ile processus xiphoideus arasındaki eklem; sternumun alt ucunda esneklik sağlar.',
    0.5, 0.03, 0.5, 'inferior'),
  lm('bone_tr_processus_xiphoideus', 'apex_processus_xiphoidei', 'Apex processus xiphoidei', 'Ksifoid Tepesi',
    'Kılıçsı çıkıntının alt ucu; linea alba ve diyaframın bazı lifleri ile ilişkilidir.',
    0.5, 0.05, 0.5, 'inferior'),
];

// ============================================================================
// OMURGA
// ============================================================================

const ATLAS_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_hn_atlas', 'arcus_anterior', 'Arcus anterior', 'Ön Ark',
    'Atlasın ön halkası; ön tüberkül ve dens ile eklemleşen fovea dentis’i taşır.',
    0.5, 0.5, 0.8, 'anterior'),
  lm('bone_hn_atlas', 'arcus_posterior', 'Arcus posterior', 'Arka Ark',
    'Atlasın arka halkası; sulcus arteriae vertebralis’i taşır ve spinal kanalın arka duvarını oluşturur.',
    0.5, 0.5, 0.2, 'posterior'),
  lm('bone_hn_atlas', 'massa_lateralis_dexter', 'Massa lateralis (dexter)', 'Sağ Lateral Kütle',
    'Sağda üst ve alt eklem yüzlerini taşıyan kalın yan blok; başın ağırlığını oksipital kondilden alır.',
    0.15, 0.55, 0.5, 'superior'),
  lm('bone_hn_atlas', 'massa_lateralis_sinister', 'Massa lateralis (sinister)', 'Sol Lateral Kütle',
    'Solda üst ve alt eklem yüzlerini taşıyan kalın yan blok; atlanto-oksipital ve atlantoaksiyal eklemlere katılır.',
    0.85, 0.55, 0.5, 'superior'),
];

const AXIS_LANDMARKS: BoneLandmarkDefinition[] = [
  lm('bone_hn_axis', 'dens_axis', 'Dens axis', 'Dens (Odontoid Çıkıntı)',
    'Axis gövdesinden yukarı uzanan diş biçimli çıkıntı; atlasın ön arkıyla eklem yaparak başın rotasyonuna izin verir.',
    0.5, 0.98, 0.5, 'superior'),
  lm('bone_hn_axis', 'corpus_axis', 'Corpus axis', 'Axis Gövdesi',
    'İkinci boyun omurunun gövdesi; densin tabanını oluşturur ve C3 ile eklemleşir.',
    0.5, 0.5, 0.6, 'anterior'),
  lm('bone_hn_axis', 'processus_spinosus', 'Processus spinosus', 'Diken Çıkıntı',
    'Axisin arka arkından geriye uzanan çıkıntı; ense kaslarının derin grubuna tutunma sağlar.',
    0.5, 0.6, 0.2, 'posterior'),
  lm('bone_hn_axis', 'facies_articularis_superior_dexter', 'Facies articularis superior (dexter)', 'Sağ Üst Eklem Yüzü',
    'Sağda atlas ile atlantoaksiyal eklemi yapan üst eklem yüzü; baş rotasyonunda kayma merkezidir.',
    0.2, 0.82, 0.5, 'superior'),
  lm('bone_hn_axis', 'facies_articularis_superior_sinister', 'Facies articularis superior (sinister)', 'Sol Üst Eklem Yüzü',
    'Solda atlas ile eklemleşen üst eklem yüzü; başın dönme hareketine katılır.',
    0.8, 0.82, 0.5, 'superior'),
];

// ============================================================================
// KABURGALAR (12 çift için ortak bölüm şablonu)
// ============================================================================

function ribLandmarks(n: number): BoneLandmarkDefinition[] {
  const baseId = `bone_tr_costa_${n}`;
  return [
    lm(baseId, 'caput_costae', 'Caput costae', 'Kaburga Başı',
      `${n}. kaburganın omur gövdesiyle eklemleşen yuvarlak arka ucu; kostovertebral eklemi oluşturur.`,
      0.05, 0.5, 0.4, 'medial'),
    lm(baseId, 'tuberculum_costae', 'Tuberculum costae', 'Kaburga Tüberkülü',
      `${n}. kaburganın transvers çıkıntı ile eklemleşen küçük arka çıkıntısı; kostotransvers ekleme katılır.`,
      0.18, 0.5, 0.3, 'posterior'),
    lm(baseId, 'angulus_costae', 'Angulus costae', 'Kaburga Açısı',
      `${n}. kaburganın yan duvara döndüğü bölgedeki belirgin kıvrım; kaburga hareketinde esneme noktasıdır.`,
      0.55, 0.5, 0.5, 'lateral'),
    lm(baseId, 'corpus_costae', 'Corpus costae', 'Kaburga Gövdesi',
      `${n}. kaburganın uzun yan bölümü; kaburgalar arası kasların tutunduğu oluğu taşır.`,
      0.8, 0.5, 0.5, 'anterior'),
  ];
}

// ============================================================================
// TİPİK OMURLAR (C3–C7, T1–T12, L1–L5 için ortak şablon)
// ============================================================================

function typicalVertebraLandmarks(baseId: string, label: string): BoneLandmarkDefinition[] {
  return [
    lm(baseId, 'corpus_vertebrae', 'Corpus vertebrae', 'Omur Gövdesi',
      `${label} ön bölümündeki silindirik gövde; komşu omurlarla diskler aracılığıyla eklemleşir ve yük taşır.`,
      0.5, 0.5, 0.8, 'anterior'),
    lm(baseId, 'arcus_vertebrae', 'Arcus vertebrae', 'Omur Yayı',
      `${label} gövdesinin arkasındaki kemik yay; spinal kanalın arka duvarını oluşturur.`,
      0.5, 0.5, 0.2, 'posterior'),
    lm(baseId, 'processus_spinosus', 'Processus spinosus', 'Diken Çıkıntı',
      `${label} arka orta hattından geriye uzanan çıkıntı; sırt ve ense kaslarına kaldıraç sağlar.`,
      0.5, 0.45, 0.1, 'posterior'),
    lm(baseId, 'processus_transversus_dexter', 'Processus transversus (dexter)', 'Sağ Transvers Çıkıntı',
      `${label} sağ yanından dışa uzanan çıkıntı; kaburga ve derin sırt kaslarıyla ilişkilidir.`,
      0.1, 0.5, 0.5, 'superior'),
    lm(baseId, 'processus_transversus_sinister', 'Processus transversus (sinister)', 'Sol Transvers Çıkıntı',
      `${label} sol yanından dışa uzanan çıkıntı; kostotransvers eklem ve kas tutunma alanıdır.`,
      0.9, 0.5, 0.5, 'superior'),
    lm(baseId, 'facies_articularis_superior', 'Facies articularis superior', 'Üst Eklem Yüzü',
      `${label} üstünde bir üstteki omurla eklemleşen yüz; omurga hareketlerinde kayma yüzeyi oluşturur.`,
      0.5, 0.9, 0.5, 'superior'),
  ];
}

const VERTEBRA_LANDMARK_DEFINITIONS: BoneLandmarkDefinition[] = [
  ...Array.from({ length: 5 }, (_, i) => typicalVertebraLandmarks(`bone_hn_vertebra_c${i + 3}`, `${i + 3}. boyun omuru (C${i + 3})`)).flat(),
  ...Array.from({ length: 12 }, (_, i) => typicalVertebraLandmarks(`bone_tr_vertebra_t${i + 1}`, `${i + 1}. göğüs omuru (T${i + 1})`)).flat(),
  ...Array.from({ length: 5 }, (_, i) => typicalVertebraLandmarks(`bone_tr_vertebra_l${i + 1}`, `${i + 1}. bel omuru (L${i + 1})`)).flat(),
];

export const BONE_LANDMARK_DEFINITIONS: readonly BoneLandmarkDefinition[] = [
  ...HUMERUS_LANDMARKS,
  ...SCAPULA_LANDMARKS,
  ...CLAVICULA_LANDMARKS,
  ...RADIUS_LANDMARKS,
  ...ULNA_LANDMARKS,
  ...FEMUR_LANDMARKS,
  ...PATELLA_LANDMARKS,
  ...TIBIA_LANDMARKS,
  ...FIBULA_LANDMARKS,
  ...COXA_LANDMARKS,
  ...MANDIBULA_LANDMARKS,
  ...MAXILLA_LANDMARKS,
  ...FRONTAL_LANDMARKS,
  ...OCCIPITAL_LANDMARKS,
  ...TEMPORAL_LANDMARKS,
  ...ZYGOMATIC_LANDMARKS,
  ...PARIETAL_LANDMARKS,
  ...SPHENOID_LANDMARKS,
  ...ETHMOID_LANDMARKS,
  ...STERNUM_LANDMARKS,
  ...ATLAS_LANDMARKS,
  ...AXIS_LANDMARKS,
  ...Array.from({ length: 12 }, (_, i) => ribLandmarks(i + 1)).flat(),
  ...VERTEBRA_LANDMARK_DEFINITIONS,
];

function makeInstance(
  definition: BoneLandmarkDefinition,
  boneStructureId: string,
): BoneLandmarkInstance {
  const bone = getStructureById(boneStructureId);
  if (!bone) {
    throw new Error(`Kemik bölümü için yapı bulunamadı: ${boneStructureId}`);
  }
  return {
    instanceId: `lm_${boneStructureId}_${definition.id}`,
    definitionId: definition.id,
    boneBaseId: definition.boneBaseId,
    boneStructureId,
    boneLatinName: bone.latinName,
    boneTurkishName: bone.turkishName,
    boneRegion: bone.region,
    laterality: bone.laterality,
    latinName: definition.latinName,
    turkishName: definition.turkishName,
    description: definition.description,
    u: definition.u,
    v: definition.v,
    w: definition.w,
    ...(definition.surface ? { surface: definition.surface } : {}),
    ...(definition.highlightScale ? { highlightScale: definition.highlightScale } : {}),
  };
}

function buildInstances(): BoneLandmarkInstance[] {
  const byBaseId = new Map<string, AnatomyStructure[]>();
  for (const structure of ANATOMY_STRUCTURES) {
    if (structure.system !== 'bone') {
      continue;
    }
    const list = byBaseId.get(structure.baseId) ?? [];
    list.push(structure);
    byBaseId.set(structure.baseId, list);
  }

  const instances: BoneLandmarkInstance[] = [];
  const seen = new Set<string>();
  for (const definition of BONE_LANDMARK_DEFINITIONS) {
    const bones = byBaseId.get(definition.boneBaseId);
    if (!bones) {
      continue;
    }
    for (const bone of bones) {
      const instance = makeInstance(definition, bone.id);
      if (seen.has(instance.instanceId)) {
        continue;
      }
      seen.add(instance.instanceId);
      instances.push(instance);
    }
  }
  return instances;
}

export const BONE_LANDMARK_INSTANCES: readonly BoneLandmarkInstance[] = buildInstances();

const INSTANCE_BY_ID = new Map(
  BONE_LANDMARK_INSTANCES.map((instance) => [instance.instanceId, instance]),
);

const INSTANCES_BY_STRUCTURE_ID = new Map<string, BoneLandmarkInstance[]>();
for (const instance of BONE_LANDMARK_INSTANCES) {
  const list = INSTANCES_BY_STRUCTURE_ID.get(instance.boneStructureId) ?? [];
  list.push(instance);
  INSTANCES_BY_STRUCTURE_ID.set(instance.boneStructureId, list);
}

export function getBoneLandmarkInstanceById(
  instanceId: string,
): BoneLandmarkInstance | undefined {
  return INSTANCE_BY_ID.get(instanceId);
}

export function getBoneLandmarksForStructure(
  structureId: string,
): BoneLandmarkInstance[] {
  return INSTANCES_BY_STRUCTURE_ID.get(structureId) ?? [];
}

export function getBoneLandmarkCountForStructure(structureId: string): number {
  return getBoneLandmarksForStructure(structureId).length;
}

export function getBoneLandmarkDefinitionCount(): number {
  return BONE_LANDMARK_DEFINITIONS.length;
}

export function projectLandmarkToSide(
  instance: Pick<BoneLandmarkInstance, 'laterality' | 'u'>,
): number {
  return instance.laterality === 'right' ? 1 - instance.u : instance.u;
}

export function getBoneLandmarkProbeDirection(
  instance: Pick<BoneLandmarkInstance, 'surface' | 'laterality'>,
): { axis: 'x' | 'y' | 'z'; sign: 1 | -1 } | null {
  switch (instance.surface) {
    case 'anterior':
      return { axis: 'z', sign: 1 };
    case 'posterior':
      return { axis: 'z', sign: -1 };
    case 'superior':
      return { axis: 'y', sign: 1 };
    case 'inferior':
      return { axis: 'y', sign: -1 };
    case 'medial':
      return { axis: 'x', sign: instance.laterality === 'right' ? 1 : -1 };
    case 'lateral':
      return { axis: 'x', sign: instance.laterality === 'right' ? -1 : 1 };
    default:
      return null;
  }
}

export type { Vec3Tuple };
