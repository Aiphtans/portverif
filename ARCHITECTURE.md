# ARCHITECTURE.md — PortVerif

## 1. Vision & Périmètre Métier
**PortVerif** est un service de conciergerie et de vérification technique nautique opérant sur le littoral entre **Antibes et Nice** :
- Port Vauban (Antibes)
- Port Gallice (Juan-les-Pins)
- Marina Baie des Anges (Villeneuve-Loubet)
- Port de Saint-Laurent-du-Var
- Port Lympia (Nice)

### Objectifs du MVP (v1)
1. **Vitrine publique SEO local :** capter les propriétaires non-résidents via des pages dédiées par port et un formulaire de demande de devis.
2. **Espace Opérateur (PWA mobile-first) :** réaliser sur les pontons des rondes structurées (routine, pré-BMS, post-BMS, intervention ponctuelle) avec photos compressées et publication rapide.
3. **Espace Propriétaire :** consulter l'historique horodaté et illustré des inspections publiées sur ses navires.

### Hors périmètre v1 (Phase 2)
- Paiement récurrent en ligne (Stripe Billing).
- Application mobile native iOS/Android (Flutter) sur les stores.
- Génération automatique de factures PDF comptables.

---

## 2. Stack Technique & Décisions d'Architecture (ADR)

| Couche | Choix retenu | Justification |
|---|---|---|
| **Front-end & Vitrine** | Next.js (App Router, TypeScript strict) + Tailwind CSS | Rendu SSR/SSG natif indispensable au SEO local par port + mode PWA pour les pontons. |
| **Hébergement** | Firebase App Hosting | Intégration native Next.js, déploiement Git continu, variables d'environnement sécurisées. |
| **Authentification** | Firebase Authentication (Email/Password + Lien magique) | Rôles gérés exclusivement par **Custom Claims** (`admin`, `operator`, `owner`). |
| **Base de données** | Cloud Firestore (Mode Native, région EU) | Modèle documentaire adapté aux rapports d'inspection et temps réel natif. |
| **Stockage médias** | Cloud Storage for Firebase (région EU) | Stockage des photos d'inspection avec contrôle d'accès par chemin `ownerId`. |
| **Notifications** | Route Handlers Next.js / Cloud Functions + Resend (ou Brevo) | Envoi d'alertes de devis et de liens de rapport sécurisés sans exposer de clés côté client. |
| **Anti-spam public** | Cloudflare Turnstile (ou reCAPTCHA Enterprise) | Protège le formulaire public de devis contre le spam et la dérive de facturation Firestore. |

---

## 3. Arborescence Cible du Dépôt

```text
portverif/
├── ARCHITECTURE.md
├── firebase.json
├── firestore.rules
├── firestore.indexes.json
├── storage.rules
├── scripts/
│   └── set-custom-claims.ts       # Attribution des rôles admin/operator via Admin SDK
├── tests/
│   └── security/
│       └── firestore.rules.test.ts # Tests automatisés sur émulateurs Firebase
└── src/
    ├── app/
    │   ├── (public)/              # Vitrine SEO (SSG/ISR)
    │   │   ├── page.tsx
    │   │   ├── ports/[slug]/page.tsx
    │   │   ├── tarifs/page.tsx
    │   │   ├── devis/page.tsx
    │   │   └── legal/             # Mentions légales, CGV, RGPD
    │   ├── (client)/              # Espace Propriétaire (Auth vérifiée requise)
    │   │   └── dashboard/
    │   ├── (operator)/            # PWA Terrain (Rôle admin ou operator requis)
    │   │   └── terrain/
    │   └── api/
    │       ├── quotes/route.ts    # Création de devis sécurisée via Admin SDK
    │       └── notifications/     # Envoi emails transactionnels
    ├── lib/
    │   ├── firebase/
    │   │   ├── client.ts          # SDK Web client
    │   │   └── admin.ts           # SDK Admin (serveur uniquement, jamais importé côté client)
    │   ├── schemas/               # Schémas Zod partagés (validation front + API)
    │   └── media/
    │       └── compress-image.ts  # Compression WebP/JPEG <= 1600px avant upload ponton
    └── types/
        └── domain.ts              # Contrats TypeScript alignés sur Firestore