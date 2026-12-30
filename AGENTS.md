# AGENTS.md

## Scope

Ces instructions s'appliquent à tout le repo `projet-photo-map` (frontend Vue + backend Express).

## Project Snapshot

Photo Map : appli sociale de voyages et de photos (albums, carte, adresses, pays, profils, défi, planificateur de voyage).

- **Frontend** : Vue 3 + TypeScript + Vite + Pinia + Vue Router + Vue I18n + Vuetify 4 (beta) + Leaflet (cartes) + Chart.js (stats) + Three.js/Cesium (3D) + Human (reconnaissance des visages, dans le navigateur). PWA (`public/sw.js`, notifications push).
- **Backend** : `backend/` — Node.js + Express + TypeScript, PostgreSQL (Neon) via `pg`, upload avec `multer`, redimensionnement/WebP avec `sharp`, EXIF avec `exifr`, auth JWT (+ connexion Google), e-mails avec Resend, notifications avec `web-push`.
- **Comptes** : multi-utilisateurs (inscription validée par un admin, `users.approved_at`), admins (`users.is_admin`), offre gratuite ou Premium (`users.plan`).
- **Stockage photos** : tout sur Cloudflare R2 (miniatures WebP + originaux).
- **Déploiement** : frontend sur Cloudflare Pages, backend sur Render, DB sur Neon. Domaine : www.photomap.fr. L'utilisateur pousse et déploie lui-même.
- Documentation détaillée : [DOCUMENTATION.md](DOCUMENTATION.md) (stack, schéma DB, routes API, flux) et [DEPLOIEMENT.md](DEPLOIEMENT.md) (architecture cloud, dépannage prod).
- **Spec vivante** : [docs/spec/](docs/spec/README.md), découpée par thème. Après chaque retour de l'utilisateur, ajouter une courte entrée `## Titre (AAAA-MM-JJ)` à la fin du fichier du thème touché (n'ouvrir que celui-là).

## First Reads

- [DOCUMENTATION.md](DOCUMENTATION.md) : structure du projet, schéma des tables PostgreSQL, liste complète des routes API, variables d'env, flux "ajouter un voyage avec photos".
- [DEPLOIEMENT.md](DEPLOIEMENT.md) : services cloud utilisés, dépannage prod, workflow de déploiement.
- [SETUP_GUIDE.md](SETUP_GUIDE.md) : installation locale pas à pas si l'environnement n'est pas déjà fonctionnel.

## Structure du code

```
src/
├── views/          # Pages (une par route)
├── components/
│   ├── app/        # Composants métier (PhotoMap, AuthModal, ...)
│   └── ui-kit/      # Design system (BaseXxx, auto-enregistrés dans main.ts)
├── stores/          # Pinia (auth, filtres, thème, toasts, loader, ...)
├── services/        # Appels API par entité (voyageService, adressesService, ...)
├── api/             # Client API bas niveau
├── composables/      # Logique réutilisable, groupée par domaine (voyages/, adresses/, lieux/, photos/, stats/, utils/)
├── interfaces/       # Types/interfaces métier (IPhoto, IPays, ILieu, ...)
├── locales/          # fr.json (i18n)
├── plugins/           # i18n.ts, vuetify.ts
├── layouts/, router/, providers/, bus/, helpers/, config/, types/

backend/src/
├── server.ts        # Entrée Express
├── db.ts            # Pool PostgreSQL (Neon)
├── schema.sql        # Schéma DB
├── routes/           # Un fichier par domaine (auth, voyages, addresses, feed, library, challenges, tripPlans, faces, push, …) + tests *.test.ts à côté
├── lib/              # Logique métier partagée (stockage R2, visibilité, propriété, notifications, plans…) + tests
└── middleware/        # auth.ts (verifyToken, JWT), rateLimits.ts, serverErrors.ts
```

## Commands

