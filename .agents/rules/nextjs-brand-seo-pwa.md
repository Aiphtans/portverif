---
trigger: glob
globs: "src/app/**, src/components/**, src/data/**, src/lib/media/**"
description: "Conventions Next.js App Router, charte graphique PortVerif, bilingue FR/EN, SEO local et contraintes PWA pontons."
---

# Regles Front-end, Marque, SEO & PWA Terrain

- Identite visuelle (`brand/CHARTE_GRAPHIQUE.md`) : navy `#0B2D5B`, blue `#007BFF`, turquoise `#00C6D7`, champagne `#D4AF37`, pearl `#F5F7FA`, anthracite `#1F2937`, blanc `#FFFFFF`. Typographies : Montserrat (titres), Inter (interface). Contraste WCAG 2.2 AA obligatoire.
- Signatures officielles : FR « La serenite au port, toute l'annee. » / EN "Peace of mind at the marina, all year round."
- Pages publiques sous `src/app/(public)/` : rendu SSR/SSG, un seul `<h1>`, metadonnees completes (`title`, `description`, `canonical`, `hreflang` des que le routage EN est actif) et JSON-LD `LocalBusiness` / `Service` / `FAQPage`.
- Zero `any` en TypeScript : utiliser `unknown` et valider via Zod.
- Interface operateur (`src/app/(operator)/`) mobile-first avec persistance locale Firestore et compression photo client (WebP/JPEG <= 1600 px, suppression EXIF bruts) avant upload Storage.
- Pagination stricte (`limit(20)` max par defaut) sur les listes Firestore.
