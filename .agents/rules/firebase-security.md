---
trigger: glob
globs: "firestore.rules, storage.rules, firestore.indexes.json, scripts/**, src/lib/firebase/**, src/app/api/**"
description: "Regles strictes Firebase PortVerif : Firestore NoSQL, Custom Claims, isolation private_access/secrets et tests emulateurs."
---

# Regles Firebase & Securite PortVerif

- Backend officiel : Firebase Auth (Custom Claims `admin`, `operator`, `owner`), Cloud Firestore (NoSQL documentaire) et Cloud Storage. Ne pas introduire d'ORM SQL ou de base relationnelle.
- Tout secret physique (codes ponton, digicodes, cles, alarme) reste isole dans `boats/{boatId}/private_access/secrets`.
- Les inspections `status == "published"` sont immuables : toute correction passe par la sous-collection append-only `amendments`.
- Aucune ecriture client directe sur `quotes` ou `audit_logs` : passer par un Route Handler serveur (`runtime = "nodejs"`) utilisant `firebase-admin` et valide par Zod.
- Ne jamais importer `firebase-admin` dans un composant client (`"use client"`).
- Apres toute modification de `firestore.rules`, ajouter au moins 1 test positif et 1 test negatif dans `tests/security/firestore.rules.test.ts` et executer `npm run test:rules`.
- Ne jamais committer de fichier `.env.local` ni de cle JSON de compte de service.