Frontend (racine du repo) :
- Install : `npm install`
- Dev server (frontend seul, port 5173) : `npm run dev`
- Dev complet (frontend + backend) : `npm run dev:full`
- Type-check : `npm run type-check` (vue-tsc)
- Tests : `npm run test:unit` (vitest)
- Build : `npm run build`
- Lint (oxlint + eslint, avec --fix) : `npm run lint`
- Format (prettier sur src/) : `npm run format`

Backend (`backend/`) :
- Install : `npm run backend:install` (depuis la racine) ou `npm install` dans `backend/`
- Dev : `npm run backend:dev` (depuis la racine) ou `cd backend && npm run dev`
- Type-check : `cd backend && npm run type-check`
- Tests : `cd backend && npm test` (vitest, `src/**/*.test.ts`)
- Build : `cd backend && npm run build`

Vitest sur ce poste Windows : lancer depuis un chemin en `C:\…` (majuscule), sinon tous les tests échouent avec « reading 'config' ». Pour le backend, donner une `DATABASE_URL` factice (`postgres://fake:fake@127.0.0.1:1/none`) : `db.ts` l'exige à l'import. Front seul : `npx vitest run --dir src` (ni `npx vitest run` sans option, ni le filtre `src`, qui correspond aussi à `backend/src` : tous deux ramassent les tests du backend).

## Working Rules

