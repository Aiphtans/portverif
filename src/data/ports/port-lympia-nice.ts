import type { PortSeoData } from './types';

export const portLympiaNice: PortSeoData = {
  slug: 'port-lympia-nice',
  name: 'Port Lympia',
  city: 'Nice',
  postalCode: '06300',
  department: 'Alpes-Maritimes (06)',
  coordinates: {
    lat: 43.6947,
    lng: 7.2856,
  },
  seo: {
    title: 'Conciergerie & vérification bateau à Port Lympia (Nice)',
    description:
      'Rondes visuelles au port, contrôles pré/post-BMS et comptes rendus horodatés pour votre bateau à Port Lympia, Nice.',
    keywords: [
      'Port Lympia Nice',
      'surveillance bateau Nice',
      'conciergerie nautique Port de Nice',
      'vérification amarres Nice',
    ],
  },
  heroTitle: 'Surveillance visuelle & conciergerie à Port Lympia (Nice)',
  heroSummary:
    'Suivi visuel attentif de votre navire dans les bassins de Port Lympia à Nice, avec rapport photo horodaté à chaque visite.',
  weatherExposure:
    'Port urbain encaissé pouvant subir des rafales tourbillonnantes, des houles de Sud / Sud-Est à l’avant-port et des passages de navires commerciaux.',
  nauticalSpecifics: [
    'Cohabitation entre plaisance et trafic portuaire générant parfois du batillage dans certains bassins.',
    'Contrôle régulier du ragage des aussières sur les bollards et quais en pierre.',
    'Vérification de la fermeture des tauds, de la prise 230V et des points d’aération en milieu urbain.',
  ],
  priorityCheckpoints: [
    'Aussières, gardes et protections anti-ragage contre les quais en pierre',
    'Position et état des pare-battages face au batillage',
    'Contrôle visuel du pont, tauds, capots et évacuation des eaux pluviales',
    'Fonds de cale accessibles, vannes visibles, 230V et batteries (si accessibles)',
  ],
  postBmsDelay:
    'Sous 24 h ouvrées après la levée du BMS, selon les conditions d’accès portuaire.',
  faq: [
    {
      question: 'PortVerif assure-t-il le suivi des bateaux de plaisance à Port Lympia ?',
      answer:
        'Oui, nous intervenons sur les quais et pannes de plaisance de Port Lympia à Nice pour des rondes visuelles périodiques ou ponctuelles.',
    },
    {
      question: 'Quels points spécifiques sont surveillés à Nice ?',
      answer:
        'En plus de la checklist complète (pont, cales, vannes visibles, 230V, batteries, aération), une attention particulière est portée aux amarres et pare-battages exposés au batillage.',
    },
    {
      question: 'Les constats visuels valent-ils contrôle technique officiel ?',
      answer:
        'Non. Nos comptes rendus constituent un suivi visuel d’aide à la vigilance pour le propriétaire ; ils ne se substituent ni à une expertise maritime ni à un entretien mécanique.',
    },
  ],
  neighboringSlugs: ['port-saint-laurent-du-var', 'marina-baie-des-anges'],
};
