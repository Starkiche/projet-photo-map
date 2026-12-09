# PhotoMap

**Le carnet de voyage en ligne : vos albums photo, vos bonnes adresses et votre globe, au même endroit.**

🌍 **Site en ligne : [www.photomap.fr](https://www.photomap.fr)**

![Vue 3](https://img.shields.io/badge/Vue_3-TypeScript-42b883?logo=vuedotjs&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=nodedotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)
![Cloudflare](https://img.shields.io/badge/Cloudflare-Pages_%2B_R2-F38020?logo=cloudflare&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8)

PhotoMap est une application web que j'ai conçue, développée et mise en production seul. On y crée des albums de voyage dont les photos se placent toutes seules sur une carte (grâce aux coordonnées GPS des fichiers), on garde ses bonnes adresses sur une carte personnelle, et on suit les voyages des autres utilisateurs comme sur un réseau social.

<p align="center">
  <img src="src/assets/images/presentation_albums/pc-1.png" alt="La bibliothèque d'albums, chaque album avec sa couverture" width="49%">
  <img src="src/assets/images/presentation_globe/pc-1.png" alt="Le globe 3D avec les photos placées là où elles ont été prises" width="49%">
</p>
<p align="center">
  <img src="src/assets/images/presentation_adresses/pc-1.png" alt="La carte des bonnes adresses, avec filtres et recherche d'un lieu" width="70%">
</p>

---

## Fonctionnalités

**Photos et albums**
- Albums de voyage avec couverture personnalisable, plusieurs styles de présentation et une bibliothèque rangée en étagères.
- Envoi de photos et vidéos : lecture des métadonnées EXIF (date, GPS, appareil), conversion en WebP et miniatures côté serveur, original conservé.
- Envoi depuis le téléphone en scannant un QR code affiché sur l'ordinateur.
- Retouche dans le navigateur (recadrage, lumière, couleurs) et téléchargement d'un album entier en ZIP.
- Reconnaissance des visages pour retrouver les photos d'une même personne (calculée dans le navigateur, données privées).

**Cartes**
- Carte des photos (Leaflet, regroupement des marqueurs) et globe 3D (Cesium), avec bascule 2D / 3D.
- Carte de bonnes adresses : recherche d'un lieu, catégories, notes, listes d'adresses, adresses de la communauté.
- Préparation d'un prochain voyage avec un planning jour par jour.

**Social**
- Profils publics, abonnements, comptes privés, albums partagés à plusieurs.
- Visibilité réglable album par album et photo par photo (public, abonnés, privé).
- Likes, commentaires, fil d'actualité, notifications dans l'app et sur le téléphone (Web Push).
- Défi photo quotidien avec classement, médailles et badges.

**Compte**
- Inscription par e-mail ou connexion avec Google, mot de passe oublié par e-mail.
- Offre gratuite et offre Premium (limites de stockage, objets de décoration).
- Application installable sur téléphone (PWA).

---

## Stack technique

| | Technologies |
|---|---|
| **Frontend** | Vue 3 (Composition API) · TypeScript · Vite · Pinia · Vue Router · Vue I18n · Vuetify |
| **Cartes et 3D** | Leaflet + markercluster · Cesium |
| **Médias** | sharp (WebP, miniatures) · exifr (EXIF) · Mediabunny (vidéo) · Human (visages) |
| **Backend** | Node.js · Express · TypeScript · API REST |
| **Base de données** | PostgreSQL (Neon) avec le client `pg` |
| **Stockage** | Cloudflare R2 (compatible S3, envoi direct par URL signée) |
| **Authentification** | JWT · bcrypt · Google Identity |
| **Sécurité** | Helmet · limitation du débit (express-rate-limit) · vérification de propriété sur chaque ressource |
| **Services** | Resend (e-mails) · Web Push · UptimeRobot |
| **Qualité** | Vitest · vue-tsc · ESLint + oxlint · Prettier |
| **Hébergement** | Cloudflare Pages (front) · Render (API) · Neon (BDD) · Cloudflare R2 (fichiers) |

## Architecture

```
Navigateur (PWA Vue 3)
   │
   ├──► Cloudflare Pages ── site statique, déployé à chaque push sur main
   │
   └──► API Express (Render)
            ├──► PostgreSQL (Neon) ── données : utilisateurs, albums, photos, adresses…
            └──► Cloudflare R2 ────── photos, vidéos et miniatures
```

Les photos ne transitent pas par la base : elles vont sur R2 et la base ne garde que leurs adresses et leurs métadonnées.

## Quelques choix techniques

- **Placement automatique des photos** : les coordonnées GPS et la date sont lues dans les métadonnées EXIF à l'envoi, avec correction de l'orientation et des cas propres à certains téléphones.
- **Images légères** : chaque photo est convertie en WebP et déclinée en miniatures pour les grilles et les couvertures, l'original restant disponible au téléchargement.
- **Visibilité et propriété vérifiées côté serveur** : chaque lecture tient compte du réglage de l'album, de celui de la photo et de la relation d'abonnement ; ces règles sont couvertes par des tests.
- **Charte graphique tenue par le code** : couleurs, tailles de texte, arrondis, ombres et points de rupture viennent d'une seule source de jetons ; une étape du build y ramène les valeurs de Vuetify et un test refuse les largeurs d'écran hors charte.
- **Visages traités sur l'appareil** : la détection tourne dans le navigateur, aucune image n'est envoyée à un service tiers.

## Développement assisté par l'IA

PhotoMap est développé avec **Claude Code** (l'agent de programmation d'Anthropic), utilisé comme un développeur à qui je confie des tâches. Je garde la main sur le produit, l'architecture et la validation, et j'ai cadré son travail par des règles, des garde-fous automatiques et des vérifications.

**Répartition des rôles**
- **Moi** : vision produit, choix des fonctionnalités et de l'architecture, découpage en tâches, relecture des changements, tests dans l'app, mise en production.
- **L'agent** : écrit le code (front et back) et les tests, fait les refactorisations, rédige la documentation, aide à diagnostiquer les bugs.

**Un cadre écrit dans le dépôt**
- [AGENTS.md](AGENTS.md) : les consignes que tout agent IA doit suivre (stack, structure, conventions de code, charte graphique, accessibilité, commandes de vérification). Le même fichier sert à Claude Code et à GitHub Copilot, pour éviter que les consignes divergent.
- [docs/spec/](docs/spec/README.md) : une **spec vivante**, découpée par thème. Chaque retour ou décision y est daté, ce qui garde le contexte d'une session à l'autre et trace le *pourquoi* des choix.
- Des commandes réutilisables : `/spec` pour consigner une décision, `/verif` pour lancer toutes les vérifications du front et du backend.

**Des garde-fous automatiques**
- Après chaque fichier modifié par l'agent, un hook lance le linter (oxlint) et lui renvoie les erreurs à corriger.
- Avant qu'il ne rende la main, un second hook lance la vérification des types (vue-tsc / tsc) sur la partie touchée.
- Les règles du projet sont aussi tenues par le code : jetons de design uniques, test qui refuse les points de rupture hors charte, règles d'accessibilité dans le lint, tests sur la visibilité et la propriété des données.

**Des accès contrôlés aux outils (MCP)**
- **Neon**, en lecture seule : lire le schéma, les requêtes lentes et les plans d'exécution de la base de production, sans pouvoir rien y modifier.
- **Render** et **Cloudflare** : consulter les logs, les déploiements et la configuration. Toute action (déploiement, variable d'environnement) demande mon accord.
- **Playwright** : piloter un navigateur pour vérifier un écran quand je le demande.
- **Context7** : la documentation à jour des bibliothèques (utile avec Vuetify 4, encore en bêta).

**Sécurité et maîtrise**
- Les fichiers `.env` sont interdits en lecture comme en écriture à l'agent.
- `git push`, le lancement du backend (branché sur la base de production) et les actions sur l'hébergement demandent une validation explicite. C'est moi qui pousse et déploie.
- Les permissions sont listées dans la configuration : les commandes de lecture et de vérification sont autorisées, le reste passe par moi.

**Maîtriser le coût**
- Une session par sujet, le modèle adapté à la taille de la tâche (le plus puissant pour la conception, un plus léger pour les retouches), et des demandes qui nomment les fichiers concernés. Méthode détaillée dans [GUIDE_CLAUDE_CODE.md](GUIDE_CLAUDE_CODE.md).

**L'IA dans le produit**
- La reconnaissance des visages utilise un modèle de vision ([Human](https://github.com/vladmandic/human)) exécuté dans le navigateur : les photos ne quittent pas l'appareil pour être analysées.

## Lancer le projet en local

Prérequis : Node.js 20.19+ ou 22.12+, une base PostgreSQL et un bucket compatible S3 (pour l'envoi de photos).

```sh
# Frontend
npm install
cp .env.example .env

# Backend
npm run backend:install
# créer backend/.env (variables listées dans DOCUMENTATION.md)

# Lancer le front (port 5173) et l'API (port 3001) ensemble
npm run dev:full
```

| Commande | Rôle |
|---|---|
| `npm run test:unit` | tests du frontend (Vitest) |
| `cd backend && npm test` | tests de l'API (Vitest) |
| `npm run type-check` | vérification des types |
| `npm run lint` | ESLint + oxlint |
| `npm run build` | build de production |

Installation détaillée : [SETUP_GUIDE.md](SETUP_GUIDE.md) · documentation technique (schéma de la base, routes de l'API) : [DOCUMENTATION.md](DOCUMENTATION.md) · mise en production : [DEPLOIEMENT.md](DEPLOIEMENT.md).

## Structure du dépôt

```
src/                  Frontend Vue
├── views/            une page par route
├── components/       composants métier (app/) et design system (ui-kit/)
├── composables/      logique réutilisable, rangée par domaine
├── services/         appels à l'API, un fichier par entité
└── stores/           état partagé (Pinia)

backend/src/          API Express
├── routes/           une route par entité, avec leurs tests
├── lib/              règles métier (visibilité, stockage, notifications, défis…)
└── schema.sql        schéma de la base
```

## Auteur

Projet conçu et développé par **Martin Couderc**.

<!-- À compléter : lien LinkedIn, portfolio ou e-mail de contact -->
