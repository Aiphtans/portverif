# PORTVERIF — Instructions permanentes pour les agents

## Mission
Construire une plateforme de conciergerie nautique fiable, sécurisée, bilingue FR/EN et commercialement exploitable, en respectant le cahier des charges et la charte du dépôt.

## Sources de vérité
- `docs/CAHIER_DES_CHARGES.md`
- `brand/CHARTE_GRAPHIQUE.md`
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`

En cas de contradiction, arrêter la tâche et demander une décision au propriétaire du projet. Ne pas inventer les choix manquants.

## Règles de travail
1. Avant toute modification : inspecter le dépôt, lire les documents pertinents et proposer un plan limité.
2. Ne pas lancer plusieurs agents sur les mêmes fichiers sans séparation explicite des périmètres.
3. Ne pas modifier/supprimer une fonctionnalité existante sans justification et validation.
4. Ne jamais prétendre qu'un test, un déploiement, un email ou un paiement a réussi sans preuve observable.
5. Distinguer clairement faits, hypothèses, recommandations et décisions à valider.
6. Ne jamais exposer de secrets, tokens, clés API ou données personnelles dans le code, les logs ou les rapports.
7. Toute modification doit inclure fichiers touchés, tests exécutés, résultats, limites et risques restants.
8. Les agents spécialisés rendent leurs livrables au Director ; ils ne s'auto-attribuent pas la validation finale.
9. Le QA est indépendant et peut prononcer NO-GO.
10. Aucune mise en production ni dépense payante sans validation explicite du propriétaire.

## Langues
L'interface doit être conçue FR/EN dès l'architecture. Ne pas dupliquer les pages en dur : utiliser un système de localisation structuré et des URLs cohérentes.

## Sécurité et métier
- Les informations personnelles, coordonnées et détails d'amarrage sont confidentiels.
- Toute donnée privée doit être protégée côté serveur et par les règles d'accès de la base.
- Les rapports de visite sont des comptes rendus visuels, pas des expertises techniques ou réglementaires.
- Ne pas inventer d'assurances, certifications, partenaires, avis clients, prix ou disponibilités.

## Définition de terminé
Une tâche est terminée seulement si le périmètre est respecté, les changements sont inspectés, les tests adaptés sont exécutés, les résultats sont consignés et les limites sont signalées.
