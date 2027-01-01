# PortVerif — Cahier des charges V1.0

## Vision
Plateforme bilingue de conciergerie nautique pour propriétaires de voiliers et bateaux à moteur. Lancement opérationnel à Saint-Laurent-du-Var, extension progressive sur la Côte d'Azur selon la capacité réelle de service.

## Modèle
Modèle hybride : prestations réalisées directement et coordination de prestataires qualifiés. Le site ne doit pas laisser croire qu'un réseau ou une couverture géographique existe avant confirmation.

## Services à configurer
- Nettoyage intérieur et extérieur.
- Visites et surveillance visuelle périodiques.
- Préparation avant arrivée du propriétaire.
- Avitaillement sur demande.
- Coordination de prestataires et suivi des interventions.

Les prestations exactes, tarifs, fréquences, conditions et limites sont administrables et validés par le propriétaire. Les visites visuelles ne sont ni expertise, ni diagnostic, ni contrôle réglementaire.

## Public
Propriétaires particuliers en priorité ; professionnels et partenaires en extension.

## Site public
Accueil, services, pages détaillées de prestations, zones réellement desservies, à propos, contact, demande de devis, FAQ, mentions légales, confidentialité et gestion des cookies si applicable. Site responsive, accessible, rapide et SEO local.

## Parcours demande
Visiteur → formulaire → demande enregistrée → notification administrateur → qualification → devis → acceptation → planification → intervention → rapport illustré → clôture et suivi du règlement.

## Plateforme et rôles
- Administrateur/exploitant : contrôle complet.
- Client : accès à ses bateaux, demandes, devis, interventions, rapports et factures.
- Prestataire : uniquement missions affectées et informations strictement nécessaires.
- Aucun accès public aux données privées.

## Back-office MVP
Tableau de bord, clients, bateaux, services, zones, demandes, devis, interventions, planning, photos, rapports, partenaires et historique des communications.

## Espace client V1 plateforme
Inscription/invitation contrôlée, profil, bateaux, demandes, devis, planning/état des interventions, rapports, documents et préférences de langue. Ne pas activer les paiements avant définition des règles commerciales, comptables et de remboursement.

## Espace prestataire
À développer après le MVP : profil vérifié par l'administrateur, disponibilité, missions affectées, checklist, photos et compte rendu. Pas d'accès aux autres clients ni aux données non nécessaires.

## Bilingue FR/EN
Architecture i18n dès le départ, langue par défaut français, anglais disponible, contenus SEO localisés, emails et documents dans la langue du client lorsque connue. Éviter la traduction automatique non relue des conditions contractuelles.

## Architecture technique proposée
À confirmer après audit de versions et contraintes : Next.js + TypeScript, PostgreSQL/Supabase, authentification sécurisée, stockage privé des médias, hébergement compatible Next.js, GitHub. Séparer environnements développement, préproduction et production. Éviter la surarchitecture.

## Sécurité et conformité
RGPD, minimisation des données, durées de conservation, droits des personnes, consentements lorsque nécessaires, contrôle d'accès serveur, politiques RLS, validation serveur, limitation des abus, journal d'audit, sauvegardes testées, secrets hors dépôt. Faire vérifier les obligations juridiques, assurances et facturation avant lancement.

## SEO et acquisition
Pages de services et zones réellement desservies, métadonnées FR/EN, sitemap, robots, données structurées pertinentes, performances, Search Console, profil établissement uniquement si les critères sont remplis. Aucun faux avis, adresse ou implantation.

## Phases
1. Cadrage et décisions métier.
2. Identité, UX et maquettes.
3. Architecture, dépôt et fondations sécurité.
4. Site public bilingue et formulaire.
5. Back-office et gestion opérationnelle.
6. Espace client.
7. Espace prestataire et automatisations.
8. QA, conformité, préproduction et lancement.

## Critères d'acceptation
Aucune fonctionnalité déclarée terminée sans test démontré. Vérifier parcours complets, droits d'accès par rôle, isolation des données, emails, langues, responsive, accessibilité, sauvegarde/restauration, performance et logs. GO/NO-GO indépendant du développeur.
