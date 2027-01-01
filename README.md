# Kit de démarrage PortVerif

Ce kit contient les premiers livrables de marque, les documents de cadrage et les profils d'agents Antigravity.

## Contenu
- `brand/` : logos SVG et charte graphique.
- `docs/` : cahier des charges, architecture et journal des décisions.
- `.agents/agents/` : sept profils personnalisés Antigravity (un agent principal et six spécialistes).
- `AGENTS.md` : règles permanentes du dépôt.

## Installation des agents
Copier le dossier `.agents/` à la racine du dépôt PortVerif. Antigravity découvre les sous-agents personnalisés dans `.agents/agents/<nom>.md`. Conserver ces fichiers dans Git pour les partager avec le projet.

## Important
Le kit est un point de départ documentaire et graphique. Il ne crée pas à lui seul un projet Antigravity, un dépôt GitHub, une base Supabase ou un déploiement. Valider les fichiers dans Antigravity avant toute implémentation.
