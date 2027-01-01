import type { PortSeoData } from './types';

export const marinaBaieDesAnges: PortSeoData = {
  slug: 'marina-baie-des-anges',
  name: 'Marina Baie des Anges',
  city: 'Villeneuve-Loubet',
  postalCode: '06270',
  department: 'Alpes-Maritimes (06)',
  coordinates: {
    lat: 43.6336,
    lng: 7.1372,
  },
  seo: {
    title: 'Conciergerie & vérification bateau à Marina Baie des Anges',
    description:
      'Surveillance visuelle périodique, rondes pré/post-BMS et comptes rendus photo à Marina Baie des Anges (Villeneuve-Loubet).',
    keywords: [
      'Marina Baie des Anges',
      'surveillance bateau Villeneuve-Loubet',
      'conciergerie nautique Marina Baie des Anges',
      'contrôle amarrage Villeneuve-Loubet',
    ],
  },
  heroTitle: 'Surveillance visuelle & conciergerie à Marina Baie des Anges',
  heroSummary:
    'Vérifications visuelles structurées de votre voilier ou bateau à moteur à Villeneuve-Loubet, avec rapport horodaté après chaque passage.',
  weatherExposure:
    'Exposition marquée aux régimes d’Est / Sud-Est en bordure de la Baie des Anges et aux variations de clapot à l’entrée du bassin.',
  nauticalSpecifics: [
    'Bassin abrité par une longue digue, nécessitant un contrôle régulier des appontements lors des épisodes méditerranéens soutenus.',
    'Vérification de l’état des tauds, biminis et housses de console après fortes rafales ou pluies intenses.',
    'Contrôle de l’aération intérieure et de l’absence d’eau stagnante dans le cockpit et les fonds accessibles.',
  ],
  priorityCheckpoints: [
    'Amarres, garde et pare-battages sur les deux bords',
    'Évacuation des dalots de cockpit après pluie et état des tauds',
    'Branchement 230V au coffret de quai et voyants du tableau électrique',
    'Inspection visuelle des fonds de cale, vannes visibles et aération',
  ],
  postBmsDelay:
    'Sous 24 h ouvrées après la levée du BMS, selon les conditions d’accès portuaire.',
  faq: [
    {
      question: 'À quelle fréquence programmer une visite à Marina Baie des Anges ?',
      answer:
        'Les propriétaires choisissent généralement un passage mensuel ou bimensuel en saison hivernale, complété par des vérifications ponctuelles après épisode météo fort.',
    },
    {
      question: 'Que se passe-t-il si une anomalie est constatée pendant la ronde ?',
      answer:
        'Le point concerné est signalé avec un statut « À surveiller » ou « Urgent » dans le compte rendu illustré, afin que vous soyez informé rapidement avec des photos à l’appui.',
    },
    {
      question: 'Puis-je demander un devis pour plusieurs unités ou une place spécifique ?',
      answer:
        'Oui, le formulaire de devis vous permet de préciser la longueur du bateau, la fréquence souhaitée et vos besoins particuliers à Marina Baie des Anges.',
    },
  ],
  neighboringSlugs: ['port-vauban-antibes', 'port-saint-laurent-du-var'],
};
