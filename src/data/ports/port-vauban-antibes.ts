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
    title: 'Conciergerie & suivi bateau à Port Vauban (Antibes)',
    description:
      'Constats visuels horodatés à Port Vauban (Antibes) : contrôle des amarres, pendilles, chaumards et pare-battages, des pannes au quai des milliardaires.',
    keywords: [
      'Port Vauban Antibes',
      'conciergerie nautique Port Vauban',
      'surveillance bateau Antibes',
      'vérification amarres et pendilles Antibes',
      'rondes bateau post-BMS Port Vauban',
      'suivi visuel bateau 06600',
    ],
  },
  heroTitle: 'Conciergerie & surveillance visuelle à Port Vauban (Antibes)',
  heroSummary:
    'Constats visuels horodatés sur les bassins de Port Vauban, des pannes de plaisance courante aux postes de grand gabarit, pour suivre votre bateau à distance grâce à des comptes rendus photographiques.',
  weatherExposure:
    'Plus grand port de plaisance d’Europe par sa capacité et l’étendue de ses bassins, Port Vauban présente des conditions contrastées entre darses intérieures abritées et môles extérieurs. Le site reste particulièrement exposé aux coups de vent d’Est et de Sud-Est (levant) ainsi qu’au ressac dans certains bassins.',
  nauticalSpecifics: [
    'Plus grand port de plaisance d’Europe, regroupant une grande diversité de postes : des pannes de plaisance courante (voiliers et vedettes) jusqu’aux unités de grand gabarit sur le quai des milliardaires.',
    'Exposition notable aux coups de vent d’Est et de Sud-Est (levant) et au ressac selon les bassins, imposant un contrôle rigoureux des amarres, des pendilles, des passages en chaumards et des pare-battages.',
    'Surveillance de la prise de quai 230V, des tauds, capots et superstructures sur des pannes parfois éloignées, dans le respect strict de la confidentialité de votre place d’amarrage.',
    'Chaque ronde PortVerif est exclusivement un constat visuel horodaté et illustré par photographies : elle ne constitue ni une expertise maritime, ni un diagnostic technique, ni un contrôle réglementaire.',
  ],
  priorityCheckpoints: [
    'Tension, état et ragage des amarres avant, arrière et gardes au passage des chaumards et taquets',
    'Tenue visuelle des pendilles et maintien de l’écartement au quai sous l’effet du ressac dans le bassin',
    'Positionnement, hauteur et pression apparente des pare-battages le long des quais et pannes exposés au levant',
    'Inspection visuelle du pont, des tauds, des capots de roof, de l’écoulement des dalots et des fermetures visibles',
    'Relevé visuel de la ligne de flottaison, du branchement 230V à la borne, des fonds de cale accessibles et des voyants au tableau (si accès confié)',
  ],
  postBmsDelay:
    'À titre indicatif, sous 24 h ouvrées après la levée du BMS, selon les conditions météorologiques, l’étendue du bassin concerné et les autorisations d’accès portuaire.',
  faq: [
    {
      question: 'Quels types de bateaux et de postes PortVerif suit-il à Port Vauban ?',
      answer:
        'PortVerif intervient sur les zones accessibles de Port Vauban à Antibes, des pannes de plaisance courante accueillant voiliers et vedettes jusqu’aux postes dédiés aux unités de grand gabarit, y compris aux abords du quai des milliardaires. Le périmètre de visite (extérieur seul ou accès cabine convenu) et les informations d’amarrage restent strictement confidentiels.',
    },
    {
      question: 'Que vérifie-t-on à Port Vauban lors d’un épisode de vent d’Est (levant) ?',
      answer:
        'Face au levant et au ressac propres à certains bassins de Port Vauban, nos rondes portent en priorité sur la tension des amarres et des pendilles, les signes de ragage aux chaumards, le positionnement des pare-battages, la tenue des tauds, l’évacuation des dalots, la ligne de flottaison et la prise de quai 230V.',
    },
    {
      question: 'Les rondes PortVerif à Port Vauban sont-elles des expertises maritimes ?',
      answer:
        'Non. Les visites réalisées à Port Vauban sont des constats visuels horodatés illustrés par photographies, destinés à vous informer à distance de l’état apparent de votre navire. Elles ne remplacent ni une expertise maritime, ni un diagnostic technique, ni un contrôle réglementaire ; en cas d’anomalie observée, vous décidez de l’intervention professionnelle à solliciter.',
    },
  ],
  neighboringSlugs: [
    'port-gallice-juan-les-pins',
    'marina-baie-des-anges',
    'port-saint-laurent-du-var',
  ],
};
