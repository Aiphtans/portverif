import type { PortSeoData } from './types';

export const portSaintLaurentDuVar: PortSeoData = {
  slug: 'port-saint-laurent-du-var',
  name: 'Port de Saint-Laurent-du-Var',
  city: 'Saint-Laurent-du-Var',
  postalCode: '06700',
  department: 'Alpes-Maritimes (06)',
  coordinates: {
    lat: 43.6584,
    lng: 7.1945,
  },
  seo: {
    title: 'Conciergerie & vérification bateau à Saint-Laurent-du-Var',
    description:
      'Contrôles visuels réguliers, rondes après alerte météo et suivi illustré de votre navire au Port de Saint-Laurent-du-Var.',
    keywords: [
      'Port de Saint-Laurent-du-Var',
      'conciergerie nautique Saint-Laurent-du-Var',
      'surveillance bateau Saint-Laurent-du-Var',
      'inspection visuelle bateau 06',
    ],
  },
  heroTitle: 'Surveillance visuelle & conciergerie à Saint-Laurent-du-Var',
  heroSummary:
    'Zone d’intervention historique de PortVerif : visites régulières sur les pannes de Saint-Laurent-du-Var avec compte rendu photo clair et horodaté.',
  weatherExposure:
    'Exposition aux vents d’Est / Sud-Est, aux pluies cévenoles/méditerranéennes à proximité de l’embouchure du Var et aux dépôts poussiéreux/salins.',
  nauticalSpecifics: [
    'Port de plaisance dynamique à proximité immédiate de l’aéroport de Nice, pratique pour les propriétaires arrivant par avion.',
    'Attention particulière portée à la propreté du pont, aux écoulements de cockpit et aux tauds de protection.',
    'Vérification rigoureuse de l’amarrage et des équipements électriques à quai en période d’absence prolongée.',
  ],
  priorityCheckpoints: [
    'Amarrage complet, chaussettes de protection et pare-battages',
    'Contrôle de propreté du pont, des saisines et des tauds',
    'Fonds de cale accessibles, vannes visibles et contrôle visuel d’étanchéité',
    'Branchement 230V, tension batteries (si affichée) et aération cabine',
  ],
  postBmsDelay:
    'Sous 12 à 24 h ouvrées après la levée du BMS, selon les conditions d’accès portuaire.',
  faq: [
    {
      question: 'PortVerif intervient-il directement au Port de Saint-Laurent-du-Var ?',
      answer:
        'Oui, Saint-Laurent-du-Var est au cœur de notre secteur d’opération entre Antibes et Nice, ce qui facilite des passages réactifs et réguliers.',
    },
    {
      question: 'Que couvre une ronde standard au port ?',
      answer:
        'Une vérification visuelle méthodique des amarres, pare-battages, pont, aération, fonds de cale accessibles, vannes visibles, prise 230V et état général du bateau, documentée par photos.',
    },
    {
      question: 'Comment demander un devis adapté à la taille de mon bateau ?',
      answer:
        'Renseignez votre port d’attache, la longueur hors tout et la fréquence désirée sur la page Demander un devis ; nous revenons vers vous avec une proposition personnalisée.',
    },
  ],
  neighboringSlugs: ['marina-baie-des-anges', 'port-lympia-nice'],
};
