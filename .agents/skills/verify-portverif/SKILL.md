---
name: verify-portverif
description: Execute la chaine complete de validation PortVerif (typecheck, lint, tests unitaires, tests de securite Firestore sur emulateurs, build Next.js et verification Git).
---

# Validation complete PortVerif

Execute les etapes suivantes dans l'ordre et rapporte exactement la sortie (PASS / FAIL / NON EXECUTE) sans jamais masquer d'erreur :

1. `npm run typecheck`
2. `npm run lint`
3. `npx vitest run tests/unit/`
4. `npm run test:rules`
5. `npm run build`
6. `git status --short` (verifier qu'aucun fichier `.env.local`, cle serviceAccount ou `firestore-debug.log` n'est suivi par Git)

Produis un tableau recapitulatif avec le statut exact de chaque controle et la liste des anomalies a corriger.
