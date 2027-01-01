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
    title: 'Conciergerie & suivi bateau à Port Lympia (Nice)',
    description:
      'Constats visuels horodatés à Port Lympia (Nice) : amarres sur quais en pierre, batillage, fermetures du pont et suivi photo régulier pré ou post-BMS.',
    keywords: [
      'Port Lympia Nice',
      'conciergerie nautique Nice',
      'surveillance bateau Port de Nice',
      'vérification amarres Port Lympia',
      'suivi visuel bateau 06300',
      'ronde pré post-BMS Nice',
    ],
  },
  heroTitle: 'Surveillance visuelle & conciergerie à Port Lympia (Nice)',
  heroSummary:
    'Suivi régulier documenté par photos dans le bassin historique de Port Lympia à Nice : des constats visuels horodatés sur vos amarres, équipements de pont et fermetures apparentes.',
  weatherExposure:
    'Bassin historique encaissé au cœur de Nice, exposé aux rafales tourbillonnantes entre les reliefs urbains, aux houles de Sud à Sud-Est sur l’avant-port et au batillage régulier lié au trafic maritime et portuaire.',
  nauticalSpecifics: [
    'Bassin historique en cœur de Nice où la cohabitation entre plaisance et trafic maritime ou portuaire génère un batillage fréquent.',
    'Amarrage sur quais en pierre et bollards sollicitant fortement les aussières, gardes et pare-battages par frottement et ragage répétés.',
    'Environnement urbain ouvert demandant une vigilance visuelle sur le pont, les tauds, les capots et l’intégrité apparente des fermetures et cadenas (repérage d’anomalie ou signe d’effraction visible).',
    'Suivi régulier documenté par photographies horodatées incluant la vérification visuelle de la prise de quai 230V et des points d’aération en votre absence.',
  ],
  priorityCheckpoints: [
    'Usure et ragage des aussières, gardes et pendilles sur les bollards et arêtes des quais en pierre',
    'Maintien, alignement et pression visuelle des pare-battages face au batillage portuaire',
    'Vigilance pont et fermetures : tenue des tauds, état apparent des capots, hublots, cadenas et serrures extérieures',
    'Dégagement des dalots de cockpit, écoulement des eaux pluviales et assiette visuelle à la flottaison',
    'Fonds de cale accessibles, vannes visibles, branchement 230V au coffret et voyants batteries (si accessibles)',
  ],
  postBmsDelay:
    'Délai indicatif de 24 à 48 h ouvrées après la levée du BMS, selon les conditions météo, la circulation portuaire et l’accès effectif aux quais.',
  faq: [
    {
      question: 'Pourquoi surveiller régulièrement les amarres et pare-battages à Port Lympia ?',
      answer:
        'À Port Lympia, l’amarrage le long de quais en pierre et sur bollards, combiné au batillage généré par le trafic maritime et portuaire, accentue le ragage des aussières et peut déplacer les pare-battages. Des rondes périodiques avec photos horodatées permettent de repérer visuellement une usure précoce ou un déséquilibre avant qu’un frottement prolongé n’endommage la coque ou le gréement.',
    },
    {
      question: 'Comment est assurée la vigilance sur le pont et les fermetures en milieu urbain à Nice ?',
      answer:
        'Lors de chaque visite, l’opérateur contrôle l’aspect extérieur du pont, le maintien des tauds et l’intégrité apparente des capots, hublots, cadenas et fermetures accessibles, puis consigne des constats visuels horodatés illustrés de photos. Si une anomalie ou un signe d’effraction visible est relevé, vous êtes prévenu rapidement ; ce suivi ne constitue toutefois pas un service de gardiennage armé ni une surveillance permanente.',
    },
    {
      question: 'Les rondes PortVerif à Port Lympia valent-elles expertise ou contrôle réglementaire ?',
      answer:
        'Non. Chaque passage donne lieu à un constat visuel horodaté portant exclusivement sur les zones extérieures et intérieures accessibles définies au devis (amarrage, pont, fermetures apparentes, fonds de cale, 230V). Ce compte rendu d’aide à la vigilance ne remplace ni une expertise maritime, ni un diagnostic technique approfondi, ni un contrôle réglementaire.',
    },
  ],
  neighboringSlugs: ['port-saint-laurent-du-var', 'marina-baie-des-anges'],
};
