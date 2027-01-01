# Architecture — décisions à instruire

Cette architecture est une proposition à confirmer après inspection des versions, coûts et besoins réels.

- Frontend : Next.js + TypeScript, rendu hybride adapté au SEO.
- UI : Tailwind CSS et composants accessibles.
- i18n : routes localisées FR/EN, dictionnaires typés, métadonnées et contenus localisés.
- Données : PostgreSQL via Supabase ou équivalent managé.
- Auth : solution mature, sessions sécurisées, MFA administrateur si disponible.
- Autorisation : rôles côté serveur et règles de sécurité au niveau des lignes ; ne jamais se fier uniquement à l'interface.
- Médias : stockage privé, URLs signées temporaires, validation du type et taille des fichiers.
- Emails : fournisseur transactionnel, domaine authentifié, journal des envois.
- Paiement : hors MVP, à cadrer après modèle de facturation et obligations applicables.
- Déploiement : environnements distincts, CI, migrations versionnées, sauvegardes et procédure de rollback.

Ne pas créer de microservices au lancement. Garder un monolithe modulaire tant que le besoin ne justifie pas une séparation.