- Préférer des modifications petites et locales qui suivent la structure de feature existante plutôt qu'introduire un nouveau pattern.
- Composants Vue : Composition API avec `<script setup lang="ts">`. Ordre observé dans le code existant : imports, interfaces de props, `defineProps`/`withDefaults`, composables/stores, refs/reactive, computed, fonctions locales, hooks Vue (onMounted, watch, ...).
- Logique métier réutilisable → dans `composables/`, groupée par domaine (voyages, adresses, lieux, photos, stats, utils), pas directement dans les composants.
- Appels API → passer par `services/` (un fichier par entité, ex. `voyageService.ts`), qui s'appuient sur `api/`. Ne pas appeler `fetch`/`axios` directement depuis un composant.
- Pinia (`stores/`) pour l'état partagé/transverse (auth, filtres, thème, toasts, loader, navigation) — pas comme remplacement par défaut de l'état local d'un composant.
- Types/interfaces métier dans `interfaces/` avec le préfixe `I` (ex. `IPhoto`, `IPays`), à réutiliser avant d'en créer de nouveaux.
- i18n : textes utilisateur via `vue-i18n` et `locales/fr.json`, pas de texte en dur dans les templates.
- Styling : utiliser en priorité les props Vuetify et les classes utilitaires Vuetify directement dans le template (ex. `class="d-flex pa-4 ma-2 text-center"`) plutôt qu'un bloc `<style>` avec des classes custom ; n'ajouter du CSS que pour ce qu'aucune classe/prop Vuetify ne couvre (mise en page propre au composant, styles dynamiques, positionnement fin sur une carte), en respectant les tokens ci-dessous.
- Tailles de texte : dans le CSS toujours `font-size: var(--pm-text-…)`, dans les templates les classes `pm-text-2xs` … `pm-text-4xl` (ou `BaseTypography`, qui les produit) — plus les classes de texte de Vuetify (`text-body-2`, `text-caption`, `text-h6`…) (échelle unique 2xs 11 px · xs 12 · sm 13 · md 14 · lg 16 · xl 18 · 2xl 22 · 3xl 28 · 4xl 36, dans `src/assets/styles/scss/tokens.scss`), jamais une valeur en px/rem écrite à la main. Hors échelle seulement si voulu (couvertures en cqw, très grands titres). Inventaire et écarts : Admin › Charte graphique (/admin/charte).
- Arrondis et ombres : `border-radius: var(--pm-radius-xs|sm|md|lg|xl|pill)` (4 / 8 / 12 / 16 / 24 px, pilule ; cercle = `50%`) et 10 ombres `var(--pm-shadow-sm|md|lg|strong|up|primary|cqw|cqw-float)` / `var(--pm-ring)` / `var(--pm-ring-focus)` (contour + ombre : `var(--pm-ring), var(--pm-shadow-md)`), dans `src/assets/styles/scss/tokens.scss`. Arrondis, ombres et tailles de texte de Vuetify y sont ramenés au build (étape PostCSS de `vite.config.ts`, règles de `src/assets/styles/designTokens.ts`) : ne pas les surcharger à la main.
- Couleurs : une seule source, `src/assets/styles/palette.ts` (palette fixe pm…, ajoutée aux deux thèmes Vuetify avec les mêmes valeurs) + les couleurs du thème qui changent en mode sombre (primary, surface, on-surface…). CSS : `rgb(var(--v-theme-pmInk))` / `rgba(var(--v-theme-pmBlack), 0.5)` ; props Vuetify : `color="pmWhite"` ; code : `PALETTE.pmInk` / `paletteRgba(…)`. Jamais de #hex ou rgb() écrit à la main, sauf dans les palettes de données listées dans `DATA_PALETTE_FILES` (palette.ts).
- Opacités : échelle de 10 pas `--pm-alpha-4|8|12|18|25|35|50|60|75|90` (tokens.scss) — `rgba(var(--v-theme-pmBlack), var(--pm-alpha-50))`, `opacity: var(--pm-alpha-60)` ; dans le code, une valeur de l’échelle (`paletteRgba(…, 0.35)`). 0 et 1 restent pour les animations. Celles de Vuetify (texte secondaire, désactivé, survol, bordures) suivent la même échelle (variables des thèmes dans plugins/vuetify.ts + étape de build).
- Boutons icône : toujours `PmIconBtn` (`src/components/ui-kit/form/PmIconBtn.vue`) — `:icon`, `label` (obligatoire, lu par les lecteurs d’écran), `size` sm 30 / md 36 / lg 44, `variant` plain | glass (sur photo) | frost (flottant) | solid, `tone` primary | light. Jamais un `<button>` stylé à la main ni un `v-btn icon` ; la classe du parent ne sert qu’à positionner le bouton.
- Boutons : seulement les 3 composants de la charte (`src/components/ui-kit/form`). `PmBtn` pour toute action avec du texte (rectangle arrondi 8 px ; `variant` fill | outline | text, `tone="danger"`, `size` sm 32 / md 40 / lg 48, `icon`, `append-icon`, `loading`, `block`, `to` / `href`) ; `PmChip` pour les choix (pilule : filtres, tris, onglets, bascules, tags ; `active`, `icon`, `size` sm | md) ; `PmIconBtn` pour les boutons ronds (plain, frost blanc, solid vert ; `xl` 52 px pour les boutons flottants ; `tone` primary | light | danger ; `loading`). Plus de BaseBtnPrimary / BaseBtn* ni de `v-btn` (hors barres de navigation et groupes `v-btn-toggle`). Les zones cliquables (lignes, tuiles, cartes) restent des `<button>` à leur mise en page.
- Vert en texte ou icône : `primaryText` (plus clair en mode sombre, lisible sur fond noir) ; `primary` seulement pour les fonds.
- Accessibilité : action cliquable = `<button class="pm-btn-reset …">` ou composant de la charte (sinon `role="button"` + `tabindex="0"` + Entrée/Espace) ; `alt` sur toute image ; jamais `outline: none` sans `:focus-visible` ; le lint (`vuejs-accessibility`) le vérifie. Détails : [docs/spec/accessibilite.md](docs/spec/accessibilite.md).
- Icônes : `size` des `v-icon` sur l’échelle 12 · 14 · 16 · 18 · 20 · 24 · 32 · 48 px (au-delà : grandes illustrations seulement).
- Points de rupture : une seule source, `BREAKPOINTS` (`src/assets/styles/designTokens.ts`) — mobile < 560 px, PC ≥ 1024, grand écran ≥ 1280. JS : `useDisplay().mobile` (seuils de Vuetify tirés de BREAKPOINTS ; ne plus utiliser smAndDown / mdAndUp). CSS : `@media (max-width: 559px)` / `(min-width: 560px)`, 1023 / 1024, 1279 / 1280 seulement (petits téléphones ≤ 520 px tolérés) — un test (designTokens.spec.ts) refuse toute autre largeur.
- Composants `BaseXxx` du `ui-kit/` sont auto-enregistrés globalement dans `main.ts` — ne pas les réimporter localement.
- Backend : une route Express par entité dans `backend/src/routes/`, protégée par `verifyToken` (middleware) quand c'est une mutation. Suivre le pattern déjà en place plutôt que d'ajouter un framework/pattern d'auth différent.
- Ne jamais committer de secrets (`.env`, `backend/.env`) ni les afficher en clair ; se référer aux clés listées dans [DOCUMENTATION.md](DOCUMENTATION.md#variables-denvironnement).

## Validation Strategy

- Préférer la validation la plus ciblée possible sur la zone touchée en premier.
- Après un changement TypeScript/Vue côté frontend : `npm run type-check`.
- Après un changement dans `backend/` : `cd backend && npm run type-check`.
- Pour un changement de logique couverte par des tests : `npm run test:unit` (front) ou `cd backend && npm test`.
- Un hook Claude Code lance oxlint (erreurs seulement) sur chaque fichier modifié de `src/` ou `backend/src/` : corriger ce qu'il signale. Le code est à 0 erreur oxlint, à garder ainsi.
- Un second hook, en fin de réponse, lance le type-check du front et/ou du backend si un de leurs fichiers a été modifié : corriger ce qu'il signale avant de rendre la main.
- Prettier : beaucoup de fichiers existants ne sont pas formatés ; ne pas reformater un fichier entier pour une petite modification.
- `npm run lint` applique `--fix` sur tout le repo (oxlint puis eslint) — à utiliser avec attention, relire le diff généré.

## Commits et push

- **Quand** : l'agent committe et pousse quand l'utilisateur le demande (« commit », « push », « c'est bon »…), sans redemander confirmation à ce moment-là. Jamais de lui-même : le push sur `develop` peut partir en production. Push sur la branche courante (`develop`), jamais de force-push, de merge ni de rebase sans demande explicite.
- **Auteur** : la config git de l'utilisateur, seule. Pas de ligne `Co-Authored-By` ni de mention d'IA dans les messages.
- **Format** : [Conventional Commits](https://www.conventionalcommits.org/fr/), en français (seul le type reste en anglais) :

  ```
  <type>(<scope>): <résumé à l'impératif, minuscule, sans point final, ≤ 72 caractères>

  <corps facultatif : le pourquoi et ce que le diff ne montre pas, lignes ≤ 72 caractères>
  ```

  - Types : `feat` (nouveauté visible), `fix` (bug), `style` (visuel / CSS sans changer la logique), `refactor`, `perf`, `a11y`, `docs`, `test`, `chore` (outillage, dépendances), `build`, `ci`.
  - Scopes : un thème de `docs/spec/` (`albums`, `photos`, `profil`, `notifications`, `adresses`, `explorer`, `defi`, `planificateur`, `compte`, `admin`, `social`, `landing`, `interface`) ou `backend`, `ui-kit`, `deps`. Facultatif si le changement est transverse.
  - Changement incompatible (migration de base, API modifiée) : `!` après le scope (`feat(backend)!: …`) et une ligne `BREAKING CHANGE: …` dans le corps.
  - Exemples : `fix(photos): rend la modale de tags en lot défilante sur mobile` · `style(notifications): rapproche la pastille de la cloche sur mobile`.
- **Découpage** : un commit par changement logique (plusieurs correctifs indépendants → plusieurs commits, en ne stageant que leurs fichiers). L'entrée de spec (`docs/spec/`) va dans le commit du changement qu'elle décrit.
- **PR develop → main** : l'utilisateur la crée et la merge lui-même sur GitHub. Après chaque push, l'agent lui donne, prêts à copier, un titre Conventional Commits qui résume tout ce que `git log origin/main..origin/develop` contient (ex. `fix: correctifs mobile (tags en lot, profil, notifications)`, ou `feat(albums): … + correctifs` si une nouveauté domine) et une courte description qui liste ces commits regroupés par type (Nouveautés, Correctifs, Visuel, Docs / outillage).
- **Avant de committer** : relire `git status` et le diff, ne jamais inclure de secrets (`.env`…) ni de fichiers sans rapport, ne pas contourner les hooks (`--no-verify`).

## Vérification visuelle dans le navigateur (uniquement sur demande)

Par défaut, **pas de vérification visuelle** (coût en tokens : une capture reste dans le contexte) : se contenter du type-check, du lint et des tests. À ne faire que **si l'utilisateur le demande** explicitement ; dans ce cas, la méthode ci-dessous s'applique, de préférence avec des captures recadrées sur la zone modifiée.

- Outil : le serveur MCP `playwright` (déclaré dans `photoMap/.mcp.json`, navigateur Edge) ouvre `http://localhost:5173`, se connecte, navigue et prend une capture que l'on regarde soi-même. Préférer son instantané d'accessibilité (texte) à la capture quand il suffit. À défaut de MCP : installer `playwright-core` dans le scratchpad (pas dans le projet) et écrire un script avec le Chromium déjà installé (`~/AppData/Local/ms-playwright/chromium-*`).
- Front : `npm run dev` (port 5173). Compte de test : `Test1` (mot de passe dans la mémoire de Claude).
- Le serveur (front 5173 + backend 3001) est lancé par l'utilisateur pendant les sessions : en général, aller directement vérifier sans le démarrer soi-même. Le backend local (`backend/.env`) pointe sur la base de **production** : ne jamais le démarrer sans accord ; s'il ne répond pas, le dire plutôt que de le lancer.
- Les captures servent à se vérifier soi-même : ne pas les fournir à l'utilisateur, mais décrire ce qui a été constaté (ou l'impossibilité de vérifier).

## Environment Notes

- Node : voir `engines` dans `package.json` (`^20.19.0 || >=22.12.0`).
- Le frontend proxifie `/api` vers le backend en dev (`VITE_API_URL` dans `.env`, cf. `.env.example`).
- Le backend a besoin d'un `backend/.env` avec au minimum `DATABASE_URL` (Neon), `JWT_SECRET`, `ADMIN_USERNAME`/`ADMIN_PASSWORD`, les clés R2 (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`) ; en option `GOOGLE_CLIENT_ID`, `RESEND_API_KEY`, `VAPID_*`, `CF_API_TOKEN` — liste complète dans [DOCUMENTATION.md](DOCUMENTATION.md#variables-denvironnement).
- Sans les clés R2, l'upload de photos échouera mais le reste de l'app (lecture, navigation) peut fonctionner si la DB est accessible.
- Les fichiers `.env` sont interdits en lecture à Claude (réglage `photoMap/.claude/settings.json`, hors du repo) : demander à l'utilisateur la valeur dont on a besoin.

## Useful Pointers

- Schéma des tables PostgreSQL et flux d'ajout de voyage : [DOCUMENTATION.md](DOCUMENTATION.md#base-de-données-postgresql--neon)
- Liste complète des routes API REST : [DOCUMENTATION.md](DOCUMENTATION.md#api-rest)
- Architecture cloud (Cloudflare Pages, Render, Neon, R2) et dépannage prod : [DEPLOIEMENT.md](DEPLOIEMENT.md)
- Installation locale détaillée : [SETUP_GUIDE.md](SETUP_GUIDE.md)
