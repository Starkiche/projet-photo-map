# Fondations de la V2

> Contexte, décisions produit, phases 1 à 3, risques transverses, pistes mises de côté.
> Entrées dans l'ordre où elles ont été ajoutées. Sommaire général : [README.md](README.md).

## Context

Photo Map est aujourd'hui une app perso mono-utilisateur : un seul compte admin (credentials en variables d'env), aucune table `users`, et les 7 tables existantes (`voyages`, `photos`, `addresses`, `lieux`, `pays`, `page_views`, `settings`) sont toutes globales — zéro colonne `user_id`/`owner` nulle part. La page "Profil" actuelle est en réalité un dashboard d'admin (quotas R2, taille DB, notes libres), et la home/`destinationsPage` sont écrites à la première personne ("Martin Couderc", "les lieux que j'ai visités"). Le router n'a aucun guard d'auth réel — la protection actuelle se limite à des `v-if="isAuthenticated"` dispersés dans ~15 composants pour cacher des boutons. Un `register()` existe déjà côté frontend (`authStore.ts`) mais appelle une route backend qui n'existe pas (404 garanti) — un besoin d'inscription avait donc déjà été anticipé sans être câblé.

L'objectif de la V2 est de transformer l'app en réseau social de voyage type Strava/Polarsteps : n'importe qui (sur invitation) peut créer un compte, avoir son propre profil avec ses propres voyages/photos/adresses, suivre ou devenir ami avec d'autres utilisateurs, liker/commenter des albums et des photos, et échanger en messagerie privée. Le contenu actuel de Martin devient le compte `user #1`, migré automatiquement, avec le même statut que n'importe quel futur utilisateur (un flag `is_admin` séparé porte les capacités de modération).

Ce n'est pas une feature de plus mais une refonte du modèle de données (ownership + visibilité sur chaque contenu) et de l'auth (vraie table `users`, inscription sur invitation, guards de route réels). Le travail est donc découpé en phases indépendamment livrables plutôt que spécifié comme un seul bloc.

## Décisions produit actées

