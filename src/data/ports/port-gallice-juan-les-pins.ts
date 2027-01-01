import type { PortSeoData } from './types';

export const portGalliceJuanLesPins: PortSeoData = {
  slug: 'port-gallice-juan-les-pins',
  name: 'Port Gallice',
  city: 'Juan-les-Pins',
  postalCode: '06160',
  department: 'Alpes-Maritimes (06)',
  coordinates: {
    lat: 43.5625,
    lng: 7.1195,
  },
  seo: {
    title: 'Conciergerie & vérification bateau à Port Gallice (Juan-les-Pins)',
    description:
      'Suivi visuel au port, contrôle après coup de vent et rapports illustrés pour les plaisanciers amarrés à Port Gallice, Juan-les-Pins.',
    keywords: [
      'Port Gallice Juan-les-Pins',
      'surveillance bateau Juan-les-Pins',
      'conciergerie nautique Cap d Antibes',
      'vérification bateau Port Gallice',
    ],
  },
  heroTitle: 'Surveillance visuelle & conciergerie à Port Gallice (Juan-les-Pins)',
  heroSummary:
    'Rondes régulières sur votre place de port à Juan-les-Pins pour prévenir les aléas d’amarrage, d’humidité ou de coupure électrique pendant votre absence.',
  weatherExposure:
    'Sensibilité aux vents d’Ouest à Sud-Ouest (libeccio) et aux entrées de houle dans la baie de Juan-les-Pins.',
  nauticalSpecifics: [
    'Port situé côté ouest du Cap d’Antibes, exposé différemment des bassins orientés Est.',
    'Surveillance attentive des pendilles, amarres de pointe et protections contre le frottement lors des coups de Sud-Ouest.',
    'Suivi de l’aération cabine et des tauds face à l’ensoleillement et aux embruns salins.',
  ],
  priorityCheckpoints: [
    'Contrôle des amarres de quai et des pendilles sous tension',
    'Vérification des pare-battages et de l’écartement vis-à-vis du quai',
    'Inspection visuelle des capots, hublots et évacuations de cockpit',
    'Contrôle du branchement 230V et des fonds de cale accessibles',
  ],
  postBmsDelay:
    'Sous 24 h ouvrées après la levée du BMS, selon les conditions d’accès portuaire.',
  faq: [
    {
      question: 'Pourquoi faire surveiller un bateau amarré à Port Gallice ?',
      answer:
        'Un contrôle régulier permet de repérer rapidement une amarre détendue, un pare-battage déplacé après une houle de Sud-Ouest, une anomalie de branchement à quai ou une trace d’infiltration d’eau.',
    },
    {
      question: 'Les visites remplacent-elles une expertise maritime ?',
      answer:
        'Non. PortVerif réalise des constats visuels documentés et horodatés. En cas d’anomalie nécessitant une intervention mécanique, électrique ou une expertise, nous vous alertons pour décider de la suite à donner.',
    },
    {
      question: 'Comment confier l’accès au ponton ou aux clés du navire ?',
      answer:
        'Les consignes d’accès et références de clés sont collectées séparément après validation du devis et conservées de manière cloisonnée, strictement réservée aux opérateurs autorisés.',
    },
  ],
  neighboringSlugs: ['port-vauban-antibes', 'marina-baie-des-anges'],
};
