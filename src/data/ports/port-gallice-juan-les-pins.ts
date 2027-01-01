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
    title: 'Suivi bateau & hivernage à Port Gallice (Juan-les-Pins)',
    description:
      'Constats visuels horodatés à Port Gallice (Juan-les-Pins) : suivi d’hivernage, rondes post-libeccio, humidité cabine et relevé visuel des batteries.',
    keywords: [
      'Port Gallice Juan-les-Pins',
      'surveillance bateau Port Gallice',
      'hivernage bateau Juan-les-Pins',
      'conciergerie nautique Cap d’Antibes',
      'vérification bateau 06160',
      'contrôle après coup de vent Juan-les-Pins',
    ],
  },
  heroTitle: 'Surveillance visuelle & suivi d’hivernage à Port Gallice (Juan-les-Pins)',
  heroSummary:
    'Rondes dédiées aux propriétaires non-résidents amarrés au Cap d’Antibes : constats visuels horodatés durant l’hivernage prolongé, contrôle des amarres après les coups de vent d’Ouest/Sud-Ouest et suivi illustré de l’intérieur accessible.',
  weatherExposure:
    'Protégé naturellement par le Cap d’Antibes face aux vents de secteur Est, Port Gallice reste exposé aux coups de vent et à la houle de secteur Ouest à Sud-Ouest (libeccio) entrant dans la baie de Juan-les-Pins, ainsi qu’aux pluies d’hiver et dépôts salins.',
  nauticalSpecifics: [
    'Bassin très fréquenté pour l’hivernage prolongé de bateaux appartenant à des propriétaires non-résidents nécessitant une veille régulière à distance.',
    'Abri naturel offert par le Cap d’Antibes face au secteur Est, mais vigilance marquée lors des coups de vent et trains de houle de secteur Ouest / Sud-Ouest (libeccio).',
    'Suivi attentif de l’humidité intérieure, de l’aération cabine et de toute trace visible d’infiltration autour des capots, hublots et vaigrages.',
    'Contrôle du branchement à quai et relevé visuel des batteries au tableau si accessible : chaque visite reste un constat visuel horodaté, sans valeur d’expertise maritime ni de contrôle réglementaire.',
  ],
  priorityCheckpoints: [
    'Tension et état des amarres de pointe, gardes et pendilles, avec contrôle du ragage après coup d’Ouest / Sud-Ouest',
    'Positionnement, maintien et protection offerte par les pare-battages le long du poste d’amarrage',
    'Inspection extérieure des tauds d’hivernage, capots, hublots et dégagement des dalots de cockpit',
    'Contrôle visuel de l’humidité intérieure, des traces d’infiltration, des fonds de cale accessibles et aération de la cabine',
    'Vérification de la prise de quai 230V et relevé visuel des tensions ou voyants batteries au tableau (si accessible)',
  ],
  postBmsDelay:
    'À titre indicatif, sous 24 h ouvrées après la levée du BMS, selon les conditions météo et d’accès aux pannes.',
  faq: [
    {
      question: 'Quelles conditions surveille-t-on à Port Gallice durant l’hivernage ?',
      answer:
        'Bien que naturellement abrité du secteur Est par le Cap d’Antibes, Port Gallice demande une vigilance marquée lors des coups de vent et de la houle de secteur Ouest à Sud-Ouest (libeccio). Pour les propriétaires non-résidents en hivernage prolongé, nos rondes contrôlent notamment les pendilles, aussières, pare-battages, tauds et évacuations d’eau.',
    },
    {
      question: 'Comment sont suivis l’humidité cabine et les batteries à Port Gallice ?',
      answer:
        'Lorsque l’accès intérieur est confié selon un protocole cloisonné, l’opérateur assure l’aération de la cabine, vérifie l’absence d’humidité excessive ou de traces visibles d’infiltration (hublots, capots, fonds de cale accessibles) et relève visuellement l’état des batteries au tableau de bord si celui-ci est accessible.',
    },
    {
      question:
        'Les rondes PortVerif remplacent-elles une expertise maritime ou un contrôle réglementaire ?',
      answer:
        'Non. Les interventions PortVerif à Port Gallice sont strictement des constats visuels horodatés illustrés par photos, visant à informer le propriétaire à distance. Elles ne constituent ni une expertise maritime, ni un diagnostic technique, ni un contrôle réglementaire ; en cas d’anomalie observée, vous décidez de l’intervention professionnelle à engager.',
    },
  ],
  neighboringSlugs: ['port-vauban-antibes', 'marina-baie-des-anges'],
};