- **Découpage** : roadmap phasée, chaque phase livrable indépendamment.
- **Relations entre utilisateurs** : les deux modèles coexistent — **follow asymétrique** (voir le contenu public de qui on veut, sans validation, type Instagram/Strava) **+ amitié réciproque** (demande/acceptation) qui débloque en plus la messagerie et le contenu "amis seulement". L'acceptation d'une demande d'ami crée aussi automatiquement le follow mutuel (cohérence, évite un graphe divergent).
- **Inscription** : sur invitation uniquement. N'importe quel utilisateur connecté peut générer un lien d'invitation (à usage unique, expirant). Pas d'inscription publique ouverte.
- **Migration** : le contenu actuel de Martin devient `user_id = 1`, `visibility = 'public'` (comportement identique à aujourd'hui, zéro régression). Son profil n'a aucun statut spécial en dehors du flag `is_admin` pour les capacités d'ops/modération.
- **`pays`** : reste une table globale gérée en admin (données de référence agrégées, pas de contenu utilisateur) — pas de `user_id`/`visibility` dessus.
- **Messagerie temps réel** : polling pour la v1 (pas d'infra WebSocket existante dans le projet), upgrade WebSocket documenté comme évolution future si le besoin de vraie instantanéité se confirme.
- **Adressage photo pour likes/commentaires** : les tables `likes`/`comments` référencent `photos.id` (clé technique) via une FK dédiée plutôt que le couple `(voyage_folder, photo_id)` utilisé ailleurs dans l'app — plus simple et plus sûr pour ces nouvelles tables, même si le reste du code adresse les photos par `(folder, photo_id)`.

## Phase 1 — Fondation multi-utilisateur, auth, inscription sur invitation, séparation admin/profil

> ✅ **Implémentée et testée** (login réel, invitation → inscription, garde `/admin`, réutilisation invitation déjà utilisée refusée).

**Écarts par rapport à la spec initiale, décidés pendant l'implémentation**

- Pas de script de migration séparé : le seed de `user #1` (Martin) et la création des tables `users`/`invites` se font directement et de façon idempotente dans `initDb()` au démarrage du backend (`backend/src/server.ts`). Plus simple et plus sûr pour Render (pas d'accès SSH pour lancer un script à la main), et ça évite de manipuler un mot de passe en clair : le mot de passe existant (`ADMIN_PASSWORD`) est simplement rehashé, aucun nouveau mot de passe à choisir.
- Pas de mode inscription ajouté dans `AuthModal.vue` : la page dédiée `/inviter/:code` (`RegisterPage.vue`) couvre le besoin proprement, le modal de login n'a de toute façon pas de contexte d'invitation.

**Bugs trouvés pendant les tests utilisateur, corrigés**

- Message d'erreur invisible en cas de réutilisation d'un lien d'invitation déjà utilisé : `BaseAlert` attend un slot nommé `alertText`, le code (et `AuthModal.vue` déjà avant) utilisait `#alert-text` — Vue ne convertit pas les noms de slots en kebab-case. Corrigé dans les deux fichiers, et les messages d'erreur backend sont désormais traduits en français côté frontend (`authService.ts`) au lieu de remonter le texte anglais brut.
- Page `/acces-interdit` avec clés de traduction affichées brutes (`catch.pageNotAuthorized.title`) : bug préexistant resté invisible car cette page n'avait jamais été atteignable avant l'ajout du garde de route. `vite.config.ts` ne scannait pas `src/views/**/locales/**` pour le plugin i18n — corrigé.

**Fonctionnel**

- Table `users` réelle ; script de migration (sur le modèle de `backend/src/migrateToPostgres.ts`, supprimé depuis) qui crée `user #1` = Martin (`is_admin = true`), à partir de `ADMIN_USERNAME` + un nouveau mot de passe hashé (ne peut pas être dérivé de l'ancien secret en clair, étape manuelle une fois).
- Login vérifie `users` (bcrypt) au lieu de comparer aux variables d'env.
- Inscription uniquement via un lien/code d'invitation valide (`/inviter/:code`) — pas de bouton "s'inscrire" public.
- N'importe quel utilisateur connecté peut générer un lien d'invitation depuis son profil.
- L'actuelle `ProfilPage.vue` (dashboard admin : quotas R2, taille DB, analytics, notes, docs projet) déménage vers `/admin`, gardée par un nouveau middleware `requireAdmin` (basé sur `verifyToken` + `is_admin`) et un `meta.requiresAdmin` côté router. `/profil` est libérée pour la Phase 2.
- Le router gagne son premier vrai guard : `router.beforeEach` (`src/router/index.ts:73`) ne lit aujourd'hui aucun `meta.requiresAuth` — `profilRoutes` le déclare déjà (`meta: { requiresAuth: true }`) mais c'est une métadonnée morte. Ajouter la lecture de `meta.requiresAuth`/`meta.requiresAdmin` avec redirection.

**Données**

```sql
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT,
  avatar_url TEXT,
  bio TEXT,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE invites (
  id SERIAL PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  created_by INTEGER NOT NULL REFERENCES users(id),
  used_by INTEGER REFERENCES users(id),
  used_at TIMESTAMP,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

`username` doit être unique et URL-safe dès cette phase (validé à l'inscription), car la Phase 3 route les profils par `/u/:username` — le tightening rétroactif serait plus coûteux plus tard.

**API** (`backend/src/routes/auth.ts`, nouveau `backend/src/routes/invites.ts`)

- `POST /api/auth/login` — réécrite pour interroger `users` (bcrypt compare). Ajouter la dépendance `bcrypt`/`bcryptjs` (absente de `backend/package.json`).
- `POST /api/auth/register` — actuellement 404 malgré `authStore.ts` qui l'appelle déjà ; implémentée, body `{ inviteCode, username, password }`, valide + consomme l'invitation.
- `GET /api/auth/me` — nouvelle route légère pour recharger le vrai profil au refresh (voir ci-dessous, remplace le hack client actuel).
- `POST /api/invites` (auth requis), `GET /api/invites/:code` (public, pour valider avant d'afficher le formulaire d'inscription).
- Routes `/api/admin/*` (notes, futures routes d'ops) : passent de `verifyToken` à `requireAdmin`.

**Frontend**

- `src/stores/authStore.ts` : `restoreUser()` (ligne ~32-47) décode aujourd'hui le JWT côté client et fabrique `username: 'User'` en dur — remplacer par un appel à `GET /api/auth/me`. `register()` déjà présent, à corriger pour envoyer `inviteCode`.
- `src/components/app/AuthModal.vue` : login-only aujourd'hui — ajouter un mode inscription, accessible seulement avec un code d'invitation présent dans l'URL.
- Nouveau `src/services/authService.ts` pour sortir les appels axios actuellement inline dans le store (aligné avec la convention `services/` du projet).
- `src/views/profilPage/ProfilPage.vue` → déplacé (ex. `src/views/adminPage/AdminDashboardPage.vue`), route `/admin`, `meta.requiresAdmin`.
- Nouvelle vue `/inviter/:code` pour le formulaire d'inscription.

**Risque principal** : coordonner la coupure login (ancien système env-var vs nouveau `users`) sans casser l'accès de Martin en prod pendant le déploiement.

## Phase 2 — Ownership + visibilité, landing publique, profil personnel

> ✅ **Implémentée et testée** (migration vérifiée sur les 1884 lignes existantes en prod — toutes rattachées à `user #1` en `public`, zéro régression ; contenu privé confirmé invisible et non modifiable par un compte tiers non-admin).

**Phase la plus invasive** : elle change le sens de toutes les routes GET existantes, de "retourne tout" à "retourne ce que ce visiteur a le droit de voir".

**Écarts par rapport à la spec initiale, décidés pendant l'implémentation**

- La landing publique vit à `/bienvenue` (pas littéralement à `/`) ; `/` reste une route de redirection conditionnelle, dans `router/index.ts`.
- Les photos n'ont pas de visibilité indépendante de leur voyage parent : elles héritent `user_id`/`visibility` du voyage à la création et à chaque changement de visibilité du voyage (`UPDATE photos SET visibility = ... WHERE voyage_folder = ...`). Pas de sélecteur de visibilité par photo dans l'UI — simplifie le modèle mental ("un voyage privé = toutes ses photos cachées") sans bloquer un futur override par photo (la colonne existe déjà).

**Bug trouvé pendant les tests, corrigé**

- Même classe de bug qu'en Phase 1 : le loader de chargement restait affiché par-dessus `LandingPage.vue` et la page profil jusqu'à 5 secondes, faute d'appeler `loaderStore.hide()` dans leur `onMounted`. Repéré par capture d'écran, corrigé.

> **Mise à jour post-livraison (même jour)** : après retour utilisateur, la page profil "stats seules" décrite ci-dessous a été remplacée par une version bien plus large qui généralise directement `homePage` et fusionne une partie de la Phase 3. Voir la section **"Restructuration profils par utilisateur"** juste après la Phase 3 pour le détail exact de ce qui a été construit à la place.

**Fonctionnel**

- Chaque voyage/photo/adresse/lieu gagne un propriétaire (`user_id`) et une `visibility` (`public` / `friends` / `private` — le palier `friends` est inerte tant que la Phase 4 n'existe pas, mais la colonne et le code de filtrage existent dès maintenant pour éviter une deuxième migration).
- Migration Martin : tout son contenu existant passe à `user_id = 1`, `visibility = 'public'` (comportement identique à aujourd'hui).
- Visiteur anonyme sur `/` : nouvelle **landing page publique** (proposition de valeur, aperçu de contenu public, CTA connexion) — remplace la redirection actuelle vers `MAIN_PICTURES` (`src/router/index.ts:20-30`, `path: '/'` redirige aujourd'hui vers `RouteName.MAIN_PICTURES`, pas vers `homePage`). Le contenu actuel de `homePage` (Hero/Bio "Martin Couderc"/Carousel) devient le contenu du profil de Martin, pas la porte d'entrée de l'app.
- Utilisateur connecté sur `/` : redirigé vers son propre `/profil` (stats : nb voyages, nb adresses, nb amis — placeholder à 0 jusqu'à Phase 4 —, entrée messagerie désactivée jusqu'à Phase 6).
- Création de contenu : `POST /api/voyages/create` etc. attribuent désormais `user_id = req.userId` (aujourd'hui n'importe quel token valide peut écrire dans le pool global). Les routes d'édition/suppression vérifient l'ownership (`row.user_id === req.userId || is_admin`), pas seulement "token valide".

**Données**

```sql
ALTER TABLE voyages   ADD COLUMN user_id INTEGER REFERENCES users(id), ADD COLUMN visibility TEXT NOT NULL DEFAULT 'public';
ALTER TABLE photos    ADD COLUMN user_id INTEGER REFERENCES users(id), ADD COLUMN visibility TEXT NOT NULL DEFAULT 'public';
ALTER TABLE addresses ADD COLUMN user_id INTEGER REFERENCES users(id), ADD COLUMN visibility TEXT NOT NULL DEFAULT 'public';
ALTER TABLE lieux     ADD COLUMN user_id INTEGER REFERENCES users(id), ADD COLUMN visibility TEXT NOT NULL DEFAULT 'public';
CREATE INDEX ON voyages(user_id);
CREATE INDEX ON photos(user_id);
```

`photos.user_id` est dénormalisé par rapport à `voyages.user_id` (joignable via `voyage_folder`), mais les requêtes actuelles (`GET /api/photos/all`, `/api/photos/:folder`) sont des `SELECT` plats sans join — dénormaliser évite d'ajouter un join sur les chemins chauds. Le backend doit le dériver du voyage parent à l'écriture, jamais faire confiance à une valeur envoyée par le client.

**API** — le gros du travail de cette phase :

- Toutes les listes publiques actuelles (`GET /api/voyages`, `GET /api/photos/all`, `GET /api/addresses`, `GET /api/lieux`) filtrent désormais `visibility = 'public' OR user_id = req.userId`. Nécessite un nouveau middleware `optionalAuth` (parse le token s'il existe, ne renvoie pas 401 s'il est absent) puisque ces routes restent consultables anonymement.
- Les GET unitaires (`by-folder`, `by-id`, `/api/photos/:folder`) appliquent la même règle → 403/404 au lieu de fuiter du contenu privé.
- Toutes les routes de mutation ajoutent la vérification d'ownership décrite plus haut.
- Nouveau champ `visibility` accepté sur les payloads de création/édition (voyages, adresses, override par photo).

**Frontend**

- `src/views/homePage/*` devient le contenu du profil de Martin (pas la home de l'app).
- Nouvelle `src/views/landingPage/LandingPage.vue` pour `/` en logged-out.
- Nouvelle `src/views/profilePage/ProfilePage.vue` (nom distinct de l'ex-`profilPage`/`AdminDashboardPage`) — vue de soi avec stats via `GET /api/users/me/stats`.
- Les services existants (`voyageService.ts`, `adressesService.ts`, `lieuxService.ts`, `photosService.ts`) gardent la même signature d'appel — le filtrage se fait côté backend, donc le risque de cette phase est concentré dans `backend/src/routes/*` et `backend/src/server.ts`, pas dans le frontend.
- Sélecteur de visibilité sur les formulaires de création/édition (public/privé pour l'instant, option "amis" ajoutée cachée jusqu'à Phase 4).

**Risques à surveiller de près**

- Audit complet nécessaire de tous les chemins de lecture dans `backend/src/server.ts` et `backend/src/routes/*` — un oubli = fuite de contenu privé ou, à l'inverse, Martin qui ne voit plus son propre contenu.
- Cohérence `photos.user_id` / `voyages.user_id` à maintenir uniquement côté serveur.

## Phase 3 — Visite du profil des autres + follow asymétrique

> ✅ **Implémentée et testée.** La visite de profil (`/u/:username`, contenu scopé par utilisateur) avait été construite en avance de phase, cf. section **"Restructuration profils par utilisateur"** ci-dessous. Le follow/unfollow a été ajouté et testé (backend en curl + flux UI complet en Playwright : suivre, ne plus suivre, compteurs, pas de bouton sur son propre profil, follow de soi-même refusé en 400).

**Écarts par rapport à la spec initiale**

- Routes exprimées par `:username` plutôt que `:id` (`POST/DELETE /api/users/:username/follow`, `GET /api/users/:username/followers|following`), pour rester cohérent avec le reste de l'API user-scoped construite pendant la restructuration.
- Compteurs (`followerCount`, `followingCount`) et `isFollowing` intégrés directement dans la réponse `GET /api/users/:username` plutôt que dans des appels séparés — évite un aller-retour réseau supplémentaire au chargement du profil.
- `useFollow.ts` ne porte que l'appel API + l'état de chargement ; l'état `isFollowing`/`followerCount` reste dans le `profile` déjà chargé par `HomePage.vue` (pas de duplication d'état entre composable et page).
- Pas de pages listing followers/followers dédiées pour l'instant (`GET .../followers|following` existent côté API mais rien ne les affiche encore côté UI) — à ajouter si besoin, actuellement hors périmètre demandé.

**Fonctionnel**

- Profil visitable publiquement à `/u/:username`, n'affichant que le contenu public du visité (le contenu "amis" reste caché tant que la Phase 4 n'existe pas).
- Follow / unfollow, sans validation. Compteurs et listes followers/following sur le profil.

**Données**

```sql
CREATE TABLE follows (
  follower_id INTEGER NOT NULL REFERENCES users(id),
  followed_id INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (follower_id, followed_id),
  CHECK (follower_id <> followed_id)
);
```

**API**

- `GET /api/users/:username` (profil public, respecte la visibilité Phase 2), `GET /api/users/:username/voyages|addresses` (mêmes requêtes filtrées, scopées à un `user_id`).
- `POST /api/users/:id/follow`, `DELETE /api/users/:id/follow`, `GET /api/users/:id/followers|following`.

**Frontend**

- `ProfilePage` généralisée (soi vs autre utilisateur) plutôt que dupliquée.
- Nouveau dossier `src/composables/users/` (`useProfile.ts`, `useFollow.ts`) + `src/services/usersService.ts`.
- État de follow géré localement au composant/composable (pas un nouveau store Pinia — cohérent avec la règle du projet : Pinia pour l'état transverse, pas l'état local).
- Composant `FollowButton`.

## Risques transverses à garder en tête

1. **Phase 2 (ownership/visibilité)** — le retrofit le plus invasif, audit complet de tous les chemins de lecture existants requis.
2. **Migration du contenu de Martin** — mot de passe réel à définir (pas dérivable de l'ancien secret env), backfill atomique de `user_id`/`visibility` sur 4 tables.
3. **Infra messagerie temps réel** — polling retenu pour la v1, WebSocket documenté comme évolution si besoin de vraie instantanéité.
4. **Modération/abus** — surface ouverte par commentaires + messagerie, pas de signalement/blocage dans le périmètre actuel malgré l'inscription sur invitation.

## Fichiers critiques

- `backend/src/schema.sql` — toutes les nouvelles tables et `ALTER TABLE`
- `backend/src/server.ts` et `backend/src/routes/{voyages,addresses,lieux,pays,photos}.ts` — filtrage ownership/visibilité
- `backend/src/routes/auth.ts`, `backend/src/middleware/auth.ts` — refonte login/JWT, `requireAdmin`, `optionalAuth`
- `backend/src/migrateToPostgres.ts` — pattern de référence pour le script de migration Martin → `user #1` (supprimé le 2026-12-09)
- `src/stores/authStore.ts`, `src/router/index.ts` — restoreUser via `/api/auth/me`, guards `requiresAuth`/`requiresAdmin`
- `src/views/profilPage/ProfilPage.vue` — à scinder en `AdminDashboardPage` (admin) + `ProfilePage` (utilisateur)

## Comment on avance à partir d'ici

Ce document est une spec fonctionnelle + technique, pas encore un plan d'implémentation détaillé. Chaque phase devrait être reprise individuellement (nouveau `/plan` ou discussion dédiée) avant de coder, pour :

- affiner le détail des écrans (maquettes/wireframes si besoin),
- confirmer les derniers arbitrages produit encore ouverts (ex. contenu exact de la landing publique, wording des emails d'invitation si on en ajoute),
- découper la phase en tâches concrètes.

La Phase 1 est le point de départ logique : sans vraie table `users` et vraie inscription, aucune des phases suivantes n'a de sens.

## Pistes mises de côté

- **Partage d un album privé par lien** (type Google Drive, avec date d expiration) : idée écartée pour l instant.
- **Vidéos** : faites (voir « Vidéos dans les albums » plus bas).
