import type { PortSeoData } from './types';

export const portVaubanAntibes: PortSeoData = {
  slug: 'port-vauban-antibes',
  name: 'Port Vauban',
  city: 'Antibes',
  postalCode: '06600',
  department: 'Alpes-Maritimes (06)',
  coordinates: {
    lat: 43.5858,
    lng: 7.1292,
  },
  seo: {
    title: 'Conciergerie & vérification bateau à Port Vauban (Antibes)',
    description:
      'Rondes visuelles horodatées, suivi pré/post coup de vent (BMS) et comptes rendus illustrés pour votre navire à Port Vauban, Antibes.',
    keywords: [
      'Port Vauban Antibes',
      'surveillance bateau Antibes',
      'conciergerie nautique Port Vauban',
      'vérification amarres Antibes',
    ],
  },
  heroTitle: 'Surveillance visuelle & conciergerie à Port Vauban (Antibes)',
  heroSummary:
    'Contrôles visuels réguliers sur les quais et pannes de Port Vauban avec compte rendu photographique horodaté pour les propriétaires non-résidents.',
  weatherExposure:
    'Exposition notable aux coups de vent d’Est / Sud-Est (levant) et ressac possible selon les bassins et pannes extérieures.',
  nauticalSpecifics: [
    'Grand port de plaisance à bassins multiples accueillant voiliers, vedettes et unités de grand gabarit.',
    'Vigilance particulière sur le ragage des amarres et l’alignement des pare-battages lors des épisodes de vent d’Est.',
    'Contrôle de la prise de quai 230V et de l’état visuel des tauds sur postes exposés.',
  ],
  priorityCheckpoints: [
    'Tension et état des amarres avant et arrière (usure aux chaumards)',
    'Positionnement et pression visuelle des pare-battages',
    'Contrôle visuel du pont, des tauds et des capots de roof',
    'Relevé de la ligne de flottaison, fonds de cale et branchement 230V',
  ],
  postBmsDelay:
    'Sous 24 h ouvrées après la levée du BMS, selon les conditions d’accès portuaire.',
  faq: [
    {
      question: 'Que vérifie PortVerif lors d’une ronde à Port Vauban ?',
      answer:
        'Chaque ronde suit une grille visuelle définie : amarres, pare-battages, pont, tauds, aération, fonds de cale accessibles, vannes visibles, branchement 230V et état des batteries via le tableau de bord si accessible. Il s’agit d’un constat visuel et non d’une expertise technique ou réglementaire.',
    },
    {
      question: 'Intervenez-vous après un bulletin météo spécial (BMS) à Antibes ?',
      answer:
        'Oui, une formule dédiée ou une option pré/post-BMS permet de vérifier visuellement le bateau avant ou après un coup de vent, selon votre contrat et les autorisations d’accès.',
    },
    {
      question: 'Comment recevrai-je le compte rendu de visite ?',
      answer:
        'Un compte rendu horodaté et illustré de photographies est mis à disposition de manière sécurisée avec un statut clair (OK, À surveiller ou Urgent).',
    },
  ],
  neighboringSlugs: ['port-gallice-juan-les-pins', 'marina-baie-des-anges'],
};
