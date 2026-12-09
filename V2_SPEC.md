# Photo Map V2 — de l'app perso au réseau social de voyage

> **Statut** : Phases 1 à 5 implémentées et testées (backend + frontend, validées contre la base de prod). Phases 6 et 7 toujours au stade de spec, à affiner avant implémentation. Ce document est mis à jour au fil des retours de test, pas seulement au moment de planifier une nouvelle phase.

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

- Table `users` réelle ; script de migration (sur le modèle de `backend/src/migrateToPostgres.ts`) qui crée `user #1` = Martin (`is_admin = true`), à partir de `ADMIN_USERNAME` + un nouveau mot de passe hashé (ne peut pas être dérivé de l'ancien secret en clair, étape manuelle une fois).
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

---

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

---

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

---

## Restructuration profils par utilisateur (retour utilisateur, hors plan initial)

> ✅ **Implémentée et testée.** Déclenchée par un retour direct de l'utilisateur après la Phase 2 : "toutes les pages de photos/adresses sont liées à mon profil, elles doivent avoir mon identifiant dans l'URL". Plutôt que d'attendre la Phase 3, on a directement construit la brique "visite de profil" en avance de phase et restructuré toutes les pages de contenu autour de `/u/:username`.

**Décisions actées avec l'utilisateur avant implémentation**

- **Schéma d'URL symétrique** : `/u/:username` pour tout le monde, y compris soi-même (pas de route spéciale "moi"). Toutes les pages de contenu deviennent des sous-routes : `/u/:username/voyages`, `/u/:username/photos`, `/u/:username/adresses`, `/u/:username/destinations`, `/u/:username/globe`.
- **Anonyme** : les liens Photos/Adresses/Destinations disparaissent de la nav si non connecté, mais un lien direct vers du contenu public reste consultable (pas de blocage total).
- **Pages globales supprimées** : plus de liste "tous les voyages"/"toutes les adresses" tous utilisateurs confondus — chaque page n'existe plus qu'en version scopée à un profil. Seule la page voyage/adresse en détail (`/voyage/:folder`) reste à un chemin plat, volontairement non nichée sous `/u/:username` (le `folder` est déjà une clé unique globale et le contrôle d'accès est déjà fait côté serveur — nicher l'URL n'aurait rien apporté).

**Ce qui a été fait**

- Backend : nouvelle route `GET /api/users/:username` (résolution profil public + 404 si inconnu) ; les listes existantes (`GET /api/voyages`, `/api/photos/all`, `/api/addresses`, `/api/lieux`) acceptent un paramètre `?username=` optionnel — filtre réutilisant `visibilityScope()` (Phase 2) avec le profil ciblé plutôt que l'appelant. Pas de nouvelles routes dupliquées : plus petit diff, même logique de visibilité réutilisée.
- Frontend : `HomePage.vue` (ex-page "accueil" figée sur Martin) généralisée pour accepter un `username`, aller chercher le bon profil, et afficher un état 404 propre (`NotFoundView`) si le profil n'existe pas. Elle sert maintenant à la fois de page d'accueil personnelle et de page de visite d'un autre profil. L'ancienne `ProfilePage.vue` (stats seules, Phase 2) est supprimée — remplacée par ce contenu plus riche.
- Toutes les pages de contenu (`VoyagesListPage`, `MainPicturesPage`, `AdressesPage`, `DestinationsPage`, `AllPicturesView`/globe) acceptent désormais un prop `username`, l'utilisent pour charger les bonnes données, et n'affichent les boutons "Ajouter" que si `authStore.user?.username === username` (`isOwnProfile`) — visiter le profil de quelqu'un d'autre n'affiche plus jamais ses propres contrôles d'édition.
- Nouveau composable `useHomeRoute()` centralisant "où aller pour l'accueil" (profil si connecté, landing sinon) — remplace ~8 usages dispersés de `RouteName.HOME`.
- `RouteName.HOME` et `RouteName.PROFIL` supprimés, remplacés par `RouteName.USER_PROFILE`.

**Bugs trouvés pendant les tests, corrigés**

- **Redirection racine incorrecte au premier chargement** : la redirection de `/` vers `/u/:username` dépendait de `authStore.user`, qui n'est peuplé qu'après l'appel asynchrone `GET /api/auth/me`. Sur un chargement de page frais, ce round-trip n'est pas encore résolu au moment où le routeur évalue la redirection → un utilisateur connecté atterrissait quand même sur la landing publique (corrigé une fois pour la redirection racine, revenu ensuite sur `/admin` via `isAdmin` qui a le même problème).
- **Fix retenu** : `authStore` expose désormais `currentUsername` et une version de `isAdmin` qui retombent sur les claims du JWT (déjà présents : `username`, `isAdmin`) tant que `user` n'est pas encore peuplé. Sans risque : ce sont les mêmes claims que le backend fait déjà autorité dessus (JWT signé, `requireAdmin` les lit directement) — le repli ne fait qu'accélérer une décision d'affichage/redirection côté client, jamais un contrôle d'accès réel (qui reste serveur).
- Vérifié explicitement après coup : un compte non-admin avec un token valide continue d'être bloqué sur `/admin` (redirection `/acces-interdit`) — le repli JWT ne donne pas les droits admin à qui ne les a pas.
- **Pas de redirection après connexion réussie** (retour utilisateur) : `AuthModal.vue` fermait la modale après un login réussi mais ne naviguait jamais nulle part — en se connectant depuis `/bienvenue`, on y restait coincé (la landing n'a plus lieu d'être une fois connecté, mais rien ne le disait au routeur). Corrigé : après un login réussi, si la page courante est `LANDING`, on redirige vers `homeRoute()`. Testé avec un vrai login via le formulaire (pas juste une injection de token) : `/bienvenue` → connexion → `/u/:username`.
- **Pas de redirection après déconnexion** (retour utilisateur) : même défaut symétrique — `onLogout()` dans `AppNavDesktop.vue`/`AppNavMobile.vue` appelait `authStore.logout()` sans naviguer nulle part ; on restait sur la page courante (potentiellement `/admin` ou une page de contenu qui n'a plus lieu d'être visible). Corrigé : les deux `onLogout()` redirigent maintenant explicitement vers `RouteName.LANDING`. Testé via le flux réel (nav mobile Réglages → Se déconnecter) : `/u/:username` → déconnexion → `/bienvenue`, nav repassée en état anonyme.

---

## Header de profil (retour utilisateur, hors plan initial)

> ✅ **Implémentée et testée** (backend en curl ; frontend en Playwright : profil vu par son propriétaire, par un autre utilisateur connecté, et par un visiteur anonyme).

**Déclenchement** : retour direct de l'utilisateur — "des idées pour rendre la page profil plus sympa ? Le but c'est qu'elle soit publique, je dois pouvoir consulter le profil d'un autre utilisateur." La consultation publique existait déjà depuis la restructuration `/u/:username` ci-dessus ; le vrai manque était que `PublicProfile` exposait déjà `avatarUrl`/`bio` côté API sans que rien ne les affiche, et que la page ressemblait encore à la landing personnelle de Martin plutôt qu'à un profil générique.

**Ce qui a été fait**

- `HomeHero.vue` : ajout d'un avatar (image si `avatarUrl` est défini, sinon initiale du nom sur fond de couleur) au-dessus du titre.
- `HomeBio.vue` généralisée : affiche désormais `profile.bio` de n'importe quel utilisateur (texte + image de fond conservés comme habillage générique) au lieu du texte "J'ai créé ce site..." codé en dur et réservé à l'admin (`v-if="profile?.isAdmin"` supprimé). Ne s'affiche pas du tout si la bio est vide, plutôt que de montrer un bloc vide.
- `HomeFollowBar.vue` : ajout des compteurs voyages/adresses à côté des compteurs abonnés/abonnements existants, et d'un bouton "Modifier mon profil" (visible seulement sur son propre profil, `isOwnProfile`).
- Backend `GET /api/users/:username` : ajout de `voyageCount`/`addressCount`, calculés en réutilisant directement `visibilityScope()` (Phase 2/4) sur `voyages`/`addresses` plutôt qu'un comptage nouveau — un visiteur ne voit compter que ce qu'il a le droit de voir.
- Nouveau `PATCH /api/users/me` (`displayName?`, `bio?`, bio limitée à 500 caractères) + `ModalEditProfile.vue` (nom affiché + bio, compteur de caractères) + `useUpdateProfile.ts`.
- Migration ponctuelle idempotente (`seedAdminBio`, dans `initDb`) : reprend l'ancien texte codé en dur comme valeur initiale de `users.bio` pour l'admin historique, pour que son profil ne s'affiche pas vide après le passage à une bio par utilisateur.

**Bug trouvé et corrigé pendant les tests**

- `PATCH /api/users/me` utilisait `COALESCE($1, display_name)` pour ne modifier que les champs fournis — mais un champ _fourni vide_ (ex. "Nom affiché" laissé vide dans la modale, cas réel de l'admin dont `display_name` n'avait jamais été défini) et un champ _omis_ sont tous les deux représentés par la même valeur JS, donc `COALESCE` ne pouvait pas les distinguer : sauvegarder juste la bio écrasait aussi `display_name` avec une chaîne vide, cassant le repli `displayName ?? username` partout (titre du hero vide, avatar affichant "?"). Trouvé en testant le flux réel dans le navigateur (pas juste via curl), corrigé en construisant la requête `UPDATE` dynamiquement pour ne `SET` que les champs réellement présents dans le body, et en normalisant une valeur vide en `NULL` (repli explicite) plutôt qu'en la stockant telle quelle.
- Au passage, la limite de bio initialement choisie (280 caractères, façon Twitter) était plus courte que le texte historique de Martin lui-même (308 caractères) — remontée à 500 pour ne pas bloquer la sauvegarde d'un profil existant.
- **Bug préexistant découvert par l'utilisateur** ("j'ai du texte pré-écrit pour la bio mais rien affiché dans 'à propos'") : `ref="bioTextRef"` était posé directement sur `<BaseTypography>` (un composant `<script setup>`), pas sur un élément DOM. L'`IntersectionObserver` censé faire apparaître le texte au scroll n'observait donc jamais rien, et le texte restait bloqué à `opacity: 0` en permanence — ce bug existait déjà avec l'ancien texte codé en dur, juste jamais remarqué. Corrigé en déplaçant le `ref` sur un `<div>` natif englobant, et en observant via un `watch(bioTextRef, ...)` plutôt qu'un `onMounted` unique (la bio arrive de façon asynchrone avec le profil, donc le `div` sous `v-if="bio"` peut apparaître bien après le montage du composant).

### Avatar + photo de couverture (retour utilisateur direct)

> ✅ **Implémentée et testée** (curl : upload, re-upload avec suppression de l'ancien fichier sur R2, suppression ; Playwright : upload avatar + couverture depuis la page, retrait des deux, capture des états intermédiaires).

**Ce qui a été fait**

- Nouvelle colonne `users.cover_url` (même mécanique que `avatar_url`).
- Stockage réutilise Cloudflare R2 (déjà utilisé pour les photos de voyages) plutôt que GitHub/jsDelivr (utilisé pour adresses/lieux) — évite de créer un commit Git à chaque changement d'avatar, plus adapté à un fichier remplacé souvent. Chaque route (`backend/src/routes/users.ts`) a son propre client R2 et ses propres helpers d'upload/suppression, à l'image de ce que fait déjà `voyages.ts` — pas de lib partagée créée, cohérent avec la convention existante (chaque route gère son propre stockage).
- `PATCH /api/users/me/avatar` et `PATCH /api/users/me/cover` (multipart, un seul fichier) : recadrage carré serré 512×512 pour l'avatar (toujours affiché en cercle) ; pour la couverture, redimensionnement borné (1920×960 max, `fit: inside`) sans recadrage forcé — l'affichage se fait déjà en `background-size: cover` côté CSS, qui s'adapte à n'importe quel ratio de viewport. `DELETE` sur les deux routes pour revenir à l'état par défaut (initiale colorée / image de fond générique).
- Le fichier précédent est supprimé de R2 à chaque remplacement ou suppression (`deleteOwnedProfileImage`), avec un garde-fou : ne supprime que les URLs qui commencent par notre propre `R2_PUBLIC_URL`, jamais une URL externe arbitraire.
- `HomeHero.vue` : cliquer sur l'avatar (sur son propre profil) ouvre le sélecteur de fichier et uploade immédiatement, avec un badge caméra au survol et un badge "×" pour le retirer une fois défini. Un bouton "Modifier la couverture" (+ "Retirer la couverture" si une couverture personnalisée existe) apparaît en haut à droite de la bannière. Le fond par défaut (`BG_HomePage.jpg`) reste utilisé tant qu'aucune couverture n'est définie.

## Annuaire "Explorer" (retour utilisateur, hors plan initial)

> ✅ **Implémentée et testée** (curl : liste, recherche, aucun résultat ; Playwright : chargement de la page, recherche filtrant en direct, clic sur une carte menant au bon profil).

**Déclenchement** : retour direct — retirer "Destinations" du menu (jugé voué à disparaître à terme, laissé en place ailleurs sur le site pour l'instant) et le remplacer par une nouvelle section pour parcourir les autres profils. Nom choisi parmi les options proposées : **Explorer** (plutôt que "Communauté", jugé trop orienté "espace social entre gens qui se connaissent déjà" pour un annuaire/recherche). Scope du premier jet choisi explicitement : annuaire + recherche seulement, sans le fil "derniers albums/photos publiés" (remis à plus tard si le besoin se confirme).

**Ce qui a été fait**

- Nav desktop et mobile : entrée "Destinations" supprimée (route/page laissées intactes, juste retirées de la nav) ; nouvelle entrée "Explorer" à la même place, réservée aux utilisateurs connectés (même règle de visibilité que Photos/Adresses).
- Backend `GET /api/users` (public, pas de token requis — les profils sont déjà publics depuis la Phase 3) : liste paginée (`limit`/`offset`, 30 par page par défaut), recherche optionnelle `?q=` sur username/nom affiché (`ILIKE`), triée par date d'inscription décroissante sans recherche ou par username croissant avec recherche.
- Frontend : nouvelle route `/explorer` (globale, pas scopée à un profil), `ExplorePage.vue` (recherche avec debounce 300ms, grille de cartes, bouton "Charger plus"), `ExploreUserCard.vue`, `useExploreUsers.ts`, `usersService.search()`.

**Bug trouvé et corrigé pendant les tests**

- Après navigation vers `/explorer`, la page restait bloquée indéfiniment derrière l'overlay de chargement global. Le router (`router/index.ts`) appelle `loaderStore.show()` sur chaque navigation mais ne masque jamais lui-même le loader pour une navigation réussie — c'est à la page de destination d'appeler `loaderStore.hide()` une fois ses données chargées (pattern déjà suivi par `HomePage.vue`, `VoyageConsultPage.vue`, etc.). `ExplorePage.vue` avait été écrite sans ce `hide()`. Trouvé via une capture d'écran Playwright montrant le spinner au lieu du contenu (les vérifications de texte seules ne l'auraient pas révélé, car le contenu était bien présent dans le DOM sous l'overlay).
- Au passage, un compte de test orphelin (`userTest`, sans aucune donnée ni contenu associé) trouvé dans l'annuaire pendant la vérification manuelle — restait d'un test antérieur non nettoyé dans cette session, supprimé.

**Pas fait dans ce premier jet (scope explicitement réduit avec l'utilisateur)**

- Pas de fil "derniers albums/photos publiés tous utilisateurs confondus" — seulement l'annuaire + recherche.
- Suppression complète de la page/feature "Destinations" (route, composants, contenu sur le profil) — seulement retirée de la nav pour l'instant, à faire "à terme" selon les mots de l'utilisateur.

---

## Section "Mon compte" (retour utilisateur, hors plan initial)

> ✅ **Implémentée et testée** (curl : lecture/écriture email avec validation de format, non-fuite de l'email sur le profil public, changement de mot de passe testé en aller-retour complet sur le vrai compte admin — restauré et re-vérifié à la fin ; Playwright : édition d'email persistée après rechargement, ouverture de la modale de changement de mot de passe, section absente pour un visiteur non-propriétaire).

**Déclenchement** : retour direct — sur sa propre page de profil uniquement, pouvoir voir son email, son mot de passe (masqué) avec un bouton pour le changer, et son nom d'utilisateur.

**Ce qui a été fait**

- Nouvelle carte `HomeAccountInfo.vue` sur `HomePage.vue`, affichée uniquement si `isOwnProfile` (jamais pour un visiteur, même connecté) : nom d'utilisateur (lecture seule — le changer aurait des implications larges sur les URLs `/u/:username` déjà partagées, hors scope), email (édition en ligne avec crayon), mot de passe toujours affiché comme `••••••••` (jamais la vraie valeur, qui n'est de toute façon récupérable nulle part — seul son hash est stocké) avec un bouton "Changer le mot de passe".
- Backend : `GET /api/users/me/account` (username + email, jamais exposé par la route publique `GET /api/users/:username`), `PATCH /api/users/me` étendu pour accepter `email` (même mécanique que displayName/bio : valeur vide envoyée explicitement = repli sur NULL), `PATCH /api/auth/password` (vérifie l'ancien mot de passe par bcrypt avant d'accepter le nouveau, même contrainte de longueur minimale que l'inscription).
- Nouveau `ModalChangePassword.vue` (mot de passe actuel, nouveau, confirmation — validée côté client avant l'appel réseau) et `useChangePassword.ts`.
- La colonne `users.email` existait déjà dans le schéma depuis la Phase 1 (`UNIQUE`) mais n'était jamais collectée nulle part (ni à l'inscription, ni ailleurs) — cette section est donc le tout premier endroit où un utilisateur peut réellement la renseigner.

**Bugs trouvés** : aucun — testé du premier coup, y compris le cas limite (email dupliqué → 409, format invalide → 400, mauvais mot de passe actuel → 401).

---

## États vides sur profil neuf (retour utilisateur, hors plan initial)

> ✅ **Implémentée et testée** (Playwright : compte fraîchement créé sans aucun contenu, vérifié sur les 5 pages concernées, à la fois vu par son propriétaire — avec CTA — et par un visiteur — sans CTA).

**Déclenchement** : retour direct après création d'un profil de test sans photo/album — plusieurs pages n'avaient aucune gestion du cas "0 contenu" (bloc vide, carrousel cassé, ou pire).

**Ce qui a été fait**

- Nouveau composant partagé `src/components/app/EmptyState.vue` (icône, titre, sous-titre optionnel, bouton CTA optionnel) réutilisé sur les 5 pages ci-dessous plutôt que dupliqué.
- **Page profil** (`HomeVoyages`, `HomeCarousel`, `HomeAdresses`) : chacune affichait un bloc vide/cassé à 0 contenu (carrousel de photos divisant par la longueur d'un tableau vide, section voyages sans message). Remplacé par `EmptyState`, avec CTA ("Créer un voyage" / "Ajouter une adresse") uniquement si `isOwnProfile` — un visiteur voit juste "aucun contenu pour l'instant", jamais de bouton pour agir sur le profil de quelqu'un d'autre. `HomeAdresses` réutilise `profile.addressCount` déjà chargé plutôt que de refaire un appel.
- **`MainPicturesPage` (Photos à la une)** : aucune gestion du vide auparavant (grille masonry silencieusement vide). Ajout d'un état de chargement local pour ne pas afficher le message avant la fin du fetch.
- **`VoyagesListPage`** : avait déjà un état vide, mais avec un message trompeur ("aucun voyage ne correspond aux critères de recherche... essayez de changer vos filtres") même quand le compte n'a tout simplement aucun voyage. Distingue maintenant "aucun voyage du tout" (nouveau message + CTA) de "filtres ne matchent rien" (message existant conservé).
- **`AdressesPage`** : cas le plus cassé — `initializeMap()` ne s'exécute jamais si `displayedAdresses.length === 0`, donc la carte Leaflet ne s'initialisait même pas (zone blanche). Overlay `EmptyState` centré par-dessus + bouton persistant "Ajouter une adresse" toujours visible (pas seulement dans l'état vide), à l'image du bouton "Ajouter un voyage" déjà présent sur `VoyagesListPage`.
- **Globe (`PhotoGlobeCesium`)** : le globe 3D se chargeait toujours mais sans aucun point, avec un panneau d'instructions ("cliquez sur un point rouge") absurde s'il n'y a aucun point. Remplacé par un `EmptyState` centré par-dessus le globe quand `photosLoaded && !photos.length`.

**Découverte pendant l'implémentation, corrigée au passage** : `ModalAddAdresse.vue` (le formulaire d'ajout d'adresse) n'était monté nulle part dans l'application — le seul composant qui l'ouvrait (`AdressesActionBar.vue`) n'était lui-même importé par aucune page. **Il n'existait donc aucun moyen d'ajouter une adresse depuis l'interface**, uniquement via l'API directement. Corrigé en ouvrant `ModalAddAdresse` directement depuis `AdressesPage.vue` (bouton persistant) et depuis `HomeAdresses.vue` (CTA de l'état vide) — `AdressesActionBar.vue` reste non utilisé, pas retouché.

**Bug trouvé et corrigé pendant les tests** : le bouton "Ajouter une adresse" placé en haut à gauche de la carte se superposait avec le panneau de filtres desktop (`.adresses-filters-overlay`, largeur 280px) et interceptait tous les clics — bouton visuellement présent mais totalement inaccessible à la souris. Trouvé via un timeout Playwright explicite ("element intercepts pointer events"), pas juste une vérification de texte. Corrigé en déplaçant le bouton à droite, sous les boutons existants de la carte (recentrer/localiser), avec une position dédiée en bas à droite sur mobile.

---

## Checklist de complétion de profil + centres d'intérêt (retour utilisateur, hors plan initial)

> ✅ **Implémentée et testée** (curl : lecture/écriture/validation des centres d'intérêt, non-fuite hors du champ prévu, présence dans l'annuaire Explorer ; Playwright : compte neuf → 0/5 → remplissage pseudo/bio/intérêts via la modale → 3/5 → upload avatar en déclenchant réellement le sélecteur de fichier natif (pas juste `setInputFiles` direct) → 4/5 → fermeture de la checklist → persistance de la fermeture après rechargement de page).

**Déclenchement** : retour direct, sur le modèle d'Instagram — inciter à compléter son profil (pseudo, avatar, couverture, bio, centres d'intérêt) après création de compte. Décision produit tranchée avec l'utilisateur : **checklist non bloquante et masquable** plutôt qu'un assistant multi-étapes qui empêche de continuer — cohérent avec le reste de l'app, qui n'impose aucun parcours forcé. Pour les centres d'intérêt, liste fermée d'une vingtaine de genres photo choisis par mes soins plutôt que des tags libres (évite le bruit/spam dans un premier temps, quitte à ouvrir plus tard).

**Ce qui a été fait**

- Nouvelle colonne `users.interests` (JSON `TEXT`, même mécanique que `locations`/`participants` sur les voyages) + liste canonique des 20 valeurs valides dans `backend/src/lib/interests.ts` (voyage, portrait, paysage, architecture, rue, macro, animalière, astro, culinaire, nuit, sous-marine, montagne, urbaine, plage, noir et blanc, drone, événementiel, minimaliste, mode, nature). Côté frontend, `src/constants/photographyInterests.ts` porte les libellés/icônes affichés, avec les mêmes clés `value`.
- `PATCH /api/users/me` étendu pour accepter `interests?: string[]` — validé contre la liste canonique (400 si valeur inconnue), dédupliqué.
- `GET /api/users/:username` (profil public) et `GET /api/users` (annuaire Explorer) renvoient désormais `interests` — les centres d'intérêt sont une info publique du profil, pas une donnée privée comme l'email.
- `ModalEditProfile.vue` étendu avec une sélection de puces (chips) pour les centres d'intérêt, à côté du nom affiché et de la bio déjà présents.
- Nouveau `HomeInterests.vue` : affiche les centres d'intérêt en puces sur la page profil, visible par n'importe quel visiteur (comme la bio), pas seulement le propriétaire.
- `ExploreUserCard.vue` : affiche jusqu'à 3 centres d'intérêt par carte (+N si plus), pour repérer un profil par affinité en parcourant l'annuaire.
- Nouveau `HomeProfileCompletion.vue` : carte "Complétez votre profil" (visible seulement `isOwnProfile`, jamais pour un visiteur), 6 étapes (pseudo/avatar/couverture/bio/intérêts/**album**) calculées à partir des champs déjà présents sur `profile`, barre de progression, bouton "Fermer" qui masque la carte via `localStorage` (clé par username) — ne réapparaît pas tant qu'elle n'est pas complète à 100 % et non masquée. Les items "Ajouter une photo de profil/couverture" déclenchent directement le sélecteur de fichier de `HomeHero.vue` (exposé via `defineExpose`) plutôt que de simplement faire défiler la page jusqu'à lui — un clic suffit, pas besoin de comprendre où cliquer ensuite.

**Bugs trouvés** : aucun — testé du premier coup, y compris la vérification qu'un clic sur "Ajouter" pour l'avatar déclenche bien un vrai sélecteur de fichier natif (pas juste une simulation d'upload).

**Retour utilisateur, ajouté après coup** : 6ème étape "Ajoutez un album" (`done: profile.voyageCount > 0`), ouvre `ModalAddVoyage` via un nouvel emit `add-album`. En la câblant, découverte d'un gap préexistant (pas nouveau, présent depuis l'ajout de la modale) : la modale d'ajout d'album ne connaît pas `HomePage.vue` et ne rafraîchissait rien après création — seule `VoyagesListPage.vue` écoutait déjà l'event bus `TRIGGER_SEARCH_VOYAGES` émis par `useCreateVoyage`. Sans ça, cocher "Ajoutez un album" depuis le profil n'aurait mis à jour ni la liste d'albums affichée ni le compteur, en contradiction avec le but même de la checklist (retour visuel immédiat). Corrigé en abonnant aussi `HomePage.vue` à cet event pour recharger `allVoyages` et `profile.voyageCount`. Testé en Playwright de bout en bout (remplissage réel du formulaire `ModalAddVoyage`, pas d'appel API direct) : la checklist passe de 0/6 à 1/6 et le compteur "1 album" apparaît sans rechargement de page.

---

## Photo de bio configurable + recadrage en direct à l'upload

> ✅ **Implémentée et testée** (Playwright bout en bout : upload d'une vraie image via le sélecteur de fichier natif, déplacement du cadre de recadrage à la souris, confirmation, vérification que l'URL affichée est bien celle du fichier recadré envoyé sur R2 ; suppression testée séparément avec retour au placeholder gris ; visite anonyme testée pour confirmer qu'aucun bloc vide ne s'affiche chez un visiteur si le propriétaire n'a pas encore mis de photo).

**Déclenchement** : la bannière sous la bio était jusqu'ici une image fixe codée en dur (`mainPage.webp`, identique pour tout le monde) — même défaut de conception que l'ancien fallback de couverture. Retour utilisateur : la rendre propre à chaque profil, avec un contrôle sur le cadrage plutôt qu'un simple centrage automatique.

**Ce qui a été fait**

- **Backend** : nouvelle colonne `users.bio_photo_url` (même mécanique que `avatar_url`/`cover_url`), routes `PATCH/DELETE /api/users/me/bio-photo` (`backend/src/routes/users.ts` : `uploadBioPhoto`/`removeBioPhoto`, réutilisent `uploadProfileImageToR2`/`deleteOwnedProfileImage` déjà en place). Stockage R2 sous `photos/bio-photos/{userId}/...webp`, `sharp(...).resize(1600, 600, { fit: 'inside' })` — pas de recadrage serveur destructif puisque le fichier arrive déjà recadré au bon ratio depuis le client.
- **Recadrage en direct** : nouveau composant réutilisable `src/components/app/ModalCropImage.vue`, basé sur `vue-advanced-cropper` (nouvelle dépendance, Vue3 natif) — reçoit un `File` + un `aspectRatio` en props, affiche un cadre fixe à ce ratio par-dessus l'image sélectionnée (déplacement/zoom à la souris), exporte le résultat en `Blob` via `onCropped`. Le ratio choisi pour la photo de bio est `8/3` (~2.67:1), calé sur la hauteur fixe de la bannière (480px) à une largeur desktop courante (~1280px) — un choix de référence, comme les photos de couverture Facebook/Instagram : `object-fit: cover` en CSS continue de gérer les écarts sur les largeurs d'écran très différentes.
- **`HomeBio.vue`** : remplace l'`<img>` fixe par `bioPhotoUrl` (prop venant de `profile`), contrôles "Modifier la photo"/"Retirer la photo" visibles seulement `isOwnProfile` (même position que les boutons de couverture du Hero), sélection de fichier → ouverture de `ModalCropImage` → upload du blob recadré. Pas de photo + visiteur externe : rien ne s'affiche (pas de bloc vide imposé). Pas de photo + propriétaire : placeholder gris (`.full-width-img--empty`, même traitement que le fix de couverture ci-dessous) avec le bouton pour en ajouter une.
- **Contrainte assumée, pas un bug** : la section entière (texte + photo) reste conditionnée à l'existence d'une bio (`v-if="bio"` sur le conteneur racine, inchangé) — un compte qui n'a pas encore rédigé sa bio ne peut donc pas ajouter sa photo avant. Cohérent avec le nom "photo sous la bio", à revoir seulement si demandé séparément.

**Retour utilisateur, étendu à la couverture principale** : même recadrage en direct pour la photo de couverture en haut du profil (`HomeHero.vue`). `ModalCropImage.vue` est réutilisé tel quel (déjà généralisé via ses props `file`/`aspectRatio`/`onCropped`) avec un ratio `1920/960` — repris directement de la taille de redimensionnement serveur déjà en place pour les couvertures, pour que le cadre du cropper corresponde à la forme réellement conservée après upload. `usersService.uploadCover`/`useProfileMedia.uploadCover` acceptent maintenant un `Blob` (le résultat du cropper) plutôt qu'un `File` uniquement. Testé en Playwright bout en bout : sélection de fichier → cropper affiché → confirmation → `background-image` du hero mis à jour avec l'URL R2 du fichier recadré.

**Bug trouvé après coup par l'utilisateur, corrigé** : le crop de la couverture ne correspondait pas à ce qui s'affichait ensuite (image plus zoomée, mauvaise partie visible). Cause : `.hero-parallax` utilisait `background-attachment: fixed` pour un effet parallax au scroll — avec un attachement fixe, `background-size: cover` se calcule par rapport au **viewport**, pas par rapport à la boîte de 70vh, et la portion visible se décale en plus à chaque scroll (aucun cadrage fixe possible par nature). Diagnostiqué avec l'utilisateur, qui a choisi de sacrifier l'effet parallax pour un rendu fidèle au recadrage : `background-attachment: fixed` retiré. `background-size: cover`/`background-position: center` se calculent maintenant sur la boîte réelle (comme la photo de bio avec `object-fit: cover`), donc le cadre du cropper correspond exactement à ce qui s'affiche, à tout moment du scroll. Vérifié via `getComputedStyle` (`background-attachment: scroll` désormais) et capture d'écran de la bannière rendue.

**Deuxième bug trouvé après coup, corrigé** : même après le retrait du parallax, le crop restait imprécis ("je vois pas les bords qui étaient sélectionnés") — cause distincte : `.hero-parallax` gardait `height: 70vh`, donc le ratio réel de la boîte (largeur / 70vh) varie selon la fenêtre du navigateur et ne correspond quasiment jamais exactement au ratio fixe du cropper (2:1) ; `background-size: cover` recadre alors une deuxième fois pour combler l'écart, au-delà de la sélection faite à l'upload. Root cause différente du bug précédent (celui-ci existait déjà même sans parallax). Question posée à l'utilisateur entre deux approches (banière à ratio fixe vs. garder 70vh avec `background-size: contain` et bandes de couleur) — a choisi la bannière à ratio fixe. `height: 70vh` remplacé par `aspect-ratio: 2 / 1` (identique au ratio du cropper, `COVER_ASPECT_RATIO` dans `HomeHero.vue`) : la hauteur de la bannière est désormais dérivée de sa largeur plutôt que du viewport, donc son ratio réel est TOUJOURS 2:1, quel que soit l'écran — `cover` n'a plus jamais besoin de recadrer davantage. Contrepartie assumée : la bannière n'a plus une hauteur pilotée par la fenêtre (plus courte sur mobile, plus haute sur très grand écran, au lieu d'un 70vh constant). Vérifié en mesurant le ratio réel de la boîte sur 3 tailles d'écran très différentes (1280×900, 1920×1000, 390×844 mobile) : exactement 2.000 dans les trois cas.

---

## Liens Email/Mapstr/Instagram déplacés de la navbar vers le footer

> ✅ **Fait et testé** (Playwright sur 3 largeurs : desktop large, desktop réduit avec sheet "Réglages", mobile — comptage réel des liens `href` présents à chaque endroit, pas juste une capture d'écran).

**Retour utilisateur** : ces 3 liens (icônes mail/Mapstr/Instagram) polluaient la navbar desktop — déplacés dans `AppFooter.vue`, à côté du logo.

**Contrainte découverte en creusant, gérée sans qu'on me le demande** : `AppFooter.vue` ne s'affiche jamais sur mobile (`AppFooter v-if="!mobile"` dans `AppLayoutDefault.vue`) — les y déplacer purement et simplement aurait rendu ces liens totalement inaccessibles sur mobile. Retiré uniquement de `AppNavDesktop.vue` (la rangée d'icônes du haut ET la liste du bottom-sheet "Réglages", qui dupliquait déjà les mêmes liens) ; `AppNavMobile.vue` garde sa propre copie dans son bottom-sheet "Réglages", seul endroit où ces liens restent joignables sur mobile.

## Fix : couverture de profil qui retombait sur la photo personnelle de l'admin

> ✅ **Corrigé et testé** (Playwright avec un compte neuf : capture d'écran + inspection des styles calculés confirmant le fond gris et l'absence de `background-image`).

**Retour utilisateur** : sur un compte différent de l'admin, cliquer "Retirer la couverture" faisait réapparaître le fond `BG_HomePage.jpg` — la photo personnelle de Martin, codée en dur comme fallback CSS dans `HomeHero.vue` (`coverUrl || defaultBg`). En creusant : ce fallback s'appliquait en réalité à **tout** utilisateur sans couverture personnalisée, pas seulement après un clic sur "Retirer" — un nouveau compte qui n'a jamais uploadé de couverture voyait déjà la photo de Martin par défaut, vestige de l'époque mono-utilisateur.

**Correctif** : `HomeHero.vue` n'applique plus `defaultBg` du tout — sans `coverUrl`, le bandeau affiche un simple fond gris neutre (`background-color: #9e9e9e` sur une classe `.hero-parallax--empty`), pour tous les comptes. L'import de l'asset `BG_HomePage.jpg` a été retiré du composant.

**Décision produit tranchée avec l'utilisateur** : plutôt que de migrer la photo de Martin en `cover_url` pour préserver l'apparence de son profil (option proposée, backfill R2 + DB sur le modèle de `seedAdminBio()`), il a choisi de laisser aussi son propre profil passer au fond gris par défaut tant qu'il n'upload pas une couverture volontairement — traitement identique pour tous les comptes, sans cas spécial pour l'admin.

---

## Renommage "Voyage" → "Album" + tags de contenu (retour utilisateur, hors plan initial)

> ✅ **Implémentée et testée** (curl : création/édition d'album avec tags, validation contre la liste canonique, isolation ; Playwright : libellés dans la nav et sur toutes les pages concernées, modales d'ajout/édition, filtrage par tag vérifié en comptant réellement le nombre de cartes affichées avant/après — pas juste la présence de texte).

**Déclenchement** : retour direct — l'app n'est plus centrée sur le voyage uniquement, "album" est un terme plus général. Chaque album doit pouvoir porter un ou plusieurs tags issus des centres d'intérêt photo, filtrables sur la page Albums.

**Décision de scope tranchée avec l'utilisateur avant de commencer** : renommage limité aux libellés visibles et aux URLs (`/u/:username/albums`, `/album/:folder`) — le code interne (table `voyages`, routes `/api/voyages`, interfaces `IVoyage`, chemins de stockage R2 `photos/voyages/...`) reste inchangé, pour ne courir aucun risque de migration sur les 49 albums/446 adresses déjà en prod. Un renommage complet aurait touché ~30 fichiers de plus pour zéro différence visible.

**Ce qui a été fait**

- **Tags** : nouvelle colonne `voyages.tags` (JSON, même mécanique que `interests` sur `users` — réutilise directement `sanitizeInterests()` de `backend/src/lib/interests.ts`, aucune nouvelle liste ni validation dupliquée). Sélecteur de tags (puces, même composant visuel que les centres d'intérêt du profil) dans `ModalAddVoyage.vue` et `ModalEditVoyage.vue`. Affichage des tags sur `VoyageCard.vue`.
- **Filtre par tag** sur la page Albums (`VoyagesListSideFilter.vue`, `filterVoyagesStore.ts`, `IvoyageFilter.ts`) : un album correspond s'il a **au moins un** des tags sélectionnés (logique différente du filtre participants, qui exige la présence de **tous** les participants sélectionnés — plus adapté à une recherche exploratoire par affinité qu'à une intersection stricte).
- **Renommage texte + URLs** : nav ("Voyages" → "Albums"), page liste ("Mes Voyages" → "Mes Albums", bouton "Ajouter un album", texte du fil d'Ariane typewriter), page détail ("Retourner à la liste des albums", "Modifier les informations de l'album"), modales (titres, placeholders, texte du type "Voyage" → "Album" dans le sélecteur Type — la valeur interne `'voyage'` ne change pas), messages toast de création/modification/suppression, page profil (compteur "album(s)", sections vides, cartes menu). URLs : `/u/:username/voyages` → `/u/:username/albums`, `/voyage/:folder` → `/album/:folder`.
- **Volontairement non renommé**, décision produit distincte du scope technique : le tagline "Photos de voyage" (hero du profil, page Photos à la une) et la copie marketing de la landing page ("Cartographiez vos voyages...") — ce sont des textes de positionnement/branding généraux, pas le nom de l'entité "album" elle-même ; à revoir séparément si l'utilisateur veut aussi généraliser le discours de la page d'accueil.

**Bugs trouvés et corrigés pendant les tests**

- **Le bouton "Appliquer" du filtre n'apparaissait jamais après avoir sélectionné un tag.** Cause : `tempVoyageListFilter` est initialisé par un spread superficiel (`{ ...defaultVoyageListFilter }`) d'un objet local — un spread superficiel copie la RÉFÉRENCE du tableau `tags: []`, pas une copie indépendante. `toggleTagFilter` mutait ce tableau en place (`.push()`/`.splice()`), ce qui modifiait donc AUSSI `defaultVoyageListFilter.tags` (la même référence) — et `hasPendingChanges` compare `temp` à `voyageListFilter.value ?? defaultVoyageListFilter` : les deux tableaux étant devenus le même objet muté, la comparaison ne détectait jamais de changement. Corrigé en réassignant un nouveau tableau (`tempVoyageListFilter.value.tags = [...]`) plutôt qu'en mutant en place — le pattern déjà utilisé par `removeParticipant` sur ce même fichier, qui échappait au bug pour cette raison. Trouvé en comptant réellement le nombre de cartes affichées avant/après filtrage (50 → 1), pas en vérifiant juste la présence d'un texte à l'écran.
- **Bug préexistant apparenté, découvert en investiguant celui du dessus** : `ModalEditVoyage.vue` initialisait `form.value.tags/locations/participants` directement sur les tableaux de la prop `voyage` reçue (pas de copie) — `removeLocation`/`removeParticipant` (déjà présents, pas de mon fait) mutent ces tableaux en place via `.splice()`, ce qui modifiait donc l'objet voyage original affiché en arrière-plan avant même de cliquer "Confirmer" (un "Annuler" n'annulait pas vraiment la suppression d'un lieu/participant). Corrigé au passage avec le même correctif (copie par spread à l'initialisation) sur les trois champs, par cohérence.
- **Retour utilisateur direct, après coup** : sur un compte neuf sans aucun album, les filtres de la page Albums (lieux/pays/années/participants) affichaient les données d'un AUTRE utilisateur (l'admin). Cause : `VoyagesListSideFilter.vue` appelait `GET /api/voyages` sans le paramètre `?username=` pour construire ses options de filtre — sans ce paramètre, l'API renvoie tous les voyages publics de **tous** les utilisateurs (comportement voulu ailleurs, pour l'annuaire par exemple, mais pas ici). Corrigé en ajoutant une prop `username` au composant (obligatoire, pour qu'aucun point d'appel ne puisse l'oublier) et en la passant depuis les deux endroits où il est instancié : la colonne desktop inline dans `VoyagesListPage.vue`, et l'instance mobile générique pilotée par `meta.sidebar` + `globalStore.sidebarProps` (mécanisme déjà utilisé par `AdressesSideFilter`, mais pas encore branché ici). Testé avec un compte neuf : les menus déroulants Pays/Participants affichent maintenant "Aucune donnée disponible" au lieu des données d'un autre profil.

---

## Dividers entre sections du profil (sous les stats, au-dessus des photos à la une)

> ✅ **Fait et testé** (Playwright, capture d'écran du profil public de starki).

Reprend le pattern déjà utilisé par `HomeAdresses.vue`/`HomeDestinations.vue` (`v-divider color="primary" thickness="2"`, avec un avatar-icône centré dans le trait). Deux ajouts :

- `HomePage.vue` : un `v-divider` (sans icône) juste après `HomeFollowBar` (la barre de stats albums/adresses/abonnés/abonnements), gardé `v-if="profile"` pour ne pas s'afficher pendant le chargement.
- `HomeCarousel.vue` : un `v-divider` avec un avatar-icône caméra (`mdiCamera`), tout en haut du composant, avant le titre "Photos à la une :" — suit le même pattern interne que les autres sections plutôt que d'être géré depuis `HomePage.vue`, pour rester avec le composant quel que soit ce qui le précède dans le DOM.

**Limite connue, pas corrigée** : sur le profil d'un visiteur (pas `isOwnProfile`), `HomeProfileCompletion`/`HomeAccountInfo` ne s'affichent pas entre les deux — les deux dividers se retrouvent alors juste l'un au-dessus de l'autre (visible sur la capture de test, profil public de starki). Cosmétique mineur, pas demandé à corriger.

---

## Refonte visuelle de la barre de stats + déplacement du bouton "Modifier mon profil"

> ✅ **Fait et testé** (Playwright : capture du profil possédé en clair/sombre/mobile, comptage du nombre de boutons "Modifier mon profil" sur la page).

**Retour utilisateur** : la barre de stats (`HomeFollowBar.vue`) était un simple alignement de texte brut, jugée "pas belle" ; le bouton "Modifier mon profil" devait être déplacé ailleurs.

**Ce qui a été fait**

- `HomeFollowBar.vue` refondu en carte (`v-card variant="tonal" color="primary"`, s'adapte automatiquement au thème clair/sombre) : chaque stat devient un bloc icône + gros chiffre + libellé en majuscules, séparés par des `v-divider` verticaux. Icônes choisies pour rester cohérentes avec la nav existante : `mdiPanoramaVariantOutline` (albums), `mdiSilverwareForkKnife` (adresses), `mdiAccountGroup` (abonnés), `mdiAccountArrowRightOutline` (abonnements). Les boutons follow/amitié restent dans ce composant (non concernés par la demande), affichés sous la carte.
- Bouton "Modifier mon profil" retiré de `HomeFollowBar.vue` (prop `showEditProfileButton` et emit `edit-profile` supprimés) et déplacé dans `HomeHero.vue`, directement sous le nom affiché dans le cadre blanc — regroupe visuellement toutes les actions d'édition du profil (avatar au clic, couverture en haut à droite, identité/bio ici) plutôt que noyé au milieu des chiffres de stats. Stylé en blanc (`color`/`border-color: white !important`) pour rester lisible sur la bannière.
- `HomePage.vue` : le câblage `@edit-profile="onEditProfile"` déplacé de `HomeFollowBar` vers `HomeHero`.

---

## Couverture de la page Albums : configurable, croppable, sans parallax (comme le profil)

> ✅ **Implémentée et testée** (Playwright bout en bout : placeholder gris avant upload, upload+crop réel, `background-attachment` vérifié non-fixe, ratio de la boîte mesuré à 2.000, persistance après reload de page, suppression testée avec nettoyage R2 confirmé vide).

**Déclenchement** : même défaut que corrigé précédemment sur le profil — `VoyagesListPage.vue` (page "Albums") avait une bannière avec une image codée en dur (`voyagePage.webp`, identique pour tous les utilisateurs) et `background-attachment: fixed` (parallax). Demande explicite : la rendre "iso" à la couverture du profil — même mécanique (uploadable, recadrable, sans défilement parallax), propre à chaque utilisateur.

**Ce qui a été fait**

- **Backend** : nouvelle colonne `users.albums_cover_url`, routes `PATCH/DELETE /api/users/me/albums-cover` (`uploadAlbumsCover`/`removeAlbumsCover` dans `backend/src/routes/users.ts`, réutilisent `uploadProfileImageToR2`/`deleteOwnedProfileImage` déjà en place). Stockage R2 sous `photos/albums-covers/{userId}/...webp`, même redimensionnement que la couverture du profil (`resize(1920, 960, { fit: 'inside' })`).
- **Frontend** : `VoyagesListPage.vue` récupère désormais le profil (`usersService.getByUsername`) pour lire `albumsCoverUrl`, remplace l'image codée en dur par ce champ, avec les mêmes boutons "Modifier la couverture"/"Retirer la couverture" que `HomeHero.vue` (visibles seulement `isOwnProfile`), le même flux de recadrage via `ModalCropImage.vue` (ratio `1920/960`, composant déjà généralisé, réutilisé tel quel une troisième fois après couverture de profil et photo de bio), et un placeholder gris (`.hero-parallax--empty`) quand rien n'est défini.
- **Même correctif anti-parallax que sur le profil** : `background-attachment: fixed` retiré, `height: 70vh` remplacé par `aspect-ratio: 2 / 1` (identique au ratio du cropper) — la boîte a toujours un ratio réel de 2:1 quel que soit l'écran, donc `background-size: cover` ne recadre jamais au-delà de la sélection faite à l'upload. Vérifié directement (pas supposé) : ratio mesuré à 2.000 sur la boîte rendue.
- **Indépendant de la couverture du profil** : couverture propre à la page Albums (son propre champ/upload/suppression), pas un simple affichage en lecture seule de `profile.coverUrl` — cohérent avec "modifiable cropable" explicitement demandé pour cet endroit précis.

**Retour utilisateur, ajusté après coup** : bannière jugée trop haute. Ratio changé de `2/1` à `3/1` (moins de hauteur pour une même largeur) — cohérence maintenue à trois niveaux en même temps : `ALBUMS_COVER_ASPECT_RATIO` dans `VoyagesListPage.vue` (cropper), `aspect-ratio: 3/1` en CSS (`.hero-parallax`), et la cible de redimensionnement serveur (`uploadProfileImageToR2`, kind `'albums-covers'` désormais séparé de `'covers'` : `resize(1920, 640)` au lieu de `resize(1920, 960)`). Les trois doivent rester alignés pour que le crop corresponde à l'affichage — c'est le même principe que le fix précédent, donc tout changement futur de ce ratio doit toucher ces trois endroits ensemble.

---

## Bouton "retour en haut" : anneau de progression de scroll

> ✅ **Fait et testé** (Playwright : ratio de la couverture Albums vérifié à 3.000 après l'ajustement, `stroke-dashoffset` de l'anneau mesuré à 3 positions de scroll différentes — haut/milieu/bas — et clic sur le bouton vérifié en mesurant le `scrollTop` réel après l'animation).

**Retour utilisateur** : un anneau circulaire autour du bouton "remonter en haut", qui se remplit en descendant dans la page et se vide en remontant.

**Ce qui a été fait**

- Nouveau composant réutilisable `src/components/app/ScrollToTopButton.vue` : un SVG (cercle de fond + cercle de progression, `stroke-dasharray`/`stroke-dashoffset` pilotés par la position de scroll de `#main`) superposé au bouton `v-btn` existant (`mdiChevronUp`). Écoute le scroll de `#main` (le conteneur scrollable de l'app, pas `window`), calcule `progress = scrollTop / (scrollHeight - clientHeight)` borné à [0, 1].
- **Déduplication à l'occasion** : le bouton "retour en haut" était dupliqué à l'identique (markup + fonction `scrollToTop` + CSS) dans 5 pages (`HomePage.vue`, `VoyagesListPage.vue`, `MainPicturesPage.vue`, `VoyageConsultPage.vue`, `DestinationsPage.vue`) — remplacé partout par `<ScrollToTopButton />`. Sur `HomePage.vue` et `VoyageConsultPage.vue`, la fonction locale `scrollToTop()` est conservée (appelée aussi ailleurs dans leur code, pas seulement par le bouton) ; supprimée dans les 3 autres où elle ne servait qu'au bouton. `AdressesPage.vue` avait une classe CSS `.scroll-to-top` orpheline (aucun bouton ne l'utilisait déjà) — laissée telle quelle, hors scope.

**Note découverte en testant, sans lien avec ce changement** : sur la page Albums, un fait défiler jusqu'en bas déclenche parfois une réapparition brève de l'overlay de chargement plein écran (`AppLoader.vue`, z-index 9999, au-dessus du bouton) — comportement préexistant, indépendant de ce composant (`ScrollToTopButton.vue` ne touche pas `loaderStore`), non corrigé ici (hors scope).

---

## Refonte "Ajouter un album" + suppression de Destinations + refonte de "pays"

> ✅ **Implémentée et testée** (recherche préalable via 4 agents d'exploration en parallèle avant tout code, puis plan écrit et validé avec l'utilisateur avant implémentation ; Playwright bout en bout : création d'un album complet — pays en select, lieux via combobox sans virgule, une seule plage de dates avec picker, résumé obligatoire testé vide puis rempli —, vérification de l'URL générée, édition de l'album via la modal allégée, page Albums, page Destinations confirmée inaccessible, API `/api/lieux` confirmée intacte).

**Déclenchement** : retour direct sur le formulaire d'ajout d'album, jugé "mal fait" — trop de champs bruts, un champ "nom du folder" exposé à l'utilisateur alors que c'est une clé technique, un champ participants dont l'utilité n'est plus voulue, des dates en texte libre sans validation, des lieux à saisir avec des virgules. En creusant l'idée d'un select pour le champ Pays, découverte que la table `pays` existante était en réalité le contenu éditorial de la page Destinations (histoire/culture/intérêts écrits à la main pour 6 pays) — décision de supprimer Destinations entièrement et reconstruire `pays` comme une vraie table de référence.

**Décisions actées avant codage** (via question de clarification) : l'édition reste une modal (allégée, mêmes composants que la page d'ajout, pas de duplication) ; l'id invisible = slug du titre + suffixe aléatoire, généré côté serveur ; nouvelle table `pays` séparée de l'ancienne, dédiée à l'autocomplete.

### Suppression de Destinations

- Supprimés : `src/views/destinationsPage/` (dossier entier, 10 fichiers), `src/services/paysService.ts` et `src/interfaces/IPays.ts` (anciens, remplacés par une version minimale ci-dessous), `src/views/homePage/components/HomeDestinations.vue` (déjà orphelin, aucun import nulle part), `backend/src/routes/pays.ts` (ancien, remplacé).
- Nettoyage des références : route + nom de route retirés (`router/index.ts`, `RouteName.ts`), entrée "Destinations de voyage" retirée de `HomeMenuCards.vue`, les 5 routes `/api/pays*` d'écriture retirées de `server.ts`, `paysCount`/`pays` retirés de `backend/src/routes/stats.ts` et `IStats` (calculés mais jamais affichés dans `AdminDashboardPage.vue`).
- **Conservé intact** : la table `lieux` et toute la fonctionnalité indépendante "lier une photo à un lieu" sur la page d'un album (`ModalAddInfoLieu`/`ModalModifyInfoLieu`/`ModalDeleteInfoLieu`/`ModalConsultLieux`, `backend/src/routes/lieux.ts`, `photos.linked_lieu_id`) — confirmé non lié à Destinations malgré le nom proche, activement utilisé ailleurs. Vérifié après coup : `GET /api/lieux` toujours fonctionnel.
- **Sauvegarde de précaution** avant suppression : contenu des 6 lignes `pays` existantes (Espagne, France, Grèce, Italie, Maroc, Portugal — histoire/culture/intérêts écrits à la main) exporté dans un fichier hors DB, au cas où ce texte serait réutilisable plus tard.

### Refonte de `pays`

- Nouveau schéma minimal : `id, nom, code` (ISO 3166-1 alpha-2) — remplace `latitude/longitude/stats/histoire/culture/interetsAVisiter`, devenus inutiles sans Destinations. Migration idempotente dans `server.ts` (`rebuildPaysAsReferenceTable()` : `DROP TABLE` uniquement si l'ancienne forme est détectée via la colonne `histoire`, puis recréation).
- Seed statique de 197 pays reconnus par l'ONU (noms français + code ISO) dans `backend/src/data/paysSeed.ts`, inséré au démarrage via `ON CONFLICT (nom) DO NOTHING` (même pattern que `seedAdminUser`/`seedAdminBio`).
- Nouvelle route `GET /api/pays` (lecture seule, publique) et nouveaux `src/services/paysService.ts`/`src/interfaces/IPays.ts` minimaux — plus de CRUD, ce n'est plus du contenu éditable.

### Page "Ajouter un album" (remplace la modal)

- Nouveau composant partagé `src/views/voyagesPage/components/VoyageFormFields.vue` : regroupe tous les champs communs à la création et à l'édition, avec validation interne exposée via `defineExpose({ validate })`. Utilisé par la nouvelle page ET par la modal d'édition — élimine une duplication de ~40 lignes qui existait entre les deux formulaires depuis le début.
  - **Folder retiré du formulaire** : plus aucun champ, généré côté serveur (voir plus bas).
  - **Résumé devient obligatoire** (`BaseInputTextarea required`, validé côté client ET serveur).
  - **Pays** : texte libre → `BaseInputAutocomplete` alimenté par `paysService.getAllPays()`, select strict.
  - **Lieux** : texte + virgules → `v-combobox multiple chips closable-chips` (première utilisation de ce pattern dans l'app ; aucune dépendance ajoutée, `v-combobox` est déjà fourni par Vuetify) — l'utilisateur tape et appuie sur Entrée.
  - **Dates** : deux champs texte "DD-MM-YYYY" sans validation réelle → un seul `BaseInputDate` en mode `datepicker.multiple="range"` (composant déjà existant dans l'app, déjà utilisé ainsi dans `VoyagesListSideFilter.vue` — pas de nouvelle dépendance). Saisie clavier avec `/` auto-inséré pour la date de début, sélection du jour de fin via le calendrier (le composant ne gère pas la saisie clavier des deux bornes d'une plage, seulement le picker pour la deuxième — comportement du composant existant, pas une limitation introduite ici).
- Nouvelle page `src/views/addAlbumPage/AddAlbumPage.vue`, route `/u/:username/albums/nouveau` (`RouteName.ADD_ALBUM`, `meta.requiresAuth: true` — premier usage de ce garde combiné à `AppLayoutDefault` dans les routes voyage). Les 6 points d'ouverture de l'ancienne modal (`HomePage.vue`, `HomeVoyages.vue`, `HomeCarousel.vue`, `VoyagesListPage.vue`, `MainPicturesPage.vue`, `PhotoGlobeCesium.vue`) redirigent désormais vers cette route au lieu d'ouvrir `ModalAddVoyage.vue` (supprimée).
- `ModalEditVoyage.vue` réécrit pour utiliser `VoyageFormFields` — reste une modal, plus de champ folder ni participants.

### Génération serveur de l'id d'album (ex-"folder")

- `backend/src/routes/voyages.ts` : `generateAlbumFolder(title)` — slug du titre (minuscules, accents retirés, non-alphanumériques → tirets) + suffixe aléatoire court (6 caractères hex), avec retry borné (5 tentatives) sur collision plutôt que le pré-check séparé qui existait avant. Jamais accepté depuis le client, même si envoyé.
- `updateVoyage`/`modifyVoyageInDataVoyages` : `folder` retiré du SET de l'UPDATE, toujours forcé à la valeur déjà en base (`folder: rows[0].folder`) quoi que le client envoie — corrige au passage un bug préexistant où modifier le folder désynchronisait `photos.voyage_folder` (les photos restaient rattachées à l'ancien nom).

### Suppression de "participants" (app entière)

Purement soustractif, confirmé non requis côté backend (seul `folder` — devenu `title`+`resume` — l'était) : colonne `voyages.participants` supprimée (`ALTER TABLE ... DROP COLUMN IF EXISTS`), retiré des deux formulaires (et de leur validation bloquante), du filtre de la page Albums (`VoyagesListSideFilter.vue` : panneau entier + toutes les fonctions associées), de `VoyagesListPage.vue` (puces de filtre + logique), de l'affichage sur `VoyageCard.vue` (bloc "Avec :" + helper `arrayToString` devenu mort), de `useCreateVoyage.ts`, et des interfaces `IVoyage`/`IVoyageCreateForm`/`IvoyageFilter`. `ParticipantsChart.vue` (graphique déjà orphelin, aucun import nulle part) supprimé.

### Bug trouvé en testant, sans lien direct avec cette refonte

`GET /api/photos/:folder` renvoyait 404 dès qu'un album n'avait **aucune** photo — y compris un album parfaitement valide et visible (les photos ont toujours été optionnelles à la création, ce cas existait déjà avant ce chantier). Le frontend (`loadPhotosFromFolder`) ne vérifiait pas `response.ok` et assignait le corps de l'erreur JSON directement à `photos.value`, provoquant un crash (`photos.value.forEach is not a function`) à l'affichage de la page d'un album vide. Trouvé en testant la page d'un album fraîchement créé (sans photo) via ce nouveau flux. Corrigé des deux côtés : le backend distingue maintenant "album introuvable/invisible" (toujours 404) de "album existant mais sans photo" (renvoie `200 []`, en vérifiant la visibilité de l'album lui-même plutôt que de se baser sur une photo qui n'existe pas) ; le frontend vérifie désormais `response.ok` avant de faire confiance au JSON reçu.

### Retour utilisateur, suite : suppression de la notion de "type" (Album / Évènement)

Même traitement que "participants" : purement soustractif, retiré partout où la distinction voyage/évènement existait encore — colonne `voyages.type` supprimée (`ALTER TABLE ... DROP COLUMN IF EXISTS`), champ retiré de `VoyageFormFields.vue` (select + validation), des interfaces `IVoyage`/`IVoyageCreateForm`/`IVoyageFormValues`/`IvoyageFilter`, du filtre `VoyagesListSideFilter.vue` (panneau "Type" + `optionsType`/`clearTypeFilter`, ce qui a aussi rendu `isAuthenticated`/`authStore` inutiles dans ce fichier — supprimés), de `VoyagesListPage.vue` (puce de filtre + logique de filtrage + le calcul du texte défilant, qui comptait auparavant seulement les voyages `type === 'voyage'` — devient simplement `voyages.length` puisque tout est désormais un album), de `useCreateVoyage.ts` et de l'INSERT/UPDATE backend (`voyages.ts`, renumérotation des `$n`).

**Effet de bord trouvé en testant** : `PhotoMap.vue` utilisait un prop `isEvenement` (alimenté par `voyageInfo?.type === 'evenement'` dans `VoyageConsultActionBar.vue`) pour choisir le zoom initial de la carte d'un album (14 = rapproché pour un évènement supposé sur un seul lieu, 6 = plus large sinon). Sans `type`, cette info n'existe plus. Prop retiré, la carte utilise désormais toujours le zoom large (6) dès qu'il y a plusieurs photos géolocalisées — comportement qui était déjà celui de l'immense majorité des albums (le cas "évènement" était l'exception).

### Retour utilisateur, suite : page d'ajout en étapes façon Typeform

> ✅ **Fait et testé** (Playwright bout en bout sur les 8 étapes : blocage de validation testé en vide sur l'étape titre, navigation "Retour" testée avec vérification que la valeur saisie est bien conservée, soumission finale testée avec redirection vers l'album créé).

**Retour utilisateur** : la page d'ajout affichait tous les champs d'un coup — demande d'un flux en étapes, une question à la fois ("étape 1 le titre... on clique sur poursuivre... maintenant le pays... ensuite le résumé").

**Ce qui a été fait** — `AddAlbumPage.vue` réécrite en wizard, 8 étapes (Titre → Pays → Résumé → Visibilité → Lieux → Dates → Tags → Photos), une question centrée par écran, barre de progression + "Étape X sur Y", bouton "Retour" (sauf sur la première étape), bouton "Annuler" toujours visible (retour à la liste des albums), "Continuer" devient "Créer l'album" sur la dernière étape. Chaque étape a sa propre validation (titre/pays/résumé/lieux/dates obligatoires, bloque avec un message d'erreur inline si on clique "Continuer" sans remplir ; visibilité/tags/photos optionnels, "Continuer" toujours actif). Naviguer en arrière conserve les valeurs déjà saisies (un seul objet `form` partagé entre toutes les étapes, pas de reset).

**Décision d'architecture** : n'utilise plus `VoyageFormFields.vue` — ce composant reste dédié à `ModalEditVoyage.vue` (formulaire à plat, tous les champs visibles, cohérent avec l'attente qu'une édition montre tout d'un coup plutôt que de faire re-défiler des étapes déjà remplies). Les champs sont réimplémentés directement dans `AddAlbumPage.vue` (mêmes composants : pays en autocomplete, `v-combobox` pour les lieux, `BaseInputDate` pour les dates, chips `PHOTOGRAPHY_INTERESTS` pour les tags) plutôt que de forcer un seul composant partagé à gérer deux présentations très différentes (à plat vs. une question à la fois) — un peu de duplication de balisage assumée plutôt qu'une abstraction qui aurait dû se contorsionner pour les deux usages.

**Bug de composant partagé trouvé en testant, corrigé** : `BaseInputDate.vue` (utilisé pour les dates, aussi dans `VoyagesListSideFilter.vue`) ne fermait jamais son calendrier après une sélection complète — seul le clic en dehors du menu le fermait. Sans conséquence visible dans l'ancien formulaire à plat (le bouton de soumission était loin plus bas dans la page), mais dans le wizard le bouton "Continuer" est juste sous le champ : le calendrier resté ouvert l'empêchait de recevoir le clic (overlay qui intercepte le clic). Corrigé à la source dans le composant partagé (pas seulement contourné dans le wizard) : le calendrier se ferme désormais automatiquement une fois la sélection complète (une date en mode simple, un début ET une fin distincts en mode plage) — améliore aussi l'UX du filtre par dates sur la page Albums, pas seulement le nouveau wizard.

### Retour utilisateur, suite : icônes "Précédent"/"Continuer", drapeaux sur les pays, retrait de deux pays

> ✅ **Fait et testé** (Playwright : dropdown pays vérifié sans Afghanistan/Israël, icônes des boutons de navigation confirmées présentes, aucune erreur console après sélection d'un pays).

- **Boutons de navigation** : "Retour" → "Précédent" avec `mdiArrowLeft` en préfixe ; "Continuer" avec `mdiArrowRight` en suffixe (pas d'icône sur "Créer l'album", la dernière étape, une flèche "suivant" n'ayant pas de sens sur une action de soumission).
- **Drapeaux dans le select Pays** : nouveau helper `src/helpers/Flag.helper.ts` (`getFlagUrl(code)`, image PNG via flagcdn.com à partir du code ISO déjà stocké dans la table `pays`) — affiché via un slot `#item` personnalisé sur le champ pays, dans la page d'ajout ET la modal d'édition.
- **Retrait de deux pays** : Afghanistan et Israël retirés de `backend/src/data/paysSeed.ts` et supprimés de la table live (`DELETE FROM pays WHERE nom IN (...)` dans `seedPays()` — le seed est "insert-only" via `ON CONFLICT DO NOTHING`, donc les retirer du fichier seul n'aurait rien changé en base pour un environnement déjà peuplé).

**Essai puis abandon d'une première approche (emoji), et bug de plateforme trouvé** : la première tentative utilisait l'emoji drapeau (combinaison de "regional indicator symbols" Unicode, ex: 🇫🇷). Fonctionne en théorie partout, mais **Windows n'a pas les glyphes couleur correspondants par défaut** et affiche le code à deux lettres en texte brut à la place (confirmé par capture d'écran) — remplacé par une image (flagcdn.com), qui rend identiquement sur toutes les plateformes.

**Bug Vuetify trouvé en testant, contourné** : personnaliser à la fois `#item` ET `#selection` sur le `v-autocomplete` du champ pays provoquait un crash "Maximum recursive updates exceeded" (boucle de réactivité infinie) dès l'affichage du champ, avant même toute interaction. Isolé par bissection : `#item` seul fonctionne parfaitement, `#selection` seul (ou combiné à `#item`) déclenche systématiquement le crash — semble être un bug propre à Vuetify 4 (encore en bêta dans ce projet), pas une erreur dans le code de l'app. Contournement retenu : drapeau affiché uniquement dans la liste déroulante (`#item`), pas dans le champ une fois la sélection faite (retombe sur le texte simple, ex: "France") — couvre l'essentiel de la demande ("un drapeau sur chaque pays" dans la liste) sans l'instabilité. Au passage, `BaseInputAutocomplete.vue` a été temporairement modifié pour transmettre des slots personnalisés puis **revert intégralement** une fois le bug isolé comme lié à `v-autocomplete` lui-même (pas au wrapper) — le champ pays utilise maintenant un `v-autocomplete` brut directement dans `AddAlbumPage.vue`/`VoyageFormFields.vue`, `BaseInputAutocomplete.vue` inchangé par rapport à avant ce retour utilisateur.

### Retour utilisateur, suite : indications sous le champ Résumé

Texte d'aide ajouté sous le champ Résumé (page d'ajout ET modal d'édition, même texte dans les deux) pour guider ce qu'on peut y écrire — demande explicite avec inspiration libre laissée par l'utilisateur : _"De quoi parle cet album, avec qui vous étiez (famille, amis, en solo...), et si c'était un voyage, ce que vous avez préféré."_ Simple `BaseTypography` en `caption`/`text-medium-emphasis` sous le `BaseInputTextarea`, cohérent avec le style des autres textes d'aide de l'app.

### Retour utilisateur, suite : pays multiples + fusion de l'étape "Pays" et "Lieux"

> ✅ **Fait et testé** (Playwright, compte jetable : création d'un album avec 3 pays + 2 lieux via l'étape fusionnée du wizard, vérification de l'affichage sur la page album et la carte, édition via la modal pour ajouter un 4e pays, vérification que le filtre "Pays" de la liste des albums propose bien chaque pays séparément et matche un album multi-pays).

- **Un album peut désormais avoir plusieurs pays**, pas un seul — demande explicite après réflexion sur le fait qu'un road trip ou une correspondance peut traverser plusieurs pays. `voyages.country` (texte simple) devient `voyages.countries` (tableau JSON, même convention que `locations`/`tags` : colonne `TEXT NOT NULL DEFAULT '[]'`, sérialisé/désérialisé aux frontières).
- **Migration serveur idempotente** (`migrateVoyageCountriesToArray()` dans `backend/src/server.ts`, appelée au démarrage comme les migrations précédentes) : ajoute `countries`, bascule chaque valeur existante de `country` dans un tableau à un élément, puis supprime l'ancienne colonne — ne s'exécute que si `country` existe encore (sans effet aux démarrages suivants). Vérifié en base après redémarrage : colonne `country` absente, `countries` présente, valeurs existantes correctement migrées (ex. `"Italie"` → `["Italie"]`).
- **Étape "Pays" et "Lieux" fusionnées en une seule** dans le wizard (`AddAlbumPage.vue`, passe de 8 à 7 étapes) : question unique _"Où était-ce ?"_, le champ Pays (devenu multi-sélection à puces) et le champ Lieux affichés l'un sous l'autre, avec un texte d'aide commun reprenant la formulation de l'utilisateur (_"Quel(s) pays concerne votre album ? Un road trip ou une correspondance peuvent en traverser plusieurs. Et quels lieux précis y sont associés (villes, sites, quartiers...) ?"_). Même fusion visuelle (colonne unique avec le texte d'aide en dessous des deux champs) dans `VoyageFormFields.vue` (modal d'édition), où Pays et Lieux étaient déjà côte à côte.
- **Champ Pays multi-sélection** : `v-autocomplete` passe en `multiple chips closable-chips`, `v-model` sur un tableau (`form.countries` / `model.countries`). Le slot `#item` (drapeau + nom) est conservé tel quel ; toujours pas de slot `#selection` personnalisé (cf. bug Vuetify documenté plus haut) — les pays sélectionnés s'affichent via les puces par défaut de Vuetify, qui fonctionnent bien en mode `chips`.
- **Portée volontairement limitée côté filtre** : le filtre "Pays" de la liste des albums (`VoyagesListSideFilter.vue`) reste un select à sélection unique — décision délibérée pour ne pas alourdir la migration, un album à plusieurs pays reste filtrable par n'importe lequel d'entre eux (logique de correspondance passée en "le pays sélectionné fait partie du tableau", pas en égalité stricte).

**Bug trouvé en testant, corrigé** : après sélection d'un premier pays en mode multi-sélection, le texte tapé pour le rechercher (ex. "Fra") restait affiché dans le champ au lieu de se vider — empêchant de taper directement le nom du pays suivant (le texte résiduel se concaténait avec la nouvelle saisie, ne matchant plus aucune option). Confirmé en lisant la valeur brute du champ après sélection (`"Fra"` au lieu de vide). Comportement par défaut attendu de Vuetify en mode `multiple`, pas reproduit ici — vraisemblablement encore un effet de bord du bêta Vuetify 4. Corrigé en liant explicitement le texte de recherche (`v-model:search`) à une ref locale (`paysSearch`) réinitialisée à chaque changement de sélection, dans `AddAlbumPage.vue` et `VoyageFormFields.vue`.

**Nettoyage au passage** : `CountriesChart.vue`, un composant déjà orphelin (aucun import nulle part dans le code, même situation que `ParticipantsChart.vue` supprimé lors d'un retour précédent), a été supprimé plutôt que migré vers le nouveau format tableau.

---

## Retour utilisateur : divider en trop sur le profil d'autrui + accès rapide aux pages d'un autre utilisateur + navbar retravaillée

> ✅ **Fait et testé** (Playwright, deux comptes jetables : divider absent sur le profil de l'autre / présent sur son propre profil, les 4 boutons d'accès rapide affichés et fonctionnels sur le profil d'autrui, menu déroulant "Profil" avec ses 4 entrées, absence du bouton "Photos" en haut niveau, item "MES PHOTOS" du menu déroulant non actif en consultant les photos de quelqu'un d'autre).

- **Bug corrigé — divider en trop sur le profil d'un autre utilisateur** (`HomePage.vue`) : le divider sous la barre de stats/follow n'a de sens que pour séparer cette barre de la checklist de complétion de profil et des infos de compte (`HomeAccountInfo`), deux blocs affichés uniquement sur son propre profil (`v-if="isOwnProfile"`) — mais le divider lui-même n'avait pas cette condition et s'affichait aussi (dans le vide) sur le profil de quelqu'un d'autre. Condition alignée : `v-if="profile && isOwnProfile"`.
- **Nouveau : accès rapide aux pages d'un autre utilisateur** — jusqu'ici, consulter les albums, photos à la une, globe ou adresses de quelqu'un d'autre demandait de naviguer depuis son profil. Nouveau composant `HomeQuickNav.vue`, affiché uniquement sur le profil d'un autre utilisateur (`v-if="profile && !isOwnProfile"`, à l'endroit même du divider retiré) : une rangée de boutons (Albums / Photos / Globe / Adresses) menant directement aux pages correspondantes de la personne consultée. Réutilise le style de carte `tonal`/`primary` déjà utilisé par la barre de stats juste au-dessus, pour rester cohérent visuellement.
- **Refonte de la navbar desktop** (`AppNavDesktop.vue`), sur constat que ses liens ("Mes photos", "Albums", "Globe") pointent toujours vers les pages de l'utilisateur _connecté_, quelle que soit la page actuellement consultée — trompeur en visitant le profil de quelqu'un d'autre. Le dropdown "Photos" (jusque-là un bouton de premier niveau séparé) est fusionné dans le bouton "Profil", avec une nouvelle entrée "Mon profil" en tête de liste : le survol de "Profil" ouvre désormais un menu à 4 entrées (Mon profil / Mes photos / Albums / Globe), et cliquer directement sur le libellé "Profil" continue de naviguer vers son propre profil comme avant (les deux comportements coexistent sans conflit, `@click` sur le bouton + `v-menu` au survol). "Adresses" reste un bouton de premier niveau séparé, hors du périmètre de la demande.
- **Bug corrigé — item de menu affiché comme actif alors qu'il ne l'est pas** (`BaseMenuLinkItem.vue`) : `isSamePage` ne comparait que le nom de la route, pas l'utilisateur ciblé — en consultant les photos de quelqu'un d'autre (même route `main_pictures`, mais `params.username` différent), l'entrée "MES PHOTOS" du dropdown s'affichait quand même comme active/désactivée, laissant croire qu'on était sur "ses" photos. Comparaison étendue à `params.username` quand l'item en cible un. Même défaut identifié et corrigé côté mobile (`AppNavMobile.vue`, `activeNavItem` surlignait les onglets "Photos"/"Adresses"/"Profil" de la barre du bas sans vérifier de qui étaient les pages consultées) — structure de la barre mobile inchangée (hors périmètre explicite de la demande, qui portait sur "le menu navbar en haut"), seul le calcul de l'onglet actif est corrigé.

---

## Bug trouvé en discutant : loader affiché ~5s à chaque ouverture de la page d'ajout d'album

> ✅ **Fait et testé** (Playwright, compte jetable : chronométrage du clic sur "Créer un album" jusqu'à l'affichage de l'étape 1, aucun overlay de chargement encore actif à ce moment).

Signalé par l'utilisateur (loader visible "un certain temps" en arrivant sur l'étape 1 du wizard, avant même d'avoir touché à une photo). `router.beforeEach` (`src/router/index.ts`) déclenche `loaderStore.show()` à **chaque** navigation, quelle que soit la route de destination — c'est ensuite à la page elle-même de faire `loaderStore.hide()` une fois prête (pattern déjà en place dans `HomePage.vue`, `ExplorePage.vue`, `AdressesPage.vue`, etc. — 10 pages au total). `AddAlbumPage.vue` ne le faisait jamais : le loader global restait donc affiché jusqu'à retomber sur le timeout de sécurité codé en dur dans `loaderStore.ts` (`LOADER_MAX_DURATION_MS = 5000`) à **chaque** ouverture du wizard, alors que l'étape 1 (juste un champ Titre) n'a besoin d'aucune donnée pour s'afficher.

**Corrigé** en ajoutant `loaderStore.hide()` en tout début du `onMounted` de `AddAlbumPage.vue`, avant l'appel à `getAllPays()` (qui alimente le select Pays de l'étape 2 mais ne doit pas retarder l'affichage de l'étape 1). Chronométré après coup : l'étape 1 est interactive en ~2s (temps de chargement du chunk de la page), au lieu d'attendre systématiquement les 5s du timeout de sécurité.

---

## Phase 4 — Demande d'ami + visibilité "amis"

> ⚠️ **Remplacé** — le système d'amis (bidirectionnel, demande/acceptation) décrit ci-dessous a été entièrement retiré et remplacé par un système de follow unidirectionnel (façon Instagram), avec comptes publics/privés. Voir la section "Retour utilisateur : follow (remplace les amis), comptes privés, albums 'abonnés' et notifications" plus bas pour l'état actuel. Section conservée telle quelle pour l'historique.

> ✅ **Implémentée et testée** (backend en curl : demande → acceptation → follow mutuel automatique → isolation de contenu `friends` vérifiée pour l'ami, un anonyme et un tiers non-ami ; frontend en Playwright avec deux sessions connectées simultanément : envoi de demande, réception, acceptation, état "Amis" des deux côtés).

**Écarts par rapport à la spec initiale, décidés pendant l'implémentation**

- Pas de fonction SQL `are_friends()` : `areFriends(a, b)` et `getFriendshipBetween(a, b)` sont des fonctions TypeScript dans `backend/src/lib/ownership.ts`, appelées avant de construire la requête (le nombre de participants à vérifier est toujours faible — un couple de personnes — donc pas besoin de pousser la logique en SQL).
- Si l'autre personne a déjà envoyé une demande, `POST /api/friendships` l'accepte directement au lieu de renvoyer une erreur — évite d'obliger l'utilisateur à aller chercher la demande existante quand une demande mutuelle est en fait juste "on devient amis tout de suite".
- Retirer une amitié (`DELETE /api/friendships/:id`) ne défait pas le follow mutuel créé à l'acceptation — laissé intentionnellement indépendant (comme Instagram/Strava : se désabonner reste une action séparée).
- Le statut de la relation (`friendshipStatus`, `friendshipId`) est intégré directement dans `GET /api/users/:username`, comme pour le follow — même raison (éviter un aller-retour réseau de plus).
- Pas de page listing "demandes en attente" dédiée ni de liste d'amis affichée sur le profil pour l'instant — seul le bouton d'action contextuel (visible en visitant le profil concerné) est construit. Une page globale de gestion des demandes reçues serait un ajout facile via `GET /api/friendships?direction=received&status=pending`, déjà prêt côté API mais pas encore consommé côté UI.

**Bug trouvé pendant l'implémentation, corrigé**

- La création/modification de voyages, adresses et lieux ne reconnaissait que `'private'` ou `'public'` pour le champ `visibility` (`value === 'private' ? 'private' : 'public'`) — envoyer `'friends'` retombait silencieusement sur `'public'`. Centralisé dans un nouveau `normalizeVisibility()` (`lib/ownership.ts`) réutilisé aux 6 points d'écriture concernés (create + update × voyages/addresses/lieux).
- Envoi/acceptation/refus/annulation de demande d'ami. L'acceptation débloque : le contenu `visibility = 'friends'` de cet ami, et l'éligibilité à la messagerie (Phase 6). Crée aussi le follow mutuel (décision actée plus haut).
- Liste d'amis + inbox de demandes (envoyées/reçues) sur le profil.

**Données**

```sql
CREATE TABLE friendships (
  id SERIAL PRIMARY KEY,
  requester_id INTEGER NOT NULL REFERENCES users(id),
  addressee_id INTEGER NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMP,
  UNIQUE (requester_id, addressee_id),
  CHECK (requester_id <> addressee_id)
);
CREATE INDEX ON friendships(addressee_id, status);
```

Un helper `are_friends(a, b)` (les deux sens, `status = 'accepted'`) vient étendre le filtre de visibilité de la Phase 2 (`visibility = 'public' OR user_id = req.userId OR (visibility = 'friends' AND are_friends(user_id, req.userId))`) — toutes les routes touchées en Phase 2 sont revisitées ici. Index nécessaire sur `friendships` car ce check tombe dans le chemin chaud de chaque route de liste.

**API**

- `POST /api/friendships`, `PATCH /api/friendships/:id` (accept/decline), `DELETE /api/friendships/:id`.
- `GET /api/friendships?status=pending&direction=received|sent`.
- Le sélecteur de visibilité (Phase 2) démasque l'option "amis".

**Frontend**

- `src/composables/users/useFriendship.ts` ; UI de demande d'ami (machine à états : aucune relation → demande envoyée → amis, avec accept/decline si demande reçue).

---

## Phase 5 — Likes + commentaires (albums et photos)

> ✅ **Implémentée et testée** (backend en curl : like/unlike, création/édition/suppression de commentaires, `summary`, `summary/batch`, isolation de visibilité vérifiée sur un voyage privé — 404 pour un visiteur anonyme, 200 pour le propriétaire ; frontend en Playwright : like + commentaire postés et affichés sur la page d'un voyage, panneau photo (`ModalOpenPhoto`/`PhotoInfo`) vérifié à l'ouverture).

**Écarts par rapport à la spec initiale, décidés pendant l'implémentation**

- Pas d'overlay like/cœur directement sur les grilles (`mainPicturesPage`, galerie masonry de `voyagePage`) — l'intégration s'est concentrée sur les deux endroits où on regarde vraiment _un_ contenu à la fois : le haut de la page d'un voyage (comme les kudos Strava sur une activité) et le panneau d'info d'une photo ouverte (`PhotoInfo`, dans `ModalOpenPhoto`). Afficher un cœur par vignette dans une grille de 100+ photos aurait demandé un vrai travail de layout (overlay par carte, état par photo) pas justifié tant que l'usage réel des likes n'est pas observé. La route `POST /api/likes/summary/batch` existe déjà côté API pour ce cas, prête à être branchée si le besoin se confirme — même logique que les pages followers/following et l'inbox de demandes d'ami, déjà déférées en Phases 3/4.
- Le champ technique `photos.id` (nécessaire pour adresser les likes/commentaires sur une photo, cf. décision d'adressage actée plus haut) n'était exposé nulle part côté API — le champ `id` renvoyé au frontend est en réalité `photo_id` (compteur par voyage). Ajout d'un champ `dbId` séparé sur la réponse photo (`GET /api/photos/:folder`) et sur `IPhoto`, sans toucher au `id` existant pour ne rien casser ailleurs.
- Suppression d'un commentaire : autorisée à l'auteur du commentaire ou à un admin côté backend, **et** au propriétaire du contenu ciblé (peut modérer les commentaires sur son propre album/photo, comme prévu). Côté frontend, seul le bouton "auteur du commentaire ou admin" est affiché pour l'instant — le cas "propriétaire du contenu qui n'est pas l'auteur du commentaire" n'a pas de bouton de suppression visible dans l'UI actuelle (l'API l'autorise déjà, ce n'est qu'un manque d'affichage, pas un trou de sécurité).
- Ajout d'`aria-label` sur les boutons like/envoi de commentaire (icônes seules) — nécessaire à la fois pour l'accessibilité et parce que Vuetify rend les icônes mdi en SVG inline sans classe CSS stable, ce qui rendait ces boutons impossibles à cibler de façon fiable en test automatisé.

**Bugs trouvés pendant les tests** : aucun — la visibilité, l'authentification et le cycle like/commentaire ont fonctionné du premier coup grâce à la réutilisation directe de `canView`/`getTargetOwnership` (Phases 2/4).

**Fonctionnel**

- Like/unlike sur un voyage (album) et sur une photo individuelle, depuis `voyagePage` (album + galerie) et `mainPicturesPage` (photos à la une).
- Commentaires (fil plat, pas de réponses imbriquées en v1). Compteurs visibles, soumis aux règles de visibilité des Phases 2/4.

**Données**

```sql
CREATE TABLE likes (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  target_type TEXT NOT NULL,   -- 'voyage' | 'photo'
  target_id INTEGER NOT NULL,  -- voyages.id ou photos.id
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, target_type, target_id)
);

CREATE TABLE comments (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  target_type TEXT NOT NULL,
  target_id INTEGER NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  edited_at TIMESTAMP,
  deleted_at TIMESTAMP
);
```

`target_id` référence `photos.id` (clé technique) — décision actée plus haut, cf. la note d'adressage.

**API**

- `POST /api/likes`, `DELETE /api/likes?target_type=&target_id=`, `GET /api/likes/summary?target_type=&target_id=`.
- `POST /api/likes/summary/batch` (obligatoire pour `mainPicturesPage`, qui affiche beaucoup de photos d'un coup — évite le N+1 sur la grille masonry).
- `POST /api/comments`, `PATCH /api/comments/:id`, `DELETE /api/comments/:id`, `GET /api/comments?target_type=&target_id=`.

**Frontend**

- `src/composables/social/useLikes.ts`, `useComments.ts` ; `src/services/likesService.ts`, `commentsService.ts`.
- Composants `LikeButton`, `CommentThread` intégrés à `voyagePage` (album + galerie) et `mainPicturesPage` (appel batch au montage, pas un appel par photo).

**Risque à noter** : même sur invitation, les commentaires ouvrent une surface d'abus (harcèlement) entre utilisateurs qui se voient mutuellement. Pas de système de signalement/blocage dans le périmètre actuel — a minima, le propriétaire du contenu peut supprimer un commentaire sur son propre album/photo (soft delete). Modération complète = scope futur.

---

## Phase 6 — Messagerie privée

**Fonctionnel**

- Messages 1:1, réservés aux amis acceptés (contrainte actée). Liste de conversations, indicateur non-lu, fil de messages. L'entrée messagerie du profil (placeholder Phase 2) devient active.

**Données**

```sql
CREATE TABLE conversations (
  id SERIAL PRIMARY KEY,
  user_a_id INTEGER NOT NULL REFERENCES users(id),
  user_b_id INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (LEAST(user_a_id,user_b_id), GREATEST(user_a_id,user_b_id))
);

CREATE TABLE messages (
  id SERIAL PRIMARY KEY,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id),
  sender_id INTEGER NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  read_at TIMESTAMP
);
```

**API**

- `POST /api/conversations` (get-or-create avec un ami, le serveur vérifie l'amitié), `GET /api/conversations` (liste + dernier message + non-lus).
- `GET /api/conversations/:id/messages?since=`, `POST /api/conversations/:id/messages`, `PATCH /api/conversations/:id/read`.

**Frontend**

- Nouveau `src/stores/messagingStore.ts` (justifié : badge non-lu transverse dans le shell/nav, même logique que `toastStore`/`loaderStore`).
- `src/composables/messaging/useConversation.ts`, polling léger (actif seulement quand une conversation ou le badge est monté).
- Nouvelles vues sous `/messages` (liste + fil).

---

## Phase 7 — Notifications

> ⚠️ **Implémenté** (avec un périmètre de types légèrement réduit par rapport au design ci-dessous) — voir la section "Retour utilisateur : follow (remplace les amis), comptes privés, albums 'abonnés' et notifications" plus bas pour l'état réel. Design d'origine conservé ci-dessous pour l'historique, il a servi de base directe à l'implémentation.

**Fonctionnel**

- Agrège les événements des Phases 3–6 : nouveau follower, demande/acceptation d'ami, like, commentaire, nouveau message. Cloche avec compteur non-lu, marquer comme lu.

**Données**

```sql
CREATE TABLE notifications (
  id SERIAL PRIMARY KEY,
  recipient_id INTEGER NOT NULL REFERENCES users(id),
  actor_id INTEGER REFERENCES users(id),
  type TEXT NOT NULL,  -- 'follow' | 'friend_request' | 'friend_accept' | 'like' | 'comment' | 'message'
  target_type TEXT,
  target_id INTEGER,
  read_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

**Important pour l'ordonnancement** : l'écriture de notification doit être ajoutée comme effet de bord non-bloquant (`try { writeNotification(...) } catch`) directement dans les routes des Phases 3 à 6 **au moment où elles sont construites**, même si l'UI de lecture (Phase 7) arrive plus tard. Retoucher chaque route après coup serait plus coûteux.

**API**

- `GET /api/notifications?since=&unread_only=`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`.

**Frontend**

- `src/stores/notificationsStore.ts`, composant `NotificationBell`, vue `/notifications`. Peut partager le même poller que la messagerie pour éviter deux intervalles.

---

## Bug trouvé en discutant : "Date invalide" affiché à tort sur le champ Dates du wizard

> ✅ **Fait et testé** (Playwright : sélection d'une plage valide → blur → refocus → blur sans rien changer, aucune erreur affichée à aucune étape).

Signalé par l'utilisateur : sélectionner une plage de dates valide à l'étape "Quand y étiez-vous ?", puis reposer le focus sur le champ et le quitter à nouveau (sans rien changer) faisait apparaître "Date invalide". Racine du bug dans `BaseInputDate.vue` (composant partagé, aussi utilisé par le filtre de dates sur la liste des albums) : au blur, `validInputTextFormat()` vérifie le texte affiché contre une regex attendant le format `"Du DD/MM/YYYY au DD/MM/YYYY"` — mais `setInputDateText()` produit en réalité `"DD/MM/YY - DD/MM/YY"` (année sur 2 chiffres, séparateur `-`). Résidu d'un ancien format jamais mis à jour : la regex ne matchait donc **jamais**, peu importe si la date était valide, déclenchant l'erreur à chaque perte de focus.

**Corrigé** en alignant la regex sur le format réellement produit. Comme seule la chaîne de comparaison a changé (pas la logique de validation elle-même), une saisie réellement incomplète continue de déclencher l'erreur normalement.

**Vérification demandée en parallèle** : le format de date envoyé au backend a été audité de bout en bout (`BaseInputDate` → `DD/MM/YYYY` slashes → conversion en `DD-MM-YYYY` tirets avant l'envoi, à la fois à la création `useCreateVoyage.ts` et à l'édition `useModifyVoyage.ts`, cohérent avec le stockage `TEXT` brut côté backend et avec tout ce qui lit ensuite ces dates — `formatPhotoDate`, filtre par année sur `voyage.startDate.split('-')[2]`). Rien à corriger, déjà cohérent (l'édition porte même un commentaire explicite garde-fou contre cette régression précise).

---

## Retour utilisateur : limite de caractères et de lignes sur le champ Résumé

> ✅ **Fait et testé** (Playwright : collage de 600 caractères tronqué à 500, collage de 10 lignes tronqué à 6, compteur "X / 500" visible et à jour).

Demande explicite : 6 lignes maximum, et une limite de caractères "à juger" — 500 proposé par l'utilisateur, retenu tel quel.

- **`BaseInputTextarea.vue`** (composant partagé, 10 usages dans l'app — bio, notes, adresses, commentaires...) : ajout de deux props optionnelles `maxLength`/`maxLines`, non appliquées par défaut pour ne pas affecter les 9 autres usages. `maxLength` est bindé au `maxlength` natif de `v-textarea` + active le compteur Vuetify (`counter`). Pour `maxLines`, pas d'équivalent natif Vuetify (`max-rows` ne plafonne que la hauteur visuelle, un collage peut toujours dépasser en lignes réelles) : un `watch` sur le modèle tronque la valeur dès qu'elle dépasse le nombre de lignes autorisé, aussi bien à la frappe qu'au collage.
- Appliqué uniquement au champ Résumé (`maxLength="1000"` `maxLines="6"` — la limite de caractères, proposée à 500, a été portée à 1000 sur demande juste après), dans la page d'ajout ET la modal d'édition (`AddAlbumPage.vue`, `VoyageFormFields.vue`).
- **Défense en profondeur côté backend** (`voyages.ts`) : nouvelle fonction `validateResume()` (limites dupliquées : `RESUME_MAX_LENGTH = 1000`, `RESUME_MAX_LINES = 6`), appelée à la création et à l'édition, juste après la vérification "résumé requis" déjà existante — au cas où l'API serait appelée directement en contournant le formulaire.

---

## Retour utilisateur : conseil pendant l'upload d'album + bug de fuite d'adresses entre utilisateurs

> ✅ **Fait et testé** (Playwright, deux comptes jetables avec chacun une adresse publique : dropdown de liaison d'adresse sur une note vérifié pour ne montrer que l'adresse du compte connecté, jamais celle de l'autre compte ; conseil affiché pendant un upload de 6 photos, capturé en capture d'écran).

**Nouveau — conseil affiché pendant la création de l'album** : demande explicite, sur l'étape "Ajoutez vos photos" du wizard, une fois "Créer l'album" cliqué et le traitement des photos en cours (cf. plus haut — traitement séquentiel, peut prendre du temps), la zone de dépôt de fichiers est remplacée par un indicateur de progression + une carte `tonal` expliquant qu'on pourra ensuite ajouter des notes jour par jour (ce qui a été fait, contexte des photos, lieux visités) et lier des adresses à chaque note. Objectif : occuper l'attente avec une information utile plutôt qu'un simple spinner. Texte proposé par l'utilisateur, reformulé légèrement pour fluidité (accepté tel quel, "si t'as mieux fais mieux").

**Bug corrigé — fuite d'adresses entre utilisateurs** : signalé par l'utilisateur, en essayant de lier une adresse à une note d'album, le menu déroulant proposait les adresses de **tous** les utilisateurs, pas seulement les siennes. Racine : `loadAddresses()` (`adressesService.ts`) accepte un paramètre `username` optionnel pour scoper la requête, mais deux call sites l'appelaient sans argument (`loadAddresses()`, toutes adresses visibles confondues) :

- `ModalVoyageNotes.vue` (lier une adresse à une note d'album) — corrigé.
- `ModalEditPhoto.vue` (lier une adresse à une photo) — même bug, même correction appliquée par cohérence (non signalé explicitement mais identique).

Les deux scopent désormais sur `authStore.currentUsername`. Un troisième site avec le même appel non scopé existe (`VoyageConsultPage.vue`, `allAdresses` transmis à `VoyageNotes.vue`) mais n'a **pas** été touché : son rôle est de résoudre le nom d'affichage d'une adresse déjà liée à une note existante (qui peut appartenir à n'importe quel propriétaire d'album consulté, pas seulement le visiteur courant) — le scoper sur l'utilisateur courant aurait cassé l'affichage du nom d'adresse en visitant l'album de quelqu'un d'autre. `getAllLieux()` (liste "lieux" séparée, référentiel partagé non lié à un utilisateur — cf. refonte "Ajouter un album" plus haut) n'a délibérément pas été touché non plus.

---

## Retour utilisateur : liste de photos repliable + limites (100 photos, 1 Go) à l'étape "Ajoutez vos photos"

> ✅ **Fait et testé** (Playwright : sélection de 150 fichiers factices, tronqué à 100 avec message d'avertissement, compteur "100/100", 10 lignes visibles + carte "Voir plus (+90)", expansion à 101 lignes (100 photos + "Voir moins"), repli retour à 11 lignes).

Constat de l'utilisateur : avec ~150 photos sélectionnées, la liste (une card par photo, empilées) prend énormément de hauteur sur l'étape finale du wizard.

- **Liste repliable** : au-delà de 10 photos, seules les 10 premières s'affichent, suivies d'une card cliquable "Voir plus (+N)" — l'index d'origine de chaque photo est conservé (pas juste l'index dans la liste tronquée) pour que la suppression individuelle continue de cibler le bon fichier une fois la liste étendue. Une fois dépliée, une card "Voir moins -" en bas permet de se replier. Toute nouvelle sélection de fichiers réinitialise l'état à replié.
- **Compteur** : `"X/100 fichier(s) sélectionné(s)"` (au lieu de `"X fichier(s)..."`), pour que la limite soit visible en permanence, pas seulement au moment où elle est atteinte.
- **Limite de 100 photos** : au-delà, seules les 100 premières du batch sélectionné sont gardées, avec un message explicite. Cette limite existait déjà côté backend (`upload.array('photos', 100)` via multer) mais sans retour utilisateur clair côté frontend — désormais alignés.
- **Limite de taille totale — 1 Go, proposée par l'utilisateur ("qu'en penses-tu ?")** : validée telle quelle. Rien n'existait déjà pour la taille cumulée (seulement 100 Mo par fichier individuel côté multer) ; avec des photos de téléphone typiques (2-8 Mo pièce), 100 photos tombent en général bien en-dessous, donc la limite ne devrait pas gêner un usage normal tout en bloquant les cas pathologiques (fichiers non compressés, RAW...). Sélection tronquée dès que le total cumulé dépasserait 1 Go, avec message explicite (même mécanique que la limite de nombre — s'arrête au premier des deux seuils atteints).
- **Défense en profondeur côté backend** (`voyages.ts`, `createVoyage`) : nouvelle constante `PHOTOS_MAX_TOTAL_SIZE_BYTES` (1 Go), somme des tailles de `req.files` vérifiée avant traitement. Le plafond de 100 fichiers reste géré par multer (`upload.array('photos', 100)`, déjà en place) — non dupliqué.
- **Portée** : limité à la création d'album (`AddAlbumPage.vue` + `createVoyage`). L'ajout de photos à un album existant (`addPhotosToVoyage`, bouton "Ajouter des photos" sur la page d'un album) utilise un chemin d'upload différent et n'a pas été touché — hors périmètre de la demande, qui portait spécifiquement sur l'étape du wizard de création.

**Bug trouvé juste après, dans le prolongement de ce même changement** : signalé par l'utilisateur — rouvrir le sélecteur de fichiers pour ajouter d'autres photos remplaçait la sélection précédente au lieu de s'y ajouter. `handleFileSelect` faisait `form.value.photos = kept` (remplacement complet) au lieu d'empiler sur l'existant. Corrigé : la nouvelle sélection s'ajoute désormais à `form.value.photos` (les limites de nombre/taille s'appliquent au total cumulé, pas seulement au nouveau lot — ex. sélectionner 3 photos puis 2 autres compte bien 5/100, pas 2/100). Testé : deux sélections successives de fichiers différents, les deux lots se retrouvent dans la liste finale, dans l'ordre.

---

## Retour utilisateur : affichage de la taille cumulée + blocage explicite une fois une limite atteinte

> ✅ **Fait et testé** (Playwright, compte jetable : compteur de taille visible en usage normal ; sélection de 105 photos → zone de dépôt remplacée par le message de limite de nombre ; sélection de 6×200 Mo → remplacée par le message de limite de taille avec "5/100 fichier(s) — 1000 Mo / 1 Go" ; suppression d'une photo en état bloqué → zone de dépôt revient).

Suite de la demande précédente (limite 100 photos / 1 Go). Deux ajouts demandés : afficher la taille cumulée de la sélection par rapport au 1 Go, et remplacer la zone de dépôt ("Cliquez ou glissez...") par un message bloquant explicite dès qu'une limite est atteinte — plutôt que de laisser une zone cliquable qui ne ferait plus rien d'utile.

- **Taille cumulée affichée** : nouveau `formatBytes()` local (Go à 2 décimales si ≥ 1 Go, sinon Mo arrondi) et computed `totalPhotosSizeBytes`. Affiché à côté du compteur de fichiers, dans les deux états (normal et bloqué) : `"X/100 fichier(s) — Y Mo / 1 Go"`.
- **Message bloquant à la place de la zone de dépôt**, avec le texte exact demandé par l'utilisateur (légèrement retouché : "100 photo" → "100 photos", et "1GB" → "1 Go" pour rester cohérent avec le reste de l'interface, déjà en français partout ailleurs) :
  - Limite de nombre : _"La limite de 100 photos est atteinte. Vous devez supprimer des photos pour pouvoir en ajouter d'autres."_
  - Limite de taille : _"Vous avez atteint la limite de 1 Go. Pour ajouter d'autres photos, vous devez en supprimer certaines."_

**Piège trouvé en testant, avant même de livrer** : un premier essai définissait "limite de taille atteinte" comme `totalPhotosSizeBytes >= MAX_TOTAL_SIZE_BYTES` (calculé à la volée) — mais la troncature de `handleFileSelect` s'arrête toujours **juste en-dessous** du seuil (jamais au-dessus), donc ce total n'atteint quasiment jamais exactement 1 Go pile : la condition ne se déclenchait presque jamais en pratique, même quand une sélection venait d'être tronquée pour cause de taille. Remplacé par un flag d'état (`sizeLimitReached`, un `ref` plutôt qu'un computed) : mis à `true` quand `handleFileSelect` a dû tronquer pour cause de taille, remis à `false` dès qu'une photo est supprimée (`removeFile`) — pour redonner une chance d'ajouter à nouveau. Le plafond de nombre (100), lui, reste un simple computed (`length >= MAX_PHOTOS`) : contrairement à la taille, un compte entier peut atteindre exactement la limite sans souci d'arrondi.

**Bug trouvé juste après par l'utilisateur** : le message de troncature ("Maximum 100 photos — seules X des Y nouvelle(s) photo(s) ont été ajoutées", stocké dans `error`) restait affiché indéfiniment une fois apparu — y compris après avoir supprimé une photo, alors qu'il ne reflétait plus l'état courant de la sélection. `removeFile` remettait déjà `sizeLimitReached` à `false` mais oubliait de faire de même pour `error`. Corrigé : `removeFile` vide maintenant aussi `error`. Reproduit le scénario exact rapporté (sélection de 99 photos puis 16 de plus, une seule acceptée) puis vérifié que le message disparaît bien après suppression d'une photo.

---

## Bug important trouvé en discutant : header d'authentification manquant sur 8 lectures visibility-gated (album créé mais 404 en le consultant)

> ✅ **Fait et testé** (Playwright, compte jetable avec un album en visibilité "Amis" créé puis consulté immédiatement : 0 requête en échec, page affichée correctement, contre 2×404 + 1×400 en cascade avant correction ; deuxième test avec une photo volontairement corrompue pour vérifier le nettoyage d'album fantôme).

Signalé par l'utilisateur avec une capture d'écran de l'onglet réseau du navigateur montrant, juste après avoir cliqué "Créer l'album" : la requête de création en succès (201), puis deux 404 sur le dossier de l'album fraîchement créé, puis un 400 sur le résumé des likes. Deux angles d'investigation séparés, tous deux confirmés par un check DB direct : l'album (id 69, dossier `azazaz-afa4e3`) **existait bel et bien**, en visibilité "Amis", avec ses 2 photos correctement uploadées — la création n'avait donc pas du tout échoué. Le vrai problème était purement à la lecture.

**Root cause** : `getVoyageByFolderFromDataVoyages` (`voyageService.ts`) et `loadPhotosFromFolder` (`photosService.ts`) — les deux appels qui chargent la page d'un album — faisaient un `fetch(url)` nu, sans header `Authorization`. Côté backend, ces routes sont montées avec `optionalAuth` et filtrent via `canView`/`visibilityScope` (`lib/ownership.ts`), qui se basent sur `req.userId` — jamais peuplé puisque le token n'était jamais envoyé. Résultat : **même le propriétaire consultant son propre album** était traité comme un visiteur anonyme, et un contenu non-`public` (ici "Amis") lui était donc invisible (404). Le contenu `public` n'était pas affecté (`canView` renvoie `true` sans condition dessus), ce qui explique que le bug soit resté invisible tout au long de cette session — tous mes tests E2E précédents avaient laissé la visibilité par défaut ("Public").

**Audit étendu** (agent dédié) pour vérifier l'ampleur du problème : 8 fonctions au total, dans 4 fichiers de services, avaient le même défaut — toutes des lectures visibility-gated jamais protégées :

- `voyageService.ts` : `getAllVoyagesFromDataVoyages` (liste des albums — signifie qu'un utilisateur ne voyait même pas ses **propres** albums "Amis"/"Privé" dans sa propre liste), `getVoyageByIdFromDataVoyages`, `getVoyageByFolderFromDataVoyages`.
- `photosService.ts` : `loadPhotosFromAllFolders`, `loadPhotosFromFolder`.
- `lieuxService.ts` : `getAllLieux`, `getLieuByNom`.
- `adressesService.ts` : `loadAddresses`.

Toutes corrigées avec le même pattern déjà utilisé ailleurs dans ces mêmes fichiers (`const token = localStorage.getItem('authToken'); ... headers: token ? { Authorization: \`Bearer ${token}\` } : {}`). `getAllPays`(référentiel public, aucune route protégée) et`getStats` (attachait déjà le header) confirmés non concernés — pas touchés.

**Filet de sécurité ajouté en plus**, sur la remarque de l'utilisateur ("si le process ne va pas au bout... on supprime l'album créé qui est vide sans photos") : si des photos avaient été sélectionnées mais qu'aucune n'a pu être traitée (toutes en échec — ex. format non supporté par `sharp`), `createVoyage` supprime désormais l'album qui vient d'être créé et renvoie une erreur 502 explicite, plutôt que de laisser un album fantôme vide avec un faux succès 201. Note : l'annulation par l'utilisateur _avant_ le clic final "Créer l'album" n'a jamais pu créer d'album orphelin — la ligne n'est insérée qu'au moment de ce clic, jamais avant, donc rien à nettoyer pour ce cas précis. Testé avec une photo volontairement corrompue (fichier texte renommé en `.png`, indécodable par `sharp`) : le wizard reste sur place avec un message d'erreur clair, et un check DB confirme qu'aucune ligne `voyages` orpheline n'est laissée derrière.

---

## Retour utilisateur : suppression d'album — vrai modal (au lieu du `confirm()` natif) + suppression possible depuis le détail

> ✅ **Fait et testé** (Playwright, compte jetable : suppression depuis la liste des albums et depuis la page de détail, dans les deux cas vérifié qu'aucun `confirm()` natif du navigateur ne se déclenche, que "Annuler" préserve l'album, que "Supprimer" le retire bien en base et navigue hors de la page si on était sur son détail).

- **Remplacement du `confirm()` natif** : `useDeleteVoyage.ts` appelait `confirm(...)` (popup native moche, non stylable) avant de supprimer. Nouveau composant `ModalDeleteVoyage.vue`, ouvert via `modalStore.open()` (même mécanisme que les autres modals de l'app) ; le composable ne fait plus que la suppression elle-même, la confirmation est désormais uniquement portée par le modal.
- **Nouveau : suppression possible depuis la page de détail d'un album** (`VoyageConsultPage.vue`) — jusque-là uniquement possible depuis la liste (petite croix sur la card). Bouton "Supprimer l'album" ajouté à côté de "Ajouter des photos"/"Ajouter des notes" (même style `outlined`/`color="error"` que "Supprimer les notes", déjà établi sur cette page pour les actions destructives) ; navigue vers la liste des albums après suppression réussie (`router.back()`, même fonction déjà utilisée par le bouton "Retourner à la liste des albums" de cette page).
- **Redesign du modal, sur retour explicite de l'utilisateur** ("le modal est immonde, fais quelque chose de beau et moderne, quitte à reprendre le composant de base") : plutôt que d'utiliser les slots `#dialog-title`/`#dialog-actions` standard de `BaseDialog.vue` (en-tête avec bordure + petite croix, actions alignées à droite avec bordure du dessus — l'apparence générique utilisée par tous les autres modals de l'app), tout le contenu est construit dans le seul slot `#dialog-text` : badge circulaire rouge pâle avec icône poubelle centré en haut, titre centré avec le nom de l'album, description courte, encart d'avertissement teinté rouge clair (icône + texte "Attention, cette suppression est définitive." — texte exact demandé), puis deux boutons pleine largeur "Annuler"/"Supprimer". `BaseDialog.vue` lui-même n'a **pas** été modifié (le composant partagé par tous les modals de l'app reste intact) — seul `ModalDeleteVoyage.vue` adopte cette présentation en n'utilisant qu'un seul de ses slots, plus `card-class="rounded-xl"` pour des coins plus doux.

---

## Bug trouvé juste après par l'utilisateur : la liste des albums ne se rafraîchissait pas visuellement après suppression

> ✅ **Fait et testé** (Playwright, deux albums créés, suppression de l'un depuis la liste sans aucun rechargement manuel de page : l'album supprimé disparaît immédiatement, l'autre reste affiché).

Après suppression depuis la liste, l'album restait affiché visuellement tant qu'on ne rechargeait pas la page à la main. Racine : `bus.on(TRIGGER_SEARCH_VOYAGES, ...)` (déclenché par `useDeleteVoyage.ts` après une suppression réussie) appelle `reloadList()`, qui ne fait que rafraîchir `allVoyages` (la liste brute côté API) — mais ce qui est réellement affiché à l'écran vient de `displayedVoyages`, peuplé uniquement par `updateFilters()`, jamais rappelée automatiquement quand `allVoyages` change (seulement au montage de la page et quand les filtres eux-mêmes changent, via un `watch` dédié). L'album supprimé disparaissait donc bien de `allVoyages` en mémoire, mais `displayedVoyages` restait figé sur l'ancien état tant qu'un filtre n'était pas modifié.

**Corrigé** en faisant appeler `updateFilters()` directement à la fin de `reloadList()`, pour que les deux restent toujours synchronisés quel que soit l'appelant (au passage, l'appel redondant à `updateFilters()` au montage de la page, devenu inutile, a été retiré).

---

## Retour utilisateur : limite de 10 pays par album

> ✅ **Fait et testé** (Playwright : sélection de 11 pays, tronqué à 10 avec message d'erreur affiché sous les deux champs — pays et lieux, qui partagent la même variable d'erreur).

- **Frontend** : `MAX_COUNTRIES = 10` dans `AddAlbumPage.vue` (wizard) et `VoyageFormFields.vue` (modal d'édition). Sélectionner un 11e pays le retire immédiatement et affiche "Maximum 10 pays par album".
- **Backend** (défense en profondeur) : même limite dans `voyages.ts` (`MAX_COUNTRIES`), vérifiée à la création et à l'édition, juste après la vérification "au moins un pays est requis" déjà existante.

**Bug trouvé en testant, avant même de livrer** : la première version enforçait la limite dans un `watch(() => form.countries, ...)`, mais le champ avait aussi `@update:model-value="error = ''"` pour effacer les erreurs des autres étapes — les deux réagissaient au même changement, et le `error = ''` s'exécutait après le watch, effaçant systématiquement le message "Maximum 10 pays" qu'on venait de poser (le plafonnement à 10 fonctionnait bien, seul le message n'apparaissait jamais). Corrigé en déplaçant toute la logique (troncature + message) dans le handler `@update:model-value` lui-même (`onCountriesChange`), qui remplace l'ancien `error = ''` plutôt que de coexister avec un watch séparé sur la même source.

---

## Retour utilisateur : simplification du résumé sur le détail d'un album (pays/lieux rappelés, ancien bloc "En savoir plus" retiré)

> ✅ **Fait et testé** (Playwright : bloc "En savoir plus"/"Ajouter les infos du lieu" confirmé absent, nouveau résumé de pays/lieux confirmé visible sous "RÉSUMÉ" et au-dessus du texte, sur les deux layouts mobile et desktop).

- **Retiré** (`VoyageConsultActionBar.vue`) : le bloc de la colonne de droite qui répétait pays/lieu en gros texte, avec parfois une image statique par ville (`mapImagePath`, lookup sur un fichier `assets/map/{ville}.png` — présent seulement pour quelques villes, d'où le "parfois"), et les boutons "En savoir plus : {lieu}" / "Ajouter les infos du lieu : {lieu}" (fonctionnalité de fiches-lieux au niveau de l'album, distincte de la carte interactive des photos géolocalisées `PhotoMap`, elle-même conservée).
- **Ajouté** : un rappel compact pays + lieux (icônes `mdiEarth`/`mdiMapMarkerOutline` + texte, séparés par nom, en `caption` discret) directement sous le titre "RÉSUMÉ" et au-dessus du texte du résumé — sur les deux layouts (mobile et desktop, qui dupliquent déjà ce bloc dans ce fichier plutôt que de partager un sous-composant, cohérent avec l'existant).
- **Nettoyage en cascade** : une fois ce bloc retiré, `ModalConsultLieux.vue`, `ModalAddInfoLieu.vue`, `ModalModifyInfoLieu.vue`, `ModalDeleteInfoLieu.vue` et le composable `useGetLieux.ts` se sont retrouvés totalement orphelins (plus aucun import nulle part dans le code, vérifié par recherche) — supprimés, même logique que les nettoyages précédents (`ParticipantsChart.vue`, `CountriesChart.vue`). La fonctionnalité "lier une photo à un lieu" (via `ModalEditPhoto.vue`, un chemin de code entièrement séparé) n'est **pas** affectée — elle passe directement par `lieuxService.ts`/`GET /api/lieux`, jamais par les composants supprimés. Les routes backend de CRUD sur les fiches-lieux (`POST`/`PUT /api/lieux/...`) n'ont pas été touchées : leurs seuls appelants côté frontend viennent d'être supprimés, elles sont donc désormais inatteignables depuis l'UI, mais les retirer serait une décision de portée plus large (perte de capacité API) que ce qui a été demandé — signalé mais non fait.

---

## Retour utilisateur : fiabilisation de l'extraction EXIF + refonte du modal "Modifier la photo"

> ✅ **Fait et testé** (script de comparaison directe ancienne/nouvelle logique sur un vrai JPEG avec EXIF authentique — GPS, modèle, orientation — issu des fixtures de test d'`exif-parser` ; upload réel via l'API de création d'album pour vérifier le pipeline complet ; Playwright pour le modal : rendu, isolation des lieux entre deux comptes, boutons d'action instantanée avec état persistant vérifié en base).

### 1-3 : extraction EXIF (largeur/hauteur parfois inversées, GPS qui semble ne plus marcher, fiabilité multi-appareils)

**Diagnostic** : l'ancienne fonction `extractExifData()` (backend, `voyages.ts`) utilisait `exif-parser` (package sans mise à jour depuis 2016) avec une logique manuelle pour corriger l'orientation : `largeur = Orientation ∈ {6,8} ? ExifImageHeight : ExifImageWidth` (et inversement). Ce heuristique suppose que **tous** les appareils stockent les pixels "bruts" (non pivotés) avec un tag Orientation à appliquer au moment de l'affichage — ce qui n'est **pas** universel : une partie des téléphones Android enregistrent déjà les pixels correctement orientés et posent `Orientation=1`, tandis que d'autres (iPhone, beaucoup de DSLR) laissent les pixels en orientation capteur et posent 6/8. Selon le modèle exact, cette hypothèse est donc tantôt vraie tantôt fausse — d'où des largeurs/hauteurs parfois inversées, sans lien avec un bug de code à proprement parler mais avec une hypothèse non universelle.

**Corrigé** en déléguant entièrement à `sharp` (déjà utilisé pour le resize juste après, donc aucune nouvelle dépendance) : `sharp(buffer).rotate().metadata()` renvoie les dimensions **déjà correctement orientées**, calculées par libvips — une bibliothèque mature dont c'est le métier, plutôt qu'une réimplémentation maison. Comme c'est exactement le même appel `.rotate()` que celui utilisé pour produire l'image finale, les dimensions stockées correspondent toujours à ce qui sera réellement affiché.

**GPS** : la logique de lecture (`tags.GPSLatitude`/`GPSLongitude`) était en réalité correcte — `exif-parser` calcule bien un signe correct (N/S, E/W) via son option `simplifyValues` (activée par défaut). Le "j'ai l'impression que ça ne marche plus" vient plus probablement d'un facteur externe (photos passées par une appli de partage qui supprime les données GPS par confidentialité, ou simplement des photos sans localisation activée) que d'un bug de parsing — mais la bibliothèque a quand même été remplacée par précaution et pour la raison ci-dessous.

**Fiabilité multi-appareils (Samsung testé, et Apple/autres ?)** : remplacé `exif-parser` par **`exifr`** (activement maintenu, support de formats bien plus large). Vérifié empiriquement : sur un vrai JPEG avec EXIF authentique (Nokia Lumia 820, coordonnées GPS réelles), `exif-parser` et `exifr` extraient des valeurs **identiques** au bit près (`55.03875583333333, 8.457190555555554`) — `exifr` n'est donc pas moins précis, seulement mieux maintenu et plus tolérant aux formats.

**Point important découvert en testant, à traiter séparément si besoin** : les photos au format **HEIC** (format par défaut de l'appareil photo iPhone depuis iOS 11) ne peuvent **pas** être traitées par l'installation actuelle de `sharp` — vérifié directement (`sharp.format.heif.input.fileSuffix` ne liste que `.avif`, pas `.heic` ; le binaire libvips préconstruit utilisé ici n'embarque pas le décodeur HEIC, probablement pour des raisons de licence du codec H.265). Ça ne concerne pas que l'extraction EXIF : **l'upload entier échouerait** pour un HEIC brut (le resize `sharp(buffer).rotate().resize()...` plante avant même d'arriver à l'extraction EXIF). Un iPhone dont l'appareil photo est resté sur le réglage par défaut ("Le plus compatible" n'est pas activé) enverrait donc des HEIC qui échoueraient à l'upload. Ce n'est pas corrigé dans ce tour (ajouter un décodeur HEIC est un chantier à part — nouvelle dépendance native, tests dédiés) mais explicitement signalé : à traiter si des utilisateurs Apple rencontrent des échecs d'upload.

**Nettoyage** : `exif-parser` désinstallé, ses fichiers de déclaration de types custom (`exif-parser.d.ts`, `interfaces/ITags.ts`) supprimés (`exifr` fournit ses propres types officiels).

### 4-12 : refonte du modal "Modifier la photo" (`ModalEditPhoto.vue`)

- **4 — Champs techniques rendus non modifiables** : "Taille (Mo)", "Longueur", "Largeur" (+ le bouton d'inversion) retirés du formulaire ; affichés à la place en lecture seule, en une ligne discrète ("1278 × 720 px · 0,31 Mo") sous les champs Titre/Modèle.
- **5 — Redesign visuel** : sections regroupées avec des `v-divider` entre chaque bloc logique (infos générales / localisation & date / taille d'affichage / associations / actions rapides), plutôt que la soupe de `v-row`/`v-col` sans hiérarchie visuelle de l'ancienne version.
- **6-8 — Textes d'aide** ajoutés sous les champs concernés, avec le style déjà établi cette session (`font-italic`, `grey700`, `0.7rem`) : taille d'affichage ("uniquement pour PC" repris tel quel dans le texte), adresse liée et lieu lié — textes fournis par l'utilisateur, repris quasi mot pour mot.
- **8, bug corrigé au passage** : le champ "Associer à un lieu" chargeait `getAllLieux()` sans le paramètre `username` — même bug que celui déjà corrigé pour les adresses (`loadAddresses`) deux tours plus tôt dans cette session, manqué à l'époque pour les lieux. Corrigé de la même façon (`getAllLieux(authStore.currentUsername)`). Vérifié avec deux comptes jetables : le lieu du second compte n'apparaît plus dans le dropdown du premier.
- **9-10 — Boutons d'action instantanée** : "Photo principale"/"Photo affichée sur la page d'accueil" (cases à cocher Oui/Non) remplacés par deux boutons ("Faire de cette photo la photo de couverture de l'album" / "Afficher cette photo dans vos photos principales") qui sauvegardent **immédiatement** au clic (pas d'attente du "Confirmer" global) via un appel `PATCH` minimal (`{isMain: true}` ou `{isDisplayedOnHomePage: true}, plutôt que tout le formulaire — le backend fusionne déjà les champs partiels sur la ligne existante). Pendant l'appel : `loading`sur le bouton. Une fois fait : coche verte affichée en permanence + bouton désactivé — état dérivé directement de`form.isMain`/`form.isDisplayedOnHomePage`, donc correct dès l'ouverture du modal si la photo était déjà sélectionnée. L'exclusivité de la photo de couverture (une seule par album) était déjà gérée côté backend (`modifyPhotoMeta` désélectionne les autres photos dans une transaction) — juste jamais exposée comme action isolée côté UI jusqu'ici.
  - Type de `modifyPhotoEndpoint` assoupli de `IPhoto` à `Partial<IPhoto>` pour permettre ces payloads partiels (reflète ce que le backend acceptait déjà).
- **11 — Section dédiée** : les deux boutons vivent dans une carte `tonal` à part ("Actions rapides"), avec un `v-divider` entre les deux et un autre séparant la section du reste du formulaire.
- **12 — Texte d'intro** en haut du modal (texte normal, pas une aide en petit) encourageant à renseigner un maximum d'informations, avec les bénéfices concrets énumérés (carte, fiches enrichies, recherche) plutôt qu'une formulation vague.

---

## Bug trouvé en discutant : la card de l'album ne reflétait pas la nouvelle couverture sans recharger la page

> ✅ **Fait et testé** (Playwright, album à 2 photos : changement de couverture via le bouton d'action rapide, vérifié que l'image de la card en haut de la page se met à jour immédiatement, sans rechargement).

Après clic sur "Faire de cette photo la photo de couverture de l'album", le backend met bien à jour `voyages.picture` en base (déjà vérifié lors de l'implémentation initiale du bouton) — mais rien ne rafraîchissait la valeur déjà chargée en mémoire côté frontend (`voyageInfo.picture`, affichée par la `VoyageCard` en haut de la page). Le callback `onPhotoUpdated` de `editPhoto()` (`VoyageConsultPage.vue`) ne mettait à jour que le tableau `photos` (la liste "Toutes les photos"), jamais `voyageInfo`.

**Corrigé** : quand la photo mise à jour a `isMain: true`, le callback met maintenant aussi à jour `voyageInfo.value.picture` avec l'URL de cette photo, et désélectionne localement `isMain` sur les autres photos du tableau (cohérent avec le backend, qui ne permet qu'une seule photo principale par album).

**Question posée en parallèle, pas un bug** : "si je clique sur le bouton depuis une photo mais que je clique sur Annuler, ça la laisse [changée], c'est réglable ?" — Oui c'est réglable, mais ça irait à l'encontre de ce qui avait été explicitement demandé pour ce bouton (sauvegarde immédiate au clic, indépendante du "Confirmer"/"Annuler" du reste du formulaire — la coche verte qui "reste affichée" en est la preuve). Rendre "Annuler" capable de défaire une action déjà confirmée et affichée comme validée serait un changement de comportement, pas une correction — pas fait sans confirmation explicite.

---

## Retour utilisateur : modal de suppression d'une photo repris sur le modèle de celui de l'album

> ✅ **Fait et testé** (Playwright : modal ouvert depuis la grille de photos d'un album, rendu conforme au modèle de `ModalDeleteVoyage.vue`).

`ModalDeletePhoto.vue` utilisait encore l'ancien style générique de `BaseDialog` (en-tête bordé, actions alignées à droite) — repris avec exactement le même patron que le modal de suppression d'album redessiné plus tôt cette session : badge circulaire rouge pâle avec icône poubelle, titre centré, description courte, encart d'avertissement "Attention, cette suppression est définitive.", deux boutons pleine largeur. Mêmes styles réutilisés à l'identique (`.delete-photo-*`, `card-class="rounded-xl"`) pour cohérence visuelle entre les deux modals de suppression de l'app.

---

## Retour utilisateur : compteur de commentaires + modification des siens + suppression sur ses propres albums

> ✅ **Fait et testé** (Playwright, deux comptes jetables — propriétaire d'album + un autre utilisateur qui commente — puis un troisième compte pour vérifier la modification : compteur affiché avant dépliage, icônes crayon/croix correctement réparties selon qui peut faire quoi, suppression du commentaire d'autrui par le propriétaire vérifiée, modification de son propre commentaire vérifiée avec le texte réellement mis à jour et le marqueur "(modifié)").

Bonne nouvelle en creusant : le backend (`comments.ts`) gérait déjà **entièrement** les trois règles demandées — modification réservée à l'auteur (+ admin), suppression autorisée pour l'auteur, le propriétaire de l'album concerné, ou un admin (`getTargetOwnership` recalculé à chaque requête, pas de confiance aveugle dans ce que le frontend prétend). Le service frontend (`commentsService.ts`) avait même déjà une méthode `update()` prête à l'emploi. Il ne manquait que le câblage côté UI.

- **Compteur affiché sur le bouton "Commentaires"** : `VoyageConsultPage.vue` charge maintenant le nombre de commentaires dès l'ouverture de la page (pas besoin de déplier le fil, qui ne se monte — et donc ne charge ses propres commentaires — qu'une fois déplié). `CommentThread.vue` émet ensuite un événement (`count-change`) à chaque changement de sa propre liste de commentaires (`watch` sur le tableau), pour que le compteur du bouton reste synchronisé une fois le fil déplié, sans dépendre d'un rechargement.
- **Modifier son propre commentaire** : nouvelle icône crayon à côté de la croix de suppression, visible uniquement sur ses propres commentaires (`comment.username === currentUsername`, + admin). Édition en ligne (le texte devient un `textarea` pré-rempli avec Enregistrer/Annuler) plutôt qu'une popup séparée. Un badge "(modifié)" apparaît à côté de la date une fois édité (le backend renvoyait déjà `editedAt`, jamais affiché jusqu'ici).
- **Le propriétaire de l'album peut supprimer les commentaires des autres** : la logique de `CommentThread.vue` le permettait déjà via sa prop `isTargetOwner`, jamais transmise depuis la page de détail d'un album. Pour la renseigner correctement, la réponse de `GET /api/voyages/by-folder/:folder` inclut désormais le nom d'utilisateur du propriétaire de l'album (`ownerUsername`, via une jointure sur `users` — donnée non sensible, déjà visible ailleurs comme l'URL du profil). `VoyageConsultPage.vue` compare ce nom à l'utilisateur connecté (`isOwnAlbum`) et le transmet à `CommentThread`.
- **Portée délibérément limitée** : le propriétaire de l'album peut supprimer un commentaire d'autrui, mais pas le modifier — cohérent avec ce que le backend autorisait déjà et avec ce qui a été demandé (modifier le contenu de quelqu'un d'autre n'aurait pas de sens).

---

## Retour utilisateur : icônes modifier/supprimer d'un commentaire déplacées à côté de la date

> ✅ **Fait et testé** (Playwright, capture d'écran du fil de commentaires : icônes crayon/croix directement à droite de la date, resserrées).

Demande : les icônes crayon (modifier) et croix (supprimer) d'un commentaire, jusque-là en bout de ligne, devaient être déplacées juste après la date, avec un espacement resserré. `CommentThread.vue` : le bloc d'icônes (`v-if="editingId !== comment.id && (canEdit(comment) || canDelete(comment))"`) a été repositionné dans la même ligne flex que le nom d'auteur et la date, juste après `formatCommentDate`, avec `class="ga-1 ml-n1"` pour un espacement serré plutôt que poussé à droite par `justify-space-between`.

---

## Retour utilisateur : limite de caractères et de lignes sur le champ Commentaire

> ✅ **Fait et testé** (Playwright, compte jetable : collage de 600 caractères tronqué à 500 avec compteur "500 / 500" visible, collage de 8 lignes tronqué à 6 ; API testée en direct — requête de 600 caractères et requête de 8 lignes toutes deux rejetées en 400 avec le message d'erreur attendu, requête valide acceptée en 201).

Même demande et même mécanique que pour le champ Résumé ([[Retour utilisateur : limite de caractères et de lignes sur le champ Résumé]] plus haut) : 500 caractères, 6 lignes maximum.

- Réutilisation directe des props `maxLength`/`maxLines` de `BaseInputTextarea.vue` (déjà existantes, aucune modification du composant partagé) : `:max-length="500" :max-lines="6"` ajoutés aux deux `BaseInputTextarea` de `CommentThread.vue` — le champ de nouveau commentaire et le champ d'édition en ligne d'un commentaire existant.
- **Défense en profondeur côté backend** (`comments.ts`) : nouvelle fonction `validateCommentBody()` (`COMMENT_MAX_LENGTH = 500`, `COMMENT_MAX_LINES = 6`), appelée dans `create` et `update`, juste après la vérification "commentaire non vide" déjà existante.

---

## Retour utilisateur : "ADRESSES" déplacé dans le dropdown du profil (renommé "MES ADRESSES")

> ✅ **Fait et testé** (Playwright, compte jetable : aucun bouton "Adresses" au niveau supérieur de la navbar desktop, entrée "MES ADRESSES" présente et cliquable dans le dropdown "Profil", capture d'écran à l'appui).

Suite logique du regroupement "Photos" → dropdown "Profil" fait plus tôt cette session (`AppNavDesktop.vue`) : "Adresses" était resté un bouton isolé à côté du dropdown "Profil" et du bouton "Explorer". Retiré de la navbar de premier niveau et ajouté comme dernière entrée du dropdown "Profil" (`profileItems`), avec le même style de libellé majuscule que les autres entrées ("MON PROFIL", "MES PHOTOS", "MES ALBUMS", "MON GLOBE") : "MES ADRESSES", même icône fourchette/couteau qu'avant (`mdiSilverwareForkKnife`), même route (`RouteName.ADRESSES`). La fonction `goToAdressesPage()` devenue inutile a été supprimée.

**Portée** : changement limité à `AppNavDesktop.vue` (nav desktop, seule à utiliser le pattern "dropdown"). La nav mobile (`AppNavMobile.vue`) garde son onglet "Adresses" dédié dans la barre du bas — elle n'a pas de dropdown "Profil" équivalent (l'onglet "Profil" y navigue directement, sans menu), donc non concernée par la demande.

---

## Bug trouvé en discutant : texte invisible sur l'état vide de la page Globe en thème clair

> ✅ **Fait et testé** (styles calculés via Playwright plutôt qu'une capture d'écran — l'environnement de test rend mal le canvas Cesium/WebGL en headless : avant correction, titre et sous-titre en `rgb(13, 13, 13)` — quasi noir — sur un fond `rgba(20, 20, 30, 0.85)` — quasi noir aussi ; après correction, titre, sous-titre et icône tous en `rgba(255, 255, 255, 0.95)`, lisibles sur ce fond).

Signalé par l'utilisateur : le message "Aucune photo géolocalisée pour l'instant" (page Globe, quand un compte n'a aucune photo géolocalisée) n'était pas lisible en thème clair.

**Root cause** : `PhotoGlobeCesium.vue`, bloc `.globe-empty-state` — le panneau qui affiche ce message se superpose au globe et garde volontairement un fond sombre translucide fixe (`rgba(20, 20, 30, 0.85)`), peu importe le thème choisi par l'utilisateur (cohérent avec le panneau d'instructions juste à côté, `.cesium-instructions`, qui fait la même chose). Une règle était censée forcer le texte en blanc dans ce panneau (`:deep(#typography) { color: rgba(255,255,255,0.95) !important }`), et fonctionnait bien en thème sombre — mais elle était écrite **imbriquée** à l'intérieur du bloc `.globe-empty-state { ... }`, alors que ce `<style scoped>` n'utilise aucun préprocesseur (pas de `lang="scss"`). Cette imbrication n'est pas du CSS valide sans préprocesseur : elle ne compile jamais en une règle réelle, et est silencieusement absente du CSS final (vérifié directement en interrogeant `document.styleSheets` dans le navigateur — la règle n'y figurait pas du tout). Résultat : le texte retombait sur la couleur par défaut de `BaseTypography` (`black900`), qui vaut un noir profond en thème clair — d'où l'invisibilité — et une teinte claire suffisamment lisible par coïncidence en thème sombre (l'app y bascule `black900` vers une valeur proche du blanc), ce qui explique que le bug soit resté invisible jusqu'ici.

**Correctif** : la règle de couleur forcée a été sortie du bloc imbriqué et réécrite en sélecteur de premier niveau (`.globe-empty-state :deep(.v-icon), .globe-empty-state :deep(#typography) { color: rgba(255,255,255,0.95) !important }`), qui compile correctement quel que soit le thème actif.

---

## Retour utilisateur : limites 100 photos / 1 Go étendues à l'ajout de photos sur un album existant

> ✅ **Fait et testé** (compte jetable, album seedé directement en base pour simuler différents états : à 96/100 photos, une tentative d'ajout de 5 photos rejetée côté API — `"Maximum 100 photos par album (96 déjà présentes)"` ; à ~1,03 Go, une tentative d'ajout d'un fichier de 100 Mo rejetée — `"La taille totale des photos de l'album ne peut pas dépasser 1 Go"` ; côté UI, modal ouvert sur cet album à 1,03 Go : compteur affichant correctement le total de l'album ("1/100 fichier(s) — 1.03 Go / 1 Go"), message bloquant affiché à la place de la zone de dépôt ; sur un album vide, deux sélections de fichiers successives (2 puis 3) vérifiées comme cumulatives — 5/100 au total, aucun fichier perdu).

Question de l'utilisateur, en creusant l'ajout de photos sur un album déjà existant (bouton "Ajouter des photos" sur la page de détail, différent du wizard de création) : les limites de 100 photos / 1 Go posées plus tôt cette session étaient-elles bien appliquées ici aussi ? Réponse à l'époque : non — portée initialement limitée à la création (`AddAlbumPage.vue` / `createVoyage`), jamais étendue à `ModalAddPhotos.vue` / `addPhotosToVoyage`. Demande de l'utilisateur : combler cet écart.

- **`ModalAddPhotos.vue`** entièrement repris sur le modèle de l'étape "photos" du wizard de création : compteur "X/100 fichier(s) — Y / 1 Go" toujours visible, zone de dépôt remplacée par un message bloquant explicite une fois une limite atteinte, liste des fichiers sélectionnés repliable (10 affichés, "Voir plus"/"Voir moins"), et correction du même bug "remplace au lieu d'ajouter" déjà corrigé dans le wizard mais jamais porté ici (rouvrir le sélecteur ajoutait — remplaçait en réalité — la sélection précédente).
- **Différence clé avec le wizard** : les limites portent ici sur l'**album dans son ensemble**, pas seulement sur le lot en cours d'ajout — un album qui a déjà 96 photos ou 900 Mo ne doit plus pouvoir en recevoir qu'à hauteur de la marge restante. `VoyageConsultPage.vue` transmet au modal le nombre de photos déjà présentes et leur taille cumulée (`existingPhotosCount`, `existingTotalSizeBytes`, calculés depuis la liste de photos déjà chargée pour la page) ; le modal les additionne à sa propre sélection pour calculer compteur, troncature et message bloquant.
- **Défense en profondeur côté backend** (`addPhotosToVoyage`) : nouvelle requête `SELECT COUNT(*), SUM(size) FROM photos WHERE voyage_folder = ...` avant tout traitement des fichiers reçus, comparée à `MAX_PHOTOS_PER_VOYAGE` (100, nouvelle constante — jusqu'ici seul `upload.array('photos', 100)` de multer plafonnait, mais uniquement par requête, jamais par rapport au total déjà en base) et `PHOTOS_MAX_TOTAL_SIZE_BYTES` (1 Go, déjà défini pour `createVoyage`, réutilisé ici). Rejette en 400 avant tout traitement d'image si l'ajout ferait dépasser l'une des deux limites.

---

## Bug trouvé en discutant : dimensions non pivotées + coordonnées GPS NaN pour certaines photos

> ✅ **Fait et testé** (photo réelle Samsung fournie par l'utilisateur, Orientation EXIF=6 et bloc GPS présent mais vide — cas jamais couvert par `starfish.jpg`, le fixture utilisé pour valider la migration EXIF plus tôt cette session : upload via l'API réelle, `largeurPX`/`longueurPX` corrigés de `4032×2268` à `2268×4032`, `latitude`/`longitude` à `0` au lieu de `NaN`/`null` ; image effectivement stockée sur R2 vérifiée visuellement, correctement orientée — confirmant que seules les métadonnées étaient fausses, pas l'image elle-même ; non-régression vérifiée sur `starfish.jpg` — Orientation=1, coordonnées GPS réelles toujours extraites correctement).

L'utilisateur a fourni une photo réelle de son téléphone Samsung pour un usage sans rapport (analyse visuelle) — l'occasion de vérifier une nouvelle fois, sur un vrai fichier inédit, si la migration EXIF faite plus tôt cette session (cf. "Retour utilisateur : fiabilisation de l'extraction EXIF + refonte du modal 'Modifier la photo'", plus haut) tenait toujours. Elle ne tenait qu'à moitié : deux bugs distincts découverts sur ce fichier précis, tous deux dans `extractExifData` (`voyages.ts`).

**Bug 1 — dimensions jamais pivotées** : le code utilisait `sharp(buffer).rotate().metadata()`, en confiance dans le commentaire du code ("sharp/libvips applique le pivot EXIF de façon fiable"). Mais `.metadata()` ne matérialise jamais les pixels : `.rotate()` met en file d'attente une transformation qui ne s'applique qu'au traitement réel de l'image (`.toBuffer()`/`.toFile()`), jamais à une simple lecture de métadonnées. Pour toute photo avec une orientation à 90°/270° (tag EXIF 5, 6, 7 ou 8 — courant aussi bien sur Android que sur iPhone), la largeur et la hauteur stockées en base restaient donc les dimensions **brutes non pivotées**, pas celles réellement affichées. Sur la photo fournie (portrait réel 2268×4032, taguée Orientation=6), l'app aurait stocké 4032×2268 — inversé. **Corrigé** : matérialisation réelle du pivot via `.rotate().raw().toBuffer({ resolveWithObject: true })` (sortie `raw`, sans recompression JPEG, uniquement pour lire les dimensions post-rotation dans `info.width`/`info.height`) — capture précisément ce qu'un visualiseur afficherait, sans réintroduire de logique de swap manuelle par valeur de tag (justement ce que la migration précédente cherchait à éviter).

**Bug 2 — coordonnées GPS `NaN` au lieu de "pas de localisation"** : certains téléphones (observé ici sur ce Samsung) écrivent un bloc GPS EXIF même quand la localisation était désactivée à la prise de vue — la structure existe, mais les valeurs sont absentes. `exifr.gps()` renvoie alors `{ latitude: NaN, longitude: NaN }` plutôt que `null` : un objet "vérité" qui passait le test `if (gps)` existant et propageait `NaN` jusqu'en base. `JSON.stringify` sérialise silencieusement `NaN` en `null` dans la réponse API, ce qui cassait plusieurs filtres frontend "cette photo a-t-elle une localisation ?" bâtis sur `photo.latitude !== 0` (vrai quand la valeur est `null`, faussement positif) — notamment `VoyageConsultActionBar.vue`. **Corrigé** : `Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude)` avant d'accepter les valeurs, sinon conservation du `0, 0` par défaut déjà utilisé ailleurs dans l'app comme convention "pas de coordonnées".

**Non couvert par `starfish.jpg`** (le fixture utilisé pour valider la migration précédente) : cette photo réelle a une Orientation=1 (pas de pivot nécessaire) et de vraies coordonnées GPS non nulles — elle ne pouvait donc démontrer ni l'un ni l'autre de ces deux bugs, tous deux invisibles sans un fichier couvrant ces cas précis (orientation pivotée + bloc GPS vide).

---

## Bug signalé par l'utilisateur : "Retourner à la liste des albums" ne fonctionnait pas depuis le détail d'un album

> ✅ **Fait et testé** (Playwright, compte jetable : clic sur le bouton depuis `/album/:folder`, navigation effective vers `/u/<username>/albums`, aucune erreur console — contre `Uncaught Error: Missing required param "username"` avant correction, capturée en direct par l'utilisateur dans sa console navigateur).

**Root cause** : `VoyageCard.vue`, fonction `goToVoyagesList()` — utilisait `route.params.username` pour construire la navigation vers la liste des albums. Or ce bouton n'apparaît que sur la page de détail d'un album (`isVoyageConsultPage`), dont la route est `/album/:folder` — **sans paramètre `username`** (cf. le bug corrigé plus tôt cette session sur l'absence de ce paramètre, qui avait nécessité l'ajout de `ownerUsername` à `IVoyage`). `route.params.username` valait donc toujours `undefined`, et `router.push` vers une route qui exige ce paramètre (`/u/:username/albums`) levait une erreur bloquante au clic.

**Correctif** : `props.cardInfos.ownerUsername ?? authStore.currentUsername` — `VoyageCard.vue` reçoit déjà `voyageInfo` (qui inclut `ownerUsername` depuis le correctif précédent) en tant que `cardInfos` depuis `VoyageConsultActionBar.vue`. Repli sur l'utilisateur courant si `ownerUsername` est absent (garde défensive, ne devrait pas arriver en pratique).

---

## Retour utilisateur : structure de la navbar desktop repartagée entre "Profil" / "Mes Photos" / "Mes Adresses"

> ✅ **Fait et testé** (Playwright, compte jetable : navbar affichant "Profil" (dropdown, "Mon profil" seul), "Mes Photos" (dropdown : Mes Photos / Mes Albums / Mon Globe), "Mes Adresses" (bouton simple), "Explorer" — capture d'écran à l'appui).

Retour en arrière explicite sur les deux regroupements faits plus tôt dans la session (fusion de "Photos" puis d'"Adresses" dans le dropdown "Profil") : l'utilisateur a demandé de séparer à nouveau. `AppNavDesktop.vue` :

- `profileItems` réduit à sa seule entrée d'origine, "MON PROFIL".
- Nouveau computed `photosItems` (MES PHOTOS, MES ALBUMS, MON GLOBE) porté par un nouveau `BaseMenuLink` dropdown dédié "Mes Photos", positionné juste après "Profil".
- "Mes Adresses" redevient un bouton simple (non-dropdown) juste après, `goToAdressesPage()` restaurée.
- Ordre final : Profil · Mes Photos · Mes Adresses · Explorer.

---

## Retour utilisateur : "Supprimer les notes" utilisait encore un `confirm()` natif du navigateur

> ✅ **Fait et testé** (Playwright, compte jetable avec notes : aucun dialogue natif du navigateur déclenché au clic — écouteur `page.on('dialog', ...)` resté silencieux —, modal personnalisé affiché avec le texte attendu, "Annuler" laisse les notes intactes, "Supprimer" les supprime bien).

Signalé par l'utilisateur : le bouton "Supprimer les notes" sur le détail d'un album n'était "pas bon" — il voulait le même traitement que "Supprimer l'album" ("iso supprimer l'album"). En creusant : `useDeleteVoyageNotes.ts` appelait encore `confirm()` (popup native du navigateur) avant de supprimer — exactement le pattern que l'utilisateur avait fait remplacer plus tôt cette session pour la suppression d'album, jamais porté ici.

- **`useDeleteVoyageNotes.ts`** : `confirm()` natif retiré — le composable ne fait plus que l'appel de suppression, la confirmation se fait désormais via un modal applicatif (même changement de responsabilité que `useDeleteVoyage.ts` avait déjà reçu).
- **Nouveau `ModalDeleteNotes.vue`** : repris à l'identique du patron visuel de `ModalDeleteVoyage.vue` (badge circulaire rouge pâle, titre centré, encart d'avertissement "Attention, cette suppression est définitive.", deux boutons pleine largeur) — mêmes styles, adaptés au contexte notes (icône `mdiNoteRemoveOutline`, texte précisant que seules les notes sont supprimées, pas les photos).
- `VoyageConsultPage.vue` : le bouton "Supprimer les notes" ouvre désormais ce modal (`openDeleteNotesModal()`) au lieu d'appeler la suppression directement.

---

## Retour utilisateur : espacement entre "Supprimer les notes" et "Supprimer l'album"

> ✅ **Fait et testé** (capture d'écran : espace visible entre les deux boutons, plus de risque de clic accidentel sur le mauvais bouton destructif).

Demande explicite : un peu plus d'espace entre ces deux boutons adjacents (tous deux rouges/destructifs, juste à côté l'un de l'autre). `class="ml-3"` ajoutée sur le bouton "Supprimer l'album".

---

## Bug signalé par l'utilisateur : la carte du haut s'affichait même sans aucune photo géolocalisée

> ✅ **Fait et testé** (Playwright, compte jetable : album avec une seule photo sans coordonnées GPS → carte absente du DOM ; même album après ajout d'une photo avec coordonnées réelles → carte apparaît).

**Root cause** : `VoyageConsultActionBar.vue` — la version mobile de la carte était déjà correctement gardée par `v-if="photosWithLoc.length"` (uniquement les photos géolocalisées), mais la version desktop (bloc `#right-side` de la mise en page desktop) utilisait `v-if="props.photos && !lgAndDown"` — vérifiait seulement qu'il existe des photos, sans tenir compte du fait qu'elles soient géolocalisées ou non. Un album avec des photos mais aucune coordonnée GPS affichait donc quand même la carte (vide).

**Correctif** : condition alignée sur celle déjà utilisée côté mobile — `v-if="photosWithLoc.length && !lgAndDown"`.

---

## Retour utilisateur : follow (remplace les amis), comptes privés, albums "abonnés" et notifications

> ✅ **Fait et testé** (backend en curl, 3 comptes jetables A/B/C : follow immédiat sur compte public + notification reçue ; commentaire refusé tant que non-abonné même sur du contenu public (403), autorisé après follow ; like toujours autorisé sans follow ; compte B basculé privé, demande de C en attente (`status: 'pending'`), notification `follow_request` reçue par B avec le bon acteur, acceptation par B → vrai follow créé + notification `follow` reçue par C ; album `visibility: 'followers'` visible par un abonné, invisible pour un non-abonné (404) ; album `visibility: 'private'` invisible même à un abonné, visible seulement par le propriétaire ; photo d'un album privé refusée en écriture pour `isDisplayedOnHomePage=true` (400) ; bascule d'un album public déjà marqué page d'accueil vers privé → decochée automatiquement en cascade (vérifié en base) ; suppression d'un follower depuis l'API. Frontend en Playwright : cloche de notifications avec badge et texte contextuel par type, popup "Abonnés" listant un follower avec bouton "Retirer" fonctionnel, toggle "Compte privé" affiché dans le formulaire de profil).

Demande large de l'utilisateur : remplacer le système d'amis existant par un follow façon Instagram (asymétrique, avec option compte privé/demande d'approbation), permettre de consulter/gérer ses abonnés-abonnements depuis son profil, restreindre les commentaires (pas les likes) aux abonnés du propriétaire, redéfinir la visibilité "privée" des albums comme "visible par mes abonnés" tout en gardant un vrai mode "seulement moi", et ajouter un système de notifications (commentaire, like, follow, demande de follow) dans la navbar. Discussion préalable en mode plan pour cadrer une demande de cette taille.

**Découverte en explorant le code, avant de commencer** : une bonne partie de l'infrastructure follow existait déjà, à l'état dormant — une table `follows` unidirectionnelle et ses routes (`follow`/`unfollow`/`getFollowers`/`getFollowing`) étaient déjà complètes côté backend et service frontend, mais `getFollowers`/`getFollowing` n'étaient utilisées nulle part dans l'UI, et les compteurs abonnés/abonnements du profil n'étaient pas cliquables. Le système d'amis de la Phase 4 (voir plus haut) gérait, lui, le palier de visibilité `friends` — 0 amitié acceptée en base au moment du changement (1 seule "declined"), donc aucune perte de données réelle à sa suppression.

**Système d'amis retiré, remplacé par le follow**

- Table `friendships`, route `backend/src/routes/friendships.ts`, `src/services/friendshipsService.ts`, `src/composables/users/useFriendship.ts` supprimés. Boutons de demande d'ami retirés de `HomeFollowBar.vue`/`HomePage.vue`. `friendshipStatus`/`friendshipId` retirés de `PublicProfile` et de la réponse `GET /api/users/:username`. Stub mort `friendCount: 0` (jamais branché, cf. Phase 4) retiré de `meStats`.
- `backend/src/lib/ownership.ts` (chokepoint unique de toute la logique de visibilité, confirmé en explorant le code) : `areFriends()`/`getFriendshipBetween()` remplacés par `isFollowing(followerId, followedId)` (requête directe sur `follows`, relation à sens unique — c'est le _viewer_ qui doit suivre le _propriétaire_, pas l'inverse). `canView()` et `visibilityScope()` mis à jour en conséquence.

**Comptes publics/privés + demandes de follow (nouveau, aucune infra existante)**

- Nouvelle colonne `users.is_private` (défaut `false`). Toggle "Compte privé" ajouté dans `ModalEditProfile.vue`, avec le texte d'aide "Les demandes de suivi devront être approuvées par vous avant que quelqu'un puisse vous suivre."
- Nouvelle table `follow_requests` (même forme que `follows` — pas de colonne statut : refuser = supprimer la ligne, comme Instagram, pas de trace "declined" conservée).
- `POST /api/users/:username/follow` : suit immédiatement si le compte cible est public (comportement inchangé) ; sinon crée une ligne `follow_requests` et répond `{ status: 'pending' }`. `DELETE .../follow` annule la demande en attente s'il y en a une, sinon se désabonne — un seul bouton, un seul endpoint, gère les deux cas.
- Nouveau `POST /api/users/:username/follow-requests/respond` (`{status: 'accepted'|'declined'}`, réservé au destinataire de la demande) — sur acceptation, déplace la ligne vers `follows` et notifie le demandeur.
- `GET /api/users/:username` renvoie désormais `isPrivate` et `followStatus: 'none' | 'pending' | 'following'` (remplace l'ancien booléen `isFollowing`).
- Bouton de suivi à 3 états dans `HomeFollowBar.vue` : "Suivre" / "Demande envoyée · Annuler" / "Ne plus suivre" — répond directement à _"si user A est abonné à user B... il doit voir qu'il est abonné et pouvoir se désabonner depuis là"_.

**Abonnés/abonnements consultables et gérables depuis le profil**

- Les stats "abonnés"/"abonnements" de `HomeFollowBar.vue` sont désormais cliquables et ouvrent un nouveau `ModalFollowList.vue`, qui réutilise directement `getFollowers`/`getFollowing` (déjà existants côté API, jamais consommés côté UI jusqu'ici). Chaque ligne propose "Ne plus suivre" (liste "abonnements") ou "Retirer" (liste "abonnés", uniquement sur son propre profil — nouvel endpoint `DELETE /api/users/:username/followers/:followerUsername`).

**Visibilité des albums redéfinie : public / abonnés / privé**

- Nouvelle valeur de visibilité `'followers'` pour les albums (remplace `'friends'` dans les formulaires d'album uniquement — `AddAlbumPage.vue` et `VoyageFormFields.vue`, désormais alimentés par une constante partagée `src/views/voyagesPage/constants/albumVisibilityOptions.ts`, qui élimine une duplication de tableau d'options existant en double). `'private'` reste **strictement inchangé** : visible du seul propriétaire, aucun abonné n'y a accès — cette distinction a été précisée explicitement par l'utilisateur en cours de discussion.
- **Portée limitée aux albums** (décision actée avec l'utilisateur) : photos, adresses et lieux gardent leur ancien système à 3 paliers (`public`/`friends`/`private`) inchangé, `'friends'` y devient simplement un palier orphelin (plus aucun moyen de le satisfaire, retombe sur "propriétaire uniquement" dans `canView`) — accepté comme conséquence du choix de scope.
- **Migration ponctuelle** des 3 albums + 88 photos qui étaient en `visibility='friends'` avant ce changement : basculés en `'public'` (décision explicite de l'utilisateur, plutôt que de les rendre invisibles à tout le monde le temps qu'ils regagnent des abonnés).

**Commenter nécessite de suivre le propriétaire (les likes non)**

- `backend/src/routes/comments.ts`, `create` : après le check `canView` existant (qui gère déjà la visibilité de l'album), ajout d'un check supplémentaire — le commentateur doit suivre le propriétaire du contenu, **quelle que soit la visibilité, y compris publique** (sauf le propriétaire lui-même et un admin). `likes.ts` n'a délibérément reçu aucune contrainte équivalente — liker un contenu public reste possible sans suivre son propriétaire, conformément à la demande.

**Nouveau garde-fou, ajouté en cours de discussion** : un album `'private'` ne peut avoir aucune de ses photos marquées "affichée sur la page d'accueil" (`isDisplayedOnHomePage`) — cohérent avec le fait que cette page est visible par d'autres. Deux mécanismes complémentaires dans `backend/src/routes/voyages.ts` :

- Bascule d'un album vers `'private'` (`modifyVoyageInDataVoyages`) : la même requête qui cascade déjà la visibilité vers les photos décoche désormais aussi `isDisplayedOnHomePage` sur toutes ses photos.
- Tentative d'activer ce champ sur une photo d'un album déjà privé (`modifyPhotoMeta`) : rejetée en 400 — premier garde-fou d'écriture sur ce champ, qui n'était jusqu'ici vérifié qu'à la lecture (`visibilityScope`).
- Côté frontend, `ModalEditPhoto.vue` reçoit une nouvelle prop `voyageVisibility` (transmise par `VoyageConsultPage.vue`, qui a déjà l'info sous la main) : le bouton "Afficher cette photo dans vos photos principales" est désactivé avec un texte d'explication si l'album est privé.

**Notifications** (commentaire, like, follow, demande de follow)

- Reprend directement le design déjà écrit dans la Phase 7 (jamais implémenté), réduit aux 4 types demandés (`follow`, `follow_request`, `like`, `comment` — pas de `friend_request`/`friend_accept`/`message`, hors périmètre). Nouvelle table `notifications`, écriture non-bloquante (`try { writeNotification(...) } catch`, jamais d'échec de l'action principale à cause d'une notif) ajoutée en effet de bord dans `usersRoutes.follow`, `respondFollowRequest`, `likesRoutes.create`, `commentsRoutes.create` — jamais si l'acteur est le destinataire (pas de notif sur ses propres actions).
- **Pas de websocket** : polling toutes les ~25s du compteur non-lu (`GET /api/notifications/unread-count`), liste complète chargée à l'ouverture du dropdown seulement — cohérent avec le reste de l'architecture, entièrement REST, aucune brique d'infra nouvelle. Le polling suit l'état de connexion (démarré/arrêté via un `watch` sur `isAuthenticated`), pas le cycle de vie du composant nav (qui reste monté en permanence).
- Nouveau composant partagé `src/components/app/NotificationRow.vue` (texte contextuel par type, avatar, horodatage relatif via `date-fns`/locale `fr`, boutons Accepter/Refuser en ligne pour une demande de follow) — réutilisé à l'identique par `NotificationBell.vue` (desktop, `v-menu` déroulant dans la navbar) et par un nouveau `v-bottom-sheet` dédié dans `AppNavMobile.vue` (pas de slot libre dans la barre du bas à 5 icônes déjà pleine — entrée ajoutée dans le bottom-sheet "Réglages" existant, avec badge, même patron que "Administration").
- Un clic sur une notif comment/like navigue vers l'album concerné — nécessite de résoudre le `folder` (les pages d'album se routent par `folder`, pas par id numérique) ; pour une notif sur une photo, résolu via `photos.voyage_folder` côté requête SQL (`target_folder`, ajouté à la réponse de `GET /api/notifications`).
- **Bug visuel trouvé et corrigé pendant les tests** : l'en-tête du panneau ("Notifications" + "Tout marquer comme lu") se chevauchait — le texte du lien wrappait sur deux lignes faute de `white-space: nowrap`, se superposant visuellement au titre. Corrigé (`text-no-wrap` + `flex-shrink-0` sur le lien, largeur du panneau élargie de 380 à 420px pour plus de confort).

---

## Bug important trouvé en discutant : tous les timestamps de l'app décalés de 2h (fuseau)

> ✅ **Fait et testé** (comparaison directe de l'heure UTC réelle du système contre `NOW()` Postgres et contre le `createdAt` renvoyé par l'API à la création d'une notification fraîche : décalage de ~2h04 confirmé avant correctif, `createdAt` strictement identique à l'heure UTC réelle après correctif, à la seconde près).

Signalé par l'utilisateur sur les notifications ("je viens d'en générer et ça me met 'il y a 2 heures' alors que c'est il y a genre 1 min"), mais la cause est transverse à toute l'application, pas spécifique aux notifications.

**Root cause** : toutes les colonnes de date du schéma sont en `TIMESTAMP` (sans fuseau), et la session Postgres est configurée en UTC (`SHOW timezone` → `GMT`) — le texte brut stocké représente donc bien un instant UTC. Mais le parseur par défaut de `pg` (node-postgres) pour ce type de colonne (OID 1114) construit l'objet `Date` en interprétant ces composants dans le **fuseau local du processus Node** plutôt qu'en UTC. Sur la machine de dev, en `Europe/Paris` (UTC+2 l'été), chaque timestamp lu depuis la base se retrouvait donc décalé de 2h dans le passé. Vérifié directement : `NOW() AT TIME ZONE 'UTC'` renvoyait bien la bonne heure côté Postgres, mais une fois relu par le driver Node, l'objet `Date` obtenu correspondait à 2h plus tôt que l'instant réel.

Ce bug préexistait largement à cette session (présent sur `voyages.created_at`, `comments.created_at`, `likes.created_at`, `follows.created_at`, `users.created_at`...) mais était resté invisible : rien n'affichait de date relative précise avant les notifications (` "il y a 2 minutes"` — `formatDistanceToNow`) ; les autres affichages de date dans l'app sont des dates absolues (`06/07/2024`) où un décalage de 2h ne saute pas aux yeux.

**Correctif** : `backend/src/db.ts`, un seul appel à `pg.types.setTypeParser(1114, ...)` au moment de la création du pool, pour forcer une interprétation UTC explicite du texte brut (`value.replace(' ', 'T') + 'Z'` avant de construire le `Date`) — corrige tous les timestamps de l'app d'un coup, sans migration de schéma ni modification d'aucune requête individuelle.

---

## Retour utilisateur : cliquer sur une notif de like/commentaire ouvre directement la photo (avec ses commentaires)

> ✅ **Fait et testé** (Playwright, deux comptes jetables : B suit A, like + commente une photo de A ; clic sur la notif de commentaire de A ouvre bien `ModalOpenPhoto` sur la bonne photo, avec le commentaire de B visible dans le panneau latéral `PhotoInfo`, sans action supplémentaire — testé à la fois en arrivant d'une autre page et en cliquant la notif alors qu'on consulte déjà l'album concerné, dans les deux cas aucun loader visible et ouverture immédiate de la photo).

Question de l'utilisateur ("possible que user B sache quelle photo a été likée ? Ce serait bien que s'il clique sur la notif... ça lui ouvre l'album correspondant, ouvre le modal de la photo et affiche les commentaires"). En vérifiant l'existant : `PhotoInfo.vue` (panneau latéral de `ModalOpenPhoto.vue`, Phase 5) affiche déjà `LikeButton` + `CommentThread` **par défaut, sans action de l'utilisateur** — il suffisait donc de faire pointer le clic sur la bonne photo précise plutôt que sur l'album en vrac.

- `NotificationRow.vue` : le clic sur une notif dont la cible est une photo (`targetType === 'photo'`) navigue vers l'album avec un query param `?openPhoto=<dbId>` ; une notif de commentaire sur l'album lui-même (pas une photo précise) ajoute `?showComments=1` pour déplier directement le fil de commentaires de l'album.
- `VoyageConsultPage.vue` : à la fin du chargement de l'album (une fois `photos` peuplé), une nouvelle fonction `handleDeepLinkFromNotification()` résout `openPhoto` en cherchant la photo correspondante par `dbId` dans la liste chargée, puis ouvre `ModalOpenPhoto` dessus via la fonction `openPhotoAtIndex` déjà existante ; `showComments` déplie le fil de commentaires de l'album.
- Portée volontairement limitée aux notifs `like`/`comment` — les notifs `follow`/`follow_request` continuent de naviguer vers le profil de l'acteur, inchangé.

**Bugs trouvés juste après par l'utilisateur, corrigés** : deux comportements liés au loader global, signalés en testant la fonctionnalité ci-dessus.

1. _"le loader apparait pendant 2 secondes puis la photo de nouveau"_, à chaque clic sur une notif — même quand la photo s'ouvrait correctement au final. Cause : le nettoyage des query params se faisait via `router.replace({ query: {} })`, qui redéclenche `router.beforeEach` **même pour une navigation vers la même route** (`loaderStore.show()` y est inconditionnel) ; rien dans `VoyageConsultPage.vue` ne masquait ce loader pour ce cas précis (le `folder` ne change pas, donc ni `loadVoyageData` ni son mécanisme de "settling" progressif ne se relance) — il restait affiché jusqu'au timeout de sécurité de `loaderStore` (5s). Corrigé : le nettoyage de l'URL passe désormais par `window.history.replaceState` (ne traverse pas le routeur, donc ne déclenche aucun guard) plutôt que par `router.replace`.
2. _"si je clique sur la notif depuis l'album où est la photo, j'ai le loader pendant 6 secondes et il ne se passe rien"_ — cas où l'utilisateur clique une notif alors qu'il consulte déjà l'album concerné. Cause : `handleDeepLinkFromNotification()` n'était appelée que dans `onMounted` — or rester sur la même route (même `folder`) ne redéclenche ni `onMounted` ni le `watch(folder, ...)`, donc la fonction ne s'exécutait jamais, tout en subissant le même `loaderStore.show()` du guard de navigation (`router.push` déclenché par `NotificationRow.vue` reste une vraie navigation même vers la même route). Corrigé : nouveau `watch(() => [route.query.openPhoto, route.query.showComments], ...)` qui déclenche `handleDeepLinkFromNotification()` à chaque changement de ces query params, peu importe si le composant vient de se monter ou était déjà affiché ; `loaderStore.hide()` appelé explicitement à la fin du traitement pour ce cas où rien d'autre ne l'aurait fait.

---

## Bug trouvé par l'utilisateur : reclic sur la même notif après fermeture de la modale — la photo ne se rouvrait pas

> ✅ **Fait et testé** (Playwright, sur l'album déjà ouvert : premier clic sur la notif → photo affichée ; fermeture (Échap) → modale bien fermée ; reclic sur la **même** notif → photo réaffichée, contre aucune réaction avant correctif).

Root cause : la solution précédente (query params d'URL + `history.replaceState`) désynchronisait `route.query` du routeur Vue — le nettoyage de l'URL ne passant pas par le routeur, celui-ci pensait toujours porter l'ancienne valeur de `openPhoto`. Rejouer la même notif renvoyait donc la **même** valeur de query, que le `watch` sur `route.query.openPhoto` ne considérait pas comme un changement (comparaison par valeur), et ne se redéclenchait donc pas.

**Correctif, remplace entièrement l'approche par query params** : `NotificationRow.vue` émet désormais l'information via l'event bus existant (`bus.emit(EventBusName.NOTIFICATION_DEEP_LINK, {...})`, même mécanisme que `TRIGGER_SEARCH_VOYAGES`) plutôt que via l'URL. `VoyageConsultPage.vue` écoute cet évènement (enregistré dès le `setup()`, avant même le montage, pour ne rien manquer si la navigation arrive d'une autre page) et retient la demande dans `pendingDeepLink` si les photos ne sont pas encore chargées, retentée après `loadVoyageData`. Chaque clic, même sur une notif identique à la précédente, émet un nouvel évènement indépendamment de sa valeur — plus de comparaison par égalité qui pourrait le faire ignorer. Ce changement supprime aussi le besoin de nettoyer l'URL après coup (plus de query param du tout), donc plus aucun risque de redéclencher le loader global par ce biais.

---

## Retour utilisateur : bouton de suppression sur chaque notification

> ✅ **Fait et testé** (Playwright : liste passée de 2 à 1 notification après clic sur l'icône poubelle d'une des deux, le compteur non-lu ajusté en conséquence si elle était non-lue).

- Nouveau `DELETE /api/notifications/:id` (réservé au destinataire).
- `notificationsStore.deleteNotification(id)` — contrairement à `markRead`/`markAllRead` (best-effort, échec silencieux), propage l'erreur à l'appelant : une suppression est une action volontaire et visible, l'utilisateur doit savoir si elle a échoué.
- `NotificationRow.vue` : icône `mdiTrashCanOutline` discrète (grise, vire au rouge au survol) en haut à droite de chaque ligne, à côté de la pastille non-lu, `@click.stop` pour ne pas déclencher la navigation de la ligne elle-même.

---

## Bug trouvé par l'utilisateur : "Map container is already initialized" en rouvrant plusieurs fois la même notif

> ✅ **Fait et testé** (Playwright, photo réelle avec vraies coordonnées GPS pour que `PhotoMap` se monte : 5 cycles ouverture/fermeture consécutifs de la même notif de like, carte affichée correctement à chaque itération, zéro erreur console liée à Leaflet).

Signalé par l'utilisateur en cliquant plusieurs fois de suite sur la même notification : `leaflet.js: Uncaught (in promise) Error: Map container is already initialized. at createMap (PhotoMap.vue:68)`.

**Root cause** : `PhotoMap.vue` dérivait l'id du conteneur DOM de la carte à partir des données affichées (`String(props.photos ? props.photos[0]?.id : 'photoId')`) plutôt que de générer un id propre à chaque instance du composant. Rouvrir la même photo (même notif cliquée plusieurs fois) recrée un nouveau composant `PhotoMap` avec exactement le **même** id de conteneur que la fois précédente. Si le démontage précédent (`onUnmounted`, qui appelle `map.remove()`) n'a pas fini de nettoyer l'instance Leaflet avant que le nouveau composant tente `L.map(mapContainerId)` sur ce même id, Leaflet lève cette erreur — l'id, censé être unique dans le DOM, se retrouvait réutilisé de façon déterministe à chaque réouverture de la même photo.

**Correctif** : id généré une fois par instance via `crypto.randomUUID()` plutôt que dérivé des données — élimine toute possibilité de collision entre deux montages, quel que soit le timing exact du démontage précédent.

---

## Retour utilisateur : likes/commentaires à droite des détails sur PC + pop-up "qui a liké"

> ⚠️ **Disposition remplacée** — voir plus bas "Retour utilisateur : commentaires repassés sous les détails + hauteur calée sur la photo" : retour à une colonne unique (commentaires sous les détails, plus à droite), avec hauteur calée sur la photo et défilement interne. Le pop-up "qui a liké" décrit ci-dessous est inchangé.

> ✅ **Fait et testé** (Playwright, compte jetable avec un deuxième compte likant sa photo : capture d'écran du modal photo confirmant la disposition à deux colonnes sur PC (détails à gauche, likes + commentaires à droite, séparateur vertical) ; clic sur le nombre de likes ouvrant bien un pop-up listant l'utilisateur ayant liké, aussi bien depuis une photo que — même composant partagé `LikeButton.vue` — depuis un album).

**Disposition PC** : `PhotoInfo.vue` (panneau du modal photo, `ModalOpenPhoto.vue`) restructuré en deux colonnes sur desktop uniquement (`useDisplay().mobile` — la feuille mobile, déjà empilée verticalement par nécessité d'espace, reste inchangée) : `.photo-details-col` (date, heure, appareil, carte) à gauche, `.photo-social-col` (likes + fil de commentaires) à droite avec un séparateur vertical. Le panneau `.photo-info` élargi en conséquence (`ModalOpenPhoto.vue`, de `clamp(300px, 20vw, 600px)` à `clamp(480px, 34vw, 760px)`) pour laisser la place aux deux colonnes sans les comprimer.

**Pop-up "qui a liké"** : nouveau `GET /api/likes/users` (même contrôle de visibilité que `summary` — pas d'exposition de la liste sur du contenu qu'on ne pourrait pas voir), nouveau `ModalLikersList.vue` (même patron que `ModalFollowList.vue` — avatar, nom, clic vers le profil). `LikeButton.vue` scindé en deux zones cliquables indépendantes : l'icône cœur (toggle le like, comportement inchangé) et le nombre à côté (ouvre désormais le pop-up plutôt que de togger le like comme avant — un seul bouton faisait les deux). Un seul composant `LikeButton.vue`, déjà partagé entre `VoyageConsultPage.vue` (likes d'album) et `PhotoInfo.vue` (likes de photo) : le changement s'applique aux deux sans duplication.

---

## Retour utilisateur : nom/avatar d'un commentaire cliquables vers le profil de son auteur

> ✅ **Fait et testé** (Playwright, deux comptes jetables : clic sur le nom du commentateur puis, séparément, clic sur son avatar — les deux amènent bien sur `/u/<username>`).

`CommentThread.vue` : nom et avatar de chaque commentaire (déjà présents, non-interactifs) rendus cliquables (`cursor-pointer`), tous deux appelant `goToProfile(comment)` → navigation vers `RouteName.USER_PROFILE`. `modalStore.close()` appelé avant la navigation pour ne pas laisser la modale ouverte par-dessus le profil quand ce fil de commentaires est affiché dans `ModalOpenPhoto` (sans effet quand il est affiché en ligne sur la page d'un album, hors modale).

---

## Bugs trouvés par l'utilisateur : notification de demande de follow en double + compteur d'abonnés pas à jour en direct

> ✅ **Fait et testé** (comptes jetables : séquence exacte rapportée — demande de B vers A (privé) → annulation → nouvelle demande — A n'a plus qu'**une seule** notification `follow_request`, contre deux avant correctif ; acceptation vérifiée en curl comme en Playwright (déjà sur son propre profil, dropdown de notifications, clic "Accepter") — compteur "abonnés" passé de 0 à 1 sans rechargement de page).

1. **Notification de demande de follow dupliquée** : _"User B demande à me follow puis annule sa demande. Il re demande à follow ensuite. Je me connecte : j'ai 2 notif de follow de user B."_ Root cause : annuler une demande (`unfollow` sur une relation encore `pending`) supprimait bien la ligne `follow_requests`, mais jamais la notification `follow_request` déjà écrite au moment de l'envoi — elle restait affichée indéfiniment, périmée. Renvoyer la demande créait une **deuxième** notification, la première n'ayant jamais été nettoyée. Corrigé (`backend/src/routes/users.ts`, `unfollow`) : si une demande en attente était bien annulée, sa notification associée (`recipient=cible, actor=demandeur, type='follow_request'`) est supprimée avec.
2. **Même nettoyage appliqué à l'acceptation/au refus** (`respondFollowRequest`), par cohérence — sinon la notification "souhaite vous suivre" restait affichée indéfiniment à côté de la notification "vous suit" créée par l'acceptation, alors que la demande est déjà traitée.
3. **Compteur d'abonnés pas mis à jour en direct** : _"J'accepte sa demande : j'ai encore 0 abonnés tant que je recharge pas la page."_ La page de profil charge son `profile.followerCount` une fois au montage — accepter une demande depuis la cloche de notifications (accessible depuis n'importe quelle page, y compris son propre profil déjà affiché) ne le rafraîchissait jamais. Corrigé via l'event bus existant : nouvel évènement `EventBusName.FOLLOWERS_CHANGED`, émis par `NotificationRow.vue` après une acceptation réussie, écouté par `HomePage.vue` (uniquement si on consulte bien son propre profil) pour recharger le profil et refléter le nouveau compteur sans rechargement manuel.

---

## Retour utilisateur : nombre de photos affiché sur la card d'un album (liste + détail)

> ⚠️ **Placement remplacé** — voir plus bas "Retour utilisateur : troncature résumé/tags/lieux + compteur photos déplacé sur la card album" : le compteur n'est plus à côté du titre mais à côté du bouton "Ouvrir l'album" (peu visible à cet endroit selon l'utilisateur). Le backend (`photo_count` en sous-requête, `IVoyage.photoCount`) est inchangé, seul le placement en template a bougé.

> ✅ **Fait et testé** (compte jetable, album de 2 photos : `photoCount: 2` confirmé sur `GET /api/voyages` (liste) et `GET /api/voyages/by-folder/:folder` (détail) ; "— 2 photos" visible sur la card à la fois sur la page liste des albums et sur la page détail d'un album, `VoyageCard.vue` étant le même composant partagé par les deux).

Placement suggéré par l'utilisateur, retenu tel quel : à droite du titre, séparé par un tiret cadratin (même séparateur "—" déjà utilisé ailleurs sur cette card pour la plage de dates). Le titre et le compteur sont dans une même ligne flex (`flex-wrap`) : reste sur la même ligne si la largeur de la card le permet, repasse à la ligne sous le titre sinon (titres longs) — pas de troncature nécessaire.

- Backend (`backend/src/routes/voyages.ts`) : sous-requête corrélée `(SELECT COUNT(*) FROM photos WHERE photos.voyage_folder = voyages.folder) AS photo_count`, ajoutée aux trois requêtes qui alimentent `VoyageCard.vue` — liste (`getAllVoyagesFromDataVoyages`), détail par id (`getVoyageByIdFromDataVoyages`) et détail par folder (`getVoyageByFolderFromDataVoyages`). `rowToVoyage()` expose `photoCount` seulement si la colonne a été sélectionnée (comme `ownerUsername`) — les autres endpoints (create/update) continuent de fonctionner sans, la card masque simplement le compteur si absent.
- Frontend : `IVoyage.photoCount?: number` ; pluralisation ("1 photo" / "N photos", même convention que "abonné"/"abonnés").

---

## Retour utilisateur : troncature résumé/tags/lieux + compteur photos déplacé sur la card album

> ✅ **Fait et testé** (compte jetable, album créé en base directement avec un résumé de 152 caractères, 5 tags et 5 lieux, 3 photos ; page liste des albums vérifiée en Playwright : résumé tronqué à 100 caractères + "…", seuls les 3 premiers tags affichés + "…", seuls les 3 premiers lieux affichés + "…", "(3 photos)" bien affiché à droite du texte du bouton "Ouvrir l'album" — capture d'écran à l'appui).

`VoyageCard.vue` (partagé par la page liste des albums et la card résumé de la page détail, distingué en interne via `isVoyageConsultPage`) :

1. **Résumé** : nouveau computed `truncatedResume` — tronque à 100 caractères (`RESUME_PREVIEW_LENGTH`) et ajoute "..." si le résumé dépasse cette longueur. L'ancien bouton "Voir le résumé" / "Masquer le résumé" (`v-expand-transition` + état `show`) est supprimé : le résumé (tronqué) est désormais toujours visible directement, plus besoin de dépli/repli vu qu'il tient sur une longueur bornée.
2. **Tags** et **lieux** : même patron pour les deux, factorisé en deux paires de computed (`visibleTags`/`hasMoreTags`, `visibleLocations`/`hasMoreLocations`) — seuls les 3 premiers éléments (`CARD_PREVIEW_LIMIT`) sont rendus, un "..." final s'affiche si la liste complète en contient davantage.
3. **Compteur de photos** : retiré de côté du titre (voir section précédente, marquée remplacée) et déplacé dans le bouton "Ouvrir l'album" lui-même, à droite du texte du bouton (`(${photoCountLabel})`, visible seulement si `photoCount` est défini) — l'utilisateur le trouvait peu visible à son ancien emplacement. Aucun changement backend nécessaire, `photoCount` était déjà exposé sur les trois endpoints concernés.

---

## Retour utilisateur : nombre de photos sur la page détail d'un album

> ✅ **Fait et testé** (compte jetable, album de 5 photos : "— 5 photos —" confirmé visible sans focus/interaction sur `GET /album/:folder`, capture d'écran à l'appui — bien positionné sous la rangée de boutons "Ajouter des photos" / "Ajouter des notes" / "Supprimer l'album", au-dessus de la grille de photos).

Emplacement choisi après un premier essai refusé par l'utilisateur (un petit chip à côté du pays sur l'image de couverture, jugé "bof") : `VoyageConsultPage.vue` affiche désormais le compte en gros, centré, en `h5` gras couleur primaire, encadré de tirets ("— N photos —"), dans sa propre ligne juste après la rangée d'actions et juste avant la barre d'onglets/grille de photos. Nouveau computed local `photoCountLabel` basé sur `photos.value.length` (le tableau déjà chargé par cette page pour la grille) plutôt que sur `voyageInfo.photoCount` — évite une dépendance à un champ qui pourrait diverger du rendu réel si des photos sont ajoutées/supprimées sans recharger `voyageInfo`.

---

## Retour utilisateur : placeholder du champ commentaire toujours visible, en italique et gris

> ✅ **Fait et testé** (compte jetable : attribut `placeholder` confirmé à "Ajouter un commentaire..." ; style calculé du pseudo-élément `::placeholder` confirmé `font-style: italic`, `color: rgba(0, 0, 0, 0.6)` **sans** avoir focus le champ ; capture d'écran à l'appui).

`CommentThread.vue` est le seul et unique endroit dans l'app où ce champ existe (partagé entre les commentaires d'album et de photo) — un seul point de correction suffit pour "tous les cadres pour ajouter un com".

1. **Texte** : "Écrire un commentaire..." → "Ajouter un commentaire...".
2. **Toujours visible sans focus** : par défaut Vuetify masque le placeholder d'un `v-textarea` tant que le champ n'a pas le focus (dès qu'un label existe, même vide comme ici). Nouveau prop `persistentPlaceholder` ajouté à `BaseInputTextarea.vue` (répercuté sur `:persistent-placeholder` du `v-textarea` sous-jacent, `false` par défaut pour ne rien changer aux autres usages de ce composant partagé), activé uniquement sur le champ de saisie de commentaire.
3. **Italique + gris** : nouvelle classe `.comment-input` sur ce champ, avec un style scoped ciblant `:deep(textarea::placeholder)` — couleur `rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity))` (même convention que `.text-medium-emphasis` déjà utilisée ailleurs dans l'app, s'adapte donc automatiquement au thème clair/sombre) plutôt qu'une couleur grise fixe.

---

## Retour utilisateur : remplacement des 4 boutons de nav rapide par les HomeMenuCards sur le profil d'un autre utilisateur

> ✅ **Fait et testé** (deux comptes jetables, A consultant le profil de B : titre "Consulter les photos & adresses de pw_test_menucards_b" confirmé visible, les 4 cards "Photos préférées"/"Albums"/"Globe interactif"/"Bonnes adresses" visibles et cliquables — clic sur "Albums" a bien amené sur `/u/pw_test_menucards_b/albums` ; vérifié en contrepartie que A consultant SON PROPRE profil ne voit ni le titre ni les cards, capture d'écran à l'appui pour les deux cas).

`HomeQuickNav.vue` (4 `BaseBtnPrimary` en ligne "Albums"/"Photos"/"Globe"/"Adresses", affichés uniquement quand on consulte le profil de quelqu'un d'autre) supprimé — remplacé par `HomeMenuCards.vue`, déjà existant et déjà utilisé (avec `disable-links`, non cliquable) sur la landing page publique. Ce composant acceptait déjà un prop `username` optionnel qui, quand fourni, rend chaque card cliquable et navigue vers la page correspondante (`router.push({ name: route, params: { username } })`). `HomePage.vue` ajoute un nouvel usage avec `:username="username"` (sans `disable-links`), conditionné exactement comme l'était `HomeQuickNav` (`v-if="profile && !isOwnProfile"`). `HomeQuickNav.vue` n'ayant plus aucun autre usage dans le code, le fichier a été supprimé plutôt que laissé mort.

**Retouche demandée juste après** : le titre ("Consulter les photos & adresses de {displayName}") a été replacé — initialement rendu par un `BaseTypography` séparé au-dessus de `HomeMenuCards`, il est désormais **à l'intérieur de l'encart** (le bandeau `bg-primary` qui contient les 4 cards), en haut de celui-ci. Nouveau prop optionnel `title` ajouté à `HomeMenuCards.vue` (rendu en `text-color="white"` dans l'encart, juste avant `.menu-cards-wrapper` — `v-if="title"`, donc sans effet sur l'usage existant de la landing page qui ne le passe pas) ; `HomePage.vue` lui passe directement `:title="..."` plutôt que d'afficher son propre `BaseTypography` à côté.

---

## Retour utilisateur : suppression d'une photo déplacée dans le modal d'ouverture (comme la modification)

> ✅ **Fait et testé** (compte jetable, album de 3 photos : icônes crayon/poubelle confirmées absentes de la grille (liste et masonry) ; ouverture d'une photo → "Modifier la photo" et "Supprimer la photo" tous deux visibles côte à côte dans le modal ; suppression confirmée via la boîte de dialogue dédiée (`ModalDeletePhoto.vue`, déjà existante) → modal entièrement fermé, compteur "— 3 photos —" de la page album passé à "— 2 photos —" **sans rechargement**, capture d'écran à l'appui).

`VoyageConsultPage.vue` : les deux icônes crayon/poubelle superposées en haut à droite de chaque vignette (grille mobile et masonry desktop) supprimées — la modification et la suppression d'une photo ne sont désormais possibles que depuis son modal d'ouverture, comme demandé. La modification y existait déjà (`PhotoInfo.vue`, bouton "Modifier la photo") ; un bouton "Supprimer la photo" (rouge, outlined, à côté du bouton modifier) a été ajouté, ouvrant le même `ModalDeletePhoto.vue` que l'ancienne icône poubelle utilisait.

Point d'attention réglé au passage : `PhotoInfo.vue` (dans `ModalOpenPhoto.vue`) n'a pas accès à la liste `photos` de la page appelante — modifier une photo depuis le modal ne l'a d'ailleurs jamais synchronisée en retour (limite pré-existante, non traitée ici, hors-scope de la demande). Pour la suppression, une resynchronisation immédiate était nécessaire (une vignette supprimée mais encore affichée aurait été trompeuse) : nouvel évènement `EventBusName.PHOTO_DELETED` (`{ folder, photoId }`), émis par `PhotoInfo.vue` à la confirmation de suppression, écouté par `VoyageConsultPage.vue` pour retirer la photo de `photos.value` en direct.

---

## Retour utilisateur : suppression de la notion d'heure de prise de vue + refonte de la saisie de date sur une photo

> ✅ **Fait et testé** (compte jetable : colonne `photos.time` confirmée absente en base après redémarrage du backend ; réponse de `GET /api/photos/:folder` confirmée sans clé `time` ; affichage d'une photo à date "héritée" au format `DD/MM/YYYY` (`15/03/2024`) toujours correctement rendu "15 mars 2024" ; modal d'édition : champ "Heure et minute" absent, nouveau champ "Date de la photo" (datepicker) pré-rempli avec la date existante convertie — bug initial trouvé et corrigé en cours de route, voir plus bas ; sélection d'une nouvelle date via le calendrier ("20") → confirmée → relecture API : `date: "2024-03-20"` (format ISO imposé), capture d'écran à l'appui pour chaque étape).

**1. Suppression de l'heure** — la notion n'apportait rien d'utilisable (jamais affichée que comme texte brut, jamais exploitée dans une recherche ou un tri) et son champ de saisie libre ("Heure et minute de la photo") faisait doublon inutile à côté de la date. Retiré de bout en bout :

- Frontend : `IPhoto.time`, l'`InfoContainer` "Heure" dans `PhotoInfo.vue`, le champ de saisie dans `ModalEditPhoto.vue`.
- Backend (`voyages.ts`) : colonne retirée des interfaces `PhotoData`/`PhotoRow`, de `rowToPhotoData`, de l'INSERT (`insertPhotosToDb`, 21→20 colonnes) et des deux UPDATE de `modifyPhotoMeta` (paramètres renumérotés) ; extraction EXIF/nom de fichier à l'upload (`extractExifData`, `extractDateFromFilename` — renommée, ex-`extractDateTimeFromFilename`) allégée pour ne plus produire que la date.
- DB : colonne `photos.time` supprimée du bootstrap (`ALTER TABLE photos DROP COLUMN IF EXISTS time`, même patron que les suppressions `participants`/`type` déjà faites cette session) et du schéma de référence.

**2. Refonte de la saisie de date** — remplace le champ texte libre validé par regex `DD/MM/YYYY` (`ModalEditPhoto.vue`) par `BaseInputDate.vue`, le composant datepicker déjà utilisé et éprouvé pour les dates d'album (`VoyageFormFields.vue`) : champ texte + calendrier Vuetify, en mode simple (une seule date, `max: new Date()` pour interdire une date future). **Format imposé** : toute nouvelle saisie, qu'elle vienne du calendrier ou de l'extraction automatique à l'upload, est désormais écrite en `YYYY-MM-DD` (ISO) — converti via `dateFormat(date, 'yyyy-MM-dd')` (helper déjà existant, juste jamais utilisé avec ce format). L'affichage (`formatPhotoDate`) reste tolérant aux anciens formats déjà en base (`YYYY-MM-DD`, `DD-MM-YYYY`, `DD/MM/YYYY`) — aucune migration de données existantes, seul le format d'écriture change à partir de maintenant. Le parsing multi-format, dupliqué à l'identique entre l'affichage et la valeur initiale du nouveau datepicker, a été extrait en un helper partagé `parsePhotoDateFlexible` (`Date.helper.ts`), réutilisé par les deux.

**Bug trouvé en testant** : `BaseInputDate.vue`, utilisé jusqu'ici uniquement en mode "plage" (deux dates), ne préremplissait jamais son champ texte en mode simple avec une seule date initiale déjà connue (`selectedDates` fourni avec un seul élément) — le `onMounted` ne déclenchait l'affichage que si une **deuxième** date était présente. Le champ démarrait donc vide même pour une photo ayant déjà une date. Corrigé en ajoutant le cas "une seule date" à côté du cas "plage" déjà géré, sans toucher au comportement existant (album, toujours en mode plage) — vérifié que l'édition d'une photo avec date préexistante affiche désormais bien cette date au premier rendu du modal.

---

## Retour utilisateur : commentaires repassés sous les détails + hauteur calée sur la photo

> ✅ **Fait et testé** (compte jetable, photo avec 15 commentaires : capture d'écran confirmant une seule colonne (date/appareil/carte/actions puis likes+commentaires en-dessous) ; hauteur du panneau mesurée strictement égale à celle de la photo (760px des deux côtés, écart 0px) ; défilement interne vérifié — `scrollTop` passé de 0 à 743 par script, 15ᵉ commentaire et champ de saisie devenus visibles dans le panneau — pendant que `window.scrollY` restait à 0 et que la photo ne bougeait pas ; feuille mobile (bottom-sheet, déjà en une colonne) confirmée inchangée).

Retour à une colonne unique dans `PhotoInfo.vue` (desktop comme mobile) : les deux colonnes "détails à gauche / likes+commentaires à droite" introduites plus tôt cette session sont annulées — commentaires repositionnés sous les détails techniques et les boutons d'action, comme avant cette itération.

**Hauteur calée sur la photo + défilement interne** (`ModalOpenPhoto.vue` + `PhotoInfo.vue`), le point délicat de cette demande :

1. `.photo-content` (la ligne flex contenant `.photo-frame` et `.photo-info`) passe de `align-items: center` à `stretch`, pour que le panneau d'infos soit étiré à la hauteur de son voisin plutôt que centré avec du vide autour.
2. **Piège rencontré** : `stretch` seul ne suffit pas — sans borne explicite, la hauteur "auto" de la ligne se cale sur le contenu le _plus haut_ des deux enfants. Avec beaucoup de commentaires, `.photo-info` (non borné) devenait plus haut que la photo, et `stretch` étirait alors `.photo-frame` — donc la photo elle-même — pour l'égaler, avec un rendu incohérent (grande zone vide sous l'image) et sans aucun scroll réel (le panneau grandissait pour tout contenir plutôt que de scroller). Corrigé en plafonnant explicitement `.photo-content` et `.photo-frame` à `max-height: 80vh` (même plafond que `.photo-img`) : la ligne retrouve sa hauteur pilotée par la photo, et `.photo-info` (`height: 100%`) est étiré pour l'égaler exactement.
3. Cette chaîne de hauteurs à 100% doit ensuite traverser les éléments internes de Vuetify (`v-expansion-panels` → `v-expansion-panel` → `v-expansion-panel-text` → `v-expansion-panel-text__wrapper`, ciblés en `:deep()` depuis `PhotoInfo.vue`, tous mis en `flex: 1 1 auto; min-height: 0`) jusqu'à un nouveau conteneur `.photo-info-scroll` — seul élément qui scrolle réellement (`overflow-y: auto`), enveloppant tout le contenu du panneau (détails, actions, likes, commentaires). Gating desktop uniquement (`!mobile`, comme le reste du fichier) — la feuille mobile garde son propre scroll de bas en haut, inchangé.

---

## Retour utilisateur : débordement horizontal sur une photo au format paysage

> ✅ **Fait et testé** (compte jetable, photo panoramique 2000×1000 : à 1300px et 1500px de large — la fenêtre navigateur, pas la photo — largeur du document confirmée strictement égale à la largeur de la fenêtre (aucun scroll horizontal), image et panneau se partageant exactement l'espace disponible, capture d'écran à l'appui).

Sur une photo au format paysage large, l'image (jusqu'à `70vw`) et le panneau d'infos (jusqu'à `760px`) pouvaient ensemble dépasser les 100vw de l'écran — un problème géométrique qui existait dès l'introduction du panneau à largeur fixe, mais devenait visible surtout sur les écrans de taille laptop avec une photo bien large. Trois options proposées à l'utilisateur (garder l'image intacte et empiler le panneau dessous ; laisser le panneau se rétrécir ; plafonner l'image par l'espace restant) — **option retenue : plafonner l'image**, pour garder au panneau une largeur toujours confortable.

`ModalOpenPhoto.vue`, `.photo-img` : `max-width: 70vw` remplacé par `max-width: max(280px, calc(100vw - clamp(480px, 34vw, 760px) - 48px))` — le `calc()` reproduit exactement la largeur du panneau voisin (même expression que `.photo-info`) plus ses marges (24px de padding du cadre + 24px de gap), pour que l'image ne prenne jamais plus que l'espace qu'il reste une fois le panneau logé ; `max()` en garde-fou contre une largeur d'image trop petite si le panneau venait à consommer presque tout l'espace. Même correctif appliqué au palier `@media (max-width: 1400px)` (panneau à largeur fixe 420px à ce palier, donc `calc(100vw - 420px - 48px)`). Les photos verticales (`.photo-img-vertical`, plafonnées à `50vw`) n'étaient pas concernées, laissées inchangées.

---

## Retour utilisateur : petites retouches (aide "photos non datées", italique, modal d'édition photo)

> ✅ **Fait et testé** (compte jetable : hint "(Vous pouvez modifier les photos pour changer leur date)" confirmé en italique à côté de "Photos non datées" dans l'onglet notes ; sur le modal d'édition d'une photo — "Dimensions : 4032 × 3024 px" et "Taille : 2.35 Mo" confirmés chacun en un seul texte, un par colonne ; placeholder "Exemple : 48.8566" confirmé en italique/gris quand le champ latitude est vide, capture d'écran à l'appui pour chaque cas).

1. **`VoyageNotes.vue`** : à côté du titre "Photos non datées" (section listant les photos dont la date ne correspond à aucun jour de l'album), ajout d'un texte d'aide entre parenthèses, en italique — "(Vous pouvez modifier les photos pour changer leur date)".
2. **`ModalEditPhoto.vue`, texte d'intro** : le paragraphe d'incitation à renseigner les infos ("Plus vous renseignez d'informations...") passé en italique (`font-italic`), à la demande de l'utilisateur.
3. **`ModalEditPhoto.vue`, bloc dimensions/taille** : l'ancienne ligne unique en texte brut (`1200 × 1600 px · 2.35 Mo`) remplacée par deux textes "Libellé : valeur" — "Dimensions : 1200 × 1600 px" et "Taille : 2.35 Mo" — empilés dans une même colonne. **Deux allers-retours avant ce rendu final** : (1) d'abord fait avec `InfoContainer.vue` (le composant standard label/valeur de l'app, utilisé ailleurs dans `PhotoInfo.vue`) réparti sur deux colonnes — mais son layout habituel (label à gauche, valeur alignée à droite sur la même ligne) rendait mal dans une colonne aussi étroite : label en haut à gauche, valeur en bas à droite, aux coins opposés ; (2) remplacé par un `BaseTypography` par colonne, texte "Libellé : valeur" d'un seul bloc, encore réparti sur deux colonnes ; (3) finalement regroupé dans une seule et même colonne, l'un sous l'autre. "Poids" renommé "Taille" au passage.
4. **`ModalEditPhoto.vue`, champs latitude/longitude** : ajout d'un placeholder illustrant le format attendu ("Exemple : 48.8566" / "Exemple : 2.3522", coordonnées réelles de Paris), en italique et gris (même convention `rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity))` que le placeholder du champ commentaire plus tôt cette session) — avec `persistent-placeholder` pour qu'il reste visible même hors focus. Se comporte comme tout placeholder HTML : masqué dès que le champ contient une valeur (y compris `0`, ce qui est le cas par défaut pour une photo sans coordonnées connues) — vérifié spécifiquement à vide pour confirmer le rendu.

---

## Bugs trouvés par l'utilisateur : boutons de gestion visibles pour un simple visiteur, carte vide sur un album sans photo localisée, pop-up "qui a liké" qui fermait tout le modal photo

> ✅ **Fait et testé** (deux comptes jetables A et B, A consultant l'album de B : "Modifier les informations de l'album", "Ajouter des photos", "Ajouter des notes", "Supprimer l'album", "Modifier la photo" et "Supprimer la photo" tous confirmés absents pour A — visibles seulement pour B ou un admin ; bloc carte confirmé totalement absent du DOM sur un album de 3 photos sans aucune localisée ; modal "qui a liké" ouvert depuis le modal photo puis fermé — retour confirmé sur le modal photo plutôt que fermeture totale, capture d'écran à l'appui).

**1. Boutons de gestion visibles pour n'importe quel visiteur connecté** — plusieurs `v-if="isAuthenticated"` ne vérifiaient que la connexion, pas la propriété du contenu : un visiteur A connecté voyait "Modifier"/"Supprimer" sur l'album et les photos de B. Le backend, lui, a toujours correctement refusé ces actions (403 via `canMutate`, propriétaire ou admin) — un problème d'affichage trompeur plutôt qu'une faille de sécurité, mais trompeur quand même (clic → erreur). Corrigé à trois endroits :

- `VoyageConsultActionBar.vue` ("Modifier les informations de l'album", desktop + mobile) : nouveau `canEditVoyage` (`isAdmin || ownerUsername === currentUsername`), remplace `isAuthenticated`.
- `VoyageConsultPage.vue` (rangée "Ajouter des photos"/"Ajouter des notes"/"Supprimer l'album") : nouveau `canManageAlbum` (même formule, réutilise `isOwnAlbum` déjà existant pour la modération des commentaires), remplace `isAuthenticated`.
- `PhotoInfo.vue` ("Modifier la photo"/"Supprimer la photo", dans le modal d'ouverture d'une photo — partagé entre l'album, "Photos à la une" et le carrousel du profil) : nouveau prop `isOwnContent`, transmis par chaque page appelante qui sait déjà si on consulte son propre contenu (`isOwnAlbum` sur l'album, `isOwnProfile` ailleurs) via `ModalOpenPhoto.vue` ; combiné avec `authStore.isAdmin` dans un `canManagePhoto` local.

**2. Carte vide (grise, sans tuiles) sur un album sans aucune photo localisée** — `VoyageConsultActionBar.vue` décidait d'afficher le bloc carte via `photo.latitude !== 0 && photo.longitude !== 0`, un test vulnérable à `NaN` (`NaN !== 0` vaut `true`). Or 46 photos réelles en base (issues d'un bug d'extraction GPS déjà corrigé côté backend depuis, cf. `extractExifData`) ont justement `latitude`/`longitude` à `NaN`. Le bloc carte s'affichait donc (liste non vide), mais `PhotoMap.vue` lui-même filtre déjà correctement ses marqueurs par test de vérité (`p.latitude && p.longitude`, faux pour `NaN`) — d'où une carte sans aucun marqueur, rendue vide. Corrigé en alignant `photosWithLoc` sur le même test de vérité que `PhotoMap.vue`. Les 46 photos concernées n'ont pas été retouchées en base (hors-scope, contenu réel existant) — signalé à l'utilisateur, correctif proposé si souhaité.

**3. Pop-up "qui a liké" qui fermait tout le modal photo** — `modalStore` (Pinia) ne gère qu'un seul modal actif à la fois (pas d'empilement) : ouvrir le pop-up des likes depuis le modal photo _remplaçait_ ce dernier plutôt que de s'empiler dessus, et le fermer (X, clic sur le fond, Échap — tous convergent vers le même `close()`) réinitialisait donc tout l'état plutôt que de revenir en arrière. Corrigé en ajoutant une pile légère à `modalStore.ts` : `open(state, { stacked: true })` empile le modal courant avant de le remplacer, `close()` dépile s'il y a un précédent au lieu de tout réinitialiser (comportement inchangé pour tout usage normal de `open()`, la pile restant vide). Appliqué uniquement à `LikeButton.vue` → `ModalLikersList` (seul cas signalé) ; limite connue acceptée : le modal photo remonté est une nouvelle instance, donc si l'utilisateur avait navigué vers une autre photo (flèches suivant/précédent) avant d'ouvrir les likes, il retombe sur la photo initialement ouverte plutôt que celle qu'il consultait juste avant.

**Nettoyage en passant** : un dernier reliquat du champ `time` (retiré de l'app plus tôt cette session) avait été oublié dans la route `GET /api/photos/:folder` de `server.ts` (définie inline, pas dans `voyages.ts` où le reste avait été nettoyé) — supprimé.

---

## Nouvelle fonctionnalité : section "Statistiques" sur la page profil

> ✅ **Fait et testé** (deux comptes jetables A/B, A avec 3 albums — France (5 photos avec EXIF variés), Japon (2 photos), un album `private` (1 photo) : appel direct de l'API confirmant des agrégats exacts — top pays `France:5, Japon:2`, appareils `Canon EOS R5:3, iPhone 15 Pro:2, Fujifilm X100V:2`, `avgTagsPerAlbum:2`, orientation `57.1%/28.6%/14.3%`, EXIF ISO/ouverture/vitesse/focale par buckets tous vérifiés par calcul manuel avant comparaison ; **visibilité confirmée** — B (non-suiveur) ne voit ni "Italie" ni "Sony A7" (album privé), A (propriétaire) voit les 3 pays et les 4 appareils ; rendu Playwright confirmé pour B avec drapeaux/barres/chips ; cas "aucun contenu" (compte flambant neuf) confirmé sans crash, sans `NaN`, message d'état vide propre — capture d'écran à l'appui pour chaque cas).

Nouvelle section visible sur le profil de **n'importe qui**, propriétaire ou visiteur (contrairement à `HomeAccountInfo`/`HomeProfileCompletion`, restées propriétaire-only) — objectif explicite de l'utilisateur : "en apprendre plus sur ce que user B aime comme photo, où il prend ses photos, quels appareils il utilise". Décisions actées avant implémentation (cf. plan) : les stats EXIF étendues sont construites malgré l'absence de données existantes (aucun backfill possible, les fichiers déjà en ligne ayant perdu leur EXIF d'origine lors du ré-encodage webp) ; le "setup matériel" déclaratif (l'utilisateur choisit manuellement son matériel) est explicitement reporté à une prochaine fois — cette section n'affiche que des données réelles (comptages + EXIF), rien de saisi à la main.

**Extraction EXIF étendue** (`backend/src/routes/voyages.ts`, `extractExifData`) : le `pick` de l'appel `exifr.parse` déjà en place (jusqu'ici `Model`/`DateTimeOriginal`/`CreateDate`) élargi à `ISO`, `FNumber`, `ExposureTime`, `FocalLengthIn35mmFormat`, `FocalLength` — mêmes gardes anti-NaN (`Number.isFinite`) que le fix GPS déjà en place. 4 nouvelles colonnes nullables sans DEFAULT sur `photos` (`iso`, `aperture`, `shutterSpeed`, `focalLength` — nullable pour distinguer "EXIF absent" de "valeur 0"), migration idempotente dans `server.ts` avec commentaire explicite sur l'absence de backfill possible.

**Nouvel endpoint public `GET /api/users/:username/stats`** (`optionalAuth`, même règle que `getByUsername`) : réutilise tel quel `visibilityScope` (déjà existant dans `ownership.ts`) sur `voyages` et `photos` séparément (les deux tables portant leurs propres `user_id`/`visibility`). Agrégation en mémoire (JS) plutôt qu'en SQL — `countries`/`tags` sont du JSON sérialisé en `TEXT`, pas de vraie colonne array Postgres, donc pas de `GROUP BY` possible dessus. Logique d'agrégation extraite en fonction pure testable, `backend/src/lib/profileStats.ts` (`computeProfileStats`) : top 5 pays par nombre de photos (photoCount du voyage réparti sur chacun de ses pays), top 5 appareils (en excluant `''`/`'Unknown'`), moyenne de tags par album, répartition portrait/paysage/carré (dérivée de `largeurPX`/`longueurPX` déjà stockés, disponible sur tout l'historique), année la plus active, nombre de pays visités, et les stats EXIF par buckets (ISO, focale, vitesse d'obturation reconvertie en fractions lisibles, ouverture moyenne/dominante) — gardées derrière un `hasEnoughExifData` (seuil arbitraire : 5 photos avec EXIF minimum) pour ne jamais afficher un graphique trompeur sur 1-2 points.

**Frontend** : nouveau composant `src/views/homePage/components/HomeStats.vue`, inséré dans `HomePage.vue` juste après `HomeBio` et avant `HomeVoyages`. Réutilise les patterns déjà en place dans ce dossier plutôt que d'introduire un nouveau style : `.stat-item`/`stats-card` de `HomeFollowBar.vue` pour l'aperçu rapide, chips façon `HomeInterests.vue` pour les appareils, `BaseProgressLinear.vue` (déjà existant) pour les barres proportionnelles, `Flag.helper.ts` + `paysService.getAllPays()` (déjà existants) pour associer chaque nom de pays à son drapeau, `EmptyState.vue` pour l'état "pas encore de données".

---

## Retour utilisateur : retouches sur la page profil (couverture, complétion, icône smartphone)

> ✅ **Fait et testé** (compte jetable avec appareils variés — Canon EOS R5, iPhone 15 Pro, Fujifilm X100V, SM-G991B, Pixel 7 Pro : icône smartphone confirmée pour les 3 modèles de téléphone, icône appareil photo pour les 2 vrais boîtiers, capture d'écran à l'appui ; type-check/lint propres pour la réduction de hauteur de couverture et les changements de complétion de profil).

1. **Photo de couverture moins haute** : ratio de recadrage passé de 2:1 (1920×960) à 3:1 (1920×640), aligné sur le ratio déjà utilisé pour les couvertures d'albums (`kind === 'albums-covers'` dans `uploadProfileImageToR2`, `backend/src/routes/users.ts`) plutôt que d'inventer un nouveau ratio. Redimensionnement serveur ET cadre du cropper (`COVER_ASPECT_RATIO`, `HomeHero.vue`) mis à jour ensemble — ils doivent toujours correspondre exactement, sans quoi le cadre affiché à l'upload ne correspondrait plus à la forme réellement conservée après recadrage serveur (cf. commentaire déjà présent dans `HomeHero.vue` sur ce point).
2. **Étape "Ajoutez une adresse"** ajoutée à `HomeProfileCompletion.vue`, sur le même patron que les étapes existantes (`done: profile.addressCount > 0`) — ouvre le même modal que `HomeAdresses.vue` (`ModalAddAdresse`, déjà existant). Compteur d'adresses rafraîchi automatiquement après création via l'event bus déjà en place (`TRIGGER_RELOAD_ADRESSES`, déjà émis par `useCreateAdresse.ts`), même patron que `onFollowersChanged` déjà utilisé sur cette page pour le compteur d'abonnés.
3. **Bloc "Complétez votre profil" non masquable** : bouton de fermeture (X) et logique de dismiss (`localStorage`) retirés — la section ne disparaît plus que lorsque toutes les étapes sont réellement complétées (`!allComplete`), plus par choix manuel de l'utilisateur.
4. **Icône smartphone vs appareil photo** dans le classement "Appareils les plus utilisés" (`HomeStats.vue`) : le tag EXIF `Model` ne distingue pas nativement le type d'appareil (le fabricant n'est pas extrait séparément) — heuristique par mots-clés sur les marques/gammes de smartphones les plus courantes (iPhone, Galaxy/SM-, Pixel, Redmi/Xiaomi, OnePlus, Huawei/Honor, Oppo/Vivo, Nokia, Motorola, Xperia...), _best-effort_ assumé comme tel en commentaire — un boîtier au nom non reconnu retombe simplement sur l'icône appareil photo par défaut.

---

## Nouvelle fonctionnalité : pages "Contact" et "Mentions légales"

> ✅ **Fait et testé** (Playwright : les deux pages confirmées accessibles et leur contenu clé visible ; lien "Contact" du footer confirmé cliquable et menant bien sur `/contact`, capture d'écran à l'appui pour les trois vues).

Deux nouvelles pages publiques (`/contact`, `/mentions-legales`), même style que `LandingPage.vue` (conteneur centré, cards `flat border rounded="lg"`, icônes primary) pour rester cohérent avec le reste de l'app. `RouteName.MENTIONS_LEGALES` existait déjà en tant que constante jamais câblée (avec `PERSONAL_DATA`/`CGU`, laissées telles quelles, non demandées) — `RouteName.CONTACT` ajouté à côté. Nouveau module `src/views/legalPage/` (routes, les deux pages), enregistré dans `router/index.ts` comme les autres modules de routes. Liens ajoutés dans `AppFooter.vue` (hauteur du footer élargie de 150px à 180px pour leur faire de la place) pour que les pages soient réellement atteignables.

**Contenu des mentions légales** : rédigé à partir de ce qui est réellement vrai de l'app (hébergement Cloudflare R2 pour les fichiers, Neon pour la base, `localStorage` pour la session, statistiques de navigation via `POST /api/analytics/visit` déjà en place dans `router/index.ts`) plutôt que des mentions génériques ou inventées — pas de numéro SIRET ni de forme juridique fabriqués, le site étant présenté tel qu'il est : un projet personnel non commercial.

**Découverte en cours de route** : `BaseBtnPrimary`/`BaseBtnIcon`/`BaseBtnTertiary`/`BaseBtnSecondary`/`BaseBtnLink`, utilisés partout dans l'app, ne sont pas des composants `.vue` classiques — ce sont des **alias Vuetify** (`aliases`/`defaults` dans `src/plugins/vuetify.ts`, mappés sur `VBtn` avec des props par défaut). Aucun fichier `BaseBtnPrimary.vue` n'existe : le composant se résout via la configuration Vuetify elle-même, pas via `app.component()` ni un import classique — à garder en tête pour ne pas chercher inutilement ces fichiers à l'avenir.

---

## Nouvelle fonctionnalité : page "Paramètres du profil" + restructuration de la navbar desktop

> ✅ **Fait et testé** (compte jetable avec 3 photos de tailles connues en base — 123.4 + 456.7 + 89.9 Mo : appel direct de `GET /api/users/me/storage` confirmant `usedMb: 670` exact face à la somme calculée à la main, `quotaMb: 10240` ; Playwright : navigation `/parametres` confirmée, sidebar "Informations générales" (réutilisation de `HomeAccountInfo.vue`, username/email/mot de passe visibles) / "Paramètres du compte" (toggle privé + "Voir mes abonnés"/"Voir mes abonnements") toutes deux confirmées, bascule du toggle "Compte privé" vérifiée par rappel direct de l'API après clic UI — `isPrivate` bien passé à `true` côté serveur ; modal "Abonnés" confirmée ouverte depuis le nouveau panneau ; "Se déconnecter" confirmé — token supprimé du `localStorage` et redirection vers `/bienvenue` ; bouton roue crantée sur `HomeHero.vue` confirmé menant à `/parametres` ; navbar desktop : bouton "Profil" confirmé présent en première position quand connecté, ancien dropdown compte confirmé disparu (0 occurrence de "Se déconnecter" dans la zone navbar) ; capture d'écran à l'appui pour chaque panneau. Nettoyage complet des données de test après vérification).

Nouvelle page dédiée `/parametres` (plutôt qu'une simple modale) demandée par l'utilisateur, avec sidebar à sous-menus. Question posée en amont : "un quota de stockage par utilisateur, c'est possible ?" — **oui**, `photos.user_id` existe déjà directement sur la table (`backend/src/schema.sql:141`, pas besoin de jointure avec `voyages`), une simple somme de `size` (déjà stockée en Mo) par utilisateur suffit.

**Backend** — nouvel endpoint `GET /api/users/me/storage` (`backend/src/routes/users.ts`, `getMeStorage`, à côté de `getMeAccount`, même style `verifyToken` scope "mon compte" uniquement) : `SELECT COALESCE(SUM(size), 0) AS total_mb FROM photos WHERE user_id = $1`, comparé à une constante `USER_STORAGE_QUOTA_MB = 10 * 1024` (10 Go, même esprit que `PHOTOS_MAX_TOTAL_SIZE_BYTES` existant pour la limite par album). Réponse `{ usedMb, quotaMb }`.

**Frontend** — nouveau module `src/views/settingsPage/` : `SettingsPage.vue` (sidebar `v-list` + zone de contenu, état local `activeSection: 'general' | 'account'`, jauge de stockage fixée en bas quel que soit l'onglet actif), `SettingsAccountOptions.vue` (toggle compte privé/public via `useUpdateProfile`, boutons abonnés/abonnements ouvrant `ModalFollowList.vue` déjà existant), `SettingsStorageBar.vue` (jauge). Le panneau "Informations générales" réutilise directement `HomeAccountInfo.vue` sans wrapper intermédiaire (aucune logique à ajouter par-dessus). Nouvelle route `RouteName.SETTINGS` (`/parametres`, `requiresAuth`). Bouton d'accès (roue crantée, `mdiCog`) ajouté sur `HomeHero.vue` à côté de "Modifier mon profil", visible propriétaire uniquement.

**Jauge de stockage — dégradé réel** : technique CSS à deux couches superposées dans un conteneur `overflow: hidden` — une couche `.storage-gradient` avec `background: linear-gradient(to right, vert, jaune, orange, rouge)` occupant toujours 100% de la largeur, et une couche `.storage-mask` par-dessus, positionnée en `left: {pct}%` à `right: 0`, qui cache la portion non atteinte. **Bug trouvé et corrigé pendant la vérification** : la première version du masque utilisait une couleur translucide (`rgba(var(--v-theme-on-surface), 0.08)`) censée reprendre le fond neutre du track — trop transparente pour réellement masquer quoi que ce soit, le dégradé complet restait visible à 100% quel que soit le pourcentage réel. Corrigé en passant le masque à une couleur opaque (`rgb(var(--v-theme-background))`, fond de page) — vérifié à 6.5% de remplissage (670 Mo / 10 Go) : seule la portion verte du dégradé reste visible, comme attendu.

**Bug trouvé et corrigé pendant la vérification (page bloquée sur un loader infini)** : `SettingsPage.vue` n'appelait pas `useLoaderStore().hide()` au montage — convention systématique de toutes les pages de premier niveau (`onMounted(() => useLoaderStore().hide())`, vue dans `ContactPage.vue`/`MentionsLegalesPage.vue`/etc.) que la page avait omise. Résultat : le loader plein écran déclenché par le guard de route (`router/index.ts`) ne se masquait jamais, la page restant invisible derrière malgré un rendu DOM correct (repéré uniquement via capture d'écran, les assertions Playwright sur le texte passant sans broncher puisque `isVisible()` ne détecte pas l'occlusion). Corrigé en ajoutant le même `onMounted` que les autres pages.

**Navbar desktop restructurée** (`AppNavDesktop.vue`) : nouveau bouton "Profil" (icône `mdiAccount`) ajouté avant "Mes Photos", ciblant directement le profil de l'utilisateur connecté — reprend le motif déjà présent côté mobile (`AppNavMobile.vue`, "Profil" déjà premier onglet). L'ancien dropdown compte (accès à "Mon profil"/"Administration"/"Se déconnecter") supprimé, devenu redondant : le profil est maintenant à gauche, la déconnexion et l'administration sont accessibles depuis `/parametres`. Un bouton "Se connecter" ajouté à la place pour l'état non authentifié, seul point d'entrée de connexion restant sur le bandeau desktop. Mobile non touché (bottom-sheet "Réglages" séparé, déjà cohérent).

**Idées supplémentaires pour cette page, non implémentées (pas demandées explicitement)** : export de ses propres données/photos, historique des connexions, gestion des sessions actives, notification par email en approchant du quota de stockage (ex. 90%), suppression de compte en libre-service.

**Retour utilisateur juste après** (2026-08-22) : bordure ajoutée à `.storage-track` (`SettingsStorageBar.vue`, `border: 1px solid rgba(var(--v-theme-on-surface), 0.25)`) — sans elle, un remplissage faible rendait la piste quasi invisible sur fond blanc (masque et fond de page tous deux blancs, aucun contour pour situer l'étendue réelle de la barre). Section "Mon compte" (`HomeAccountInfo.vue`) retirée de la page profil (`HomePage.vue`) — désormais accessible uniquement via `/parametres`, doublon supprimé. Texte "Vous avez droit à 10Go de stockage de photo" ajouté à droite de la barre, calculé depuis `quotaGb` (jamais codé en dur). Icône du bouton "Profil" de la navbar desktop changée pour `mdiAccountCircleOutline` (silhouette cerclée) à la demande de l'utilisateur, à la place de `mdiAccount`.

---

## Retour utilisateur : filtre "Tags" de la liste des albums en select multiple, avec icônes, bug du bouton "Supprimer ce filtre"

> ✅ **Fait et testé** (Playwright sur `/u/starki/albums` : dropdown compact confirmé à la place des 20 puces toujours affichées, icônes mdi confirmées visibles à la fois dans la liste déroulante et sur les puces sélectionnées, sélection de plusieurs tags confirmée persistée dans `tempVoyageListFilter.tags` ; bug du bouton de suppression reproduit puis corrigé dans les trois scénarios testés — clic direct pendant que le menu est encore ouvert, clic juste après fermeture au clavier (Échap), et clic après un blur normal — les trois ramènent bien `tempVoyageListFilter.tags` à `[]` et font disparaître le bouton).

**Passage en select multiple** (`VoyagesListSideFilter.vue`) : les 20 puces `PHOTOGRAPHY_INTERESTS` toujours affichées dans le panneau "Tags" remplacées par un unique `BaseInputAutocomplete` (`multiple chips closable-chips`), `v-model` directement sur `tempVoyageListFilter.tags` — même tableau qu'avant, juste un composant d'affichage différent. Fonction `toggleTagFilter` devenue inutile, supprimée.

**Icônes mdi dans le filtre** : `BaseInputAutocomplete.vue` (composant partagé, utilisé aussi par les champs Pays/Lieu) modifié pour transmettre au `v-autocomplete` interne les slots `#item`/`#chip` du parent quand ils sont fournis (`v-if="$slots.item"` / `v-if="$slots.chip"`, sinon le rendu par défaut de Vuetify reste inchangé — non-régressif pour tous les autres usages du composant). **Piège Vuetify 4 (bêta) rencontré en cours de route** : contrairement à Vuetify 3, dans cette version les slots `#item`/`#chip` de `VSelect`/`VAutocomplete` exposent l'objet brut directement via `item` (ex. `item.icon`), pas sous `item.raw.icon` comme la documentation Vuetify 3 le laisserait penser — la première tentative avec `item.raw.icon` plantait la page (`Cannot read properties of undefined`), corrigé en lisant le code source de `VSelect.js` directement plutôt que de deviner. Sans lien avec le bug déjà documenté plus haut (`#item` + `#selection` combinés → boucle de réactivité infinie sur le champ Pays) : `#chip` n'est pas `#selection`, aucun crash observé ici.

**Bug trouvé et corrigé : le bouton "Supprimer ce filtre" ne répondait pas au clic** — tant que le champ Tags gardait le focus (menu encore ouvert, ou juste refermé au clavier via Échap), le premier clic sur ce bouton était systématiquement absorbé par la fermeture/le blur du menu Vuetify avant d'atteindre le handler `@click` du bouton (comportement standard mais gênant des overlays Vuetify : le clic "consommé" par la fermeture ne se propage pas plus loin). Reproduit avec Playwright dans trois scénarios (clic direct menu ouvert, Échap puis clic, clic normal après un blur ailleurs) — seul le troisième fonctionnait avant correctif. Corrigé en remplaçant `@click` par `@mousedown.prevent` sur ce bouton spécifiquement : `.prevent` sur `mousedown` coupe le blur natif du champ avant que Vuetify ne reprenne la main sur l'événement, donc l'action s'exécute immédiatement quel que soit l'état du menu.

---

## Retour utilisateur : suppression du réglage de taille des photos, statistiques d'adresses, état vide des statistiques

> ✅ **Fait et testé** (compte jetable avec un album contenant une photo verticale (800×1200) et une horizontale (1200×800) : confirmé en base que le détail d'album affiche `max-width: 300px` pour la verticale et `500px` pour l'horizontale, quel que soit l'historique de `sizeLevel` en base ; modal "Modifier la photo" confirmé sans aucune trace du slider "Taille d'affichage" (recherche du texte et de `.v-slider` dans le DOM, zéro résultat) ; 6 adresses de test (3 France/Paris, 3 Italie/Rome, types variés dont un doublon "Restaurant + A visiter") : réponse de `GET /api/users/:username/stats` vérifiée champ par champ contre un calcul à la main — `topCountries` France:3/Italie:3, `topCities` Paris:3/Rome:3, `topTypes` Restaurant:3/A visiter:2/Hotel:1/Café:1/Musée:1, rendu Playwright confirmé avec icônes/couleurs par type ; compte flambant neuf (0 photo, 0 adresse) : `addressStats` confirmé à zéro sans erreur ni NaN, écran "Pas encore de statistiques" confirmé affiché ; même compte une fois les 6 adresses ajoutées (toujours 0 photo) : écran vide confirmé remplacé par les vraies stats d'adresses, pendant que les blocs liés aux photos restent proprement masqués individuellement — pas de faux "tout est vide").

**1. Suppression du réglage de taille des photos (`sizeLevel`, 1 à 5)** — retiré uniquement côté affichage/édition, sans toucher à la colonne `photos.sizeLevel` en base (valeur historique conservée mais désormais ignorée partout, changement le plus sûr et le moins invasif). `ModalEditPhoto.vue` : bloc "Taille d'affichage" (slider + texte d'aide) et champ `sizeLevel` du formulaire supprimés — le `PATCH .../photos/:id/meta` ne l'envoie donc plus, et `modifyPhotoMeta` (backend) conserve simplement la valeur déjà en base pour ce champ (spread de l'existant puis des champs reçus, `sizeLevel` absent du payload = non touché, vérifié dans le code avant de toucher au frontend). `src/helpers/Photo.helper.ts` : `getPhotoWidthFromSizeLevel` (deux tables de correspondance 1-5 → largeur) remplacé par `getPhotoDisplayWidth`, une largeur fixe par orientation (300px vertical, 500px horizontal — 300 reprend exactement l'ancienne valeur "sizeLevel=1" demandée). Ce helper étant partagé, la largeur fixe s'applique aussi bien au détail d'album (`VoyageConsultPage.vue`) qu'à "Mes Photos" (`MainPicturesPage.vue`) — cohérence intentionnelle : la notion étant supprimée à la source (plus aucun moyen de la régler), il aurait été incohérent qu'une des deux pages continue à varier selon d'anciennes valeurs `sizeLevel` figées en base.

**2. Statistiques sur les adresses** — nouveau bloc `addressStats` dans `ProfileStats` (`backend/src/lib/profileStats.ts`) : `topCountries`/`topCities` (comptage direct sur les colonnes `country`/`city`, déjà présentes sur `addresses`, pas de jointure) et `topTypes` (comptage sur `typeOfAdress`, un tableau JSON — une adresse à plusieurs types incrémente chacun d'eux, ex. une adresse "Restaurant + A visiter" compte pour les deux catégories plutôt qu'une seule au hasard). Calcul factorisé dans `computeAddressStats`, même style défensif que le reste du fichier (`Map` + tri + slice, jamais de division risquant un NaN). Route `GET /api/users/:username/stats` (`users.ts`, `getStats`) étendue avec une troisième requête `SELECT country, city, "typeOfAdress" FROM addresses WHERE ${where}`, réutilisant tel quel le `visibilityScope` déjà en place pour voyages/photos (la table `addresses` a les mêmes colonnes `user_id`/`visibility`). Frontend (`HomeStats.vue`) : trois nouvelles cartes dans la grille de stats existante — "Pays les plus enregistrés (adresses)" et "Villes les plus enregistrées" reprennent le patron déjà utilisé pour les pays photographiés (drapeau + barre de progression relative au maximum), "Types de lieux enregistrés" reprend le patron des puces "Appareils" mais avec l'icône et la couleur déjà définies par type dans `adresseTypeConfig.ts` (aucune nouvelle table de correspondance à écrire).

**3. État vide des statistiques quand il manque des données** — la question posée ("les stats sont-elles bien prévues si 0 photo / 0 adresse ?") a révélé que le calcul backend (`computeProfileStats`) était déjà entièrement défensif (gardes explicites sur chaque division, jamais de NaN ni d'exception sur des tableaux vides), mais que la condition d'affichage de l'état vide côté frontend (`isEmpty` dans `HomeStats.vue`) ne regardait que les champs dérivés des photos/voyages (`topCountries`, `topCameraModels`, `mostActiveYear`) — les adresses n'existaient pas encore dans `ProfileStats` à ce moment-là, donc ne pouvaient pas y figurer. Ajout d'un champ `totalAddresses` à `addressStats` (calculé une fois, réutilisé aussi bien pour la condition vide que comme donnée en soi) et extension de `isEmpty` pour n'afficher "Pas encore de statistiques" que si photos ET adresses sont simultanément vides — un compte avec 0 photo mais des adresses (ou l'inverse) voit maintenant ses vraies stats partielles plutôt qu'un message d'état vide trompeur. Texte du message ajusté en conséquence ("Ajoutez des albums, des photos ou des adresses...", auparavant seuls albums/photos étaient mentionnés).

**Retouches de mise en page juste après (2026-08-22)** : les 3 cartes d'adresses, d'abord ajoutées dans la même grille que les cartes photo, déplacées dans leur propre section — plus de `v-divider` pleine largeur (juste un espacement généreux, `mt-10`), titre "Statistiques des adresses" avec icône fourchette+couteau (`mdiSilverwareForkKnife`) au lieu du motif divider+avatar utilisé pour le titre principal. Marge (`mb-10`) ajoutée sous la grille de cartes d'adresses pour la séparer de la section Bio qui suit. Bandeau "Aperçu rapide" (pays visités / tags par album / année la + active, en haut de la section photo) supprimé en totalité — jugé sans intérêt par l'utilisateur ; les mêmes icônes (`mdiEarth`, `mdiTagMultiple`, `mdiCalendarStar`) retirées des imports, désormais inutilisées. Titre principal "Statistiques" renommé "Statistiques des albums" et complété d'une icône livre ouvert (`mdiBookOpenVariant`), en miroir du titre "Statistiques des adresses".

---

## Retour utilisateur : carrousel "Photos à la une" sans défilement en dessous de 5 photos

> ✅ **Fait et testé** (compte jetable : 3 photos verticales marquées "à la une" → carrousel confirmé remplacé par une simple rangée centrée, sans flèches ni pastilles, capture d'écran à l'appui ; 3 photos supplémentaires ajoutées, soit 6 au total → carrousel classique confirmé de retour, flèches gauche/droite et 4 pastilles visibles — non-régression vérifiée).

`HomeCarousel.vue` (desktop uniquement — la grille mobile statique 4 photos n'était de toute façon déjà pas un vrai carrousel à flèches/pastilles, donc pas concernée) : nouvelle branche `v-else-if="carouselPhotos.length < 5"`, insérée entre le mode mobile et le carrousel desktop existant — simple rangée `d-flex justify-center flex-wrap`, toutes les photos affichées directement (pas de pagination par 4, pas de flèches précédent/suivant, pas de pastilles, pas de transition de glissement). Le carrousel à défilement (déjà existant, inchangé) ne s'active que pour 5 photos ou plus, seuil où faire défiler prend effectivement du sens.

**Bug trouvé et corrigé juste après : les photos n'avaient pas la même taille qu'en mode carrousel** — `v-img` avait bien `width="266"` / `height="400"` en dur (mêmes valeurs que la taille d'une tuile en mode carrousel, `1100px` réparti sur 4 colonnes), confirmé dans l'attribut `style` inline, mais le rendu réel mesurait ~445px de large. Cause : `v-img`/`VResponsive` a `flex: 1 1 auto` par défaut, et dans un conteneur `d-flex flex-wrap` avec seulement 3 éléments (donc de la place en trop sur la ligne), ce `flex-grow` étirait chaque tuile pour combler l'espace restant, par-dessus la largeur explicite. Corrigé en ajoutant `flex-grow-0` à la classe de chaque `v-img` de cette branche — largeur/hauteur inline désormais bien respectées (266×400 vérifié via `getBoundingClientRect`), identiques à la taille utilisée en mode carrousel quel que soit le nombre de photos affichées.

---

## Signalement utilisateur : album "abonnés seulement" visible par un non-abonné — non reproduit, + badge de visibilité sur les cartes d'album

**Investigation du signalement** : reproduction tentée avec deux comptes jetables A (non abonné) et B (propriétaire) — album de B créé public, vérifié visible par A (liste `GET /api/voyages?username=B` et détail `GET /api/voyages/by-folder/:folder`), puis basculé en "Abonnés" via un vrai `PUT /api/voyages/:id` (le même endpoint que le modal d'édition réel, pas un contournement SQL), et revérifié : dans les deux cas (liste et détail), A ne voit plus l'album (`[]` / 404) une fois la visibilité changée. `visibilityScope`/`canView` (`backend/src/lib/ownership.ts`) et la cascade de visibilité vers les photos (`modifyVoyageInDataVoyages`, `voyages.ts`) se sont comportés correctement à chaque étape testée — **aucune fuite reproduite côté backend**. Hypothèse la plus probable, non vérifiable sans plus de détails : un onglet de A resté ouvert sur la liste AVANT le changement de visibilité par B, non rafraîchi ensuite (la donnée en mémoire côté client ne se met pas à jour toute seule sans rechargement). Signalé à l'utilisateur pour confirmation/repro plus précise si le problème persiste malgré le badge ci-dessous, qui devrait au moins rendre le diagnostic visuel immédiat.

> ⚠️ **Bug de fiabilité trouvé et corrigé en cours de route (sans rapport avec le signalement initial)** : `getVoyageByIdFromDataVoyages` (`GET /api/voyages/:id`) faisait `parseInt(id)` sans jamais vérifier le résultat, puis interrogeait Postgres avec ce NaN — sans try/catch autour du handler, l'exception Postgres (`invalid input syntax for type integer: "NaN"`) n'était rattrapée nulle part et **faisait planter tout le processus backend**, coupant l'accès à l'API pour tous les utilisateurs en même temps. Déclenché par accident pendant cette investigation (une requête `/api/voyages/<un-nom-de-dossier>` non numérique tombe sur cette route faute de correspondance plus spécifique). Corrigé par une garde `Number.isFinite(voyageId)` → 400 propre au lieu du crash.

**Badge de visibilité sur chaque carte d'album** (`VoyageCard.vue`) : petit `v-chip` arrondi (masqué sur la page de consultation d'un album, `isVoyageConsultPage`, où le contexte est déjà explicite) — cadenas grand ouvert vert "Public" (`mdiLockOpenVariantOutline`), cadenas mi-ouvert orange "Abonnés seulement" (`mdiLockOpenOutline`), cadenas fermé rouge "Privé" (`mdiLockOutline`), retombe sur "Public" si `visibility` est absent (même défaut que `normalizeVisibility` côté backend). Testé avec les 3 états sur les cartes du propriétaire — capture d'écran à l'appui pour les trois. **Repositionné juste après** (retour utilisateur) : d'abord affiché au-dessus de la carte, déplacé à côté du titre de l'album (sur la photo de couverture) avec un fond gris translucide fixe (`rgba(120,120,120,0.35)`, `v-chip variant="text"` pour le texte/icône dans la couleur de visibilité sans fond Vuetify propre) — lisible sur n'importe quelle photo de couverture, claire ou sombre, sans jamais imposer un fond plein coloré.

---

## Retour utilisateur : refonte de la liste abonnés/abonnements, confirmations de déconnexion et désabonnement, divider orphelin sur profil complet

> ✅ **Fait et testé** (deux comptes jetables A/B, A abonné à B : liste "Abonnements" de A confirmée avec le nouveau design — titre centré, croix de fermeture en cercle sombre flottant, avatar gris par défaut si pas de photo, bouton pilule gris clair ; confirmation de désabonnement testée à la fois depuis cette liste et depuis la barre de stats du profil de B — annulation confirmée sans effet, confirmation testée avec un **bug de course trouvé et corrigé en cours de route** (voir plus bas) ; confirmation de déconnexion testée depuis `/parametres` — modal affichée, token toujours présent tant que non confirmé ; divider du profil confirmé disparu une fois les 7 étapes de complétion du profil réellement complétées (compte de test avec displayName/avatar/couverture/bio/intérêts/album/adresse tous renseignés), toujours présent sur un profil incomplet — capture d'écran à l'appui pour chaque cas).

**1. Refonte de `ModalFollowList.vue`** (liste abonnés/abonnements, ouverte depuis la barre de stats du profil et depuis `SettingsAccountOptions.vue`) : `BaseDialog` reçoit désormais `card-class="follow-list-card rounded-xl"` et `card-style="width: 440px; max-width: 92vw"` (le prop `width` qu'elle recevait avant n'existait pas sur `BaseDialog` et n'avait donc jamais eu d'effet — `v-dialog` est câblé en dur sur `width="auto"` dans ce composant partagé). Titre centré et croix de fermeture transformée en cercle sombre flottant en haut à droite, en ciblant le bouton de fermeture déjà rendu par `BaseDialog` via `:deep(.follow-list-title .v-btn)` — pas de modification de `BaseDialog.vue` lui-même (partagé par de nombreuses autres modales, trop risqué à changer globalement pour un seul cas). Lignes de la liste : espacement généreux (`ga-3`, padding par ligne), coins arrondis (`border-radius: 16px`), avatar par défaut passé d'une initiale colorée à une icône silhouette grise (`mdiAccountCircle` sur fond `grey-darken-2`) quand pas de photo, bouton d'action reskiné en pilule gris clair (`rounded-pill`, `color="grey-lighten-3"`) plutôt qu'un bouton outlined rectangulaire.

**2. Confirmation avant déconnexion** — nouveau `src/components/app/ModalConfirmLogout.vue` (même patron que `ModalDeleteVoyage.vue` : icône dans un cercle teinté, titre + sous-texte centrés, paire de boutons Annuler/Confirmer), câblé aux 3 endroits qui appelaient `authStore.logout()` directement sans aucune confirmation : `AppNavDesktop.vue`, `AppNavMobile.vue` et `SettingsPage.vue` — tous passent maintenant par `modalStore.open({ component: ModalConfirmLogout, componentProps: { onConfirmed: () => { authStore.logout(); router.push(...) } } })`.

**3. Confirmation avant désabonnement** — nouveau `src/components/app/ModalConfirmUnfollow.vue`, même patron, câblé aux deux endroits qui désabonnent réellement : le bouton "Ne plus suivre" de `HomeFollowBar.vue` (interception dans `HomePage.vue`, `onToggleFollow` — seule la transition `'following' → 'none'` est confirmée ; suivre, ou annuler une demande encore `'pending'`, restent immédiats sans friction) et le bouton "Ne plus suivre" de `ModalFollowList.vue` (ouvert `{ stacked: true }` par-dessus la liste, puisque chaque ligne de cette liste en mode "following" est par définition un désabonnement).

**Bug de course trouvé et corrigé pendant les tests** : `modalStore`'s `open(state, { stacked: true })` ne préserve pas l'instance Vue déjà montée de la modale empilée — au `close()`, il ne fait que réassigner un descriptif `{component, componentProps}`, ce qui démonte/remonte réellement `ModalFollowList` (et relance donc son propre chargement de la liste, `onMounted(load)`). Le premier jet de `ModalConfirmUnfollow` fermait la modale (`close()`) puis appelait `onConfirmed()` en fire-and-forget — la requête de désabonnement et le rechargement de la liste démarraient donc en parallèle, sans garantie d'ordre : si le rechargement gagnait la course, la ligne désabonnée restait affichée (les compteurs, eux, se mettaient bien à jour via le callback `onChanged`, partagé et non affecté par le remount — d'où un état visuellement incohérent, compteur à jour mais ligne encore présente). Corrigé en rendant `confirm()` `async` et en attendant `await props.onConfirmed()` avant d'appeler `close()` — le désabonnement est donc bien persisté côté serveur avant que la liste ne se recharge.

**4. Divider orphelin quand le profil est déjà complet** — `HomePage.vue` affichait un `<v-divider>` entre la barre de stats et la section "Complétez votre profil" inconditionnellement dès `isOwnProfile` vrai, sans jamais regarder si cette section avait quelque chose à afficher en dessous ; `HomeProfileCompletion.vue` se contentant de ne rien rendre du tout une fois les 7 étapes complètes (`v-if="!allComplete"` sur sa racine), le divider se retrouvait à flotter seul, juste au-dessus du carrousel de photos. Logique de complétion extraite dans un helper partagé, `src/views/homePage/helpers/profileCompletion.ts` (`isProfileComplete(profile)`, mêmes 7 critères qu'avant, maintenant une seule source de vérité) — réutilisée à la fois dans `HomeProfileCompletion.vue` (`allComplete`) et dans la condition du divider de `HomePage.vue` (`v-if="profile && isOwnProfile && !isProfileComplete(profile)"`), qui disparaît donc désormais en même temps que la section qu'il est censé introduire.

**5. Retour utilisateur juste après : même confirmation pour "Retirer" un abonné** — nouveau `src/components/app/ModalConfirmRemoveFollower.vue`, copie conforme de `ModalConfirmUnfollow.vue` (même structure, même précaution `await props.onConfirmed()` avant `close()` pour éviter le même bug de course avec le remount de `ModalFollowList` au dépilement), câblé au bouton "Retirer" de la liste des abonnés (`mode === 'followers' && isOwnProfile`) — `usersService.removeFollower(...)` (déjà existant) n'est donc plus jamais appelé sans confirmation préalable. Testé avec deux comptes jetables (B abonné de A, A retire B depuis sa propre liste d'abonnés) : annulation confirmée sans effet, confirmation testée avec la ligne bien retirée et l'état vide affiché ensuite.

---

## Retouches sur le badge de visibilité, + bug trouvé : photo de couverture d'album pas mise à jour sans recharger la page

> ✅ **Fait et testé** (badge : allers-retours sur l'opacité du fond confirmés à l'écran, actuellement `rgba(60, 60, 60, 0.8)`, gris opaque foncé, texte dans la couleur de visibilité — visible aussi bien sur la carte de la liste des albums que sur celle en haut de la page de consultation d'un album ; couverture : compte jetable avec un album 2 photos (rouge = couverture initiale, bleue = à définir), changement de couverture depuis le modal "Modifier la photo" ouvert sur la photo bleue, confirmé sans recharger la page — la carte d'album en haut passe bien du rouge au bleu, vérifié par comparaison directe du `src` de l'image avant/après).

**Badge de visibilité** : fond repassé plusieurs fois selon retours successifs — d'abord opaque coloré, puis gris très translucide (`0.18`), correction finale vers un gris opaque foncé (`rgba(60, 60, 60, 0.8)`) qui reste lisible sur n'importe quelle photo de couverture tout en gardant le texte/icône dans la couleur de visibilité (vert/orange/rouge, `v-chip variant="text"`, sans fond Vuetify propre). Affiché désormais aussi sur la carte de la page de consultation d'un album (`isVoyageConsultPage`) — la condition qui le masquait spécifiquement à cet endroit a été retirée, seuls les autres éléments propres à cette page (bouton spine, suppression, "Ouvrir l'album") restent conditionnés par `isVoyageConsultPage`.

**Bug trouvé et corrigé : photo de couverture pas mise à jour sans recharger la page** — `ModalEditPhoto.vue` a bien un bouton "Faire de cette photo la photo de couverture de l'album" (`setCoverPhoto`) qui persiste correctement côté serveur (`isMain: true`, cascade déjà en place dans `modifyPhotoMeta` pour mettre à jour `voyages.picture`) et appelle même déjà `props.onPhotoUpdated?.(photo)` — mais le seul endroit qui ouvre ce modal pour une photo consultée dans le viewer (`PhotoInfo.vue`, bouton "Modifier la photo", utilisé par la page de consultation d'un album ET par "Mes Photos"/le globe/le carrousel du profil) ne passait **aucun** callback `onPhotoUpdated` à `ModalEditPhoto` — l'information n'allait donc nulle part, y compris vers `VoyageConsultPage.vue` dont la carte du haut (`VoyageConsultActionBar` → `VoyageCard`) est alimentée par son propre état local `voyageInfo.picture`, jamais retouché après un tel changement. Corrigé sur le même patron déjà en place pour la suppression de photo (`PHOTO_DELETED`, déjà émis par ce même fichier avec un commentaire expliquant que `PhotoInfo.vue` n'a pas accès à l'état des pages appelantes) : nouvel événement `EventBusName.PHOTO_UPDATED`, émis par `PhotoInfo.vue` avec `{ folder, photo }`, écouté par `VoyageConsultPage.vue` qui met à jour `photos.value` (photo modifiée remplacée dans le tableau local) et, si `photo.isMain` est vrai, `voyageInfo.value.picture` (+ retire `isMain` des autres photos locales pour rester cohérent avec l'exclusivité déjà appliquée côté serveur). Passage par l'event bus plutôt que par un prop/callback classique par cohérence avec le patron déjà établi dans ce fichier pour la suppression — pas une nouvelle convention introduite pour l'occasion.

---

## Signalement utilisateur : album privé de user B "consultable" par user A — pas une vraie fuite, mais un vrai bug d'affichage

> ✅ **Fait et testé** (compte jetable A non abonné à B, album privé de B — d'abord créé directement `visibility='private'`, puis re-testé après un vrai `PUT` de public à privé comme lors d'un vrai retour utilisateur sur ce même sujet : liste des albums de B via l'API confirmée vide pour A, détail par dossier et par id confirmés 404, page profil de B confirmée sans le titre de l'album privé, page liste confirmée sans lui non plus. Navigation directe vers l'URL de l'album privé, AVANT correctif : reproduite exactement — une carte d'album "vide" avec titre placeholder "Titre" et badge "Public" s'affichait à la place d'un message d'erreur, malgré un toast d'erreur discret en bas d'écran ; APRÈS correctif : écran "Cet album n'existe pas ou n'a pas pu être récupéré" confirmé à la place, plus aucune carte. Non-régression vérifiée sur un album public réel existant, toujours chargé normalement).

**Investigation** : `visibilityScope`/`canView` (`backend/src/lib/ownership.ts`) et la route `GET /api/voyages/by-folder/:folder` ont été revérifiés de bout en bout (liste scopée par profil, détail par dossier, détail par id, accès anonyme) — **aucune fuite de données réelle constatée à aucun niveau**, le backend renvoie systématiquement une liste vide ou un 404 à un non-propriétaire/non-abonné sur du contenu privé, avec ou sans authentification.

**Le vrai bug, purement frontend** : `getVoyageByFolderFromDataVoyages` (`src/services/voyageService.ts`) utilisait `fetch()` sans jamais vérifier `response.ok` avant d'appeler `response.json()` — or `fetch` ne rejette **jamais** sur un statut 4xx/5xx (seulement sur une vraie erreur réseau). Sur le 404 renvoyé pour un album privé, cette fonction retournait donc silencieusement le corps d'erreur JSON (`{ error: "Voyage not found for folder: ..." }`) comme si c'était un `IVoyage` valide. `VoyageConsultPage.vue` assignait ce résultat à `voyageInfo.value` sans qu'aucune exception ne soit levée, et `VoyageCard.vue` — recevant un objet qui n'a aucun des champs attendus — retombait sur ses valeurs de prop par défaut ("Titre", pays "France", badge "Public"), affichant une carte d'album factice mais crédible plutôt qu'un message d'erreur. Le second appel de la même fonction de chargement (`getVoyagePhotos`, dans `photosService.ts`, qui lui vérifiait déjà correctement `response.ok`) levait bien une exception — mais le `catch` de `loadVoyageData` ne positionnait `errorMessage` que si le message contenait le texte `"not valid JSON"` (un cas d'erreur bien plus spécifique que celui-ci), donc cette exception réelle n'aboutissait finalement qu'à un toast discret, sans jamais remplacer le contenu de la page par l'écran d'erreur pourtant déjà prévu pour ce cas.

**Corrigé à la fois à la source et en profondeur** : `voyageService.ts` — `getVoyageByFolderFromDataVoyages`, `getVoyageByIdFromDataVoyages` et `getAllVoyagesFromDataVoyages` vérifient désormais `response.ok` et lèvent une exception sur un statut d'erreur (même patron déjà utilisé dans `photosService.ts`, qui n'avait jamais eu ce problème). `VoyageConsultPage.vue` — le filtre étroit sur le texte de l'erreur dans `loadVoyageData` a été retiré : **tout** échec de chargement (album privé, inexistant, erreur réseau...) affiche désormais l'écran d'erreur dédié, sans dépendre de la formulation exacte du message.

---

## Bug trouvé par l'utilisateur : bouton "Ne plus suivre" affiché dans la liste des abonnements de quelqu'un d'autre

> ✅ **Fait et testé** (deux comptes jetables A/B, B abonné de A : A consulte le profil de B, ouvre la liste "Abonnements" de B, y voit son propre nom — confirmé qu'aucun bouton n'apparaît sur cette ligne ni sur aucune autre, capture d'écran à l'appui).

**Règle de gestion** : dans la liste des abonnés/abonnements affichée depuis un modal, aucun bouton d'action ne doit apparaître si ce n'est pas _son propre_ profil que l'on consulte — ces listes ne montrent alors que des informations, jamais de contrôle.

`ModalFollowList.vue` : le bouton "Retirer" (mode `followers`) vérifiait déjà correctement `isOwnProfile`, mais le bouton "Ne plus suivre" (mode `following`) ne le vérifiait pas — il s'affichait sur **toutes** les lignes de la liste "Abonnements" de n'importe quel profil consulté, propriétaire ou non. Au-delà de l'aspect visuel trompeur (repéré ici quand A, en visitant le profil de B, se voyait lui-même listé avec ce bouton, puisque B le suit), le bug était plus profond qu'un simple problème d'affichage : cliquer dessus appelait `usersService.unfollow(ligne.username)`, une action qui s'applique toujours au compte de l'utilisateur **connecté** — en consultant la liste d'abonnements d'un tiers, ce bouton aurait donc tenté de désabonner le visiteur d'un compte qu'il ne suit peut-être même pas. Corrigé en ajoutant la même garde `&& isOwnProfile` déjà présente sur "Retirer".

---

## Bug trouvé par l'utilisateur : un admin voyait les albums privés/abonnés-only de n'importe qui en navigation normale

> ✅ **Fait et testé** (compte jetable passé admin en base, JWT ré-émis avec `isAdmin: true` pour que la revendication soit bien prise en compte — le token embarque `isAdmin` à l'émission, jamais revérifié en base ensuite ; victime jetable avec un album public, un "abonnés seulement" et un privé : requête authentifiée admin sur `GET /api/voyages?username=victime` confirmée identique à la requête anonyme après correctif — seul l'album public renvoyé dans les deux cas ; accès direct à l'album privé par son dossier confirmé 404 même pour l'admin ; rendu frontend de la liste confirmé n'affichant que l'album public).

**Signalement** : en tant qu'utilisateur A (admin), deux requêtes vers `GET /api/voyages?username=B` observées en parallèle sur le réseau — l'une avec un bearer token (4 albums, dont un privé et un "abonnés seulement"), l'autre sans (2 albums, les seuls réellement autorisés) — et le front affichait les 4. Pas un bug de double-requête ou de fusion : la requête sans bearer venait de `VoyagesListSideFilter.vue` (construction des options de filtre, sans lien avec l'affichage des cartes), tandis que la requête AVEC bearer — celle qui alimente réellement la liste affichée — passait par `visibilityScope()`, dont le bypass `Boolean(req.isAdmin)` faisait strictement ce qu'il était censé faire : montrer tout le contenu à un compte admin, y compris en navigation normale de profil.

**Décision** : sur avis explicite de l'utilisateur ("les 2 que je ne devrais pas voir"), ce bypass n'a pas sa place dans une navigation standard — consulter la liste d'albums ou le détail d'un album d'un profil reste une action de lecture ordinaire, pas un acte de modération. Vérifié au préalable que rien de légitime n'en dépendait : les seules routes réellement admin (`/api/stats`, `/api/admin/notes`) sont protégées indépendamment par le middleware `requireAdmin` au niveau de la route, sans jamais passer par `canView`/`visibilityScope`.

**Corrigé** dans `backend/src/lib/ownership.ts` : le bypass `req.isAdmin` retiré de `canView()` et de `visibilityScope()` (les deux fonctions qui gouvernent la lecture de tout le contenu scopé par visibilité — voyages, adresses, lieux, commentaires, likes, stats de profil) — un admin qui parcourt un profil normalement voit désormais exactement ce qu'un visiteur ordinaire verrait. `canMutate()` (édition/suppression) garde volontairement son bypass admin, non concerné par ce signalement — une capacité de modération légitime, distincte de la simple consultation.

---

## Bug trouvé en aparté (signalé par l'utilisateur après coup) : boutons de gestion sur `VoyageCard.vue` visibles pour n'importe quel visiteur connecté

> ✅ **Fait et testé** (deux comptes jetables A/B avec un album chez B : A consultant la liste d'albums de B confirmé sans le bouton suppression ni la pastille de personnalisation de tranche sur la carte ; B consultant sa propre liste confirmé avec les deux — capture d'écran à l'appui pour le cas A).

Repéré en testant le correctif précédent (le badge "Public" d'une carte affichée à l'admin en train de tester). `VoyageCard.vue` : le bouton de suppression et la pastille "personnaliser la tranche" ne vérifiaient que `isAuthenticated`, sans aucune vérification de propriété — même classe de bug que celle déjà corrigée cette session sur `VoyageConsultActionBar.vue`/`PhotoInfo.vue`, mais ce composant-carte (utilisé dans les listes d'albums et sur la page profil, contrairement aux deux premiers) n'avait pas été couvert par ce correctif-là.

**Complication** : `cardInfos.ownerUsername` n'est disponible que sur l'endpoint de détail d'un album (avec sa jointure `users`) — l'endpoint de liste, lui, ne le renseigne jamais. Un test par propriétaire au niveau de la carte elle-même était donc impossible sans changer l'API. Contourné en s'appuyant sur le fait que les deux pages qui affichent des listes de cartes (`VoyagesListPage.vue`, `HomeVoyages.vue`) sont elles-mêmes déjà scopées à un seul profil et connaissent déjà `isOwnProfile` (comparaison route/profil vs utilisateur connecté) — nouveau prop `isOwnProfile` sur `VoyageCard.vue`, transmis par ces deux pages, combiné à `authStore.isAdmin` (même logique que `canMutate()` côté backend, cohérent avec la décision prise juste au-dessus de garder le bypass admin pour la modération) dans un nouveau `canManageAlbum`, qui remplace `isAuthenticated` sur les deux boutons concernés. Par défaut à `false` si non renseigné (les deux usages sur `VoyageConsultActionBar.vue` n'ont pas besoin de ce prop, `isVoyageConsultPage` y masque déjà ces boutons intégralement).

---

## Retour utilisateur : le badge de la cloche de notifications ne devait retomber à 0 qu'en cliquant sur une notif précise

> ✅ **Fait et testé** (A suit B via l'action réelle de suivi (pas un insert SQL direct) pour déclencher une vraie notification chez B : badge "1" confirmé visible sur la cloche avant ouverture ; badge confirmé disparu après ouverture puis fermeture du panneau **sans avoir cliqué sur la notification elle-même** ; panneau rouvert ensuite : la notification garde bien sa pastille "non lu" individuelle, donc pas marquée comme lue pour autant — seul le badge de la cloche a changé).

**Distinction volontaire entre deux notions déjà existantes mais jusqu'ici confondues** : `unreadCount` (le compte serveur, décrémenté par `markRead`/`markAllRead`, contrôle aussi la pastille individuelle `notif.read` de chaque ligne) pilotait directement l'affichage du badge — d'où le comportement signalé, le badge ne retombant à 0 que si chaque notif était individuellement cliquée (ou via "Tout marquer comme lu"). Une simple solution de facilité (appeler `markAllRead()` dès l'ouverture du menu) aurait réglé le chiffre affiché mais aurait aussi fait disparaître instantanément la pastille "non lu" de chaque ligne avant même d'avoir eu le temps de les voir — un changement plus large que demandé, et qui aurait rendu le lien "Tout marquer comme lu" existant redondant.

**Corrigé** en ajoutant un état purement local, séparé de `unreadCount`/`notif.read` : `badgeSeen` dans `notificationsStore.ts`, mis à `true` par une nouvelle action `dismissBadge()` (appelée à l'ouverture du menu dans `NotificationBell.vue`, en plus du `fetchList()` déjà là) — le badge se cache alors (`badgeVisible = unreadCount > 0 && !badgeSeen`) sans toucher au statut individuel de lecture de chaque notification. Un `watch` sur `unreadCount` remet `badgeSeen` à `false` dès qu'il **augmente** (une vraie nouvelle notif vient d'arriver, détectée par le polling déjà en place) — une simple baisse (lecture individuelle ou "tout marquer comme lu") ne rétablit pas le badge. Comportement standard de la plupart des applications à notifications (Gmail, Slack...) : ouvrir la cloche = "vu", cliquer une notif précise = "lu".

---

## Retour utilisateur : icônes d'orientation + panneau explicatif sur les stats "Style photographique"

> ✅ **Fait et testé** (compte jetable, 6 photos avec EXIF varié (ISO/focale/vitesse/ouverture) et orientations mixtes portrait/paysage/carré : icônes de cadrage confirmées affichées au-dessus de chaque pourcentage ; texte des listes ISO/Focale/Vitesse réduit confirmé visuellement ; les 4 icônes "info" confirmées présentes ; comportement clic confirmé — survol seul n'ouvre rien, clic ouvre le panneau, clic à l'extérieur le referme ; panneau confirmé en grand format (960px) avec texte + schéma complet lisibles — plusieurs itérations de taille en direct avec l'utilisateur avant validation).

**1. Icônes pour Portrait/Paysage/Carré** (bloc "Style de cadrage") : `mdiCropPortrait`, `mdiCropLandscape`, `mdiCropSquare` — le jeu d'icônes MDI conçu spécifiquement pour représenter une orientation de cadrage (déjà utilisées dans ce sens par de nombreux éditeurs photo), plutôt que d'improviser avec des icônes plus génériques.

**2. Texte plus petit sur les listes ISO/Focale/Vitesse d'obturation** : nouvelle classe `.exif-small-text` (`font-size: 0.7rem`) ajoutée aux `BaseTypography` de label/pourcentage de chaque ligne (déjà en `variant="caption"`, mais visiblement encore trop grand au goût de l'utilisateur) et à la ligne récapitulative de l'ouverture ("f/X en moyenne").

**3. Icône info + panneau explicatif par statistique** : `mdiInformationOutline` ajouté à côté de chaque titre (Sensibilité ISO, Focale, Vitesse d'obturation, Ouverture), texte explicatif court propre à chaque notion, plus le schéma complet demandé — réutilisation directe de l'image déjà fournie dans le projet (`src/assets/images/explications_appareil_photo.png`, un poster à 4 quadrants ISO/Focale/Vitesse/Ouverture) plutôt que d'en dessiner un nouveau par notion : le même poster complet s'affiche dans les 4 panneaux (chaque section reste repérable par ses couleurs/numéros propres sur le poster), option la plus robuste plutôt qu'un découpage en 4 recadrages distincts par CSS (fragile à aligner correctement sans outil de retouche d'image disponible).

**Itérations en direct avec l'utilisateur** : d'abord implémenté avec `v-tooltip` (survol) et une taille de contenu modeste (`max-width: 360`) — jugé illisible, la largeur `max-width` de Vuetify ne forçait pas réellement la largeur du contenu (qui se calait sur le texte court, entraînant une image ratatinée puisque `width: 100%` héritait de cette largeur non forcée). Corrigé en fixant une largeur explicite sur le conteneur (`width: min(...)`, pas juste un plafond) plutôt qu'un simple `max-width`, puis agrandi deux fois de suite sur retour direct (360 → 700 → 960px). Comportement changé une dernière fois de `v-tooltip` (ouverture au survol) vers `v-menu` (ouverture au clic, `:close-on-content-click="false"`) sur demande explicite — même structure de contenu et de style, seul le composant Vuetify change.

---

## Retour utilisateur : label "% des photos" au-dessus des barres des stats EXIF

> ✅ **Fait et testé** (compte jetable, 6 photos avec ISO/focale/vitesse variés et un `cameraModel` renseigné (nécessaire pour que le bloc statistiques ne s'affiche pas en état vide — voir remarque ci-dessous) : capture d'écran confirmant le label "% des photos" bien positionné au-dessus de la colonne barre/pourcentage — et non au-dessus de la colonne des noms de tranche — pour Sensibilité ISO, Focale et Vitesse d'obturation ; absent d'Ouverture, qui n'a pas de liste de tranches).

Ajout d'une ligne d'en-tête `% des photos` juste avant chacune des trois listes de tranches (`v-for` sur `buckets`) du bloc "Style photographique" (ISO, Focale, Vitesse d'obturation). Alignée sur la colonne barre/pourcentage grâce à un `div.exif-bucket-label` vide en première position (même classe à largeur fixe que la colonne des noms de tranche sur chaque ligne en dessous), pour que le label ne se retrouve pas au-dessus des noms de tranche mais bien au-dessus des barres, conformément à la demande. Non ajouté sur "Ouverture", qui n'affiche qu'une valeur moyenne unique (`f/X en moyenne`) sans liste de tranches ni barres.

**Remarque incidente (pas un bug corrigé ici, juste ce qui a compliqué la vérification)** : le calcul `isEmpty` de `HomeStats.vue` ne tient compte que de `topCountries`, `topCameraModels`, `mostActiveYear` et `addressStats.totalAddresses` — un profil avec uniquement des données EXIF/orientation (sans pays ni modèle d'appareil renseigné) affiche donc l'état vide "Pas encore de statistiques" au lieu du bloc EXIF, alors que ce dernier aurait des données à montrer. Repéré uniquement parce que le compte de test n'avait pas de `cameraModel` sur ses photos ; contourné en le renseignant, sans toucher au fichier — hors périmètre de la demande de l'utilisateur.

---

## Retour utilisateur : déplacement du contenu de "Modifier mon profil" vers une nouvelle sous-section des paramètres

> ✅ **Fait et testé** (compte jetable : confirmé que le bouton "Modifier mon profil" a bien disparu de la page profil (seule reste l'icône roue crantée) ; navigation vers `/parametres`, clic sur la nouvelle entrée de sidebar "Modifier mon profil" — formulaire (nom affiché, bio, centres d'intérêt) bien pré-rempli ; modification + "Enregistrer" confirmée persistée (toast de succès, puis re-vérifiée après rechargement de `/parametres?section=profile` et de la page profil elle-même, qui affiche désormais le nouveau nom et coche les étapes correspondantes dans "Complétez votre profil").

Le modal `ModalEditProfile.vue` (nom affiché, bio, centres d'intérêt photo, plus un toggle "Compte privé" qui faisait doublon avec celui déjà présent dans la sous-section "Paramètres du compte" de `/parametres`) est supprimé. Son contenu (hors toggle "Compte privé", volontairement non dupliqué — voir remarque) devient une nouvelle sous-section de la sidebar de `/parametres` : `SettingsProfileInfo.vue`, entre "Informations générales" (identité de connexion) et "Paramètres du compte" (visibilité + réseau). Contrairement au modal (alimenté par les props du parent), ce composant se charge de son propre fetch (`usersService.getByUsername`) au montage, à l'image de `SettingsAccountOptions.vue` déjà voisin.

Le bouton "Modifier mon profil" de `HomeHero.vue` est supprimé ; seule reste l'icône roue crantée déjà existante (`goToSettings`, vers `/parametres`). Les trois étapes de `HomeProfileCompletion.vue` qui ouvraient ce modal ("Ajoutez un pseudo", "Rédigez une bio", "Choisissez vos centres d'intérêt photo") naviguent désormais directement vers `/parametres?section=profile` — nouveau paramètre de requête lu par `SettingsPage.vue` à l'initialisation de `activeSection` (repli sur `'general'` si absent ou invalide), pour permettre un lien profond direct vers cette sous-section précise plutôt que d'atterrir sur la première par défaut.

**Remarque** : le toggle "Compte privé" du modal original n'a pas été recopié dans la nouvelle sous-section — il existe déjà, identique, dans "Paramètres du compte" (`SettingsAccountOptions.vue`), ajoutée lors d'un travail précédent sur cette même page de paramètres. Le dupliquer dans deux sous-sections différentes de la même page aurait été source de confusion, sans que la demande ne l'exige explicitement (elle demandait de déplacer le contenu du modal, pas de le dupliquer avec un contrôle déjà présent ailleurs sur la même page).

---

## Retour utilisateur : titre d'album limité à 20 caractères (étape 1 de la création)

> ✅ **Fait et testé** (compte jetable, page `/u/<username>/albums/nouveau` : saisie d'un texte de 52 caractères confirmée tronquée à exactement 20 dans le champ, compteur "20 / 20" affiché sous le champ, capture d'écran à l'appui).

`AddAlbumPage.vue`, étape "Titre" (`currentStep.key === 'title'`) : ajout de `maxlength="20"` et `counter="20"` sur le `BaseInputTextFields` du titre. `BaseInputTextFields.vue` ne déclare pas ces props explicitement, mais son unique racine de template est un `v-text-field` — les attributs non déclarés (`maxlength`, `counter`) retombent donc automatiquement dessus via le comportement standard de Vue (fallthrough attributes), sans qu'il soit nécessaire de modifier le composant partagé. Limite appliquée uniquement à la création (demande explicitement scopée à l'étape 1) ; aucune contrainte de longueur équivalente n'existe côté backend, donc pas de conflit.

---

## Retour utilisateur (RG) : impossible de mettre en "photo à la une" une photo d'un album privé ou abonnés seulement

> ✅ **Fait et testé** (compte jetable, trois albums public/abonnés seulement/privé avec une photo chacun : bouton "Afficher cette photo dans vos photos principales" confirmé désactivé + texte "Uniquement possible pour un album public." affiché pour les deux albums restreints, capture d'écran à l'appui ; côté API, `PATCH .../photos/1/meta` avec `isDisplayedOnHomePage: true` confirmé refusé (400) pour l'album abonnés seulement — déjà refusé pour le privé — et accepté pour le public ; cascade vérifiée : passage d'un album public en "abonnés seulement" via `PUT /api/voyages/:id` confirmé décochant automatiquement `isDisplayedOnHomePage` sur sa photo).

Signalé au départ comme un signalement de fuite de confidentialité ("je vois 3 photos à la une d'un compte que je ne suis pas") — investigation qui a d'abord semé le doute (le carrousel `HomeCarousel.vue` ne filtre que les photos verticales, ce qui aurait pu masquer un vrai bug de fond), mais s'est révélée être un comportement correct : ces photos appartenaient à un album "abonnés seulement" du compte visité, invisible à raison pour un visiteur qui ne le suit pas — `visibilityScope()` filtrait déjà correctement ces photos par leur propre colonne `visibility` (synchronisée avec celle de l'album contenant). Confirmé sans code à corriger côté confidentialité.

**Nouvelle règle de gestion demandée dans la foulée** : la règle existante interdisant de marquer "à la une" une photo d'un album **privé** (`ModalEditPhoto.vue`, bouton désactivé + message, garde-fou déjà présent côté backend dans `modifyPhotoMeta`) est étendue aux albums **"abonnés seulement"** — même logique, même bouton, même message, désormais générique ("Uniquement possible pour un album public.", remplace l'ancien message spécifique au privé). Étendu aux trois endroits qui appliquaient déjà la règle pour "privé" seul : le garde-fou en écriture de `modifyPhotoMeta` (backend/src/routes/voyages.ts), la cascade de décochage automatique dans `modifyVoyageInDataVoyages` (déclenchée quand un album bascule vers une visibilité restreinte alors qu'une de ses photos était déjà marquée "à la une"), et le calcul `isFeaturedUnavailable` du modal d'édition de photo.

**Bug latent découvert et corrigé au passage** : le garde-fou frontend de `ModalEditPhoto.vue` reposait sur un prop `voyageVisibility`, jamais renseigné par son unique appelant (`PhotoInfo.vue`) — le bouton n'a donc **jamais** été réellement désactivé còté UI avant ce correctif (le garde-fou backend, lui, fonctionnait). Corrigé en supprimant ce prop mort et en lisant directement `photo.visibility` (déjà renvoyée par l'API et déjà synchronisée avec la visibilité de l'album contenant côté backend, mais absente du type frontend `IPhoto` — ajoutée ici), qui n'a besoin d'aucune plomberie supplémentaire à travers les pages appelantes.

---

## Retour utilisateur : bouton pour retirer une photo des "photos à la une" depuis la page dédiée

> ✅ **Fait et testé** (compte jetable, album public avec 2 photos "à la une" : bouton "Retirer des photos à la une" confirmé présent sur la page `/u/<username>/photos` en tant que propriétaire — 2 tuiles avant clic, bouton cliqué, modal fermé automatiquement, 1 tuile restante sans rechargement de page ; confirmé absent en visiteur anonyme sur la même page, aux côtés de "Modifier la photo"/"Supprimer la photo" qui restaient déjà cachés pour un non-propriétaire).

Jusqu'ici, retirer une photo des "photos à la une" nécessitait de rouvrir le modal complet "Modifier la photo" (accessible depuis l'album, pas depuis cette page) puis de décocher l'action rapide correspondante. Ajout d'un bouton dédié "Retirer des photos à la une" directement dans `PhotoInfo.vue` (le panneau de détails du modal d'ouverture de photo), affiché uniquement quand `isMainPicturesPage && canManagePhoto` — c'est-à-dire seulement sur la page "Photos à la une" (`route.name === RouteName.MAIN_PICTURES`) et seulement pour le propriétaire du contenu (ou un admin), même garde qu'utilisée par les boutons "Modifier"/"Supprimer" déjà présents.

Au clic : `PATCH .../photos/:id/meta` avec `isDisplayedOnHomePage: false`, puis fermeture immédiate du modal (cohérent avec le fait que cette page n'a de sens que pour des photos actuellement "à la une" — rester dessus après l'action n'aurait plus de contexte). `PhotoInfo.vue` n'ayant pas accès à l'état `photos` de `MainPicturesPage.vue` (même contrainte déjà documentée pour la suppression/modification de photo), la mise à jour est répercutée via l'event bus existant `EventBusName.PHOTO_UPDATED` — réutilisé tel quel plutôt qu'un nouvel événement dédié, `MainPicturesPage.vue` s'y abonne désormais et retire simplement de sa liste toute photo dont `isDisplayedOnHomePage` devient `false`. Association par `photo.dbId` (clé technique globale de la table `photos`) plutôt que par `photo.id` (id relatif à un album, potentiellement dupliqué entre deux albums différents) — cette page agrège des photos de plusieurs albums à la fois, contrairement à `VoyageConsultPage.vue` où `PHOTO_UPDATED` était jusqu'ici consommé en scopant par dossier.

---

## Nouvelle fonctionnalité : jusqu'à 6 "top adresses" mises en avant sur le profil

> ✅ **Fait et testé** (compte jetable, 7 adresses publiques + 1 privée : les 6 premières marquées "top adresse" via l'API confirmées acceptées, la 7ème publique confirmée rejetée (400, message explicite), l'adresse privée confirmée rejetée (400, "Seule une adresse publique peut être mise en avant sur le profil") ; page profil confirmée affichant exactement 6 cartes "Top adresses :" à la fin de la section adresses, capture d'écran à l'appui ; clic sur une carte confirmé ouvrant `/u/<username>/adresses?adresseId=<id>` avec la carte de l'adresse déjà ouverte et la carte centrée dessus ; bouton "Retirer des top adresses" confirmé présent et fonctionnel sur cette même fiche, bascule vers "Ajouter comme top adresse..." après clic).

**Backend** : nouvelle colonne `addresses."isTopAddress"` (boolean, défaut `false`, migration idempotente dans `server.ts` + `schema.sql` mis à jour pour les nouvelles installations). Nouvelle route `PATCH /api/addresses/:id/top` (`addressesRoutes.toggleTopAddress`, `verifyToken`) : vérifie la propriété (`canMutate`), puis — seulement en train de **cocher** — refuse si l'adresse n'est pas publique (message dédié) ou si l'utilisateur a déjà atteint `MAX_TOP_ADDRESSES = 6` adresses en avant (décocher reste toujours possible, aucune limite ne s'y applique). Cascade ajoutée dans `update` (`PUT /api/addresses/:id`) : si la visibilité d'une adresse déjà marquée "top" passe à autre chose que `public`, `isTopAddress` est automatiquement remis à `false` — même logique que la cascade équivalente sur les photos "à la une" (section "impossible de mettre en 'photo à la une' une photo d'un album privé ou abonnés seulement", plus haut dans ce document), pour ne jamais laisser une adresse restreinte visible sur le profil via ce biais.

**Restriction "public uniquement" — décision prise par cohérence, pas explicitement demandée** : contrairement aux photos "à la une" (règle explicitement demandée par l'utilisateur), rien n'imposait cette contrainte pour les top adresses dans la demande initiale. Ajoutée car la section adresses du profil est visible par **tout visiteur** (pas seulement le propriétaire) — sans cette règle, une adresse privée ou "abonnés seulement" marquée "top" se serait retrouvée affichée en clair à n'importe qui consultant le profil, un vrai contournement de la visibilité. Mêmes mécanismes que la règle homologue sur les photos : bouton désactivé + texte explicatif ("Uniquement possible pour une adresse publique.") côté frontend, garde-fou dupliqué côté backend.

**Sélection** : nouveau bouton dans `AdresseCardSidebar.vue` (la fiche qui s'ouvre au clic sur un marqueur de la carte `/u/:username/adresses` — "la card d'une adresse sur la page adresse" de la demande), sous les boutons modifier/supprimer existants, visible uniquement pour le propriétaire du profil consulté (nouveau prop `isOwnProfile`, transmis par `AdressesPage.vue` qui le calcule déjà). Bascule "Ajouter comme top adresse sur le profil" / "Retirer des top adresses" selon l'état courant — un seul bouton, pas deux, la formulation change avec l'état. Nouveau composable `useToggleTopAddress.ts` (même structure que `useDeleteAdresse.ts`) gérant l'appel API, le toast de confirmation/erreur (message serveur affiché tel quel en cas de refus — plafond atteint ou adresse non publique) et le rafraîchissement de la liste via l'event bus `TRIGGER_RELOAD_ADRESSES` déjà utilisé par les autres actions sur une adresse.

**Affichage** : `HomeAdresses.vue` (section adresses du profil) récupère désormais la liste complète des adresses du profil consulté au montage (réutilise `useGetAdressesList`, déjà utilisé ailleurs) et filtre `isTopAddress`, affichées dans une nouvelle grille en bas de section (juste après le bouton "Voir toutes mes bonnes adresses", donc bien "à la fin" comme demandé) — absente si aucune adresse n'est mise en avant, pas de nouvel état vide dédié (la section garde son état vide existant si `addressCount === 0`). Nouveau composant `HomeTopAddressCard.vue` ("cartes spécifiques" demandées) : image de couverture en fond avec dégradé, badge du type d'adresse (icône + couleur réutilisées de `adresseTypeConfig.ts`, déjà utilisé ailleurs dans l'app), titre, ville/pays — cohérent visuellement avec les autres cartes à overlay du projet (`VoyageCard.vue`).

**Clic sur une carte** (comportement initial, remplacé juste après par le retour utilisateur suivant) : navigation vers `/u/:username/adresses?adresseId=<id>`, avec un mécanisme de lien profond ajouté à `AdressesPage.vue` pour centrer la carte et ouvrir la fiche automatiquement.

---

## Retour utilisateur : ajustements des cartes "top adresses" (grille, ouverture directe, lisibilité du texte)

> ✅ **Fait et testé** (compte jetable, 6 adresses top dont 3 avec une vraie photo de fond et 3 sans : grille confirmée en 3 colonnes × 2 lignes sur desktop, capture d'écran à l'appui ; clic sur une carte confirmé n'entraînant aucune navigation — même URL avant/après — et ouvrant directement la fiche complète (carte Leaflet, description, boutons modifier/supprimer/retirer des top adresses) par-dessus la page profil ; titre et localisation confirmés en blanc, lisibles sur les photos de fond).

**1. Grille 3×2** : `top-addresses-grid` passée de `flex-wrap` (retour à la ligne dépendant de la largeur disponible, sans garantie du nombre par ligne) à `display: grid; grid-template-columns: repeat(3, minmax(0, 220px))` — 3 colonnes fixes, donc mécaniquement 2 lignes pour 6 cartes. Réduit à 2 puis 1 colonne en dessous de 720px/420px (repli mobile non demandé explicitement mais nécessaire : 3 colonnes de 220px ne tiennent pas sur un écran de téléphone). `HomeTopAddressCard.vue` : largeur fixe (220px) remplacée par `width: 100%` + `aspect-ratio: 1` pour que chaque carte épouse sa cellule de grille plutôt que d'entrer en conflit avec elle.

**2. Ouverture directe depuis le profil** : le clic sur une carte n'envoie plus vers `/u/:username/adresses` — le mécanisme de lien profond `?adresseId=` ajouté juste avant est donc retiré de `AdressesPage.vue` (redevenu mort dès lors que son unique appelant change de comportement). À la place, `HomeAdresses.vue` importe directement `AdresseCardSidebar.vue` (le même composant "fiche complète" utilisé par la page carte) et gère son propre état `selectedAdresse` local, exactement comme le fait déjà `AdressesPage.vue` — le clic sur une carte l'ouvre en overlay par-dessus le profil, sans quitter la page. Le composant écoute aussi `EventBusName.TRIGGER_RELOAD_ADRESSES` (déjà émis par `useToggleTopAddress` et les autres actions sur une adresse) pour retirer une carte de la grille dès qu'elle est décochée depuis cette même fiche, sans recharger la page.

**3. Lisibilité du texte — bug trouvé en creusant la demande** : le texte semblait gris/sombre malgré la classe CSS `text-white` déjà présente sur les `BaseTypography` du titre et de la localisation. Cause : `BaseTypography.vue` applique toujours une couleur via un `:style` inline (`color: rgb(var(--v-theme-${textColor}))`, `textColor` valant `'black900'` par défaut si le prop dédié n'est pas fourni) — une classe CSS Vuetify comme `text-white` ne peut pas gagner contre un style inline, quel que soit l'ordre des classes. Corrigé en passant `text-color="white"` (le prop dédié du composant, déjà le pattern utilisé ailleurs dans l'app pour du texte en surimpression — `VoyageCard.vue`, `AdresseCardSidebar.vue`, `HomeMenuCards.vue`) plutôt que de compter sur une classe utilitaire, en gardant le simple `text-shadow` déjà présent pour la lisibilité sur fond clair. Un vrai contour noir (`-webkit-text-stroke` + `text-shadow` empilé en diagonale) avait été essayé en plus de la couleur, mais jugé trop appuyé visuellement par l'utilisateur ("dégueulasse") et retiré aussitôt — retour au simple flou existant, seule la couleur du texte a finalement changé.

---

## Retour utilisateur : simplification de la section "top adresses" du profil (suite du retour précédent)

> ✅ **Fait et testé** (compte jetable, 6 adresses top : label "Top adresses :" confirmé absent, image de carte statique confirmée absente, bouton "Voir toutes mes bonnes adresses" confirmé positionné directement sous la grille des 6 cartes, capture d'écran à l'appui).

`HomeAdresses.vue` : retrait du label "Top adresses :" au-dessus de la grille (le titre "Mes meilleures adresses :" en haut de section suffit désormais à introduire l'ensemble, cartes comprises) et de l'image statique `map-adresses-short.png` (carte non interactive qui menait vers `/adresses` au clic — redondante avec les nouvelles cartes, elles-mêmes cliquables et bien plus informatives). Bouton "Voir toutes mes bonnes adresses" déplacé après la grille plutôt qu'avant. `goToAdressesMap()` supprimée avec l'image qui l'appelait — dernier point d'écriture du sessionStorage `adresses-view`, jamais lu nulle part ailleurs dans le code (déjà mort avant ce ménage, confirmé par recherche globale) ; styles CSS `.map-adresses-img`/`.adresse-example-img`/`.img-align-*` retirés du même coup, plus aucune référence dans le fichier.

---

## Retour utilisateur : fermer la sidebar d'adresse au retrait d'une top adresse

> ✅ **Fait et testé** (compte jetable, une top adresse : sidebar ouverte depuis sa carte sur le profil, confirmée présente ; clic sur "Retirer des top adresses" confirmé fermant la sidebar automatiquement, en même temps que la carte disparaît de la grille — sans action supplémentaire de l'utilisateur).

`AdresseCardSidebar.vue`, `onToggleTopAddress()` : `emit('close')` ajouté après un retrait réussi (`next === false`), en plus de la mise à jour locale déjà existante de `adresse.isTopAddress`. Limité à la direction "retirer" — ajouter une adresse à ses top adresses depuis sa fiche ne ferme pas la sidebar, seule la retirer le fait, cohérent avec le fait que retirer fait disparaître la carte qui a servi de point d'entrée à cette fiche (sur le profil ; sur la page carte `/adresses`, la fiche reste ouvrable depuis le marqueur donc ce n'était pas strictement nécessaire là-bas, mais un comportement identique dans les deux contextes plutôt que de le sur-spécifier par page).

---

## Nouvelle fonctionnalité : recherche de lieu (autocomplete) à la création d'une adresse

> ✅ **Fait et testé** (compte jetable : recherche "Le Cerf-Volant, Lyon" confirmée renvoyant 1 résultat ; sélection confirmée pré-remplissant titre/adresse complète/pays/ville/latitude/longitude/type "Restaurant" exacts, capture d'écran à l'appui ; soumission du formulaire pré-rempli confirmée créant l'adresse avec succès (toast) ; ré-ouverture du modal puis "Remplir manuellement" confirmée affichant un formulaire entièrement vide, sans résidu de la recherche précédente ; côté API, requête sans token confirmée rejetée (401), et deux recherches lancées en parallèle confirmées espacées d'environ 1,1s par le throttle serveur plutôt que traitées immédiatement l'une après l'autre).

**Contexte** : le formulaire "Ajouter une adresse" (titre, adresse, pays, ville, coordonnées GPS, type...) était jugé trop lourd à remplir à la main pour un nouvel utilisateur — à l'image de Mapstr, ajout d'une recherche par nom qui pré-remplit le formulaire depuis une sélection, formulaire manuel toujours disponible en repli. Choix de **Nominatim** (OpenStreetMap) comme fournisseur après comparaison avec Google Places/Mapbox/Foursquare : gratuit sans clé API, cohérent avec les tuiles OSM déjà utilisées par `AdressesPage.vue`/`AdresseCardSidebar.vue`, et l'essentiel du besoin (villes, sites touristiques, adresses grand public dans le monde entier — pas seulement des commerces) correspond justement au point fort de sa base de données OSM, testé manuellement sur plusieurs continents (France, Pérou, Japon, Indonésie) avant de trancher.

**Backend** : nouvelle route `GET /api/geocode/search?q=...` (`verifyToken`, `backend/src/routes/geocode.ts`), proxy vers `nominatim.openstreetmap.org/search` (`format=jsonv2`, `addressdetails=1`, `accept-language=fr` — évite les noms de lieux affichés dans une écriture non-latine pour un utilisateur francophone, testé sur "Shibuya Crossing" qui revenait sinon en japonais). Réponse mappée vers `{ title, locationName, city, country, latitude, longitude, typeOfAdress }`, prête à pré-remplir le formulaire.

**Throttle serveur, pas juste un debounce frontend** : la politique d'usage de Nominatim impose 1 requête/seconde — mais cette limite s'applique à l'usage **global** de l'appli, pas par utilisateur. Un simple debounce côté frontend ne suffit pas à la garantir si plusieurs utilisateurs cherchent en même temps. Implémenté une file d'attente en mémoire dans `geocode.ts` (chaîne de promesses, espacement minimum de 1100ms entre deux appels sortants vers Nominatim, quel que soit le nombre de requêtes entrantes reçues par le backend) — vérifié : deux recherches lancées côté client au même instant ressortent bien espacées d'~1,1s côté serveur plutôt que traitées en parallèle. User-Agent identifiant (`PhotoMap/1.0 (contact: photomapdev@proton.me)`, réutilise l'email déjà affiché publiquement dans le footer/menu mobile de l'app) ajouté sur chaque requête sortante, également exigé par leur politique d'usage.

**Mapping type de lieu (best-effort)** : les tags OSM (`category:type`, ex. `amenity:restaurant`, `tourism:museum`, `place:village`) sont convertis vers un des 18 types d'adresse de l'app via une table de correspondance codée en dur côté backend (dupliquée depuis les valeurs de `ADRESSE_TYPE` plutôt qu'importée — le backend ne partage pas de types avec le frontend Vue dans ce projet). Volontairement incomplète : un tag non mappé laisse le type vide plutôt que de deviner faux, cohérent avec la garde équivalente côté frontend (`selectResult()` dans `ModalAddAdresse.vue`) qui ne pré-coche que les types qui existent réellement parmi les options du formulaire.

**Pays — repli silencieux découvert en implémentant** : le champ "Pays" du formulaire est un `<select>` fermé sur une liste de 14 pays (`COUNTRY` dans `ICountry.ts`), pas une liste mondiale — alors que Nominatim retourne n'importe quel pays de la planète. `selectResult()` ne pré-remplit donc `form.country` que si la valeur renvoyée correspond exactement à une des 14 options existantes ; sinon le champ reste vide plutôt que de contenir une valeur invisible dans le select (qui aurait semblé "rempli" en interne tout en paraissant vide à l'écran, un piège classique de select non contrôlé). **Non corrigé ici** — l'app dispose déjà d'une table `pays` complète (monde entier, utilisée par l'autocomplete pays des albums dans `AddAlbumPage.vue`) totalement indépendante de cette liste de 14 pays fermée sur les adresses ; aligner le champ "Pays" des adresses sur cette table serait cohérent et éliminerait ce repli, mais c'est un changement distinct du formulaire lui-même, pas fait dans le cadre de cette fonctionnalité de recherche.

**UX du modal** (`ModalAddAdresse.vue`) : nouvel état `mode: 'search' | 'form'`, `'search'` par défaut à l'ouverture — barre de recherche avec debounce 400ms, liste de résultats cliquables (titre + adresse complète pour désambiguïser), bouton "Remplir manuellement" toujours visible en repli (0 résultat ou lieu absent d'OSM). Une fois un résultat sélectionné (ou "Remplir manuellement" cliqué), le formulaire existant s'affiche avec un lien "← Rechercher un autre lieu" en haut (présent dans les deux cas, pas seulement après une recherche — permet de changer d'avis même après être passé en saisie manuelle). Le bouton "Ajouter l'adresse" du footer n'apparaît qu'en mode formulaire, pas pendant l'étape recherche.

---

## Retour utilisateur : modal "Ajouter une adresse" trop étroit

> ✅ **Fait et testé** (compte jetable : largeur du modal confirmée à 800px, mesurée via `getBoundingClientRect`, contre ~400px avant ; capture d'écran des deux étapes — recherche et formulaire — à l'appui, marge autour du bouton "Annuler" visuellement confirmée cohérente avec celle d'"Ajouter l'adresse").

`ModalAddAdresse.vue` : `<BaseDialog>` n'avait pas de largeur explicite (`width="auto"` par défaut dans `BaseDialog.vue`, calée sur le contenu) — l'étape recherche, réduite à un seul champ texte, produisait un modal étriqué. Ajout de `card-style="width: 800px; max-width: 95vw;"` (doublement de la largeur naturelle constatée), qui profite aussi à l'étape formulaire (les deux colonnes de champs ont plus d'air). Bouton "Annuler" du footer : `class="my-2"` (marge verticale seule) remplacée par `class="ma-2"` pour matcher le bouton "Ajouter l'adresse" juste à côté, qui avait déjà la marge complète — l'absence de marge horizontale sur "Annuler" seul expliquait l'aspect resserré signalé.

---

## Retour utilisateur : label de la section "top adresses" adapté au nombre d'adresses

> ✅ **Fait et testé** (compte jetable, 2 adresses publiques : 0 top adresse → "Affichez ici jusqu'à 6 de vos adresses préférées" confirmé ; 1 marquée top → "Mon adresse préférée" confirmé ; les 2 marquées top → "Mes 2 adresses préférées" confirmé, capture d'écran à l'appui pour ce dernier cas).

`HomeAdresses.vue` : le label statique "Mes meilleures adresses :" au-dessus de la grille devient un computed `topAddressesLabel`, basé sur `topAddresses.value.length` — invitation à en ajouter si 0 (ce bloc n'est atteint que si `addressCount > 0`, donc l'utilisateur a bien au moins une adresse à choisir pour en faire une "top"), singulier exact si 1 ("Mon adresse préférée" — l'élision devant voyelle rend "Mon" correct malgré le féminin d'"adresse", pas une faute), pluriel avec le compte sinon ("Mes X adresses préférées"). Pas de distinction propriétaire/visiteur dans le texte — cohérent avec la convention déjà en place ailleurs sur la page profil (ex. "Mes derniers albums", identique quel que soit qui consulte), le texte est écrit du point de vue du profil consulté, pas du visiteur.

---

## Retour utilisateur : recadrage de la photo de profil (comme la photo de couverture)

> ✅ **Fait et testé** (compte jetable : sélection d'une image confirmée ouvrant le modal "Recadrer la photo" avec un cadre carré, capture d'écran à l'appui ; validation confirmée mettant bien à jour l'avatar affiché, sans passer par un upload direct du fichier brut).

`HomeHero.vue`, `onAvatarSelected()` : suivait jusqu'ici un chemin différent de `onCoverSelected()` — upload direct du fichier sélectionné, sans étape de recadrage, alors que la couverture en avait déjà une (`ModalCropImage.vue`, réutilisé ici tel quel). Alignée sur le même flux : ouverture de `ModalCropImage` avec `aspectRatio: 1` (carré — l'avatar est ensuite masqué en cercle par le CSS du `v-avatar`, un crop carré en amont garantit que ce masque ne recadre plus rien d'inattendu après coup, contrairement à un upload brut où le centrage automatique pouvait couper le sujet), upload du blob recadré au lieu du fichier original.

Changement de signature en cascade, pour rester cohérent avec `uploadCover`/`uploadBioPhoto`/`uploadAlbumsCover` qui acceptent déjà un `Blob` (résultat du crop) plutôt qu'un `File` : `usersService.uploadAvatar` et `useProfileMedia().uploadAvatar` passent de `(file: File)` à `(file: Blob)` — `FormData.append` accepte les deux indifféremment, et le endpoint backend (`multer`, déjà utilisé pour la couverture avec des blobs) n'a nécessité aucune modification.

---

## Bug trouvé par l'utilisateur : impossible d'ajouter une adresse déjà créée par un autre utilisateur

> ✅ **Fait et testé** (deux comptes jetables A et B : A crée "La Pastiflore" — succès ; A recrée la même adresse — refusée (409), message adapté "...existe déjà dans votre carnet d'adresses" ; B crée la même adresse — confirmée acceptée, alors qu'elle échouait avec un 409 avant correctif).

**Signalé** : avec le compte A, ajout de l'adresse "La Pastiflore" ; avec le compte B, tentative d'ajouter la même adresse → erreur "l'adresse existe déjà", alors que rien ne devrait empêcher deux utilisateurs différents d'avoir chacun leur propre fiche pour le même lieu.

**Confirmé au préalable, avant de corriger quoi que ce soit** : `addresses.user_id` est une simple colonne FK (une adresse appartient à exactement un seul utilisateur), pas de relation many-to-many, pas de table de partage — chaque utilisateur a un carnet d'adresses totalement indépendant. Le check de doublon dans `addresses.ts` (route `create`) comparait `title`+`locationName` **sur toute la table, tous utilisateurs confondus** (`SELECT id FROM addresses WHERE lower(title) = lower($1) AND lower("locationName") = lower($2)`, sans filtre `user_id`) — un oubli manifeste au vu du modèle de données : ce garde-fou n'a de sens que pour empêcher un même utilisateur de doublonner sa propre entrée, pas pour bloquer un autre utilisateur qui n'a jamais vu cette adresse.

**Corrigé** en ajoutant `AND user_id = $3` (l'id de l'utilisateur courant) à la requête de vérification, calculé désormais avant le check plutôt qu'après. Message d'erreur légèrement reformulé ("...existe déjà dans **votre carnet d'adresses**") pour refléter que la portée est bien personnelle, pas globale.

---

## Nouvelle fonctionnalité : copier l'adresse d'un autre utilisateur dans son propre carnet

> ✅ **Fait et testé** (comptes jetables A/B, A propriétaire d'une adresse publique : en tant que B, bouton "Ajouter à mes adresses" confirmé visible sur la fiche de l'adresse d'A (boutons modifier/supprimer confirmés absents, corrigés au passage — voir plus bas) ; clic confirmé ouvrant `ModalAddAdresse` directement en mode formulaire (pas d'étape recherche), avec titre/adresse complète/pays/ville/coordonnées/type déjà remplis à l'identique de l'adresse d'A et la description vide ; soumission confirmée créant une adresse indépendante appartenant à B, toast de succès à l'appui).

Suite logique du bug ci-dessus et de la demande explicite de l'utilisateur : puisque chaque adresse n'a qu'un seul propriétaire, "ajouter chez soi" l'adresse de quelqu'un d'autre revient à créer sa propre ligne indépendante, pré-remplie à partir de celle consultée. Réutilise directement le mécanisme déjà construit pour la recherche Nominatim (même retour utilisateur session précédente) : `ModalAddAdresse.vue` accepte désormais un prop optionnel `prefill` (même forme que `GeocodeResult`), et si présent, `mode` démarre directement à `'form'` (pas d'étape recherche) puis `selectResult(prefill)` est appelé au montage — même fonction, que le pré-remplissage vienne d'une recherche Nominatim ou d'une copie d'adresse.

**Ce qui est copié vs laissé vide, décision explicite** : seuls les faits objectifs du lieu sont repris — titre, adresse complète, ville, pays, coordonnées, type. Description, points forts, notes (nourriture/lieu) et photos restent volontairement vides plutôt que recopiés depuis l'adresse source, conformément à la demande ("en devant changer description notes et tout ce qui se saisit à la main") — ce sont des champs d'expérience personnelle, pas des faits sur le lieu, donc à saisir par celui qui ajoute l'adresse plutôt qu'hérités de l'avis de quelqu'un d'autre (et recopier des photos aurait de toute façon posé un problème de duplication de fichiers en stockage).

Nouveau bouton dans `AdresseCardSidebar.vue`, visible quand `!isOwnProfile && isAuthenticated` (donc jamais sur sa propre adresse, jamais pour un visiteur anonyme).

**Bug trouvé au passage en touchant ce fichier** : les boutons modifier/supprimer de cette même fiche n'étaient gardés que par `isAuthenticated`, pas par `isOwnProfile` — même classe de bug déjà corrigée cette session sur `VoyageCard.vue` (le backend refusait déjà correctement via `canMutate`, donc pas de faille de sécurité, mais n'importe quel utilisateur connecté voyait ces boutons sur l'adresse de n'importe qui). Corrigé en changeant la garde en `isOwnProfile`, au même endroit que le nouveau bouton "Ajouter à mes adresses" venait justement d'être ajouté.

---

## Retour utilisateur : les cartes "top adresses" doivent se centrer ligne par ligne, quel que soit le nombre

> ✅ **Fait et testé** (compte jetable : 1 adresse → carte seule centrée ; 2 → paire centrée ; 4 → ligne de 3 centrée puis la 4e seule centrée juste en dessous ; 6 → deux lignes complètes de 3 ; captures d'écran à l'appui pour chaque cas, y compris le cas à 4 qui est le vrai test de la demande).

`HomeAdresses.vue`, `.top-addresses-grid` : passée de `display: grid` (utilisé pour le retour précédent "2 lignes de 3") à `display: flex; flex-wrap: wrap; justify-content: center`. Différence de fond entre les deux : avec `grid`, `justify-content: center` ne centre que l'ensemble de la grille comme un bloc — une dernière ligne incomplète (1, 2, 4 ou 5 cartes) reste alignée à gauche dans ses colonnes plutôt que centrée individuellement. Avec `flex-wrap`, chaque ligne de cartes qui "retombe à la ligne" se centre indépendamment des autres, exactement le comportement demandé. Cartes remises à une largeur fixe (`220px`, `flex-shrink: 0`) dans `HomeTopAddressCard.vue` — nécessaire pour du flex-wrap prévisible (un `width: 100%` calé sur des cellules de grille n'a plus de sens ici).

Conteneur borné à `max-width: 740px` pour garantir exactement 3 cartes par ligne sur desktop (3×220px + 2×16px de gap = 692px de cartes, + 2×20px de padding horizontal du conteneur = 732px, arrondi à 740px pour une marge de sécurité) — en dessous de cette largeur, le nombre de cartes par ligne se réduit tout seul (2 puis 1) au fur et à mesure que l'écran rétrécit, sans media query nécessaire.

**Deux pièges de calcul trouvés en testant, pas juste en le déduisant sur papier** :

1. Un premier calcul à l'exact ($692px$ pile pour le conteneur) provoquait un retour à la ligne prématuré dès la 3e carte — piège classique d'arrondi flottant sur `flex-wrap` quand la largeur disponible égale _exactement_ la somme des largeurs des enfants, sans la moindre marge.
2. Après avoir corrigé à `700px`, le problème persistait : un reset CSS global applique `box-sizing: border-box` à tous les éléments de l'app, donc le padding horizontal du conteneur (`20px` de chaque côté) était compté _dans_ les `700px` plutôt qu'ajouté par-dessus — l'espace réellement disponible pour les cartes tombait à 660px, sous les 692px nécessaires. Découvert en inspectant `getComputedStyle` en direct plutôt qu'en devinant, corrigé en portant le conteneur à `740px` (692 + 2×20 de padding, avec marge).

---

## Retour utilisateur : précision + italique sur le texte d'invitation "top adresses"

> ✅ **Fait et testé** (compte jetable, 1 adresse non mise en avant : texte confirmé affiché avec la formulation complète, `font-style: italic` confirmé via `getComputedStyle`, capture d'écran à l'appui).

`HomeAdresses.vue` : le message affiché quand aucune adresse n'est encore mise en avant ("Affichez ici jusqu'à 6 de vos adresses préférées") précise désormais où agir ("...depuis la page de vos adresses en cliquant sur 'Ajouter comme top adresse'"). Classe `font-italic` ajoutée conditionnellement (`!topAddresses.length`) — uniquement sur ce message d'invitation, pas sur les libellés "Mon adresse préférée"/"Mes X adresses préférées" une fois qu'il y en a, qui ne sont pas concernés par la demande.

---

## Retour utilisateur : réordonnancement des sections de la page profil

> ✅ **Fait et testé** (compte jetable avec bio, albums, centres d'intérêt renseignés : ordre vertical des sections mesuré via `getBoundingClientRect` — Bio, puis Albums, puis Centres d'intérêt, puis Photos à la une, puis Statistiques, confirmé exactement dans cet ordre).

Discussion préalable sur l'ordre des sections (Hero → FollowBar → MenuCards/Complétion de profil → Carousel "Photos à la une" → Centres d'intérêt → **Statistiques** → Bio → Albums → Adresses, l'ordre historique) : deux réserves formulées — la bio arrivait trop tard (après le carrousel et les centres d'intérêt, alors que c'est classiquement la première chose qu'on veut lire sur un profil), et le bloc Statistiques (données EXIF/appareils/pays, la section la plus technique) coupait le fil entre le contenu visuel et le contenu personnel. Proposition initiale (Bio → Albums → Interests → Carousel → Adresses → **Stats en dernier**), ajustée sur un point par l'utilisateur : les albums restent immédiatement sous la bio, comme dans l'ordre historique, plutôt que d'être déplacés après les adresses.

**Nouvel ordre** (`HomePage.vue`) : Hero → FollowBar → MenuCards/Complétion de profil (inchangés, gérés séparément) → **Bio → Albums (Voyages) → Centres d'intérêt → Carousel (Photos à la une) → Adresses → Statistiques**. Statistiques passe de "au milieu, coupant le carrousel de la bio" à "tout en bas, section de fond pour qui scrolle jusqu'au bout" — compromis accepté explicitement : moins de visibilité immédiate pour une section qui a reçu beaucoup de travail de polish cette session, au profit d'un ordre de lecture plus naturel (identité → contenu → détails techniques).

Changement purement dans l'ordre du template (`HomePage.vue`) — aucun composant modifié, `onVoyagesLoaded` et les autres handlers d'événements restent indépendants de la position DOM.

---

## Retour utilisateur : suppression de la rangée d'albums "aperçu" avec dégradé sur "Mes derniers albums"

> ✅ **Fait et testé** (compte jetable, 5 albums publics : confirmé que seuls 3 albums s'affichent sur le profil (pas 5), confirmé qu'aucun élément `.preview-gradient` n'est présent dans le DOM, capture d'écran à l'appui — une seule rangée nette de 3 cartes, bouton "Voir tous les albums" simple en dessous).

`HomeVoyages.vue` affichait jusqu'ici, sous les 3 derniers albums (`lastVoyages`, déjà plafonné à 3 sur desktop / 2 sur tablette / 1 sur mobile via `useDisplay`), une **deuxième rangée** d'albums supplémentaires (`previewVoyages`, jusqu'à 3 de plus) rendue semi-transparente avec un dégradé de fondu (`.preview-gradient`, CSS global défini dans `HomePage.vue`) et un bouton "Voir tous les albums" superposé par-dessus en position absolue — un effet "aperçu qui s'estompe" pensé pour inciter à cliquer. Jugé pas nécessaire : supprimé entièrement (bloc `previewVoyages` du template, computed correspondant dans le script, CSS `.preview-gradient` et sa variante `.v-theme--darkTheme` devenues mortes dans `HomePage.vue`).

Le bouton "Voir tous les albums" reste, mais en position normale sous la rangée de 3 (plus de superposition), et n'apparaît désormais que s'il y a effectivement plus d'albums que ceux affichés (`sortedVoyages.length > lastVoyages.length`) — un ajustement logique fait au passage : inutile de proposer "voir tous les albums" quand les 3 affichés sont déjà la totalité.

---

## Retour utilisateur : suppression de la notion public/privé sur les adresses

> ✅ **Fait et testé** (compte jetable : confirmé côté API qu'une création envoyant explicitement `visibility: "private"` est quand même enregistrée en `"public"` ; confirmé côté UI que le champ "Visibilité" a disparu des modals d'ajout et de modification d'adresse, capture d'écran à l'appui pour les deux ; confirmé que le bouton "Ajouter comme top adresse" n'est plus jamais désactivé/accompagné du message "Uniquement possible pour une adresse publique").

**Constaté avant de coder** : les 448 adresses existantes en base sont déjà toutes `visibility = 'public'` — aucune adresse privée/abonnés seulement n'a jamais été créée en pratique. Confirme qu'il n'y avait rien à migrer et que le sélecteur de visibilité (jamais réellement utilisé pour autre chose que "public") pouvait être retiré sans perte de données ni changement de comportement pour l'existant.

**Frontend** : champ "Visibilité" (`BaseInputSelect`) retiré de `ModalAddAdresse.vue` et `ModalEditAdresse.vue`, avec les `visibilityOptions`/`form.visibility` associés. `CreateAddressInput` (`adressesService.ts`) et `useCreateAdresse.ts` n'envoient plus ce champ du tout. `AdresseCardSidebar.vue` : le bouton "Ajouter comme top adresse" n'a plus de condition `:disabled` liée à la visibilité, ni le message d'accompagnement "Uniquement possible pour une adresse publique" — devenus sans objet.

**Backend** (`addresses.ts`) : `visibility` est désormais **codé en dur à `'public'`** dans `create` et `update`, quoi que le client envoie dans la requête (vérifié directement en forçant `visibility: "private"` dans un appel API brut — toujours enregistré `public`) — pas juste un defaulting silencieux comme avant (`normalizeVisibility`, retiré de l'import), une vraie garantie serveur. La cascade qui réinitialisait `isTopAddress` quand une adresse devenait non-publique (`update`) et le garde-fou équivalent dans `toggleTopAddress` sont retirés, devenus inatteignables — une adresse ne peut plus jamais être autre chose que publique.

**Non touché, volontairement** : la colonne `addresses.visibility` en base et le champ `IAdresse.visibility`/`Address.visibility` sur les types restent en place (toujours peuplés à `'public'` par le backend) — retirer la colonne elle-même aurait été plus invasif que nécessaire pour ce qui reste une simplification de fonctionnalité, pas une remise en cause du schéma. `visibilityScope`/`canView` (utilisés génériquement par voyages/photos/adresses/lieux dans `ownership.ts`) ne sont pas non plus spécialisés pour les adresses — ils continuent simplement à évaluer "toujours visible" puisque `visibility` y est désormais toujours `'public'`.

---

## Retour utilisateur : page Admin — retrait du bloc "Contenu" et bouton "Retour au profil"

> ✅ **Fait et testé** (compte jetable passé admin en base, JWT ré-émis pour la revendication : bloc "Contenu" confirmé absent, ancien bouton "Accueil" confirmé absent, nouveau bouton "Retour au profil" confirmé présent et fonctionnel — clic confirmé redirigeant vers `/u/<username>` du compte admin lui-même, capture d'écran à l'appui).

`AdminDashboardPage.vue` : section "Contenu" (4 cartes Voyages/Photos/Adresses/Lieux, alimentées par `stats.content`) retirée du template avec le computed `contentStats` qui l'alimentait — jugée superflue par l'utilisateur. La section "Statistiques" (R2, Neon, Analytics Cloudflare) juste en dessous n'est pas concernée et reste inchangée (elle affiche déjà, dans sa carte "Base de données Neon", un résumé voyages/photos/adresses en texte compact — différent du gros bloc de cartes retiré, non demandé à disparaître). Backend non modifié : les compteurs `content.*` restent calculés côté API (change de coût négligeable sur une page admin peu chargée), seul l'affichage frontend disparaît.

Bouton "Accueil" (icône maison, style outlined neutre) remplacé par "Retour au profil" (`BaseBtnPrimary`, `variant="outlined"`, `color="primary"`, icône `mdiArrowLeft`) — même destination qu'avant (`homeRoute()`, qui résout déjà vers le profil de l'utilisateur connecté), seul le libellé/l'icône/la couleur changent pour mieux refléter l'action réelle depuis une page admin (revenir à son profil, pas à un "accueil" générique). Imports `mdiHome`/`mdiEarth` retirés (devenus inutilisés).

---

## Retour utilisateur : refonte du modal de connexion

> ✅ **Fait et testé** (compte jetable : ligne de séparation sous l'en-tête confirmée disparue via `getComputedStyle` (`borderBottom`/`borderBlockEnd` à `0px none`) après correction du bug de ciblage CSS ; alerte d'erreur testée avec un mauvais mot de passe (rendu propre, coins arrondis) ; connexion réussie testée de bout en bout — formulaire rempli, soumis, modal fermé, redirection vers le profil confirmée).

**Signalé** : le modal de connexion jugé "moche", en particulier la ligne de séparation horizontale plate en bas (`border-t` par défaut de `BaseDialog` au-dessus des boutons "Annuler"/"Connexion"), qui "fait très amateur".

**Refonte** (`AuthModal.vue`) : en-tête avec le logo de l'app dans un cadre arrondi ombré, titre "Bon retour !" et sous-titre d'accroche, centrés ; champs "Nom d'utilisateur"/"Mot de passe" avec icônes (`mdiAccountOutline`/`mdiLockOutline`) ; bouton "Connexion" plein largeur, grand, en évidence ; "Annuler" relégué en simple lien texte discret en dessous. Le slot `dialog-actions` de `BaseDialog` (qui aurait ajouté sa propre ligne `border-t`) n'est plus utilisé du tout — les boutons vivent directement dans le corps du formulaire (`dialog-text`), éliminant cette séparation à la source plutôt que de la masquer.

**Bug de fond trouvé en vérifiant, pas juste en le supposant réglé** : la ligne sous le titre persistait malgré un premier essai de suppression via `:deep(.auth-modal-title) { border-bottom: none !important }` en `<style scoped>` — repéré uniquement en inspectant `getComputedStyle` en direct (l'écran donnait l'impression que ça n'avait aucun effet). Deux causes cumulées :

1. La classe `.border-b` de Vuetify pose `border-block-end-width/style/color` (propriétés CSS logiques), pas `border-bottom` — les deux doivent être neutralisées, une seule ne suffit pas.
2. `VDialog` téléporte son contenu (`v-card-title` compris) hors de l'arbre DOM du composant qui l'a ouvert — un `:deep()` en `<style scoped>` ne l'atteint donc jamais, même si la syntaxe est correcte. Même contrainte déjà rencontrée et documentée pour le panneau d'infos EXIF de `HomeStats.vue` (`v-menu`, même mécanisme de téléportation). Corrigé en déplaçant les règles ciblant `.auth-modal-title`/`.v-btn` dans un second bloc `<style>` **non scopé** (plus besoin de `:deep()` du tout dans ce cas), noms de classes déjà suffisamment spécifiques pour ne pas fuiter ailleurs dans l'app.

**Repéré au passage, non corrigé** : `ModalFollowList.vue` utilise le même motif `:deep()` en `<style scoped>` pour son propre bouton de fermeture flottant — probablement affecté par le même bug de fond (ligne de séparation jamais réellement supprimée), non vérifié ni corrigé ici, hors périmètre de cette demande qui portait spécifiquement sur le modal de connexion.

---

## Retour utilisateur : refonte de l'inscription en 3 étapes + confirmation par email

> ✅ **Fait et testé** (bout en bout avec des comptes jetables, backend redémarré, migrations vérifiées propres dans les logs, `RESEND_API_KEY` absente confirmée déclencher l'avertissement de boot attendu : inscription complète en 3 étapes testée visuellement au Playwright (vérification de disponibilité du pseudo en direct, checklist mot de passe en direct, écran "Vérifiez votre boîte mail") ; lien de confirmation loggué en console (mode dev sans Resend) récupéré et ouvert — bascule `pending_registrations` → `users` confirmée en base, session auto-créée, redirection vers le profil confirmée, token bien retiré de l'URL après coup ; cooldown de renvoi (60s) déclenché et vérifié ; token déjà utilisé rejeté (`invalid_token`) ; token expiré simulé en base et rejeté (`expired_token`) ; double soumission de la même adresse email confirmée écraser proprement l'inscription en attente précédente (une seule ligne survit) ; interrupteur admin testé fermé **via la base** (sans dépendre des identifiants admin réels) : `GET /api/settings/registrations-enabled` reflète bien `false`, un appel direct `POST /api/auth/register` est bien rejeté en 403 avec cette config, alors qu'une confirmation déjà en attente reste finalisable malgré la fermeture ; carte "Invitations" confirmée disparue de la page admin (capture d'écran) et remplacée par la carte "Inscriptions" avec interrupteur ; ancien lien `/inviter/:code` confirmé rediriger proprement vers `/inscription` ; toutes les données de test nettoyées après coup).

**Demande initiale** : remplacer l'inscription liée à un code d'invitation par un formulaire en 3 étapes (identité → mot de passe avec règles visibles → confirmation par email), où le compte n'existe réellement qu'une fois le lien de confirmation cliqué. Décision prise en concertation : le système d'invitation est retiré (plus de code requis pour s'inscrire), remplacé par un interrupteur admin "Inscriptions ouvertes/fermées" **appliqué à 100% côté serveur** (pas juste caché côté UI) — et la carte "Invitations" de la page admin est retirée (elle serait devenue trompeuse une fois `/inviter/:code` repointée). L'utilisateur n'ayant pas encore de compte Resend, l'intégration email devait être codée complètement mais se dégrader proprement (lien loggué en console) tant que `RESEND_API_KEY` n'est pas configurée.

**Backend** : nouvelle table `pending_registrations` (email/prénom/nom/username/date de naissance/hash de mot de passe/token de confirmation/expiration 24h) — rien n'est écrit dans `users` avant confirmation. `users` gagne `first_name`/`last_name`/`birth_date`. Nouveau `lib/email.ts` (`sendConfirmationEmail`) : utilise le package `resend` si `RESEND_API_KEY` est définie, sinon logge le lien en console (avertissement de boot ajouté si la clé est absente, pour repérer l'oubli en prod dans les logs Render). `routes/auth.ts` réécrit : `register` valide email/nom/prénom/username/âge (18-150 ans, même règle que `useDatePicker.ts`)/mot de passe (8 caractères + majuscule), vérifie `registrations_enabled`, purge les inscriptions en attente expirées **et** toute inscription en attente précédente pour le même email (une nouvelle tentative écrase toujours l'ancienne — sinon un email jamais reçu bloquerait 24h sans recours), crée la ligne `pending_registrations`, envoie l'email, répond sans jamais exposer de token/session. Nouveaux `confirmEmail` (transactionnel, bascule vers `users`, catch explicite d'une violation d'unicité si deux confirmations concurrentes visent le même username — `409 username_taken_meanwhile` plutôt qu'un 500 brut), `resendConfirmation` (cooldown 60s) et `checkUsername` (vérification de disponibilité en direct, `users` UNION `pending_registrations` non expirées) — ces deux derniers ne revérifient volontairement pas `registrations_enabled`, pour qu'une inscription commencée pendant que c'était ouvert reste finalisable même si un admin ferme entre-temps. `settings.ts` gagne `getRegistrationsEnabled` (public)/`putRegistrationsEnabled` (admin), même pattern upsert que les notes admin existantes.

**Frontend** : `RegisterPage.vue` réécrit en assistant 3 étapes (même motif "Étape X sur Y" que `AddAlbumPage.vue`, pas de `v-stepper`) — état bloqué dédié si les inscriptions sont fermées (vérifié au montage), vérification de pseudo en direct debouncée, checklist de mot de passe en direct, écran final "Vérifiez votre boîte mail" avec renvoi et compte à rebours. Nouveau `ConfirmEmailPage.vue` (`/confirmation-email`) : lit le token depuis l'URL, confirme, retire le token de l'URL immédiatement après l'appel (succès ou échec) pour qu'un rafraîchissement ne retente pas la confirmation sur un token déjà consommé. Route d'inscription passée de `/inviter/:code` à `/inscription` (l'ancien format redirige proprement). Trois nouveaux points d'entrée : lien dans `AuthModal.vue`, CTA dans `LandingPage.vue`, entrée "S'inscrire" dans les deux navbars. `AdminDashboardPage.vue` : carte "Invitations" remplacée par une carte "Inscriptions" avec `v-switch`.

**Bug trouvé et corrigé en vérifiant visuellement, pas juste en supposant que ça marchait** : `BaseTypography` n'a pas de slot par défaut (son template n'affiche que sa prop `text`, que ce soit en mode normal ou `is-html`) — un premier essai `<BaseTypography>Un email a été envoyé à <strong>{{ sentEmail }}</strong>.</BaseTypography>` avec du contenu en enfants ne rendait **rien du tout**, silencieusement, repéré uniquement via une capture d'écran Playwright montrant la ligne absente. Corrigé en passant par la prop `text` avec interpolation de chaîne plutôt que du contenu enfant (et sans `is-html`, pour éviter d'interpoler une valeur utilisateur — même non fiable ici puisque déjà validée côté serveur — dans du HTML brut).

**Non touché, volontairement** : la table `invites` et ses routes backend restent intactes en base (historique conservé), simplement déconnectées de tout flux d'inscription et de toute UI.

**Bug remonté après mise en prod, corrigé** : en se connectant via le modal `AuthModal.vue` depuis la page `/inscription` (ex: "j'ai déjà un compte, je clique sur Se connecter"), l'utilisateur restait sur la page d'inscription après une connexion réussie au lieu d'atterrir sur son profil — la redirection n'était codée que pour le cas `route.name === RouteName.LANDING`. RG posée par l'utilisateur : peu importe la page depuis laquelle on se connecte, on doit toujours être redirigé vers son profil. Corrigé en redirigeant systématiquement vers `homeRoute()` après une connexion réussie, sans condition sur la page d'origine (`route`/`useRoute` devenus inutiles, retirés). Vérifié via Playwright : connexion depuis `/inscription` atterrit bien sur `/u/<username>`.

---

## Retour utilisateur : suppression de compte (soi-même + par un admin)

> ✅ **Fait et testé** (bout en bout avec des comptes jetables : suppression de son propre compte avec mauvais mot de passe rejetée (401 `invalid_credentials`) puis avec le bon mot de passe confirmée en base — utilisateur, adresse possédée, like, follow et notifications associées tous vérifiés absents après coup, dossier GitHub de l'adresse confirmé supprimé (404) ; suppression par un admin testée sur un compte cible via l'API ET via l'UI (modal "tapez le username pour confirmer", toast de succès, liste rafraîchie) ; garde-fou "un admin ne peut pas supprimer un autre compte admin depuis ce panneau" vérifié (403 `cannot_delete_admin` en tentant de supprimer le compte admin réel) ; endpoint `/api/admin/users` vérifié protégé par auth (401 sans token) ; toutes les données de test nettoyées après coup — **la suppression du dernier admin restant (`isLastAdmin`) n'a volontairement PAS été testée en conditions réelles**, pour ne pas risquer de supprimer le seul compte admin réel de la base partagée ; la garde a été vérifiée par relecture du code, pas par exécution).

**Demande initiale** : un utilisateur doit pouvoir supprimer son propre compte depuis les paramètres de son profil, et un admin doit pouvoir supprimer le compte d'un autre utilisateur depuis le board admin. Décision prise en concertation (RG confirmée) : suppression **en cascade complète**, pas d'anonymisation — tout ce que le compte possède (albums/photos/adresses/lieux, fichiers R2/GitHub compris) et toute trace de ses interactions (likes/commentaires laissés ailleurs, abonnements, notifications) sont effacés, pas seulement détachés.

**Backend** :

- Nouveau `backend/src/lib/storage.ts` : helpers R2/GitHub partagés (`deleteR2Object`, `deleteR2ObjectByUrl`, `deleteGithubFolder`) — le nettoyage de dossier GitHub était jusqu'ici dupliqué par fichier (adresses/lieux), regroupé ici pour être réutilisable par la suppression de compte sans tripler le code.
- Nouveau `backend/src/lib/accountDeletion.ts` : `deleteUserAccount(userId)` fait tout en une transaction (comments/likes/notifications/follows/follow_requests/invites/photos/voyages/addresses/lieux/users, dans cet ordre), puis nettoie le stockage externe **après** le commit, en best-effort (erreur logguée, jamais bloquante) — même philosophie que `deleteVoyage` existant pour un album seul. `isLastAdmin(userId)` : bloque la suppression si le compte ciblé est admin et qu'il ne resterait plus aucun autre admin ensuite (évite de verrouiller l'accès au board admin).
- `backend/src/routes/users.ts` : `deleteMe` (`DELETE /api/users/me`, body `{ password }`) exige le mot de passe actuel (même logique que le changement de mot de passe) avant de supprimer — protège contre une suppression accidentelle même session ouverte. `adminDeleteUser` (`DELETE /api/admin/users/:username`, `requireAdmin`) refuse explicitement de supprimer un compte admin (`403 cannot_delete_admin`) — un compte admin ne peut être supprimé que par lui-même, pour qu'un admin ne puisse jamais en effacer un autre par erreur depuis ce panneau. `adminListUsers` (`GET /api/admin/users`) : annuaire de recherche pour la carte admin, inclut `isAdmin` (contrairement à la liste publique `/api/users` utilisée par "Explorer") pour griser la suppression des comptes admin côté UI.

**Frontend** :

- `SettingsAccountOptions.vue` (page Paramètres → Paramètres du compte) : nouvelle carte "Zone dangereuse" avec bouton "Supprimer mon compte", ouvre `ModalDeleteAccount.vue` (mot de passe requis, confirmation, déconnexion + redirection vers la landing après succès).
- `AdminDashboardPage.vue` : nouvelle carte "Gestion des comptes" (recherche debouncée + liste avec avatar/pseudo, réutilise le style ligne de `HomeFollowBar`-like) — bouton supprimer par ligne, désactivé avec tooltip explicatif pour les comptes admin. Ouvre `ModalAdminDeleteUser.vue`, confirmation par saisie exacte du pseudo (pas de mot de passe : l'admin ne connaît pas celui de la cible) plutôt qu'un simple bouton, pour une action aussi destructrice.

**Non touché, volontairement** : la table `invites` reste supprimée en cascade avec le compte (lignes `created_by`/`used_by` correspondantes) plutôt que réassignées — fonctionnalité déjà morte, aucun impact UI.

---

## Retour utilisateur : inscription — pseudo manquant après création + longueur du nom d'utilisateur

> ✅ **Fait et testé** (compte jetable : inscription avec un nom d'utilisateur de 11 caractères confirmée rejetée (`400 invalid_username`), avec exactement 10 caractères confirmée acceptée ; `display_name` vérifié en base peuplé automatiquement à la confirmation du compte ; vérifié via Playwright que le champ du formulaire tronque bien la saisie à 10 caractères en direct (compteur "10 / 10" affiché) ; vérifié que la page profil affiche désormais "1/7 étapes complétées" avec "Ajoutez un pseudo" coché, et que Paramètres → Modifier mon profil affiche le pseudo pré-rempli — les deux étaient vides avant ce correctif).

**Signalé** : après une inscription (avec "Test1" comme nom d'utilisateur), la page Paramètres n'affichait pas de pseudo et la checklist "Complétez votre profil" indiquait "Ajoutez un pseudo" comme non fait — alors que l'utilisateur avait bien saisi quelque chose qu'il percevait comme son pseudo à l'inscription.

**Cause réelle** : l'app distingue `username` (identifiant de connexion, saisi à l'inscription) de `display_name` (le "pseudo" affiché partout ailleurs, dans un champ séparé "Nom affiché" à renseigner depuis Paramètres) — une distinction déjà présente avant cette session, mais le nouveau formulaire d'inscription en 3 étapes ne renseigne jamais `display_name`, laissant un vrai trou d'UX : rien à l'inscription ne prévient qu'un second champ "pseudo" existe séparément.

**Corrigé** (`backend/src/routes/auth.ts`, `confirmEmail`) : `display_name` est désormais initialisé au `username` saisi à l'inscription, au moment de la création réelle du compte (INSERT dans `users`) — reste modifiable ensuite comme avant depuis Paramètres → Modifier mon profil si l'utilisateur veut un nom différent de son identifiant de connexion.

**Demande additionnelle, faite dans le même retour** : limiter le nom d'utilisateur à 10 caractères (au lieu de 30), et corriger le fait que la limite actuelle ne bloquait rien à la saisie. `USERNAME_PATTERN` passé de `{3,30}` à `{3,10}` (backend `auth.ts`, seul et unique point de validation — partagé entre `register` et `checkUsername` — et côté frontend dans `RegisterPage.vue`, pour un message d'erreur cohérent avant même l'appel réseau). Le vrai bug de fond : le champ texte n'avait aucun attribut `maxlength`, donc rien n'empêchait de taper au-delà de la limite annoncée dans le hint — ajout de `maxlength="10"` + `counter="10"` (même motif que le champ titre d'album dans `AddAlbumPage.vue`), qui tronque réellement la saisie en direct plutôt que de ne le signaler qu'au clic sur "Continuer". Les comptes déjà existants avec un nom d'utilisateur de plus de 10 caractères (créés avant ce changement) ne sont pas affectés : la limite ne s'applique qu'à l'inscription, jamais vérifiée à la connexion.

---

## Retour utilisateur : bouton "Retour au profil" sur la page Paramètres

> ✅ **Fait et testé** (vérifié via Playwright : bouton présent au-dessus de "Informations générales", clic confirmé redirigeant vers `/u/<username>` du compte connecté).

`SettingsPage.vue` : ajout d'un bouton "Retour au profil" (même style que celui déjà présent sur la page admin — `BaseBtnPrimary`, `variant="outlined"`, `color="primary"`, icône `mdiArrowLeft`, destination `homeRoute()`), positionné en haut de page au-dessus du menu latéral (dont "Informations générales" est la première entrée).

---

## Retour utilisateur : faux "Démarrage du serveur..." pendant l'upload d'un album

> ✅ **Fait et testé** (Playwright, requêtes API ralenties artificiellement à 5s via interception réseau : confirmé que l'overlay "Démarrage du serveur..." s'affiche toujours pour une requête lente normale (`GET /api/pays`), et confirmé qu'il ne s'affiche plus pour un envoi de photos lent (`POST /api/voyages/create` en `FormData`) — le comportement inverse de celui signalé).

**Signalé** : le message "Le serveur démarre..." (censé indiquer un réveil Render après 15 min d'inactivité) apparaissait souvent en créant un album, alors que la dernière requête datait de 2 minutes à peine — trop récent pour un vrai cold start.

**Cause réelle** (`src/main.ts`) : l'intercepteur global de `window.fetch` déclenche l'overlay dès qu'**une requête quelconque dépasse 4 secondes**, sans aucune vérification de l'état réel du serveur — un pur "ça traîne, donc je suppose un cold start". Les appels de création d'album et d'ajout de photos (`voyageService.ts`) passent par `fetch` avec un corps `FormData` (upload de plusieurs photos, traitement `sharp` + envoi R2 côté backend), qui dépasse très normalement 4 secondes sans que le serveur ait jamais dormi.

**Corrigé** : l'intercepteur ignore désormais les requêtes dont le corps est une instance de `FormData` (uploads) — leur durée dépend de la taille réelle du transfert, pas de l'état du serveur. Un vrai cold start pendant le flux de création d'album reste détecté normalement : `AddAlbumPage.vue` charge la liste des pays (`GET /api/pays`, pas un upload) dès son montage, avant que l'utilisateur n'atteigne l'étape photos — un serveur réellement endormi aurait donc déjà déclenché l'overlay à ce moment-là.

---

## Retour utilisateur : boutons "couverture"/"à la une" déplacés du modal d'édition vers le détail de la photo

> ✅ **Fait et testé** (bout en bout avec un compte + album jetables, backend redémarré : confirmé que les deux boutons ont disparu de `ModalEditPhoto.vue` ; confirmé qu'ils apparaissent sur le panneau de détail de la photo (`PhotoInfo.vue`) uniquement sur son propre album, absents pour un visiteur anonyme sur le même album ; clic sur les deux boutons vérifié fonctionnel — état en base confirmé mis à jour, exclusivité de la photo de couverture entre photos du même album confirmée préservée (backend, inchangé) ; vérifié que "Définir comme couverture" n'apparaît que sur la page de détail d'un album (`VOYAGE_CONSULT`), pas sur "Photos à la une" où seul "Mettre/Retirer des photos à la une" reste pertinent — capture d'écran à l'appui pour ce cas précis, demandé en cours de route).

**Demandé** : les boutons "Afficher comme couverture de l'album" et "Mettre dans les photos à la une", jusqu'ici dans le modal "Modifier la photo" (section "Actions rapides"), déplacés vers le panneau de détail de la photo lui-même (visible en cliquant sur une photo, sans ouvrir le modal d'édition) — visibles uniquement sur son propre contenu.

**Backend** : aucun changement — `modifyPhotoEndpoint` (déjà utilisé par les deux emplacements) et l'exclusivité de la photo de couverture (une seule par album) restent gérés côté `voyages.ts` comme avant.

**Frontend** : `ModalEditPhoto.vue` perd sa section "Actions rapides" (les deux boutons, leurs refs `settingCover`/`settingHomePage`, la fonction `setCoverPhoto`/`setHomePagePhoto`, le computed `isFeaturedUnavailable`) — redevient un formulaire d'édition classique (titre, coordonnées, date, adresse/lieu liés). `PhotoInfo.vue` (le panneau partagé par `ModalOpenPhoto.vue`, utilisé aussi bien depuis le détail d'un album que depuis "Photos à la une"/le globe) récupère les deux boutons, réutilise le garde `canManagePhoto` déjà en place pour Modifier/Supprimer (propriétaire ou admin — jamais un simple visiteur connecté), et suit le même schéma que le bouton "Retirer des photos à la une" déjà existant : appel direct à `modifyPhotoEndpoint` + événement `PHOTO_UPDATED` sur le bus (pour que la carte d'album en haut de la page de consultation reflète tout de suite un changement de couverture, sans recharger). Un état local (`localIsMain`/`localIsFeatured`, réinitialisé à chaque changement de `photo`) reflète immédiatement le résultat du clic (bouton désactivé + coche verte), le prop `photo` transmis par la page appelante n'étant pas garanti se resynchroniser avant le prochain rendu.

**Ajusté en cours de retour** : "Définir comme couverture de l'album" n'a de sens que depuis le détail de l'album lui-même — restreint à `route.name === RouteName.VOYAGE_CONSULT` (nouveau computed `isVoyageConsultPage`), pour ne pas apparaître aussi sur la page "Photos à la une" où l'action équivalente de mise en avant existe déjà juste en dessous (et où toutes les photos listées sont par définition déjà en couverture d'aucun ou d'un autre album, donc hors contexte). "Mettre dans les photos à la une" reste disponible aux deux endroits, comme avant.

**Bug sans rapport, corrigé au passage** : un `@click` multi-lignes dans `AppNavMobile.vue` (probablement reformaté par un outil externe pendant la session, hors de mes éditions) avait perdu son point-virgule entre les deux instructions (`accountSheet = false` / `notificationsSheet = true` sur des lignes séparées sans séparateur) — erreur de compilation du template Vue qui cassait le rendu de **toute** l'application (page blanche), `AppNavMobile.vue` étant importé statiquement par le layout par défaut quel que soit le breakpoint. Recollé sur une seule ligne avec point-virgule.

---

## Retour utilisateur : application réelle du quota de 10 Go de photos par utilisateur

> ✅ **Fait et testé** (audit préalable confirmant que le quota n'était que purement informationnel — recherché dans tout `voyages.ts`, la constante n'y apparaissait nulle part avant ce correctif — puis compte + 2 albums jetables, taille d'une photo modifiée directement en base pour simuler un compte à 9,999… Go sans déclencher la limite de 1 Go par album (répartie sur un second album minuscule, pour isoler précisément le déclenchement du quota compte de celui de l'album) : confirmé que `createVoyage` ET `addPhotosToVoyage` rejettent tous les deux avec le message et le `reason: 'storage_quota_exceeded'` attendus, qu'aucun album fantôme n'est créé en cas de rejet à la création, qu'un upload repassé sous le quota fonctionne toujours normalement (non-régression), et — point le plus important — que le message d'erreur remonte réellement jusqu'au toast affiché à l'écran, pas seulement dans la réponse API brute).

**Constaté avant de coder** (audit demandé séparément) : le quota de 10 Go affiché dans Paramètres → Informations générales (`SettingsStorageBar.vue`) était **purement informationnel** — `getMeStorage` calculait bien l'usage réel (`SUM(photos.size)`), mais aucune route d'upload ne le consultait jamais avant d'accepter un fichier. Seule la limite de 1 Go **par album** (`PHOTOS_MAX_TOTAL_SIZE_BYTES`) était réellement appliquée côté serveur.

**Backend** :
- `backend/src/lib/storage.ts` : `USER_STORAGE_QUOTA_MB` (10 × 1024, déplacée depuis `users.ts` où elle était dupliquée) et nouveau `getUserPhotosUsageMb(userId)` — source unique désormais partagée entre l'affichage (`users.ts`, `getMeStorage`, inchangé dans son comportement) et l'application réelle (`voyages.ts`).
- `backend/src/routes/voyages.ts` : nouveau helper `checkUserStorageQuota(ownerId, newFilesBytes)`, appelé à chaque point d'entrée qui insère des photos avec un `user_id` — `createVoyage`, `addPhotosToVoyage`, et l'ancien `uploadPhotosAndGenerateDataPhotosJson` (route encore active côté API bien qu'aucun appelant ne l'utilise plus côté frontend, ajouté par cohérence). Toujours vérifié **après** la limite existante de 1 Go par album (le message le plus pertinent remonte en premier), et cible toujours le **propriétaire réel de l'album** (`voyageRows[0].user_id`) plutôt que la personne qui fait la requête — un admin qui ajoute des photos à l'album de quelqu'un d'autre doit être plafonné par le quota du propriétaire, pas par le sien (les photos ajoutées héritent de toute façon de `user_id = voyageRows[0].user_id`, pas de celui de l'admin).
- Message renvoyé : `"Vous avez atteint votre quota de 10 Go de photos (X,XX Go déjà utilisés, Y,YY Go restants). Supprimez des photos existantes pour libérer de la place."` avec `reason: 'storage_quota_exceeded'`.

**Bug pré-existant trouvé et corrigé en cours de route, sans lequel le nouveau quota aurait été invisible** : `addPhotosToVoyageEndpoint` (`voyageService.ts`) ne vérifiait jamais `response.ok` — `fetch()` ne rejette jamais sur un statut 4xx/5xx, donc un refus serveur (que ce soit la limite de 1 Go par album déjà existante, ou le nouveau quota de 10 Go) passait inaperçu et affichait quand même le toast "Photos ajoutées avec succès !", sans qu'aucune photo n'ait réellement été ajoutée. Corrigé pour vérifier le statut et relancer l'erreur avec le message du serveur — même motif que `createVoyageEndpoint`, qui faisait déjà cette vérification correctement.

**Non touché, volontairement** : les images de profil (avatar/couverture/bio/couverture d'albums) et les adresses/lieux (GitHub) restent hors de ce quota, comme demandé — seules les photos d'albums (`photos.size`) sont comptées. La limite Cloudflare R2 réelle (10 Go gratuits, **tout le bucket confondu**, affichée séparément dans le tableau de bord admin via l'API Cloudflare) reste un chiffre totalement indépendant de ce quota applicatif par utilisateur — pure coïncidence qu'ils partagent la même valeur.

---

## Nouvelle fonctionnalité : tutoriels de page (bouton d'aide + contenu éditable par un admin)

> ✅ **Fait et testé** (compte admin de test, backend redémarré : cycle complet vérifié via Playwright — rédaction du contenu Markdown dans l'éditeur admin, upload d'une capture d'écran (confirmée en base R2 sous `photos/tutorials/home/...`, snippet `![](url)` inséré automatiquement dans le texte), bascule Éditer/Aperçu, sauvegarde confirmée par toast ; côté lecteur, bouton d'aide confirmé positionné juste au-dessus du bouton de retour en haut de page sans chevauchement, ouverture du pop-up plein écran confirmée avec sidebar + contenu, navigation entre les deux sections testée, image affichée correctement stylée ; clé de page inconnue testée rejetée (404) côté API. Contenu et image de test nettoyés après coup).

**Demande initiale** : un bouton d'aide par page (même style que le bouton de retour en haut — gris, point d'interrogation, juste au-dessus), ouvrant un pop-up plein écran avec une sidebar listant les fonctionnalités de la page, chaque entrée affichant texte + captures d'écran. Précisions obtenues en cours de conception : contenu éditable uniquement par un admin (où : nouvelle section dans le board admin), et les captures d'écran doivent pouvoir être insérées directement dans le contenu.

**Backend** :
- `backend/src/routes/settings.ts` : `TUTORIAL_PAGE_KEYS` (whitelist explicite des pages équipées d'un tuto — une seule pour l'instant, `'home'` — pour ne jamais laisser un appel direct à l'API écrire une ligne arbitraire dans `settings`, table par ailleurs utilisée pour des réglages sensibles). `getTutorial`/`putTutorial` (`GET /api/settings/tutorial/:pageKey` public, `PUT /api/admin/tutorial/:pageKey` admin) suivent exactement le même pattern upsert que `admin_notes`/`registrations_enabled` déjà en place, une clé `tutorial_<pageKey>` par page.
- `backend/src/lib/storage.ts` : nouveau `uploadTutorialImageToR2(buffer, pageKey)` — même pipeline sharp+R2 que les autres uploads de photos (avatar, adresses...), pas de ratio imposé (juste une largeur plafonnée à 1600px), stocké sous `photos/tutorials/<pageKey>/`.
- `POST /api/admin/tutorial/:pageKey/image` (admin, upload multipart) retourne l'URL R2 à insérer dans le Markdown.

**Frontend** :
- `HelpButton.vue` (nouveau, générique) : reprend exactement le positionnement/dimensions de `ScrollToTopButton.vue` (`fixed`, 56×56, `bottom`/`right`), décalé de 66px vers le haut pour ne jamais chevaucher, couleur `grey900`, icône `mdiHelpCircleOutline`. Prend un prop `pageKey`, ouvre `ModalPageTutorial.vue` via le modalStore.
- `ModalPageTutorial.vue` (nouveau, générique) : pop-up plein écran (`BaseDialog fullscreen`), récupère le Markdown de la page via `GET /api/settings/tutorial/:pageKey` à l'ouverture, le découpe en sections sur chaque titre `## ` (même convention que le lecteur de docs de la page admin), sidebar à gauche listant les titres de section (cliquables), zone de contenu à droite rendant le HTML de la section active via `marked`. Même contrainte de téléportation `VDialog` déjà rencontrée plusieurs fois cette session (AuthModal.vue, HomeStats.vue) : la cascade de hauteurs (plein écran → sidebar+contenu qui remplissent tout l'espace) est posée dans un second `<style>` non scopé.
- `AdminDashboardPage.vue` : nouvelle section "Tutoriels", même mécanique que "Notes & Todo" (textarea, indicateur "Non sauvegardé", Annuler/Sauvegarder) + un sélecteur de page (prêt à accueillir d'autres pages sans changement de structure, une seule option pour l'instant) + un bouton "Ajouter une capture" (upload de fichier caché déclenché par un input `type="file"`, insère automatiquement le snippet Markdown à la fin du texte après upload) + un toggle Éditer/Aperçu réutilisant le style déjà existant du sélecteur de documentation (`v-btn-toggle`/`doc-toggle`) et la classe CSS `.markdown-content` déjà présente sur cette page.
- `HomePage.vue` : premier (et pour l'instant seul) point d'intégration, `<HelpButton page-key="home" />` à côté du `<ScrollToTopButton />` déjà présent.

**Non fait, à étendre plus tard si besoin** : une seule page pilote (Home/profil) — ajouter un tuto à une autre page ne demande qu'une ligne dans `TUTORIAL_PAGE_KEYS` (backend), une entrée dans `tutorialPageOptions`/`PAGE_TITLES` (frontend), et un `<HelpButton page-key="...">` sur la page concernée, aucune autre modification de structure nécessaire.

**Ajustements demandés juste après, faits et vérifiés** : icône `mdiHelpCircleOutline` → `mdiHelpCircle` (pleine, pas juste le contour) sur le bouton, le titre du pop-up et son état vide. Pop-up initialement en plein écran (`BaseDialog fullscreen`) changé pour une taille large mais volontairement pas totale — `card-style="width: 95vw; height: 92vh; max-width: 1400px;"` à la place du prop `fullscreen`, coins arrondis — pour laisser l'appli visible en fond (scrim semi-transparent de `BaseDialog`, déjà présent mais invisible en mode plein écran).

**Collage direct d'image (Ctrl+V) dans l'éditeur admin** : en plus du bouton "Ajouter une capture", le textarea Markdown accepte le collage direct d'une image copiée (ex: capture d'écran dans le presse-papier) — `@paste` sur le `v-textarea`, détection d'un item `image/*` dans `event.clipboardData`, upload vers R2 et insertion du snippet, via un helper (`uploadAndInsertTutorialImage`) désormais partagé entre les deux déclencheurs (bouton et collage) plutôt que dupliqué. Testé avec un événement `ClipboardEvent` synthétique (Playwright ne peut pas piloter le presse-papier OS réel) : snippet correctement inséré, en prenant soin de ne rien sauvegarder pendant le test pour ne pas écraser le vrai contenu déjà rédigé par l'utilisateur — un premier tour de test avait par erreur ciblé le mauvais `<textarea>` (celui de "Notes & Todo", DOM-adjacent) via un sélecteur trop large, corrigé en ciblant explicitement le textarea par son placeholder avant de conclure au bon fonctionnement.

**Bouton d'aide, plusieurs allers-retours d'affinage visuel** : icône passée de `mdiHelpCircle` à `mdiHelp` (juste le "?", sans cercle intégré à l'icône — le cercle du bouton lui-même suffit, éviter le double-cercle). Anneau statique autour du bouton reconstruit sur le même schéma que `.scroll-progress-ring` de `ScrollToTopButton.vue` (SVG 56×56, cercle `r=26`, `stroke-width=3`, bouton de 44px inséré à `top:6/left:6`) plutôt qu'une simple bordure CSS collée au bouton — la bordure seule donnait un anneau visuellement plus petit que celui, plus large, du bouton de scroll, d'où l'impression de tailles différentes malgré des dimensions de wrapper identiques. Couleur de l'anneau alignée sur `rgba(128, 128, 128, 0.25)`, exactement la teinte de la piste vide (`.scroll-progress-ring__track`) du bouton de scroll avant tout défilement, pour rester cohérent avec son état "à zéro".

**Visibilité du bouton d'aide restreinte** (`HomePage.vue`) : `v-if="isAuthenticated && isOwnProfile"` — invisible pour un visiteur anonyme et pour un visiteur connecté sur le profil de quelqu'un d'autre, uniquement affiché sur son propre profil en étant connecté. Les trois cas vérifiés via Playwright (propre profil connecté → visible ; profil d'un autre utilisateur connecté → invisible ; profil consulté anonymement → invisible).

---

## Retour utilisateur : harmonisation visuelle de tous les anciens pop-up (ISO au nouveau style)

> ✅ **Fait et testé** (build + typecheck clean des deux côtés ; vérification visuelle Playwright sur un échantillon représentatif — `ModalSpineCustomizer` (demande initiale), `ModalEditVoyage`, `ModalAddPhotos`, `ModalVoyageNotes`, `ModalAddAdresse`, `ModalChangePassword` — tous confirmés sans ligne de séparation, coins arrondis, bouton de fermeture visible, boutons d'action en bas sans pied de page séparé ; `ModalFollowList` vérifié via `getComputedStyle` après correction du bug de fond, `borderBottom`/`borderBlockEndWidth` confirmés à `0px`).

**Demande initiale** : le pop-up de personnalisation de la tranche d'album visuellement aligné sur les pop-up récents (AuthModal, suppression de compte...), puis étendu à la demande de l'utilisateur ("faire de même pour tous les vieux popup") à l'ensemble des pop-up de l'app encore sur l'ancien style.

**Diagnostic** : sur les 24 composants `Modal*.vue` de l'app, 10 utilisaient encore le schéma par défaut de `BaseDialog` — slots `#dialog-title`/`#dialog-actions`, qui posent respectivement une ligne `border-b` sous le titre et une ligne `border-t` au-dessus des boutons (le motif jugé "moche"/"amateur" lors de la refonte d'AuthModal.vue plus tôt cette session). Les pop-up déjà "neufs" (ModalConfirmLogout, ModalConfirmUnfollow, ModalConfirmRemoveFollower, ModalDeleteAccount, ModalAdminDeleteUser) n'utilisent au contraire jamais ces slots — tout (titre, contenu, boutons) vit dans `#dialog-text`, ce qui évite structurellement la ligne plutôt que de la masquer après coup. C'est ce schéma qui a été généralisé.

**Deux variantes appliquées selon le type de contenu, cohérentes entre elles** :
- **Confirmation courte** (icône ronde teintée + titre centré + description centrée + boutons pleine largeur en bas) : `ModalDeleteAdresse.vue`.
- **Formulaire** (titre + bouton fermer "X" sur une ligne, contenu scrollable en dessous si besoin, boutons alignés à droite en bas — sans salon `#dialog-actions`) : `ModalSpineCustomizer.vue` (demande initiale), `ModalEditVoyage.vue`, `ModalVoyageNotes.vue`, `ModalAddPhotos.vue`, `ModalAddAdresse.vue`, `ModalEditAdresse.vue`, `ModalChangePassword.vue`, `ModalEditPhoto.vue`, `ModalCropImage.vue`. Tous passés à `card-class="rounded-xl"` (coins arrondis, cohérent avec les pop-up déjà refaits).

**Bug de fond retrouvé et corrigé au passage — `ModalFollowList.vue`** : ce composant avait déjà une tentative de suppression de la ligne via `:deep(.follow-list-title) { border-bottom: none !important }` en `<style scoped>` — explicitement repéré comme suspect lors de la refonte d'AuthModal.vue plus tôt cette session ("probablement affecté par le même bug de fond... non vérifié ni corrigé, hors périmètre") mais jamais traité depuis. Confirmé cette fois : `VDialog` téléporte son contenu hors de l'arbre DOM du composant, un `:deep()` en style scoped ne l'atteint donc jamais — la ligne n'avait en réalité jamais été retirée. Corrigé en déplaçant les règles dans un second `<style>` non scopé (même remède qu'AuthModal.vue/HomeStats.vue), avec le fix de la propriété logique (`border-block-end-width`) en plus du `border-bottom` physique. `ModalLikersList.vue` (même famille de pop-up — titre + liste de personnes) mis au même schéma (titre centré, bouton de fermeture en cercle flottant) pour rester cohérent avec `ModalFollowList.vue` désormais réellement corrigé.

**`ModalPageTutorial.vue`** (créé plus tôt cette session, avant cette demande) : avait le même souci malgré être "neuf" — corrigé avec le même remède (règle non scopée, propriété logique).

**Non touché, volontairement** : `ModalOpenPhoto.vue`, `ModalOpenPhotoGlobe.vue`, `ModalViewImageAdresse.vue` — visionneuses plein écran/transparentes sans `v-card-title`, aucun problème de ligne à corriger. Les 5 pop-up de confirmation déjà "neufs" avant cette session (ModalConfirmLogout, ModalConfirmUnfollow, ModalConfirmRemoveFollower, ModalDeleteAccount, ModalAdminDeleteUser) n'ont pas eu besoin de changement, déjà sur le bon schéma.

---

### Extension du bouton d'aide/tutoriel à 5 pages supplémentaires

Le bouton d'aide (pilote sur la page Profil) étendu à : liste des albums, détail d'un album, adresses, globe, explorer. Whitelist backend `TUTORIAL_PAGE_KEYS` étendue à `albums`/`album`/`adresses`/`globe`/`explorer` ; `PAGE_TITLES` (ModalPageTutorial.vue) et `tutorialPageOptions` (AdminDashboardPage.vue) étendus en miroir.

**Positionnement** : nouvelle prop `raised` sur `HelpButton.vue` (défaut `true`, empilé au-dessus de `ScrollToTopButton` — cas Albums/Album, qui ont déjà ce bouton). Passé à `false` sur Adresses/Globe/Explorer, qui n'ont jamais eu de `ScrollToTopButton` : le bouton d'aide reprend alors la position de base (`bottom: 30px`/`86px` mobile) au lieu de flotter avec un vide en dessous.

**Gating par page** :
- Albums (`isOwnProfile`), Album (`isOwnAlbum`, sans bypass admin — cohérent avec Profil), Adresses (`isOwnProfile`) : visible uniquement connecté sur son propre profil/album.
- Globe (`AllPicturesView.vue`) : n'avait aucune notion de propriétaire avant cette tâche — `isOwnProfile` ajouté (`authStore.currentUsername === username`).
- Explorer : pas de notion de profil (page d'annuaire) — gating simple sur `authStore.isAuthenticated`.

Vérifié par script Playwright (10 cas : 5 pages × connecté-propriétaire/anonyme) — bouton visible dans les 5 cas propriétaire, invisible dans les 5 cas anonyme ; captures d'écran confirmant un positionnement correct sans chevauchement sur les 5 pages.

**Sixième page ajoutée ensuite : Photos à la une** (`MainPicturesPage.vue`, clé `mainPictures`). Cette page avait déjà `isOwnProfile` et `ScrollToTopButton` — bouton d'aide ajouté en `raised` (défaut, empilé au-dessus du scroll-to-top), gating identique sur `isOwnProfile`. Whitelist backend, `PAGE_TITLES` et `tutorialPageOptions` étendus en miroir.

**Contenu mobile distinct du contenu PC.** Chaque tutoriel de page peut désormais avoir un Markdown différent pour mobile, stocké sous une clé `settings` séparée (`tutorial_<pageKey>_mobile`, à côté de `tutorial_<pageKey>` pour PC) — nouveau segment d'URL `/mobile` sur les routes existantes (`GET/PUT .../tutorial/:pageKey/:variant`), pas de nouvelle route dupliquée. Tant qu'aucun contenu mobile n'a été rédigé pour une page, l'affichage public retombe sur le contenu PC (repli côté backend) plutôt que de montrer un tuto vide ; l'éditeur admin, lui, appelle avec `?raw=1` pour voir le contenu mobile brut (vide si jamais rédigé), afin de ne pas laisser croire que le contenu PC a été enregistré comme contenu mobile. Côté affichage, `ModalPageTutorial.vue` choisit la variante via `useDisplay().mobile` (breakpoint Vuetify existant, même détection que le reste de l'app). Page admin : nouveau toggle PC/Mobile au-dessus de l'éditeur, avec message explicatif sur l'onglet Mobile. Vérifié en bout en bout via curl (repli PC→mobile vide, sauvegarde mobile isolée du PC, `raw=1` sans repli) et capture d'écran de l'éditeur admin.

---

### Ordre des photos d'un album modifiable par glisser-déposer

Nouvelle colonne `photos."displayOrder"` (défaut 0 pour toutes les photos existantes — `ORDER BY "displayOrder", id` retombe alors sur l'ordre actuel par id, aucun backfill nécessaire). `GET /api/photos/:folder` trie désormais dessus ; les nouvelles photos uploadées s'ajoutent toujours à la fin de l'ordre existant (`MAX("displayOrder") + 1`), jamais au début, pour ne pas bousculer un ordre déjà personnalisé. Nouvel endpoint `PUT /api/voyages/:folder/photos/order` (propriétaire ou admin, `canMutate`) — reçoit le tableau des `photo_id` dans le nouvel ordre, rejette (409) un payload dont l'ensemble ne correspond plus exactement aux photos actuelles de l'album (protection contre une désynchronisation avec un autre onglet).

**Décision d'implémentation** (tranchée avec l'utilisateur avant de coder) : l'affichage desktop normal est en masonry (colonnes de hauteurs inégales, peu fiable pour du glisser-déposer) — un **mode "Réorganiser" dédié** a été retenu plutôt qu'un drag direct dans le masonry. Ce mode bascule temporairement vers une grille uniforme carrée (réutilise le style de la grille mobile existante, identique desktop/mobile) avec glisser-déposer via `vuedraggable` (nouvelle dépendance, wrapper Vue 3 de SortableJS, support tactile natif). Boutons "Annuler"/"Valider l'ordre" dédiés ; le tableau de travail (`reorderedPhotos`) ne remplace `photos` (et donc l'affichage masonry réel) qu'après validation réussie côté serveur — un "Annuler" ou une erreur d'enregistrement n'affecte jamais l'ordre déjà affiché.

Vérifié en bout en bout avec un compte et un album jetables (4 photos de couleurs distinctes) : glisser-déposer simulé via Playwright (déplacement de la première photo en dernière position), validation, puis confirmation via l'API brute (`GET /api/photos/:folder`) que l'ordre `[2,3,4,1]` a bien été persisté après rechargement complet de la page.

### Suppression du concept "Associer à un lieu" sur une photo

Fonctionnalité abandonnée, retirée entièrement : colonne `photos.linked_lieu_id` (migration `DROP COLUMN`), section correspondante dans `PATCH /api/voyages/:folder/photos/:id/links` (l'endpoint reste, pour `linked_address_id` seul), bloc UI "Associer à un lieu" dans `ModalEditPhoto.vue`, champ dans `IPhoto`/`updatePhotoLinks`.

**Conservé intact, confirmé indépendant** : la table `lieux` et son propre CRUD (`backend/src/routes/lieux.ts`, `lieuxService.ts`) — entité géographique autonome sans rapport avec le lien depuis une photo, malgré le nom proche. Seules les deux requêtes de `lieux.ts` qui lisaient `linked_lieu_id` pour enrichir la réponse d'un champ `linkedVoyagePhotos` ont été retirées (`getAll`/`getByNom`), ce champ n'ayant de toute façon aucun consommateur côté frontend. `getAllLieux` (service frontend) supprimé au passage — devenu sans appelant, `ModalEditPhoto.vue` étant son seul point d'entrée. Le reste de `lieuxService.ts`/`composables/lieux/*` (déjà sans UI appelante avant cette tâche, situation préexistante et distincte) n'a pas été touché.

Vérifié : `ALTER TABLE ... DROP COLUMN` appliqué en base (colonne absente confirmée), `GET /api/lieux` toujours fonctionnel (46 lieux, réponse propre sans `linkedVoyagePhotos`), capture d'écran du modal d'édition de photo confirmant "Associer à une adresse" intact et "Associer à un lieu" disparu sans trou de mise en page.

---

### Fil d'actualité (page Explorer) — première brique de la roadmap "étoffer Explorer"

Discussion avec l'utilisateur sur 5 idées pour enrichir la page Explorer (feed, tags photo obligatoires + exploration par thème, exploration par destination, concours photo bimensuel, mini-jeu façon GeoGuessr). Priorisation retenue : **feed d'abord**, puis tags+thèmes, destinations gardée pour plus tard, concours et mini-jeu mis de côté (hors scope, à rediscuter séparément le moment venu).

**Fil d'actualité livré** : page Explorer passée en deux onglets (`v-btn-toggle`, choix fait en construisant plutôt que d'attendre — les prochaines briques de la roadmap en auront besoin) — "Fil d'actualité" (nouveau, par défaut) et "Utilisateurs" (recherche existante, inchangée). Le fil affiche deux sections indépendantes : derniers albums publiés et dernières photos ajoutées aux "photos à la une", tous propriétaires confondus (feed public global, pas juste les abonnements — cohérent avec la demande "de chacun" et l'esprit découverte de la page), paginées comme `useExploreUsers` (limit/offset, `COUNT(*) OVER()` pour le total).

**Nouveaux horodatages nécessaires** — aucune colonne existante ne reflétait "quand" une action a eu lieu (`startDate`/`endDate` d'un voyage sont les dates du séjour choisies librement, `date` d'une photo vient de l'EXIF) :
- `voyages.created_at` (`NOT NULL DEFAULT NOW()`) — au premier déploiement, tous les albums existants héritent de la même valeur ; `ORDER BY created_at DESC, id DESC` les départage par id, ordre stable sans backfill approximatif.
- `photos."displayedOnHomePageAt"` (nullable) — posé par `modifyPhotoMeta` (backend/src/routes/voyages.ts) uniquement sur une vraie transition `isDisplayedOnHomePage` false→true, jamais sur un simple ré-enregistrement (édition du titre/coordonnées d'une photo déjà "à la une"). Les photos "à la une" d'avant cette fonctionnalité (colonne NULL) restent visibles dans le fil : `COALESCE(..., TIMESTAMP 'epoch')` en tri et en réponse plutôt qu'un filtre `IS NOT NULL` qui les aurait fait disparaître du fil — elles s'affichent avec "il y a plus de 56 ans", honnête plutôt qu'une fausse date récente.

**Bug réel trouvé et corrigé en vérifiant** (pas juste un affichage) : `"displayedOnHomePageAt"` est un `TIMESTAMP` sans fuseau (comme toutes les colonnes date de ce schéma). Le code initial relisait la valeur existante en JS (`rows[0].displayedOnHomePageAt`) puis la repassait en paramètre lors d'un ré-enregistrement "sans transition" — `pg` sérialise un objet `Date` JS en heure locale à l'écriture mais le lit tel quel (sans conversion) à la lecture, donc chaque aller-retour lecture→réécriture ajoutait l'offset du fuseau local (+2h en heure d'été ici) à la valeur stockée, un vrai bug de dérive silencieuse à chaque édition d'une photo déjà "à la une". Corrigé en laissant Postgres décider en SQL (`"displayedOnHomePageAt" = CASE WHEN $newlyDisplayed THEN NOW() ELSE "displayedOnHomePageAt" END`) — la colonne se réaffecte à elle-même côté serveur sans jamais transiter par un objet Date JS. Vérifié par 3 ré-enregistrements consécutifs (timestamp resté identique) puis un aller-retour retiré/re-ajouté (nouveau timestamp généré). `voyages.created_at` vérifié non exposé au même risque (jamais relu-puis-réécrit nulle part dans voyages.ts, seulement posé une fois par le `DEFAULT NOW()` de Postgres).

**Backend** : nouveau fichier `backend/src/routes/feed.ts` (`GET /api/feed/albums`, `GET /api/feed/photos`, `optionalAuth`), nouvelle fonction `feedVisibilityScope()` dans `lib/ownership.ts` — distincte de `visibilityScope()` existante car un fil global mélange plusieurs propriétaires par ligne (résolution du palier "followers" par sous-requête sur `follows`, alors que `visibilityScope()` cible toujours un seul profil à la fois).

**Frontend** : `services/feedService.ts`, `composables/feed/{useAlbumsFeed,usePhotosFeed}.ts` (mêmes conventions que `useExploreUsers`), `views/explorePage/components/{ExploreFeedAlbumCard,ExploreFeedPhotoCard}.vue` (nouvelles cartes légères, pas de réutilisation de `VoyageCard.vue` — trop chargé en affordances de gestion propriétaire pour un contexte de découverte publique). Horodatages relatifs via `date-fns`/`formatDistanceToNow` + locale `fr` (même pattern que `NotificationRow.vue`).

Vérifié en bout en bout avec un compte jetable créé directement en base (inscriptions désactivées par un admin au moment du test, interrupteur non touché) : nouvel album et nouvelle photo "à la une" apparaissent bien en tête de leur section respective, capture d'écran des deux onglets et des deux sections du fil.

**Révision demandée juste après (retour sur l'affichage "cards" en grille)** : la section "Derniers albums" passée d'une grille de cards à **un album par ligne**, réutilisant directement `VoyageCard.vue` (le vrai composant "livre" de la liste d'albums, pas une resucée) à gauche, avec à droite : en-tête propriétaire + date relative, résumé complet (pas tronqué, contrairement au résumé interne de `VoyageCard.vue` qui reste tel quel), une bande des premières photos de l'album (`ORDER BY "displayOrder"`) avec un fondu dégradé (`rgb(var(--v-theme-surface))`, donc correct clair/sombre) sur le bord droit, et un bouton "Consulter l'album" (navigation directe, sans l'animation de livre qui s'ouvre — jugée trop lente pour parcourir rapidement plusieurs albums d'inconnus). `rowToVoyage()` exporté depuis `voyages.ts` et réutilisé par `feed.ts` (`GET /api/feed/albums` sélectionne désormais `v.*` + jointure propriétaire + sous-requête d'aperçu photos par album, plutôt qu'un sous-ensemble de champs) pour que le composant reçoive un vrai `IVoyage` complet, exactement comme dans la vraie liste d'albums — `VoyageCard.vue` gère alors tout seul (via son prop `isOwnProfile` déjà existant) si les actions de gestion (tranche, suppression) doivent apparaître, correct par construction même sur un fil à propriétaires mélangés.

**Fenêtre de 30 jours ajoutée** aux deux requêtes du fil (albums et photos), sur demande explicite en cours de route — au-delà, une publication n'est plus une actualité récente. Bénéfice de bord : les photos jamais horodatées (mises "à la une" avant l'existence de `displayedOnHomePageAt`, colonne NULL) sont désormais naturellement exclues par le filtre de fenêtre plutôt que d'apparaître avec un repli "epoch" — plus simple, plus honnête, le `COALESCE` epoch devenu inutile a été retiré.

**Deuxième passe de retouches, en plusieurs allers-retours** :
- Bouton "Consulter l'album" retiré (redondant avec le "Ouvrir l'album" déjà intégré à `VoyageCard.vue`) — la bande de photos elle-même est cliquable pour ouvrir l'album à la place.
- Grille photo revue : 3 rangées de 4 carrés (`aspect-ratio: 1`) au lieu d'une seule bande de 8 — seule la dernière rangée s'estompe (fondu vertical sur 33% de la hauteur), les deux premières restent nettes. `PREVIEW_PHOTOS_LIMIT` remonté à 12 côté backend en conséquence.
- **Bug de mise en page réel trouvé en vérifiant** : le livre (`VoyageCard.vue`) variait de largeur ET de hauteur d'un album à l'autre alors que `max-width`/`min-height` étaient bien passés identiques partout. Cause : dans la vraie liste d'albums, `VoyageCard` vit dans une colonne Vuetify block-level qui lui impose déjà une largeur constante (`width:auto` en contexte de bloc = remplit le conteneur) ; ici, comme enfant flex direct de la ligne du fil, `width:auto` se résout via l'algorithme de dimensionnement flex — basé sur le contenu (longueur du titre, nombre de tags), pas sur `max-width`, qui n'est qu'un plafond. Deuxième symptôme du même type : `align-items: stretch` (par défaut) forçait le livre à s'étirer à la hauteur du panneau photo (plus haut à cause des 3 rangées), via la propre mécanique flex interne de `VoyageCard.vue` — laissant un grand vide couleur "pages" sous le vrai contenu de la carte. Corrigé en enveloppant `VoyageCard` dans un conteneur à taille strictement fixe (378×438px, marge d'ombre du livre comprise) avec `overflow: hidden` comme filet de sécurité, et `align-items: flex-start` sur la ligne — chaque livre du fil est désormais rigoureusement identique (vérifié par mesure DOM sur 12 cartes).
- Marges généreuses de chaque côté (`.feed-content { max-width: 900px; margin: 0 auto }`) et bloc photo réduit (`max-width: 320px` au lieu de remplir tout l'espace flexible disponible).
- Likes + commentaires ajoutés sous chaque post (`LikeButton`/`CommentThread`, mêmes composants que `VoyageConsultPage.vue`), fil de commentaires replié par défaut. Même parade que `VoyageConsultPage.vue` pour afficher le bon compte de commentaires même repliés : `CommentThread` ne charge ses commentaires qu'à l'ouverture, donc le compte est chargé une fois séparément au montage (`useComments().list(...)`) plutôt que de dépendre de l'événement `count-change` du fil (qui ne se déclenche qu'après dépliage). Aligné à gauche, exactement sous le bord gauche de l'album (pas centré sur toute la largeur du post) — nécessite un conteneur commun (`.feed-post__inner`, largeur du cluster livre+panneau) partagé par la ligne principale et la barre sociale, sinon les deux ne partagent pas le même point de départ à gauche. Séparateur du post déplacé de juste après la grille photo vers la toute fin (après les commentaires dépliés), pour marquer la fin du post entier plutôt que la fin du bloc album+photos seul.

### Modal de la liste des likes — deuxième correction du bouton fermer

La première correction (repositionner la croix en `top/right` positifs) n'était pas suffisante : la croix débordait toujours de l'écran sur ce modal précis. Abandon complet du positionnement absolu au profit du même motif "en-tête de formulaire" déjà utilisé ailleurs (titre + `v-btn` croix côte à côte dans une ligne flex `justify-space-between`, sans CSS custom) — immunisé par construction contre ce type de débordement, contrairement à une croix positionnée en absolu par rapport à une carte `overflow: hidden`.

### Backfill ponctuel des dates de création des albums pré-existants

Les 50 albums créés avant l'ajout de `voyages.created_at` (Phase feed) portaient tous la même valeur plate posée au déploiement de la migration — recalculée en une fois vers `endDate + 7 jours` (approximation raisonnable de "quand l'album a probablement été publié", faute de vraie date). Script ponctuel exécuté directement en base (`UPDATE ... WHERE created_at = TIMESTAMP '...'`), volontairement **pas** ajouté aux migrations idempotentes de `server.ts` — une vraie migration au boot doit rester sûre à rejouer indéfiniment, alors que ce backfill, rejoué plus tard, corromprait les dates des albums créés entre-temps. Même piège de dérive de fuseau que le bug `displayedOnHomePageAt` (retrouvé en comparant le JSON sérialisé côté JS à la valeur `::text` brute de la colonne) : la clause `WHERE` finale compare directement le texte brut de la colonne plutôt qu'une valeur `Date` JS reconstruite. Conséquence attendue et vérifiée : la plupart de ces 50 albums sortent désormais de la fenêtre de 30 jours du fil (leur vraie date de fin remonte à plus d'un mois) — seul "Album de test" (le plus récent) y reste visible.

### Fusion du fil en un seul flux chronologique, publication photo repensée, tags obligatoires sur les photos à la une

Le fil affichait jusqu'ici deux sections indépendantes (albums, puis photos à la une). Sur demande explicite, fusionné en **un seul flux trié par pure chronologie** — un album peut être suivi de plusieurs photos puis d'un autre album, sans regroupement par type.

**Backend** (`GET /api/feed` remplace `GET /api/feed/albums` + `GET /api/feed/photos`) : une pagination correcte d'un flux à deux tables ne peut pas se faire en mergeant deux listes indépendantes côté client au-delà de la première page (trous/doublons garantis) — nécessite un tri fait en base sur l'ensemble combiné. Implémenté en deux temps : `UNION ALL` de deux sous-requêtes légères (`{ type, id, date de tri }` uniquement) triées/paginées ensemble, puis hydratation du détail complet par lot d'ids (`= ANY($ids)`, une requête par type plutôt qu'un `JOIN` complexe à deux formes), ré-assemblées dans l'ordre d'origine. Piège de numérotation de placeholders : `feedVisibilityScope()` réutilisée deux fois (albums + photos) dans la même requête référence le même `$1` (même valeur `viewerId` pour les deux, donc réutilisation valide) — mais le nombre de placeholders qu'elle consomme (0 si visiteur anonyme, 1 sinon) doit être calculé dynamiquement pour placer correctement `LIMIT`/`OFFSET` juste après.

**Publication photo repensée** : `ExploreFeedPhotoCard.vue` réécrit pour reprendre exactement la mise en page d'un post album (`ExploreFeedAlbumCard.vue`) — photo à gauche à la même taille fixe que le livre (378×438px), propriétaire + tags à droite (à la place de la bande d'aperçu photos, qui n'a pas de sens pour une photo seule), likes/commentaires dessous. Une photo à la une occupe ainsi exactement la même emprise qu'un album dans le fil mélangé.

**Tags obligatoires sur les photos à la une** (reprise de l'idée n°2 de la roadmap Explorer, anticipée pour alimenter l'affichage ci-dessus) : nouvelle colonne `photos.tags` (même convention que `voyages.tags` — texte JSON, pas un tableau Postgres natif). Backend (`modifyPhotoMeta`) refuse toute requête où `isDisplayedOnHomePage` est/reste vrai avec zéro tag — à la mise en avant initiale comme à une édition ultérieure qui viderait les tags d'une photo déjà à la une. Choix (laissé ouvert par la demande) : **tags libres plutôt que liste fermée**, avec suggestions par fréquence (`GET /api/photos/popular-tags`, `json_array_elements_text` sur les photos déjà à la une) pour limiter la fragmentation sans imposer de taxonomie — pose les bases de la recherche par thème (idée n°3 de la roadmap, toujours différée). Nouvelle modale `ModalPhotoTags.vue` (combobox à puces, création libre + suggestions) ouverte à la place de l'appel direct qu'effectuait jusqu'ici le bouton "Mettre dans les photos à la une" de `PhotoInfo.vue` ; le même bouton devient "Modifier les tags" une fois la photo à la une plutôt que de disparaître.

**Bug latent corrigé au passage** : `modifyPhotoEndpoint` (fetch brut) ne levait jamais d'erreur sur un statut HTTP non-2xx — un rejet backend (validation tags, album privé...) était silencieusement traité comme un succès. Corrigé pour lever sur `!response.ok`, erreurs désormais remontées en toast partout où c'est appelé.

Section "Derniers albums"/"Dernières photos à la une" du fil retirée (plus de sections distinctes à nommer) — la mise en avant "titre en gras sous un divider primaire à icône" demandée juste avant la fusion n'a plus de cible et n'a pas été implémentée.

### Publication photo du fil, suite : lien vers les photos à la une du propriétaire, clic ouvre la photo

Deux retouches sur `ExploreFeedPhotoCard.vue` juste après la fusion du fil :
- Bouton texte "Voir les photos à la une de {nom}" ajouté sous le bloc propriétaire (avatar + nom + date), à droite de la photo — lien direct vers `/u/:username/photos` (`RouteName.MAIN_PICTURES`).
- Le clic sur la photo elle-même n'ouvre plus l'album mais **directement la photo**, dans `ModalOpenPhoto` avec son panneau `PhotoInfo.vue` complet (tags, likes, commentaires, actions propriétaire). Plutôt que de reconstruire une modale allégée à partir du seul sous-ensemble de champs que le fil connaît (`IFeedPhoto` n'a ni coordonnées, ni EXIF, ni `publicId`...), réutilisation du mécanisme de deep-link existant pour les notifications like/commentaire (`NotificationRow.vue` → événement `NOTIFICATION_DEEP_LINK` → `VoyageConsultPage.vue` ouvre `ModalOpenPhoto` sur la bonne photo une fois ses photos chargées) : navigation vers l'album contenant, puis émission du même événement avec `openPhotoDbId`. Différence assumée par rapport à `NotificationRow.vue` : le `router.push()` est ici `await`-é avant d'émettre l'événement — `NotificationRow.vue` ne l'attend pas, ce qui risque de perdre l'événement si la navigation (import dynamique de la route, donc asynchrone) n'a pas encore exécuté le `<script setup>` de la page cible (et donc son `bus.on(...)`) au moment de l'émission.

### Avatar manquant sur les commentaires

`CommentThread.vue` n'affichait qu'un avatar à initiale, jamais la vraie photo de profil — l'API `/api/comments` ne renvoyait pas `avatar_url` (absent du `SELECT`/de l'interface `CommentRow` backend, et du type `Comment` frontend). Ajouté aux deux requêtes (liste + création), même motif `v-img` que partout ailleurs (`ModalLikersList.vue`, `ExploreFeedAlbumCard.vue`).

### Clic sur une photo du fil : ouvrir la photo sans quitter Explorer, puis lien vers les photos à la une du propriétaire

Deux retouches sur `ExploreFeedPhotoCard.vue`. D'abord tenté un deep-link façon notifications (navigation vers l'album + événement de bus pour ouvrir `ModalOpenPhoto` une fois la page chargée, cf. `NotificationRow.vue`) — mais ça change de page, alors que le besoin est de rester sur Explorer. Remplacé par une ouverture directe de `ModalOpenPhoto` avec un `IPhoto` synthétique reconstruit à partir des seuls champs que `IFeedPhoto` connaît (coordonnées/EXIF à 0 ou vide → `PhotoInfo.vue` masque simplement les blocs qui en dépendent plutôt que d'afficher une valeur fausse ; `publicId` synthétique `photos/voyages/{folder}/feed` pour que les actions propriétaire résolvent le bon dossier). Extrait dans `composables/photos/useOpenFeedPhotoModal.ts` dès la création, en prévision de sa réutilisation par la recherche par tag (voir plus bas).

Bouton "Voir les photos à la une de {nom}" ajouté sous les tags (lien vers `/u/:username/photos`), en `BaseBtnPrimary variant="outlined" size="small"` — même convention que les autres petits boutons bordurés de l'app (`HomeAccountInfo.vue`).

### Exploration par thème (idée n°3 de la roadmap Explorer)

Troisième onglet "Par thème" sur la page Explorer : barre de recherche de tag (debounce 300ms, comme la recherche d'utilisateurs) + tags les plus populaires proposés en puces cliquables au-dessus des résultats, qui s'affichent en grille de vignettes carrées (`ExploreThemePhotoCard.vue`, repris du style "grille + overlay propriétaire en bas" plutôt que du format "post" du fil — ici on parcourt beaucoup de photos d'un coup, pas une actualité).

**Backend** : `GET /api/photos/by-tag?tag=...` (nouveau handler `feedRoutes.getByTag`, `backend/src/routes/feed.ts`) — même `feedVisibilityScope()` que le fil, mais sans fenêtre de 30 jours (on veut retrouver toutes les photos d'un thème, pas seulement les récentes) et sans tri chronologique multi-tables (une seule table ici). Filtrage par appartenance au tag via `EXISTS (SELECT 1 FROM json_array_elements_text(p.tags::json) AS t WHERE lower(t) = lower($tag))`, tag normalisé côté backend comme à la saisie (`trim().toLowerCase()`). Bug trouvé en vérifiant : la route `GET /api/photos/by-tag` était shadowée par la route générique `GET /api/photos/:folder` déjà enregistrée avant elle dans `server.ts` (Express matche dans l'ordre de déclaration, `:folder` capturait littéralement `by-tag`) — déplacée avant elle, à côté de `/api/photos/popular-tags` qui a le même besoin.

**Frontend** : `feedService.getPhotosByTag()`, nouveau composable `useTagSearch.ts` (même pagination limit/offset que les autres composables du fil), réutilise `getPopularPhotoTags()` (déjà utilisée par `ModalPhotoTags.vue`) pour les suggestions. `ExploreThemePhotoCard.vue` réutilise `useOpenFeedPhotoModal()` (voir ci-dessus) pour ouvrir la photo au clic, cohérent avec le fil.

**Bug de perte de coordonnées GPS trouvé en testant (préexistant, pas introduit par cette session)** — signalé par l'utilisateur : ouvrir une photo à la une géolocalisée depuis Explorer ne montrait plus la carte, et ses coordonnées s'avéraient perdues partout, pas seulement dans cette modale. Cause : `modifyPhotoMeta` (`backend/src/routes/voyages.ts`) recalculait toujours `latitude`/`longitude` via `Number(updatedFields.latitude)`/`Number(updatedFields.longitude)`, même quand le body de la requête ne les incluait pas du tout — trois appelants envoient un body partiel sans coordonnées (`PhotoInfo.vue` : "Définir comme couverture" `{isMain:true}`, "Retirer des photos à la une" `{isDisplayedOnHomePage:false}` ; et le nouveau `ModalPhotoTags.vue` : `{tags, isDisplayedOnHomePage:true}`). `Number(undefined)` vaut `NaN`, écrasant silencieusement la vraie valeur existante à chaque appel. Bug préexistant (les deux boutons de `PhotoInfo.vue` datent d'avant cette session), révélé par testing plutôt que par un problème introduit aujourd'hui — `ModalPhotoTags.vue` en a simplement hérité en suivant le même motif d'appel partiel. **14 photos déjà corrompues en base** au moment du diagnostic (`SELECT ... WHERE latitude::text = 'NaN'`), coordonnées réelles non récupérables par code (l'EXIF n'est extrait qu'une fois, à l'upload, le fichier original n'est pas conservé). Corrigé : `latitude`/`longitude` ne sont recalculées que si le body les fournit explicitement (`updatedFields.latitude !== undefined ? Number(...) : existingPhoto.latitude`), sinon la valeur déjà en base est conservée telle quelle. Les 14 lignes déjà corrompues nettoyées en base (`UPDATE ... SET latitude = 0, longitude = 0 WHERE latitude::text = 'NaN' OR ...`) après validation explicite de l'utilisateur — position réelle non récupérable, mais au moins l'état repasse à "non localisée" (sentinel `0` standard de l'app) plutôt qu'à une valeur `NaN` qui se comporte différemment ailleurs dans le code (ex: les checks `photo.latitude !== 0`).

**Retour utilisateur, suite : la modale photo du fil n'affichait toujours pas les détails** — le fetch de la vraie photo (voir plus haut) était correct, mais `singlePicture: true` masque *tout* le panneau `PhotoInfo.vue` en layout desktop dans `ModalOpenPhoto.vue` (`v-if="!props.singlePicture && !props.hidePhotoInfo"`), pas seulement la navigation précédent/suivant comme supposé — la carte et les détails EXIF ne s'affichaient donc jamais. Repensé pour se comporter **exactement comme l'ouverture d'une photo depuis le détail de l'album** : `useOpenFeedPhotoModal` charge désormais tout l'album (`loadPhotosFromFolder`) et ouvre `ModalOpenPhoto` avec la liste complète + `startIndex` sur la bonne photo (carrousel précédent/suivant inclus, comme sur `VoyageConsultPage.vue`), plus un nouveau prop `readOnly` sur `PhotoInfo.vue`/`ModalOpenPhoto.vue` : masque les actions de gestion propriétaire (modifier/supprimer/couverture/tags — gérées depuis l'album, pas depuis un post du fil) même si `isOwnContent` est vrai, et force l'affichage de "Accéder à l'album" (jusque-là réservé aux pages Globe/Photos à la une).

**Retour utilisateur, suite : masquer un post du fil** — demande initiale ambiguë ("supprimer un de ses posts"), clarifiée : ne rien changer au contenu (album/photo restent identiques, visibilité et mise à la une inchangées), juste ne plus afficher le post correspondant dans le fil. Nouveau drapeau `"hiddenFromFeed"` sur `voyages` et `photos` (par défaut `FALSE`), lu uniquement par `feed.ts` (`AND NOT v."hiddenFromFeed"` / `AND NOT p."hiddenFromFeed"` dans le `UNION ALL` et le comptage) — jamais affiché ni réutilisé ailleurs, notamment pas dans la recherche par tag (`getByTag`), qui reste un outil de recherche indépendant du fil. Backend : `hiddenFromFeed` ajouté au flux existant de `modifyPhotoMeta` pour les photos (même discipline que le fix NaN ci-dessus : ne clobber rien d'autre) ; nouvel endpoint dédié `PATCH /api/voyages/:id/hidden-from-feed` pour les albums (pas de PATCH générique existant sur `voyages`). Frontend : icône "œil barré" sur chaque post du fil (album et photo), visible seulement pour son propriétaire, retire immédiatement l'item de la liste locale côté `ExplorePage.vue` après confirmation serveur (pas de ré-fetch complet du fil). Pas d'UI pour re-afficher un post masqué pour l'instant (non demandé) — seul un accès direct en base permettrait de l'annuler.

**Retour utilisateur, suite : sidebar de sous-menus sur PC** — le sélecteur `v-btn-toggle` en haut de page remplacé par une sidebar à gauche sur PC (`v-list nav` + `v-list-item` actifs/colorés, même motif exact que `SettingsPage.vue`), conservée en `position: sticky`. Le `v-btn-toggle` compact reste utilisé tel quel sur mobile (`useDisplay().mobile`) — une sidebar pleine largeur y pousserait tout le contenu vers le bas, contrairement au cas desktop où elle reste à côté du contenu.

### Adresses de la communauté — listes d'adresses collaboratives

4ème sous-menu Explorer (planifié en amont, voir `EnterPlanMode` — deux décisions actées avant codage : retirer une adresse d'une liste est permis à celui qui l'a ajoutée OU au créateur de la liste (modération) ; commenter une adresse suit exactement la même règle de follow-gate que partout ailleurs dans l'app, pas d'exception pour les listes).

**Modèle** : deux nouvelles tables `address_lists` (créateur, `contribution_scope` : `'everyone'` ou `'followers'` — axe **distinct** de la visibilité, une liste est toujours visible par tout le monde, aucune colonne `visibility`) et `address_list_items` (référence une adresse existante du répertoire personnel de qui l'a ajoutée, `added_by`, `UNIQUE(list_id, address_id)`, `ON DELETE CASCADE` des deux côtés).

**Extension du système générique likes/comments** à deux nouveaux types de cible, `'address'` et `'list'` (`LikeableTargetType` dans `ownership.ts`) — `getTargetOwnership('list', ...)` rapporte `visibility: 'public'` littéralement (pas de colonne réelle) pour que `canView()` passe trivialement. Deux points cachés à ne pas manquer en étendant ce genre d'union : `likes.ts` et `comments.ts` redéfinissaient chacun **localement** un type litéral `'voyage' | 'photo'` au lieu d'importer `LikeableTargetType` — élargis en même temps, sinon TypeScript ne signale rien mais le comportement reste silencieusement incomplet. `notifications.ts`'s `targetType` (union séparée, encore un troisième endroit) élargi pareil.

**Backend** : nouveau `backend/src/routes/addressLists.ts` (7 endpoints : create/browse/getById/remove/listItems/addItem/removeItem), `rowToAddress`/`AddressRow` exportés depuis `addresses.ts` pour être réutilisés sans dupliquer le mapping. `addItem` vérifie que le demandeur est bien propriétaire de l'adresse qu'il ajoute (pas n'importe quelle adresse publique d'un tiers) **et** a le droit de contribuer à la liste (owner, ou `contribution_scope='everyone'`, ou `'followers'` + `isFollowing()`).

**Frontend** : `AddressesMap.vue` (nouveau composant carte réutilisable, calqué sur le cycle de vie Leaflet de `PhotoMap.vue` — aucun composant carte n'existait pour les adresses avant, le Leaflet d'`AdressesPage.vue` est inline) avec marqueurs gris par défaut et survol ciblé (`.setIcon()` sur les deux marqueurs concernés, pas de reconstruction complète — évite le clignotement). Page de détail split-screen (`AddressListDetailPage.vue`, route `/listes-adresses/:id`) : `AdresseCardSidebar.vue` réutilisée telle quelle pour ouvrir une adresse (clic marqueur carte ou ligne de liste) — point d'attention : contrairement à `AdressesPage.vue` (un seul propriétaire pour toute la page), ici chaque adresse peut avoir été ajoutée par quelqu'un de différent, donc `isOwnProfile` est recalculé **par adresse sélectionnée** (`addedByUsername === currentUsername`), jamais figé pour toute la page. Recherche "mes adresses" dans `ModalAddAddressesToList.vue` réutilise `loadAddresses()`/`useGetAdressesList.ts` existants, filtrage client par sous-chaîne.

**Vérifié en profondeur** (pas de navigateur réel disponible) : script Node dédié avec deux comptes jetables couvrant toute la matrice de permissions (créer une liste `followers`-only, refus d'ajout sans suivre le créateur puis succès après follow, refus d'ajouter l'adresse de quelqu'un d'autre, retrait par l'ajouteur/le créateur de liste/un tiers, suppression de liste par le créateur/un tiers, cascade des items à la suppression, follow-gate sur les commentaires d'adresse) — chaque cas s'est comporté exactement comme prévu. Comptes et données de test nettoyés après coup (y compris les notifications générées par les likes/follows/commentaires de test, dépendance FK à ne pas oublier).

### Globe de la communauté

5ème sous-menu Explorer, planifié en amont (`EnterPlanMode`) suite à une discussion sur la faisabilité (clustering natif Cesium, chargement paresseux au clic) — voir décisions dans le plan. Réutilise le globe existant (`PhotoGlobeCesium.vue`, `/u/:username/globe`) via un nouveau prop `communityMode` plutôt que de dupliquer les ~250 lignes de cycle de vie Cesium (init viewer, limites de zoom, pinch-to-zoom, resize) sans rapport avec la fonctionnalité :

- **Backend** : nouveau `feedRoutes.getCommunityPhotoPoints` (`backend/src/routes/feed.ts`), même `feedVisibilityScope()` que `feed.ts`/`addressLists.ts`, réponse minimale `{ id, dbId, folder, latitude, longitude }` par photo — pas le détail complet. `LIMIT 20000` défensif (pas de pagination, chargement en un seul appel comme décidé). Enregistrée **avant** `/api/photos/:folder` dans `server.ts` — même piège de shadowing de route qu'`/api/photos/by-tag` plus tôt cette session (Express matche la route générique en premier sinon).
- **`PhotoGlobeCesium.vue`** : en mode communauté, les entités vont dans un `Cesium.CustomDataSource` avec `clustering.enabled = true` (regroupe les points proches en bulle, se dé-clusterise au zoom — natif Cesium, pas construit à la main) au lieu de `viewer.entities.add` directement ; le clic sur un point récupère le détail complet à la demande (`loadPhotosFromFolder(folder)` + recherche par id, même motif que `useOpenFeedPhotoModal.ts`) plutôt que d'avoir déjà tout en mémoire. Le clic sur une bulle de cluster (entité synthétique créée par Cesium, absente de la `Map` de correspondance) ne fait simplement rien — comportement par défaut sûr, pas de code spécifique nécessaire, amélioration possible plus tard (zoomer au clic) non construite ici.
- **`ModalOpenPhotoGlobe.vue`** : passe maintenant `read-only` à `PhotoInfo.vue`, pour que "Accéder à l'album" s'affiche aussi bien depuis le globe communautaire (route `/explorer`) que depuis le globe de profil (route `/u/:username/globe`, seule route où ce bouton apparaissait jusque-là).

**Vérifié** : `curl` anonyme contre `/api/photos/community-points` (route pas shadowée, contrairement au risque identifié), puis test réel de la portée de visibilité avec 3 comptes jetables (propriétaire, abonné, non-abonné) suivant le motif habituel de la session — anonyme/non-abonné ne voient que le public, le propriétaire voit tout son contenu (privé compris), l'abonné voit en plus le contenu "abonnés" du compte suivi ; nettoyage complet des données de test après coup (retour au total de base 953). **Limite de cet environnement** : pas de navigateur réel disponible pour valider visuellement le rendu 3D/clustering — à confirmer par l'utilisateur en conditions réelles.

**Retour utilisateur, style des clusters** : le rendu par défaut de Cesium (bulle/icône avec le nombre à l'intérieur) remplacé via `dataSource.clustering.clusterEvent` par un point simple (cohérent avec les marqueurs individuels) coloré différemment (orange, vs rouge pour une photo seule) avec le nombre affiché en `label` au-dessus du point (`verticalOrigin: BOTTOM` + `pixelOffset` négatif en y).

**Retour utilisateur, suite : un tag peut contenir des espaces** — les deux champs de saisie de tags (`ModalPhotoTags.vue`, `ExploreThemeSearch.vue`) séparaient jusque-là sur l'espace ET la virgule, empêchant tout tag à plusieurs mots ("coucher de soleil" devenait trois tags). Retiré l'espace des `delimiters` du `v-combobox` (seule la virgule ou Entrée valide désormais un tag), et ajouté une note en italique au-dessus de chaque champ pour l'expliquer — le `hint` Vuetify existant n'est pas rendu en italique par défaut dans cette app, d'où une ligne dédiée plutôt qu'une simple reformulation du hint.

**Bug réel signalé et corrigé : précédent/suivant dans la modale d'une photo de recherche par thème** — ouverte depuis un résultat de recherche par tag, la modale parcourait l'ALBUM entier de la photo (comportement volontaire pour le fil d'actualité, où la photo appartient bien à cet album dans son contexte) au lieu des autres résultats de la recherche, mélangeant des photos d'albums différents sans rapport avec le tag recherché. Plutôt que de construire un vrai carrousel inter-albums (coûteux : il aurait fallu récupérer le détail complet de chaque résultat, potentiellement de dossiers différents, juste pour permettre une navigation) ou remplacer la modale par autre chose, solution retenue parmi les deux proposées par l'utilisateur : garder la modale (même carte/détails EXIF que partout ailleurs) mais désactiver la navigation dans ce contexte précis. `useOpenFeedPhotoModal` gagne une option `{ carousel?: boolean }` (par défaut vrai, comportement fil d'actualité inchangé) — à faux, seule la photo cliquée (toujours avec ses vraies données complètes, pas une version allégée) est mise dans le tableau `photos`, ce qui désactive naturellement précédent/suivant côté `ModalOpenPhoto.vue` (`hasNext`/`hasPrevious` requièrent déjà `currentIndex < photos.length - 1`) sans avoir besoin de `singlePicture` (qui masquerait tout le panneau de détails en desktop — même bug déjà rencontré et corrigé une fois sur cette fonctionnalité).

**Retour utilisateur, suite : grille de résultats façon Unsplash** — `ExploreThemePhotoCard.vue`/`ExploreThemeSearch.vue` passés d'une grille régulière de petites vignettes carrées (`aspect-ratio: 1` forcé) à une cascade en colonnes CSS (repris tel quel du motif déjà en place dans `MainPicturesPage.vue` — `column-count`/`break-inside: avoid`, responsive 3/2/1 colonnes), chaque photo gardant ses proportions naturelles plutôt qu'un recadrage carré.

**Retour utilisateur, suite : recherche de listes** — barre de recherche en haut de l'onglet "Adresses de la communauté" (`ExploreCommunityAddressLists.vue`), même motif que la recherche d'utilisateurs (`useExploreUsers.ts`) : debounce 300ms, requête serveur (`GET /api/address-lists?search=...`, `ILIKE` sur le titre, même convention que `users.ts`) plutôt qu'un filtre client — cohérent avec le choix déjà fait pour la recherche par tag/utilisateurs sur cette même page. Vérifié par `curl` : recherche insensible à la casse, substring (pas préfixe), aucun résultat proprement géré.

**Bug de scroll réel trouvé et corrigé** : la liste des adresses (panneau gauche) n'affichait que les toutes premières lignes, le reste restant invisible plutôt que scrollable. Cause CSS classique : `.address-list-split__panel` porte `max-height: 80vh` mais aucun `overflow`, et `height: 100%` sur son enfant (`.address-list-panel`) ne se résout **jamais** contre un `max-height` parent (seul un `height` explicite le permettrait) — l'enfant grandissait donc librement avec son contenu, et le débordement passé 80vh était simplement rendu hors de la boîte plutôt que clippé/scrollable. Corrigé en déplaçant `overflow-y: auto` sur l'élément qui porte réellement `max-height`, et en retirant le `height: 100%; overflow-y: auto` désormais inutile (et risquant une double barre de scroll imbriquée) de l'enfant.

**Retour utilisateur, suite (Adresses de la communauté) — carte** : `PATCH /api/address-lists/:id` (déjà utilisé pour la description) élargi en handler générique `update` acceptant `description` et/ou `defaultZoom` indépendamment (chaque champ n'est mis à jour que s'il est fourni, testé explicitement par `curl` : modifier la description seule ne touche pas au zoom déjà enregistré, et réciproquement). Nouvelle colonne `address_lists.default_zoom` (nullable, `NULL` = zoom calculé automatiquement comme avant). Trois améliorations sur `AddressesMap.vue` :
1. **Zoom par défaut réglable par le créateur** — pas de champ numérique abstrait : le créateur zoome/dézoome librement avec les contrôles Leaflet natifs jusqu'à la vue voulue, puis un bouton "Enregistrer ce zoom par défaut" (nouveau, `AddressListDetailPage.vue`, visible seulement si `list.isOwner`) lit le zoom courant via `defineExpose({ getCurrentZoom })` sur le composant carte et le persiste.
2. **Survol d'une ligne de la liste = zoom fort sur l'adresse concernée** (`HOVER_ZOOM = 17`, contre 6-14 pour la vue d'ensemble), pas seulement un changement de couleur de marqueur comme avant — `map.setView(..., { animate: true })` vers l'adresse au survol, retour à la vue d'ensemble mémorisée (`overview`) à la fin du survol.
3. **Survol direct d'un marqueur sur la carte = tooltip avec le nom de l'adresse** au-dessus de l'icône (`marker.bindTooltip(...)`, natif Leaflet, indépendant du survol de ligne ci-dessus).

Icônes de marqueur en noir par défaut (retour précédent), rouge au survol (ligne de liste OU marqueur — les deux mécanismes de survol partagent la même logique de changement d'icône).

**Retour utilisateur, suite (Adresses de la communauté)** : titre de `ExploreAddressListCard.vue` (grille de listes) jamais tronqué (retrait de `text-truncate`, on laisse le titre passer à la ligne plutôt que couper avec "..."). Marqueurs de `AddressesMap.vue` en noir par défaut au lieu de gris. Le créateur d'une liste peut désormais modifier sa description (`PATCH /api/address-lists/:id`, owner-only via `canMutate`, nouvelle modale `ModalEditAddressListDescription.vue` accessible via une icône crayon à côté de la description dans `AddressListPanel.vue` — ou un texte "Ajouter une description" cliquable si elle est vide). Bug de lint réel attrapé en vérifiant : `AddressListPanel.vue` mutait `props.list.description` directement dans son callback `onUpdated` — `vue/no-mutating-props` l'interdit même pour une mutation de propriété imbriquée (pas seulement une réaffectation du prop lui-même). Corrigé en faisant remonter un événement `update-description` jusqu'à `AddressListDetailPage.vue`, seul endroit où `list` est un vrai `ref` (pas un prop) et peut donc être muté directement — même verifié par `curl` (édition refusée à un non-propriétaire, acceptée pour le créateur).

**Retour utilisateur, suite : onglets Explorer synchronisés à l'URL** — jusque-là, l'onglet actif d'Explorer n'était qu'un `ref` local : pas de lien partageable/bookmarkable vers un sous-menu précis, et précédent/suivant du navigateur ne naviguait pas entre onglets. Ajouté un query param `?tab=` synchronisé dans les deux sens (`watch(activeTab, ...)` pousse l'URL au changement d'onglet, `watch(() => route.query.tab, ...)` réagit à un lien direct ou à précédent/suivant). Piège évité : le guard global `router.beforeEach` (`router/index.ts`) affiche le loader plein écran sur **toute** navigation, y compris ce changement de query sur la même page — sans `loaderStore.hide()` explicite juste après le `router.push`, chaque clic d'onglet aurait déclenché un flash de chargement inutile (le contenu de l'onglet est déjà en mémoire, rien à recharger). Titre et sous-titre de la page (`pageTitle`/`pageSubtitle`) rendus dépendants de l'onglet actif au lieu d'un "Explorer" + phrase fixes — le titre reprend exactement le libellé déjà utilisé dans la sidebar, pour rester cohérent.

**Retour utilisateur, suite : confirmation avant de masquer un post** — icône changée de "œil barré" à une simple croix (`mdiClose`), et le clic ouvre désormais `ModalDeleteFeedPost.vue` (nouvelle modale partagée album/photo, même style que `ModalDeletePhoto.vue`) plutôt que d'agir immédiatement. Le wording "Supprimer" (repris de la demande utilisateur) reste volontairement affiché sur le bouton de confirmation, la description sous le titre clarifie que ce n'est pas une vraie suppression ("le contenu original n'est ni modifié ni supprimé").

**Retour utilisateur, suite : combinaison de tags** — recherche par un seul tag jugée insuffisante, passée à une recherche par **combinaison de tags (ET)** : une photo doit porter tous les tags demandés, pas juste un. Backend : `?tag=` devient `?tags=mer,montagne` (liste séparée par des virgules), matché en une seule comparaison via l'opérateur de containment jsonb (`p.tags::jsonb @> '["mer","montagne"]'::jsonb`) plutôt qu'un `EXISTS` par tag — viable uniquement parce que tous les tags sont déjà normalisés en minuscule à l'écriture (`ModalPhotoTags.vue`), sinon la comparaison stricte du containment aurait raté des variantes de casse. Frontend : le champ de recherche passe d'un simple texte à un `v-combobox` à puces (mêmes `delimiters` espace/virgule que `ModalPhotoTags.vue`, pour la cohérence de saisie) ; les puces de tags populaires sous le champ basculent désormais l'appartenance à la sélection au clic (ajout/retrait) plutôt que de remplacer toute la recherche.

---

## Risques transverses à garder en tête

1. **Phase 2 (ownership/visibilité)** — le retrofit le plus invasif, audit complet de tous les chemins de lecture existants requis.
2. **Migration du contenu de Martin** — mot de passe réel à définir (pas dérivable de l'ancien secret env), backfill atomique de `user_id`/`visibility` sur 4 tables.
3. **Infra messagerie temps réel** — polling retenu pour la v1, WebSocket documenté comme évolution si besoin de vraie instantanéité.
4. **Modération/abus** — surface ouverte par commentaires + messagerie, pas de signalement/blocage dans le périmètre actuel malgré l'inscription sur invitation.

## Fichiers critiques

- `backend/src/schema.sql` — toutes les nouvelles tables et `ALTER TABLE`
- `backend/src/server.ts` et `backend/src/routes/{voyages,addresses,lieux,pays,photos}.ts` — filtrage ownership/visibilité
- `backend/src/routes/auth.ts`, `backend/src/middleware/auth.ts` — refonte login/JWT, `requireAdmin`, `optionalAuth`
- `backend/src/migrateToPostgres.ts` — pattern de référence pour le script de migration Martin → `user #1`
- `src/stores/authStore.ts`, `src/router/index.ts` — restoreUser via `/api/auth/me`, guards `requiresAuth`/`requiresAdmin`
- `src/views/profilPage/ProfilPage.vue` — à scinder en `AdminDashboardPage` (admin) + `ProfilePage` (utilisateur)

## Comment on avance à partir d'ici

Ce document est une spec fonctionnelle + technique, pas encore un plan d'implémentation détaillé. Chaque phase devrait être reprise individuellement (nouveau `/plan` ou discussion dédiée) avant de coder, pour :

- affiner le détail des écrans (maquettes/wireframes si besoin),
- confirmer les derniers arbitrages produit encore ouverts (ex. contenu exact de la landing publique, wording des emails d'invitation si on en ajoute),
- découper la phase en tâches concrètes.

La Phase 1 est le point de départ logique : sans vraie table `users` et vraie inscription, aucune des phases suivantes n'a de sens.

---

## Retour utilisateur : migration photos adresses/lieux GitHub → R2 + réduction de la consommation Neon

> ✅ **Fait et testé** (type-check backend/frontend + `npm test` backend, migration réelle exécutée contre la prod : 1200/1200 photos migrées, 0 échec).

**Déclenchement** : discussion sur les coûts d'infra à l'approche d'une vingtaine d'utilisateurs (chacun peut uploader ses propres photos, quota `USER_STORAGE_QUOTA_MB` = 10 Go/utilisateur). Deux constats distincts ont mené à deux chantiers dans la même session :

**1. Stockage adresses/lieux** — jusqu'ici sur un repo GitHub public (`photo-map-assets`) servi via jsDelivr, hérité d'avant l'architecture multi-utilisateur. Problématique en soi (photos publiques sans notion de confidentialité, détournement de jsDelivr comme CDN photo, repo qui grossit avec l'historique Git) indépendamment des quotas.

- `backend/src/lib/storage.ts` : nouveau `uploadEntityPhotoToR2()` (même traitement que les photos de voyages — resize 1400px + WebP 82%) et `deleteR2Folder()` (liste + suppression batch par préfixe), remplacent `uploadFileToGitHub`/`deleteFileFromGitHub`/`deleteGithubFolder` dans `addresses.ts`, `lieux.ts` et `accountDeletion.ts`.
- **Bug corrigé au passage** : `lieuxRoutes.delete` ne nettoyait jamais le dossier de photos associé (contrairement à `addressesRoutes.delete`) — laissé tel quel aurait créé des orphelins R2 après la migration. Ajouté par cohérence.
- Script `backend/src/migrateAddressLieuxPhotosToR2.ts` (`npm run migrate:addresses-lieux-r2`, idempotent) : télécharge chaque photo encore sur jsDelivr, la recompresse, l'uploade sur R2, met à jour la ligne DB. Ne supprime PAS les fichiers GitHub (étape de nettoyage volontairement séparée, pas encore faite).
- Avant de migrer, vérifié par un script ponctuel qu'aucun fichier du repo n'était orphelin (les 1200 fichiers présents correspondaient exactement aux 1200 URLs référencées en DB) — pas de nettoyage à faire avant migration.
- **Reste à faire, hors périmètre de cette session** : supprimer les fichiers du repo GitHub une fois la migration vérifiée en prod (confirmation explicite requise avant toute suppression).

**2. Sur-fetching Neon** — deux endpoints ramenaient bien plus de données que nécessaire à chaque appel, contribuant au compute/network transfer (métrique la plus tendue du plan gratuit Neon avec la charge d'usage projetée) :

- `GET /api/photos/all` (`voyagesRoutes.loadPhotosFromAllFolders`) : `useGetHomePagePhotos` récupérait TOUTE la photothèque visible puis filtrait `isDisplayedOnHomePage` côté client — alors que seule une poignée de photos est épinglée en accueil. Nouveau paramètre `onHomePage=true` qui ajoute le filtre en SQL ; `photosService.loadPhotosFromAllFolders()` et le composable mis à jour en conséquence. `PhotoGlobeCesium.vue` (qui a réellement besoin de tout le profil) n'est pas affecté, le paramètre reste optionnel.
- `GET /api/addresses` (`addressesRoutes.getAll`) : la requête des photos liées (`linkedVoyagePhotos`) tournait sur toute la table `photos` sans filtre, indépendamment des adresses réellement renvoyées — grossit avec l'activité de TOUS les utilisateurs à chaque appel. Scopée à `linked_address_id = ANY($1)` sur les ids des adresses du résultat courant, et sautée entièrement si la liste est vide.

**Tests** : pas d'infra de test backend avant cette session — ajout de `vitest` (`npm test` / `npm run test:watch`, config `backend/vitest.config.ts`, environnement `node`). Couverture ajoutée : `storage.test.ts` (resize/format/URL des uploads R2, garde de `deleteR2ObjectByUrl` contre les URLs externes, `deleteR2Folder`), `voyages.loadPhotosFromAllFolders.test.ts` (présence/absence du filtre `onHomePage`), `addresses.getAll.test.ts` (scoping de la requête photos liées, requête sautée si aucune adresse).

---

## Nouvelle fonctionnalité : planificateur de voyage ("Planifier un voyage", inspiré de Wanderlog)

> ⚠️ **Implémenté (backend + frontend), vérifié par smoke-test API (curl, cycle complet create/read/update/delete + calcul de budget) et type-check/lint — PAS ENCORE testé visuellement dans le navigateur** (session sans outil de navigateur disponible). À ouvrir et cliquer soi-même avant de considérer la Phase 1 terminée, en particulier : le drag-and-drop des blocs/notes/lieux (`vuedraggable`), le tuto live (`GuidedTour.vue`) et le rendu de la carte (`TripPlanMap.vue`, première utilisation de `L.polyline` dans l'app).

**Déclenchement** : demande explicite d'une toute nouvelle page — écran séparé en deux (carte à droite avec points reliés, colonne de blocs de lieux ordonnables à gauche), avec dates, notes libres entre blocs, lieux recommandés, invitation de collaborateurs, budgétisation par dépense avec répartition par participant (y compris des participants sans compte), et un tuto en surbrillance ("spotlight") à la création d'un plan. L'utilisateur a dit "pars sur tout d'un coup" (les 5 phases discutées) plutôt que de scoper une Phase 1 minimale, en autorisant les arbitrages autonomes ("si tu as des questions... fais comme tu veux et on ajustera plus tard") — session solo de ~30 min.

**Modèle de données** (4 nouvelles tables, cf. `backend/src/server.ts`/`schema.sql`) :
- `trip_plans` (propriétaire, titre, destination, dates)
- `trip_participants` (`user_id` NULLABLE — un participant SANS compte est une simple étiquette de répartition budgétaire, "il existe mais n'a pas accès", demande explicite ; `role` owner/collaborator/participant)
- `trip_items` — liste ORDONNÉE (`position`) de blocs (`type='block'`, une ville/un lieu) ou de notes libres (`type='note'`, ex. "réserver le train Trenitalia") ; **un item porte directement son propre montant/devise/`payer_participant_ids`** plutôt qu'une table de dépenses séparée — un item EST la dépense (une nuit d'hôtel au niveau du bloc, un billet de train en note)
- `trip_places` — les lieux d'un bloc, référençant optionnellement une adresse existante (`address_id`, hérite sa photo) ou un point ajouté à la volée depuis la recherche géocodée ; mêmes colonnes budget qu'un item

**Décisions produit prises pendant le build** (pas de validation utilisateur possible, session solo) :
1. **Lieux recommandés = données déjà dans l'app, pas d'API externe payante** — mes propres adresses + celles des listes communautaires dont le nom de ville correspond (`ILIKE`), jamais Google Places/Foursquare. Peut être vide sur une ville sans aucune adresse existante en base (limite assumée, cf. discussion produit).
2. **Réordonnancement = uniquement par glisser-déposer** (`vuedraggable`, déjà utilisé pour l'ordre des photos d'un album) — pas de bouton "insérer avant/après tel bloc" séparé ; le backend expose bien `afterItemId` à la création pour une évolution future, mais le frontend ajoute toujours en fin de liste puis laisse glisser à la position voulue.
3. **Budget mono-devise en v1** — chaque dépense a un champ `currency` affiché, mais le total/la répartition additionnent les montants tels quels sans conversion (pas de taux de change). Répartition égale entre les participants assignés à chaque dépense (défaut = tout le monde), pas de montants custom par personne.
4. **Droits d'édition binaires** — un participant AVEC compte peut tout éditer (blocs/lieux/notes/dates), comme le créateur ; seul le créateur gère la liste des participants (inviter/retirer) et peut supprimer le plan entier. Pas de rôle "lecture seule" en v1.
5. **Notes sans champ date dédié** — la date éventuelle ("le 8 octobre") reste dans le texte libre de la note plutôt qu'un champ structuré, pour rester simple (seuls les blocs ont un vrai champ dates, en plage).
6. **Tuto live = nouveau composant générique** `src/components/app/GuidedTour.vue` (spotlight par `box-shadow` géant + tooltip positionné dynamiquement sur un vrai élément DOM via `data-tour="..."`, `1 sur N` + "Conseil suivant"/"Passer") — différent du système de tutoriel existant (bouton d'aide → modal statique, `HelpButton.vue`). Déclenché une fois, juste après la création d'un plan (`?tour=1` dans l'URL), 5 étapes : recherche de lieu, ajouter un bloc, ajouter une note, participants, budget. Réutilisable pour d'autres pages si ça plaît.

**Fichiers principaux** :
- Backend : `backend/src/routes/tripPlans.ts` (nouveau, ~20 handlers), wiring dans `server.ts` (import + 16 routes `/api/trip-plans...`, toutes `verifyToken` — pas de notion de plan public)
- Frontend : `src/views/tripPlansPage/` (nouveau dossier — 2 pages, 8 composants, interfaces), `src/composables/tripPlans/` (`useTripPlansList`, `useTripPlanDetail` — ce dernier recharge le plan entier après chaque mutation plutôt que du patch d'état local, le budget devant de toute façon être recalculé serveur à chaque changement), `src/services/tripPlansService.ts`, `src/router/RouteName.ts` + `src/router/index.ts` (routes `/plans` et `/plans/:id`)

**Reste à faire avant de considérer ça fini** : test visuel complet dans le navigateur (drag-and-drop, tuto, carte), retour utilisateur sur les 6 arbitrages ci-dessus, éventuellement Phase 2+ (montants custom par personne, rôle lecture-seule, notification aux participants invités).

### Retours utilisateur après premier usage réel

> ✅ Fait et vérifié (type-check/lint + smoke-test API curl : type d'adresse persisté et retourné, budget groupé par devise sans mélange, participant sans compte relié à un compte réel). Pas de nouveau test visuel navigateur (toujours pas d'outil disponible dans cette session).

1. **Placeholders invisibles tant que le champ n'est pas focus** — `BaseInputTextFields.vue` rend TOUJOURS un slot `#label` (même vide), ce qui active le comportement Vuetify "placeholder masqué tant que le label n'a pas flotté" même sans texte de label réel. Ajouté `persistent-placeholder` sur chaque champ de cette page qui n'a qu'un placeholder (pas de vrai label) — notes, montants, participants. Composant partagé non modifié globalement (beaucoup d'usages existants combinent délibérément label + placeholder-au-focus, `persistent-placeholder` global aurait fait doublon visuel).
2. **Bouton "+" des lieux recommandés peu visible** — passé de `variant="tonal"` à `elevated` + fond `rgba(255,255,255,0.85)` explicite en CSS, pour rester lisible par-dessus n'importe quelle photo.
3. **Inviter un collaborateur = liste de mes abonnés, filtrée à la saisie** — `ModalManageParticipants.vue` charge `usersService.getFollowers(monUsername)` (déjà utilisé par `ModalFollowList.vue`) et l'affiche dans un `v-autocomplete` (filtre natif Vuetify sur le texte tapé), plutôt qu'un champ texte libre. Restriction uniquement côté UX/frontend — le backend (`resolveUserIdByUsername`) accepte toujours n'importe quel username valide, cohérent avec le comportement déjà permissif d'`addParticipant`.
4. **Associer un compte à un participant "sans compte" a posteriori** — nouvel endpoint `PATCH /api/trip-plans/:id/participants/:participantId/link` (`linkParticipant` dans `tripPlans.ts`), réservé au propriétaire, refuse si le participant a déjà un compte ou si le compte visé participe déjà. Passe le participant en `role='collaborator'` sans perdre son `displayName` d'origine. UI : petit bouton "associer" par participant sans compte dans `ModalManageParticipants.vue`, réutilisant le même autocomplete abonnés.
5. **Changer la devise d'une dépense** — la colonne `currency` existait déjà côté DB/API (jamais exposée en UI) ; ajouté un `v-select` (EUR/USD/GBP/CHF/JPY/CAD, `TRIP_CURRENCY_OPTIONS`) à côté de chaque champ montant (bloc/note/lieu). Le budget total mono-devise est devenu **groupé par devise** (`ITripBudget.byCurrency[]` au lieu d'un total unique) — une dépense EUR et une dépense USD ne sont jamais additionnées, chacune garde son propre total + sa propre répartition par participant, honnête en l'absence de taux de change.
6. **Type d'adresse affiché sur la carte et sur la card, avec icônes/couleurs** — nouvelle colonne `trip_places."typeOfAdress"` (même format JSON que sur `addresses`/`GeocodeResult`), remplie soit depuis l'adresse liée (lieu recommandé), soit devinée depuis la catégorie OSM (recherche géocodée, déjà fait par `geocode.ts`). `TripPlanMap.vue` : les marqueurs numérotés génériques sont remplacés par l'icône/couleur du type (réutilise `adresseTypeConfig.ts`, jusque-là seulement utilisé pour des chips/légendes, jamais pour un marqueur Leaflet nulle part dans l'app — première utilisation de ce genre). `TripPlaceRow.vue` : chips type avec icône+couleur (au lieu du texte brut utilisé sur `AdresseCardSidebar.vue`).

### Retours utilisateur après second usage réel

> ✅ Fait et vérifié (type-check/lint + smoke-tests API curl : filtre "Ville/Village" sur les recommandations vérifié avec de vraies adresses de test). Toujours pas de test visuel navigateur possible dans cette session — l'utilisateur a testé en direct pendant qu'on y travaillait (le proxy Vite a montré des requêtes réelles vers `/api/trip-plans/3` pendant le redémarrage backend).

1. **Survol d'un lieu sur la carte = nom + note** — `TripPlanMap.vue` : `bindTooltip` (affiché au survol, pas au clic comme l'ancien `bindPopup`) avec le nom en gras et la note en dessous si renseignée. Contenu échappé (`escapeHtml`) avant injection dans le HTML du tooltip — une note vient d'une saisie utilisateur, potentiellement lue par un collaborateur du plan.
2. **Note d'un lieu illisible sans scroller** — remplacé le champ note (une ligne) par `BaseInputTextarea` avec `:max-length="150"` et `:max-lines="3"` (composant déjà existant, déjà utilisé pour les commentaires/résumés d'album avec la même mécanique de troncature automatique à la saisie) — ce qui est tapé tient TOUJOURS dans les 3 lignes affichées, jamais besoin de scroller. Appliqué aux notes de lieu, de bloc et de note libre pour rester cohérent.
3. **Libellé du champ budget qui disparaît une fois rempli** — le champ montant utilisait un `placeholder` (qui s'efface dès qu'une valeur est saisie), pas un vrai `label` Vuetify (qui reste affiché même rempli). Remplacé `placeholder="Budget..."` par `label="Budget"` (ou "Coût"/"Budget du bloc" selon le contexte) sur les 3 champs montant (lieu/bloc/note).
4. **Lieux recommandés : exclure les "Ville/Village"** — n'a pas de sens de recommander "à visiter" l'entrée qui représente la ville elle-même (souvent retrouvée par le `ILIKE` sur le nom de la ville recherchée). Filtre ajouté aux deux requêtes de `recommendedPlaces` (mes adresses + listes communautaires) : `NOT ("typeOfAdress"::jsonb ? 'Ville/Village')`.
5. **Passage en mode lecture seule + édition explicite (le plus gros changement)** — jusque-là, TOUS les champs (titre, dates, note, budget) enregistraient au fil de l'eau (`@blur`/`@update:model-value`), ce qui faisait une requête PATCH à chaque petite modification et ne laissait aucune chance d'annuler une saisie en cours. Refonte des 3 composants (`TripBlockCard.vue`, `TripPlaceRow.vue`, `TripNoteCard.vue`) selon le même patron :
   - État `isEditing` (faux par défaut) : en lecture, affichage en texte simple (`BaseTypography`) + un bouton crayon (`mdiPencil`, visible seulement si `canEdit`) à côté du bouton supprimer existant.
   - Au clic sur le crayon, les champs de saisie apparaissent, pré-remplis dans des refs "brouillon" séparées de l'état réel (jamais écrasées par un rechargement du plan pendant l'édition — le `watch` qui resynchronise les brouillons est désactivé tant que `isEditing` est vrai).
   - "Annuler" repasse en lecture sans rien envoyer au serveur. "Valider" envoie UNE SEULE requête avec tous les champs du brouillon, puis repasse en lecture.
   - La recherche/l'ajout de lieux et les lieux recommandés (dans `TripBlockCard.vue`) restent toujours visibles, indépendants de ce mode — ce sont des actions ponctuelles, pas des champs ambiants à valider.

### Retours utilisateur après troisième usage réel

> ✅ Fait et vérifié (type-check/lint + smoke-tests API curl : clamp du montant négatif confirmé sur un vrai plan). Toujours pas de test visuel navigateur possible dans cette session.

1. **Suppression du tracé entre les points** — `TripPlanMap.vue` : `L.polyline` retiré, ne restent que les marqueurs (demande explicite, revient sur le tracé ajouté precedemment).
2. **Pas de budget négatif** — `min="0"` sur les 3 champs montant (lieu/bloc/note) + clamp `Math.max(0, ...)` à la fois côté frontend (au moment de "Valider") ET côté backend (`updateItem`/`updatePlace`, filet de sécurité si l'appel API est fait autrement que par cette UI).
3. **Couleur des marqueurs = moment du voyage, pas le type** — changement de logique par rapport à la demande précédente ("icônes/couleurs comme sur la carte adresses") : la couleur code maintenant la position dans l'itinéraire (vert au premier lieu, rouge au dernier, dégradé continu entre les deux), la FORME de l'icône reste celle du type (`adresseTypeConfig.ts`) — l'icône dit CE QUE c'est, la couleur dit QUAND dans le séjour. Interpolation en teinte HSL (130° vert → 0° rouge) plutôt qu'un dégradé RGB brut, qui traverserait un brun/olive terne au milieu au lieu de passer par le jaune/orange.
4. **Clic sur un lieu = zoom sur la carte** — `TripPlanMap.vue` expose une méthode `focusOn(lat, lng)` (`map.flyTo`, sans reconstruire toute la carte) ; clic sur le nom d'un lieu dans `TripPlaceRow.vue` (hors mode édition) émet `focus`, remonté via `TripBlockCard.vue` jusqu'à `TripPlanDetailPage.vue` qui appelle `mapRef.focusOn(...)` sur une ref template vers `TripPlanMap`.

**Question posée en cours de session (pas un changement de code) : comment fonctionne le lien entre un nouveau bloc (ex: "Florence") et ses lieux recommandés ?**
Le rapprochement se fait uniquement par correspondance de TEXTE sur le titre du bloc (`recommendedPlaces` dans `tripPlans.ts`) : le titre du bloc ("Florence") est comparé en `ILIKE '%Florence%'` contre `city`, `locationName` et `title` de chaque adresse — parmi (a) mes propres adresses enregistrées et (b) celles des listes communautaires. Aucun lien géographique (rayon/coordonnées) n'entre en jeu, seulement le texte. Concrètement : si aucune adresse existante (la mienne ou dans une liste communautaire) n'a "Florence" quelque part dans sa ville/son lieu/son titre, la liste "Lieux recommandés" reste vide pour ce bloc — ce n'est pas un moteur de découverte externe (pas d'appel à une API de lieux), juste une mise en avant de contenu déjà présent dans l'app (cf. arbitrage produit du tout début : gratuit, valorise l'existant, mais vide pour une ville sans aucune adresse déjà saisie par quelqu'un).

## Retour utilisateur : refonte de la carte des adresses (`/u/:username/adresses`)

> ✅ **Fait et vérifié** (type-check/lint/prettier + test visuel Playwright sur le serveur dev local, compte admin : desktop clair/sombre, mobile, filtres combinés, clic sur pastille). Non poussé/déployé.

Demande : sidebar de filtres plus moderne avec les logos avant le nom de chaque filtre ; carte "style Airbnb" avec clusters et, sur chaque adresse, l'icône + les 10 premières lettres du nom (`...` au-delà) ; carte noir et blanc ; "si t'as des idées go".

**Carte (`AdressesPage.vue`)**
- **Clusters** : nouvelle dépendance `leaflet.markercluster` (+ `@types/leaflet.markercluster`). Bulles rondes sombres avec le nombre d'adresses, taille selon le nombre (36/42/50px). Clic = zoom sur le groupe, spiderfy au zoom max.
- **Pastilles "à la Airbnb"** (`buildAdresseIcon`) : pilule blanche (pastille ronde à la couleur du type + son icône, puis le titre tronqué à 10 caractères + `...`), avec une pointe qui tombe sur les coordonnées exactes. Le titre complet reste en infobulle native (`title`). Le titre est **échappé** avant injection dans le HTML du `divIcon` : l'ancien popup au survol injectait `adresse.title` brut, ce qui permettait une injection HTML via le titre d'une adresse appartenant à un autre compte. Le popup au survol est supprimé, devenu redondant avec le libellé.
- **Idées ajoutées** : la pastille de l'adresse ouverte dans la fiche passe en inversé (fond sombre), comme le prix sélectionné sur Airbnb. Les adresses "top" (`isTopAddress`) ont une petite étoile dorée. La carte se cadre au chargement sur l'ensemble des adresses (`fitBounds`, en tenant compte des 300px du panneau de filtres desktop), au lieu de la vue fixe centrée sur la France. Le bouton "recentrer" refait ce cadrage.
- **Noir et blanc** : tuiles OSM classiques passées en niveaux de gris en CSS (`grayscale`), **inversées en thème sombre** (fond quasi noir, très lisible avec les pastilles). Écartés : CARTO Positron/Dark Matter et Stadia Toner, qui exigent désormais une clé API (constaté en test : les tuiles CARTO affichent « API KEY REQUIRED »).
- Contrôles : recentrer/localiser deviennent des boutons ronds blancs élevés, le zoom Leaflet est restylé (carte arrondie) et déplacé en haut à droite sous ces boutons (en haut à gauche, il était caché sous le panneau de filtres desktop). Masqué sur mobile (pinch). `minZoom: 2` évite le gris hors du monde sur mobile.
- Technique : `mapInstance` passe en `shallowRef`, et le cluster et les marqueurs ne sont plus réactifs (markercluster compare les instances par identité, ce que les proxys Vue cassent). On supprime le hack qui effaçait puis recréait tous les marqueurs à chaque `zoomstart`/`zoomend`, incompatible avec les clusters.

**Sidebar de filtres (`AdressesSideFilter.vue`)**, refaite en chips :
- En-tête : « Filtres », compteur « X adresses sur Y » (nouvelle prop optionnelle `resultCount`, passée en desktop et via `sidebarProps` sur mobile) et un bouton « Effacer (n) » global. Le titre est masqué sur mobile, où le tiroir `AppSidebar` l'affiche déjà.
- Recherche par titre : champ arrondi avec loupe, effaçable.
- Types : chips **icône d'abord**, icône à la couleur du type. Une fois sélectionnée, la chip est remplie de cette couleur. Points forts : icônes ajoutées (Terrasse `mdiTableChair`, Point de vue `mdiBinoculars`, Rooftop `mdiHomeRoof`, Décoration `mdiSofaOutline`, Piscine `mdiPool`, Culture `mdiDramaMasks`).
- Notes minimales : les 10 cases deviennent des paliers « Toutes / 7+ / 8+ / 9+ » (5+ et 6+ retirés à la demande de l’utilisateur après une première version).
- Un « Effacer » par section active. Typo locale plutôt que `BaseTypography`, qui force une couleur inline `black900` cassant le thème sombre. `BaseInputCheckboxes`, partagé ailleurs, n'est pas touché.

### Retour suivant : visionneuse des photos d'une adresse

> ✅ Fait et vérifié (capture Playwright desktop, adresse « Mont Faron », 2 photos).

- `AdressePhotoViewerDialog.vue` (ouverte au clic sur une photo dans la fiche `AdresseCardSidebar`), jugée « dégueulasse » : grosse bordure verte (cadre `primary` de 12px), fond trop clair (le `scrim` Vuetify 4 ne rendait pas l'opacité demandée), photo limitée à 80vw et flèches quasi invisibles.
- Refaite façon lightbox : fond noir à 94 % posé par le composant lui-même (`:scrim="false"`), photo jusqu'à `100vw - 160px` × `100dvh - 120px` aux coins arrondis, boutons fermer/précédent/suivant ronds, translucides et floutés, compteur « 1 / N » en haut à gauche, bande de vignettes cliquables en bas quand il y a plusieurs photos. Un clic sur le fond ferme, comme Échap. Sur mobile, la photo est en pleine largeur, les flèches sont masquées et on navigue par swipe (déjà en place).

## Nouvelle fonctionnalité : page « Finances » dans l'admin (`/admin/finances`)

> ✅ **Fait et vérifié** : type-check, lint, 7 tests unitaires du parseur CSV, et un test E2E Playwright sur le serveur dev. Ce test importe un faux relevé BNP en Windows-1252 (ligne « compte » + en-tête), crée deux sections, glisse des lignes dessus une par une et via multi-sélection + « Classer dans… », ouvre le détail d'une section, ajoute un revenu à la main, puis vérifie le donut en clair et en sombre. Les données de test sont supprimées ensuite de la base (0 ligne, 0 section restantes). Rien n'est poussé ni déployé.

Demande : une page admin sans rapport avec le reste de l'app pour importer ses relevés de compte, classer ses dépenses dans un tableau mensuel (avec ajout de dépenses/revenus à la main), créer des sections (ex. « Vacances Espagne ») dans lesquelles glisser des lignes du tableau principal avec leur total, et afficher un graphique rond du % de dépenses par section. Choix tranchés avec l'utilisateur : CSV, BNP, stockage dans la base Neon.

**Backend** : `routes/finance.ts`, toutes les routes en `requireAdmin` et scopées par `user_id`. Deux tables créées dans `initDb()` : `finance_sections` et `finance_transactions`, avec une contrainte `UNIQUE (user_id, import_hash)`. L'import est envoyé déjà parsé par le client et passe en une transaction, avec `ON CONFLICT DO NOTHING` : réimporter un relevé, ou un relevé qui chevauche le précédent, n'ajoute que les nouvelles lignes. L'API renvoie le nombre de lignes insérées et de doublons ignorés. Supprimer une section repasse ses lignes en « non classé » (`ON DELETE SET NULL`), elles ne disparaissent pas.

**Parseur CSV** (`adminFinancesPage/helpers/parseBankCsv.ts`, testé) : calé sur BNP mais tolérant, car BNP a connu plusieurs formats d'export.
- Encodage : UTF-8 strict, sinon repli sur Windows-1252.
- Séparateur `;`, `,` ou tabulation, détecté automatiquement.
- Les lignes sans date sont écartées, comme la ligne « compte » en tête du fichier.
- Colonnes : détectées par l'en-tête s'il existe. « Date opération » passe avant « Date valeur ». Pour le libellé, on garde la colonne au contenu le plus long, par exemple « Libellé opération » plutôt que « Libellé court ». Le montant vient soit d'une colonne unique signée, soit d'une paire débit/crédit, et le débit est forcé en négatif. Sans en-tête, les colonnes sont devinées par leur contenu.
- Montants au format français : `1 234,56`, `1.234,56`, `€`.
- Hash de dédoublonnage : `date|libellé|montant|rang d'occurrence`. Deux cafés identiques le même jour restent ainsi deux lignes, sans être dupliqués à la réimportation.
- Le dialogue d'import affiche un aperçu (nombre de lignes, période, totaux) et permet de corriger les colonnes à la main si la détection se trompe.

**Page** (`AdminFinancesPage.vue` + composable `useFinance.ts`), accessible via un bouton « Finances » dans l'en-tête du dashboard admin :
- Sélecteur de période (mois précédent/suivant, liste des mois ayant des opérations, « Toutes les périodes »). Par défaut : le mois de la dernière opération. Trois tuiles : Dépenses, Revenus, Solde.
- Tableau principal : recherche, filtre « Non classées », pagination par 50, une pastille de section par ligne (menu pour reclasser), modification et suppression de ligne, multi-sélection avec « Classer dans… ».
- Glisser-déposer HTML5 : on glisse une ligne, ou toute la sélection, sur la carte d'une section. Pendant le glisser, toutes les cartes passent en pointillés et la carte survolée est surlignée. Le classement est optimiste, avec retour arrière si l'API échoue. La carte « Non classé » sert aussi de cible pour déclasser.
- Sections : totaux toutes périodes confondues (dépenses, nombre de lignes, revenus éventuels). Un clic ouvre le détail : lignes, dépenses, remboursements, coût net, renommer, supprimer, retirer une ligne.
- Donut SVG fait maison (pas de dépendance) : il montre la part de chaque section dans les dépenses, avec un bascule Tout/Période. La légende sert de vue tableau (nom, %, montant), et le survol met une part en avant et affiche son détail au centre. Palette catégorielle à 8 teintes validée pour le daltonisme en clair et en sombre (script de la skill dataviz). Chaque couleur suit la section via son rang de création, jamais son rang de tri. Au-delà de 8 sections, les suivantes sont regroupées dans « Autres », et « Non classé » est en gris.
- Typo locale (`finance.css`) : `typography.scss` force `text-body-2` à 12px, et la typo Vuetify 4 rend `text-caption` plus grand que le corps de texte.

### Retour suivant : le relevé BNP réel est un .xls, pas un CSV

> ✅ Fait et vérifié avec le fichier réel fourni par l'utilisateur, en aperçu seulement, rien d'importé en base : 92 opérations détectées sur 95 lignes (la ligne « compte », la ligne vide et l'en-tête sont écartées), période du 01/09 au 30/09, colonnes reconnues automatiquement (Date operation / Libelle operation / Montant operation en euro), aucune entité HTML restante. 8 tests unitaires du parseur passent.

- Constat : l'export « Excel » de BNP est un vrai classeur binaire (format BIFF `.xls`, signature `D0 CF 11 E0`), illisible comme du texte, d'où « ça ne détecte rien ». Structure : ligne « Compte de chèques… », ligne vide, en-tête **sans accents** (`Date operation`, `Libelle court`, `Type operation`, `Libelle operation`, `Montant operation en euro`), puis des dates Excel typées et des montants numériques. Le texte contient des entités HTML brutes (`ch&egrave;ques`, `&amp;`).
- Lecture via SheetJS (`xlsx` 0.20.3, installé depuis le CDN officiel `cdn.sheetjs.com` : la version npm 0.18.5 est abandonnée et a des failles connues). Le module est chargé à la demande (`import()`), seulement à l'import d'un fichier Excel. Code : `helpers/parseBankSpreadsheet.ts`.
- Parseur refactoré : `parseBankRows(rows)` est commun au CSV et à l'Excel, et `parseBankCsv` le réutilise. Les entités HTML sont décodées dans toutes les cellules. Les dates Excel arrivent à minuit heure locale : elles sont converties avec un décalage de 12h pour qu'un changement d'heure ne fasse jamais basculer sur la veille.
- Le dialogue d'import accepte `.xls`, `.xlsx` et `.csv`.

### Retour suivant : libellés d'opération coupés

> ✅ Fait et vérifié (capture de l'aperçu d'import avec un faux relevé aux libellés de plus de 150 caractères).

- Les libellés BNP détaillés (`Libelle operation`) dépassent souvent 100 caractères. Ils étaient tronqués avec « … » dans le tableau principal, le détail de section et l'aperçu d'import. Ils passent maintenant sur plusieurs lignes (`overflow-wrap: anywhere`). Dans le tableau principal, la colonne garde l'astuce `max-width: 0` + `width: 100%` : elle prend la place restante sans élargir le tableau.
- Le sous-titre du dialogue d'import, lui aussi coupé, passe à la ligne (`text-wrap`).

### Retour suivant : commentaire sur chaque opération

- Nouvelle colonne `finance_transactions.comment` (TEXT, ajoutée par `ALTER TABLE … ADD COLUMN IF NOT EXISTS` dans `initDb()`). L'API la renvoie toujours sous forme de chaîne (`''` si vide), l'accepte à la création et en `PATCH`, la tronque à 1000 caractères, et stocke NULL si elle est vide.
- Tableau principal : bouton bulle dans la colonne d'actions, en couleur quand un commentaire existe. Il ouvre un petit éditeur (Entrée pour valider, Échap ou clic à côté pour annuler, « Effacer » pour supprimer). Le commentaire s'affiche en italique sous le libellé, et la recherche porte aussi sur les commentaires.
- Le commentaire est aussi éditable dans le dialogue Ajouter/Modifier une ligne, et visible dans le détail d'une section.

### Retour suivant : réordonner les sections + les regrouper en « super sections »

> ✅ Fait et vérifié (Playwright, sur les vraies données de l'utilisateur : 14 sections, 1 groupe). Une section de test glissée par sa poignée dans un groupe de test est bien enregistrée dans ce groupe. Une ligne de test glissée sur une section est toujours bien classée. Données de test supprimées ensuite (0 restante) et agencement d'origine restauré à l'identique (ordre et groupe de chaque section, vérifiés).
>
> **Deux bugs trouvés après le premier retour (« rien d'affiché » dans Sections)** :
> 1. `FinanceSectionsPanel.vue` n'importait pas ses deux nouveaux sous-composants (`FinanceSectionCard`, `FinanceInlineCreate`). Vue les rendait comme des balises inconnues, donc un panneau vide. `vue-tsc` ne signale pas un composant non résolu dans un template : seul l'avertissement Vue au runtime le montrait.
> 2. Le glisser des sections plantait (« Cannot read properties of null (reading 'element') »). `FinanceSectionCard` avait un commentaire HTML avant sa `<div>` racine, que Vue traite en dev comme un fragment (commentaire + div). vuedraggable attachait alors son contexte au mauvais nœud et ne retrouvait plus l'élément glissé. Le commentaire a été sorti du `<template>`, et un pseudo-élément CSS remplace le texte d'aide des listes vides (évite aussi le slot `#footer` + `v-if`).

- **Modèle** : nouvelle table `finance_groups` (« super section » : `name`, `color_index`, `position`). `finance_sections` gagne `position` (ordre manuel) et `group_id` (`ON DELETE SET NULL` : supprimer un groupe garde ses sections, qui passent « sans groupe »). Un groupe ne porte pas d'opérations directement : ses totaux sont la somme de ses sections.
- **API** : CRUD `/api/admin/finance/groups` et `PUT /api/admin/finance/layout`. Ce dernier enregistre en une seule transaction l'agencement complet après chaque glisser-déposer : l'ordre des groupes et la liste à plat des sections avec leur groupe, la position de chaque section étant son rang dans cette liste. Les mises à jour sont scopées par `user_id`, et un `groupId` qui n'appartient pas à l'utilisateur est refusé.
- **Panneau Sections** (`FinanceSectionsPanel.vue`, découpé en `FinanceSectionCard.vue` et `FinanceInlineCreate.vue`) :
  - Des blocs de groupe, avec poignée de déplacement, repli/dépli, total des dépenses et nombre de sections, et un menu renommer/supprimer.
  - À l'intérieur de chaque groupe, la liste de ses sections. Ensuite la liste « Sans groupe », puis « Non classé » (non déplaçable).
  - Boutons « Nouvelle section » et « Nouveau groupe ».
  - Les sections se déplacent par leur poignée ⋮, dans un groupe ou d'un groupe à l'autre. Les groupes se réordonnent par leur poignée. Un groupe vide garde une zone de dépôt en pointillés.
- **Cohabitation des deux glisser-déposer** : `vuedraggable` est en `force-fallback` (événements souris, pas le glisser-déposer natif HTML5). Ça évite le conflit avec le dépôt natif des lignes du tableau sur les cartes de section, qui fonctionne comme avant.
- **Enregistrement optimiste** : l'ordre s'applique tout de suite à l'écran. Si l'API échoue, les sections et groupes sont rechargés.
- **Donut** : bascule « Sections / Groupes », visible dès qu'un groupe existe. Chaque groupe a sa propre couleur (même palette, rang de création). Les sections sans groupe forment une part « Sans groupe ».

### Retour suivant : choisir la couleur de chaque section (et groupe)

> ⏳ Code écrit, type-check et lint OK. Sélecteur vérifié dans le navigateur : il s'ouvre au clic sur la pastille avec les 8 couleurs et la couleur actuelle cochée, sans ouvrir le détail de la section. L'enregistrement attend la relance du backend (l'ancien répond 400 « Invalid name » à un PATCH sans nom, constaté).

- `color_index` devient modifiable. `PATCH /sections/:id` et `PATCH /groups/:id` acceptent `name` et/ou `colorIndex` (entier de 0 à 7, validé côté serveur). Le choix est limité aux 8 teintes de la palette validée, pas de couleur libre, à la demande de l'utilisateur (« entre ceux déjà possibles »). Deux sections peuvent avoir la même couleur : c'est le choix de l'utilisateur.
- Nouveau composant `FinanceColorPicker.vue` (menu de 8 pastilles, celle en cours cochée). On l'ouvre en cliquant sur l'avatar coloré d'une carte de section (le clic n'ouvre pas le détail : `@click.stop`), sur l'avatar dans le détail d'une section, ou sur la pastille d'un groupe.
- Effet de bord utile : les sections créées au-delà de la 8e (affichées en gris et réunies dans « Autres » du donut) peuvent maintenant recevoir une vraie couleur, et sortent alors de « Autres ».

### Retour suivant : réorganisation de la page Finances

> ✅ Fait et vérifié (captures desktop 1440px et mobile 390px sur les vraies données, montants floutés sur les captures).

- Ordre de haut en bas : tuiles Dépenses/Revenus/Solde, puis **graphique « Répartition des dépenses » dans sa propre rangée, centré horizontalement** (`v-row justify="center"`, carte limitée à `lg=10`/`xl=8`, titre et filtres centrés), puis la rangée tableau principal (8/12) + colonne Sections (4/12).
- Colonne Sections sur toute la longueur : le `max-height: 560px` + défilement interne est supprimé, et la carte remplit la hauteur de sa colonne (`h-100`).
- `FinanceDonutChart` gagne une prop `horizontal` : donut à gauche et légende à droite (largeur max 460px), l'ensemble centré. Sur mobile, le donut et la légende sont empilés.
- Le commentaire de tête de `FinanceDonutChart.vue` est sorti du `<template>` (même piège de fragment que pour `FinanceSectionCard`).

### Retour suivant : totaux nets des sections et des groupes

> ✅ Fait et vérifié (Playwright : section de test avec −100 € et +30 €, placée dans un groupe de test. La carte affiche « −70,00 € net » avec le détail « −100,00 € / +30,00 € », et le groupe « −70,00 € ». Données de test supprimées et agencement d'origine restauré, vérifiés.)

- **Carte de section** : le total affiché est maintenant le **net** (revenus et remboursements de la section déduits des dépenses), avec le libellé « net » quand la section a des revenus, sinon « dépensés ». Le sous-titre détaille « dépenses / revenus ». Un net positif (section remboursée au-delà de ses dépenses) s'affiche en vert avec un « + ».
- **Groupe** : le total est la somme des nets de ses sections, en vert s'il est positif.
- **« Non classé »** garde ses seules dépenses. Ses revenus (salaire…) n'ont rien à voir avec les dépenses non classées et fausseraient le total.
- **Donut** aligné sur les cartes : part de chaque section ou groupe = dépenses nettes. Une section ou un groupe net positif n'a pas de part. « Non classé » compte toujours ses dépenses seules.
- Le détail d'une section affichait déjà dépenses / revenus / coût net : inchangé.

### Retour suivant : vignettes photo à la place des points rouges sur le globe de profil

> ⚠️ Fait, type-check OK, pas encore vérifié visuellement dans le navigateur.

- Sur `/u/:username/globe`, chaque photo est maintenant une **mini-vignette de la photo** (cadre blanc arrondi, ombre, petite pointe qui désigne l'emplacement GPS) au lieu du point rouge Cesium. Elle grossit au survol.
- **Piles** : les photos trop proches à l'écran (moins de 48px) sont réunies en une pile, avec une carte décalée derrière et un compteur. Le clic sur une pile est décrit dans le retour suivant (bandeau de miniatures).
- **Pourquoi en HTML et pas en billboards Cesium** : les images R2 (`pub-….r2.dev`) ne renvoient aucun en-tête CORS, donc elles ne peuvent pas servir de textures WebGL. Les vignettes sont des `<img>` superposés au canvas, repositionnés après chaque rendu (`scene.postRender`) uniquement quand la caméra a bougé. Les photos cachées derrière la Terre (`EllipsoidalOccluder`) ou hors écran ne sont pas affichées.
- Les images chargées sont les photos complètes (`url`, environ 200 Ko, car `thumb` est vide depuis l'upload R2), mais seulement pour les vignettes visibles (une par pile).
- Globe communautaire (Explorer) inchangé : il reste en points et clustering Cesium.
- Légende mise à jour (« Clic sur une photo », « Clic sur une pile → Voir toutes ses photos »).

### Retour suivant : bandeau des photos d'une pile, comme la galerie du téléphone

> ⚠️ Fait, type-check OK, pas encore vérifié visuellement dans le navigateur.

Problème : 6 photos prises à quelques mètres les unes des autres formaient une pile, et seule la photo de couverture était accessible.

- **Clic sur une pile** : un bandeau s'ouvre en bas du globe avec toutes les photos de la pile en miniatures (84px, 72px sur mobile). On les fait défiler au doigt ou à la molette (molette verticale convertie en défilement horizontal), avec un arrêt sur chaque miniature (scroll-snap). La pile sélectionnée est surlignée avec la couleur primaire. Le bandeau se ferme avec la croix, en recliquant sur la pile ou en cliquant ailleurs sur le globe. Une loupe zoome sur la pile (hauteur ÷ 4) et disparaît au zoom minimum.
- Le contenu du bandeau est figé au moment du clic : il ne change pas si la caméra bouge et recompose les piles.
- **Photo seule** : un clic ouvre directement la modale, comme avant.
- **Navigation dans la modale** (`ModalOpenPhotoGlobe.vue`, nouvelle prop optionnelle `photos`) : ouverte depuis le bandeau, elle permet de passer d'une photo de la pile à l'autre avec les flèches de chaque côté ou les touches ← → sur desktop, et en balayant (swipe horizontal de plus de 50px) sur mobile. Un compteur « 3 / 6 » est affiché. « Accéder à l'album » et PhotoInfo suivent la photo affichée.
- Mobile : le bandeau laisse 80px à droite pour ne pas passer sous le bouton d'aide (fixe, en bas à droite) quand on est sur son propre profil.

### Retour suivant : plus de flèches précédente/suivante sur mobile dans la visionneuse photo

> ⚠️ Fait, type-check OK, pas encore vérifié visuellement.

Signalé depuis les « photos à la une » du profil de quelqu'un d'autre : sur mobile, on passe d'une photo à l'autre en balayant, les flèches sont inutiles. Les deux `v-btn` `.nav-btn` du layout mobile de `ModalOpenPhoto.vue` sont supprimés. Cette visionneuse est partagée (photos à la une, albums, photos…) et le swipe y fonctionne partout, donc les flèches disparaissent sur mobile dans tous ces écrans. Elles restent sur desktop. La visionneuse du globe (`ModalOpenPhotoGlobe.vue`) n'avait déjà pas de flèches sur mobile.

### Retour suivant : recherche et pré-filtres sur la page Albums (mobile)

> ⚠️ Fait, type-check OK, pas encore vérifié visuellement.

Sur mobile seulement, en haut de `VoyagesListPage.vue`. Le bouton « Filtres » mobile a ensuite été retiré (demande explicite) : la recherche et les pré-filtres le remplacent. Les filtres lieu, dates et tags de la sidebar ne sont donc plus accessibles sur mobile. L'onglet « Filtres » desktop est inchangé.
- **Barre de recherche** par nom d'album (insensible à la casse et aux accents).
- **Pré-filtres pays** : un chip par pays présent dans les albums du profil, avec le drapeau (nom du pays → code ISO via `getAllPays`, puisque les albums ne stockent que le nom). Un tap sélectionne le pays, un second le désélectionne. Il passe par le même filtre `country` que la sidebar (store), donc les deux restent synchronisés. Le chip « filtre actif » du pays est masqué sur mobile pour éviter le doublon.
- **Pré-filtres années** : un chip par année de début présente, la même que les intertitres de la liste. Un seul choix à la fois.
- Une rangée n'apparaît que s'il y a au moins 2 choix (un seul pays ou une seule année ne filtrerait rien). Les rangées défilent horizontalement si elles débordent.
- La recherche et l'année sont propres à la page (pas dans le store) et sont réinitialisées si l'écran passe en desktop, où elles n'ont pas d'interface.
- Desktop inchangé.

### Retour suivant : boutons d'aide (tutoriels) masqués partout

> ⚠️ Fait, type-check OK, pas encore vérifié visuellement.

- Le bouton « ? » flottant n'est plus affiché sur aucune page (profil, albums, album, adresses, globe, explorer, liste d'adresses). Le masquage est fait à un seul endroit : la constante `HELP_BUTTONS_ENABLED = false` dans `HelpButton.vue`. Les pages gardent leur `<HelpButton>`, et les tutoriels en base ainsi que leur gestion admin ne sont pas touchés : repasser la constante à `true` réaffiche tout.
- Le bandeau des piles du globe ne réserve plus 80px à droite pour ce bouton sur mobile.
- Les autres boutons flottants (« + », retour en haut) gardent leur position.

### Retour suivant : libellé « Profil » dans la barre de navigation mobile

> ✅ Fait (changement de texte seul).

- Le bouton du bottom nav mobile (`AppNavMobile.vue`) passe de « Mon profil » à « Profil ». L'entrée « Mon profil » du menu déroulant qu'il ouvre et le bouton « Mon profil » de la navbar desktop sont inchangés.
- Le bouton Notifications du même bottom nav n'affiche plus que l'icône cloche (avec son badge), sans libellé. Un `aria-label="Notifications"` le garde accessible aux lecteurs d'écran.

### Retour suivant : panneau Notifications mobile (titre et actions groupées)

> ⚠️ Fait, type-check frontend et backend OK, pas encore vérifié visuellement ni testé contre l'API.

- Le bottom sheet ouvert par la cloche (`AppNavMobile.vue`) a un en-tête « Notifications » centré, en blanc sur fond primary.
- Sous l'en-tête, au-dessus de la liste : « Tout marquer comme lu » à gauche (désactivé s'il n'y a rien de non lu) et « Tout supprimer » à droite, en rouge (désactivé si la liste est vide).
- « Tout supprimer » se fait en deux taps : le premier transforme le bouton en « Confirmer ? » pendant 3 s, le second supprime. Une erreur s'affiche en toast.
- **Nouvelle route backend** `DELETE /api/notifications` (`verifyToken`, `notificationsRoutes.removeAll`) : supprime toutes les notifications de l'utilisateur connecté. Côté frontend : `notificationsService.removeAll` et `notificationsStore.deleteAllNotifications`, qui vide la liste et remet le compteur de non-lus à 0.
- Dropdown notifications desktop (`AppNavDesktop.vue`) inchangé.

### Retour suivant : corrections du panneau Notifications

> ⚠️ Fait, type-check OK, pas encore vérifié visuellement.

- « Tout supprimer » était coupé : le bouton de gauche devient « Tout lire », et les deux boutons ne sont plus en majuscules forcées (`text-none`), pour que les deux tiennent en entier sur une ligne.
- Le titre « Notifications » restait noir : `BaseTypography` applique sa couleur en style inline (noir par défaut), qui l'emporte sur la classe `text-white`, et son `text-color="white"` suit le thème (#1a1a1a en sombre). Le titre est maintenant un simple `div` en blanc fixe.
- Date relative (« il y a … ») de `NotificationRow.vue` : variante `body-2`, la même taille que le texte de la notif (la variante `caption` s'affichait plus grande). Ce composant est partagé : le changement s'applique aussi au dropdown desktop.

### Retour suivant : refonte du panneau Notifications mobile

> ⚠️ Fait, type-check OK, pas encore vérifié visuellement.

Jugé moche (le panneau, pas les lignes de notif) : refait dans `AppNavMobile.vue`, en gardant les demandes précédentes (titre centré blanc sur primary, « Tout lire » à gauche et « Tout supprimer » à droite au-dessus de la liste).
- Bottom sheet aux coins supérieurs arrondis (20px).
- **En-tête unique** en dégradé primary : poignée de glissement, titre « Notifications », sous-titre « N non lues » ou « Tout est lu », bouton de fermeture rond en haut à droite.
- **Actions** intégrées en bas de l'en-tête, en pilules blanches translucides. Au premier tap, « Tout supprimer » devient une pilule rouge pleine « Confirmer ? ». Un spinner remplace l'icône pendant la suppression.
- **Chargement** : 3 squelettes de ligne (avatar + deux lignes) au lieu d'un spinner, seulement si la liste est encore vide (pas de clignotement au rechargement).
- **État vide** : pastille ronde avec une cloche cochée, « Vous êtes à jour » et « Vos nouvelles notifications apparaîtront ici. ».
- Liste limitée à 65vh, avec la marge de la zone sécurisée iOS en bas.
- `NotificationRow.vue` inchangé.
- Ensuite : suppression du contour de focus et du surlignage au toucher (`-webkit-tap-highlight-color`) autour des pilules d'action et du bouton de fermeture, jugés disgracieux. Le retour visuel passe uniquement par le fond.

### Retour suivant : pré-filtres pays en drapeaux seuls (page Albums, mobile)

> ⚠️ Fait, type-check OK, correspondance vérifiée sur les 12 pays réels des albums, pas encore vérifié visuellement.

- Les chips pays n'affichent plus que le drapeau (24×18). Le nom reste en `title` et `aria-label`, et ne s'affiche à la place du drapeau que si aucun drapeau n'est connu.
- **Drapeaux manquants (Écosse, États-Unis)** : les albums écrivent « Ecosse » et « Etats-Unis » sans accent, alors que la table `pays` a « États-Unis » et pas d'Écosse (seulement « Royaume-Uni »). La correspondance nom → code se fait maintenant sans tenir compte des accents ni de la casse, et les nations britanniques (Écosse, Angleterre, Pays de Galles, Irlande du Nord) sont ajoutées en dur avec les codes flagcdn `gb-sct`, `gb-eng`, `gb-wls` et `gb-nir`.

### Retour suivant : menus « Profil » et « Explorer » du bottom nav mobile en panneau à tuiles

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

Le dropdown (`v-menu` + liste) était jugé peu élégant. Trois propositions ont été faites (panneau en grille, éventail au-dessus du bouton, carte flottante en verre) : **panneau en grille** retenu.
- Nouveau composant `NavMenuSheet.vue` (`layouts/app-layout-default/components/`), utilisé pour les deux menus.
- Le panneau monte du bas avec un léger rebond (transition globale `nav-sheet-bounce`) et redescend plus sèchement. Coins supérieurs arrondis (24px), poignée et titre (« Mon profil » / « Explorer »).
- **Tuiles en grille** : 2 colonnes pour Profil (4 tuiles), 3 pour Explorer (5 tuiles). Chaque tuile a une icône blanche dans une pastille primary et son libellé. Les tuiles apparaissent en cascade (décalage de 45ms) avec un petit rebond, et rétrécissent légèrement à l'appui.
- **Tuile active** (bordure primary) : la page affichée (sur son propre profil seulement pour Profil ; l'onglet `?tab=` d'Explorer, « feed » par défaut).
- Fermeture : tap à côté, glissé vers le bas (> 60px) ou après un choix.
- Navbar desktop inchangée.

### Retour suivant : libellé « Planifier » dans le bottom nav mobile

> ✅ Fait (changement de texte seul).

- « Voyage planner » était trop long dans le bottom nav mobile (`AppNavMobile.vue`). Choix proposés : Planifier, Projets, Itinéraires, Plan. **« Planifier »** retenu (même longueur qu'« Explorer »), cohérent avec « Planifier un voyage » déjà utilisé dans la navbar desktop et sur la page des plans.

### Retour suivant : style Airbnb sur la carte d'une liste d'adresses

> ⚠️ Fait, type-check OK, pas encore vérifié visuellement.

Demande initiale : « le même design Airbnb que /adresses sur les adresses partagées ». Précisé : il s'agit de la carte de la page de détail d'une liste (`/address-lists/:id`), pas de l'onglet Explorer (qui garde sa grille de listes).
- `AddressesMap.vue` (utilisé uniquement par `AddressListDetailPage.vue`) prend le style de /adresses : fond noir et blanc (inversé en thème sombre), pastilles icône du type + nom (+ étoile top adresse), regroupement en bulles (markercluster), zoom arrondi en haut à droite sous un nouveau bouton « Recentrer ». Coins arrondis (16px) et ombre.
- Survol d'une adresse dans la liste : sa pastille s'inverse (au lieu du marqueur rouge), avec le même zoom sur l'adresse qu'avant.
- Vue d'ensemble : le zoom enregistré par le créateur reste prioritaire. Sans zoom enregistré, cadrage automatique sur toutes les adresses (au lieu d'un zoom fixe 6 ou 14 centré sur leur moyenne).
- **Code partagé** avec /adresses : `helpers/AdresseMapPin.helper.ts` (`buildAdresseIcon`, `buildAdresseClusterIcon`) et `assets/styles/scss/components/adresseMapPins.scss` (pastilles, bulles, fond N&B via `.adr-map--bw` / `.adr-map--dark`, zoom). `AdressesPage.vue` utilise maintenant ces fichiers au lieu de son propre code (comportement inchangé).

### Retour suivant : la carte de la communauté remplace le globe Cesium

> ⚠️ Fait, type-check frontend et backend OK, pas encore vérifié visuellement ni testé contre l'API.

L'onglet « Globe de la communauté » d'Explorer (`?tab=communityGlobe`, nom d'onglet conservé pour ne pas casser les liens) passe d'un globe Cesium à une carte 2D Leaflet, avec le même principe de vignettes que le globe de profil.
- Nouveau composant `explorePage/components/CommunityPhotoMap.vue`, monté par `ExploreCommunityGlobe.vue`.
- Chaque photo est une vignette. Les photos proches forment une pile (vignette de la première photo + compteur), via `leaflet.markercluster`, qui n'insère dans le DOM que les vignettes visibles (jusqu'à 20 000 points, chargement découpé `chunkedLoading`).
- **Clic sur une pile** : jusqu'à 50 photos (ou au zoom maximum), ouvre le bandeau de ses photos, comme sur /globe. Au-delà, zoome sur la pile. Loupe du bandeau : zoom sur les photos de la pile.
- **Clic sur une photo** (vignette seule ou dans le bandeau) : le détail est chargé à la demande, par album (mis en cache), avec un petit loader sur place. Depuis le bandeau, la modale permet de naviguer entre toutes les photos de la pile, chacune avec son propriétaire (`ModalOpenPhotoGlobe.vue` : nouvelle prop `owners`).
- **Backend** : `GET /api/photos/community-points` renvoie en plus `imageUrl` (`thumb`, sinon `url`) pour afficher les vignettes. À déployer avec le frontend.
- **Code partagé** avec le globe de profil : bandeau `components/app/PhotoPileStrip.vue` et styles `assets/styles/scss/components/photoPile.scss` (vignettes, piles, bandeau). `PhotoGlobeCesium.vue` les utilise, et son `communityMode` est supprimé (globe de profil uniquement). Les vignettes du globe sont maintenant positionnées par `left`/`top`.
- Description de l'onglet : « … sur une carte » au lieu de « … sur un globe 3D ».
- Correctif : les photos paysage débordaient de leur vignette carrée sur cette carte. Cause : `leaflet.css` impose `width: auto` aux images des marqueurs (`.leaflet-container .leaflet-marker-pane img`, plus spécifique que la règle de `photoPile.scss`). Les dimensions de l'image de vignette sont maintenant forcées (`!important`), avec `object-fit: cover`.

### Retour suivant : texte du bandeau mobile de /globe

> ✅ Fait (changement de texte seul).

- Sur mobile, le bandeau du haut de `PhotoGlobeCesium.vue` affiche « Toutes vos photos géolocalisées » au lieu de « Appuyer sur une photo pour l'afficher ». Sur le globe d'un autre compte : « Toutes les photos géolocalisées de {nom} », avec son nom affiché (`usersService.getByUsername`), ou son pseudo en attendant le chargement ou s'il n'a pas de nom affiché. La légende desktop (contrôles de la souris) est inchangée.

### Retour suivant : propriétaire de la photo lisible (carte de la communauté, mobile)

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

- Dans la visionneuse mobile (`ModalOpenPhotoGlobe.vue`), le bloc avatar + nom sous la photo était posé sans fond sur l'arrière-plan sombre, et son texte était en réalité noir (`BaseTypography` impose sa couleur en style inline). Il devient une pastille blanc grisé (`rgba(245,245,245,0.92)`, ombre portée), avec avatar 28px et nom en gris très foncé, tronqué s'il est trop long. Toujours cliquable vers le profil. Couleurs fixes quel que soit le thème. Desktop (bloc dans `PhotoInfo`) inchangé.
- Ensuite : le bouton « Accéder à l'album correspondant » est remplacé, sur cette carte uniquement, par une seconde pastille du même style, « Voir l'album », à droite de celle du propriétaire. Une pastille ronde primary avec l'icône `mdiImageMultiple` y remplace l'avatar. Les deux pastilles passent à la ligne si l'écran est trop étroit. Sur le globe de profil (pas de propriétaire affiché), le bouton d'origine est conservé.

### Retour suivant : onglets Photos / Notes de l'album en bas d'écran (mobile)

> ⚠️ Fait (deuxième version), type-check et lint OK, pas encore vérifié visuellement.

- Sur mobile, la barre « Toutes les photos / Notes de voyage » en haut de la page d'un album (`VoyageConsultPage.vue`) est remplacée par une barre d'onglets fixe en bas, juste au-dessus du bottom nav.
- Première version (pilule flottante « verre » avec pastille glissante) rejetée : la barre reprend maintenant **exactement le design de la barre d'onglets du profil d'un autre utilisateur** (`AppProfileMobileTabs.vue`) : `v-tabs` compacts de 48px pleine largeur, fond surface, trait en haut, couleur primary. Deux onglets « Photos » et « Notes » avec icône.
- Sur l'album de quelqu'un d'autre, cette barre de profil est déjà affichée : la barre Photos / Notes s'empile juste au-dessus. Visiteur non connecté (pas de bottom nav) : collée au bas de l'écran.
- Pas de soulignement sous l'onglet actif (`hide-slider`, demande explicite) : il se distingue par sa couleur primary.
- Plus compacte que la barre du profil (demande explicite) : 36px de haut au lieu de 48 (`ALBUM_MOBILE_TABS_HEIGHT`), texte 0.75rem, icônes 16px. Le décalage du bouton retour en haut suit cette hauteur ; espace réservé en bas du contenu ramené à 44px.

### Retour suivant : bouton « Paramètres » de l'album au-dessus du résumé (mobile)

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement (notamment l'ouverture du menu).

- Sur mobile, le bouton « Paramètres » quitte la barre d'actions (likes, commentaires, nombre de photos) et passe au-dessus du bloc « Résumé », centré horizontalement, juste sous la couverture de l'album.
- `VoyageConsultActionBar.vue` gagne un slot `before-resume` (layout mobile). La page y place le bouton (`#album-settings-btn`), et le `v-menu` existant s'y rattache par son prop `activator` (sélecteur) au lieu de son propre activateur : la liste des actions n'est pas dupliquée. Menu ouvert sous le bouton, centré.
- Mêmes conditions d'affichage qu'avant (`showSettingsMenu` : propriétaire ou admin, hors mode réorganisation). Desktop inchangé.

> 🔁 **Remplacé** par le bouton flottant de réglages en arc de cercle (retour suivant plus bas) : le slot `before-resume` et le bouton « Paramètres » ont été retirés.

### Retour suivant : proposer d'installer l'app (mobile)

> ⚠️ Fait, type-check et lint OK. Non testé : ne peut être vérifié qu'une fois déployé en HTTPS, sur un vrai téléphone.

- **Site rendu installable** : `public/manifest.json` n'avait aucune icône, donc Chrome ne le considérait pas comme installable. Ajout de `id`, `scope`, `description`, `lang` et de trois icônes générées depuis `logo.png` (fond blanc, logo centré) dans `public/icons/` : 192 et 512px (`any`), 512px `maskable` (logo réduit pour la zone sûre des icônes rondes Android). `index.html` : `apple-touch-icon` (180px, iOS n'utilise pas les icônes du manifest), `theme-color`, balises « web app capable ».
- **Bandeau** `components/app/InstallAppBanner.vue`, monté dans `AppLayoutDefault.vue`, mobile uniquement. Carte qui monte du bas avec un léger rebond, 3 s après l'arrivée sur le site, au-dessus du bottom nav (et de la barre d'onglets du profil le cas échéant) : icône de l'app, « Installer Photo Map », « Accès direct depuis votre écran d'accueil, en plein écran. », bouton « Installer l'application », croix de fermeture.
- **Android / Chrome, Edge, Samsung Internet** : `composables/utils/useInstallPrompt.ts` intercepte `beforeinstallprompt` dès le chargement (importé dans `main.ts`, l'événement pouvant précéder le montage du bandeau). Le bouton ouvre la vraie fenêtre d'installation du navigateur.
- **iOS** : aucune API d'installation. Le bouton affiche les deux gestes à faire (« Partager », puis « Sur l'écran d'accueil »).
- **Non affiché** : sur desktop, si l'app est déjà installée ou lancée depuis l'écran d'accueil (`display-mode: standalone`), ou sur un navigateur sans moyen d'installer (Firefox Android…).
- **Après une fermeture** (croix, ou refus dans la fenêtre native) : plus proposé pendant 3 jours (14 jours à l'origine, réduit le 2026-11-19) (`localStorage`, clé `photomap.installBanner.dismissedAt`).
- Pas de service worker : Chrome ne l'exige plus pour l'installation. Si le bandeau n'apparaît pas sur Android une fois déployé, c'est la première piste à vérifier.

### Retour suivant : réglages de l'album en bouton flottant à actions en arc de cercle

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

- Sur la page d'un album (le sien, ou n'importe lequel pour un admin), le bouton « Paramètres » à menu déroulant est remplacé, mobile comme desktop, par un bouton flottant « Réglages » (`voyagePage/components/AlbumSettingsFab.vue`). Même gabarit que `ScrollToTopButton` (anneau 56px + bouton primary 44px, icône engrenage), empilé juste au-dessus de lui (position « raised » de l'ancien HelpButton), y compris au-dessus de la barre Photos / Notes sur mobile (`mobileExtraOffset`).
- **À l'ouverture** : un voile sombre légèrement flouté couvre la page, l'engrenage devient une croix (rotation), et les actions jaillissent du bouton en cascade (35ms d'écart, léger rebond) pour se placer sur un quart de cercle, de « au-dessus » à « à gauche ». Le rayon grandit avec le nombre d'actions pour qu'elles ne se chevauchent pas (54px minimum entre deux voisines).
- **Actions** (ronds blancs à icône, mêmes conditions qu'avant) : modifier les informations, ajouter des photos, réorganiser (plus d'une photo), ajouter / modifier les notes, puis en rouge : supprimer les notes, supprimer l'album (ces deux-là gardent leur fenêtre de confirmation).
- ~~Libellés : bulle au survol sur desktop, `title` / `aria-label` sur mobile (pas de texte affiché à côté des icônes).~~ Ensuite (demande explicite) : **libellé de chaque action affiché à sa gauche**, dans une pastille blanche (rouge pour les suppressions). Pour que les libellés ne chevauchent aucun rond, l'arc n'est plus un quart de cercle mais une colonne d'une action par ligne (54px) au-dessus du bouton, incurvée vers la gauche (creux de 34px au milieu).
- Retour au quart de cercle envisagé puis abandonné : un vrai quart de cercle avec libellés à gauche fait chevaucher libellés et ronds voisins. La colonne incurvée est conservée (choix de l'utilisateur). « Modifier les informations de l'album » est renommé « Modifier l'album ».
- Fermeture : tap sur le voile, sur la croix, touche Échap, ou après le choix d'une action. Masqué pendant la réorganisation des photos.
- Le slot `before-resume` de `VoyageConsultActionBar.vue` (bouton « Paramètres » au-dessus du résumé) est retiré.
- `ScrollToTopButton.vue` gagne une prop `mobileExtraOffset` (px, mobile uniquement) : le bouton remonte de 48px quand cette barre est affichée, pour ne pas passer dessous.
- Un espace de 56px en bas du contenu évite que la barre masque les dernières photos ou notes.
- Même condition d'affichage qu'avant (album avec notes, hors mode réorganisation). Desktop inchangé.

### Retour suivant : fil d'actualité jamais vide, et chargement au scroll

> ⚠️ Fait, type-check et lint OK. Requête du fil vérifiée en lecture seule sur la base (55 publications publiques éligibles, aucune de moins de 30 jours : renvoie bien les 3 plus récentes). Défilement infini pas encore vérifié visuellement.

- **Fil vide** : `GET /api/feed` (`backend/src/routes/feed.ts`) ne gardait que les publications des 30 derniers jours. Sans activité récente, le fil était vide. La fenêtre est maintenant reculée, si besoin, jusqu'à la date de la 3e publication la plus récente (`FEED_MIN_ITEMS = 3`) : on voit toujours au moins les 3 dernières publications, même anciennes. Avec de l'activité récente, rien ne change (tout ce qui a moins de 30 jours). Les deux requêtes (total et page) partagent une même base SQL (CTE `eligible` / `cutoff` / `feed`).
- **Volume** : le fil n'a jamais tout chargé d'un coup. Il était déjà paginé (15 par page, bouton « Charger plus »). Il passe à 10 publications par page (`useFeed.ts`), chargées automatiquement quand on approche du bas (défilement infini) : un repère sous la dernière publication, observé avec une marge de 400px, déclenche la page suivante et affiche un petit loader. Le bouton « Charger plus » du fil est supprimé (celui de la recherche d'utilisateurs est inchangé).
- **Backend à déployer** avec le frontend.

### Retour suivant : bouton modifier d'une photo en arc d'actions

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

- Dans le détail d'une photo (`PhotoInfo.vue`, panneau d'infos du visualiseur), le bouton modifier reste à sa place (en haut à droite du titre), mais passe en **rond plein primary** (au lieu du bouton « verre » sombre). Son menu déroulant est remplacé par le même mécanisme que le bouton de réglages de l'album : voile, crayon qui tourne et devient une croix, actions qui jaillissent en cascade le long d'un arc incurvé vers la gauche, **vers le bas** cette fois (le bouton est en haut), avec chaque libellé à gauche de son rond.
- **Composant partagé** `components/app/ArcActionMenu.vue` (actions, sens `up`/`down`, taille de l'ancre, déclencheur en slot) : `AlbumSettingsFab.vue` l'utilise aussi désormais (comportement inchangé).
- **Actions** (mêmes conditions qu'avant) : modifier la photo, définir comme couverture (page album ; grisée avec « Couverture de l'album » si c'est déjà le cas), ajouter / modifier les tags, mettre à la une (grisée avec « À la une : album public uniquement » pour un album non public, à la place de l'ancien sous-titre), puis en rouge : retirer de la une (grille du profil), supprimer la photo. Nouveau : action `disabled` (grisée, sans effet).
- Mobile : le panneau d'infos étant dans une zone qui défile (feuille du bas), il réserve la hauteur de l'arc pendant qu'il est ouvert, pour que les actions du bas ne soient pas coupées.

### Retour suivant : annuaire des utilisateurs — carrousel au doigt et badges

> ⚠️ Fait, type-check et lint OK. Requêtes de comptage des badges vérifiées en lecture seule sur la base. Pas encore vérifié visuellement.

- **Carrousel des photos à la une** de chaque carte (`ExploreUserCard.vue`) : il ne défilait qu'avec les flèches. C'est maintenant un conteneur à défilement horizontal natif (`scroll-snap`, arrêt sur chaque page de 3 photos, barre masquée) : on glisse au doigt sur mobile. Les flèches n'existent plus que sur desktop (toujours au survol), où elles font défiler le même conteneur. Les points de pagination suivent la position.
- **Badges à côté du nom** : `ProfileBadges` (taille 20px, nouvelle prop `size`, 28px par défaut ailleurs), à droite du nom, qui se tronque si la place manque.
- **Backend** `GET /api/users` : renvoie `badgeCatalog` pour chaque profil, avec les mêmes compteurs et la même règle de visibilité (vue par le visiteur) que la page de profil. Calcul en 4 requêtes groupées (`GROUP BY user_id`) pour toute la page, pas 4 par profil. La route passe sous `optionalAuth` pour reconnaître le visiteur connecté (son propre contenu, contenu « abonnés »). À déployer avec le frontend.

### Retour suivant : réglages et liens légaux dans le panneau « Mon profil » (mobile)

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

- **Réglages plus visibles** : le bouton des paramètres était peu visible sur la page profil. Le panneau « Mon profil » (bouton Profil du bottom nav, `NavMenuSheet.vue`) a maintenant une icône engrenage (bouton rond tonal primary) à droite du titre, qui ouvre les paramètres. Le bouton de la page profil reste en place.
- **À propos / Contact / Mentions légales** : le pied de page (`AppFooter.vue`) n'existe que sur desktop. Ses trois liens sont repris en bas de ce même panneau, en petit, séparés de la grille par un trait.
- `NavMenuSheet.vue` gagne deux slots optionnels, `header-action` (à droite du titre, qui reste centré) et `footer` (sous la grille), qui reçoivent `close` pour refermer le panneau. Le panneau Explorer ne les utilise pas.
- Limite : ce panneau n'existe que pour un utilisateur connecté. Un visiteur non connecté sur mobile n'a toujours pas accès à ces liens.
- Ensuite : les liens À propos / Contact / Mentions légales en bas du panneau sont retirés (demande explicite : déjà accessibles depuis les paramètres). Le slot `footer` de `NavMenuSheet.vue` est supprimé ; l'engrenage à droite du titre reste.

### Retour suivant : bouton flottant « Paramètres » sur son propre profil

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

- Sur sa propre page profil (`HomePage.vue`), nouveau bouton flottant `homePage/components/ProfileSettingsFab.vue` : même gabarit que `ScrollToTopButton` (anneau 56px + bouton primary 44px, icône engrenage), empilé juste au-dessus de lui (même position que le bouton de réglages d'un album). Un clic ouvre la page des paramètres. Mobile et desktop.
- Le bouton engrenage en haut de la page profil (`HomeProfileHeader.vue`, à côté des statistiques) est supprimé. Le bouton statistiques reste.
- Ensuite : l'engrenage à droite du titre du panneau « Mon profil » est retiré à son tour (demande explicite), les paramètres étant accessibles par le bouton flottant de la page profil. Le slot `header-action` de `NavMenuSheet.vue` est supprimé : le panneau revient à son titre centré seul.

### Retour suivant : panneau « Explorer » (mobile) en tuile large + grille 2×2

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

- Les 5 tuiles sur 3 colonnes laissaient une 2e ligne incomplète, jugée désordonnée. Trois propositions (tuile large + grille 2×2, liste avec descriptions, rangée de pastilles) : **tuile large + grille 2×2** retenue.
- Le Fil d'actualité, entrée principale, occupe toute la largeur en haut (icône à gauche, titre, et « Les derniers albums et photos de la communauté » en gris). Les 4 autres entrées (thème, adresses, carte, utilisateurs) sont en grille 2×2. Même style et même animation en cascade que le panneau « Mon profil ».
- `NavMenuSheet.vue` : nouvelles propriétés d'entrée `wide` (tuile pleine largeur, contenu à l'horizontale) et `description` (affichée sous le libellé d'une tuile large).
- Ensuite : les 4 tuiles sous le fil ont exactement la même hauteur que la tuile du fil (80px, demande explicite). Elles passent pour cela à l'horizontale (pastille d'icône 40px à gauche, libellé à droite). Nouvelle prop `tileLayout` de `NavMenuSheet.vue` (`vertical` par défaut, `horizontal` pour Explorer) ; le panneau « Mon profil » garde ses tuiles verticales.
- Ensuite : la pastille d'icône du Fil d'actualité était écrasée (compressée par le libellé dans la tuile large) : `flex-shrink: 0` sur toutes les pastilles, elle reste ronde. Libellé « Adresses de la communauté » renommé « Liste d'adresses de la communauté » dans ce panneau.
- Ensuite : libellé « Adresses de la communauté » rétabli, avec des espaces insécables entre « Adresses », « de » et « la » pour qu'il tienne sur deux lignes, « Adresses de la » puis « communauté ». Pour laisser assez de largeur à cette première ligne, les 4 petites tuiles ont des marges intérieures réduites (10px) et une pastille d'icône de 36px.

### Retour suivant : actions d'une adresse en arc d'actions

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

- Dans la fiche d'une adresse (`AdresseCardSidebar.vue`, ouverte au clic sur une adresse), le bouton engrenage (texte blanc) et son menu déroulant sont remplacés par le même mécanisme que les réglages d'un album et le bouton modifier d'une photo (`ArcActionMenu.vue`) : bouton rond plein primary (36px) en haut à droite de la photo de la fiche, voile, engrenage qui tourne en croix, actions en arc vers le bas avec libellés à gauche.
- Actions : « Modifier l'adresse », « Mettre en top adresse » / « Retirer des top adresses » (grisée pendant l'enregistrement), puis en rouge « Supprimer l'adresse ». Mêmes conditions qu'avant (propriétaire uniquement).
- La fiche étant partagée, le changement s'applique partout où elle s'ouvre avec les droits de propriétaire : page adresses, détail d'une liste d'adresses, notes d'un album, plans de voyage.

### Retour suivant : retour des top adresses sur le profil, avec emplacements « + »

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement ni testé contre l'API.

- La section des top adresses du profil avait disparu : `HomeAdresses.vue` a été supprimé lors d'une refonte de la page profil. Le backend (colonne `isTopAddress`, `PATCH /api/addresses/:id/top`, 6 au maximum, publiques uniquement) et `useToggleTopAddress` étaient restés en place.
- Nouvelle section `homePage/components/HomeTopAddresses.vue`, sur la page profil juste après les photos à la une, titre « Top adresses » (même en-tête que les autres sections). Grille de 3 colonnes sur desktop (2 lignes pour 6), 2 colonnes sur mobile.
- **Cartes** : photo de l'adresse en fond (ou couleur de son type), dégradé sombre, nom et ville / pays en blanc, pastille du type en haut à gauche. Un clic ouvre la fiche complète de l'adresse (`AdresseCardSidebar`) par-dessus le profil, comme avant.
- **Son propre profil** : les emplacements libres (jusqu'à 6) sont des cartes vides en pointillés avec un gros « + ». Un clic ouvre `ModalPickTopAddress.vue` : la liste de ses adresses publiques qui ne sont pas déjà en avant (miniature, nom, ville), avec recherche au-delà de 5 adresses. Un tap la met en top adresse et ferme le modal. Les adresses non publiques ne sont pas proposées, avec une mention qui explique pourquoi.
- **Profil d'un autre** : la section n'apparaît que s'il a au moins une top adresse, sans cases « + ».
- La section se recharge sur l'événement `TRIGGER_RELOAD_ADRESSES` (ajout / retrait d'une top adresse, modification ou suppression d'une adresse depuis la fiche).
- Ensuite : section placée **au-dessus** des photos à la une (demande explicite). Elle devient la première section de la page, donc sans trait de séparation au-dessus de son titre ; les photos à la une prennent ce trait (nouvelle prop `showDivider` de `HomeFeaturedPhotos.vue`), sauf si la section des top adresses est masquée (profil d'un autre sans top adresse), cas remonté par l'événement `update:visible` de `HomeTopAddresses.vue`.
- Ensuite : sur son propre profil, chaque carte a une croix en haut à gauche (rond sombre translucide, rouge au survol) qui **retire l'adresse des top adresses**, sans supprimer l'adresse elle-même et sans confirmation (action réversible). Spinner pendant l'enregistrement, puis la case redevient un emplacement « + ». La pastille du type passe en haut à droite. La carte devient un bloc cliquable (`role="button"`, Entrée au clavier) au lieu d'un `<button>`, pour pouvoir contenir la croix.

### Bug prod : création d'un album de 25 photos en échec (« Failed to fetch »)

> ⚠️ Corrigé, type-check OK, tests backend de `storage.ts` OK. Non reproduit ni re-testé sur la prod (nécessite un déploiement). Cause la plus probable déduite des données, pas confirmée par les logs Render.

- **Symptôme** : sur la prod, créer un album avec 25 photos échouait avec « Failed to fetch » ; les mêmes photos passaient en local.
- **Constat en base (lecture seule)** : chaque tentative a créé un album « Test » (id 171 et 172) **avec 0 photo**. La ligne de l'album est insérée avant le traitement des photos, et les photos ne sont enregistrées qu'à la fin. Ni l'enregistrement final ni le nettoyage prévu en cas d'échec de toutes les photos n'ont eu lieu : le processus s'est arrêté net en plein traitement, et la connexion a été coupée (d'où « Failed to fetch », sans réponse HTTP).
- **Cause probable** : mémoire de l'instance Render. `POST /api/voyages/create` garde tous les fichiers de la requête en mémoire (multer `memoryStorage`), soit les 25 originaux, en plus du redimensionnement sharp. En local, la mémoire disponible est bien plus grande.
- **Correctif frontend** : envoi des photos **par lots de 5** (`PHOTO_UPLOAD_BATCH_SIZE`, `useCreateVoyage.ts`). Le 1er lot part avec la création de l'album (couverture et notification des abonnés inchangées), les suivants via `PUT /api/voyages/:id/photos/add`, un par un. Un lot en échec n'arrête pas les suivants ; un message final indique combien de photos n'ont pas pu être ajoutées. Barre de progression « X / N photos envoyées » sur la page de création. Même envoi par lots pour « Ajouter des photos » sur un album existant (`useAddPhotosToVoyage.ts`).
- **Correctif backend** : `sharp.cache(false)` et `sharp.concurrency(1)` (`lib/storage.ts`, réglage global) pour réduire la mémoire de chaque redimensionnement.
- **À nettoyer** : les deux albums vides « Test » (171, 172) restent en prod. Des fichiers déjà envoyés sur R2 avant l'arrêt du serveur peuvent aussi y être orphelins.

### Bug : déconnexion pendant le démarrage du serveur, et page profil « fantôme »

> ⚠️ Corrigé, type-check et lint OK. Tests frontend : 33 OK ; 1 échec préexistant sans rapport (`src/__tests__/App.spec.ts`, test d'exemple du modèle Vue qui attend « You did it! » et monte `App.vue` sans routeur). Non reproduit en conditions réelles (démarrage à froid de Render).

- **Symptôme** : pendant un démarrage à froid du serveur, on se retrouvait parfois déconnecté tout en restant sur la page profil ; une fois le serveur démarré, il fallait rafraîchir pour arriver sur /bienvenue.
- **Cause 1, la déconnexion** : `authStore.restoreUser()` (appelé au chargement, `GET /api/auth/me`) déconnectait sur **n'importe quelle** erreur. Pendant un démarrage à froid, l'appel échoue pour des raisons sans rapport avec la session (réseau, délai, 502/503) : un jeton valide était effacé.
- **Cause 2, la page fantôme** : la redirection vers /bienvenue n'est faite que par la garde du routeur, au changement de page. Une session perdue sur une page déjà affichée ne déclenchait rien.
- **Correctif 1** : `restoreUser()` ne déconnecte plus que si le serveur rejette vraiment la session : 401 (jeton absent, invalide, expiré) ou 404 (compte supprimé). Les autres erreurs sont réessayées après 2, 4, 8, 15 puis 30 s (le temps que Render démarre). Après la dernière tentative, la session est conservée plutôt que perdue sur une panne.
- **Correctif 2** : `main.ts` surveille `authStore.isAuthenticated`. Si la session disparaît alors que la page affichée n'est pas publique (`meta.public`), renvoi immédiat vers /bienvenue.

### Bug app installée : « Démarrage du serveur en cours » affiché indéfiniment, et « tirer pour rafraîchir »

> ⚠️ Fait, type-check et lint OK. Non testé sur un téléphone (app installée).

**Écran de démarrage bloqué** (`coldStartStore.ts`, intercepteur fetch de `main.ts`). L'écran restait affiché tant qu'**une seule** requête suivie n'était pas terminée, et toutes les requêtes fetch étaient suivies. Dans l'app installée, une requête en cours quand l'app passe en arrière-plan peut ne jamais aboutir (réseau coupé par le système) : compteur bloqué, écran affiché à vie. Correctif :
- seules les requêtes vers l'API sont suivies (plus les tuiles de carte ni les services tiers) ;
- l'écran se ferme dès qu'une réponse de l'API arrive, quel que soit son statut (le serveur est alors réveillé), sans attendre les autres requêtes ;
- une requête sans réponse est oubliée après 60 s ;
- tout est remis à zéro quand l'app revient au premier plan (`visibilitychange`).

**Tirer pour rafraîchir** : en mode installé, ni iOS ni Android ne proposent ce geste. Nouveau composant `components/app/PullToRefresh.vue`, monté par `AppLayoutDefault.vue` sur mobile **uniquement dans l'app installée** (`isStandalone()`, exporté de `useInstallPrompt.ts` ; dans le navigateur, Chrome le fait déjà). Le contenu défilant dans `#main`, le geste n'est pris en compte que si `#main` est tout en haut, et pas s'il part d'une carte, du globe, d'un `canvas`, d'un overlay ou d'un élément `data-no-pull-refresh`. Un glissé surtout horizontal est ignoré. Une pastille ronde descend avec le doigt (résistance progressive), sa flèche tourne et elle passe en couleur primary au seuil (70px) : relâcher recharge la page.
- Ensuite : titre de la section « Top adresses de {nom} », avec le nom affiché du profil consulté (ou son pseudo à défaut), y compris sur son propre profil.

### Retour suivant : page Paramètres sur mobile en « liste puis écran »

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

- Sur mobile, le menu (8 à 10 lignes) s'affichait au-dessus du contenu de la section, relégué en bas. Trois propositions (liste puis écran, onglets défilants, accordéons) : **liste puis écran** retenu (comme les Réglages d'un téléphone).
- **Liste** (`SettingsPage.vue`, mobile) : titre « Paramètres », barre de stockage dans une carte arrondie, puis des groupes arrondis à lignes séparées (pastille d'icône, titre, chevron) : « Mon compte » (Informations générales, Modifier mon profil, Paramètres du compte, Badges), « Administration » (admin uniquement), « Informations » (À propos, Contact, Mentions légales), puis un bouton « Se déconnecter » rouge.
- **Écran d'une section** : toucher une ligne fait glisser sa section en plein écran, avec un en-tête « ‹ Paramètres » collé en haut pour revenir (glissement inverse).
- La section ouverte est dans l'URL (`?section=…`, déjà utilisé par le lien « compléter mon profil ») : le bouton retour du téléphone ramène à la liste. Un lien direct vers une section ouvre son écran ; « ‹ Paramètres » remplace alors l'URL par la liste.
- Le loader global (affiché par la garde du routeur à chaque navigation) est masqué à chaque changement de `?section=`, la page n'étant pas remontée.
- **Desktop inchangé** (menu latéral + contenu), sauf : le choix d'une section met aussi à jour `?section=`, et la ligne de déconnexion du menu, qui n'avait que son icône, affiche « Se déconnecter ».
- Ensuite : le réglage du **thème** (mobile) quitte « Paramètres du compte » (`SettingsAccountOptions.vue`) et devient un bloc à part dans la liste, juste sous le stockage : pastille d'icône, « Thème », interrupteur `DarkModeToggle` à droite. Sur PC, le thème reste dans la barre de navigation.

### Bug : carte de la communauté (mobile), la page défilait au-dessus et au-dessous de la carte

> ⚠️ Corrigé, type-check et lint OK, pas encore vérifié sur téléphone.

- Cause : la carte faisait `100dvh − 56px` (hauteur réellement visible) alors que `#main` est calé sur `100vh − 56px` ; sur mobile, `100vh` inclut la zone de la barre d'adresse, et le dépassement laissait la page entière défiler (avec en plus le rebond du navigateur).
- Correctif (`CommunityPhotoMap.vue`) : sur mobile, la carte est en `position: fixed`, exactement entre le haut de l'écran et le bottom nav (56px). Tant qu'elle est affichée, une classe `community-map-lock` sur `<html>` bloque le défilement et le rebond de la page (`overflow: hidden`, `overscroll-behavior: none`) ; elle est retirée en quittant l'onglet.
- Ensuite : les lignes du groupe « Mon compte » (et « Administration ») étaient des `<button>`, rendus différemment des lignes « Informations » (liens) : elles deviennent elles aussi des liens (`router-link` vers `?section=…`), pour un rendu identique. Seule différence conservée : la pastille d'icône verte (primary), grise pour « Informations ».

### Retour suivant : actions de la photo de couverture au premier appui (mobile)

> ⚠️ Fait, type-check et lint OK, pas encore vérifié sur téléphone.

- Sur mobile, sur son propre profil (`HomeHero.vue`), les icônes modifier / supprimer ne sont plus affichées en permanence en haut à droite de la couverture. Un premier appui sur la photo l'assombrit (voile noir à 55 %) et affiche au centre deux actions : rond « verre » avec icône et libellé dessous, « Modifier » (ou « Ajouter » sans couverture) et « Supprimer » (rond rouge, seulement s'il y a une couverture). Un appui en dehors des boutons masque à nouveau les actions, et elles se masquent d'elles-mêmes après un choix. Actions centrées dans la partie visible de la couverture (marge pour la photo de profil qui en chevauche le bas).
- Desktop inchangé (icônes en haut à droite).
- Ensuite : fond gris disgracieux sous les boutons retiré (style par défaut du navigateur sur les `<button>`, non remis à zéro dans ce `<style>` non scopé : fond, bordure, padding, `appearance` réinitialisés), et libellés texte supprimés (icônes seules, `aria-label` conservés).

### Retour suivant : « Afficher sur mon profil » et section « Vitrine »

> ✅ Fait (changements de libellés), type-check OK.

- Détail d'une photo (`PhotoInfo.vue`, actions en arc) : « Mettre à la une » devient **« Afficher sur mon profil »** (version grisée : « Profil : album public uniquement ») ; « Retirer de la une » devient « Retirer de la vitrine ». Le modal de tags ouvert par cette action (`ModalPhotoTags.vue`) suit : titre « Afficher sur mon profil », texte parlant de la vitrine du profil.
- Profil (`HomeFeaturedPhotos.vue`) : section « Photos à la une » renommée **« Vitrine »** ; état vide « Vitrine vide pour l'instant », avec une invitation à utiliser « Afficher sur mon profil ».
- Non modifiés (hors des écrans demandés) : la description du fil d'actualité d'Explorer (« … photos à la une de la communauté »), et le nom de page « Photos à la une » de l'admin des tutoriels.

### Retour suivant : visualiseur photo mobile façon galerie de téléphone

> ⚠️ Fait, type-check et lint OK, pas encore vérifié sur téléphone (gestes).

Visualiseur `ModalOpenPhoto.vue` (détail d'un album, vitrine du profil…), **mobile uniquement** :
- La photo seule, plein écran, sur fond plein selon le thème : noir en sombre, blanc en clair (au lieu du voile sombre translucide). Plus de bouton de fermeture ni d'indication « Swipe vers le haut… » ; plus de coins arrondis ni d'ombre sur la photo.
- **Glisser vers le bas** : la photo suit le doigt (léger rétrécissement et fondu) ; relâcher au-delà de 110px ferme le visualiseur, sinon la photo revient en place en douceur. Le fond reste plein (le rendre transparent ferait apparaître le voile sombre global des modales, pas la page).
- **Glisser vers le haut** : ouvre la feuille des détails (inchangée).
- Glisser à gauche / à droite : photo suivante / précédente (inchangé). Le sens du geste est fixé dès les premiers pixels pour ne pas mélanger les deux.
- Un appui sur le fond, en dehors de la photo, ferme toujours le visualiseur.
- Desktop inchangé. Le visualiseur du globe / de la carte de la communauté (`ModalOpenPhotoGlobe.vue`) n'est pas concerné.
- Ensuite : la photo ouverte restait arrondie sur mobile, la règle mobile (`border-radius: 0`) étant écrasée par `.photo-wrapper` (12px), déclarée plus loin avec la même spécificité. Arrondi supprimé de `.photo-wrapper` (angles droits aussi sur desktop) et règle mobile renforcée (`.photo-wrapper.photo-wrapper--mobile`).

### Retour suivant : visualiseur mobile — barre d'actions façon galerie, téléchargement, vrai carrousel

> ⚠️ Fait, type-check et lint OK (frontend et backend). Non testé sur téléphone (gestes, téléchargement) ni contre l'API.

**1. Barre d'actions en bas du visualiseur** (`ModalOpenPhoto.vue`, mobile) :
- Sur un dégradé de la couleur du fond (blanc ou noir selon le thème). Actions de gestion (propriétaire ; suppression aussi pour un admin) : modifier, couverture (page album), tags, vitrine (« Vitrine » pour l'ajouter, « Retirer » si elle y est déjà), puis **télécharger** (tout visiteur qui voit la photo) et supprimer. Icône seule pour les actions évidentes (modifier, supprimer), petit libellé sous l'icône pour les autres. Masquée pendant le glissé vers le bas et quand les détails sont ouverts.
- Les actions sont factorisées dans `composables/photos/usePhotoActions.ts` (`actions` pour l'arc du panneau de détails, `viewerActions` pour la barre), à partir de la logique qui était dans `PhotoInfo.vue`, qui l'utilise désormais. Changement de comportement : « Retirer de la vitrine » est proposé partout où la photo est en vitrine (avant, seulement depuis le profil) ; le visualiseur ne se referme après retrait que sur le profil.
- **Téléchargement** : nouvelle route backend `GET /api/photos/:id/download` (`voyagesRoutes.downloadPhoto`, `optionalAuth`), qui relaie le fichier depuis R2 en pièce jointe (`Content-Disposition`, nom tiré du titre, extension du fichier stocké), avec la même règle de visibilité que l'affichage (`canView`, 404 sinon). Nécessaire car R2 n'envoie pas d'en-têtes CORS. Frontend : `downloadPhotoFile` (`photosService.ts`), requête authentifiée puis enregistrement du fichier. `cors({ exposedHeaders: ['Content-Disposition'] })` pour que le frontend (autre origine) lise le nom du fichier.

**2. Vrai glissement entre les photos** : l'apparition était brutale car le `transform` en style inline (glissé vers le bas) écrasait celui de la transition. Remplacé par un carrousel : la photo courante et ses voisines sont rendues côte à côte dans une bande qui suit le doigt, puis glisse (0,28 s) jusqu'à la photo suivante / précédente, ou revient en place sous 50px. Une bande sans photo de ce côté résiste. Les éléments sont réutilisés d'une photo à l'autre (images voisines déjà chargées, pas de saut). Valable partout où ce visualiseur s'ouvre, dont la vitrine du profil.

**Backend à déployer** avec le frontend (route de téléchargement, CORS).
- Ensuite :
  - un libellé sous **chaque** action de la barre, y compris « Modifier », « Supprimer » et « Télécharger » (propriété `iconOnly` retirée) ;
  - bouton **« Voir l'album »** sur toute la largeur (pilule primary), au-dessus de la rangée d'actions. Il ferme le visualiseur et ouvre la page de l'album de la photo. Masqué quand on est déjà sur la page de cet album. Affiché aussi pour les visiteurs ;
  - feuille de détails (glissé vers le haut) : plus de bouton d'actions ni de « Accéder à l'album », déjà dans la barre du visualiseur. Nouvelle prop `inViewer` de `PhotoInfo.vue`, qui garde ces boutons partout ailleurs (desktop, globe…).
- Ensuite : le bouton « Voir l'album » de la barre prenait trop de place et la barre faisait trop de boutons. Il est retiré de la barre (5 actions sur le profil) et remis dans la feuille de détails (glissé vers le haut), avec le libellé « Voir l'album » (`PhotoInfo.vue` en `inViewer`). Masqué quand on est déjà sur la page de cet album. Ailleurs, « Accéder à l'album » est inchangé.

### Retour suivant : visualiseur mobile — barre sans débordement, modales empilées, plus d'indication de swipe

> ⚠️ Fait, type-check et lint OK, pas encore vérifié sur téléphone.

- **Barre d'actions** : elle n'est plus posée par-dessus la photo avec un dégradé (le « halo » blanc qui débordait sur le bas de la photo). Le visualiseur mobile est une colonne : zone de la photo (`.mobile-stage`) au-dessus, barre d'actions en dessous, sur le même fond plein, toujours affichée, sans transition. La photo est limitée à sa zone et ne passe plus sous la barre.
- **Modales ouvertes depuis la photo** (modifier, tags, vitrine, supprimer) : elles fermaient le visualiseur. `modalStore` gère déjà l'empilement (`stacked: true`) mais ne montait qu'une modale à la fois : en revenant, le visualiseur aurait été recréé sur la première photo. Désormais chaque modale a un `id` stable, et `AppLayoutModal.vue` rend toute la pile (les modales recouvertes restent montées dessous, seule celle du dessus écoute la fermeture). `usePhotoActions` ouvre ces modales en mode empilé : à leur fermeture, on revient sur la photo consultée, dans le même état. Après une suppression confirmée, le visualiseur se ferme aussi (il afficherait sinon la photo supprimée) ; une suppression annulée ramène sur la photo. Les autres usages de `stacked: true` (« qui a liké », listes d'abonnés) en profitent aussi.
- **Détails (glissé vers le haut)** : indication « Swipe vers le bas pour cacher les détails » supprimée (seule la poignée reste).

### Retour suivant : la couverture de l'album se choisit dans « Modifier la photo »

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

- 6 actions dans la barre du visualiseur (page album) étaient trop. Trois emplacements proposés (modale « Modifier la photo », réglages de l'album avec grille de choix, feuille de détails) : **« Modifier la photo »** retenu.
- `ModalEditPhoto.vue` : nouvel interrupteur « Photo de couverture de l'album » sous la date. Le champ `isMain` était déjà envoyé au serveur par cette modale (le backend gère `isMain: true` : couverture retirée aux autres photos de l'album) ; seul l'interrupteur manquait. Seulement activable : sur la couverture actuelle, il est activé et verrouillé, avec « C'est la couverture actuelle. Pour en changer, activez cette option sur une autre photo. » (décocher laisserait l'album sans couverture).
- L'action « Couverture » est retirée de `usePhotoActions.ts` (barre du visualiseur et arc du panneau de détails) : 5 actions au plus.
- Ensuite : l'interrupteur débordait du cadre (variante `inset`, la plus grande, et `v-switch` qui s'étire sur toute la largeur). Passé en taille compacte (`density="compact"`, sans `inset`), limité à sa propre largeur (`flex-grow-0 flex-shrink-0`) ; le texte prend le reste de la ligne.

### Retour suivant : carte d'un album en vignettes et piles

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

- La carte de la page d'un album (bloc carte mobile et desktop, et carte plein écran `ModalVoyageMap.vue`) affichait un simple repère bleu par photo. Elle passe au même principe que la carte de la communauté : chaque photo est une vignette, les photos proches forment une pile (vignette de la première photo + compteur), via `leaflet.markercluster`. Seules les photos géolocalisées **de l'album** sont affichées (photos chargées par dossier, `loadPhotosFromFolder`).
- `PhotoMap.vue` : nouveau mode `thumbnails` (et callback `onPhotoClick`). Clic sur une vignette : ouvre la photo. Clic sur une pile : jusqu'à 50 photos (ou au zoom maximum), bandeau des photos de la pile (`PhotoPileStrip`, loupe pour zoomer dessus) ; au-delà, zoom sur la pile. Cadrage initial sur toutes les photos (mémorisé pour « Recentrer »). Sans ce mode (mini-carte d'une seule photo dans ses détails), repère bleu inchangé. La carte passe en `shallowRef` (markercluster casse si Vue enveloppe la carte Leaflet dans un proxy).
- Ouverture d'une photo (`VoyageConsultActionBar.vue` → événement `open-photo` → `VoyageConsultPage.vue`, `openPhotoFromMap`) : visualiseur positionné sur la photo cliquée, parmi toutes les photos de l'album, ouvert en mode empilé (depuis la carte plein écran, fermer la photo ramène à la carte).
- Construction des vignettes extraite dans `helpers/PhotoMapMarker.helper.ts` (`buildPhotoMarkerIcon`), partagée avec `CommunityPhotoMap.vue`.

### Retour suivant : une seule règle pour la position des boutons ronds flottants

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

- Les boutons ronds flottants (retour en haut, réglages d'album / de profil, « + » des albums / adresses / listes d'adresses, aide) étaient parfois trop hauts : chacun calculait sa position avec des valeurs codées en dur (30 / 86 / 96 / 152px…) et ses propres compensations des barres secondaires, avec 30 à 40px d'écart au-dessus des barres.
- **Règle unique** : `AppLayoutDefault.vue` pose sur `v-app` deux variables CSS. `--fab-bottom` = hauteur des barres fixes du bas réellement affichées + 12px d'écart (mobile) : bottom nav (connecté), barre d'onglets du profil d'un autre, barres propres à une page ; 24px sur desktop ; au-dessus de la zone sécurisée sans aucune barre (visiteur non connecté). `--fab-step` = 66px (bouton 56px + 10px). Chaque bouton se place à `--fab-bottom` (1er étage) ou `--fab-bottom + --fab-step` (2e étage, ex. réglages au-dessus du retour en haut).
- **Barres propres à une page** : nouveau store `fabLayoutStore` (`setBottomBar(clé, hauteur)`). La page album y déclare sa barre Photos / Notes (36px) tant qu'elle est affichée, et la retire en quittant la page. Les props `mobileExtraOffset` (`ScrollToTopButton`, `AlbumSettingsFab`) et la fonction `useMobileProfileTabsButtonOffset` sont supprimées.
- Le bouton « Filtres » de la page adresses (mobile, à gauche) suit la même règle, centré verticalement sur le « + » de droite.

### Retour suivant : en-têtes de section du profil (trait + icône, titre dessous) et « Meilleures adresses »

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

- « Top adresses de {nom} » devient **« Meilleures adresses de {nom} »**, avec maintenant un trait de séparation au-dessus, comme les autres sections.
- `HomeSectionHeader.vue` : l'icône et le titre s'affichaient ensemble au milieu du trait (rendu du contenu de `v-divider` dans Vuetify 4 bêta). Réécrit avec un balisage explicite : une ligne flex (trait, icône ronde, trait), l'icône centrée verticalement sur le trait, puis le titre centré **en dessous**. Vaut pour toutes les sections qui l'utilisent (Meilleures adresses, Vitrine, Statistiques).
- Toutes les sections ont désormais leur trait : le mécanisme qui masquait celui de la première section (prop `showDivider` de `HomeFeaturedPhotos.vue`, événement `update:visible` de `HomeTopAddresses.vue`, état `topAddressesVisible` de `HomePage.vue`) est supprimé.
- Ensuite (mobile) :
  - **Titre en double** sur l'écran d'une section : l'écran affichait le nom de la section alors que « Mon compte », « Modifier mon profil » et « Badges » ont déjà leur propre titre. Le titre de l'écran n'est plus affiché que pour « Paramètres du compte » (`SECTIONS_WITH_OWN_TITLE`).
  - **Bouton « ‹ Paramètres »** (le même sur tous les écrans de section) : fond gris disgracieux, dû au style par défaut du navigateur pour `<button>`. Fond, bordure et `appearance` réinitialisés ; texte de la couleur du thème (`on-surface`) au lieu du vert primary, peu lisible sur fond sombre ; léger fondu à l'appui.

### Bug : fiche d'une adresse illisible en mode sombre (mobile)

> ⚠️ Corrigé, type-check OK, pas encore vérifié sur téléphone en mode sombre.

- Symptôme : dans la fiche d'une adresse (`AdresseCardSidebar.vue`, fond blanc forcé), les textes (Lieu, Nourriture / Boissons, description, Photos, adresse) paraissaient voilés en mode sombre.
- Cause : la fiche est forcée en thème clair par un `<v-theme-provider theme="lightTheme">` sans élément propre, qui ne transmet le thème qu'aux composants Vuetify. Les textes simples (`BaseTypography`, classes `text-*`) lisent leurs couleurs dans les variables CSS du thème (`--v-theme-*`), restées celles du thème sombre : texte clair sur fond blanc.
- Correctif : classe `v-theme--lightTheme` sur l'élément racine de la fiche (pose les variables du thème clair pour tout son contenu), et couleur de texte de base `on-surface` (sinon héritée de la page).

### Retour suivant : refonte visuelle de la page Badges (paramètres)

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

`SettingsBadges.vue` (`/parametres?section=badges`), page jugée basique, entièrement redessinée :
- **En-tête** en dégradé primary : anneau de progression animé « débloqués / total » avec un trophée, titre « Badges », sous-titre, médailles les plus hautes obtenues par catégorie (pastilles métal), et le **prochain objectif** (le palier non débloqué le plus avancé en proportion : « Plus que 3 adresses pour Pro des adresses »).
- **Une carte par catégorie** : icône (dégradé du palier atteint), nom, compteur, pastille du palier actuel ; **piste des 3 paliers** (bronze, argent, or) : médailles reliées par des segments qui se remplissent selon la progression. Médailles débloquées en rendu métal (dégradé, reflet, ombre colorée, coche), médailles verrouillées en pointillés avec cadenas ; palier, nom et seuil sous chacune. Puis une barre de progression vers le prochain palier (« Prochain : … », « 12 / 50 »), ou « Palier maximum atteint ».
- Animations : médailles qui apparaissent en cascade avec un léger rebond, anneau, segments et barres qui se remplissent à l'ouverture.
- Couleurs du thème (clair / sombre) pour les cartes et textes ; couleurs métal fixes. Une colonne sur mobile, deux à partir de 900px.

### Retour suivant : catégorie de l'adresse à un emplacement fixe dans sa fiche

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

- Fiche d'une adresse (`AdresseCardSidebar.vue`) : les pastilles de catégorie étaient sous le titre, en bas de la photo (140px de haut sur mobile). Dès que le nom passait sur deux lignes, elles débordaient de la photo et recouvraient la description.
- Elles sont maintenant **en haut à gauche de la photo**, sur la même ligne que les actions (en haut à droite), à un emplacement fixe : pilule « verre sombre » avec l'icône du type et son nom en blanc, lisible sur n'importe quelle photo. Une seule ligne : les catégories qui ne tiennent pas sont coupées plutôt que de passer à la ligne ou de pousser les actions.
- Le titre, seul en bas de la photo, est limité à **deux lignes** (« … » au-delà) : il ne peut plus déborder.

### Bug : carte des adresses (mobile) — bande vide au-dessus du menu, attribution Leaflet sur le bouton « + »

> ⚠️ Corrigé, type-check OK, pas encore vérifié sur téléphone.

- Cause commune (`AdressesPage.vue`) : sur mobile, la carte gardait la hauteur prévue pour le desktop (`100dvh − 64px`, barre du haut), alors que le bottom nav fait 56px : une bande vide de 8px restait au-dessus du menu. Pour compenser, l'attribution Leaflet (« Leaflet | © OpenStreetMap ») était remontée de 56px, ce qui la plaçait à hauteur du bouton « + ».
- Correctif : sur mobile, la carte fait `100dvh − 56px − barre d'onglets du profil` (si affichée) et s'arrête donc exactement au-dessus du menu. L'attribution reprend sa place naturelle, en bas de la carte, sous le bouton « + » (remontée supprimée).

### Retour suivant : supprimer la photo ouverte enchaîne sur la suivante

> ⚠️ Fait, type-check et lint OK, pas encore vérifié (ni testé contre l'API).

- Avant : supprimer la photo affichée refermait le visualiseur. Maintenant (`ModalOpenPhoto.vue`), on enchaîne sur la photo **suivante** comme après un glissement (la **précédente** s'il n'y a pas de suivante) ; s'il n'en reste aucune, le visualiseur se ferme.
- Le visualiseur garde sa propre liste (`viewerPhotos`, copie de `photos` figé à l'ouverture) et écoute `PHOTO_DELETED` (déjà émis par la suppression). Mobile : le carrousel glisse vers la voisine, puis la photo supprimée est retirée de la liste. Desktop : transition de glissement habituelle. Les éléments affichés sont désormais clés par photo (et non par index), pour qu'un retrait ne recrée pas les images.
- `usePhotoActions` ne referme plus le visualiseur après une suppression (c'est lui qui décide).

### Retour suivant : fermeture des détails d'une photo (visualiseur mobile)

> ⚠️ Fait, type-check et lint OK, pas encore vérifié sur téléphone.

- Avant : glisser vers le bas n'importe où dans la feuille de détails la refermait (y compris en voulant faire défiler les détails), et un appui sur la photo au-dessus refermait tout le visualiseur.
- Maintenant (`ModalOpenPhoto.vue`) : les détails se ferment seulement par un **glissé vers le bas depuis la poignée** (en haut de la feuille, zone de prise agrandie), par un **appui sur la poignée**, ou par un **appui sur la photo au-dessus des détails** (zone transparente `.mobile-info-dismiss` sous la feuille, qui ne ferme que les détails, pas le visualiseur). Faire défiler les détails ne les ferme plus.

### Retour suivant : « tirer pour rafraîchir » seulement depuis le haut de l'écran

> ⚠️ Fait, type-check OK, pas encore vérifié sur téléphone (app installée).

- `PullToRefresh.vue` : le geste était pris en compte dès que la page était tout en haut, où que le doigt se pose, si bien qu'un glissé vers le bas parti du bas ou du milieu de l'écran rechargeait la page. Il ne démarre plus que si le doigt se pose dans les **160 premiers pixels** de la zone qui défile (`START_ZONE_HEIGHT`), en plus des conditions existantes (page tout en haut, pas sur une carte ni le globe, glissé vertical).

### Vitrine du profil limitée à 50 photos
- Backend (`modifyPhotoMeta`) : passer une photo en vitrine est refusé au-delà de `MAX_FEATURED_PHOTOS = 50` (400, reason `featured_limit_reached`, message affiché en toast). Une photo déjà en vitrine peut toujours être modifiée.
- `/api/auth/me` renvoie `featuredPhotoCount` ; le store auth l'ajuste à chaque ajout, retrait ou suppression d'une photo en vitrine, et le recale sur la vraie liste à l'affichage de la vitrine de son profil.
- Action « Afficher sur mon profil » (détails photo, barre du visualiseur) grisée quand la vitrine est pleine : « Vitrine pleine (50 max) » / « Pleine ».
- Vitrine de son propre profil : compteur « x / 50 photos » sous le titre, en orange « Vitrine pleine · 50 / 50 photos » une fois la limite atteinte.

### Retour suivant : vitrine pleine, toasts, JPEG, partage, couverture d'album, onglets Photos/Notes
- **Vitrine pleine** : « Afficher sur mon profil » n'est plus jamais grisé ; vitrine à 50, un appui affiche un message (toast info) au lieu d'ouvrir la modale de tags.
- **Toasts** (`BaseSnackbar.vue`) : fini les fonds pleins vert/rouge/orange. Carte aux couleurs du thème (clair/sombre), liseré gauche + pastille d'icône à la couleur du type (succès, info, avertissement, erreur), croix de fermeture. En bas, juste au-dessus des barres fixes du bas sur mobile (même hauteur que le 1er bouton flottant, `--fab-bottom`). Durées : succès 3,5 s, info 5 s, erreur 8 s (au lieu de 3 min), avertissement jusqu'à fermeture. Nouveau `displayInfo`.
- **Téléchargement en JPEG** : la route `/api/photos/:id/download` convertit à la volée la photo stockée (WebP) en JPEG qualité 92 (sharp/mozjpeg), fichier `.jpg`. Même résolution que la version stockée (l'original n'est pas conservé).
- **Partager** (visualiseur mobile) : action « Partager » à la place de « Télécharger » dans la barre (5 actions max). Ouvre `ModalSharePhoto.vue` :
  - « Envoyer la photo » : le JPEG via la feuille de partage native (si le navigateur sait partager des fichiers), avec le lien de l'album dans le texte. Fichier préparé dès l'ouverture (Safari exige l'appel immédiatement après l'appui).
  - « Copier le lien » : `/album/<dossier>?photo=<id>`, qui ouvre l'album directement sur la photo (paramètre lu puis retiré de l'URL par `VoyageConsultPage.vue`). Mention si l'album n'est pas public.
  - « Télécharger » : le JPEG.
  - ⚠️ Toute l'appli exige une session : un destinataire non connecté atterrit sur la page d'accueil.
- **Couverture d'album** (détail d'un album, propriétaire) : même principe que la couverture du profil. Mobile : un appui assombrit la couverture et affiche un bouton appareil photo au centre ; ordinateur : icône en haut à droite. Le bouton ouvre `ModalPickAlbumCover.vue`, grille des photos de l'album (couverture actuelle cochée) ; un appui la définit comme couverture (`isMain`). Slot `hero-overlay` ajouté à `VoyageCard.vue`.
- **Onglets Photos / Notes** (bas de l'écran, mobile) : l'onglet sélectionné a un fond vert (primaire) et un texte blanc, au lieu du seul texte vert.

### Albums publics visibles sans compte (lien partagé, « option 1 », façon Polarsteps)
- Route `/album/:folder` marquée `public: true` : un visiteur non connecté qui ouvre un lien partagé voit l'album (et la photo du lien, `?photo=<id>`) en lecture seule. Le backend acceptait déjà les lectures sans compte (`optionalAuth`) et ne renvoie que les albums publics.
- `VisitorBanner.vue` : bandeau collant en haut (logo, « Racontez vos voyages en photos, sur la carte. », « Se connecter » / « Créer un compte »), à la place de la barre de navigation absente pour un visiteur.
- Album réservé aux abonnés ou privé : « Cet album n'est pas public. Connectez-vous pour le voir si son auteur vous y a donné accès. » + bouton « Se connecter » (au lieu de « Retourner à la liste des albums »).
- Visiteur : like désactivé, commentaires lisibles avec « Connectez-vous pour commenter. », bouton « Retourner à la liste des albums » de la carte d’album masqué. **Aucune action sur les photos** (ni partager ni télécharger) : la barre d’actions du visualiseur n’apparaît pas.
- Retour au lien :
  - « Se connecter » depuis l'album : on reste sur la page, qui se recharge (album abonnés devenu visible, actions de propriétaire…).
  - « Créer un compte » : la page est retenue dans le navigateur 24 h (`useReturnTo.ts`) ; après confirmation de l'email, on y revient au lieu d'aller sur son profil (même navigateur). Idem si on se connecte finalement depuis l'accueil.
- Plus de toast d'erreur au chargement d'un album (`useConsultVoyage.ts`) : la page affiche déjà son écran d'erreur, et un visiteur sur un album non public ne voit que l'invitation à se connecter (plus de « Voyage not found for folder… »).
- **Explorer › Utilisateurs** : la carte d'un utilisateur sans photo en vitrine n'affiche plus le bloc de photos (auparavant un bloc gris avec une icône « pas de photo »).
- **Liste des albums, aucun résultat** : bloc refait (lisible sur mobile) — image réduite (220px max), titre « Aucun album ne correspond à votre recherche » sur plusieurs lignes, texte « Essayez d'autres filtres, ou effacez-les pour revoir tous les albums. » et bouton « Effacer les filtres » (recherche, année et pays). Fini le titre h2 rouge et l'image de 400px qui débordaient.
- **Panneaux Profil / Explorer (nav mobile), mode sombre** : tuiles éclaircies (blanc translucide 9 % + léger contour) au lieu du vert primaire à 6 % quasi invisible ; tuile de la page active soulignée en vert clair (green500 du thème sombre). Mode clair inchangé.

### Partager un album, télécharger toutes ses photos, désactiver likes / commentaires
- **Bouton « Partager »** dans la barre de l'album (à côté du like et de « Commentaires » ; icône seule sur mobile), pour les utilisateurs connectés uniquement. Le menu réglages (propriétaire) reste inchangé. Ouvre `ModalShareAlbum.vue` :
  - « Envoyer le lien » (partage natif), « Copier le lien » (`/album/<dossier>`, visible sans compte si l'album est public) ; mention si l'album n'est pas public.
  - **Propriétaire uniquement** : « Télécharger toutes les photos » (x photos en JPEG, dans un ZIP).
- **ZIP de l'album** (backend) : `POST /api/voyages/:folder/download-token` (session + propriétaire) renvoie un jeton de 5 min, signé avec un secret dérivé propre à cet usage (jamais accepté comme session) ; `GET /api/voyages/:folder/download?token=…` construit le ZIP en flux, photo par photo (récupération R2 → JPEG qualité 92 → ajout au ZIP, sans compression), dans l'ordre de l'album, fichiers numérotés « 01 - titre.jpg ». Le navigateur télécharge par simple navigation (progression native, rien en mémoire dans la page). Photo illisible : ignorée. Dépendance ajoutée : `archiver` (+ `@types/archiver`).
- **Likes / commentaires désactivables** par le propriétaire, dans « Modifier l'album » (section « Interactions » : « Autoriser les likes », « Autoriser les commentaires »). Colonnes `voyages."likesDisabled"` / `"commentsDisabled"`.
  - S'applique à l'album **et à toutes ses photos**, partout (page album, visualiseur, fil Explorer) : bouton like, fil de commentaires et bouton « Commentaires (n) » masqués, pour tout le monde.
  - Backend : like / commentaire refusés (403), liste des commentaires renvoyée vide. Les likes et commentaires existants sont conservés et réapparaissent si on réactive. Retirer son like reste possible.
  - Nouvelle route `GET /api/interactions/settings?target_type&target_id` lue par `LikeButton.vue` / `CommentThread.vue` (composable `useInteractionSettings`, cache partagé vidé après modification de l'album).

### Notes de l'album : modification bloc par bloc
- Action « Modifier les notes » retirée du menu réglages de l'album. « Ajouter des notes » y reste, uniquement tant que l'album n'a pas de notes (sinon l'onglet Notes n'existe pas encore).
- Onglet Notes (`VoyageNotes.vue`) : bouton crayon en haut à droite de chaque bloc jour (propriétaire, y compris les jours sans note). Au clic, le bloc passe en édition sur place : texte modifiable, adresses liées du jour (ajout via « Lier une adresse… », retrait via la croix des chips ; seulement ses propres adresses), boutons « Annuler » / « Enregistrer ». Un seul bloc en édition à la fois.
- Enregistrement : seul le jour modifié change, l'ensemble des notes + adresses liées est renvoyé à la route existante (`PATCH /api/voyages/:id/notes`). Un texte vidé supprime la note du jour.

### Nouvel en-tête du détail d'un album (bannière immersive)
- La carte « livre » (`VoyageCard`) n'est plus affichée en haut du détail d'un album (doublon pays / lieux). Remplacée par `VoyageConsultActionBar.vue` :
  - **Bannière** : photo de couverture (380px de haut sur PC, coins arrondis ; 4/3 bord à bord sur mobile), dégradé, titre en grand (2 lignes max), dates et badge de visibilité posés dessus.
  - **Actions en haut à droite** (boutons ronds « verre ») : changer la couverture (propriétaire, PC — sur mobile, appui sur la couverture comme avant), Partager (utilisateurs connectés), Télécharger toutes les photos en ZIP (propriétaire).
  - **Chiffres clés** sous la bannière : nombre de photos, nombre de jours, pays, puis un chip par lieu (plus de liste des lieux sous le résumé).
  - **Résumé** et **carte** côte à côte sur PC, empilés sur mobile (carte bord à bord).
- Le nombre de photos quitte la barre like / commentaires ; le bouton Partager aussi. La barre est masquée si likes et commentaires sont tous deux désactivés.
- `ModalShareAlbum.vue` ne garde que le lien (envoyer / copier) ; le ZIP a sa propre icône (`useAlbumZipDownload`).
- **Carte plein écran** (`ModalVoyageMap.vue`) sur mobile : déplacement à **un doigt** (prop `oneFingerDrag` de `PhotoMap.vue`). La carte intégrée à la page garde les 2 doigts (pour laisser défiler la page).
- Retour suivant sur l'en-tête : **Partager / Télécharger en bas à droite** de la bannière, dans leur propre colonne à côté du titre (le texte passe à la ligne sans jamais passer dessous ; dates au format court JJ/MM/AAAA → JJ/MM/AAAA, sur une ligne) ; changer la couverture (PC) reste en haut à droite. **Bouton retour** en haut à gauche → liste des albums du **propriétaire de l'album** (« Retour à mes albums » ou « Retour aux albums de X »), masqué pour un visiteur sans compte. **Dates sur une seule ligne**.
- **Confirmation avant le ZIP** (`ModalConfirmAlbumZip.vue`) : nombre de photos en JPEG dans un ZIP, taille estimée (poids stocké × 1,8), durée estimée (~0,5 s/photo), même qualité que l'affichage (originaux non conservés), et sur iPhone l'explication de l'app Fichiers. Boutons « Annuler » / « Télécharger ».
- **Mode sombre** : icônes des boutons ronds de la bannière (retour, couverture, partager, télécharger), de l'agrandissement / fermeture de la carte et du choix de couverture en blanc fixe `#fff` — la couleur de thème `white` vaut `#1a1a1a` en mode sombre (`vuetify.ts`), elles étaient quasi invisibles.
- **Bloc résumé** masqué si l'album n'a pas de résumé ; la carte prend alors toute la largeur sur PC.

### Zoom sur la photo ouverte (visualiseur mobile)
- **Pincer à 2 doigts** : zoom progressif centré entre les doigts, jusqu'à ×4 ; relâché sous la taille normale, la photo revient à ×1.
- **Double appui sur la photo** : zoom ×2,5 sur le point touché ; nouveau double appui = retour à la normale (animé).
- **Zoomée** : un doigt déplace l'image dans ses limites (jamais de bord vide). Les gestes du carrousel (photo suivante / précédente), glisser vers le bas pour fermer, vers le haut pour les détails, et l'appui sur le fond pour fermer sont suspendus tant qu'on n'est pas revenu à ×1. Changer de photo remet le zoom à ×1.
- Implémenté dans `ModalOpenPhoto.vue` sans bibliothèque (`touch-action: none` sur la zone photo pour que le navigateur ne zoome pas toute la page). Le zoom agrandit la version stockée (pas l'original) : flou possible au-delà de ×3 selon la résolution. PC inchangé.
- **Zoom du navigateur** : `touch-action: none` sur tout le visualiseur mobile (la feuille de détails garde son défilement vertical), pour qu'un pincement n'importe où soit capté par le zoom de la photo. Et à l'ouverture, au changement de photo et à la fermeture, `resetPageZoom()` (`helpers/PageZoom.helper.ts`) remet le zoom du navigateur à 100 % s'il était zoomé : `maximum-scale=1` posé un instant sur la balise viewport, puis balise d'origine restaurée (on peut toujours zoomer ailleurs dans l'appli).

### Modale « Modifier l'album » refaite
- **En-tête** reprenant la couverture de l'album (dégradé, « MODIFIER L'ALBUM » + titre de l'album, mis à jour en direct pendant la saisie), bouton fermer rond « verre ».
- **Formulaire en sections** (cartes douces avec pastille d'icône + titre) qui défile : « L'essentiel » (titre, résumé), « Où et quand » (pays, lieux, dates), « Thèmes » (tags), « Qui peut voir l'album », « Interactions » (likes / commentaires).
- **Visibilité en 3 cartes à choisir** (Public — tout le monde, même sans compte ; Abonnés — seulement vos abonnés ; Privé — uniquement vous) au lieu d'une liste déroulante.
- **Boutons fixés en bas** (« Annuler » / « Enregistrer »), toujours visibles. **Plein écran sur mobile**, 640px de large sur PC.
- `VoyageFormFields.vue` (utilisé uniquement par cette modale) restructuré en sections, avec un slot pour ajouter des sections ; la page de création d'album n'est pas concernée.

### Sélection multiple et suppression dans la grille d'un album (mobile)
- **Appui long** (~0,45 s, petite vibration) sur une photo de la grille : entrée en **mode sélection**, la photo est cochée. Réservé à qui peut supprimer (propriétaire ou admin), hors réorganisation. Un doigt qui bouge (défilement, pincement des colonnes) annule l'appui long ; pas de menu « Enregistrer l'image » du navigateur.
- En mode sélection : un appui coche / décoche (photo cochée rétrécie avec une coche verte, rond vide sur les autres). Plus aucune photo cochée : on sort du mode.
- **Barre fixe en haut** : ✕ (quitter), « N sélectionnée(s) », « Tout » / « Aucune », et **corbeille** (active dès qu'une photo est cochée).
- Corbeille → `ModalDeletePhotos.vue` : « Supprimer ces N photos ? », suppression définitive ; une requête par photo (route de suppression existante), progression « Suppression 3/8… » sur le bouton ; en cas d'échec partiel, seules les photos réellement supprimées quittent la grille, avec un message d'erreur. Compteur de la vitrine ajusté, et si la couverture faisait partie des photos supprimées, l'album est relu.
- **Onglets Photos / Notes (mobile) collés à la barre du bas** : la position supposait une barre de navigation de 56px pile, ce qui laissait quelques pixels de photos visibles entre les deux barres. Fond des onglets prolongé de 8px vers le bas (ombre pleine couleur surface), caché sous la barre de navigation (z-index supérieur). Même correctif sur la barre d'onglets du profil d'un autre (`AppProfileMobileTabs.vue`, passée à z-index 1001 pour rester au-dessus du fond prolongé des onglets d'album).
- **Modale « Modifier l'album » › Thèmes** : par ordre alphabétique, seuls les 6 premiers affichés ; bouton « Voir plus » (chevron) pour tout afficher, puis « Voir moins ». Si des thèmes cochés sont cachés par le repli, le bouton l'indique (« Voir plus (2 sélectionnés) »). Interrupteurs « Interactions » alignés à droite.
- **Liste des albums (mobile)** : boutons Modifier / Supprimer des cartes d'album cachés au repos, révélés quand on touche la carte — même règle que le bouton de la tranche (état `:hover` posé par le navigateur sur la carte touchée ; seul « Voir l'album » ouvre l'album). Appliqué aux écrans tactiles uniquement (`@media (hover: none)`) ; cachés, ils ne captent pas l'appui. PC inchangé.
- **Liste des albums : mise à jour après « Modifier »** : la carte émettait déjà l'album modifié (`voyage-updated`) mais personne ne l'écoutait. `VoyagesListPage.vue` remplace l'album dans sa liste (fusion avec l'existant, pour garder nombre de photos / propriétaire), ce qui met aussi à jour les filtres (pays, années). Même correctif sur la carte d'album du fil Explorer (`ExploreFeedAlbumCard.vue`).
- Correctif du point précédent : la liste affichée (`displayedVoyages`) n'est recalculée que par `updateFilters()` ; `onVoyageUpdated` le relance après la mise à jour, sinon rien ne changeait à l'écran (titre, dates, couverture, statut public / abonnés / privé).
- **Liste des albums : titre de page** : « Mes albums » sur son profil, « Albums de <nom d'affichage> » sur celui d'un autre (pseudo en attendant / à défaut), en grand avec une pastille d'icône (livre ouvert), et en dessous « N albums · X pays ». PC et mobile.

### Création d'album : 5 étapes au lieu de 7
- **1. « Parlez-nous de votre album »** : titre, dates, résumé (chaque champ affiche sa propre erreur).
- **2. « Où était-ce ? »** : pays et lieux.
- **3. Thèmes** (facultatif), par ordre alphabétique.
- **4. Visibilité** : les mêmes 3 cartes à choisir que la modale de modification (composant partagé `AlbumVisibilityPicker.vue`).
- **5. Photos.**
- **Saisie des lieux** : la virgule sépare et valide les lieux via `delimiters` de `v-combobox` (Vuetify découpe, retire les espaces, vide le champ). Corrige « Paris , » qui ajoutait bien « Paris » mais le réécrivait dans le champ ; marche aussi avec les claviers de téléphone et pour « Paris, Lyon » collé d'un coup. Entrée reste possible. Même comportement dans la modale de modification.
- **Adresses (mobile)** : le bouton « Filtres » (pilule avec texte) devient un bouton rond au même gabarit que le « + » / ScrollToTopButton (anneau gris, bouton primary élevé, icône `mdiTune` conservée), en bas à gauche, à la même hauteur que le bouton de droite (`--fab-bottom`).
- **Fiche adresse en mode sombre** (`AdresseCardSidebar.vue`, mobile et PC) : fin du thème clair forcé (`v-theme-provider` + classe `v-theme--lightTheme`). La fiche suit le thème : fond et pied de fiche `surface`, textes du thème, piste des barres de notes `on-surface` à 12 %, contour des barres, bordures et barre de défilement aux couleurs du thème, adresse en `text-medium-emphasis`. Sur la photo de couverture (catégories, titre, boutons fermer / actions) : blanc fixe `#fff`.
- **Fiche adresse › actions** : « Mettre en top adresse » devient « Afficher sur la vitrine », et « Retirer des top adresses » devient « Retirer de la vitrine » ; messages de confirmation alignés (« Adresse affichée sur votre vitrine ! » / « Adresse retirée de votre vitrine. »).
- **Explorer › carte de la communauté** : titre « Photos de la communauté » et sous-titre « Toutes les photos publiques & géolocalisées des albums publics de la communauté », dans une carte flottante translucide centrée en haut de la carte (titre et sous-titre centrés, titre en 1rem) — la carte garde tout l'écran et reste manipulable autour.

## Nouvelle fonctionnalité : « Défi » quotidien (inspiré de FactMap)

> Statut : **les 5 étapes sont faites** (serveur, écran de jeu, page Défi + navigation, résultats, badges + admin). Pas encore testé en conditions réelles avec plusieurs joueurs. Décisions validées avec l'utilisateur le 16/10/2026.

### Principe
- Chaque jour à **minuit (heure de Paris)**, **5 photos géolocalisées d'albums publics** sont tirées au hasard. Les mêmes 5 photos pour tout le monde.
- Jouable par **tout utilisateur connecté**. Une seule tentative par jour de défi.
- On peut aussi jouer **les jours précédents du mois en cours** (une tentative chacun).
- Si une de ses propres photos est tirée, l'utilisateur joue quand même, normalement (aucun traitement spécial).
- Pas de limite de temps.

### Déroulé d'une partie : 5 rounds, un par photo, sur une carte du monde en fond
Score de départ : 0. Chaque round a 3 étapes, **la bonne réponse est révélée après chaque étape** (celui qui s'est trompé de pays peut encore tenter le lieu en le sachant) :
1. **Continent** — on clique un pays sur la carte, tout son continent s'allume = le choix. Bon continent : **100 pts**, sinon 0.
2. **Pays** — on clique un pays, il s'allume. Bon pays : **300 pts** ; pays **limitrophe** de la bonne réponse : **100 pts** ; plus loin : 0.
3. **Lieu précis** — on pose un repère. **600 pts − 2 pts par km d'écart** (minimum 0, donc 0 au-delà de 300 km) ; **moins de 1 km d'écart = 600 pts** (sinon le maximum serait inatteignable).
- Maximum : 1000 pts par round, **5000 par partie**.
- Fin de round : récapitulatif sur la carte (sa réponse, la bonne, l'écart en km, points de chaque étape). Le titre de la photo n'est jamais affiché pendant le jeu.
- Continents : 6 — Afrique, Amérique du Nord (avec Amérique centrale et Caraïbes), Amérique du Sud, Asie, Europe, Océanie. Pays transcontinentaux (Russie, Turquie…) rattachés à un seul continent (choix figé dans les données).

### Fin de partie et résultats
- Score final, détail par round.
- **Classement du jour** (tout le monde, filtre « Abonnements »), **répartition des scores**, et pour chaque photo, **les réponses des autres joueurs sur la carte**. Rien de tout ça n'est visible avant d'avoir joué ce jour-là.
- **Classement du mois** à côté de celui du jour.
- Partie quittée en cours : progression sauvegardée côté serveur, reprise au même round/étape, jamais de seconde tentative.

### Page « Défi » (nouvel onglet de la barre du bas mobile, 5e bouton ; lien aussi dans la navigation PC)
- **Calendrier du mois** en cases, avec « Mois Année » au-dessus.
  - Jour **déjà joué** : case **noire** avec le **score** de l'utilisateur ce jour-là.
  - Jour **jouable non joué** (passé du mois ou aujourd'hui) : case **blanche** avec le nom du jour (ex. « lun. 12 »).
  - **Jours à venir** : cases **grisées**, non cliquables.
- Clic sur une case : ouvre le défi de ce jour (partie, ou résultats si déjà joué).
- **Pastille « NEW » violette** en haut à droite de l'icône Défi dans la barre du bas, dès qu'un nouveau défi est disponible (minuit), tant que l'utilisateur n'a pas ouvert l'onglet ce jour-là.
- **Admin** : peut désactiver le défi d'un jour ; la page affiche alors à tous un message d'information à la place du défi.

### Badges
- « Score parfait » (5000 sur une partie), « Série de 7 jours » (7 jours consécutifs joués), « À moins de 1 km » (un lieu trouvé à moins de 1 km).
- Ce sont des **succès ponctuels**, pas des paliers bronze/argent/or comme les badges actuels (`lib/badges.ts`) : nouvelle catégorie à part dans la page Badges.

### Données et sécurité
- **Frontières des pays** (Natural Earth, résolution à choisir selon le poids, ~1 à 3 Mo) servies en fichier statique : affichage et clic sur la carte. Côté serveur, le pays et le continent de chaque photo tirée sont calculés par point-dans-polygone (photo en bord de mer hors des frontières simplifiées : pays le plus proche) ; **voisins** pré-calculés à partir des frontières.
- **Anti-triche** : les photos du défi sont servies par une route neutre (`/api/challenges/:date/rounds/:n/photo`), jamais par leur URL R2 (le nom de dossier de l'album révèle souvent le lieu) ; ni coordonnées, ni pays, ni continent, ni titre envoyés au navigateur avant la réponse ; **tous les scores calculés côté serveur**.
- **Tirage** : uniquement albums publics, photos géolocalisées ; au plus 1 photo par album et par utilisateur, pays variés ; priorité aux photos en vitrine / les plus aimées.
- Tables prévues : `daily_challenges` (date, désactivé, message), `daily_challenge_photos` (date, rang, photo, pays, continent, lat/lng figés au tirage), `challenge_attempts` (utilisateur, date, étape en cours, score), `challenge_answers` (tentative, round, étape, réponse, points).

### Découpage prévu
1. Données géo (frontières, continents, voisins) + tables + tirage quotidien (tâche à minuit, et à la demande si absent) + routes de jeu (photo, réponse d'étape → points + révélation) avec calcul serveur.
2. Écran de jeu : carte, 3 étapes par round, révélations, récapitulatif de round, reprise de partie.
3. Page Défi : calendrier du mois, onglet de la barre du bas + pastille NEW, lien PC.
4. Résultats : classement du jour / du mois, répartition, réponses des autres sur la carte.
5. Badges, désactivation admin + message.

#### Étape 1 faite : fondations serveur du Défi
- **Données géo** : `backend/scripts/buildChallengeGeo.mjs` (à relancer sur `ne_50m_admin_0_countries.geojson` **et** `ne_10m_admin_0_countries.geojson` pour regénérer) produit `backend/data/challenge/countries.json` (code ADM0_A3, nom français, continent, voisins, frontières 1:10m de chaque partie et son continent ; cf. « Frontières plus précises », 2026-11-24) et `public/challenge/countries.geojson` (carte du jeu, ~1,7 Mo / ~570 Ko compressé). Outre-mer français et néerlandais rattachés à leur vrai continent (Réunion → Afrique, Guyane → Amérique du Sud, Antilles → Amérique du Nord), découpés en entités séparées sur la carte. Turquie → Europe. Antarctique hors continents.
- **`lib/challengeGeo.ts`** : `placeAt(lat, lng)` (pays + continent de la partie ; en mer, pays le plus proche), `getCountry`, `haversineKm`.
- **Tables** (`server.ts`) : `daily_challenges`, `daily_challenge_photos` (réponse figée au tirage), `challenge_attempts` (une par utilisateur et par jour, position courante, score), `challenge_answers`.
- **Routes** (`routes/challenges.ts`) :
  - `GET /api/challenges/month` : calendrier du mois en cours (joué + score / en cours / jouable / à venir / désactivé).
  - `GET /api/challenges/:date` : tire le défi du jour à la première demande (pas de tâche planifiée), renvoie l'état de la partie ; seules les étapes jouées sont révélées. Moins de 5 photos jouables : pas de défi (404 `no_challenge`).
  - `POST /api/challenges/:date/answer` `{ round, step, continent | countryCode | latitude+longitude }` : uniquement l'étape en cours (verrou `FOR UPDATE`, pas de double comptage), points calculés côté serveur, renvoie points, total, bonne réponse, étape suivante.
  - `GET /api/challenges/:date/rounds/:round/photo` : photo relayée (URL neutre), sans session (balise `<img>`).
- **Tirage** : une photo par album public (vitrine puis likes en priorité), jamais déjà tirée un autre jour, pondération vitrine / likes, pas deux fois le même utilisateur ni le même pays (contraintes relâchées si besoin).
- Tests : `routes/challenges.scoring.test.ts` (points des 3 étapes, seuil 1 km, outre-mer, photo en mer).
- ⚠️ Les tables sont créées au démarrage du backend, et le défi du jour tiré à la première ouverture — à garder en tête puisque le backend local utilise la même base que la prod.

#### Étape 2 faite : écran de jeu
- Routes `/defi` (page provisoire « Jouer » → défi du jour, remplacée par le calendrier à l'étape 3) et `/defi/:date` (`ChallengeGamePage.vue`). Service `challengeService.ts`.
- **Mise en page** : mobile, plein écran au-dessus du bottom nav (en-tête, photo ~32 % de la hauteur, carte, panneau du bas) ; PC, photo + panneau à gauche, carte à droite. Exclu du « tirer pour rafraîchir ».
- **En-tête** : retour aux défis, « Round x/5 », pastilles Continent / Pays / Lieu (étape en cours en vert plein), score cumulé.
- **Photo** : appui = plein écran avec zoom (visualiseur photo, sans détails ni actions).
- **Carte** (`ChallengeMap.vue`, Leaflet + `public/challenge/countries.geojson` + fond OSM) : étape 1, toucher un pays allume tout son continent ; étape 2, le pays ; étape 3, toucher la carte pose le repère. Étape 2 cadrée sur le continent révélé, étape 3 sur le pays révélé.
- **Panneau** : question + barème, sélection courante, « Valider ». Après validation : points (vert plein / orange partiel / rouge zéro), « Bonne réponse ! » / « Pays voisin ! » / « Raté » / « À 12 km du lieu », la bonne réponse, et sur la carte bonne réponse en vert, mauvaise en rouge (étape 3 : repère vert relié au sien par un pointillé). Bouton « Étape suivante » / « Photo suivante » / « Voir mon score ».
- **Reprise** : une partie rouverte repart au round / à l'étape en cours (état serveur). Réponse refusée car désynchronisée (autre onglet) : l'état est rechargé.
- **Fin** : score / 5000, détail de chaque round (vignette, points par étape, total). Classement : étape 4.
- Défi désactivé ou absent : message à la place du jeu.
- **Refonte de l'écran de round** (retour utilisateur) :
  - **Carte en plein écran**, fond OSM en **noir et blanc** (filtre sur les tuiles seulement : continent / pays sélectionnés, bonne / mauvaise réponse et repères restent en couleur).
  - **En haut**, par-dessus la carte : la question de l'étape en titre et le barème en sous-titre, centrés, sur un **fond semi-opaque** flouté ; bouton retour à gauche.
  - **En bas**, au-dessus du menu principal : carte flottante avec l'action (sélection + « Valider », puis points + résultat + « Étape suivante / Photo suivante / Voir mon score ») et la **barre de progression** (« Round 2 / 5 · Pays », « 1 250 / 5 000 », avancement par étape).
  - **Photo façon BeReal** : vignette (96×128 mobile, 170×226 PC, bord blanc) en bas à droite au-dessus de la barre. Un appui **inverse** : photo en grand (fond noir, bouton loupe = plein écran avec zoom) et **fausse carte** en vignette (tuile du monde en noir et blanc) ; un nouvel appui revient à la carte, toujours montée derrière, donc **sélections conservées**. Nouvelle photo = retour à la carte.
  - Cadrage de la carte (continent / pays révélé, repères) calculé sur la zone visible entre les calques ; zoom (PC) en haut à droite et mention OpenStreetMap en bas à gauche, hors des calques.
- **Carte du Défi bornée au nord et au sud** : `maxBounds` (latitudes ±85, bord dur `maxBoundsViscosity: 1`), libre d'est en ouest ; zoom minimal ajusté à la hauteur de l'écran pour que la carte remplisse toujours toute la hauteur (pas de vide au-dessus du pôle Nord ni sous l'Antarctique).

#### Étape 3 faite : page Défi et navigation
- **Barre du bas (mobile)** : 5e bouton « Défi » (icône repère avec point d'interrogation, `mdiMapMarkerQuestionOutline` — le trophée est déjà celui des badges), actif sur `/defi` et `/defi/:date`. **Navigation PC** : lien « Défi » après « Planifier un voyage ».
- **Pastille « NEW » violette** (`#7c3aed`) en haut à droite de l'icône (et du lien PC) tant que l'onglet n'a pas été ouvert le jour même (`useChallengeNewBadge`, date du jour de Paris mémorisée dans le navigateur, relue chaque minute pour le passage de minuit). Ouvrir l'onglet ou la page `/defi` la fait disparaître.
- **Page `/defi`** (`ChallengesPage.vue`) : titre « Défi du jour » ; carte « Aujourd'hui » mise en avant (« Jouer le défi du jour » / « Reprendre la partie » / score si terminé / indisponible) ; **calendrier du mois** (« Octobre 2026 », semaines du lundi au dimanche) :
  - jour **joué** : case noire (inversée en mode sombre) avec le score ;
  - jour **à jouer** : case blanche avec le nom du jour (« lun. ») et la date ;
  - **en cours** : pastille orange ; **désactivé** : case grisée avec une icône, cliquable (message) ;
  - **jours à venir** : grisés, non cliquables ; aujourd'hui entouré en vert.
  - Légende sous le calendrier. Un appui ouvre `/defi/AAAA-MM-JJ` (partie, reprise ou score).

#### Étape 4 faite : résultats
- Backend : `GET /api/challenges/:date/results` (seulement si sa propre partie est terminée, sinon 403 `not_completed`) : classement du jour (ex æquo au même rang, départage à l'heure de fin), abonnement de chaque joueur (filtre), rang et score de l'utilisateur, moyenne, répartition par tranches de 500, et par photo la bonne réponse + le lieu proposé par chaque joueur (distance, points). `GET /api/challenges/leaderboard/month` : classement du mois (somme des défis terminés, nombre de défis).
- Écran de fin (`ChallengeResults.vue`) : score / 5 000, « 3e sur 12 joueurs · moyenne 2 840 », puis 4 onglets :
  - **Mon score** : chaque photo (vignette, points par étape, total) ;
  - **Classement** : Jour / Mois, Tous / Abonnements (soi-même toujours inclus), podium or / argent / bronze, sa ligne surlignée ;
  - **Répartition** : histogramme horizontal, sa tranche en couleur ;
  - **Réponses** : sélecteur de photo, bonne réponse (pays · continent), carte noir et blanc avec le lieu exact (repère vert) et la pastille (initiale) de chaque joueur reliée au lieu exact, liste triée par distance.

#### Étape 5 faite : badges et admin
- **Succès du Défi** (`lib/challengeAchievements.ts`, renvoyés avec le profil, `challengeAchievements`) : « Score parfait » (5 000), « Série de 7 jours » (7 jours de défi consécutifs terminés, même à cheval sur deux mois), « À moins de 1 km ». Affichés en disques violets à côté des autres badges (profil, barre latérale) et dans une section « Défi quotidien » de la page Badges (verrouillés en gris).
- **Admin** (`AdminChallengeCard.vue`, page Admin, section « Défi quotidien ») : choix du jour (aujourd'hui par défaut), état (photos tirées, joueurs), interrupteur « Désactiver le défi de ce jour », message affiché à tous (300 caractères). Routes `GET / PUT /api/admin/challenges/:date`. Un jour désactivé avant tout tirage puis réactivé reçoit ses photos à la réouverture suivante.
- **Étape « Lieu » : cadrage après validation** : le repère du joueur et le lieu exact sont placés aux extrémités de la zone visible (`fitBounds` sur le trait qui les relie, zoom max 16 au lieu de 12). Corrige le dézoom complet : un repère posé sur une copie du monde (carte répétée d'est en ouest) avait une longitude hors de −180°/180°, le trait faisait le tour de la Terre. Longitude du repère ramenée entre −180° et 180° avant envoi, repère affiché sur la copie la plus proche de la vue, lieu exact placé sur la copie la plus proche du repère.
- **Lieu exact = vignette de la photo** : sur la carte du jeu (après validation de l'étape « Lieu ») et sur la carte des réponses des résultats, le lieu exact n'est plus un repère vert mais la vignette de la photo du round qui pointe dessus (même vignette que la carte de la communauté / le globe, `buildPhotoMarkerIcon`, au premier plan). Marge haute du cadrage augmentée (~50 px) pour que la vignette ne passe pas sous la question. Texte du résultat : « La vignette de la photo indique le lieu exact. »
- **Retours sur le jeu et les résultats** :
  - En jeu, résultat d'étape affiché **sur son maximum** (« 0 / 100 », « 100 / 300 », « 450 / 600 ») ; plus de texte « La vignette de la photo indique le lieu exact ».
  - Fin de partie : bouton **« ← Défis »** en petite pastille tout en haut ; **3 onglets** (« Réponses » supprimé) :
    - **Mon score** : par photo, total « x / 1 000 » et chaque étape nommée avec ses points sur le maximum (« Continent 100/100 · Pays 100/300 · Lieu 450/600 · 12 km », vert / orange / rouge) ; dessous, **carte « Mes repères »** : les 5 lieux exacts (vignettes des photos), mon repère pour chacun (pastille numérotée), pointillé et distance au milieu.
    - **Classement** : Jour / Mois, toujours **tous les joueurs** (filtre Abonnements retiré).
    - **Répartition** : **courbe lissée** des scores du jour (densité), axe 0 → 5 000, point **« VOUS »** sur la courbe à son score, « **Mieux que X % des joueurs ce jour-là** » (« Vous êtes le premier joueur de ce défi » si seul) — inspiré de FactMap.
- **Carte « Mes repères » : zoom sur une photo** : un appui sur une vignette (ou sur son repère numéroté) cadre la carte sur cette paire, vignette et repère aux deux bords (zoom max 16, marge haute pour la vignette) ; bouton « Tout voir » (en haut à droite) pour revenir à la vue d'ensemble des 5 photos.
- **Fin de partie : 2 onglets** — « Mon score » et « Classement » ; l'onglet Classement montre la **courbe de répartition** en haut puis le **classement du jour de ce défi** (plus de choix Jour / Mois). Liste de classement factorisée (`ChallengeRankingList.vue`).
- **Page `/defi`** : **« Classement de octobre »** sous le calendrier (total des points des défis terminés ce mois-ci, nombre de défis joués, podium, sa ligne surlignée).
- **Correctif du dézoom à l'étape « Lieu »** (cause réelle) : après validation, la page recalculait `focus` (nouvel objet) en ajoutant l'étape jouée, ce qui relançait le cadrage sur le pays révélé par-dessus le zoom sur le repère + lieu exact. Le cadrage ne se relance plus que si le continent / pays visé change vraiment (comparaison par valeur).
- **Israël fusionné dans la Palestine** (demande explicite) : `MERGED_INTO = { ISR: 'PSX' }` dans `buildChallengeGeo.mjs` — un seul pays « Palestine » sur la carte (Israël non sélectionnable), une photo prise à Tel-Aviv ou Jérusalem a pour réponse la Palestine, voisins recalculés (Égypte, Jordanie, Liban, Syrie). Alias serveur `ISR → PSX` (`resolveCountryId`) pour les défis déjà tirés avec l'ancien code. Le trait de l'ancienne frontière reste visible à l'intérieur du pays (deux contours dans la même entité).
- **Navigation** : « Défi » placé entre « Explorer » et « Planifier », dans la barre du bas (mobile) comme dans la navigation PC.
- **Pastille « NEW » du Défi : nouvelle règle** — affichée tant que l'utilisateur **n'a pas commencé** le défi du jour (et non plus jusqu'à l'ouverture de l'onglet). Statut lu sur le serveur (statut du jour dans `GET /api/challenges/month` : `playable` = pas commencé), relu au chargement / à la connexion / à minuit / en revenant sur la page Défi, et masqué dès la première réponse donnée (`markChallengeStarted`). Pas de pastille si le défi du jour est désactivé ou si le serveur est injoignable. Fin de la mémorisation dans le navigateur.
- **Explorer › Fil d'actualité, publication d'album** : seule la carte de l'album reste (plus de résumé ni de bandeau de mini-photos dessous) ; styles et code associés retirés.
- **Détail d'un album, likes et commentaires désactivés** : le bloc qui les contient n'est plus affiché vide ; il n'apparaît que s'il a quelque chose à montrer (likes ou commentaires actifs, réorganisation en cours, ou onglets Photos / Notes sur PC).

### Paramètres : refonte de « Informations générales », « Modifier mon profil », « Paramètres du compte »
- Même langage visuel pour les trois (styles globaux `assets/styles/scss/components/settingsSections.scss`) : **en-tête de section** (pastille d'icône verte en dégradé, titre, phrase d'explication), **cartes groupées** sous un petit libellé en capitales, **lignes régulières** (pastille d'icône, libellé + valeur / explication, action ou chevron à droite), **zone de danger** à bordure rouge. Mobile et PC ; plus de titre en double sur mobile.
- **Informations générales** (`HomeAccountInfo.vue`) : carte d'identité (photo, nom affiché, @pseudo), puis « Identifiants » : nom d'utilisateur (« Non modifiable »), adresse e-mail, mot de passe (ligne cliquable « Modifier › » → modale de changement).
- **Modifier mon profil** (`SettingsProfileInfo.vue`) : « Votre profil » (aperçu en direct photo + nom tel qu'il apparaîtra, champ nom affiché, aide « vide = nom d'utilisateur »), « Bio » (compteur x / 500, rouge au-delà), « Centres d'intérêt photo » (par ordre alphabétique, nombre de sélectionnés) ; « Enregistrer » actif seulement s'il y a des modifications (« Modifications non enregistrées » / « Tout est enregistré »).
- **Paramètres du compte** (`SettingsAccountOptions.vue`) : « Confidentialité » (Compte privé), « Affichage » (Masquer les boutons tutoriel), interrupteurs alignés à droite ; « Mon réseau » (Mes abonnés / Mes abonnements, avec leur nombre, ouvrent la liste) ; « Zone de danger » (Supprimer mon compte, bouton rouge contour).
- **Explorer** : le sous-menu « Globe de la communauté » s'appelle désormais « Photos de la communauté » (panneau Explorer mobile et barre latérale PC), comme le titre de la page.
- **Ordre du panneau Explorer** (mobile, et barre latérale PC) : 1re ligne « Fil d'actualité » (tuile large) ; 2e ligne « Photos de la communauté » et « Adresses de la communauté » ; 3e ligne « Rechercher par thème » et « Utilisateurs ».
- **Explorer › Rechercher par thème** : propriétaire de chaque photo (avatar + nom) dans une pastille semi-opaque floutée en bas à gauche de la photo, nom en blanc fixe (avant : nom invisible en mode sombre, la couleur de thème « white » valant #1a1a1a).
- **Explorer › Rechercher par thème, photo ouverte** : on peut **faire défiler les résultats** (précédent / suivant = photos de la recherche, dans l'ordre affiché, y compris celles chargées en défilant), au lieu d'une photo isolée. **Ouverture immédiate**, sans l'écran de chargement plein écran qui s'affichait le temps de récupérer les détails : la photo s'ouvre avec ce que la page connaît déjà, et les détails complets (carte, EXIF) de chaque résultat sont chargés en arrière-plan (chaque album une fois, en parallèle) puis remplacent les versions allégées dans le visualiseur encore ouvert (`openFeedPhotoList`, watch de `photos` dans `ModalOpenPhoto.vue`).

### Écran dédié au démarrage du serveur (cold start Render)
- **`ColdStartScreen.vue`** remplace l'ancien voile sombre semi-transparent (`ColdStartOverlay.vue`, supprimé) posé par-dessus une page à moitié chargée : écran **plein écran opaque** aux couleurs du thème — logo avec ondes animées, « Le serveur se réveille… », explication (veille après 15 min sans visite, réveil en 30 à 50 s, la page s'affichera toute seule), barre de progression indicative (sur ~45 s, plafonnée à 95 %) et **temps écoulé** ; au-delà d'une minute, message rassurant + bouton « Recharger la page ».
- **Redirection automatique** (`coldStartStore.ts`) : une fois l'écran affiché (requête API en attente depuis plus de 4 s), le serveur est **interrogé toutes les 3 s** (`/api/settings/registrations-enabled`, avec le fetch d'origine, non compté). Dès qu'il répond — ou qu'une requête de l'appli reçoit une réponse — l'écran se ferme et l'on retrouve la page demandée ; si des requêtes ont échoué (erreur réseau) pendant l'attente, la page est **rechargée** pour être complète.
- Détection étendue aux requêtes **axios** (session, likes, commentaires…), en plus de fetch (`main.ts`) ; mêmes exclusions (uploads FormData, requêtes hors API).
- **Explorer › Utilisateurs : nouvelle carte** (`ExploreUserCard.vue`) — carte de profil : **couverture** (mosaïque de la vitrine : 1, 2 ou 3 photos — une grande + deux petites — et « +N » s'il y en a plus ; **sans vitrine**, bandeau dégradé aux couleurs de l'app avec un motif de points), **photo de profil** ronde à cheval sur la couverture (liseré), **nom**, **@pseudo** (si un nom affiché existe), **badges** (ligne absente s'il n'y en a aucun), **bio** (2 lignes), **centres d'intérêt photo** (3 + « +N », pastilles vertes). Chaque bloc n'apparaît que s'il a du contenu ; pastille « Vous » sur sa propre carte ; légère élévation au survol. Remplace le mini-carrousel de photos 3 par 3.
- **Carte utilisateur (retour)** : la couverture redevient un **carrousel** de la vitrine (3 photos par page, défilement natif au doigt avec arrêt sur chaque page, flèches au survol sur PC, points de page au-dessus de la photo de profil) au lieu de la mosaïque. **Centres d'intérêt** : tous affichés jusqu'à 6, au-delà les 5 premiers + « +N » (il n'y a aucune limite au nombre de centres d'intérêt qu'un utilisateur peut choisir, jusqu'aux 57 proposés).
- **Écran de démarrage : barre en %** (au lieu du temps en secondes) — progression simulée à **vitesse variable** (allure lente / normale / rapide tirée au hasard toutes les ~2 s, ~90 % en ~45 s). **Serveur prêt avant la fin** (ex. à 60 %) : l'écran reste affiché, la barre file jusqu'à **100 %** (< 1 s), courte pause, puis l'app (rechargée si des requêtes ont échoué). **Toujours rien à 90 %** : progression **très ralentie** (tend vers 99 %, jamais 100 tant que le serveur n'a pas répondu). Message + « Recharger la page » toujours après 1 min réelle.
- **Écran de démarrage (retour)** : texte réduit au seul titre « Le serveur est en cours de démarrage » (explication retirée) ; vitesse de croisière de la barre ×1,5 (~90 % en ~30 s au lieu de ~45 s).
- **Profil › meilleures adresses, bouton de retrait** (son propre profil) : rond noir bien opaque (80 %), sans bordure ni contour, plus de passage au rouge au survol (léger enfoncement à l'appui seulement) ; croix en blanc fixe (lisible aussi en mode sombre).
- **Profil › photo de profil (son propre profil)** : un appui n'ouvre plus directement le choix d'une nouvelle photo ; il assombrit la photo et affiche **2 boutons ronds** — modifier (appareil photo) et supprimer (rouge, seulement si une photo existe). Un appui en dehors (ou à nouveau sur la photo) les masque. La croix de suppression toujours visible au-dessus de la photo est retirée. Même principe que la couverture du profil.
- **Profil › couverture (mobile)** : les 2 boutons affichés après un appui sur la couverture se masquent désormais aussi quand on appuie **ailleurs** sur la page (et plus seulement en appuyant à nouveau sur la couverture).

### Inscription : plus de date de naissance
- Champ « Date de naissance » retiré du formulaire d'inscription (étape identité) ; plus envoyé (`RegisterPayload`), plus exigé ni vérifié côté serveur (fin de la règle « entre 18 et 150 ans », `invalid_birth_date` retiré).
- Base : `pending_registrations.birth_date` n'est plus obligatoire (créée nullable, `DROP NOT NULL` sur les bases existantes) ; les colonnes `birth_date` sont conservées pour les comptes déjà créés mais ne sont plus remplies ni lues.

### Création / modification d'album : résumé facultatif, thèmes avec recherche et catégories
- **Résumé facultatif** (création et modification, frontend et backend) : placeholder « Facultatif — décrivez votre album en quelques mots… » ; plus de « Le résumé est requis » ; limites (longueur / lignes) vérifiées seulement s'il y en a un ; résumé vide enregistré à `NULL` (le bloc résumé du détail d'un album est déjà masqué sans résumé).
- **Étape « Thèmes » de la création** : bouton **« Passer cette étape »** (pastille pointillée verte, flèches qui glissent au survol) juste sous le titre, tant qu'aucun thème n'est choisi.
- **Sélecteur de thèmes** (`InterestPicker.vue`, création et modale de modification) : **barre de recherche** (insensible aux accents) ; **catégories** en pastilles défilantes — Tous, Voyage, Nature & paysages, Villes & patrimoine, Sports & activités, Personnes & événements, Animaux, Saveurs, Styles & techniques (`INTEREST_CATEGORIES`, chaque thème dans une seule catégorie, nombre de thèmes cochés par catégorie) ; thèmes cochés toujours rappelés en haut (« 3 sélectionnés », croix pour retirer) ; ordre alphabétique. Remplace le repli « Voir plus / Voir moins » de la modale.
- **Détail d'un album › réglages** : l'action « Modifier l'album » s'appelle « Modifier les infos de l'album ».

### Envoyer ses photos depuis son téléphone (QR code, sans connexion)
- **Cas d'usage** : album créé / ouvert sur PC, photos sur le téléphone.
- **PC** :
  - « Ajouter des photos » (détail d'un album) : carte « Vos photos sont sur votre téléphone ? » → **fenêtre QR code** (`ModalPhoneUpload.vue`) : QR code (bibliothèque `qrcode`), « Valable encore 28 min », « Copier le lien », compteur **« 3 photos reçues »** en direct (l'album est relu toutes les 4 s et la page se met à jour à chaque arrivée, couverture comprise), « Nouveau QR code » à l'expiration.
  - **Création d'album, étape Photos**, sans photo choisie : « Vos photos sont sur votre téléphone ? Créez l'album maintenant et envoyez-les en scannant un QR code » → album créé sans photos, ouverture de sa page avec la fenêtre QR code (`?telephone=1`).
- **Téléphone** : page publique **`/envoi/<jeton>`** (`PhoneUploadPage.vue`) : logo, « Ajouter des photos à <album> », nombre de photos de l'album, « Choisir mes photos » (galerie, images seulement), aperçu en grille (retrait possible), « Envoyer X photos » par lots de 5 avec progression, confirmation « X photos ajoutées ! », possibilité d'en envoyer d'autres ; lien expiré : message « Générez un nouveau QR code depuis votre album sur ordinateur ».
- **Sécurité** (backend `routes/uploadLinks.ts`) : `POST /api/voyages/:voyageId/upload-link` (session + propriétaire) → jeton signé, portée dédiée `album-upload` (jamais accepté comme session, une session jamais acceptée comme lien), **valable 30 min**, qui ne permet que d'ajouter des photos à CET album. `GET /api/upload-links/:token` (infos de l'album) ; `PUT /api/upload-links/:token/photos` : jeton vérifié (et album toujours au même propriétaire) **avant** la réception des fichiers, puis même traitement que l'ajout depuis l'album (`addPhotosToVoyage`) au nom du propriétaire — mêmes règles (images, 100 photos / 1 Go par album, quota). Lien invalide / expiré : 410. Tests : `uploadLinks.test.ts`.
- **Écran de démarrage dès l'ouverture** (`probeAtStartup`, appelé dans `main.ts`) : à l'ouverture de l'app, le serveur est interrogé immédiatement ; s'il ne répond pas en **1,5 s** (ou en erreur), l'écran de démarrage s'affiche directement, au lieu de l'écran de chargement habituel pendant 4 s ; s'il répond, rien ne s'affiche. Pendant la navigation, la détection reste à 4 s (requête qui traîne), pour ne pas faire clignoter l'écran sur une page simplement lente.
- **Détail d'un album, en-tête PC refait** (mobile inchangé) : **3 colonnes égales** — couverture (300 px de haut, coins arrondis, retour aux albums en haut à gauche, changer la couverture en haut à droite pour le propriétaire) | **infos** (badge de visibilité, titre, dates · nombre de jours, chips photos / pays / lieux, boutons « Partager » et « Télécharger » avec libellé) | **résumé** (carte de la hauteur de la couverture, défilement si long). **Sans résumé** : couverture 1/3, infos 2/3. La **carte** passe sur toute la largeur, sous les 3 colonnes.
- En-tête PC : bouton « Télécharger » au même style que « Partager » (tonal).
- **En-tête PC (retour)** : 1re ligne couverture (1/3) | infos (2/3) ; 2e ligne **résumé | carte à 50/50** — résumé seul ou carte seule : toute la largeur ; ni l'un ni l'autre : pas de 2e ligne. Résumé limité à la hauteur de la carte (340 px), défilement au-delà.
- **Envoi depuis le téléphone** : la page ouverte par le QR code affiche le conseil « Comment ajouter ses photos sans perdre leur géolocalisation » (`PhotoGeoTipAlert`, consignes Android / iPhone, comme à la création d'un album), tant qu'aucune photo n'est choisie.

## Album : sélection multiple sur PC + zoom photo sur PC

- **Sélection (PC)** : comme sur mobile, pour le propriétaire / admin. Case ronde en haut à gauche de chaque photo au survol ; un clic la coche et entre en mode sélection (un clic sur une photo la coche alors au lieu de l'ouvrir). Entrée aussi via « Sélectionner des photos » dans le menu réglages de l'album. Photo cochée : légèrement rétrécie sur fond teinté.
- **Barre de sélection** (mobile + PC) : fixe en haut, **fond primary, textes et icônes blancs** pour être bien visible ; quitter, compteur, Tout / Aucune, supprimer.
- **Zoom (PC)** dans la visionneuse : molette = zoom centré sur la souris (×1 à ×4), double-clic = ×2,5 sur le point cliqué / retour à la normale, glisser pour déplacer l'image zoomée (bornée, jamais de bord vide). Curseur loupe puis main. Réinitialisé au changement de photo.

- « Aucune » dans la barre de sélection décoche tout **sans quitter** le mode sélection (on sort avec la croix).

- Onglet « Notes de voyage » renommé « Notes ».

## Notes : édition par bloc plus visible sur PC

- L'édition bloc par bloc existait déjà sur PC mais le crayon seul passait inaperçu. Sur PC, l'en-tête du jour affiche un bouton tonal « Modifier » (ou « Ajouter une note » si le jour n'en a pas) ; sur mobile, l'icône crayon reste.
- Propriétaire (mobile + PC) : un clic sur la bulle de note ou sur « Pas de note pour ce jour. Cliquez pour en ajouter une. » ouvre aussi l'édition du bloc (survol teinté).

- Onglets PC « Toutes les photos » / « Notes » : sélecteur segmenté sans contour (fond teinté, hauteur = boutons), onglet actif primary plein jusqu aux bords (plus de liseré noir/blanc), texte blanc #fff.

## Déplacer / copier des photos vers un autre album

- **Qui** : propriétaire uniquement (ni admin, ni visiteur), des deux albums.
- **Où** : barre de sélection (mobile + PC), bouton dossier-flèche à côté de la corbeille ; visualiseur ouvert depuis la page de l'album, action « Déplacer » (barre mobile) / « Déplacer / copier vers un album » (menu du panneau PC).
- **Modale** (`ModalTransferPhotos.vue`) : sélecteur Déplacer (défaut) / Copier avec explication, liste des autres albums du propriétaire (couverture, titre, nb de photos, Privé/Abonnés), recherche si > 6 albums, albums sans assez de place grisés. Avertissement si des photos « à la une » sont déplacées vers un album non public. Toast « N photos déplacées/copiées vers « X » ».
- **Backend** `POST /api/voyages/:folder/photos/transfer` `{ mode, targetVoyageId, photoIds }` :
  - **Déplacer** : la ligne change d'album (même `photos.id` → likes, commentaires, notifications suivent), fichier R2 inchangé. Prend la visibilité de l'album cible ; cible privée / abonnés → retirée d'« à la une » (même règle que le changement de visibilité d'un album). Couverture déplacée → la 1re photo restante devient la couverture de l'album d'origine.
  - **Copier** : copie R2 côté serveur (CopyObject, nouveau fichier : supprimer l'original ne casse pas la copie) + nouvelle ligne ; compte dans le quota 10 Go ; sans likes/commentaires, jamais couverture ni « à la une ».
  - Limites : 100 photos / 1 Go par album cible ; photos ajoutées à la fin ; album cible sans couverture → la 1re photo arrivée la devient.

## Défi : photos indépendantes des albums + respect des auteurs

- **Copie propre au défi** : au tirage, les 5 images sont copiées (R2 CopyObject) dans `photos/challenges/<date>/`. Le défi du jour et son historique ne dépendent plus des albums (suppression, déplacement…). Défis déjà tirés : copiés au démarrage du serveur (backfill) ; ceux dont la photo a déjà été supprimée sont marqués retirés.
- **Retrait** (photo / album supprimé, album passé en privé ou abonnés, photo déplacée vers un album non public, réglage « Ne pas utiliser mes photos dans le défi ») :
  - défi du jour : la copie reste jusqu'à minuit (`retire_pending`) pour que tout le monde joue la même partie, puis elle est effacée ;
  - jours passés : effacée tout de suite ;
  - album repassé en public / réglage désactivé avant minuit : retrait annulé.
  - Une photo retirée est remplacée par une image « Photo retirée par son auteur » ; réponses et points inchangés.
- **Suppression du compte** : copies effacées immédiatement, même pour le défi du jour.
- **Avertissement** dans les modales de suppression (photo, sélection, album) : « Cette photo fait partie du défi du jour : elle y restera visible jusqu'à minuit, puis en sera retirée. » (`GET /api/challenges/today/my-photos`).
- **Réglage** Paramètres › Confidentialité : « Ne pas utiliser mes photos dans le défi » (`users.challenge_opt_out`), exclu du tirage.
- **Notification** à l'auteur : « Une de vos photos est dans le défi du jour ! Saurez-vous la retrouver ? » (type `challenge_photo`, sans auteur d'action, ouvre la page Défi).
- **Copies entre albums** : `photos.copied_from` ; une photo et ses copies ne sont jamais tirées deux fois (`source_root_id`), ni le même jour.
- Cache navigateur des images du défi réduit à 1 h (une photo retirée ne reste pas un jour en cache).

## Page Défi : règles du jeu

- Sous-titre : « Chaque jour, un nouveau défi avec 5 photos géolocalisées publiques de la communauté ».
- Encart repliable « Comment ça marche ? » (ouvert tant qu'aucun défi du mois n'a été commencé) : 3 étapes par photo (continent 100 pts, pays 300 / 100 si voisin, lieu jusqu'à 600 pts −2 pts/km), 1 000 pts par photo / 5 000 par jour, une partie par jour reprenable, jours passés du mois jouables, classement mensuel, photos issues des albums publics (désactivable dans les paramètres).

## Dupliquer un album

- Menu réglages de l'album (propriétaire uniquement) : « Dupliquer l'album ». Modale avec le nom du nouvel album prérempli « <titre> - copie » (max 120 caractères), rappel « likes et commentaires non copiés » et « N photos copiées, comptent dans votre espace de stockage ». Une fois créé : toast « Album « X » créé. » et ouverture du nouvel album.
- Backend `POST /api/voyages/:id/duplicate { title? }` (titre vide → « <titre> - copie ») : nouvel album (nouveau dossier) avec résumé, pays, lieux, dates, notes, adresses par jour, tags, tranche, visibilité, réglages likes/commentaires/fil ; chaque photo copiée (fichier R2 compris, `copied_from`), même ordre, même couverture ; jamais « à la une » ; ni likes ni commentaires ; pas de notification aux abonnés. Quota de stockage vérifié ; fichiers copiés effacés en cas d'échec.

## Album passé en privé / abonnés : vitrine

- Règle serveur (inchangée) : un album non public ne peut avoir de photo « à la une » → ses photos sont retirées de la vitrine ; repasser en public ne les y remet pas.
- Modale « Modifier l'album » : si l'album était public, contient des photos à la une et qu'on choisit Privé ou Abonnés, avertissement sous le choix de visibilité (« N photos de cet album sont dans votre vitrine : elles en seront retirées. Repasser l'album en public ne les y remettra pas. »). Photos relues si la modale est ouverte depuis la carte d'album.
- Après enregistrement : compteur de vitrine mis à jour tout de suite, et les photos déjà chargées sur la page de l'album prennent la nouvelle visibilité (plus « à la une » si non public).

## Liste des albums (PC) : filtres

- Tags du filtre par ordre alphabétique (accents ignorés).
- Voile sombre derrière le panneau de filtres fixé à l écran (il disparaissait en faisant défiler la page).

## Limites des tags

- **Album** : 5 thèmes maximum (liste fixe de 55). Sélecteur (création + modification) : compteur « 3 / 5 », thèmes non cochés grisés une fois la limite atteinte, message « Maximum 5 thèmes atteint. ».
- **Photo** : 10 tags libres maximum, 30 caractères chacun. Modale des tags : rappel des limites avec compteur, ajout refusé au-delà de 10, tag trop long signalé à l'enregistrement.
- **Serveur** (fait foi) : thèmes d'album limités à la création / modification ; tags de photo nettoyés (minuscules, espaces, doublons) et limités dans `modifyPhotoMeta` (avant : aucun contrôle).
- Albums / photos d'avant la limite : acceptés tant qu'on ne fait que garder ou retirer des tags existants (pas d'ajout au-delà) ; un ancien tag long est conservé.

## Liste des albums : thèmes en icônes

- Carte d album : thèmes affichés en icônes rondes seules (tous, 5 max), au lieu des 3 premières pastilles avec texte + « ... ».
- Nom du thème en infobulle : au survol sur PC ; au toucher sur mobile (refermée après 2,5 s ou en touchant un autre thème).

## Carte d'album : bouton réglages + libellés des menus en arc cliquables

- Liste des albums (et cartes du fil) : les boutons ronds Modifier / Supprimer sont remplacés par un seul bouton réglages (roue dentée, en haut à droite, visible au survol de la carte sur PC / quand on touche la carte sur mobile, et tant que l arc est ouvert) qui ouvre un menu en arc vers le bas : Modifier les infos de l'album, Dupliquer l'album, Partager l'album, Télécharger l'album (si l'album a des photos), Supprimer l'album. Propriétaire : toutes les actions ; admin non propriétaire : Supprimer seulement. Dupliquer ouvre ensuite le nouvel album.
- Tant que l'arc est ouvert, la carte passe au premier plan (devant le voile et les cartes voisines) ; voile plein écran rendu dans `<body>` (option `teleportScrim` d'ArcActionMenu).
- Tous les menus en arc (réglages de l'album, actions d'une photo, adresse, carte d'album) : le libellé d'une action est cliquable et déclenche l'action, comme le rond.
- Modale de téléchargement ZIP : photos relues si elle est ouverte depuis une carte.

- Modale Déplacer / copier : albums triés par date de création (plus récent en haut) ; visibilité toujours affichée en pastille (Public / Abonnés / Privé, avec icône).

## Paramètres › Modifier mon profil : barre d enregistrement

- Barre fixée en bas de l écran (au-dessus de la barre de navigation sur mobile), affichée seulement s il y a des modifications (glisse depuis le bas) : « Modifications non enregistrées » (ou « Bio trop longue »), Annuler (retour au dernier état enregistré), Enregistrer. Disparaît après l enregistrement (toast « Profil mis à jour. »).
- Quitter la page ou changer de section avec des modifications non enregistrées : confirmation ; fermer / recharger l onglet : alerte du navigateur.

## Pistes mises de côté

- **Partage d un album privé par lien** (type Google Drive, avec date d expiration) : idée écartée pour l instant.
- **Vidéos** : faites (voir « Vidéos dans les albums » plus bas).

## Albums partagés (étapes 1 et 2)

**Principe** : le créateur (A) invite jusqu'à 10 membres. Chacun ajoute ses photos, **stockées chez lui** (`photos.user_id` = l'auteur → son quota), et écrit ses notes du jour.

**Règles**
- Visibilité : public ou abonnés seulement (« Privé » grisé dans « Modifier l'album » ; invitation refusée sur un album privé). « Abonnés » = abonnés de A **et** des membres ; les membres et invités voient toujours l'album.
- Limites : 300 photos / 3 Go pour un album partagé (100 / 1 Go sinon), indiquées à la création d'album et dans l'ajout de photos.
- Droits : chacun ajoute / modifie / tague / supprime / déplace **ses** photos et écrit **sa** note ; A retire en plus les photos et notes des autres, gère infos, couverture (même une photo d'un membre), ordre, membres, et seul lui supprime l'album. Non duplicable. ZIP ouvert à tous les membres. Envoi par QR code possible pour les membres.
- A supprime l'album → toutes les photos (membres compris) supprimées, membres notifiés. B quitte ou est retiré → ses photos et notes de cet album supprimées (B notifié s'il est retiré). Suppression du compte de B → ses photos disparaissent des albums des autres (couverture remplacée) ; compte de A → membres notifiés.

**Interface**
- Menu réglages (A) : « Partager avec des membres » / « Membres de l'album ». Membre : « Ajouter mes photos », « Membres de l'album », « Sélectionner mes photos ».
- Modale Membres : recherche d'utilisateurs à inviter, liste (créateur, membres, « Invitation envoyée »), retirer / annuler (A), « Quitter l'album » (membre), avec confirmation (photos supprimées).
- Invitation : notification avec Accepter / Refuser, et bandeau sur l'album pour l'invité.
- Album : bandeau « Album partagé » avec avatars des membres ; avatar de l'auteur sur chaque photo (grille mobile et PC) ; « Ajoutée par X » dans la visionneuse ; filtre par auteur (Tous · A · B…) au-dessus de la grille ; onglet Notes toujours présent.
- Notes : par jour, la note de A et celles des membres, chacune avec avatar + nom ; « Ajouter ma note » / modifier / supprimer (auteur), suppression par A.
- Cartes d'album : badge « Partagé » ; l'album apparaît aussi dans la liste du profil des membres (sans actions de gestion pour eux).
- Notifications : invitation, invitation acceptée, membre parti, membre retiré, « B a ajouté N photos », album partagé supprimé.

**Backend** : tables `voyage_members` (statut pending / accepted), `voyage_member_notes`, colonnes `voyages.is_shared`, `notifications.meta` ; routes `/api/voyages/:id/members` (liste, invite, respond, remove) et `/api/voyages/:id/member-notes` ; contrôles de visibilité au niveau de l'album (`canViewAlbum`) pour l'album, ses photos, likes, commentaires et téléchargements.

- Menu réglages de l album : action « Sélectionner des photos » retirée (sélection directe : case au survol sur PC, appui long sur mobile).

### Albums partagés : invitation depuis l'album, abonnés uniquement

- Clic sur la notification d'invitation → ouvre l'album du créateur. Tant que l'invitation est en attente, un bandeau fixé en bas (PC : pastille centrée ; mobile : barre pleine largeur au-dessus de la navigation et des onglets Photos / Notes, boutons flottants remontés) propose Accepter / Refuser — plus besoin de passer par la notification.
- Après la réponse (notification ou album), la notification d'invitation n'est plus supprimée : elle devient « Vous avez rejoint l'album « X » de A. » ou « Vous avez refusé l'invitation de A à l'album « X ». » (lue).
- Le créateur ne peut inviter que **ses abonnés** (refus côté serveur sinon) : la modale Membres liste ses abonnés (hors membres déjà là), filtrables par nom.
- Un album ne devient **partagé** (badge, bandeau membres, limite 300, notes par auteur, non duplicable) qu'à partir du **premier invité qui accepte**, et le reste tant qu'il a au moins un membre. Une invitation en attente ne suffit pas ; l'invité peut quand même ouvrir l'album pour répondre (statut `myMembership` renvoyé avec l'album).
- Invitation en attente : l'album ne peut pas être passé en privé (« Privé » grisé), et rejoindre un album devenu privé est refusé.

## Notifications sur PC

- Le menu des notifications (cloche) reprend le design du panneau mobile : en-tête vert dégradé (titre, « N non lues » / « Tout est lu », fermeture), actions « Tout lire » et « Tout supprimer » (confirmation en deux clics), squelettes de chargement, état vide « Vous êtes à jour » ; coins arrondis 20 px, effets de survol.

## Défi : présentation de la photo en début de round

- À chaque début de round (et à l ouverture d un défi au début d un round, pas en reprise en cours de round), la photo s affiche en grand par-dessus la carte sur fond sombre pendant 5 s (« Photo X / 5 », barre de compte à rebours lancée une fois la photo chargée, « Touchez pour commencer »), puis se replie en glissant jusqu à la vignette en bas à droite. Un appui passe directement au repli.

## Centre d'aide (remplace les boutons d'aide)

- **Page `/aide`** (utilisateurs connectés) : recherche (titres, résumés, contenus), puis catégories avec des **cartes carrées** (icône, titre, résumé). **`/aide/:sujet`** : contenu en grand (Markdown, captures cliquables pour zoomer), « Précédent / Suivant » et « Dans la même catégorie ».
- **Accès** : Paramètres (mobile : « Aide » dans Informations ; PC : menu de gauche), menu Réglages sur PC, lien depuis le tableau de bord admin.
- **Admin** : « Mode édition » sur `/aide` : ajouter / modifier / supprimer un sujet (titre, catégorie, résumé, icône, contenu Markdown avec aperçu, captures envoyées sur R2 et insérées au curseur, publié / brouillon), glisser-déposer pour réordonner, catégories ajoutables / renommables / réordonnables / supprimables (si vides). Bouton « Modifier » sur la page d'un sujet. Un seul contenu par sujet pour PC et mobile.
- **Contenu de départ** : 42 sujets en 10 catégories (Bien démarrer, Albums, Albums partagés, Photos, Adresses, Explorer et communauté, Défi du jour, Profil et badges, Planifier un voyage, Compte), rédigés d'après le fonctionnement actuel ; captures des anciens tutoriels reprises en fin de sujet (« En images ») quand elles correspondent — à vérifier par les admins. Inséré automatiquement si le centre d'aide est vide.
- **Backend** : tables `help_categories`, `help_topics` ; routes `/api/help` (liste, recherche, sujet) et `/api/admin/help/*`.
- **Supprimé** : boutons d'aide (`HelpButton`), modale des tutoriels, service et routes des tutoriels, éditeur de tutoriels du tableau de bord admin, réglage « Masquer les boutons tutoriel » (`hideTutorials`). Les anciennes lignes `tutorial_*` de la table `settings` et la colonne `users.hide_tutorials` restent en base (inutilisées).

## Refonte de l'administration

- Cadre commun : bandeau dégradé (titre, sous-titre, retour au profil) + navigation en pastilles **Vue d'ensemble · Gestion · Ressources & limites · Finances**.
- **Vue d'ensemble** (`/admin`) : chiffres clés (utilisateurs, albums, photos, adresses, pages vues du mois), accès rapides avec leur état (inscriptions ouvertes / fermées, jauge de la ressource la plus utilisée), visites du mois (pages, pays, villes avec barres proportionnelles).
- **Gestion** (`/admin/gestion`) : comptes (recherche, lien vers le profil, suppression hors admins, total), inscriptions (interrupteur), centre d'aide (catégories, sujets publiés, brouillons, lien), défi du jour (désactivation d'un jour).
- **Ressources & limites** (`/admin/ressources`) : bilan (tout au vert / à surveiller dès 60 % / critique dès 85 %, bouton Actualiser), puis un bloc par fournisseur avec ses liens (tableau de bord, limites du plan) :
  - Cloudflare R2 : jauge de stockage / 10 Go, écritures / 1 M et lectures / 10 M du mois, nombre de fichiers, taille moyenne, estimation des photos encore possibles ;
  - Neon : jauge de stockage / 0,5 Go, tables les plus lourdes ;
  - Render : mémoire du serveur / 512 Mo, temps depuis le dernier réveil, veille après 15 min, 750 h / mois ;
  - Resend : emails du mois / 3 000 et des dernières 24 h / 100 (nouveau journal `email_log`) ;
  - Cloudflare Pages : illimité, 500 déploiements / mois ;
  - stockage par utilisateur (top 8 face au quota de 10 Go).
  - Limites des plans dans `backend/src/lib/freeTierLimits.ts` (date de relevé affichée).
- Supprimé : Notes & Todo (routes `/api/admin/notes`), documentation intégrée.

- Ressources & limites, Cloudflare Pages : compteur des **builds du mois** (déploiements déclenchés par un push GitHub, hors envois directs) sur 500, avec la date du dernier déploiement, via l API Pages (CF_API_TOKEN avec « Cloudflare Pages : Read » + variable `CF_PAGES_PROJECT`). Sans configuration : explication à la place de la jauge.

- Ressources & limites : chaque bloc indique **à quoi sert** le service et un volet dépliable **« Ce qui consomme »** détaille les actions qui comptent pour chaque limite (stockage, écritures / lectures R2, mémoire et heures Render, stockage et calcul Neon, emails Resend, builds Pages) ; explication du quota de 10 Go par utilisateur. Les suppressions R2 (gratuites) ne sont plus comptées dans les écritures.
- Ressources & limites, **UptimeRobot** : bloc décrivant le ping qui empêche Render de s'endormir (moniteur HTTP(s) sur `https://photo-map-api.onrender.com/health` toutes les 10 min, route sans base donc sans calcul Neon, ~744 h/mois sous les 750 h gratuites, alerte e-mail si le serveur ne répond plus). Indicateur « Le ping fonctionne » quand le serveur est éveillé depuis plus que le délai de veille (+5 min) ; réglages du moniteur dans la constante `PING`.

- Stockage par utilisateur : distinction **envoyé** (taille d origine des fichiers, compte dans le quota de 10 Go) / **réellement stocké sur R2** (WebP réduits à 1 400 px) : comparaison des deux totaux avec le facteur (≈ N fois moins), estimation de la place réelle sur R2 sous chaque utilisateur, explication détaillée. Le calcul du quota ne change pas.

- Carte Cloudflare Pages : jauge des builds du mois + nom du projet, envois directs du mois (sans build) et date du dernier déploiement.

## Retour utilisateur : navbar desktop — alignement du bouton Défi + bouton Aide

- Bouton « Défi » décalé verticalement par rapport aux autres liens : son wrapper (pour la pastille « NEW ») s'alignait sur la ligne de base. Corrigé avec `vertical-align: middle` (`AppNavDesktop.vue`).
- Nouveau bouton **Aide** (PC, connecté) entre le bouton thème clair/sombre et la cloche des notifications : bouton rond avec l'icône « ? », même style que le bouton thème, qui mène à `/aide` et reste en couleur primary sur les pages d'aide. Sur mobile, pas de bouton dédié (décision utilisateur) : l'aide reste accessible depuis la page Paramètres.

## Retour utilisateur : Statistiques en page dédiée dans le menu du profil

- Bouton « Statistiques » retiré de l'en-tête du profil (emplacement jugé peu heureux) et modale `ModalHomeStats.vue` supprimée.
- Les statistiques deviennent la **5ᵉ entrée du menu du profil** (`useProfileNavItems.ts`) : page dédiée `/u/:username/stats` (route existante `PROFILE_STATS`), présente dans la sidebar desktop, les onglets mobiles du profil d'un autre et le panneau « Mon profil » du bottom nav (« Mes statistiques »).
- Panneau « Mon profil » mobile : « Mon profil » en tuile large, les 4 autres en grille 2×2 (5 tuiles sur 2 colonnes laissaient une tuile seule).
- Titre de la page des statistiques : « Mes statistiques » sur son propre profil, « Statistiques de {nom} » sur celui d'un autre (nom d'affichage, repli sur le username).

## Retour utilisateur : refonte visuelle de la page Statistiques

`HomeStats.vue` réécrit (aucun changement backend, mêmes données + profil public pour l'avatar et les compteurs) :
- **En-tête** en dégradé vert : avatar, « Mes statistiques » / « Statistiques de {nom} », sous-titre, et 4 chiffres clés animés (photos, albums, pays, adresses).
- **Records** : pays coup de cœur (grand drapeau), année la plus active, appareil fétiche.
- **Photos & albums** : classement des pays (podium or/argent/bronze, barres animées), cadrage (formes à l'échelle + barre empilée), appareils (barres relatives), style photographique en tuiles (valeur phare en grand : ISO moyen, focale moyenne, vitesse la plus fréquente, ouverture ; tranche dominante mise en avant ; infobulles explicatives conservées).
- **Adresses** : classements pays / villes, types de lieux en tuiles colorées.
- Bug corrigé : la page ne masquait pas le loader global du routeur (route jusque-là inutilisée, les stats étaient en modale), qui restait affiché 5 s.
- Mode sombre et `prefers-reduced-motion` pris en compte.
- Retouches : sous-titre de l'en-tête retiré ; « Pays coup de cœur » → « Pays le plus photographié » ; icône info des tuiles EXIF sans contour ; section Photos en 2 colonnes fixes sur PC (pays seul sur sa ligne, cadrage + appareils sur la même ligne, style photographique seul).
- Bug corrigé — **année la plus active** fausse (`backend/src/lib/profileStats.ts`, `parseYear`) : seule une date commençant par l'année (`AAAA-…`) était reconnue, or les dates sont stockées en `JJ/MM/AAAA` → seules quelques photos comptaient (ex. 2026 avec 34 photos). L'année est maintenant cherchée n'importe où dans la date.

## Retour utilisateur : panneau « Mon profil » (mobile) refait

- 4 tuiles en grille 2×2, identiques à celles du panneau Explorer (disposition horizontale, mêmes tailles et pastilles d'icône) : Mon profil / Mes albums, Mes adresses / Mon globe.
- Dessous, 2 tuiles compactes (même largeur, moins hautes : 52px, pastille 28px) : **Statistiques** et **Aide** (`/aide` — l'aide est donc finalement aussi accessible depuis ce panneau sur mobile).
- `NavMenuSheet.vue` : nouvelle option `compact` sur un item.

## Retour utilisateur : 300 photos par album pour tous les albums

- Limite de photos par album passée de 100 à **300 pour tous les albums**, partagés ou non (`backend/src/lib/sharedAlbums.ts` : une seule constante `MAX_PHOTOS_PER_ALBUM`). **Plus aucune limite de taille par album** (ni 1 Go, ni 3 Go pour un album partagé) : seul le quota de stockage de l’utilisateur (10 Go) est vérifié, à la création, à l’ajout et à la copie de photos.
- Également à 300 : nombre de photos déplaçables/copiables en une fois, frontend (création d'album, ajout de photos, transfert vers un autre album). Le plafond multer de 100 fichiers par requête reste inchangé (les envois se font par lots de 5).
- Centre d'aide : 3 sujets mis à jour directement en base (« Créer un album », « Créer son premier album », « Partager un album avec ses abonnés »), ainsi que `helpSeed.ts`.

## Nouvelle fonctionnalité : éditeur de photo (retouche)

Bouton **« Retoucher »** dans le visualiseur (barre d'actions mobile, menu d'actions PC), réservé à l'auteur de la photo (album partagé compris). Éditeur plein écran sombre ; mobile : photo en haut, outils en bas ; PC : photo à gauche, panneau à droite.

- **Recadrer** : formats Libre / Original / 1:1 / 4:5 / 3:2 / 4:3 / 16:9 / 9:16, cadre déplaçable et redimensionnable par les coins (grille des tiers), rotation 90° gauche/droite, miroir horizontal/vertical, redressement −45°..+45° (agrandissement automatique, jamais de coins vides).
- **Réglages** : exposition, luminosité, contraste, hautes lumières, ombres, saturation, vibrance, température, netteté, vignettage. PC : tous les curseurs par groupe ; mobile : un curseur + la liste des outils (pastille sur ceux modifiés). Double-clic ou croix pour remettre un réglage à 0.
- **Filtres** : Naturel+, Vif, Chaud, Froid, Noir & blanc, N&B contrasté, Sépia, Vintage, Film, Délavé (vignettes calculées sur la photo), avec intensité.
- Avant / après (maintenir le bouton), annuler / rétablir (+ Ctrl+Z / Ctrl+Y), « Tout réinitialiser », « Rétablir l'original », confirmation avant d'abandonner des modifications.
- **Technique** : rendu WebGL (`photoEditor/photoEditRenderer.ts`), identique pour l'aperçu et l'image enregistrée ; le navigateur envoie un JPEG, le serveur le stocke comme les autres photos (1400px, WebP). Routes `/api/photos/:id/edit` (`backend/src/routes/photoEdit.ts`).
- **Non destructif** : à la première retouche, le fichier en place devient l'original (colonne `photos."originalPhoto"`), jamais modifié ; chaque retouche repart de lui avec les réglages enregistrés (`"editSettings"`) — pas de perte de qualité cumulée ; la version retouchée précédente est supprimée. « Rétablir l'original » le remet en place. L'original est supprimé avec la photo (photo, album, compte, départ d'un membre d'album partagé). Couverture de l'album mise à jour si c'était cette photo. Pas compté dans le quota (fichier de quelques centaines de Ko, le quota compte déjà la taille d'envoi d'origine, bien plus grande).
- **Sécurité (corrigé au passage)** : la route « Modifier la photo » (`PATCH …/meta`) n'accepte plus du client les champs liés au fichier (`url`, `publicId`, `size`, dimensions…) — un client resté sur une ancienne version écrasait une retouche, et un `publicId` arbitraire pouvait désigner le fichier de quelqu'un d'autre, supprimé ensuite avec la photo.
- Visualiseur : se met à jour aussitôt après une modification (`PHOTO_UPDATED`) ; barre d'actions mobile défilante si les 7 actions ne tiennent pas.

## Retour utilisateur : actions de la photo dans le visualiseur

- **PC** : barre verticale à gauche de la photo avec toutes les actions et leur libellé (Info, Retoucher, Tags, Vitrine, Déplacer, Partager, Supprimer), même fond que le panneau de détails à droite (verre dépoli, thème clair/sombre) ; elle remplace le bouton crayon + menu en arc du panneau de détails (prop `hideActions` de `PhotoInfo.vue`). La largeur maximale de la photo tient compte de la barre.
- **Mobile** : 5 boutons au plus — Info, Retoucher, Déplacer, Supprimer, et « Plus » (⋮) qui ouvre un menu Tags / Vitrine / Partager. S'il ne reste qu'une action secondaire (ex. Partager sur la photo de quelqu'un d'autre), elle est affichée directement, sans menu.
- « Modifier » renommé **« Info »** (icône ⓘ ; modale « Informations de la photo »).
- Menu « Plus » (mobile) refait : carte arrondie aux couleurs du visualiseur (clair / sombre), chaque action avec une pastille d'icône, son libellé et une ligne d'explication (« Pour la retrouver par thème », « Dans la vitrine de votre profil », « Lien, envoi ou téléchargement ») ; bouton « Plus » surligné tant que le menu est ouvert.
- **PC** : boutons photo précédente / suivante déplacés **sous la photo, centrés sur elle**, avec la position dans la série entre les deux (« 3 / 12 ») ; bouton grisé en début / fin de série. Classe renommée `photo-nav__btn` : la classe globale `.nav-btn` (barre de navigation du site) forçait une couleur sombre en `!important`, qui rendait les flèches quasi invisibles.
- **PC** : panneau de détails à droite de la photo réduit d'un tiers (`clamp(320px, 23vw, 510px)` au lieu de `clamp(480px, 34vw, 760px)` ; 280px au lieu de 420px sous 1400px de large), la photo récupère la place.

## Retour utilisateur : fenêtre « Informations de la photo » refaite

`ModalEditPhoto.vue` repensé (mêmes champs, même enregistrement) :
- **PC** : grande fenêtre arrondie ; à gauche la photo et sa fiche technique (date, appareil, réglages f/ · vitesse · ISO · focale, dimensions, taille du fichier envoyé) ; à droite le formulaire en sections. **Mobile** : plein écran, photo en bandeau puis fiche et formulaire. En-tête (titre de la photo) et boutons Annuler / Enregistrer toujours visibles.
- Sections avec icône : **Général** (titre, appareil), **Date et lieu** (date + **mini-carte** : on place la photo d'un appui, repère déplaçable, champs latitude/longitude synchronisés, « Retirer la position » ; sur mobile un doigt fait défiler, deux doigts déplacent la carte), **Album** (couverture en carte avec interrupteur), **Adresse liée**.
- Encadré d'astuce à la place du long texte en italique ; bouton Enregistrer avec état de chargement. Virgule acceptée dans les coordonnées.
- Éditeur de photo : menu « ⋮ » (Tout réinitialiser / Rétablir l'original) refait en boutons aux couleurs fixes de l'éditeur — la liste Vuetify prenait celles du thème du site, quasi illisibles en mode sombre.

## Nouvelle fonctionnalité : designs de livre pour les albums

Le créateur d'un album choisit son design, album par album (« Personnaliser l'album », depuis les réglages de la carte ou le bouton palette de la tranche). 7 designs, tous en CSS / SVG (pas de 3D, aucune image à charger) :
- **Classique** (actuel, seul à utiliser le motif de tranche), **Cuir cousu** (cuir grainé teinté, coutures), **Carnet à élastique** (couverture souple arrondie, élastique, signet doré), **Livre ancien** (nervures, filet doré, coins et fermoir en laiton, tranche dorée, titre à empattements), **Carnet à spirale** (anneaux métalliques, trous, pages blanches), **Toile reliée** (toile tissée, bandes en relief), **Kraft & ficelle** (papier kraft, ficelle nouée, tampon de la poste pays + année).
- La couleur choisie teinte la matière de chaque design.
- Personnalisateur refait : aperçu en direct de la vraie carte, galerie de miniatures (la carte elle-même réduite), couleurs, motif seulement pour le Classique.
- Serveur : colonne `voyages.card_style` (NULL = Classique), validée contre la liste `ALBUM_CARD_STYLES`, recopiée en cas de duplication d'album. Frontend : `constants/albumCardStyles.ts`, classes `book--<design>` dans `VoyageCard.vue` (s'applique aussi en haut de la page d'un album).

## Retour utilisateur : « Mes albums » devient « Ma bibliothèque »

- Titre de la page liste des albums : **« Ma bibliothèque »** sur son profil, **« Bibliothèque de {nom} »** sur celui d'un autre (icône étagère).
- Navigation : « BIBLIOTHÈQUE » dans la barre latérale du profil (PC) et les onglets mobiles (icône étagère), « Bibliothèque » dans le panneau « Mon profil » mobile.
- Retours depuis un album : « Retour à ma bibliothèque » / « Retour à la bibliothèque de {nom} », bouton « Retour à la bibliothèque ».
- Aide : « Créer son premier album » mis à jour en base et dans `helpSeed.ts`. Le mot « album(s) » reste pour les albums eux-mêmes ; l'adresse `/u/:username/albums` est inchangée (liens existants).

## Nouvelle fonctionnalité : 5 autres styles d'album, avec animations

En plus des 7 livres, le créateur peut choisir pour un album (même personnalisateur, section « Autres styles ») :
- **Polaroïd** : cadre blanc, scotch à la couleur de l'album, légende manuscrite (police Caveat), légèrement penché (inclinaison fixe par album) → se redresse et se soulève au survol.
- **Carte postale** : photo encadrée, « Souvenirs de {titre} », timbre dentelé au drapeau du premier pays + année, cachet de la poste (pays, date) → se retourne au survol (PC) ou au premier toucher (mobile) ; au verso, le résumé écrit à la main, l'adresse (titre, pays, dates) et « Ouvrir l'album ».
- **Carnet de voyage** : cuir à la couleur de l'album, reliure cousue, titre doré, photo en médaillon, tampons des pays (3 max) → la couverture s'entrouvre et laisse voir le nombre de photos sur la page.
- **Magazine** : photo plein cadre, grand titre (police Bebas Neue), numéro et mois, bandeau pays à la couleur de l'album, nombre de photos, code-barres → la photo zoome au survol.
- **Épuré** : photo arrondie, titre, pays et dates, point de couleur → léger zoom. Suit le thème clair / sombre.
- Toute la carte ouvre l'album (sauf la carte postale tactile, qui se retourne d'abord) ; animation d'ouverture du livre gardée pour les livres et le carnet de voyage. `prefers-reduced-motion` respecté.
- Technique : `AlbumStyledCard.vue`, `constants/albumCardStyles.ts` (famille `book` / `other`), polices `@fontsource/caveat` et `@fontsource/bebas-neue` (auto-hébergées), cache des codes pays `useCountryCodes.ts`. Serveur : 5 valeurs ajoutées à `ALBUM_CARD_STYLES`.
- **Animation d'ouverture** (`BookOpenOverlay.vue`) adaptée au design de l'album (prop `cardStyle`) : tranche, matière de la couverture et pages intérieures de chaque livre (cuir cousu, élastique, ancien avec coins en laiton et pages dorées, spirale avec pages lignées, toile, kraft) et du carnet de voyage (couverture cuir avec titre doré et médaillon). Ce qui tient le livre fermé se défait d'abord : l'élastique glisse, le fermoir se détache, la ficelle se dénoue (ouverture retardée de 0,4 s pour ces trois designs).
- Retours : style **Épuré retiré** (un album qui l'avait repasse en Classique). **Mobile** : sur tous les « autres styles », le 1er toucher joue l'animation (comme le survol sur PC), le 2e ouvre l'album ; un toucher ailleurs remet la carte au repos. **Carnet de voyage** (mobile) : la couverture s'ouvre plus largement et la page affiche un bouton « Ouvrir l'album ». Animations de survol réservées aux écrans qui ont un survol.
- Liste des albums (PC et mobile) : un peu plus d'espace entre deux lignes de cartes (24px au lieu de 12px).
- Mobile, « autres styles » : **seul un bouton « Ouvrir l'album » ouvre l'album**. Un toucher sur la carte joue l'animation et fait apparaître ce bouton (Polaroïd et Magazine : bouton avec icône posé sur la photo ; Carte postale : au verso ; Carnet de voyage : sur la page) ; un nouveau toucher sur la carte, ou ailleurs, la remet au repos. Sur PC, inchangé (un clic sur la carte ouvre l'album).
- Page de détail d'un album : le statut (Public / Abonnés seulement / Privé) reprend la colorimétrie de la liste des albums — texte vert / orange / rouge sur pastille gris foncé translucide (PC et bandeau mobile), au lieu du blanc / vert du thème.
- Visualiseur photo : **« Télécharger » devient une action à part** (icône téléchargement, JPEG), à côté de « Partager », qui ne garde que « Envoyer la photo » et « Copier le lien ». PC : dans la barre verticale ; mobile : dans le menu « Plus ».

## Nouvelle fonctionnalité : vidéos dans les albums (1re version)

- **Compression dans le navigateur** avant l'envoi (Mediabunny 1.61.3, encodeurs matériels WebCodecs) : MP4 **H.264 720p** (grand côté 1280 px) ~2,5 Mbit/s, AAC 128 kbit/s (Opus si AAC indisponible), 30 images/s max — environ 6 Mo pour 20 s, lisible partout. **60 s maximum** par vidéo. Image d'aperçu (JPEG) tirée de la vidéo ; date et position GPS (métadonnées QuickTime / ISO 6709) lues dans le fichier puis retirées de la version publiée. Aucun service de conversion payant : le MP4 va sur R2 comme les photos (le fichier compressé passe par le serveur, ≤ 40 Mo).
- Navigateur sans WebCodecs / H.264 (vieux Firefox, vieux Android) : vidéos refusées dès la sélection, avec un message. Vidéo d'iPhone (HEVC) sur un PC qui ne sait pas la décoder : message conseillant de l'envoyer depuis le téléphone.
- **Où** : fenêtre « Ajouter des photos et vidéos » d'un album et assistant de création (vidéos envoyées après la création). Progression affichée (« Préparation de la vidéo 2/3 — 45 % », puis envoi). Pas encore via le QR code (envoi depuis le téléphone).
- **Affichage** : pastille ▶ + durée dans les grilles de l'album et les notes du jour ; lecteur vidéo natif dans le visualiseur (PC et mobile, sans zoom), image d'aperçu sur la carte et pour les voisines du carrousel.
- **Exclues** : défi, vitrine du profil, couverture d'album (et choix de couverture), retouche, téléchargement ZIP de l'album, statistiques photo. « Télécharger » donne le MP4 ; « Partager » envoie la vidéo ou le lien.
- Comptent dans la limite de 300 éléments par album et dans le quota de 10 Go (taille du MP4 compressé). Copier / dupliquer un album copie aussi le fichier vidéo ; supprimer une photo, un album, un compte ou retirer un membre supprime le fichier vidéo.
- Serveur : colonnes `photos."videoUrl"`, `"videoKey"`, `duration` ; route `PUT /api/voyages/:voyageId/videos` (MP4 vérifié, durée ≤ 60 s, contributeur de l'album, limites) ; `url` / `publicId` d'une vidéo désignent son aperçu. Correction au passage : le type d'un média renvoyé par l'API n'était jamais « video ».
- Vidéos : action de l'album « Ajouter des photos & vidéos » (et titre de la fenêtre) ; fenêtre de suppression et messages de succès / d'échec adaptés (« Supprimer cette vidéo ? », « Vidéo supprimée avec succès ! »…).
- Vidéos — métadonnées corrigées : la **position** d'une vidéo Android / Samsung (atome « ©xyz » du MP4, que Mediabunny rend en octets bruts) n'était jamais lue ; elle l'est désormais (décodage du texte ISO 6709, toutes clés confondues). L'**appareil** est maintenant lu aussi (iPhone : `com.apple.quicktime.model` ; Android : `com.android.model` / « ©mdl » ; à défaut la marque) et enregistré (`cameraModel`). Les clés trouvées sont affichées dans la console du navigateur (« [Vidéo] métadonnées ») pour diagnostiquer un appareil non reconnu.

## Retour utilisateur : écran de chargement trop présent

Investigation des déclencheurs de l'écran de chargement (AppLoader, hors démarrage du serveur) et corrections :
- **N'apparaît qu'au-delà de 300 ms** (`loaderStore.ts`) : plus de flash pour les chargements rapides (changement de page, photo ouverte depuis le fil…). Filet de sécurité de 5 s conservé.
- **Plus affiché pour un simple changement de query / hash** sur la page affichée (`router/index.ts`) : changement d'onglet d'Explorer depuis la barre latérale ou le panneau mobile (restait 5 s), fin de visite guidée d'un plan, confirmation d'e-mail, `?photo=` / `?telephone=1` d'un album… Contournements d'Explorer et des réglages retirés.
- **Album** : masqué dès les 10 premières images chargées (au lieu des 300) ; plus d'écran après « Ajouter des photos & vidéos » (il restait 5 s, les images déjà affichées ne se rechargeant pas). **Bibliothèque** : dès les 6 premières couvertures.
- **Pages qui ne le masquaient jamais** (5 s à chaque fois) : liste et détail des plans de voyage, page introuvable, accès refusé.
- Carnet de voyage (liste des albums) : un peu moins haut (format 3/4 comme le Magazine au lieu de 5/7), médaillon légèrement réduit.
- Magazine et Carnet de voyage encore un peu moins hauts : format 4/5 (au lieu de 3/4), médaillon du carnet réduit à 46 %.
- Liste des albums (PC) : le haut des cartes « autres styles » est aligné sur celui des livres de la même ligne (marge haute de 14px retirée).

## Retour utilisateur : remplacer l'écran de chargement plein page

- **Fine barre de progression en haut de l'écran** (`AppTopProgress.vue`) à la place de l'écran plein page (`AppLoader.vue`, plus utilisé) : mêmes déclencheurs (`loaderStore`), n'apparaît qu'au-delà de 200 ms, avance vers 90 % puis se complète et s'efface. Rien n'est caché, la navigation reste utilisable. L'écran de démarrage du serveur (ColdStartScreen) est inchangé.
- **Squelettes** (`SkeletonBlock.vue`, formes grises avec reflet, thème clair / sombre) pendant le chargement : carte du profil (photo, nom, compteurs), bibliothèque (3 livres ; plus de « aucun album » affiché un instant), album (couverture, titre, grille de photos), Explorer (publications du fil, liste des utilisateurs).
- **Indicateur local** (`MapLoadingOverlay.vue`) sur le globe 3D et la carte de la communauté (« Chargement du globe… »), au lieu de cacher toute la page.
- Drapeaux des pays (page Statistiques, timbre de la carte postale, pré-filtres de la bibliothèque) : correspondance tolérante commune (`buildCountryCodeLookup`, Flag.helper.ts) — accents, majuscules et tirets ignorés (« Etats-Unis » → États-Unis, « Thailande » → Thaïlande) + nations du Royaume-Uni (« Ecosse » / « Écosse » → drapeau écossais). Vérifié sur tous les pays utilisés en base.
- Visualiseur photo (mobile) : le panneau des détails se ferme par un glissé vers le bas **depuis n'importe où**, tant que son contenu est défilé tout en haut au début du geste (sinon le geste fait défiler le contenu) ; le panneau suit le doigt, fermeture au-delà de 80 px, retour en place sinon. Poignée et appui sur la photo inchangés.
- Visualiseur photo : **« Voir l'album »** devient une action de la barre (PC et mobile), en couleur primaire et en tête, sauf si on est déjà sur la page de cet album ; retiré du panneau des détails (« Voir l'album » / « Accéder à l'album »). Mobile : plus de menu « Plus » quand toutes les actions tiennent en 5 boutons (photo de quelqu'un d'autre : Voir l'album, Partager, Télécharger à la racine).
- Fil d'actualité : un post « photo à la une » n'ouvre que cette photo (plus de défilement vers les autres photos de l'album) ; l'album reste accessible par « Voir l'album ».
- Panneau de détails d'une photo (tous les visualiseurs, PC et mobile) : bloc du titre en fond primaire, texte blanc, quel que soit le thème.

## Préparation de l'offre Premium (sans paiement)

Offre **Premium à 5 €/mois**, préparée sans paiement en ligne : le premium s'active à la main depuis l'administration (Gestion → comptes → couronne : 1 mois, 1 an, sans date de fin, ou retrait). Limites centralisées dans `backend/src/lib/plans.ts` (qui fait foi) et `src/constants/plans.ts` (affichage) :

| | Gratuit | Premium |
|---|---|---|
| Stockage | 10 Go | 50 Go |
| Qualité des photos (grand côté) | 1400 px | 2560 px |
| Durée des vidéos | 60 s | 3 min |
| Photos & vidéos par album | 300 | 600 (selon l'offre du créateur de l'album, ajouts des membres compris) |
| Photos en vitrine | 50 | 100 |
| Adresses en vitrine | 6 | 12 |
| Designs « autres styles » (polaroïd, carte postale, carnet, magazine) | — | Oui (les designs de livre restent gratuits) |
| Badge Premium sur le profil | — | Oui |

- **Page `/premium`** : présentation, comparaison, statut (« Vous êtes Premium jusqu'au … » ou bouton « Bientôt disponible »). Liens : barre de stockage des réglages (« Passer Premium » / « Premium actif »), designs verrouillés, vitrine pleine, bandeau et notifications de fin.
- **Designs Premium** : tuiles « Autres styles » avec cadenas dans la personnalisation de l'album ; aperçu possible, enregistrement bloqué avec un lien vers Premium (le serveur refuse aussi : 403 `premium_required`). Un album qui a déjà ce design le garde.
- **Fin du premium (jour X)** : les albums aux designs Premium reprennent le design Classique (le leur est gardé de côté et rendu si l'utilisateur redevient Premium). Si le stockage dépasse 10 Go : e-mail + notification à X (date de suppression), **bandeau d'alerte** en haut de chaque page pendant 15 jours (masquable pour la session), e-mail + notification de rappel à X+7, puis à **X+15** suppression des photos les plus récentes (derniers albums d'abord) jusqu'à repasser sous 10 Go, avec e-mail + notification du nombre de photos supprimées. Rien n'est supprimé si l'utilisateur est repassé sous la limite ou redevenu Premium entre-temps. Sous 10 Go : un seul e-mail, photos conservées.
- Traitement serveur (`runPremiumLifecycle`) : au démarrage, toutes les heures, et à la lecture de l'offre d'un compte — le serveur Render qui dort décale au plus le traitement jusqu'à son réveil.
- Serveur : colonnes `users.plan`, `premium_until`, `premium_ended_at`, `premium_reminder_sent_at`, `premium_cleanup_at`, `voyages.premium_card_style` ; routes `GET /api/users/me/plan`, `PUT /api/admin/users/:username/plan` ; `photoLimit` renvoyé avec le détail d'un album ; `isPremium` sur le profil public et la liste admin.
- **Centre d'aide** : nouvelle catégorie « Offre Premium » (avant « Compte ») avec 4 pages : *Ce que comprend Premium*, *S'abonner à Premium*, *Annuler mon abonnement*, *Fin du Premium : mes photos*. Tant que le paiement n'est pas ouvert, les pages S'abonner / Annuler l'indiquent en encadré. Ajoutée une seule fois à un centre d'aide déjà rempli (`seedHelpAdditions`, clé `settings.help_seed_premium` : pas recréée si un admin la supprime). Liens internes des pages d'aide (`/premium`, `/aide/…`) ouverts sans recharger le site. Profil : les adresses en vitrine au-delà de la limite (après une fin de premium) restent affichées.
- Lien « Passer Premium » / « Premium actif » : centré sous la jauge de stockage (menu du profil sur PC, réglages PC et mobile).
- Badge « Premium » du profil (le sien ou celui de quelqu'un d'autre) : cliquable, mène à la page Premium. Pastille « Premium » de « Autres styles » (personnalisation de l'album) : idem (ferme la fenêtre).
- Vitrine pleine (photos ou adresses), offre gratuite : le message ajoute « Vous pouvez ajouter plus de photos / d'adresses à votre vitrine en passant [Premium] », pastille cliquable vers la page Premium (`premiumHint` des toasts ; le serveur signale `reason: 'top_addresses_full'`).
- **Paramètres › Abonnement** (groupe « Mon compte », en doré, PC et mobile) : offre et statut (Actif / Résilié), « Abonné depuis le … », « Prochain paiement : 5 € le … », « Premium jusqu'au … » une fois résilié, « Premium offert » sans date de fin ; **Résilier mon abonnement** (confirmation ; premium gardé jusqu'à la fin de la période, sans renouvellement) et **Reprendre mon abonnement**. Offre gratuite : bouton « Découvrir Premium ». Mention « aucun prélèvement pour l'instant » tant que le paiement n'existe pas. Serveur : colonnes `users.premium_since`, `premium_cancel_at_period_end` ; routes `POST /api/users/me/plan/cancel` et `/resume` ; `premiumSince`, `cancelAtPeriodEnd`, `nextPaymentAt` dans l'offre. Pages d'aide S'abonner / Annuler mises à jour.

## Retour utilisateur : listes d'adresses plus attractives

- **Explorer › Listes** : nouvelles cartes — mosaïque de 1 à 4 photos des adresses les plus likées de la liste (dégradé vert sans photo), titre posé sur la photo, nombre d'adresses et « Abonnés » (liste réservée aux abonnés) en pastilles, lieux principaux avec drapeau (ville, sinon pays), répartition par type (icônes et couleurs des types d'adresse), créateur + avatars des contributeurs (« + 4 contributeurs »), like. Cartes squelettes pendant le chargement. Serveur : `preview` (`coverPhotos`, `places`, `typeCounts`, `contributors`, `contributorCount`) ajouté à chaque liste de `GET /api/address-lists` (`buildListPreview`, une requête pour la page).
- **Détail d'une liste** : bandeau en haut (mosaïque, « Liste ouverte à tous / aux abonnés », titre, créateur ; chiffres clés adresses · contributeurs, like, lieux avec drapeau (ville, sinon pays), types nommés avec leur nombre — une adresse à plusieurs types compte dans chacun, description, « Ajouter des adresses », suppression pour le créateur) ; adresses en **cartes numérotées** (photo, icône du type, lieu, ajoutée par, like) avec le **même numéro sur la pastille de la carte** ; carte arrondie ; squelettes pendant le chargement.
- **Pas de doublon dans une liste partagée** : chacun ajoute ses propres fiches, donc deux membres pouvaient ajouter le même lieu. Même lieu = même lien Google Maps, ou moins de 100 m avec un nom semblable (accents / casse ignorés, ou l'un contenu dans l'autre, 4 caractères min.) — `lib/addressDuplicates.ts` (copie côté site : `helpers/addressDuplicates.ts`). Le serveur refuse (409 `duplicate_place`, « « MIMO » est déjà dans la liste (ajoutée par Martin) ») ; « Ajouter depuis mon répertoire » grise ces adresses avec « Déjà dans la liste · ajoutée par … ».
- **Créateur d'une liste** : pouvait déjà retirer n'importe quelle adresse ; l'auteur de l'ajout est désormais **notifié** (« Martin a retiré votre adresse « MIMO » de la liste « … » », clic → la liste ; notification `address_list_item_removed`).
- Visualiseur (mobile) : un seul appui sur le haut de la photo referme les détails ouverts par un glissé vers le haut (il en fallait deux : le premier appui après le glissé ne déclenchait pas de « click ») — fermeture au contact du doigt.
- Écran de démarrage du serveur : sous-titre « Après 15 minutes sans activité, le serveur se met en veille. Son redémarrage prend environ 30 secondes. »
- Écran de démarrage du serveur : la carte animée de l'ancien écran de chargement (AppLoaderMapBackground.vue) entre le logo et le titre, visible en entier (cadre 4:3, même sur mobile) ; à la place de l'avatar de l'utilisateur, une pastille tirée au sort (appareil photo, carte, localisation ou album) avec son nom parcourt le trajet.
- Carte d'un album (en haut et plein écran, PC et mobile) : une photo ouverte depuis le bandeau d'une pile (cluster) ne fait parcourir que les photos de cette pile, dans l'ordre de l'album (avant : toutes les photos de l'album). Une vignette seule n'ouvre que cette photo.
- Pied de page (PC) : 72 px au lieu de 180 (logo 32 px) — une seule ligne, petit logo et liens côte à côte.
- PC : plus de pied de page sur la page Adresses (il tronquait la carte), le globe du profil et l'onglet Globe d'Explorer (`meta.hideFooter` + cas de l'onglet). Globe du profil sur toute la place disponible (sous la barre du haut, à droite du menu du profil), au lieu d'un cadre de 80 %.
- Explorer › Globe (carte de la communauté, PC et mobile) : plus de zones grises au-dessus / au-dessous du monde — déplacement bloqué aux pôles (libre en longitude), zoom arrière limité pour que le monde remplisse toujours la hauteur de la carte.

## Retour utilisateur : planification de voyage refaite

- **Création** (« Planifier un voyage ») : **nom du voyage** (au lieu du lieu de départ), **date de départ** et **date de retour facultative** (pas avant le départ) ; « Vous pourrez modifier ces informations plus tard, et ajouter les lieux du voyage ensuite. » Le voyage est créé sans étape (plus de 1er bloc automatique) ; le tuto démarre sur « Ajoute ta première étape ». Serveur : `title` requis à la création, `destination` facultative (ancienne création toujours acceptée).
- **Liste `/plans`** : cartes refaites — nom, dates (« 7 – 16 juillet 2027 · 10 jours »), **toutes les étapes** dans l'ordre (pastilles reliées par des flèches), **participants** (avatars + « Martin et Louise »), nombre d'adresses, « Invité » si ce n'est pas son voyage ; squelettes au chargement. Serveur : `stops` et `participants` dans `GET /api/trip-plans`.
- **Détail d'un voyage** : **barre d'actions collée en haut** au défilement — retour, nom, dates et durée, budget, **participants** (avatars + nombre ; le créateur en ajoute / retire), **Modifier** (nom et dates, même fenêtre qu'à la création), **Envoyer** (partage du téléphone, sinon lien copié — seuls les participants avec un compte peuvent l'ouvrir), **Supprimer** (créateur). Mobile : actions en icônes sur une ligne. Itinéraire en **frise** (fil et pastilles entre les étapes) avec « 3 étapes · 6 adresses », message quand il est vide, carte dans une carte arrondie, squelettes au chargement. En-tête des étapes refait (icône, nom, dates lisibles, nombre de jours et d'adresses, note dans un encadré).
- Page d'aide « Créer un plan de voyage » (contenu de départ) mise à jour — en prod, le texte est à changer depuis l'admin du centre d'aide.
- **Ajouter une ville / un lieu** : fenêtre « Ajouter une étape » — nom (texte libre, ou suggestion de ville qui place l'étape sur la carte) et dates (un jour ou une période), **comprises entre le départ et le retour du voyage** : jours hors voyage grisés dans le calendrier (ouvert sur le mois du départ), et vérification à la validation. Mêmes bornes en modifiant les dates d'une étape. Avant : bloc « Nouveau lieu » créé directement. Correction au passage du calendrier : l'option de mois initial renvoyait le mois comme année.
- **Étape : « À visiter » + agenda des jours** — en haut de chaque étape, une zone **À visiter** (adresses sans jour) : recherche d'adresse et lieux recommandés (sauf ceux déjà ajoutés) y ajoutent les adresses. Chaque jour est un **agenda** Matin / Midi / Après-midi / Soir (+ Nuit s'il y a des adresses), zones de dépôt « Glissez une adresse ici » ; les adresses se **glissent** de « À visiter » vers un moment, d'un moment ou d'un jour à l'autre, et retour dans « À visiter » (même étape ; déplacement affiché tout de suite puis enregistré : jour + moment puis ordre, `tripPlaceDrag.ts`, `movePlace`). Billets : bouton « Billet » dans l'en-tête du jour. Étape sans dates : « À visiter » seule + invitation à ajouter des dates. Les adresses d'un jour retiré des dates de l'étape reviennent dans « À visiter ». Carte du voyage : rendus rapprochés regroupés et animation arrêtée avant reconstruction (erreur Leaflet « _leaflet_pos »).
- **Billets dans l'agenda** : un billet se place à un **moment** du jour (Matin / Midi / Après-midi / Soir), comme les adresses. Il s'ajoute au même endroit que les adresses : bouton **« Billet »** à côté de la recherche dans « À visiter » (billet sans jour, « Billet à compléter (crayon) »), puis se glisse dans un moment d'un jour (zones « Déposez le billet ici » visibles pendant le glisser), d'un moment / jour à l'autre, ou retour dans « À visiter ». Plus de bouton « Billet » par jour. Serveur : `trip_tickets.day_date` facultatif, `time_of_day`.
- **Fichier du billet** : « Joindre le billet (PDF ou photo) » — PDF, JPEG, PNG ou WebP, 10 Mo max, stocké sur R2 (`trip-tickets/<voyage>/…`) mais **privé** : servi seulement aux membres du voyage (`GET /api/trip-plans/:id/tickets/:ticketId/attachment`, ouvert dans un nouvel onglet), remplacé (`PUT …/attachment`, multipart `file`) ou retiré (`DELETE …/attachment`) ; supprimé de R2 avec le billet, l'étape, le voyage, ou en réduisant les dates de l'étape. Colonnes `attachment_key`, `attachment_name`, `attachment_type`. Non compté dans le quota de stockage.
- **Agenda d'un jour : colonne « À caler »** à droite des moments (sur mobile, sous les moments) : adresses et billets prévus ce jour-là sans moment précis (`timeOfDay` vide). Les anciennes adresses d'un jour sans moment y sont rangées.
- **Adresse d'une étape** : actions en texte sous l'adresse — « Ajouter des notes » / « Modifier la note », « Ajouter un prix » / « Modifier le prix » (montant, devise, qui paie), puis à droite deux icônes seules : corbeille (supprimer) et ⓘ (fiche de l'adresse ; pour un lieu ajouté par la recherche, fiche simple : nom, type, photo, lien Google Maps). Plus de crayon ni de sélecteur de moment (on glisse).
- **PC : panneau « Ajouter des adresses » à droite** (à la place de la carte, collé sous la barre du voyage) pour l'étape choisie (pastilles des étapes, ou clic sur une étape à gauche, surlignée) : « À visiter » (billets et adresses à placer, recherche, bouton Billet), puis **adresses conseillées par catégorie** (une ligne par type : Restaurants, Cafés, Musées…, « Mon adresse » en premier, déjà ajoutées masquées ; + pour ajouter, clic pour la fiche). On les glisse dans les jours de gauche. Mobile : « À visiter » et conseillées restent en haut de chaque étape. Adresses conseillées chargées une fois par étape pour toute la page.
- **Bascule Itinéraire / Carte** sous la barre du voyage. **Carte du voyage** (`TripPlanOverviewMap.vue`, fond noir et blanc) : adresses conseillées en ronds gris discrets avec l'icône de leur type (clic : fiche avec **« Ajouter à mon voyage (étape) »**, ajout dans « À visiter »), adresses du voyage en pastilles « à la Airbnb » avec au-dessus jour · moment · prix (ou « À placer ») ; filtre **jour par jour** (« Tout le voyage », « Mer. 7 juil. »…). L'ancienne carte à droite de l'itinéraire (`TripPlanMap.vue`) est supprimée. `AdresseCardSidebar.vue` : emplacement `actions` pour une action de la page appelante.
- Correction : le glisser-déposer des adresses (vers un moment ou « À caler ») ne marchait plus — commentaire HTML placé avant l'élément racine de l'adresse / de l'étape (deux nœuds racine en développement, vuedraggable plantait au dépôt). Commentaires déplacés dans l'élément racine sur les composants récents (plans de voyage, listes d'adresses, Premium).
- Prix d'une adresse / d'un billet : « 25 EUR · pour Martin, Louise » (au lieu de « payé par ») ; sélecteur « Pour tout le monde ».
- **Qui vient + prix par personne** (voyage à plusieurs) : chaque adresse et chaque billet a ses **inscrits** (`payerParticipantIds`) — avatars, bouton **« J'y vais »** (cliquer à nouveau : « Je n'y vais plus ») pour soi, et menu « Qui vient ? » pour inscrire / désinscrire les autres (y compris les participants sans compte). Celui qui ajoute une adresse ou un billet y est **inscrit d'office** (il peut s'enlever). **Prix par personne** (par défaut) ou **Total** au choix dans « Ajouter un prix » : « 15 € / pers. · 2 personnes · 30 € » ; « 90 € au total · 22,5 € / pers. » (partagé entre les inscrits, ou tout le monde s'il n'y en a pas : « Tout le monde »). Budget : par personne = chaque inscrit paie le prix (personne d'inscrit : rien), total = partagé ; les **billets sont désormais comptés** dans le budget (ils ne l'étaient pas). Carte : « 15 €/pers. ». Serveur : colonne `price_mode` (adresses et billets ; anciens prix = total), `POST /api/trip-plans/:id/places/:placeId/join` et `/tickets/:ticketId/join` `{ join, participantId? }`, `meParticipantId` dans le détail du voyage.
- Adresse d'une étape : note et prix modifiables par un **crayon au bout** de la note / du prix ; sans note ou sans prix, boutons icône seuls **note +** et **€ +** (au lieu de « Ajouter des notes » / « Ajouter un prix »).
- « Qui vient ? » : bouton **Tout le monde** (inscrit tous les participants), remplacé par **Personne** quand tout le monde vient déjà. Serveur : `{ everyone: true | false }` sur …/join.
- Ajout d'un prix (adresse ou billet sans prix) : « Par personne » toujours présélectionné (une adresse / un billet créé avant les prix par personne était lu comme « total »).
- **Trajet entre deux étapes** (nouvel élément `transfer` de l'itinéraire, avec un billet complet) : bouton **« Ajouter un trajet vers l'étape suivante »** en bas de chaque étape (inséré juste après ; départ = l'étape, arrivée = l'étape suivante, date = dernier jour de l'étape, tout modifiable) et « Ajouter un trajet » en bas de l'itinéraire. Carte « Trajet » : transport, **date** (bornée par le voyage), départ / arrivée avec **heures et minutes**, note, **prix par personne ou total**, « Qui vient ? » (auteur inscrit d'office), fichier du billet ; glissable comme les étapes. Libellé : « Jeu. 8 juil. · Turin (09:00) → Florence (13:30) ».
- **Voiture** (trajet ou billet) : prix = **carburant estimé + péages** (deux champs, total affiché), « Total » (partagé entre les passagers) proposé par défaut ; détail « Carburant ≈ 62,5 € · Péages 24 € ». Serveur : `trip_tickets.fuel_amount`, `toll_amount` (prix recalculé à leur somme), création d'un trajet = élément + son billet.
- **Plusieurs fichiers par billet**, rattachés à un voyageur : « Joindre un billet » demande d'abord « Billet de… » (un participant, ou « Pour le groupe »), puis un ou plusieurs fichiers (PDF / photo, 10 Mo chacun, **10 fichiers max par billet**). Pastilles « Martin · trenitalia-martin.pdf » : clic pour ouvrir, icône pour changer « À qui est ce billet ? », ✕ pour retirer. Serveur : table `trip_ticket_files` (`participant_id` facultatif), anciens fichiers uniques repris ; routes `POST /api/trip-plans/:id/tickets/:ticketId/files` (multipart `file`, `participantId`), `GET|PATCH|DELETE …/files/:fileId` (remplacent `…/attachment`).
- **Notes d'une journée** : bouton « + note » sous chaque moment (Matin, Midi…) et à côté de « À caler » ; notes en encadré jaune dans le moment, modifiables / supprimables. Supprimées avec les jours retirés en réduisant les dates de l'étape. Serveur : table `trip_day_notes` (`time_of_day` NULL = « À caler »), routes `POST /api/trip-plans/:id/items/:itemId/day-notes` `{ dayDate, timeOfDay?, text }`, `PATCH|DELETE /api/trip-plans/:id/day-notes/:noteId`.
- Participants d'un voyage : pas de nombre maximum pour l'instant.
- **Hébergement pour chaque soir** : ligne « Hébergement » en bas de chaque journée. « + Ajouter un hébergement pour cette nuit » ouvre une fenêtre : nom (suggestions qui le placent sur la carte), **arrivée** (ce soir-là par défaut, bornée par le voyage) et **nombre de nuits** (« Départ le dimanche 11 juillet » ; dernier départ possible : le jour du retour), heures d'arrivée / de départ, prix **total** par défaut (ou par personne), lien de réservation, note. Le soir d'arrivée : carte complète (« Du 7 juil. au 9 juil. · arrivée 15:00 · départ 11:00 », prix, note, « Voir la réservation », qui dort là — bouton « J'y dors », auteur inscrit d'office) ; soirs suivants : rappel « Hotel X · nuit 2/2 ». Comptés dans le budget. Carte du voyage : pastille « lit » avec « Mer. 7 juil. · 2 nuits » (filtre jour par jour : l'hébergement de la nuit). Réduire les dates d'une étape supprime les hébergements qui commencent hors des nouvelles dates. Serveur : table `trip_stays`, routes `POST /api/trip-plans/:id/items/:itemId/stays`, `PATCH|DELETE /api/trip-plans/:id/stays/:stayId`, `POST …/stays/:stayId/join`.
- Note d'un billet : même encadré que la note d'une adresse (texte plus petit, fond léger).
- Billet : modifier / supprimer sur la ligne du trajet (plus dans une colonne à droite) ; note, prix, participants et fichiers prennent toute la largeur du billet. Plan de voyage : listes ajoutées récemment (notes, hébergements, fichiers) complétées à vide si le serveur ne les renvoie pas encore (page plus cassée avec un serveur pas à jour).
- **Agenda : adresses et billets dans une seule liste par moment** (et dans « À caler », « À visiter ») : un train avant une adresse et un autre après, dans l'ordre voulu (avant : billets toujours au-dessus des adresses, deux listes séparées). Glisser-déposer commun (`tripAgenda.ts`) ; l'ordre mêlé est enregistré par `PATCH /api/trip-plans/:id/items/:itemId/agenda-order` `{ entries: [{ kind: 'place' | 'ticket', id }] }`.
- **Trajet avant la 1re étape** : bouton « Ajouter un trajet avant Turin » en haut de l'itinéraire (trajet en tête, arrivée = la 1re étape, date = son premier jour). Serveur : `atStart: true` à la création d'un élément.

- **Billets sur une adresse** (entrée de musée…) : icône **trombone** seule dans la ligne d'actions de l'adresse (à côté de note + / € +), même menu « Pour qui ? » et mêmes limites que les billets ; pastilles sous l'adresse. Fichiers d'un billet, d'une adresse ou d'un hébergement : composants communs `TripFileChips.vue` / `TripFileAttach.vue`, clé `TRIP_FILES_KEY` (`kind` : ticket | place | stay). Serveur : tables `trip_place_files`, `trip_stay_files`, routes `…/places/:placeId/files` et `…/stays/:stayId/files` (comme celles des billets).
- **Réservation d'hôtel** : « Joindre la réservation » (PDF / photo) sur la carte de l'hébergement (soir d'arrivée).
- Billet : type de transport **Bus** ; **prix en pastille** dans le titre du billet (« 39 €/pers. »), détail dessous seulement s'il y a un partage. Correction : le prix d'un billet hors voiture n'était jamais enregistré (carburant / péages effacés à null pris pour une voiture).
- **Heures de 5 en 5 minutes** (billets, hébergements) : sélecteur `TripTimeSelect.vue`, heures à gauche, minutes à droite, comme le natif.
- **Adresse ajoutée à la main** (pas trouvée par la recherche) : « Pas dans la liste ? Ajouter à la main » — nom, catégorie, adresse facultative (placée sur la carte si elle est trouvée, sinon sans position, absente de la carte). Serveur : `trip_places.address_text`, latitude / longitude facultatives.
- **Catégorie d'une adresse modifiable** : clic sur la pastille de couleur (menu des catégories). Serveur : `typeOfAdress` dans `PATCH …/places/:placeId`.
- **Tout le monde inscrit** par défaut sur une nouvelle adresse, un nouveau billet ou trajet (avant : l'auteur seulement ; hébergement : toujours l'auteur).
- Correction : vider un champ d'un hébergement (lien de réservation, note, heures, prix) ne l'effaçait pas (champ vide non envoyé) ; envoyé à null désormais.
- **Aperçu** (`/plans/<id>/apercu`, bouton **Aperçu** à côté de Itinéraire / Carte dans la barre collante du voyage) : itinéraire en lecture seule sur une feuille claire — en-tête, étapes jour par jour (moments, « Dans la journée », notes, hébergement de la nuit), trajets, « Autres idées », qui vient (avatars + noms, ou « Tout le monde »), budget. Barre collante : retour, **Partager**, **Exporter en PDF** (participants connectés seulement). Export : impression d'un document à part (iframe) contenant la feuille seule (plusieurs pages), puis **tous les fichiers joints** (billets, entrées, réservations) page par page, rendus en images par `pdfjs-dist` (`tripPrintAttachments.ts`).
- **Lien public de l'aperçu** : **Partager** crée un lien `/apercu/<jeton aléatoire>` (copier, envoyer, WhatsApp, Facebook, X, e-mail ; **désactivable**), lisible sans compte, en lecture seule, sans export ; comptes et noms des fichiers masqués, fichiers inaccessibles. Serveur : `trip_plans.share_token`, `POST|DELETE /api/trip-plans/:id/public-link`, `GET /api/public/trip-plans/:token`.
- **Adresse des pages d'un voyage aléatoire** : `/plans/<slug>` (16 caractères) au lieu du numéro ; ancien lien `/plans/<numéro>` redirigé pour un participant ; « Plan introuvable » pour les autres. Serveur : `trip_plans.slug` (donné aux voyages existants au démarrage), `GET /api/trip-plans/resolve/:key`.
- **Vue Carte sans défilement** : la carte occupe exactement la hauteur restante de l'écran.
- **Dupliquer un voyage** (menu ⋮ des cartes de la liste) : copie « … (copie) » ouverte tout de suite ; on en est le créateur ; participants **sans compte** copiés (pas ceux avec un compte), inscriptions suivies ; fichiers joints et lien public non copiés. **Supprimer** dans le même menu (créateur).
- Participants **sans compte renommables** (crayon dans la fenêtre des participants, créateur). La fenêtre suit la liste en direct.
- **Invitation d'un compte** : notification « X vous invite au voyage » (clic : le voyage), badge **Invitation** sur la carte de la liste ; dans le voyage, bandeau **Accepter / Refuser** (lecture seule en attendant). Refuser, quitter (« Quitter le voyage » dans la fenêtre des participants, ouverte à tous) ou être retiré par le créateur : désinscrit de tout, fichiers joints rattachés à lui supprimés (R2 compris). Le créateur est notifié (rejoint, refusé, quitté). Serveur : `trip_participants.invite_status` ('pending'), `POST /api/trip-plans/:id/invitation` `{ accept }`, `POST /api/trip-plans/:id/leave`.
- **Plan d'exemple pour chaque compte** : copie du voyage modèle (`TRIP_EXAMPLE_PLAN_SLUG`, par défaut `WhLbqWbDKVaUAXB1`) donnée une fois, à la première visite de `/plans` (comptes existants et nouveaux) : le compte en est le créateur, « Jean Dupont » remplace les autres participants ; badge **Exemple** ; modifiable et supprimable, jamais redonné. Le modèle porte le badge **Modèle** et ne peut être supprimé que par un admin. Serveur : `trip_plans.is_example`, `users.trip_example_seeded`.
- Aide « Planifier un voyage » refaite (création et agenda, participants et invitations, billets et fichiers, aperçu / PDF / partage, dupliquer / supprimer) : appliquée une fois à l'aide en ligne au démarrage (`refreshTripPlansHelp`), modifiable ensuite par les admins.
- **Archiver un voyage** (menu ⋮ des cartes de la liste : Archiver / Désarchiver) : la liste `/plans` a deux onglets, **Actifs** (par défaut) et **Archivés**, avec leur nombre (`?onglet=archives` dans l'URL). Archivage **personnel** : il ne change rien pour les autres participants. Un voyage archivé s'ouvre et se modifie comme avant, avec un bandeau « Voyage archivé » et **Désarchiver**. Serveur : `trip_participants.archived_at`, `POST /api/trip-plans/:id/archive` `{ archived }`, `archived` dans la liste et le détail. Aide « Dupliquer, archiver ou supprimer un voyage » mise à jour une fois au démarrage (`help_seed_trip_plans_v3`).
- Paramètres (PC) : bloc **Stockage** du bas refait en carte — « 2,3 Go utilisés sur 50 Go » et pourcentage, jauge, ce qui compte dans le stockage, bouton « Passer à 50 Go avec Premium » / « Premium actif » (fini « Vous avez droit à 50Go de stockage de photo »). Version compacte (barre latérale, liste mobile) dans le même ordre.
- **Page `/plans` étoffée** : texte de présentation et pastilles (Agenda jour par jour, À plusieurs, Budget partagé, Export PDF) ; encart **invitations** en attente (Voir / Refuser avec confirmation / Accepter, sans ouvrir le voyage ; elles ne sont plus dans les onglets) ; **prochain voyage** mis en avant (en cours « jour 3 sur 10 », sinon « Départ dans 12 jours » / « demain ») au-dessus de la grille (onglet Actifs) ; carte en pointillés **« + Planifier un voyage »** en fin de grille ; lien « Comment ça marche ? » vers l'aide « Créer un plan de voyage ».
- **600 photos par album en Premium** (300 en gratuit, limite de l'offre du créateur de l'album, déjà appliquée par le serveur) : la page de création d'album suit désormais l'offre une fois chargée (elle affichait 300 si l'offre n'était pas encore connue) ; aide « Créer mon premier album », « Créer un album » et « Partager avec des abonnés » mises à jour (une fois au démarrage, `help_seed_album_limit_v1`) ; page Premium : ligne « Photos & vidéos par album » 300 / 600.
- **Envoi des photos en arrière-plan** : à la création d'un album, l'envoi continue quand on quitte la page ; message sur la page de création (on peut naviguer, garder l'appli ouverte) ; barre en bas de l'écran partout dans l'appli « Album X · 120 / 300 photos ajoutées… » puis « Voir l'album » (`albumUploadStore.ts`, `AlbumUploadSnackbar.vue`) ; alerte du navigateur si on ferme l'onglet pendant l'envoi ; fin de l'envoi : ouverture de l'album seulement si on est encore sur la page de création.
- **Voiture de location dans un trajet** : champ **Location** à côté de Carburant et Péages ; prix du trajet = location + carburant + péages (total partagé entre ceux qui viennent, par défaut) ; détail « Location 250 € · Carburant ≈ 62 € · Péages 24 € » (et dans l'aperçu / PDF). Serveur : `trip_tickets.rental_amount`, `rentalAmount` dans `PATCH …/tickets/:ticketId`.
- **Retouche des vidéos** (« Retoucher la vidéo », propriétaire) : l'éditeur des photos s'ouvre aussi sur une vidéo, avec en plus **Découper** (début / fin du passage gardé) et **Son** (couper le son) ; Recadrer, Réglages et Filtres s'appliquent à chaque image (même rendu WebGL que les photos) ; lecteur dans l'aperçu (lecture en boucle sur le passage). À l'enregistrement, la vidéo est recalculée dans le navigateur (Mediabunny, `videoEditExport.ts`, progression en %) puis envoyée avec son aperçu. Non destructif comme les photos : l'original est gardé (`originalPhoto`), chaque retouche repart de lui, « Rétablir l'original » le remet. Serveur : `routes/videoEdit.ts`, `GET|PUT /api/photos/:id/video-edit`, `GET …/video-edit/source`, `POST …/video-edit/revert`. Remplace l'action « Supprimer le son » (retirée avant mise en ligne). Aide : nouveau sujet « Retoucher une photo ou une vidéo » (ajouté une fois au démarrage).
- **Photo de profil / couverture depuis ses albums** : le bouton appareil photo (avatar, couverture) propose **Depuis mon appareil** (comme avant) ou **Choisir dans mes albums** (grille de ses albums par leur couverture, puis les photos de l'album choisi, chargées à la demande : `ModalPickAlbumPhoto.vue`) ; et sur chacune de ses photos, **Utiliser comme photo de profil** / **Utiliser comme couverture**. Toujours suivi du recadrage existant (`useProfileImageEditor.ts`) ; la page de profil et la barre latérale suivent (événement `PROFILE_MEDIA_UPDATED`). Aide « Personnaliser son profil » mise à jour (une fois au démarrage).
- **Conseils d'un voyage au bouton « ? »** (bouton rond flottant, au-dessus du retour en haut, ajouté aussi sur cette page) au lieu de l'affichage automatique à la création : seulement les conseils des zones affichées (vue Itinéraire), jusqu'à 12 — étapes, À visiter, adresses conseillées, journée, adresse (catégorie, note, prix, qui vient, billet), hébergement, trajets, note libre, itinéraire / carte, participants, budget, aperçu. Visite : écran assombri dès le départ, zone attendue (chargement) puis centrée, conseil passé si sa zone n'existe pas ; « Conseil suivant » en bouton plein, avant « Passer ».
- **Défi : carte en relief** — fond « Blue Marble » de la NASA (GIBS, domaine public) jusqu'au zoom 8 : relief, mers / océans / lacs, forêts et zones arides, sans noms ; OpenStreetMap au-delà (`challengeBaseLayers.ts`, carte du jeu et des résultats) ; frontières en blanc. **Nouveau barème du lieu exact** : 600 points à moins de 1 km, puis `600 × e^(−km / 750)` (≈ 525 à 100 km, 400 à 300 km, 160 à 1 000 km, 42 à 2 000 km) au lieu de 600 − 2 × km (0 au-delà de 300 km). S'applique aux parties jouées après la mise en ligne. Textes du jeu et aide « Comment marche le Défi » mis à jour.
- Défi : fond NASA retiré (retour utilisateur) — **OpenStreetMap en couleurs à tous les zooms** (plus de filtre noir et blanc), carte du jeu, des résultats et vignette ; survol / sélection des zones en noir ; mentions des fonds en bas à droite.
- **Finances : sections et groupes par mois** — chaque section et chaque groupe appartient à un mois (`month` 'YYYY-MM' sur `finance_sections` / `finance_groups`). Sur un mois : le panneau Sections et le donut « Répartition des dépenses » ne montrent que ses sections / groupes et ses opérations (le choix Tout / Période disparaît) ; « Non classé » ne compte que les lignes du mois. Sur « Toutes les périodes » : pas de panneau (message « choisis un mois ») et le donut additionne les sections / groupes de même nom d'un mois à l'autre. **Reprendre les sections d'un autre mois** : sur un mois vide, bouton « Reprendre celles de <dernier mois avec des sections> » ; sinon menu « Reprendre » (choix du mois) — mêmes noms, couleurs, ordre et groupes, **sans les dépenses** ; ce qui existe déjà sous le même nom n'est pas dupliqué (`POST /api/admin/finance/months/copy { from, to }`). Une ligne ne se classe que dans une section de son mois (menus, fenêtre d'ajout, contrôle serveur) ; déplacer sa date dans un autre mois la déclasse. Migration : sections existantes rattachées au mois où elles ont le plus d'opérations (septembre 2026), groupes au mois de leurs sections.
- Finances, tableau des opérations : **tri par date** plus récentes / plus anciennes d'abord (puce dans la barre d'outils ou clic sur l'en-tête « Date »), retour à la page 1, choix mémorisé sur l'appareil (localStorage).
- **Finances : noms des commerces** — correspondances « si le libellé contient <mot-clé> → <vrai nom> » (table `finance_aliases`, mot-clé unique par compte sans tenir compte de la casse ; `GET|POST /api/admin/finance/aliases`, `PATCH|DELETE …/:id`). Appliquées à l'affichage à toutes les opérations, passées et futures (casse, accents et espaces ignorés ; plusieurs correspondances : le mot-clé le plus long l'emporte, `helpers/financeAliases.ts`, testé). Correspondance établie : **le vrai nom s'affiche en titre, en majuscules**, le libellé du relevé derrière une icône « i » (survol sur ordinateur, appui sur téléphone ; tableau et détail d'une section) ; la recherche porte aussi sur le nom. Gestion : bouton « Commerces » de l'en-tête (liste, nombre d'opérations concernées, modifier, supprimer) ou bouton boutique sur une ligne (mot-clé pré-rempli avec le libellé complet de la ligne, à raccourcir au mot du commerce ; ou ouvre la correspondance existante).
- **Finances : récap des frais fixes** (bouton « Frais fixes » de l'en-tête, modal `FinanceFixedChargesDialog.vue`) — à partir des opérations des sections « frais fixes » (nom de la section ou de son groupe contenant « fixe »), tous mois confondus. Chaque prélèvement est reconnu d'un mois à l'autre (même commerce — correspondance ou libellé nettoyé des dates, références, n° de carte, mois du loyer, capital du prêt — et même montant, `helpers/financeFixedCharges.ts`, testé) et rangé **par jour du mois** (date d'arrivée sur le compte ; « 6–7 » si le jour varie) ; régularité (chaque mois, N fois par mois, seulement en tel mois), section, montant, et « Passé le … » ce mois-ci ou « Prévu ~ … » (prochaine échéance estimée). En haut : moyenne mensuelle, rentrées liées (participation au loyer, remboursements) et reste à charge ; rentrées listées à part.
- **Finances : note générale** au-dessus du graphique (« Mes notes », `FinanceNoteCard.vue`) : texte libre enregistré tout seul (~1 s après la frappe, en quittant le champ ou la page ; indicateur Enregistrement… / Enregistré / Réessayer). Table `finance_notes` (une note par compte), `GET|PUT /api/admin/finance/note`.
- **Finances : bouton « Annuler »** (en-tête, + Ctrl/Cmd+Z hors saisie ; bulle « Annuler : <dernière modification> ») — annule les modifications une par une, de la plus récente à la plus ancienne (50 max, historique en mémoire, vidé au rechargement) : classement / déclassement, ajout, modification, commentaire et suppression d'une ligne, import d'un relevé (supprime les lignes ajoutées), création / renommage / couleur / suppression d'une section ou d'un groupe, réorganisation, reprise des sections d'un autre mois, correspondances. Les suppressions renvoient désormais l'élément supprimé et des routes le restaurent à l'identique (`POST /api/admin/finance/transactions/restore` avec l'empreinte d'import, `…/transactions/delete-many`, `…/sections/restore` avec ses lignes, `…/groups/restore` avec ses sections) ; un élément recréé a un nouvel id, suivi par les annulations plus anciennes. La note générale garde son propre retour arrière (Ctrl+Z dans le champ).
- Finances, note : **une note par mois** (retour utilisateur) — « Mes notes · <mois> » change avec le mois affiché (la note en cours est enregistrée avant de changer de mois) ; sur « Toutes les périodes », les notes de chaque mois en lecture, du plus récent au plus ancien. Table `finance_month_notes` (clé compte + mois), `GET /api/admin/finance/notes`, `PUT /api/admin/finance/notes/:month` ; la note unique déjà écrite est reprise dans le mois où elle a été écrite (octobre 2026) et l'ancienne table `finance_notes` supprimée (migration au démarrage).
- Finances, sélecteur de mois : **tous les mois du calendrier**, même sans opération (ex. août avant le premier relevé), de 12 mois avant le premier mois connu jusqu'au mois suivant le dernier / le mois courant ; flèches mois par mois ; dans le menu, les mois vides sont grisés (« Aucune opération »).
- Correctif PC : pied de page **écrasé / à moitié dehors** sur les pages plus hautes que l'écran — `#main` est une colonne flex de hauteur bornée et le pied de page (`min-height: 0`) rétrécissait au lieu de défiler ; `flex-shrink: 0` sur `#footer` (`AppFooter.vue`).
- Correctif page Adresses : après la modification d'une adresse (type, notes, photos…), **la fiche ouverte se met à jour** (elle gardait l'ancienne copie jusqu'à sa réouverture ; la liste et les pastilles étaient déjà rechargées) — `reloadList` reprend l'adresse sélectionnée dans la liste rechargée.
- Correctif visionneuse photo (mobile) : **deux suppressions d'affilée** — après la 1re, le glissement vers la suivante puis le retrait de la photo ramenaient l'index à sa valeur dans le même tick, le watch ne se déclenchait pas et la visionneuse restait pointée sur la photo supprimée (la 2e suppression ne faisait rien tant qu'on ne glissait pas ailleurs). `removeFromViewer` remet désormais la photo courante à jour lui-même (`ModalOpenPhoto.vue`).

### Visibilité photo par photo (public / abonnés / privé dans un même album)

Un voyage = un seul album, et chaque photo a son public : paysages en public, photos des amis en abonnés, photos intimes en privé.

- **Règle** (`backend/src/lib/photoVisibility.ts`, testée) : `photos.visibility` ∈ `public | followers | private` (colonne existante, jusqu'ici inutilisée — toutes les photos étaient `public`, donc rien ne change pour l'existant). L'**album reste le plafond** : il faut d'abord voir l'album (règles existantes, `canViewAlbum`), puis la photo — public : tous ceux qui voient l'album ; abonnés : son auteur, ses abonnés et les « initiés » de l'album (créateur et membres d'un album partagé) ; privé : son auteur uniquement (ni abonné, ni membre, ni créateur de l'album partagé). Toute autre valeur historique (`friends`) = privé. Nouvelle photo (envoi, vidéo, QR code) : `public`. Déplacement / copie : la photo garde sa visibilité.
- **Aucune trace** pour qui ne peut pas voir une photo (pas de compteur « photos réservées », choix utilisateur) : grille de l'album (`GET /api/photos/:folder` filtré), nombre de photos et **couverture** des albums listés (`applyPhotoVisibilityToAlbums` : couverture restreinte remplacée par la 1re photo visible, sans miniature dédiée), aperçus du fil, photos du profil et globe du profil (`/api/photos/all` : album ET photo), compteurs et statistiques du profil, badges de l'annuaire, photos liées aux adresses, likes / commentaires / téléchargement d'une photo (`canViewAlbumContent` vérifie album + photo), ZIP de l'album (photos privées des autres membres exclues).
- **Vues communautaires** (RG conservée : photos publiques seulement) : Défi (inchangé), recherche par thème, globe de la communauté, photos à la une du fil, suggestions de tags → photo publique **et** album public (`publicPhotoSql`).
- **Fuites existantes corrigées au passage** : la recherche par thème, le globe de la communauté, les photos du profil, les likes / commentaires et le téléchargement d'une photo ne vérifiaient que la ligne photo (toujours `public`), pas son album — une photo d'album privé pouvait y apparaître.
- Changer la visibilité d'un album **ne réécrit plus** celle de ses photos (il décoche seulement « à la une » s'il n'est plus public). Vitrine (« à la une ») : photo publique d'un album public ; une photo passée en abonnés / privé quitte la vitrine et le défi ; redevenue publique dans un album public, elle retrouve le défi si elle y avait été tirée.
- **Réglage** (pas au moment de l'envoi, choix utilisateur) : `PUT /api/voyages/:folder/photos/visibility { photoIds, visibility }` (auteur, ou créateur de l'album pour toutes) — depuis **une photo** (action « Visibilité : … » du menu / visualiseur, rangée dans « Plus » sur mobile) ou la **sélection multiple** de l'album (bouton œil). Modale `ModalPhotoVisibility.vue` : 3 cartes Public / Abonnés / Privé, rappel quand l'album privé / abonnés rend le choix sans effet, avertissement « quitte la vitrine ». Pastille (personnes / cadenas) en haut à droite des vignettes restreintes, pour leur auteur et le créateur de l'album. Pas de « Voir comme… » (choix utilisateur).
- Aide : « Public, abonnés ou privé », « Déplacer ou copier des photos », « Gérer les photos d'un album » réécrits une fois au démarrage (`help_seed_photo_visibility_v1`).
- Retours visuels (visibilité photo) : **barre d'actions du visualiseur PC** alignée sur le mobile — 5 boutons au plus (Voir l'album, Infos, Retoucher, Déplacer, Supprimer), le reste (Tags, Visibilité, Profil, Couverture, Vitrine, Partager, Télécharger) dans un bouton **Plus** (3 points) ouvrant le même menu (mêmes libellés et descriptions), à droite de la barre. Libellé « Utiliser comme **photo de** couverture » (+ aide « Personnaliser son profil », `help_seed_profile_images_v2`). **Statut de visibilité** de ses propres photos : sur mobile en petit au-dessus de la barre d'actions du visualiseur (icône + Public / Abonnés / Privé), sur PC dans les détails de la photo, au-dessus de la date. Modale de visibilité : marges intérieures (24px, 16px sur mobile) et largeur bornée (480px).
- Visibilité photo, retours suivants : couleurs des albums reprises (Public vert, Abonnés orange, Privé rouge — `color` dans `PHOTO_VISIBILITY_OPTIONS`). PC : **chip coloré centré** au-dessus de la date dans les détails de sa photo (plus de ligne « Visibilité ») ; mobile : même chip coloré au-dessus de la barre d'actions. Modale de visibilité : largeur `calc(100vw - 48px)` au plus (elle débordait à droite sur petit écran, v-dialog gardant 24px de chaque côté) ; sur mobile, les 3 choix **en lignes** (icône à gauche, libellé et description).
- Chip de visibilité (PC et mobile) **cliquable** : ouvre la modale de visibilité (même action que « Visibilité » du menu, petite flèche ▾ sur le chip quand on peut la changer) ; le chip se met à jour après l'enregistrement.
- Choix de visibilité (modale d'une photo et sélecteur d'un album, création comme modification) : l'option **sélectionnée prend sa couleur** (Public vert, Abonnés orange, Privé rouge — bordure, fond, icône et libellé), comme les chips. Chip de visibilité sur PC : petite flèche ▾ toujours affichée (sur ses propres photos), le clic ouvre directement la modale (`changeVisibility` exposé par `usePhotoActions`).
- Mobile : chip de visibilité **retiré de la barre d'actions** du visualiseur (retour utilisateur) — il reste dans les détails de la photo (glisser vers le haut), cliquable comme sur PC.
- Modale de visibilité d'une photo : **plus de boutons Annuler / Enregistrer**, un clic sur un choix l'enregistre aussitôt (roue de chargement sur le choix, la modale se ferme ; même visibilité qu'avant : simple fermeture ; échec : le choix précédent revient). Les avertissements (album privé / abonnés qui limite ce choix, photos qui quitteraient la vitrine en abonnés ou privé) sont affichés d'emblée.
- Aide mise à jour sur la visibilité des photos (`help_seed_photo_visibility_v2`, réécrit une fois au démarrage) : « Public, abonnés ou privé » refait en entier (visibilité d'un album, de chaque photo avec l'exemple du voyage entre amis, l'album comme limite, changer la visibilité d'une ou plusieurs photos — menu Plus, chip coloré, bouton œil, enregistrement au clic —, pastilles de la grille, ce que voient les autres, vitrine, Défi, albums partagés, ZIP) ; « Gérer les photos » (menu Plus d'une photo), « Qui peut faire quoi » (album partagé : chacun règle ses photos, le créateur aussi celles des membres ; abonnés / privé dans un album partagé), « Mes photos dans le défi » (photos publiques uniquement, passage d'une photo en abonnés / privé).
- **L'album contraint la visibilité de ses photos** (décision utilisateur, remplace « l'album n'est qu'un plafond ») — `lib/photoVisibility.ts` (`allowedPhotoVisibilities`, `clampPhotoVisibility(Sql)`, `applyAlbumVisibilityToPhotos`, testés) :
  - album public : photo publique / abonnés / privée ; album abonnés : abonnés ou privée ; album privé : privée seulement (refus 400 `album_visibility` sinon ; choix interdits grisés dans la modale, qui reçoit `albumVisibility` avec les photos de l'album).
  - **A** — nouvelle photo (envoi, vidéo, QR code, création d'album) : visibilité de son album. Déplacement / copie : visibilité gardée si l'album cible le permet, sinon ramenée à la sienne.
  - Album **fermé** : vers privé → toutes ses photos privées ; public → abonnés → ses photos publiques passent en abonnés (les autres inchangées). Indiqué dans « Modifier les infos de l'album » avant d'enregistrer.
  - **B** — album **ouvert** (privé → abonnés / public, abonnés → public) : question obligatoire dans la modale de modification s'il a des photos concernées (« N photos sont privées / réservées aux abonnés. Les rendre publiques / visibles par vos abonnés aussi ? » Oui / Non, garder leur visibilité) → `openPhotos` dans `PUT /api/voyages/:id` : les photos qui avaient l'ancienne visibilité de l'album prennent la nouvelle. Jamais d'ouverture sans accord.
  - Mise à niveau au démarrage (idempotente) : photos d'albums privés → privées, photos publiques d'albums abonnés → abonnés (prod au 26/10 : 21 photos publiques d'un album abonnés concernées ; rien ne change pour les visiteurs, l'album les limitait déjà).
  - La page de l'album relit ses photos après un changement de visibilité de l'album. Aide mise à jour (`help_seed_photo_visibility_v3`).
- Correctif : après « Modifier les infos de l'album », les chips et pastilles de visibilité (et les actions du propriétaire) disparaissaient — la réponse de `PUT /api/voyages/:id` ne portait pas `ownerUsername`, la page ne se savait plus sur son propre album. La réponse renvoie maintenant le propriétaire et le nombre de photos, la page fusionne au lieu de remplacer, et relit toujours ses photos après une modification.
- **Détail d'un album, PC : barre d'actions horizontale** au-dessus des photos (remplace le bouton réglages flottant, gardé sur mobile) — à gauche likes / commentaires et, pour un album partagé, les avatars + nombre de membres (ouvre la gestion des membres ; le bandeau « Album partagé » reste sur mobile) ; à droite le tri (+ « Réorganiser » en ordre personnalisé ; déplacé d'au-dessus de la grille, qui le garde sur mobile), **+ Ajouter des photos** (ou « mes photos » pour un membre), **Modifier**, et un menu **⋯** (membres, notes, dupliquer, puis suppressions en rouge après un séparateur). **Collante** au défilement (`position: sticky` dans `#main`), compacte une fois collée (sentinelle + IntersectionObserver) ; pas collante avec les commentaires ouverts ni pendant la réorganisation. Partager et Télécharger restent dans la bannière (choix utilisateur). Aide mise à jour (`help_seed_album_toolbar_v1`).
- Barre d'actions PC de l'album, retour : likes / commentaires **remis dans leur barre** (au-dessus), bandeau « Album partagé » remis sur PC aussi. La barre d'actions est une barre **à part**, en dessous, au **style de la barre verticale du visualiseur à l'horizontale** (fond translucide flouté, icône + petit libellé 0,7rem sous chaque action, suppressions en rouge, « Ajouter » au même style que les autres (le bouton plein faisait croire à une sélection)), centrée, **toutes les actions sur une ligne, sans menu ⋯** : Trier (menu des 3 tris), Réorganiser (ordre personnalisé), Modifier, Ajouter, Membres, Dupliquer, Notes, Suppr. notes, Supprimer. Toujours collante au défilement (compacte une fois collée). Aide : `help_seed_album_toolbar_v2`.
- Barre d'actions PC de l'album : **toute la largeur disponible** (les actions se la partagent, 96px minimum chacune, passage à la ligne si l'écran est trop étroit) et **libellés complets** (« Modifier les infos de l'album », « Ajouter des photos & vidéos », « Partager avec des membres » / « Membres de l'album », « Dupliquer l'album », « Ajouter des notes », « Supprimer les notes », « Supprimer l'album », le tri en cours — ex. « Plus récentes d'abord » —, « Réorganiser les photos »), sur deux lignes au besoin.
- Barre d'actions PC : « Ajouter des photos & vidéos » au même style que les autres boutons (le bouton plein faisait croire qu'il était sélectionné). Menus de tri (PC et mobile) : texte sous le titre « L'ordre choisi s'applique à tous ceux qui consultent l'album. »
- Barre d'actions PC de l'album **verticale, fixée à droite** des photos (sous la barre de navigation), visible en permanence, même style que la barre du visualiseur ; la page lui réserve 128px à droite (la barre de profil occupe déjà la gauche). Libellés courts (Trier, Réorganiser, Modifier, Ajouter, Membres, Dupliquer, Notes, Suppr. notes, Supprimer), libellé complet au survol ; menu de tri ouvert vers la gauche. Plus de sentinelle / barre collante. Défile elle-même si l'écran est trop bas. Aide : `help_seed_album_toolbar_v3`.
- **Notes d'un album de plus d'un mois** : seuls les jours qui ont au moins une photo sont proposés (modale « Ajouter des notes » et onglet Notes), plus ceux qui ont déjà une note, des adresses liées ou une note de membre (rien n'est perdu). Album d'un mois au plus (31 jours) : tous les jours, comme avant. Stockage inchangé (« Jour N » compté depuis le début de l'album) ; pour un long album, chaque jour est affiché par sa date (sans « Jour N » ni pastille). `views/voyagePage/helpers/albumNoteDays.ts` (testé). Aide « Les notes jour par jour » complétée (`help_seed_note_days_v1`).
- **Album partagé : toutes les photos visibles par ceux qui voient l'album** (décision utilisateur, comme un album partagé Google Photos) — l'album est public ou abonnés ; ses photos sont stockées en `public` (= visibles par tous ceux qui voient l'album, l'album restant la limite ; exception à « album abonnés → pas de photo publique », sinon une photo d'un membre ne serait vue que par ses propres abonnés) et leur visibilité n'est pas modifiable (`PUT …/photos/visibility` → 400 `shared_album` ; pas d'action Visibilité, de chip, de bouton œil ni de pastille). Clé `'shared'` dans `lib/photoVisibility.ts` (`albumVisibilityKey`) : nouvelle photo, vidéo, QR code et transfert vers un album partagé → public ; changer la visibilité de l'album ne touche pas aux photos. Album qui devient partagé (1er membre accepté, `refreshSharedFlag`) : toutes ses photos passent en public — **prévenu au moment d'inviter** (« N photos sont en abonnés ou privées… », `ModalAlbumMembers.vue`). Album qui n'est plus partagé : photos gardées publiques, de nouveau réglables. Les vues communautaires et la vitrine exigent toujours un album public. Mise à niveau au démarrage (aucun album partagé en prod au 26/10). Aide : `help_seed_shared_photos_public_v1`.
- Notes : **« Ajouter des notes » n'ouvre plus de modale** (supprimée, `ModalVoyageNotes.vue`) — l'action crée l'onglet Notes (notes vides enregistrées, sans message) et l'ouvre ; chaque jour s'écrit ensuite directement dans l'onglet (« Ajouter une note » / « Modifier »). Long album sans photo : message dans l'onglet. Aide : `help_seed_note_days_v2`.
- **Notification « Nouveau badge / succès »** (`award_unlocked`, sans auteur) : badges à paliers (albums, adresses, photos géolocalisées, ajouts à des listes — comptés sur tout son contenu, quelle que soit la visibilité) et succès du Défi. Table `user_awards` (une ligne par badge / succès obtenu) ; `lib/awards.ts` (`checkNewAwards`, testé) appelé sans bloquer après : création / duplication d'album, ajout de photos (album, QR code, ancien envoi), déplacement / copie, modification d'une photo (position), création d'adresse, ajout à une liste, réponse au lieu exact du Défi. Au 1er démarrage, les badges déjà obtenus sont enregistrés **sans** notification (`awards_seeded_v1`). Notification : médaille couleur du palier (trophée pour un succès), « Nouveau badge débloqué : « Globe-trotteur » (argent) 🎉 », un clic ouvre Paramètres › Badges. Aide « Badges » et « Les succès du défi » complétées.

## Retour utilisateur : visualiseur mobile, boutons à appuyer deux fois après un glissé

> ⚠️ Fait, type-check OK, pas encore vérifié sur téléphone.

- Constat (mobile, détail d'un album) : ouvrir une photo, glisser vers la suivante puis revenir sur la première — il fallait appuyer deux fois sur un bouton de la barre d'actions pour que l'action parte. Même cause que la fermeture des détails corrigée plus haut : après un glissé, le navigateur avalait le premier appui (pas de « click »).
- Correctif (`ModalOpenPhoto.vue`) : les boutons de la barre d'actions mobile (et « Plus ») déclenchent leur action au relâcher du doigt s'il n'a pas bougé (`onBarTap`), avec `preventDefault` pour que le click qui suivrait ne relance pas l'action. Le click reste pour la souris / le clavier ; desktop inchangé.

## Retour utilisateur : actions d'une photo de la vitrine (son propre profil)

> ⚠️ Fait, type-check OK, pas encore vérifié sur téléphone.

- Visualiseur ouvert depuis la vitrine de son propre profil (mobile et PC) : **5 actions seulement, pas de « Plus »** — Voir l'album, Info, Tags (« Modifier les tags » / « Ajouter des tags »), Partager, Retirer (de la vitrine). Plus de Retoucher, Photo de profil / couverture, Visibilité ni Télécharger séparé.
- « Partager » regroupe partage et téléchargement : la fenêtre de partage (`ModalSharePhoto.vue`, prop `withDownload`) ajoute une ligne « Télécharger la photo » sous « Envoyer la photo » / « Copier le lien ».
- Ailleurs (album, profil d'un autre), actions inchangées. Code : `viewerActions` dans `usePhotoActions.ts`.

## Retour utilisateur : détails des comptes dans le board admin

> ⚠️ Fait, type-check OK, pas encore vérifié dans l'appli.

- Admin › Gestion › Comptes : sous chaque utilisateur, son **email**, sa **date d'inscription** et sa **dernière connexion** (date + heure, « — » tant qu'elle n'est pas connue). La recherche porte aussi sur l'email.
- Colonne `users.last_seen_at` (TIMESTAMPTZ, ajoutée au démarrage) mise à jour à la connexion, à la confirmation d'inscription, à la réinitialisation du mot de passe et à chaque ouverture de l'appli avec une session active (`GET /api/auth/me`, appelé par `authStore.restoreUser`). Vide pour les comptes existants jusqu'à leur prochaine visite.
- `GET /api/admin/users` renvoie en plus `email`, `createdAt`, `lastSeenAt`.
- Localisation à l'inscription : écartée (décision utilisateur).

## Retour utilisateur : couverture d'album, thèmes repliés, dates des cartes magazine / polaroïd

> ⚠️ Fait, type-check OK, pas encore vérifié dans l'appli.

- Modale « Modifier les infos de l'album » : section **Thèmes repliée par défaut** (clic sur l'en-tête pour l'ouvrir ; le nombre de thèmes choisis reste affiché). `VoyageFormFields.vue`.
- **Suppression de la photo de couverture** : la première photo restante (ordre d'affichage) devient la couverture (`deletePhotoFromVoyage`, même règle qu'au déplacement) ; la réponse renvoie `picture`. La page de l'album relit la bannière après une suppression depuis le visualiseur comme depuis la sélection (`removePhotosFromGrid`). Les albums dont la couverture pointe déjà vers une photo supprimée ne sont pas corrigés automatiquement : choisir une nouvelle couverture.
- Visualiseur, page d'un album : action **« Mettre en couverture de l'album »** (« Couv. album »), pour le créateur de l'album seulement (album partagé : pas pour les membres, comme le backend), photos uniquement, masquée sur la couverture actuelle. `usePhotoActions.ts`.
- Correctif : cartes d'album **magazine et polaroïd** — le mois affiché venait de `new Date("01-07-2026")`, lu en mois-jour (→ janvier 2026 au lieu de juillet). Parse via `parsePhotoDateFlexible` (`AlbumStyledCard.vue`), comme les autres styles.

## Retour utilisateur : risque de confidentialité du stockage R2 affiché dans le board admin

> ⚠️ Fait, type-check OK, pas encore vérifié dans l'appli.

- Constat : le bucket R2 est public (adresses `pub-….r2.dev`). La visibilité (public / abonnés / privé) n'est appliquée que par l'appli, qui ne donne l'adresse qu'aux personnes autorisées ; le fichier, lui, s'ouvre pour quiconque a l'adresse. Adresses impossibles à deviner (nom aléatoire) et contenu non listable, mais une adresse obtenue un jour reste valable : photo passée en privé, abonné retiré, membre parti d'un album partagé, lien copié. Changer la visibilité ne touche pas au fichier.
- **Décision utilisateur : risque accepté, rien n'est corrigé.** Pistes notées si besoin un jour : changer l'adresse du fichier quand une photo devient privée ; domaine à soi au lieu de `r2.dev` ; stockage privé avec vérification à chaque affichage.
- Admin › Ressources & limites : encart « Confidentialité des photos : un risque connu », rédigé pour un non-initié (`AdminResourcesPage.vue`).

## Chantier : conserver les originaux des photos (plan validé le 27/10, codé le 29/10)

Décisions : original toujours conservé (pas de choix à l'ajout) ; même bucket R2 que les WebP (dossier `originals/` de l'album) ; tous ceux qui ont le droit de télécharger reçoivent l'original tel quel (le GPS est déjà visible sur la carte) ; HEIC stocké tel quel ; téléchargements faits par le navigateur directement depuis R2 (Render ne donne que les autorisations) ; ZIP = originaux uniquement ; vidéos exclues (compressées en 720p dans le navigateur, l'original n'arrive jamais au serveur) ; photos déjà en ligne non rattrapées (l'utilisateur les renverra).

1. **Stockage à l'envoi** — colonnes `photos.source_key`, `source_size`, `source_mime`, `source_name` (et `edited_key`, étape 3). À chaque envoi de photo (création d'album, ajout, lien d'envoi / QR code, ancien envoi), le fichier reçu est aussi envoyé sur R2 tel quel (`photos/voyages/<album>/originals/<uuid>.<ext>`), en plus du WebP. Annulation d'un envoi en erreur : supprimer aussi l'original.
2. **Copies et suppressions** — copie vers un autre album / duplication d'album : l'original est copié aussi. Supprimé avec la photo partout : photo, album, compte, nettoyage de fin de premium, membre retiré d'un album partagé, annulations de copie. Le Défi ne copie que le WebP : inchangé.
3. **Retouche** — l'éditeur charge l'original (limité à ~16 Mpx sur mobile ; HEIC et anciennes photos : WebP comme aujourd'hui). À la validation : version retouchée pleine résolution enregistrée à part (`edited_key`), WebP recréé depuis elle. L'original n'est jamais modifié ; « Rétablir l'original » supprime la version retouchée et recrée le WebP depuis l'original.
4. **Téléchargement d'une photo** — lien R2 signé de quelques minutes (nom de fichier d'origine), mêmes droits qu'aujourd'hui ; version retouchée si elle existe, sinon l'original. Photo sans original : téléchargement actuel (JPEG via le serveur).
5. **ZIP d'un album dans le navigateur** — Render renvoie la liste des originaux (nom, taille, lien signé) ; le navigateur les récupère un par un et construit le ZIP (`client-zip`). Chrome / Edge ordinateur : écrit au fil de l'eau sur le disque. Ailleurs : en mémoire, découpé en parties de ~300 Mo. Barre de progression, écran maintenu allumé, « restez sur la page ». Photos sans original non incluses (message avec leur nombre). Prérequis : règle CORS sur le bucket R2 (GET depuis photomap.fr), à ajouter dans le tableau de bord Cloudflare.
6. **Textes** — board admin (le stockage réel R2 ≈ taille envoyée ; le plan gratuit de 10 Go sera dépassé, ~0,015 $/Go/mois au-delà), centre d'aide (téléchargement en qualité d'origine), DOCUMENTATION.md.

## Retour utilisateur : bandeau « site en cours de développement »

> ⚠️ Fait, type-check OK, pas encore vérifié dans l'appli.

- Bandeau d'info (`components/app/DevNoticeBanner.vue`) : « Site en cours de développement — Photo Map n'est pas encore terminé à 100 %… ». Affiché sur /bienvenue (sous le grand visuel d'accueil) et sur chaque profil /u/:username (juste au-dessus de la bio, visible par tous les visiteurs).

## Retour utilisateur : site discret, inscription sur validation

> ⚠️ Fait, type-check et tests OK (hors `App.spec.ts`, test d'exemple Vue déjà cassé), pas encore vérifié dans l'appli.

Objectif : site réservé aux amis de l'utilisateur, pas d'inconnus.

- **Pas d'indexation** : `<meta name="robots" content="noindex, nofollow">` (index.html) + `X-Robots-Tag: noindex, nofollow` sur toutes les réponses Cloudflare Pages (`public/_headers`, vaut aussi pour `projet-photo-map.pages.dev`). Volontairement **pas** de robots.txt bloquant (empêcherait les moteurs de lire le noindex). Retrait rapide côté utilisateur : Google Search Console › Suppressions.
- **Inscription sur validation d'un admin** : le formulaire crée une demande (`pending_registrations.approved_at` NULL, 30 jours max), **sans email** ; chaque admin reçoit une notification `registration_request` (« Demande d'inscription : Prénom Nom (email) souhaite créer un compte (@pseudo) »), un clic ouvre Admin › Gestion. Carte « Demandes d'inscription » : **Valider** envoie l'email de confirmation (lien 24h, flux inchangé ensuite), **Refuser** supprime la demande sans prévenir la personne ; la notification disparaît dans les deux cas. Nouvelle demande pour le même email : remplace l'ancienne, sans nouvelle notification. Confirmation / renvoi d'email refusés tant que la demande n'est pas validée (`awaiting_approval`). Inscriptions déjà en cours lors de la mise en ligne : considérées validées. L'interrupteur « Inscriptions » reste (fermé = plus aucune demande possible).
- Page d'inscription après envoi : « Demande envoyée — chaque inscription est validée à la main ; si elle est acceptée, vous recevrez un email de confirmation ».
- Non traité (choix) : l'API répond encore en partie sans connexion (contenu public) ; à fermer plus tard si besoin.

## Retour utilisateur : CGU obligatoires à l'inscription

> ⚠️ Fait, type-check et tests backend OK, pas encore vérifié dans l'appli. Texte non relu par un juriste.

- Page **/cgu** (publique, `CguPage.vue`, même mise en page que les mentions légales ; date de version : `src/constants/cgu.ts`). 10 sections : objet et accès sur validation (refus sans motif), service en développement fourni « en l'état », compte, contenus (interdits, licence d'affichage, retrait possible), **suspension / suppression par l'éditeur à tout moment et sans avoir à en donner la raison, définitive, préavis facultatif** (demande utilisateur), suppression par l'utilisateur, Premium, responsabilité, données personnelles (renvoi aux mentions légales), modification et droit français.
- Nuance ajoutée volontairement : compte payant supprimé hors manquement → remboursement de la période non utilisée (sinon clause présumée abusive envers un consommateur).
- Liens : pied de page, menu de la page de bienvenue, Paramètres.
- Inscription : case « J'ai lu et j'accepte les conditions générales d'utilisation » (lien vers /cgu dans un nouvel onglet), obligatoire pour envoyer la demande ; vérifiée aussi par le serveur (`acceptCgu`, 400 `cgu_required`). Date d'acceptation gardée : `pending_registrations.cgu_accepted_at` puis `users.cgu_accepted_at` à la confirmation (NULL pour les comptes antérieurs).

## Retour utilisateur : API fermée aux visiteurs non connectés

> ⚠️ Fait, type-check et tests backend OK, pas encore vérifié dans l'appli.

- Toutes les routes de contenu exigent maintenant une connexion (`verifyToken` au lieu de `optionalAuth` ou d'aucune authentification) : utilisateurs (liste, profil, stats, abonnés / abonnements — ces deux dernières n'avaient aucun contrôle), albums et membres / notes, photos (toutes, par album, par tag, points de la communauté, tags populaires, téléchargement), fil, adresses et listes d'adresses, lieux, likes, commentaires, réglages d'interactions.
- Restent ouvertes : connexion / inscription / mot de passe / confirmation, `check-username`, `settings/registrations-enabled`, `invites/:code` (inutilisée), liens à jeton (envoi par QR code `upload-links/:token`, aperçu de voyage `public/trip-plans/:token`, ZIP d'album à jeton signé), `/api/pays` (liste des pays, sans donnée personnelle), photo du Défi (affichée par une balise `<img>`, qui ne peut pas envoyer de jeton ; photo issue d'un album public), `analytics/visit`, `/health`.
- Frontend : deux appels qui n'envoyaient pas le jeton corrigés (tags populaires, albums du filtre latéral de la liste d'albums). Jeton expiré : `restoreUser` déconnecte déjà sur 401 (inchangé).

## Retour utilisateur : validation des inscriptions désactivable

> ⚠️ Fait, type-check et tests backend OK, pas encore vérifié dans l'appli.

- Admin › Gestion › Inscriptions : carte à deux lignes alignées, même mise en page (titre, état en clair, interrupteur à droite) : **« Inscriptions ouvertes »** puis **« Sur validation »** (ancien « Valider chaque inscription ») (activé par défaut ; grisé si les inscriptions sont fermées). Réglage `settings.registrations_require_approval`, routes `GET/PUT /api/admin/registrations-approval` (admin).
- Désactivé : l'email de confirmation part dès l'inscription (comme avant la validation), sans notification ; la page d'inscription affiche « Vérifiez votre boîte mail » (réponse `awaitingApproval: false`). Activé : comportement de validation inchangé (« Demande envoyée »).
- Les demandes déjà en attente au moment de la désactivation restent dans la liste, à valider ou refuser à la main.

## Risque accepté : jeton d'un compte supprimé

- Le serveur vérifie la signature et l'expiration du jeton (7 jours), pas l'existence du compte. Un utilisateur supprimé dont l'onglet est resté en mémoire (pas de rechargement) peut continuer à consulter le contenu visible par tout membre jusqu'au rechargement ou à l'expiration du jeton ; écritures impossibles (compte absent en base). Au chargement de l'appli, `/api/auth/me` répond 404 → déconnexion et redirection vers /bienvenue.
- **Décision utilisateur (27/10) : pas de correctif**, cas jugé improbable. Correctif possible si besoin : vérifier l'existence du compte dans `verifyToken` (cache ~1 min, vidé à la suppression) + déconnexion côté appli sur toute réponse 401.

## Retour utilisateur : écran « serveur en cours de démarrage »

> ⚠️ Fait, type-check OK, pas encore vérifié dans l'appli.

- L'écran ne s'affiche plus quand une requête dépasse 4 s en cours d'utilisation (déclencheur supprimé de `coldStartStore.ts`) : le serveur est maintenu éveillé par un ping régulier, une requête longue ne veut pas dire qu'il démarre. Reste le test à l'ouverture de l'app (`probeAtStartup`, pas de réponse en 1,5 s → écran), pour un vrai redémarrage (mise à jour, incident, ping en défaut).
- Les réponses de l'API ferment toujours l'écran plus tôt, et une erreur réseau pendant l'attente fait recharger la page au réveil.
- Texte : « Le serveur redémarre, par exemple après une mise à jour. Cela prend en général une trentaine de secondes. » (au lieu de la mise en veille après 15 min).

## Retour utilisateur : Admin › Gestion débordait à droite sur mobile

> ⚠️ Corrigé à la lecture du code (pas de navigateur mobile disponible), type-check OK, à vérifier sur téléphone.

- Grille en une colonne `minmax(0, 1fr)` au lieu de `1fr` (une colonne `1fr` ne rétrécit pas sous son contenu le plus large) + `min-width: 0` sur les colonnes.
- Emails (demandes d'inscription, comptes) et ligne « Inscrit le … · Dernière connexion … » : coupure possible n'importe où.
- Ligne d'un compte : les actions (badge Premium, couronne, suppression) passent à la ligne sous l'utilisateur quand la place manque ; idem pour les boutons Valider / Refuser d'une demande.
- Bloc « Défi du jour » : l'interrupteur « Désactiver le défi de ce jour » était écrasé sur mobile (à moitié visible) ; il garde maintenant sa taille, c'est le texte qui se replie (`AdminChallengeCard.vue`).

## Originaux des photos : mise en œuvre (29/10)

> ⚠️ Fait, type-check et tests OK (backend 183, frontend 213 + `App.spec.ts` déjà cassé), **pas encore vérifié dans l'appli**. Prérequis avant de tester : règle CORS sur le bucket R2 (voir DEPLOIEMENT.md).

- **Envoi** (création d'album, ajout, lien d'envoi / QR code, ancien envoi) : `storeUploadedPhoto` (voyages.ts) envoie le WebP puis le fichier reçu tel quel (`lib/photoSource.ts`, `photos/voyages/<album>/originals/<uuid>.<ext>`) ; colonnes `source_key`, `source_size` (octets), `source_mime`, `source_name`. Échec de l'original : la photo est gardée, sans original (journalisé). Les vidéos ne sont pas concernées.
- **Copies / suppressions** : copie vers un album et duplication copient l'original et la version retouchée (`copySourceFiles`) ; suppression d'une photo, d'un album, d'un compte, nettoyage de fin de premium, membre retiré d'un album partagé : `sourceKeysOf`.
- **Retouche** (`photoEdit.ts`) : l'éditeur reçoit l'original, orientation appliquée, réduit à 4096 px max en JPEG (limite WebGL mobile / ~16 Mpx iPhone) ; HEIC illisible par le serveur → version affichée comme avant. Le rendu pleine résolution du navigateur est gardé dans `edited_key` (l'ancien supprimé), le WebP recalculé depuis lui ; « Rétablir l'original » supprime `edited_key`. Recadrage enregistré en proportions : les retouches existantes restent valables.
- **Téléchargement d'une photo** : `GET /api/photos/:id/download-link` (lien R2 signé 10 min, nom d'origine, version retouchée « (retouchée).jpg » en priorité) → le navigateur télécharge directement ; sans original, ancien téléchargement JPEG via le serveur. Le partage natif garde le JPEG.
- **ZIP d'un album** : `GET /api/voyages/:folder/originals` (liens signés 6 h, créateur et membres, mêmes exclusions qu'avant) ; ZIP construit par le navigateur (`client-zip`, `useAlbumZipDownload.ts`) : Chrome / Edge ordinateur → enregistrement direct sur le disque en un fichier ; ailleurs → en mémoire, parties de 300 Mo max. Progression dans la fenêtre, écran maintenu allumé, confirmation avant de quitter la page, fermeture = interruption. Photos sans original exclues et comptées. Ancien ZIP serveur (`archiver`, jeton, conversion JPEG) supprimé.
- **Textes** : fenêtre de téléchargement, board admin (R2 = originaux + WebP, coût au-delà de 10 Go, estimation des photos restantes par photo), centre d'aide (`help_seed_originals_v1` : « Télécharger un album », « Partager un album »), DOCUMENTATION.md, DEPLOIEMENT.md (règle CORS).
- Bibliothèques : `@aws-sdk/s3-request-presigner` (backend, liens signés), `client-zip` (frontend) ; `archiver` retiré.

## Stockage utilisé = place réelle sur R2 (29/10)

> ⚠️ Fait, type-check et tests OK (backend 186), **pas encore vérifié dans l'appli**.

- Demande : le compteur de stockage de chaque compte montre la place réellement occupée sur R2, en comptant ses photos **et les photos des adresses qu'il a créées**.
- Colonnes `photos.r2_bytes` et `addresses.r2_bytes` (octets), remplies par `lib/storageUsage.ts` : lecture complète du bucket (`listR2ObjectSizes`, 1 opération de classe A par 1 000 fichiers) au démarrage, toutes les heures, et 2 min après un ajout de photos, une retouche ou une modification d'adresse. Photo = version affichée + vidéo + original de retouche + fichier d'origine + version retouchée ; adresse = tout `photos/adresses/<id>/`.
- `getUserPhotosUsageMb` (source unique : compteur des réglages, offre Premium, contrôle du quota à l'envoi, nettoyage de fin de Premium, board admin) = somme des photos (`r2_bytes`, ou `size` = fichier envoyé tant que la photo n'est pas mesurée) + somme des adresses. Le quota porte donc désormais sur la place réelle, plus sur la taille envoyée.
- Conséquence : les photos envoyées avant la conservation des originaux ne comptent plus que leur WebP (les compteurs baissent fortement) ; les nouvelles comptent original + WebP.
- Textes : barre de stockage (réglages), board admin (« Stocké », explication du quota, estimation « réellement stocké » retirée).

## Ajout de photos : photos perdues en silence (30/10)

> ⚠️ Fait, type-check et tests OK (backend 186, frontend 216 + `App.spec.ts` déjà cassé), **pas encore vérifié dans l'appli**.

- Constat : sur 15 photos ajoutées à un album, 3 seulement arrivaient, sans message d'erreur (photos ni HEIC ni Apple).
- Cause 1 : sharp refuse par défaut une image au moindre avertissement de décodage (`failOn: 'warning'`), fréquent sur les JPEG de téléphones (« Corrupt JPEG data », fin de fichier abîmée). Vérifié sur un JPEG tronqué : refusé avant, accepté après. Correctif : `SHARP_INPUT = { failOn: 'none' }` (`lib/sharpInput.ts`) sur toutes les images envoyées (photos d'albums, adresses, profil, aide, aperçus de vidéos, éditeur, miniatures de couverture).
- Cause 2 : une photo que le serveur ne parvient pas à traiter était sautée (`continue`) et la réponse restait un succès. Désormais : `skipped: [{ name, reason }]` dans la réponse (ajout à un album, création d'album, envoi depuis le téléphone), 422 si aucune photo du lot n'a pu être traitée ; le front compte ces photos comme non ajoutées et affiche la raison.
- HEIC : retiré de l'attribut `accept` (`IMAGE_UPLOAD_ACCEPT`) pour que l'iPhone convertisse en JPEG ; un HEIC venu d'un ordinateur est refusé avec la raison « format HEIC (iPhone) non pris en charge ».
- Refonte du modal d'ajout (ModalAddPhotos.vue), option « 3 étapes » choisie par l'utilisateur :
  - **Choisir** : vrai glisser-déposer (le texte l'annonçait mais rien ne le gérait), grande zone puis bouton compact « Ajouter d'autres fichiers », lien QR téléphone en une ligne (PC), astuce géolocalisation seulement avant la 1re sélection.
  - **Vérifier** : grille de miniatures (aperçu des photos, nom pour les vidéos), retrait par ✕, résumé « N fichiers · taille · Album : X / limite », bouton « Ajouter N fichiers ».
  - **Envoi** : barre globale, statut sur chaque miniature (en cours / ✓ / refus), préparation des vidéos, « Continuer en arrière-plan » (barre du bas + toast de fin).
  - **Bilan** : tout passé → fermeture + toast ; sinon compteurs ajoutées / non ajoutées, liste des refus avec leur raison, « Réessayer » sur les seuls échecs.
  - Composables : `useAddPhotosToVoyage` / `useAddVideosToVoyage` acceptent `onFileStatus` et `shouldNotify`, et renvoient les fichiers non ajoutés (plus d'exception).

## Chantier : page « Toutes mes photos » (01/11)

> ⚠️ Fait, type-check et tests OK (backend 191, frontend 227 + `App.spec.ts` déjà cassé), **pas encore vérifié dans l'appli**.

- Demande : une page dédiée, façon galerie de téléphone / Google Photos, avec toutes les photos des **albums** que l'utilisateur connecté a **lui-même ajoutées** (choix validé : pas celles des autres membres de ses albums partagés, pas les photos d'adresses / lieux). Jamais les photos de quelqu'un d'autre.
- **Page** `/u/:username/photos` (`MY_PHOTOS`, `views/myPhotosPage/`) : l'adresse d'un autre profil renvoie vers la sienne. Entrée « Photos » dans la colonne du profil (PC) et « Mes photos » dans le menu Profil (mobile, tuile sur toute la largeur), uniquement sur son propre profil (`useProfileNavItems`).
- **Chargement en 2 temps** :
  - `GET /api/photos/me/index` : `{ ids, dates }` de toutes ses photos (~20 octets / photo), plus récentes d'abord (date, heure de prise de vue, id), sans date à la fin.
  - `GET /api/photos/me?ids=…` (300 max) : détail des photos à l'écran + une hauteur d'écran de marge de chaque côté, demandé après 150 ms sans défilement. Un glissement rapide jusqu'en 2021 ne charge rien entre les deux.
- **Grille virtualisée** (`composables/photos/myPhotosLayout.ts`, testé) : cases carrées groupées par mois (« Avril 2021 », « Sans date »), ~100 px sur mobile / ~170 px sur PC. Toute la hauteur est réservée d'avance (une case grise par photo), seules les cases à l'écran existent dans la page. Photo en fondu à son arrivée, pastille vidéo.
- **Barre de défilement rapide** (`MyPhotosScrubber.vue`) à droite, à la place de la barre du navigateur : poignée à attraper et glisser, bulle « Avril 2021 » pendant le glissement, années le long de la barre (survol PC / glissement). PC : toute la barre est cliquable ; mobile : seule la poignée s'attrape (le bord de l'écran reste libre pour défiler).
- **Visualiseur** : clic → `ModalOpenPhoto` avec la photo et ses 120 voisines de chaque côté. Suppression / retouche depuis le visualiseur répercutées dans la grille (`PHOTO_DELETED` / `PHOTO_UPDATED`).
- **Miniatures 400 px** (`lib/gridThumbs.ts`, colonnes `grid_thumb_key` / `grid_thumb_src`) : la version affichée fait 1400 px (200-400 Ko), la colonne `thumb` est vide depuis R2. Écart avec la conception : générées **à la demande**, pas à l'envoi (même principe que les couvertures, sans toucher aux 5 chemins d'envoi) — en priorité les photos affichées, puis tout le reste de la photothèque en arrière-plan à l'ouverture de la page. En attendant : version 1400 px. Refaites si l'image change (retouche). Supprimées avec les autres fichiers de la photo (`sourceKeysOf`). Non comptées dans le stockage du compte (comme les miniatures de couverture).
- Pas fait (à voir après essai) : aperçu flou / couleur moyenne avant la miniature. Sélection multiple : ajoutée, cf. retour ci-dessous.

### Retour utilisateur (01/11) : barre par-dessus les photos sur mobile, sélection multiple, album dans le détail

> ⚠️ Fait, type-check et tests OK (backend 191, frontend 229 + `App.spec.ts` déjà cassé), **pas encore vérifié dans l'appli**.

- **Mobile** : la barre de défilement rapide est posée par-dessus les photos (plus de marge à droite de la grille) ; PC inchangé.
- **Sélection multiple**, comme dans un album : appui long (mobile) ou case ronde au survol (PC), puis appui / clic pour cocher ; même barre en haut (quitter, nombre, tout sélectionner, déplacer / copier, visibilité, supprimer). En plus : une case devant chaque mois pour le cocher d'un coup. Pastille sur les photos abonnés / privé, comme dans un album.
  - Les photos sélectionnées peuvent venir de plusieurs albums : `ModalDeletePhotos`, `ModalTransferPhotos` et `ModalPhotoVisibility` acceptent désormais des photos sans `folder` commun (une requête par album d'origine, `groupPhotosByFolder`). Déplacer / copier : les photos déjà dans l'album cible n'y bougent pas ; si un album échoue, ceux déjà passés restent transférés. Visibilité : le plafond est l'album le plus restrictif de la sélection ; les photos d'albums partagés sont écartées (elles restent publiques) avec un message.
  - Le détail des photos sélectionnées hors écran est chargé avant d'ouvrir l'action (« Tout sélectionner » sur 1 600 photos : 6 appels).
  - Après l'action : supprimées → retirées de la grille ; déplacées → détail relu (nouvel album, nouveau numéro) ; copiées → liste complète rechargée ; visibilité → mise à jour sur place.
- **Album dans le détail** (feuille glissée vers le haut sur mobile, panneau sur PC) : ligne « Album : <titre> », un appui ouvre l'album. Affichée dès que la photo est servie avec son album, donc aussi sur le globe et la vitrine du profil (`GET /api/photos/all` renvoie aussi `albumFolder` / `albumTitle`), jamais sur la page de l'album lui-même.
- **Bug corrigé au passage** : une photo déplacée garde son fichier sous l'ancien album (`publicId`) ; les actions du visualiseur (visibilité, vitrine, retouche…) en déduisaient l'album et visaient donc l'ancien. Elles utilisent maintenant l'album renvoyé par le serveur quand il est connu (`photoFolderOf`, `composables/photos/photoFolder.ts`), sinon le chemin du fichier comme avant. Un déplacement depuis le visualiseur laisse la photo dans « Toutes mes photos » (seul son détail est relu).

### Retour utilisateur (01/11) : en-tête de « Mes photos », menu Profil mobile

> ⚠️ Fait, type-check OK, **pas encore vérifié dans l'appli**.

- **En-tête** (`MyPhotosHero.vue`) : bandeau de la même famille que celui des statistiques (dégradé vert, halos, chiffres en cartes vitrées) : « Photothèque », « Mes photos », « De mars 2019 à octobre 2026, tous tes souvenirs au même endroit. », chiffres Photos / Années / Depuis, et à droite une pile de ses 3-4 photos les plus récentes inclinées comme des tirages (arrivée animée, désactivée si l'appareil réduit les animations). Hauteur fixe (248 px PC, 220 px mobile) pour que la grille ne saute pas à l'arrivée des photos.
- **Menu Profil mobile** : toutes les tuiles à la hauteur de Statistiques / Aide (compactes) ; « Mon profil » seul sur toute la largeur en haut, puis Bibliothèque | Mes photos, Mes adresses | Mon globe, Statistiques | Aide (remplace la tuile « Mes photos » pleine largeur).

## Retour utilisateur : dates des photos reçues par Messenger / WhatsApp (01/11)

> ⚠️ Fait, type-check et tests OK (backend 230, frontend 268 + `App.spec.ts` déjà cassé), **pas encore vérifié dans l'appli**.

- Constat : les photos reçues par Messenger / WhatsApp n'ont plus d'EXIF (retirés par ces applis) ; l'appli ne reconnaissait qu'un seul format de nom (`20230415_143210.jpg`) et leur donnait sinon **la date du jour de l'envoi**.
- **Ordre de recherche de la date** (`lib/photoDate.ts`, une seule fonction `resolvePhotoDate` pour les 4 envois classiques, l'envoi direct vers R2 et les vidéos) : 1. date lue dans le fichier (EXIF / métadonnées vidéo) ; 2. nom du fichier ; 3. date du fichier sur l'appareil (`lastModified` du navigateur, pour une photo reçue ≈ date de réception) ; 4. jour de l'envoi. Changement : avant, le nom du fichier passait **avant** l'EXIF.
- **Noms reconnus** (testés) : WhatsApp téléphone `IMG-20230415-WA0012.jpg` / `VID-…-WA…` (jour) ; WhatsApp ordinateur `WhatsApp Image 2023-04-15 at 14.32.10.jpeg` (« à » aussi) ; Facebook `FB_IMG_<horodatage ms>.jpg` (heure de Paris) ; Android `20230415_143210`, `IMG_…`, `PXL_…_143210123`, `VID_…`, `IMG20230415143210` ; captures d'écran Android / Samsung / macOS (FR et EN) ; dates seules `2023-04-15`, `20230415`. Rejetés : Messenger `received_<identifiant>`, numéros iPhone / appareil (`IMG_1234`, `DSC01234`), dates impossibles, futures ou avant 1990.
- **Date du fichier** : envoi classique → champ `fileDates` (tableau JSON des `lastModified`, dans l'ordre des fichiers) ; envoi direct → `lastModified` par photo ; vidéo → `lastModified` dans le formulaire (le navigateur ne s'en sert plus lui-même, le serveur essaie d'abord le nom du fichier).
- **« Changer la date »** (icône calendrier) dans la barre de sélection d'un album (mêmes droits que la visibilité : créateur de l'album ou auteur des photos, albums partagés compris) et de « Toutes mes photos » (photos de plusieurs albums : une requête par album). Fenêtre `ModalPhotoDate.vue` : date actuelle si commune, champ date (pas dans le futur). L'heure de prise de vue est gardée (ordre dans la journée). Route `PUT /api/voyages/:folder/photos/date` `{ photoIds, date }`.
- Pas fait : rattrapage des photos déjà en ligne (elles gardent leur date d'envoi ; un script pourrait relire leur nom d'origine, conservé dans `title`).

## Retour utilisateur : navigation mobile réorganisée (01/11)

> ⚠️ Fait, type-check et tests OK, **pas encore vérifié dans l'appli**.

- Constat : le panneau « Profil » était lourd (7 entrées).
- **Barre du bas** (`AppNavMobile.vue`), contenus d'abord et profil à droite : **Photos** (panneau : Bibliothèque, Mes photos, Mon globe, 3 tuiles côte à côte) · **Adresses** (direct, ses adresses) · **Explorer** (inchangé) · **Défi** (inchangé) · **Profil** (panneau : « Mon profil » pleine largeur, puis Statistiques | Planifier, Réglages | Aide, toutes compactes). « Planifier » et les notifications quittent la barre.
- Bouton allumé : Photos sur la bibliothèque, un album, Mes photos, le globe ; Adresses sur ses adresses ; Profil sur le profil, les statistiques, Planifier, les réglages, l'aide. Pages d'un profil : seulement le sien.
- **Notifications** : pastille ronde flottante en haut à droite (fond flouté, compteur rouge, sous l'encoche), même panneau qu'avant. Masquée en défilant vers le bas, de retour en remontant ou en changeant de page ; absente du jeu du défi (plein écran). Sous les barres de sélection et les panneaux (fiche d'une adresse…), au-dessus des cartes.
- Pages décalées pour ne pas passer dessous (mobile) : boutons de la carte des adresses, encart d'aide du globe du profil, titre du globe de la communauté, barre de défilement rapide de « Mes photos ».
- Retour suivant : panneau « Profil » avec les mêmes tuiles que le panneau Explorer (80 px au lieu de 52, icônes de taille normale), « Planifier » renommé « Planifier un voyage ».

## Retour utilisateur : curseurs de l'éditeur photo invisibles en mode sombre (01/11)

> ⚠️ Fait, type-check OK, **pas encore vérifié dans l'appli**.

- Cause : le thème sombre redéfinit la couleur « white » en `#1a1a1a` (`plugins/vuetify.ts`) ; les curseurs de l'éditeur (`color="white"`) devenaient noirs sur son fond noir, partie remplie de la barre comprise. Correctif : blanc fixe `#ffffff` sur les 5 curseurs et l'indicateur de chargement de `ModalPhotoEditor.vue`, identiques en clair et en sombre.
- Même piège possible ailleurs : ~50 autres `color="white"` dans l'appli (visualiseur photo, carte des photos, couvertures d'albums…), non revus.

### Retour suivant (page « Toutes mes photos ») : titre de l'en-tête « Toutes mes photos » (au lieu de « Mes photos »), un peu plus petit sur mobile (1,5 rem). Retour suivant : jamais de « … » sur mobile (ni titre ni sous-titre) : le bandeau n'a plus de hauteur fixe mais une hauteur minimale (248 px PC / 220 px mobile), le texte passe à la ligne et le bandeau grandit ; la page recale la grille virtualisée (la page entière est observée, plus seulement la grille). Pile de photos mobile ancrée en haut à côté du titre.
- Retour suivant (page « Toutes mes photos ») : dans le visualiseur ouvert depuis cette page, sur mobile, « Voir l'album » a le même style que les autres boutons de la barre (plus de pastille primaire) ; ailleurs et sur PC, inchangé.
- Retour suivant (page « Toutes mes photos ») : bouton « remonter en haut » (`ScrollToTopButton`, anneau de progression) sur mobile et PC, comme sur le profil ; la barre de défilement rapide s'arrête au-dessus de lui (92 px libres en bas).
- Retour suivant (page « Toutes mes photos ») : **compte sans photo** — en-tête jamais vide (phrase « Tous tes souvenirs, au même endroit. », tirages vides inclinés avec une icône à la place de la pile, pas de chiffres) ; message avec un bouton selon le nombre d'albums (lu seulement dans ce cas) : aucun album → « Créer mon premier album » (création d'album), des albums vides → « Ajouter des photos » (bibliothèque). Pendant le chargement de la liste : 3 rangées de cases grises scintillantes (`SkeletonBlock`) au lieu d'une page vide.
- Retour suivant : « Changer la date » (sélection multiple, album et « Toutes mes photos ») utilise le même sélecteur de date que la fiche d'une photo (`BaseInputDate`, pas de date future) au lieu du champ date natif.

## Chantier : page /bienvenue — blocs du bas animés (01/11)

Inspiré des blocs du bas de polarsteps.com/fr (demande utilisateur : « les mêmes blocs, mais avec des animations »).

- `LandingStatCard.vue` : nouvel emplacement `#visual` (remplace les pastilles) qui reçoit `active`, vrai quand la carte est visible à l'écran (`IntersectionObserver`, seuil 35 %). Les animations ne partent qu'à ce moment-là, et celles qui tournent en boucle se mettent en pause hors écran. En version compacte, l'illustration se place sous le texte. Nouvelle teinte `navy`.
- **Confidentialité** (`LandingPrivacyAnim.vue`) : sélecteur Public / Abonnés / Privé qui avance tout seul (toutes les 2,6 s). En dessous, 14 avatars s'éteignent selon le palier (14 → 5 → 1, seul « vous » reste), avec une phrase qui change. Remplace les pastilles.
- **0 publicité** (`LandingNoAdsAnim.vue`) : mini-page d'album ; deux pubs jaunes apparaissent, une croix rouge les barre, elles sont éjectées, puis un badge « 0 pub » s'affiche. Boucle de 6 s en CSS.
- **Créée en France** (`LandingFranceAnim.vue`, nouvelle carte) : contour de la France (métropole + Corse, simplifié depuis de vraies coordonnées) qui se dessine, se remplit en tricolore, puis un trajet en pointillés Brest → Paris → Lyon → Marseille avec des épingles qui apparaissent ; Paris pulse ensuite. Joué une fois.
- Disposition : la ligne compacte = « 0 publicité » + « Créée en France » ; « Vos données restent chez vous » passe en dessous, en pleine largeur.
- Si le système demande de réduire les animations (`prefers-reduced-motion`), chaque bloc affiche directement son état final (Privé, album sans pub, carte complète).
- Vérifié par captures d'écran (PC 1400 px, mobile 390 px) ; correction faite au passage : la croix de la pub débordait sur toute la carte, remplacée par une croix SVG ajustée à chaque pub.
- Retour suivant : la carte stockage passe en premier (au-dessus de la confidentialité), renommée « De la place pour toutes vos photos », icône `mdiImageMultipleOutline` (au lieu de la valise). Mention « ~30 000 photos » retirée (pastille et texte) ; nouvelle pastille mise en avant « 50 Go pour 5 €/mois », texte : « …stockez jusqu'à 10 Go de photos gratuitement, et passez à 50 Go pour 5 €/mois si vous avez besoin de plus ».
- Retour suivant : avatars de l'animation confidentialité en couleur — vous en rouge, vos abonnés en orange, les autres en bleu.
- Retour suivant : texte de la carte France raccourci à « PhotoMap est conçu et développé en France ».
- Retour suivant : sur la carte stockage, la pastille en bleu passe de l'une à l'autre toutes les 2,2 s (Albums illimités → 10 Go offerts → 50 Go pour 5 €/mois → …), seulement quand la carte est à l'écran. Nouvelle option `cycle-pills` de `LandingStatCard` ; si le système demande moins d'animations, la pastille reste fixe sur « 50 Go pour 5 €/mois ».
- Retour suivant : carte confidentialité, second paragraphe pour dire que le choix se fait aussi photo par photo : « Et ça va jusqu'à la photo : ajoutez sans crainte tous vos souvenirs dans un album, puis décidez, photo par photo, lesquelles sont visibles et par qui ». Nouvelle prop facultative `details` sur `LandingStatCard`.
- Retour suivant : **nouveau bloc « Préparez votre prochain voyage »** (planificateur) sous « Des listes d'adresses à partager », dans un 4e onglet **Préparez**. Capture attendue : `welcome6-*.png` (PC / SmartPhone) ; en attendant, emplacement « capture à venir ».
- Retour suivant : **bouton « En savoir plus » sous chaque bloc** de fonctionnalité (7) → page de lecture `/bienvenue/:slug` (`LandingFeaturePage.vue`, route `LANDING_FEATURE`, publique, aucun appel API) : bandeau sombre (retour à la présentation, chapitre, titre, chapeau), capture, une section par aspect (icône, titre, texte, puces), comparaison « Avant / Avec PhotoMap » (planificateur seulement, structure inspirée de polarsteps.com/fr/travel-planner, textes à nous), appel à l'inscription, liens Précédent / Suivant. « Retour à la présentation » ramène sur le bloc de la fonctionnalité (`/bienvenue#slug`) ; lien inconnu → `/bienvenue`.
- Contenu des blocs et des pages regroupé dans `src/views/landingPage/landingFeatures.ts` (un seul endroit à tenir à jour), textes relus contre ce document. Slugs : `albums`, `carte`, `adresses`, `globe`, `communaute`, `listes-adresses`, `planifier`.
- Retour suivant : **/bienvenue/planifier en écran partagé** — texte à gauche ; à droite une seule image collée à l'écran, celle de la section en cours de lecture (section qui croise le milieu de l'écran), remplacée en fondu au défilement ; les autres sections sont estompées. Mobile : une colonne, chaque image au-dessus de son texte. Option `split` d'une fonctionnalité + `image` par section dans `landingFeatures.ts` (composant `LandingSectionMedia.vue`). Images à fournir par l'utilisateur, section par section ; en attendant, « Image à venir ».
- Retour suivant : **fond « nuit étoilée »** sur /bienvenue/planifier (`LandingNightSky.vue`, option `night` dans `landingFeatures.ts`) : ciel bleu nuit fixe derrière la page (dégradé + halos), ~300 étoiles en trois tailles placées au hasard (CSS `box-shadow`), qui scintillent à des rythmes différents, deux étoiles filantes de temps en temps ; sans animation si le système le demande. Page passée en clair dessus : bandeau transparent, textes blancs, icônes vert clair, encarts translucides. Le pied de page de l'appli reste blanc en bas.
- Retour suivant : /bienvenue/planifier, 6e section en fin de page « Un aperçu à envoyer à tout le monde » (aperçu jour par jour, export PDF avec tous les billets / entrées / réservations à la suite, lien public de l'aperçu sans les billets, désactivable). Image à fournir comme les autres.
- Retour suivant : images de /bienvenue/planifier branchées (`assets/images/presentation_planifier/pc-1.png` à `pc-6.png`, une par section dans l'ordre). Affichées dans leur proportion d'origine, centrées, sans cadre (coins arrondis + ombre) ; jamais agrandies au-delà de leur taille réelle (les petites captures resteraient floues), seulement réduites si la place manque (PC : colonne de droite ; mobile : largeur de l'écran).
- Retour suivant : /bienvenue/planifier sur mobile — **trait horizontal entre chaque bloc** (image + texte), pour voir à quel texte appartient chaque image. **Images mobile** : `mobile-N.png` dans `assets/images/presentation_planifier` (ramassées automatiquement, `import.meta.glob`), utilisées sur téléphone ; tant qu'un `mobile-N.png` manque, l'image `pc-N.png` est reprise. Champ `mobileImage` par section.
- Retour suivant : captures de /bienvenue **déformées** — dans le carrousel (`LandingFeatureShot.vue`), chaque image prenait toute la largeur et la hauteur de la plus haute diapositive (étirement du flex). Désormais centrée dans sa diapositive, proportion d'origine, réduite si besoin, jamais agrandie ; les moins hautes ont une marge au-dessus / au-dessous. Vérifié sur les 21 captures PC et les 15 mobiles : aucune déformée ni agrandie.
- Retour suivant : **captures mobiles dans un cadre de smartphone** (`LandingPhoneFrame.vue`, tout en CSS : coque noire arrondie, boutons latéraux, barre d'état « 9:41 » + réseau / wifi / batterie avec l'encoche, capture en dessous dans sa proportion d'origine, 290 px de large max). Utilisé : carrousel de /bienvenue sur téléphone (captures du dossier SmartPhone, sans la fenêtre de navigateur autour) et images `mobile-N.png` de /bienvenue/planifier (pas pour une image PC reprise faute de version mobile). Ombre adoucie et marge autour du téléphone dans le carrousel (l'ombre était coupée net par ses bords et faisait un rectangle gris).

## Retour utilisateur : carte d'une liste d'adresses sans regroupement (02/11)

- `/listes-adresses/:id` : plus de bulles de regroupement sur la carte (`AddressesMap.vue`, utilisée seulement par cette page) — toutes les adresses de la liste s'affichent chacune avec sa pastille (icône, nom, numéro), à tout niveau de zoom. `L.markerClusterGroup` remplacé par un simple `L.layerGroup`. La page /adresses (carnet personnel) garde ses bulles.
- Vérifié : type-check et lint. Pas testé dans le navigateur (page réservée aux comptes connectés).
- Retour suivant : **/bienvenue/listes-adresses** passée au même affichage que /bienvenue/planifier (écran partagé, nuit étoilée, images à leur proportion d'origine, `mobile-N.png` dans un cadre de smartphone, trait entre les blocs sur mobile). Images dans `assets/images/presentation_listes-adresses` (pc-1 à pc-5). Sections réécrites, une par image : créer une liste et choisir qui y contribue / ajouter depuis son répertoire / la liste une fois une adresse ajoutée / adresses de plusieurs contributeurs, les plus likées en tête (+ pas de doublon, like et commentaires de la liste) / fiche d'une adresse d'un autre avec « Ajouter à mes adresses ». Ramassage des images généralisé : `sectionImages('<dossier>', n)` pour tous les dossiers `presentation_*`.

## Bug signalé par l'utilisateur : retour (téléphone) sur une photo ouverte → remontée en haut de la page (02/11)

- Symptôme : photo ouverte depuis une grille, bouton « retour » du téléphone → la photo se ferme bien, mais la page revient tout en haut au lieu de rester sur la photo dans la grille. Reproduit avec une autre modale (même mécanisme) : aussi à la fermeture par l'interface (croix / Échap), qui passe par le même `history.back()`.
- Cause : `modalHistory.ts` comptait arrêter le `popstate` avant le routeur (écouteur en phase de capture). Faux : sur `window`, l'écouteur du routeur, enregistré plus tôt, passe avant. Le routeur traitait donc chaque sortie de la sentinelle comme une navigation vers la même page — gardes (dont `resetPagination()`), puis `scrollBehavior` → `#main` remis en haut.
- Correction : le routeur est mis en sourdine (`router.listening = false`, option prévue par vue-router) tant que la sentinelle est l'entrée courante, et rallumé quand on la quitte (retour téléphone, fermeture par l'interface, navigation qui remplace la sentinelle). Retour de plusieurs pages d'un coup depuis une modale : le routeur, qui n'a pas vu passer ce changement, est resynchronisé par un `router.replace` vers l'URL atteinte.
- Vérifié (Playwright, téléphone simulé, page défilée à 1500 px) : retour → modale fermée, position gardée ; fermeture par Échap → position gardée ; navigation normale puis retour → le routeur réagit toujours ; `history.go(-2)` depuis une modale → bonne page affichée. Pas testé sur un vrai téléphone ni sur une grille de photos (pages réservées aux comptes connectés).

## Retour utilisateur : « retour » (mobile) quitte la sélection de photos (02/11)

- Page d'un album et « Toutes mes photos », sur mobile : avec des photos sélectionnées, le bouton « retour » du téléphone quitte la sélection (comme le bouton « Quitter la sélection ») au lieu de quitter la page. Un second « retour » quitte la page.
- Mécanisme commun : `useBackToClose(actif, fermer)` dans `modalHistory.ts` inscrit un état à refermer par « retour » ; il partage la sentinelle d'historique des modales. Ordre : la modale du dessus d'abord (ex : photo ouverte par-dessus la sélection → 1er retour ferme la photo, 2e quitte la sélection, 3e quitte la page). Utilisé par `VoyageConsultPage.vue` et `MyPhotosPage.vue` (`mobile && selectionMode`).
- Vérifié (Playwright, téléphone simulé, fausse sélection inscrite comme sur les pages) : retour → sélection quittée, page et position gardées ; retour suivant → page précédente ; sélection + modale → modale, puis sélection, position gardée. Pas testé sur les vraies pages (réservées aux comptes connectés).

## Retour utilisateur : /bienvenue défilait légèrement de côté (02/11)

- Cause (régression du cadre de smartphone) : sur mobile, les blocs de fonctionnalité passent en colonne mais restaient centrés (`align-items` du mode PC) ; le carrousel de captures prenait alors la largeur de son contenu (614 px pour un écran de 390). Correction : texte et capture en pleine largeur en colonne (`LandingPage.vue`).
- Vérifié : aucune largeur de page supérieure à l'écran sur /bienvenue, /bienvenue/planifier, /bienvenue/listes-adresses, /bienvenue/albums, à 1400, 820, 390 et 360 px.
- Suite (précision de l'utilisateur : le défilement de côté était surtout sur **PC**) : la couverture de /bienvenue et le bandeau des pages « En savoir plus » sortaient de la colonne de 1300 px en `width: 100vw` ; sur PC, `100vw` compte la barre de défilement verticale → la page dépassait de 8 px et défilait de côté (invisible dans les tests précédents : navigateur de test sans barres de défilement). Correction : plus de `100vw` ni de marges négatives — couverture et bandeau en pleine largeur naturelle, la colonne de 1300 px est portée par le contenu dessous (`.landing-column` sur la landing ; `.feature-split` sur les pages en écran partagé). Vérifié avec barres de défilement visibles, à 1920, 1400, 1100 et 390 px, sur /bienvenue, planifier, listes-adresses, albums : largeur de la page = largeur de l'écran.

- Retour suivant : titre de la carte stockage sur /bienvenue → « De la place pour toutes vos photos & vidéos ».
- Sous-titre de cette carte : « …stockez jusqu'à 10 Go de photos et vidéos gratuitement… ».

### Refonte des fenêtres « Ajouter une adresse » / « Modifier l'adresse »
- Même langage visuel que « Informations de la photo » : en-tête (pastille d'icône, sur-titre, nom du lieu en titre), contenu qui défile, pied fixe (Annuler / Ajouter l'adresse ou Enregistrer). Plein écran sur mobile.
- Code commun dans `src/views/adressesPage/components/adresseForm/` : `AdresseFormDialog` (coque), `AdresseFormFields` (formulaire en sections), `AdresseNotePicker` (note 0–10), `AdressePhotosField` (photos), `adresseForm.ts` (types, validation, icônes des points forts).
- Sections : Le lieu (nom, adresse, pays avec drapeau, ville) ; Position sur la carte (mini-carte : un appui place le repère, déplaçable ; latitude/longitude synchronisées, la carte suit la saisie ; deux doigts pour la déplacer sur mobile) ; Catégorie (types et points forts en pastilles, couleur de chaque type) ; Votre avis (notes en pastilles 0–10 colorées vert/orange/rouge, un nouvel appui retire la note ; description) ; Photos (photo principale en grand avec Changer/Retirer, photos supplémentaires en vignettes + tuile « Ajouter » ; clic, glisser-déposer ou collage) ; Liens (facultatif).
- Ajout : étape de recherche restyle (résultats avec icône du type, état vide explicatif, « Lieu introuvable ? Remplir à la main »).

### /bienvenue/adresses en écran partagé
- Même présentation que planifier / listes-adresses : nuit étoilée, texte à gauche, image collée à droite qui change au défilement. Images dans `presentation_adresses` (pc-N.png, mobile-N.png facultatif).
- Nouveau : une section peut avoir plusieurs images (`slides`, helper `sectionSlides(dossier, 1, 2, 3)`). Sur ordinateur, la section est plus haute, son texte reste au milieu de l'écran et ses images se succèdent au défilement (points de progression sous le texte). Sur mobile : carrousel à faire glisser, avec des points (`LandingSectionSlides.vue`).
- Correspondance : « Ajoutez un lieu en le cherchant » = images 1, 2, 3 ; « Une carte rien qu'à vous » = 4, 5 ; « Mettez en avant vos préférées » = 6 ; « Piochez chez les autres » = 7.

### /bienvenue#adresses : animation à la place des captures
- `LandingAdressesAnim.vue` (champ `animation: 'adresses'` de la fonctionnalité) : un ordinateur et un téléphone (CSS) affichent une carte stylisée ; des pastilles de types d'adresse (icônes et couleurs de `adresseTypeConfig`) flottent autour, puis plongent l'une après l'autre dans un écran où elles deviennent un repère. Boucle CSS de 9,6 s, en pause hors de l'écran ; mouvement réduit : pas de vol, repères posés. Dimensions en `cqw` : même rendu à toutes les largeurs.
- La page « En savoir plus » (/bienvenue/adresses) garde ses captures.
- Animation réduite de moitié sur PC (max 450 px de large, centrée) ; inchangée sur mobile.
- PC : ordinateur seul (centré) ; mobile : téléphone seul, dans un bloc carré (max 340 px), pastilles et repères deux fois plus grands. Trajectoires propres à chaque version.
- Animation agrandie (PC : 580 px max, mobile : 380 px max) et fond transparent (plus de fond gris ni d'ombre de cadre).
- Icônes des repères et des pastilles calées sur leur taille (elles dépassaient du repère). Bloc adresses de /bienvenue : texte à 40 % de la largeur sur PC (24 % pour les autres blocs).
- Blocs de /bienvenue : icône et titre sur la même ligne (mobile : titre aligné à gauche contre l'icône) ; « En savoir plus » en lien noir sans fond, flèche verte épaissie qui glisse au survol.

### /bienvenue#globe : globe animé (inspiré de cloudflare.com)
- Bloc « Explorez votre monde en 3D » (`animation: 'globe'`) : texte centré au-dessus, puis un bandeau sur toute la largeur de l'écran (même largeur que #main, sans `100vw`) avec le haut d'un grand globe vert primary qui tourne lentement (4°/s), fondu vers le bas. Continents pleins et lisses sur océan uni, dessinés en canvas (projection orthographique, découpage à l'horizon), pâlissant vers le bord.
- Contours : `components/globeLand.ts` (~41 Ko), généré depuis public/challenge/countries.geojson (contours extérieurs simplifiés à 0,25°, petites îles et Antarctique retirées).
- Vignettes photo posées sur 25 villes entre 23° et 68° N ; elles apparaissent et disparaissent avec la rotation. Photos à déposer dans `src/assets/images/globe_photos/` (jpg/png/webp, n'importe quel nom, ordre alphabétique = ordre des villes : Paris, Lofoten, Reykjavik, Édimbourg, Lisbonne, Marrakech, Rome, Prague, Santorin, Istanbul, Le Caire, Moscou, Samarcande, Katmandou, Pékin, Séoul, Tokyo, Vancouver, Banff, San Francisco, Grand Canyon, La Nouvelle-Orléans, New York, Montréal, La Havane). Sans photo : vignette en dégradé avec une icône.
- En pause hors de l'écran ; mouvement réduit : globe fixe.
- Globe : 40 villes (ajout de Barcelone, Amsterdam, Berlin, Venise, Chamonix, Dubrovnik, Athènes, Cappadoce, Pétra, Stockholm, Kyoto, Shanghai, Yellowstone, Los Angeles, Québec à la fin de la liste). Dossier des photos renommé `src/assets/images/globe_animation/` (40 photos attendues de l'utilisateur, ordre alphabétique = ordre des villes).
- Titres des blocs de /bienvenue plus grands et en gras (1,6 rem PC, 1,35 rem mobile ; classe `feature-row__title`, le `text-h3` global imposant une graisse normale).

### /bienvenue/globe en écran partagé
- Même présentation que les autres pages « En savoir plus » (nuit étoilée, texte à gauche, image qui change au défilement). Images dans `presentation_globe` : « Votre globe » = 1, 2, 3 ; « Le globe de la communauté » = 4. Section « Vos voyages en chiffres » supprimée.
- Globe : vignettes = photos de l'utilisateur (`globe_animation_photos`, 32 photos, 11 Mo), réduites en miniatures carrées 128 px dans `globe_animation_thumbs` (179 Ko au total, seules chargées par la page ; regénérées via un script Playwright/Chromium). Tirées au hasard à chaque visite et réparties sur les 40 villes (certaines reviennent deux fois).
- /bienvenue/adresses : option `wideMedia` (écran partagé plus large, 1600 px max, texte 3,2 fr / images 8,8 fr au lieu de 5 / 7) — texte plus étroit, captures plus grandes sur PC. Mobile inchangé.
- Globe : vignette de Santorin retirée (39 villes).
- Globe : 10 villes européennes retirées (Amsterdam, Berlin, Venise, Chamonix, Dubrovnik, Prague, Athènes, Pétra, Stockholm, Barcelone) → 29 villes. Dossier des originaux `globe_animation_photos` supprimé (non utilisé par la page) et 3 miniatures retirées (IMG_0385, IMG_0786, IMG_9813) : 29 miniatures, une par ville, réparties au hasard.

### /bienvenue#planifier : animation « le voyage se remplit »
- `LandingPlannerAnim.vue` (`animation: 'planner'`, même gabarit que le bloc adresses : texte 40 %, fond transparent). Agenda « Lisbonne · 12 → 15 mai » (en-tête vert primary, participants), 4 jours sur PC / 3 sur mobile, cases en pointillés. Autour : carte d'embarquement PAR ✈ LIS, hébergement, lieu, idée, billet de musée, billet de train (PC seulement). L'un après l'autre, chaque élément plonge dans l'agenda et devient un bloc coloré dans le bon jour (Airbnb étalé sur 3 nuits). Agenda plein : tampon « PDF prêt · N billets inclus » + partage, puis tout s'efface et recommence (~10 s).
- Séquence pilotée en JS (états + transitions CSS), en pause hors de l'écran ; mouvement réduit : agenda déjà rempli avec le tampon.
- Blocs sous la ligne « Jour N » (elle était recouverte), libellés sur deux lignes au lieu d'être tronqués.

### /bienvenue#listes-adresses : animation « la liste se construit à plusieurs »
- `LandingListsAnim.vue` (`animation: 'lists'`, même gabarit que les blocs adresses / planifier). Un seul écran façon page de liste : en-tête vert « Les meilleurs cafés de Lisbonne » (3 contributeurs, liste publique), liste à gauche et sa carte à droite (mobile : carte sous la liste). Contributeurs Léa / Tom / Inès (rouge / orange / bleu, comme l'animation confidentialité) à gauche (mobile : au-dessus).
- Boucle : chacun envoie son adresse (Café A Brasileira, Park Bar, Pastéis de Belém) → la ligne apparaît (« ajouté par … ») et son repère tombe sur la carte ; des cœurs volent vers les lignes (compteurs qui montent) ; la plus likée remonte en tête avec une médaille et son repère pulse ; tout s'efface et recommence. Pas d'étape « Ajouter à mes adresses » (choix de l'utilisateur).
- Pause hors de l'écran ; mouvement réduit : liste finale déjà classée. Texte des animations aligné à gauche (la page centre le texte de ses blocs sur mobile).

### /bienvenue : intro + refonte des blocs albums, une animation par bloc
- **Intro** entre la couverture et les onglets : « Vos voyages méritent mieux qu'une pellicule en vrac » + texte de présentation, puis 4 pastilles (Créez vos albums / Explorez le monde / Partagez avec vos proches / Préparez la suite) qui mènent à l'onglet correspondant.
- **Onglet Créez** : « Créez vos albums » (fusion avec l'ancien bloc « Vos albums sur une carte » ; /bienvenue/carte redirige vers /bienvenue/albums via `LANDING_SLUG_ALIASES`), « Toutes vos photos, au même endroit » (page Toutes mes photos), « Retouchez, partagez, téléchargez ».
- **Onglet Partagez** : « Un album, toute la bande » (albums partagés, avant la communauté) et « Votre profil, votre vitrine » (après les listes d'adresses).
- Chaque nouveau bloc a sa page « En savoir plus » (textes relus contre ce spec) ; plus de captures pour ces blocs : l'animation est affichée sur /bienvenue ET en haut de la page « En savoir plus » (`LandingFeatureAnim.vue`, qui choisit le composant d'après `feature.animation`).
- **Animations** (fond transparent, version PC / mobile, pause hors de l'écran, état final si mouvement réduit ; photos = miniatures du globe) :
  - `LandingAlbumsAnim` : pile de photos datées → rangées par date dans l'album, repère sur la carte de l'album à chaque photo, tracé du voyage, note du jour.
  - `LandingPhotosAnim` : téléphone, galerie par mois qui défile vite (bulle de date de la barre rapide), 3 photos cochées, barre de sélection, envoi vers un album.
  - `LandingRetoucheAnim` : recadrage 4:5, curseurs Lumière / Contraste, filtre Chaud, « Enregistré · original conservé », puis Envoyer / Lien copié / Album.zip.
  - `LandingSharedAnim` : Léa / Tom / Inès envoient leurs photos dans le même album (pastille de l'auteur), une photo passe en restreinte (cadenas, « Visible par » avec Inès barrée, Inès grisée).
  - `LandingProfileAnim` : profil miniature ; 3 photos rejoignent la Vitrine, 2 adresses les Meilleures adresses, statistiques (compteur de pays, barres, appareil).
- Outils communs : `components/landingAnim.ts` (`useLandingLoop`, `useLandingFlyers` : objets volants d'un élément à un autre, positions mesurées à l'écran) et `LandingFlyers.vue`.

### /bienvenue : section « Communauté » (inspirée de cloudflare.com)
- Nouvelle section après le dernier chapitre (« Préparez »), avant les cartes stockage / confidentialité : `LandingCommunity.vue` (`#communaute`). Bandeau vert primary pleine largeur (titre, accroche) qui porte les 6 cartes blanches et ne se termine en arc vers le bas qu'après elles ; puis texte « Voyager, c'est encore mieux à plusieurs », mur de photos et bouton « Rejoindre la communauté » (inscription).
- 6 cartes (3 par ligne PC, 2 tablette, 1 mobile ; données `landingCommunityCards`) : Listes d'adresses, Fil d'actualité, Recherche par thème, Les voyageurs, Globe de la communauté, Défi du jour. Chacune a une petite illustration SVG animée en CSS (`LandingCommunityIllustration.vue`) ; « Les voyageurs » montre deux fiches avec un aperçu de 3 photos (vraies photos) et les thèmes photo qui décrivent chacun.
- Au clic : `ModalCommunityCard.vue` (illustration en grand — l'animation complète `LandingListsAnim` pour les listes —, texte, « En savoir plus »). « En savoir plus » mène à /bienvenue/listes-adresses ou à la section de /bienvenue/communaute (#fil, #themes, #voyageurs, #globe, #defi : ancres `anchor` des sections, la page y descend toute seule).
- « Une communauté de voyageurs » et « Des listes d'adresses à partager » quittent l'onglet « Partagez » (qui garde albums partagés et profil) : liste `landingCommunity`, toujours dans `landingFeatures` pour les pages « En savoir plus » (sur-titre « Communauté »). Page communauté réécrite autour des 5 cartes. Retour depuis la page des listes : /bienvenue#listes-adresses arrive sur sa carte.
- Retour suivant : plus de fenêtre au clic (`ModalCommunityCard.vue` supprimé) — chaque carte est un lien direct vers sa page « En savoir plus » (et sa section). « Découvrir » → « En savoir plus ». La carte des listes affiche directement l'animation complète (`LandingListsAnim`). Sur PC, zone d'illustration de même proportion (16/11) pour toutes les cartes : titres alignés.
- Retour suivant (moins axé voyage, l'appli est d'abord une galerie photo) : intro « Vos photos méritent mieux qu'une pellicule en vrac », texte réécrit (galerie photo augmentée du quotidien : photos en albums et sur la carte, bonnes adresses, idées de voyages, partage et échanges avec la communauté). Bloc Toutes mes photos : « Une galerie qui réunit… » (au lieu de « façon téléphone »).
- Intro : phrase « Sans publicité, et avec vos données hébergées en France. » retirée.
- Page /bienvenue/profil : écran partagé sur fond nuit étoilée (`showcase: 'profile'`). À gauche, les 4 sections (Votre histoire en premier, puis La vitrine, Vos meilleures adresses, Vos voyages en chiffres) ; à droite, une fenêtre de navigateur avec un long profil d'exemple (LandingProfileShowcase.vue) qui glisse jusqu'à la partie de la section lue, mise en avant (les autres s'estompent). Statistiques animées à l'arrivée : compteurs, barres des pays, histogramme des focales, anneau des types d'adresses, appareils. Mobile : la fenêtre passe au-dessus du texte et change de partie toute seule toutes les 3,4 s.
- Page /bienvenue/albums : écran partagé sur fond nuit étoilée, grandes images (`split`, `night`, `wideMedia`), captures du dossier `presentation_albums`. 5 sections : « Une bibliothèque à votre image » (photo 1 : création + bibliothèque et styles), « Tout l'album en un coup d'œil » (photo 2 : en-tête, carte, Partager / Télécharger le ZIP), « Votre album, vos règles » (photo 2 : toutes les actions de l'album — modifier, ajouter des photos & vidéos, album partagé, dupliquer, notes ajouter/modifier/supprimer, ordre d'affichage des photos), « Chaque photo en grand » (photo 3 : visionneuse, infos, visibilité par photo), « Racontez chaque journée » (photo 4 : onglet Notes jour par jour avec adresses liées).
- /bienvenue : le grand globe animé (LandingGlobeAnim, pleine largeur) passe sous les pastilles de l'intro (Créez / Explorez / Partagez / Préparez). Le bloc « Explorez votre monde en 3D » redevient un bloc normal (texte + animation côte à côte) avec une animation plus simple, LandingGlobeMiniAnim : petit globe dont la carte défile dans un disque ombré, vignettes de photos posées sur 12 villes, anneau en pointillés. Correctif : le décalage pleine largeur du grand globe tient compte de la marge intérieure du parent.
- Page /bienvenue/albums-partages : écran partagé sur fond nuit étoilée, grandes images, captures du dossier `presentation_albums-partages`. Textes inchangés, sections réordonnées pour suivre les captures : « Invitez vos compagnons de voyage » (photos 1 et 2 : fenêtre Membres, puis invitation envoyée), « Chacun garde la main sur ses photos » (photo 3 : photos de chaque membre, filtre par membre), « Les notes de chacun » (photo 4 : notes de deux membres le même jour, avec une adresse), « Qui voit quoi » (sans capture).
- Pages en écran partagé : une section sans capture garde la capture précédente à l'écran (plus de cadre « Image à venir ») ; sur mobile, rien n'est affiché au-dessus de son texte.
- Albums partagés, correction des textes de /bienvenue : dans un album partagé, toutes les photos sont publiques et leur visibilité n'est pas modifiable (refus côté serveur), l'album n'est que public ou réservé aux abonnés. Retirés : « qui voit quoi… même photo par photo » (bloc de /bienvenue), « et choisit leur visibilité » (« Chacun garde la main sur ses photos »). « Qui voit quoi » réécrit (le créateur choisit public ou abonnés, toutes les photos suivent, les membres voient tout) et illustré par la photo 5 de `presentation_albums-partages` (en attendant le fichier, la capture précédente reste affichée). Animation du bloc (LandingSharedAnim) : l'étape « photo restreinte » (cadenas, bulle « Visible par ») est remplacée par le filtre par membre (Tous / Léa / Tom / Inès), qui n'allume que les photos du membre choisi.
- Album public ouvert sans compte (lien partagé) : 4 requêtes en 401. Côté front : `useInteractionSettings` ne demande plus les réglages likes / commentaires quand on n'est pas connecté (route réservée aux connectés, rien à afficher pour un visiteur) ; `loadAddresses` renvoie une liste vide sur une erreur au lieu de l'objet `{ error }`. Côté serveur : `GET /api/voyages/:id/members`, `GET /api/voyages/:id/member-notes` et `GET /api/addresses` passent de `verifyToken` à `optionalAuth` (leurs handlers gèrent déjà le visiteur anonyme : canViewAlbum / visibilityScope, adresses publiques seulement) — un album partagé public affiche désormais, sans compte, la barre « Album partagé », les notes des membres et les adresses liées aux notes.
- Page /bienvenue/communaute : écran partagé sur fond nuit étoilée, grandes images, captures du dossier `presentation_communaute` : fil d'actualité = 1, recherche par thème = 3, voyageurs = 4, globe de la communauté = 2, Défi du jour = 5 à 8 (continent, pays, lieu exact, résultats). Les liens des cartes (#fil, #themes, #voyageurs, #globe, #defi) arrivent bien sur la section avec sa capture. Défi : deux puces ajoutées (3 étapes par photo — continent 100 pts, pays 300 ou 100 pour un voisin, lieu exact jusqu'à 600 — ; score sur 5 000, détail par photo, classement du jour).
- /bienvenue : l'alternance texte à gauche / à droite ne repart plus à zéro à chaque chapitre (rang global de la section, `phaseOffsets`) — albums, retouche, globe, profil : texte à gauche ; photos, adresses, albums partagés, planifier : à droite. Trait horizontal entre toutes les sections, y compris d'un chapitre à l'autre (sauf après la dernière, « Préparez votre prochain voyage »).
- Retour du 2026-11-03 : **pages /bienvenue/communaute et /bienvenue/listes-adresses supprimées** (liste `landingCommunity` retirée de `landingFeatures.ts` ; un ancien lien vers l'une d'elles renvoie sur /bienvenue, comme tout slug inconnu). Les 6 cartes de la section « Communauté » de /bienvenue restent (illustrations animées, `LandingListsAnim` pour les listes) mais ne sont plus cliquables : plus de lien ni de « En savoir plus », plus d'effet au survol (`slug` / `anchor` retirés de `landingCommunityCards`). Animation `lists` retirée de `ILandingAnimation` / `LandingFeatureAnim` (plus aucun bloc ne l'utilise). Images supprimées : dossiers `presentation_communaute` et `presentation_listes-adresses`.

### /bienvenue : page plus accrocheuse (2026-11-03)
- **Polices** : grands titres en **Fraunces** (`@fontsource-variable/fraunces`, serif à caractère, façon magazine) — couverture, intro, titres des blocs, Communauté, bandeau de fin, titre des pages « En savoir plus ». Montserrat pour le reste. **Caveat** (déjà utilisée pour les albums) pour deux touches « écrites à la main » : « en vrac » dans le titre de l'intro, « c'est gratuit ! » avec une flèche dans le bandeau de fin. Titres agrandis et resserrés (tailles en `!important` : typography.scss impose celles des h1/h2/h3).
- **Couverture** : petit badge « Photo Map », titre-promesse « Vos *voyages* enfin rangés sur une carte » dont le mot souligné change toutes les 2,6 s (voyages, souvenirs, week-ends, road-trips, albums photo — tous au masculin pluriel pour l'accord), trait tracé à la main qui se redessine à chaque mot. Nouveau sous-titre. « S'inscrire gratuitement » passe en bouton plein, en premier ; « Se connecter » en contour. Ligne de réassurance sous les boutons : Gratuit · 10 Go offerts · Sans publicité · Créé en France (pas « hébergé en France » : seule la conception l'est). Au défilement, le contenu de la couverture remonte moins vite et s'estompe. Fond inchangé (une seule photo, et `background-attachment: fixed` interdit tout zoom animé).
- **Blocs** : chaque chapitre sur un panneau arrondi légèrement teinté (vert, bleu, orange, violet) sur PC. Photo « polaroïd » posée sur un coin haut du visuel, qui déborde du cadre et glisse un peu au défilement (PC ≥ 1100 px).
- **Animations au défilement** (`landingMotion.ts`) : directive `v-reveal` (fondu + montée à la première apparition, délai facultatif pour un effet en cascade) sur l'intro, les blocs, les titres et les cartes Communauté, les cartes stockage / confidentialité, le bandeau de fin ; directive `v-parallax` (profondeur) sur la couverture, les polaroïds et le mur de photos de la Communauté. Tout est coupé si le système demande moins d'animations.
- **Cartes Communauté** : leurs illustrations CSS restent en pause tant que les cartes ne sont pas à l'écran (elles démarrent sous les yeux du visiteur) ; les animations JS des blocs le faisaient déjà.
- **Bandeau de fin** (`LandingFinalCta.vue`, après les cartes stockage / confidentialité) : grand bandeau sombre sur une mosaïque de photos, titre « Votre prochain souvenir commence ici », trois chiffres qui défilent à l'apparition (`LandingCountUp.vue` : 10 Go offerts, 0 publicité — décompte depuis 100 —, ∞ albums), boutons S'inscrire / Se connecter.
- Retour suivant : sur-titres « Créez · 01 » des blocs retirés.
- Retour suivant : **page qui saccadait sur les globes**. Grand globe (`LandingGlobeAnim`) : trois calques canvas superposés — fond (halo, océan, liseré) et relief dessinés une seule fois (au redimensionnement ou au changement de couleur du thème), seul le calque des terres est redessiné à chaque image, à 1,5× maximum au lieu de 2× ; le `mask-image` du bandeau (recomposé à chaque image) est remplacé par un fondu effacé directement dans les calques (`destination-out`) et appliqué aux vignettes par leur opacité ; vignettes mises à jour seulement quand leurs valeurs changent, et masquées (`visibility: hidden`) quand elles sont derrière le globe. Petit globe (`LandingGlobeMiniAnim`) : les vignettes, animées à l'intérieur du SVG, forçaient à redessiner toute la carte à chaque image — elles passent en HTML par-dessus la carte (pulsation sur leur propre calque), la carte n'est plus qu'un SVG figé qui glisse.
- Retour suivant (textes) : « Le globe de la communauté » → **« La carte de la communauté »** (c'est une carte 2D, pas un globe 3D) — carte de la section Communauté de /bienvenue (« … réunies sur une carte ») et section de /bienvenue/globe (« parcourez la carte des photos publiques »). Même correction dans le contenu de départ du centre d'aide (`helpSeed.ts`). Bloc « Un album, toute la bande » : « Créez des albums partagés et invitez-y jusqu'à 10 personnes : chacun ajoute ses photos et ses notes, et retrouvez tout le voyage au même endroit, rangé par date et sur la carte. »
- Retour suivant : /bienvenue/globe passe aussi en `wideMedia` (texte plus étroit, images plus grandes sur PC), comme albums, adresses et albums partagés.

### Page d'inscription reprise (2026-11-03)
- Écran partagé : à gauche un grand visuel arrondi (reste à l'écran au défilement) avec des photos qui se succèdent en fondu toutes les 6 s et avancent lentement (zoom), titre « Vos souvenirs méritent une carte » en Fraunces et trois atouts (albums et carte, 10 Go offerts, aucune publicité). À droite : logo (lien vers /bienvenue), « Déjà inscrit ? Se connecter », puis le formulaire.
- Photos du visuel : déposées dans `src/assets/images/inscription/` (jpg, png, webp, ramassées automatiquement, dans l'ordre des noms de fichiers) ; dossier vide → couverture de /bienvenue.
- Formulaire : titre « Créez votre compte » + « Gratuit, sans publicité, en deux étapes. » ; la barre de progression « Étape 1 sur 2 » et le bouton Annuler sont remplacés par deux étapes nommées (Vous → Mot de passe, la première se coche une fois passée). Titres « Faisons connaissance » / « Choisissez un mot de passe » retirés (redondants avec les étapes). Écrans « Demande envoyée », « Vérifiez votre boîte mail », « Inscriptions fermées » : titres en Fraunces, même mise en page.
- Mobile : le visuel devient un bandeau de 240 px au-dessus du formulaire (sans la liste des atouts).
- Retour suivant : « Déjà inscrit ? Se connecter » remplacé par un bouton « Se connecter » (contour, arrondi) en haut à droite ; bouton rond « retour » à gauche du logo (étape 2 → étape 1, sinon page précédente, ou /bienvenue si on est arrivé directement).
- Retour suivant : bouton rond gris « retour » remplacé par un lien texte « ← Retour » (flèche verte qui recule au survol, flèche seule sous 420 px) ; barre du haut : Retour à gauche, logo au centre, Se connecter à droite.
- Retour suivant : le lien « ← Retour » quitte la barre du formulaire : pastille en verre dépoli (blanc translucide, flou) posée en haut à gauche de la photo (bandeau photo sur mobile). Barre du formulaire : logo à gauche, Se connecter à droite.
- Retour suivant : disponibilité du nom d'utilisateur en pastille — grise avec petit chargement pendant la vérification, verte avec coche « @nom est disponible » (apparition avec léger rebond) au lieu du texte « Disponible ! ».
- Correctif : l'erreur d'inscription (ex. « Cette adresse email est déjà utilisée ») réapparaissait dans la fenêtre de connexion ouverte juste après (même `authStore.error`). Erreur vidée à l'ouverture de la fenêtre de connexion (AuthModal) et à l'arrivée sur /inscription.

### Profil retravaillé (2026-11-03)
- **Mise en page** sur le modèle de /bienvenue/profil, dans une colonne de 980 px : couverture ; identité sur une ligne (photo de profil qui chevauche la couverture, nom plus grand, badge Premium, puis « @pseudo · N abonnés · N abonnements » — cliquables, ouvrent les listes —, cadenas si compte privé) avec les boutons de suivi à droite (« Suivre » / « Demander à suivre », « Demande envoyée · Annuler », « Abonné » + cloche ; désabonnement toujours confirmé) ; dessous, la bio en simple paragraphe (plus de bandeau vert), les centres d'intérêt en petites pastilles (plus de titre), les badges. Sur mobile, tout est centré.
- **Sections** dans cet ordre : Albums préférés, Vitrine, Meilleures adresses, Voyages en chiffres. Nouveaux titres de section (`HomeSectionHeader`) : icône dans une pastille, titre et sous-titre alignés à gauche, actions à droite (plus de trait avec l'icône au centre).
- **Albums préférés** (`HomeFavoriteAlbums.vue`) : 3 au plus, pour toutes les offres, choisis parmi ses propres albums (`ModalPickFavoriteAlbums.vue` : grille de ses albums, on coche dans l'ordre — numéros 1, 2, 3 —, recherche au-delà de 6 albums, rappel qu'un album privé / abonnés n'est vu que par ceux qui y ont droit). Grandes cartes : couverture, nombre de photos, titre, « mois année · pays ». Propriétaire : cases « + » pour les places libres (« Créer un album » s'il n'en a aucun) et bouton Modifier ; visiteur : section masquée sans album préféré visible. Mobile : les 3 cartes restent côte à côte en vignettes carrées (titre seul, sans « mois année · pays » ; case libre réduite au « + ») — le défilement de côté a été abandonné. Backend : colonne `voyages.favorite_order` (rang 0-2, NULL sinon), renvoyée en `favoriteOrder` dans la liste des albums (GET /api/voyages?username=, déjà limitée à ce que le visiteur peut voir) ; PUT /api/users/me/favorite-albums `{ ids }` remplace la sélection (3 max, sans doublon, seulement ses propres albums — 400 / 403 sinon). Tests : `users.favoriteAlbums.test.ts`.
- **Vitrine** : inchangée (grille, réorganisation), le compteur « N / 24 photos » passe en sous-titre et « Réorganiser » à droite du titre. **Limite abaissée de 50 / 100 à 24 / 48 photos** (gratuit / Premium, `lib/plans.ts` et `constants/plans.ts`). Excédent **retiré** de la vitrine (les photos restent dans leurs albums), en gardant les premières dans l'ordre d'affichage : une fois au démarrage du serveur (`trimFeaturedPhotos`), et à la fin d'un premium (`endPremium`, retour à 24). Textes mis à jour : /bienvenue/profil (« jusqu'à 24, 48 en Premium »), contenu de départ du centre d'aide (tableau des offres, fiche Vitrine, fin de premium).
- **Meilleures adresses** : titre « Meilleures adresses », sous-titre « N / 6 adresses coup de cœur » (propriétaire) ou « Les adresses coup de cœur de X ».
- **Voyages en chiffres** (`HomeProfileNumbers.vue`) : 4 chiffres qui défilent à l'apparition — pays (pays des albums du profil visibles par le visiteur, même calcul que la page de statistiques), albums, photos, adresses — et lien « Toutes les statistiques » vers /u/:username/stats. Compteur animé partagé : `components/app/CountUp.vue` (ex-LandingCountUp, nombres formatés « 2 340 »).
- Animation de /bienvenue/profil : « Albums » → « Albums préférés ».
- Retour suivant : abonnés / abonnements en pastilles chiffrées (nombre en gros, libellé en petites capitales, fond teinté, survol) sous le @pseudo, au lieu du texte « N abonnés · N abonnements ».
- Retour suivant (vu en captures, compte de test) : en-tête — nom et @pseudo alignés sur le bas de la photo de profil (le nom collait à la couverture), pastilles abonnés / abonnements à droite (fond blanc, contour fin, nombre en vert) à côté des boutons de suivi ; badges de l'en-tête affichés sur mobile seulement (sur PC, déjà dans la barre latérale du profil). Cases vides des albums préférés : un seul cadre pointillé léger (le bouton gardait un habillage gris). « Voyages en chiffres » : titre de section qui manquait (import oublié), tuiles blanches avec une icône de couleur par chiffre (bleu, vert, violet, orange). Titres de section sur mobile : icône à côté du titre (elle passait au-dessus).
- **Alertes de publication** d'un compte suivi (cloche à côté de « Abonné », `FollowNotificationBell.vue`) : bouton rond (teinté quand une alerte est active, cloche « qui sonne ») ; le menu devient une carte arrondie avec en-tête « Alertes — Me prévenir quand @pseudo publie » et une ligne par type (nouvel album, nouvelle liste d'adresses, nouvelle adresse) avec icône de couleur et interrupteur, au lieu de la liste à coches / croix rouges.
- Retour suivant : bouton « Ajouter » (plein, +) à droite du titre de la vitrine, à côté de « Réorganiser », pour le propriétaire : mène à Toutes mes photos (/u/:username/photos), d'où chaque photo s'épingle ; grisé quand la vitrine est pleine. Compteur « 32 / 100 » vu en Premium : limite renvoyée par un serveur lancé avant le passage à 24 / 48 (relancé depuis, le compteur affiche bien la nouvelle limite).
- Idée mise de côté (à reprendre plus tard) : liens perso sur le profil (site, Instagram…) — 4 au plus, collés dans les paramètres du profil et reconnus automatiquement (icône du réseau, ou globe + nom de domaine), pastilles sous la bio, http(s) seulement, rel « nofollow ugc », masqués pour un compte privé.

### Sécurité de la connexion (2026-11-03)
- **Limites de tentatives** (`middleware/rateLimits.ts`, express-rate-limit, compteurs en mémoire) : connexion — 30 échecs / 15 min par IP et 8 échecs / 15 min par compte visé (pseudo ou email, quelle que soit l'IP ; les connexions réussies ne comptent pas ; revers assumé : on peut bloquer la connexion d'un compte 15 min en se trompant exprès) ; inscription 10 / h par IP ; confirmation d'email, renvoi, mot de passe oublié, réinitialisation 10 / 15 min par IP ; disponibilité d'un pseudo 60 / min par IP. Réponse 429 `reason: too_many_attempts` + `retryAfterSeconds`, message « Trop de tentatives. Patientez quelques minutes avant de réessayer. ». `app.set('trust proxy', 1)` pour l'IP réelle derrière le proxy de Render.
- **Sessions revérifiées en base à chaque requête** (`middleware/auth.ts`) : le compte doit exister et son numéro de session (`users.token_version`, nouveau, dans le jeton en `tv` ; jetons plus anciens = 0) correspondre ; pseudo et statut admin lus en base, plus dans le jeton (cache 30 s par compte). Changer son mot de passe ou le réinitialiser coupe toutes les sessions ouvertes (`bumpTokenVersion`) ; l'appareil en cours reçoit un nouveau jeton (« Mot de passe modifié. Vos autres appareils ont été déconnectés. »). Compte supprimé : jetons refusés. Droits admin retirés en base : effet sous 30 s. Côté frontend, une réponse 401 « Invalid token » déconnecte et renvoie vers /bienvenue.
- **En-têtes de sécurité** (helmet ; plus de `X-Powered-By`, `nosniff`, HSTS…, CORP « cross-origin » pour les fichiers lus par le site) et **erreurs 500 sans détails techniques** (`middleware/serverErrors.ts` : message journalisé côté serveur, le navigateur reçoit « Erreur interne du serveur »).
- Tests : `middleware/auth.test.ts`, `middleware/rateLimits.test.ts`.
- **Session expirée à l'ouverture (2026-12-04)** : la liste des albums (et d'autres services) passe par `fetch`, que seul l'intercepteur axios surveillait → toast « Invalid token » et page bloquée jusqu'au rechargement. Le `fetch` enveloppé de `main.ts` déconnecte maintenant aussi sur 401 « Invalid token » (retour direct vers /bienvenue), uniquement si la requête portait le jeton actuel (pas de coupure d'une nouvelle session par une vieille requête) ; le toast « Invalid token » n'est plus affiché.
- Restent à faire (plus lourds) : jeton en cookie `httpOnly` + jeton court renouvelé, double authentification pour les admins, liens signés pour les photos non publiques, jeton de réinitialisation haché en base, bcrypt 12.

### Connexion / inscription avec Google (2026-11-03)
- Bouton officiel Google (Google Identity Services, `GoogleSignInButton.vue`, script chargé à la demande par `composables/utils/googleIdentity.ts`) : « Continuer avec Google » en haut de la fenêtre de connexion (séparé du formulaire par « ou »), « S'inscrire avec Google » en haut de la 1re étape de /inscription (« ou avec votre email »). Masqué tant que `VITE_GOOGLE_CLIENT_ID` n'est pas configuré.
- Serveur (`routes/googleAuth.ts`, `google-auth-library`) : POST /api/auth/google `{ credential }` vérifie le jeton d'identité Google (signature, destinataire = `GOOGLE_CLIENT_ID`, email vérifié par Google). Compte déjà relié (`users.google_id`) → connecté ; compte existant avec le même email → **relié automatiquement** puis connecté ; sinon → `needsProfile` (+ jeton d'inscription signé valable 30 min, prénom / nom / email de Google, pseudo proposé à partir de l'email). POST /api/auth/google/register `{ signupToken, username, acceptCgu }` : compte créé **sans mot de passe** et connecté ; « inscriptions sur validation » → demande en attente comme une inscription classique (`pending_registrations.google_id`, recopié à la confirmation) ; « inscriptions fermées » → refusé. Limites de tentatives (IP) comme la connexion / l'inscription.
- Étape « pseudo + CGU » sur /inscription (`step = 'google'`, aussi atteinte depuis la fenêtre de connexion via /inscription?google=1) : « Bienvenue, Prénom ! », rappel du compte Google (logo, nom, email), pseudo pré-rempli avec la pastille de disponibilité, case CGU, Annuler / Créer mon compte.
- Comptes sans mot de passe : connexion par mot de passe → « Ce compte se connecte avec Google… » (`reason: google_account`) ; Paramètres → Mot de passe « Aucun : connexion avec Google », action « Créer » (pas de mot de passe actuel demandé) ; suppression du compte confirmée en retapant son nom d'utilisateur. `/api/auth/me` renvoie `hasPassword` / `hasGoogle`. « Mot de passe oublié » reste possible (prouve l'accès à l'email).
- Base : `users.google_id` (unique), `users.password_hash` et `pending_registrations.password_hash` deviennent facultatifs, `pending_registrations.google_id`.
- ID client : `648760076881-e9ecou50gshfcf6ihqc1snlq2ufln0vm.apps.googleusercontent.com` (public), mis dans `.env.production` (versionné, lu au build du site), `.env` et `backend/.env` en local ; reste `GOOGLE_CLIENT_ID` à ajouter dans les variables de Render.
- Configuration : ID client OAuth « Application Web » (console Google Cloud → API et services → Identifiants ; origines autorisées https://www.photomap.fr, https://photomap.fr, http://localhost:5173), à mettre dans `GOOGLE_CLIENT_ID` (backend) et `VITE_GOOGLE_CLIENT_ID` (frontend, au build). Écran de consentement à passer « En production » (en mode Test, seuls les utilisateurs test ajoutés à la main peuvent se connecter). Gratuit, sans compte de facturation.
- Tests : `routes/googleAuth.test.ts`.
- Retour suivant : inscription Google en mode « sur validation » — une nouvelle tentative de la même personne pendant que sa demande attend remplace la demande sans renotifier les admins (comme l'inscription classique).
- Correctif (connexion Google en prod : « La connexion avec Google a échoué ») : les routes Google n'avaient pas de filet d'erreur — sans `GOOGLE_CLIENT_ID` sur le serveur ou en cas d'erreur de base, la requête restait sans réponse (Express 4 ne rattrape pas les erreurs async) et le serveur pouvait s'arrêter. Désormais : 503 `google_not_configured` (« La connexion avec Google n'est pas encore activée sur le serveur. »), 500 `google_failed` sinon, erreur journalisée côté serveur (`[google-auth]`). Sans aucune réponse du serveur : « Le serveur ne répond pas. Réessayez dans un instant. »
- Retour suivant : nom d'utilisateur de 3 à 15 caractères (au lieu de 10) — inscription classique et Google, pseudo proposé à partir de l'email, messages d'erreur.
- Correctif (validation d'une demande d'inscription par un admin → « Ce nom d'utilisateur est déjà pris », et la demande était supprimée) : la vérification « pseudo / email déjà pris » comptait aussi les demandes en attente, dont la demande en cours de validation elle-même. Elle est désormais exclue (`isUsernameOrEmailTaken(…, excludePendingId)`). Touchait toutes les demandes, classiques comme Google. Test : `routes/auth.approve.test.ts`.
- **« Complétez votre profil » repensé** (`HomeProfileCompletion.vue`) : carte arrondie légèrement teintée ; en-tête avec un anneau de progression animé (« 4/7 ») et un message qui suit l'avancement (« Quelques minutes pour un profil qui donne envie de vous suivre. », « Bien parti ! Encore N étapes… », « Vous y êtes presque : encore N étapes. », « Plus qu'une étape… ») ; une tuile par étape (icône de couleur, intitulé court — Votre pseudo, Photo de profil, Photo de couverture, Une bio, Centres d'intérêt photo, Un premier album, Une première adresse — et action « Ajouter / Rédiger / Choisir / Créer → »), toute la tuile cliquable ; étapes faites en vert, cochées, en pointillés, rangées à la fin. Grille sur PC, 2 colonnes sur mobile.
- **Stockage de la barre latérale du profil** (version compacte de `SettingsStorageBar.vue`) : « Stockage » et le pourcentage sur une ligne, la jauge dessous, puis « 27 Mo utilisés sur 10 Go » en petit italique. La carte des Réglages (PC) ne change pas.

### /bienvenue : bande de photos « Un voyage, de bout en bout » (2026-11-03)
- Après l'intro et le grand globe, avant les chapitres (`LandingStory.vue`, inspiré de gsap.com). **PC** : la section reste épinglée pendant qu'on fait défiler la page, une bande de grandes photos (pleine largeur, à partir du bord gauche) glisse de droite à gauche à la même vitesse ; la photo arrivée au centre s'agrandit légèrement et son texte (titre Fraunces + phrase) apparaît en fondu, les autres restent assombries ; fine barre de progression en bas. 6 panneaux : Vous partez (The Wanderlust Dreamer), Vous photographiez tout (Urban Photographer in Action), Vous dénichez les bonnes adresses (Colorful Street-side Eatery), Tout se range sur la carte (map), Vous partagez avec vos proches (Childhood Photography in the Green Meadow), puis « Votre prochain voyage commence ici » + « S'inscrire gratuitement » (Vintage Travel and Photography Ensemble). Pas de compteur ni de numéros. **Mobile** : pas d'épinglage, carrousel à faire glisser (une photo à la fois, aimantée, texte visible). Mouvement réduit : photos empilées.
- Images : `src/assets/images/story/*.webp` (converties depuis `photoMap/photos-presentation`, 1200 px, 58 à 113 Ko). Photos de l'inscription converties aussi en webp (30 à 226 Ko au lieu de 1,2 à 3,6 Mo) ; originaux déplacés dans `photoMap/photos-presentation/originaux-inscription`.
- **Bouton « remonter en haut »** (`ScrollToTopButton.vue`, toutes les pages) : plus d'anneau de progression autour ; bouton blanc qui se remplit d'eau couleur du thème à mesure qu'on descend (et se vide en remontant), deux vagues qui ondulent en continu à la surface (plus hautes et plus rapides pendant le défilement), flèche foncée sur le blanc et blanche dans l'eau (coupée à la ligne d'eau). Mouvement réduit : vagues immobiles.
- **Bandeaux photo dans l'app** (`components/app/PageHeroBanner.vue`, variante `split` : texte à gauche sur fond vert sombre — badge, titre en Fraunces, phrase, contenu et boutons —, photo à droite, entière quand elle est plus haute que le texte, sinon légèrement recadrée pour remplir la hauteur ; mobile : photo pleine largeur au-dessus (format 16/10, légèrement recadrée), texte dessous, y compris en `compact` ; `compact` pour une colonne étroite) : **Explorer › Adresses de la communauté** (Lummi Street Food Stall, badge « Bonnes adresses ») à la place du titre centré ; **Mes plans de voyage** (The Wanderlust Dreamer, badge « Préparez la suite », pastilles des fonctionnalités en verre dépoli ; pas de bouton dans le bandeau, la carte « Planifier un voyage » en fin de grille suffit) ; **Défi du jour** (Vintage Travel and Photography Ensemble, badge « Jeu »). Images : `assets/images/banners/adresses-lummi.webp` (169 Ko), et celles de la bande de /bienvenue pour les deux autres.
- Retour suivant : **Explorer › Rechercher par thème** a aussi son bandeau (Business Wayfinding Scene, badge « Thèmes », `banners/themes-wayfinding.webp`, 39 Ko). Bandeaux d'Explorer configurés par onglet (`TAB_BANNERS`), les autres onglets gardent le titre centré.
- **Boutons à bordure (toute l'app, ordinateur)** : au survol, le bouton se remplit de sa couleur depuis le point exact où le curseur entre (cercle qui grandit depuis ce point, 0,45 s) et se vide vers le point où il sort — inspiré de gsap.com. Texte passé en blanc ou en foncé selon la couleur du bouton (lisibilité), un peu après le départ du cercle. Un seul écouteur global (`composables/utils/directionalButtonFill.ts`, installé dans main.ts), styles dans `vBtn.scss` (`::before` du bouton). Désactivé sur écran tactile et si le système demande moins d'animations.

### Plans de voyage : horaires, onglet Calendrier, export agenda (2026-11-04)
- **Horaires d'une adresse** : heure de début et de fin facultatives (`trip_places.start_time` / `end_time`, texte « HH:MM », colonnes ajoutées au démarrage du serveur). Sur une adresse placée dans un jour : bouton horloge + pour ajouter un horaire, puis pastille « 09:30 – 11:30 » à droite du nom (cliquable pour le modifier ; vider les deux champs l'efface). Une heure de début range l'adresse dans le bon moment (matin 5h–12h, midi 12h–14h, après-midi 14h–18h, soir 18h–22h, nuit 22h–5h). Glissée vers un autre moment (ou « À caler », « À visiter »), l'adresse perd son horaire ; vers le même moment d'un autre jour, elle le garde. Pas de tri automatique par heure dans un moment : l'ordre reste celui choisi par glisser-déposer.
- **Onglet « Calendrier »** (3e onglet après Itinéraire et Carte, `TripPlanCalendar.vue`, logique dans `tripCalendar.ts`) : une colonne par jour du voyage sur ordinateur (défilement horizontal, heures collées à gauche), un jour à la fois sur mobile (pastilles des jours + Veille / Lendemain ; aujourd'hui s'il fait partie du voyage). Bandeau « Journée » : étapes (bandeau coloré continu sur leurs jours), hébergement de la nuit, et ce qui n'a pas d'heure (icône du moment). Grille 7h–23h, élargie si un événement des jours affichés commence plus tôt ou finit plus tard : adresses à leur heure (couleur de leur catégorie ; une seule heure = 1 h), billets et trajets de l'heure de départ à l'arrivée (trajet de nuit jusqu'à minuit, « (+1) »), arrivée et départ des hébergements. Événements qui se chevauchent côte à côte. Clic sur une adresse : sa fiche. Sans aucune date : message « Pas encore de dates ». Mobile : onglets sans icônes et « Aperçu » en icône seule pour tenir sur une ligne.
- **Export agenda** : bouton « Ajouter à mon calendrier » (« Exporter » sur mobile) dans l'onglet Calendrier → fichier `.ics` (Google Agenda, Apple Calendrier, Outlook), généré dans le navigateur. Étapes et hébergements en journées entières, adresses et trajets à leur heure (heures « flottantes » : heure locale du voyage), sans heure en journée entière avec le moment devant le nom (« Matin · Musée »). Lieu (adresse), position GPS et note repris. Abonnement à un agenda qui se met à jour tout seul : pas fait (à envisager si le besoin se confirme).
- Retour suivant : **Aperçu** (`TripPlanPreviewPage.vue`) : bascule « Liste / Calendrier » au-dessus de la feuille. Liste = la feuille actuelle (exportée en PDF, même si l'on est sur Calendrier) ; Calendrier = le même calendrier que l'onglet du voyage (sans l'invitation à ajouter des horaires), export .ics compris. Les horaires des adresses apparaissent dans la liste (et donc le PDF).
- **Notes d'une journée** : glissables comme les adresses et billets (poignée à gauche, position commune `trip_day_notes.position` ; vers un autre moment ou un autre jour de l'étape, jamais vers « À visiter » : une note a toujours un jour), avec **horaire** (début / fin, une heure de début range la note dans son moment ; changée de moment par glisser-déposer, elle perd son horaire) et **prix** (montant, devise, « Total » partagé entre tous les participants ou « Par personne » payé par chacun — compté dans le budget du voyage). Nouvelle note : en fin de liste. Formulaire unique (texte, début / fin, prix) à l'ajout comme à la modification ; pastilles « 08:30 – 09:15 » et « 12 € / pers. » sous le texte. Notes aussi dans l'onglet Calendrier (à leur heure, sinon dans le bandeau « Journée ») et dans l'export .ics, et à leur place dans l'aperçu avec horaire et prix. Colonnes ajoutées au démarrage du serveur : `position`, `start_time`, `end_time`, `amount`, `currency`, `price_mode`.

### Navigation et détails visuels (2026-11-04)
- **Menu PC = menu mobile** : barre du haut « Photos, Adresses, Explorer, Défi, Profil », puis « Planifier un voyage » à part (après un trait) ; rubrique de la page affichée en pastille primary. Sous-menus dans la sidebar de gauche : **Photos** (`AppSectionSidebar.vue` : Bibliothèque, Toutes mes photos, Mon globe, stockage en bas), **Profil** (`AppProfileSidebar.vue` en mode `own-menu` : avatar, badges, Mon profil, Statistiques, Réglages, Aide, stockage), **Explorer** (inchangé). Pas de sidebar pour Adresses (le panneau Filtres colle au bord gauche), Défi et Planifier un voyage. Profil de quelqu'un d'autre : sa sidebar comme avant. Rubrique calculée par `composables/utils/useNavSection.ts`.
- **Survol des liens** (sidebar et tous les liens de l'app) en couleur primary au lieu du rouge (`utilities.scss`, `vListItem.scss`).
- **Boutons ronds flottants** (aide « ? », réglages du profil / de l'album, « + » des albums, adresses et listes, filtres) : plus d'anneau gris autour ; bouton 52 px, même gabarit que « remonter en haut ».
- **Profil sur mobile** : boutons des sections sur la ligne du titre — « Modifier » (albums préférés) et « Ajouter » (vitrine) en icône seule, « Réorganiser » garde son libellé.
- Retour suivant (calendrier) : **clic sur n'importe quel élément** (adresse, trajet, note, arrivée / départ d'hébergement, y compris ceux sans heure) → modal avec son détail, les mêmes blocs que dans l'itinéraire (modifiables si le voyage l'est ; lecture seule dans l'aperçu) : en-tête « Adresse / Trajet / Note / Hébergement » + jour et horaire, fermeture automatique après suppression ; « ⓘ » d'une adresse ouvre sa fiche. **Lignes des heures** (et demi-heures, plus discrètes) sur toute la largeur, derrière les éléments, avec un petit repère dans la colonne des heures. **En-têtes des jours collés** en haut en descendant (juste sous la barre du voyage ou de l'aperçu, hauteur suivie ; bande à part synchronisée avec le défilement horizontal).
- Retour suivant : **Calendrier sur mobile = vue mois façon agenda du téléphone** (`TripCalendarMonth.vue`, remplace « un jour à la fois ») : mois du voyage (lundi → dimanche, flèches ou glissement gauche / droite pour changer de mois si le voyage en couvre plusieurs ; jours du voyage en gras, aujourd'hui cerclé). **Replié** (par défaut) : une petite barre de couleur par élément sous chaque jour (étapes en tête, puis adresses, trajets, notes, hébergements dans l'ordre de la journée) ; toucher un jour l'entoure et affiche dessous ses éléments (étape et hébergement de la nuit en pastilles, puis chaque élément : horaire ou moment, nom, sous-titre), à toucher pour le modal de détail. **Déplié** (glisser vers le bas sur le calendrier, ou toucher la poignée) : le mois remonte juste sous la barre du voyage et prend toute la hauteur jusqu'à la barre de navigation ; chaque jour affiche le nom de ses éléments (« +N » s'il n'y a pas la place), toucher un élément ouvre le modal, toucher un jour replie sur ce jour ; glisser vers le haut replie. **Lignes des heures (PC)** : vrais traits dans toutes les colonnes des jours (heure + demi-heure plus discrète), derrière les éléments, petit repère dans la colonne des heures.
- Retour suivant (calendrier mobile) : **étapes sur plusieurs jours = un seul bloc continu** (comme sur PC), posé sous les numéros des jours sur toute leur durée dans la semaine ; coupé seulement en fin de semaine (suite sur la ligne suivante), arrondi à leur vrai début et à leur vraie fin. Barre fine en replié, bandeau avec le nom en déplié. Deux étapes le même jour (jour de changement d'étape) : l'une sous l'autre. Les éléments de chaque jour suivent dessous.
- Retour suivant (calendrier mobile) : **hébergements aussi en un seul bloc** (violet), de l'arrivée au départ (jours compris), sous les étapes ; coupés seulement en fin de semaine. Jour où l'on change d'hôtel : les deux blocs l'un sous l'autre. Arrivée / départ ne sont plus dessinés jour par jour dans les cases (ils restent dans la liste du jour choisi, avec leurs heures). En déplié, toucher le bloc d'un hébergement ouvre son détail.
- Retour suivant (calendrier) : **créneau par défaut** pour une adresse ou une note rangée à un moment mais sans horaire : matin 9h–10h, midi 12h–13h, après-midi 14h–15h, soir 19h–20h (nuit 22h–23h) — affichée à cette heure dans le calendrier (PC et mobile) et l'export .ics ; rien n'est enregistré, un horaire saisi l'emporte ; « À caler » reste sans heure. **PC** : les **étapes** (Turin, Florence…) passent dans l'en-tête collé, sous les dates (bandeau continu) ; les **hébergements** deviennent un bandeau continu de l'arrivée au départ dans « Journée » (cliquable → détail), à la place de la pastille « nuit » de chaque jour. Bandeaux rangés sur des lignes communes à tout le voyage (alignés d'un jour à l'autre). **Nom d'un bandeau sur toute sa longueur** (plus coupé à la fin du 1er jour), sur PC comme sur mobile.
- Retour suivant (calendrier) : dans un bloc assez grand, **titre en entier** (passe à la ligne) puis **la note** (suite d'une note, note d'une adresse), coupés seulement au bas du bloc ; mots coupés seulement s'ils ne tiennent pas sur une ligne. Bloc court (< 50 min) ou colonne étroite (3 éléments ou plus côte à côte) : une seule ligne (heure de début + nom). Mobile : dans la liste du jour choisi, titre et note en entier.
- Retour suivant (calendrier) : arrivée et départ d'un hébergement affichés sur **30 min** (au lieu de 45).
- Retour suivant (calendrier) : **plus d'heures écrites sur les blocs** de la grille PC (la position dans la grille suffit ; l'horaire reste dans le détail et dans la liste du jour sur mobile).
- **Horaire d'une adresse ou d'une note** : en choisissant une heure de début sans heure de fin, la fin est remplie à début + 1 h (au plus 23:55), modifiable ensuite ; rien n'est enregistré avant « Valider ».
- Retour suivant (calendrier PC) : **ligne « Hébergement » à part**, entre les étapes (en-tête) et « Journée » : bandeaux continus des hôtels (arrivée → départ), cliquables. « Journée » ne garde que ce qui n'a pas d'heure (les arrivées / départs sans heure n'y sont plus répétés).
- Retour suivant (calendrier PC) : **un seul défilement** : en vue Calendrier (page du voyage et aperçu), la page ne défile plus et n'a plus de pied de page ; la grille prend toute la hauteur restante de l'écran et défile elle-même (verticalement et horizontalement), dates et étapes restant en haut. Mécanisme : `composables/utils/usePageFullHeight.ts` (lu par AppLayoutDefault.vue). Mobile inchangé (la page défile, vue mois).
- **Pied de page (PC) repensé** (`AppFooter.vue`) : fond clair teinté de vert ; à gauche le logo PhotoMap et la phrase « Vos voyages, photo par photo, sur la carte. » (Fraunces) ; à droite trois colonnes de liens — **Découvrir** (Fil d'actualité, Adresses de la communauté, Défi du jour), **Aide** (Centre d'aide, Contact), **Informations** (À propos, Mentions légales, Conditions d'utilisation) — soulignement qui glisse au survol ; dessous une ligne fine « © année PhotoMap · Fait avec soin pour les voyageurs ». Pas de bouton dans le pied de page.
- **Sidebars de gauche (PC)** : la page affichée est sur **fond primary, texte et icône blancs** (au lieu du gris), même au survol (`vListItem.scss`).
- Retour suivant (profil mobile) : boutons icône seule « Modifier » (albums préférés) et « Ajouter » (vitrine) **bien ronds** (36 px), plus ovales.

### Menus du bas sur mobile plus vivants (2026-11-04)
Panneaux « Mes photos », « Explorer » et « Mon profil » (`NavMenuSheet.vue`, données dans `useNavSheetImages.ts`), même disposition :
- **Tuiles photo** (fond photo, voile sombre, texte blanc, photo qui avance doucement à l'ouverture) : Bibliothèque = couverture de son dernier album, Mes photos = mosaïque de ses 4 dernières photos, Mon globe = carte ; Fil d'actualité = photo du dernier album du fil ; Mon profil = sa photo de couverture avec son avatar et « @pseudo ». Chargées à la 1re ouverture d'un menu, gardées 5 min ; sans contenu (compte neuf) ou en cas d'erreur, photos de voyage de l'app.
- **Une couleur par petite tuile** (fond pastel + pastille) : Photos de la communauté bleu, Adresses de la communauté orange, Rechercher par thème violet, Utilisateurs turquoise ; Statistiques bleu, Planifier ocre, Réglages ardoise, Aide turquoise.
- **Titre en Fraunces** + petite phrase (« Vos albums et vos souvenirs », « Ce que partage la communauté », « Bonjour <nom> »), léger dégradé vert en haut du panneau.
- **Animations** : cascade des tuiles (déjà là), petit rebond des icônes / de l'avatar, enfoncement à l'appui, page en cours entourée d'un anneau net. Animations coupées si le système demande moins d'animations.
- Retour suivant : sur les tuiles photo, **icône et titre en primary** — icône sur pastille blanche, titre dans une étiquette blanche arrondie (lisible sur la photo ; une ligne sur les tuiles étroites du panneau Photos). La description des tuiles larges reste en blanc sur le voile.
- Retour suivant : titre des tuiles photo **revenu en blanc** (sans étiquette), photos en fond **plus assombries** pour qu'il ressorte ; l'icône reste en primary sur pastille blanche.
- Retour suivant : tuile **Fil d'actualité** = photo fixe, la même pour tout le monde (`banners/explore-feed.webp`, appareil photo, pexels-chuck-9011284 recadrée en bandeau 800×260, 21 Ko) — plus d'appel au fil à l'ouverture du menu Explorer.
- **Explorer › Utilisateurs** : bandeau photo pleine largeur (Beach Scene with Woman, Rio et le Pain de Sucre, `banners/users-beach.webp`, 74 Ko), texte par-dessus (badge « Voyageurs », titre, phrase, pastilles en verre dépoli « Suivez leurs voyages / Leurs bonnes adresses / Leurs albums partagés »), photo qui avance doucement ; mobile : recadrée sur la voyageuse. Variante `cover` de TAB_BANNERS (ExplorePage.vue).
- **Pagination numérotée** (`ExplorePager.vue`) sur **Explorer › Adresses de la communauté** (12 listes par page) et **Explorer › Utilisateurs** (24 par page), à la place de « Charger plus » : pages rondes (page en cours en primary), « 13–24 sur 250 listes / voyageurs », masquée s'il n'y a qu'une page ; au changement de page, retour en haut de la liste et page affichée estompée pendant le chargement ; une nouvelle recherche revient à la page 1.
- **Tri des listes** (pastilles sous la recherche, une seule active) : **Plus récentes** (par défaut), **Plus likées**, **Plus fournies** (le plus d'adresses), **Récemment enrichies** (dernière adresse ajoutée) — paramètre `sort` de `GET /api/address-lists` (valeur inconnue → plus récentes). Changer de tri revient à la page 1.
- **PC : Défi rangé dans Explorer** : plus de lien « Défi » dans la barre du haut ; « Défi du jour » est le 2e sous-menu de la sidebar Explorer (sous Fil d'actualité), allumé sur /defi. Pastille **NEW** (défi du jour pas commencé) sur ce sous-menu et sur « Explorer » dans la barre du haut. Pendant une partie (/defi/AAAA-MM-JJ), pas de sidebar (plein écran) mais Explorer reste la rubrique allumée. Mobile inchangé.

### Fil d'actualité repensé (2026-11-04)
- **Bandeau** pleine largeur Tapestry of Journeys (`banners/feed-tapestry.webp`, 79 Ko) : badge « À la une », titre, phrase.
- **Filtres** en pastilles : Tout (défaut), Albums, Photos à la une, Mes abonnements (seulement les comptes suivis) — `GET /api/feed?type=albums|photos&following=1` (valeur inconnue → tout). Changer de filtre recharge le fil depuis le début.
  - Bug corrigé le 2026-11-30 : « Photos à la une » sans « Mes abonnements » renvoyait une erreur 500. La requête des photos publiques ne cite pas le visiteur, mais son id était quand même envoyé en `$1` (PostgreSQL refuse un paramètre jamais utilisé). Il n'est plus envoyé dans ce cas (`queryParams`, `routes/feed.ts`) ; un test vérifie maintenant que chaque combinaison de filtres envoie autant de paramètres que la requête en attend.
- **Publications façon post** (`ExploreFeedAlbumCard.vue`, `ExploreFeedPhotoCard.vue`, styles `feedCard.css`) : carte arrondie, auteur en haut (avatar, nom, « a publié un album · il y a 9 jours » / « a mis une photo à la une · … », pastille « Abonnés » / « Privé »), puis :
  - album : grande couverture (titre en Fraunces + dates par-dessus) et jusqu'à 3 photos de l'album à côté (« +N » sur la dernière), rapport 16/10 (4/3 sur mobile) ; pays (drapeau) et lieux, résumé (3 lignes) ; J'aime, Commentaires, « Ouvrir l'album · N photos ». Le livre (VoyageCard) n'est plus utilisé dans le fil.
  - photo : la photo en grand (toucher : visualiseur ; **double-toucher : J'aime avec un cœur qui éclate**), légende, thèmes en #tag ; J'aime, Commentaires.
  - Retirer du fil (croix) : inchangé pour ses propres publications.
- **Repères dans le temps** entre les publications : Aujourd'hui, Hier, Cette semaine, Ce mois-ci, Plus tôt (`feedTimeGroups.ts`).
- **Apparition en douceur** des publications en arrivant à l'écran (`revealOnScroll.ts`, coupée si moins d'animations).
- **Fil vide** : photo Tapestry, titre et phrase ; pour « Mes abonnements » vide, bouton « Trouver des voyageurs ».
- **PC : colonne de droite** collée en défilant (`ExploreFeedAside.vue`, masquée sous 1100 px et sur mobile) : Défi du jour (photo, pastille NEW, « Jouer » / « Voir le classement »), **Voyageurs à suivre** (4, bouton Suivre → Suivi / Demandé ; `GET /api/users?suggest=1` : ni soi-même ni les comptes déjà suivis, les plus d'albums publics d'abord), **Listes du moment** (3 plus likées, vignette + nombre d'adresses + likes), liens « Voir tous les voyageurs » / « Toutes les listes ». Fil au centre, 640 px.
- Retour suivant : pastille **NEW seulement sur « Défi du jour »** (sidebar Explorer), plus sur « Explorer » dans la barre du haut ; sous-menus de la sidebar Explorer **en majuscules** (comme les sidebars Photos et Profil).
- Retour suivant : fil d'actualité sur mobile, **bandeau photo du haut en paysage** (240 px de haut au lieu de 420) ; les publications gardent leurs proportions.
- Retour suivant : **Admin › Charte graphique** (/admin/charte, onglet du board admin) : inventaire calculé au build à partir du code (plugin Vite « design-inventory » → module virtual:design-inventory, recalculé à chaque modification en dev) des polices, tailles de texte (px/rem et relatives), graisses, styles Vuetify/BaseTypography, couleurs du thème (palette + usage) et couleurs en dur (avec la couleur du thème la plus proche), boutons (composants avec leurs variantes rendues en vrai + <button> faits main par classe), arrondis, ombres, tailles d’icônes et points de rupture ; pour chaque valeur : occurrences et fichiers. Échelles cibles proposées (texte 11/12/13/14/16/18/22/28/36 px, graisses 400/600/700/800, arrondis 4/8/12/16/24 + pilule + cercle, 3 ombres, icônes 14→48, écrans 560/960/1280) et pistes d’uniformisation ; filtre par fichier. Code : views/adminPage/designSystem/ (scanner pur + tests).
- Retour suivant : **Administration dans le menu Profil** (plus dans les Réglages ni la fenêtre Réglages de la barre PC) : entrée « ADMINISTRATION » en bas de la sidebar profil (PC, active sur toutes les pages admin, qui affichent désormais cette sidebar et allument « Profil ») et tuile large « Administration » en bas du panneau Profil mobile. Affichée aux seuls admins (authStore.isAdmin) ; simple raccourci : pages protégées par meta.requiresAdmin, API par requireAdmin côté serveur (rôle relu en base). Liste des pages : router/adminRouteNames.ts.
- Retour suivant : **Explorer › Rechercher par thème** : sans tag choisi, **photos taguées au hasard, tous thèmes confondus** (nouveau tirage à chaque visite + bouton « Nouveau tirage ») au lieu du message « Choisissez un tag » ; pages de 15 chargées **au défilement** (repère en bas de liste, aussi pour les résultats par tags, plus de bouton « Charger plus ») ; **2 colonnes sur mobile** (au lieu d’1). Serveur : GET /api/photos/by-tag?random=1&seed=… (photos publiques d’albums publics avec au moins un tag, ORDER BY md5(id || graine) : ordre stable d’une page à l’autre, sans doublon ; graine validée [a-zA-Z0-9]{1,32}).
- Retour suivant : résultats de la recherche par thème **sans pastille du propriétaire** sur les vignettes (PC et mobile) ; le propriétaire (avatar + nom, clic → son profil) est affiché **dans le détail de la photo** (PhotoInfo, en haut du panneau PC et du panneau qui s’ouvre en balayant vers le haut sur mobile), via la prop ownerOf de ModalOpenPhoto renseignée par openFeedPhotoList.
- Retour suivant : encart en haut des résultats de la recherche par thème : quelles photos y figurent (photos publiques des albums publics avec au moins un tag ; vitrine en premier dans les recherches) + invitation à taguer ses photos publiques, bouton « Taguer mes photos » (→ Mes photos). Correctif : « Signaler » n’apparaît plus sur ses propres photos ouvertes depuis les résultats (isOwnPhoto selon le propriétaire de chaque résultat ; le serveur refusait avec 400 → « Signalement impossible ») ; message d’erreur du signalement précisé (sa propre photo, photo introuvable).
- Retour suivant : **charte, étape 1 : tailles de texte unifiées**. Échelle en variables CSS globales (assets/styles/scss/tokens.scss, chargé par styles.scss) : --pm-text-2xs 11 px, -xs 12, -sm 13, -md 14, -lg 16, -xl 18, -2xl 22, -3xl 28, -4xl 36. Les 847 font-size écrites en px/rem entre 10,5 et 40 px (172 fichiers .vue/.scss/.css) remplacées par la variable la plus proche (égalité → la plus petite) ; laissées telles quelles : < 10,5 px, > 40 px, cqw/clamp/em, typography.scss (styles de base, décision à part) et les fontSize en TS. Charte : 65 → 26 tailles différentes ; le scanner lit les variables (comptées à leur taille réelle), l’échelle affiche le nom de chaque variable. Règle ajoutée à AGENTS.md.
- Retour suivant : charte, section **Tailles de texte mise à jour** : « Échelle de l’app » (les 9 variables, chacune avec ses usages, ses fichiers au clic, le nombre via la variable / écrits en px/rem, pastille « tout en variable » ou « N écrits à la main »), puis « Hors échelle » (moins de 10,5 px et plus de 40 px marqués « voulu », les autres avec la variable vers laquelle les passer) ; synthèse : « tailles de texte hors échelle à corriger » (cible 0). Lignes de la charte plus lisibles sur mobile (compteur sous le nom).
- Retour suivant : **une seule source pour les tailles de texte, classes Vuetify abandonnées**. typography.scss : classes pm-text-2xs … pm-text-4xl (taille de l’échelle + interligne, graisse 400 et lettres resserrées comme les anciennes classes pour ne rien changer visuellement) ; balises h1–h4 sur les variables ; plus aucune définition des classes text-*. Remplacement dans 47 fichiers (text-body-2 et text-caption → pm-text-xs, text-body-1 et text-subtitle-1 → pm-text-lg, text-h6 → pm-text-xl + font-weight-medium, text-h5 → pm-text-2xl, text-h4 → pm-text-lg) dont les classes par défaut des boutons et champs de plugins/vuetify.ts ; BaseTypography produit directement la classe de l’échelle pour chaque variante (h1 → 3xl, h2/h5 → 2xl, h3/h6 → xl, h4/body-1/subtitle-1 → lg, body-2/caption/overline → xs, body-3 → 2xs, subtitle-2/button → md). Tailles plugins/vuetify.ts (titres de cartes), CSS d’impression du plan, marqueur de la carte du défi et 2 clamp de texte de la landing passés en variables. Charte : section « Classes de texte » (pm-text-*, anciennes classes Vuetify signalées), piste « passer body-2 à 13/14 px » retirée (12 px gardé). Reste : tailles internes des composants Vuetify (boutons, champs, listes…).
- Retour suivant : **/bienvenue, nouvelle fonctionnalité « Qui voit quoi : c’est vous qui choisissez »** (slug visibilite, chapitre Créez, juste après « Créez vos albums »). Bloc animé (LandingVisibilityAnim) : album public de 9 photos, un curseur en sélectionne 2 → Abonnés puis 2 → Privé (feuille de choix), puis l’album « vu par » Tout le monde / Un abonné / Vous, les photos non visibles s’effacent, compteurs par personne. Page /bienvenue/visibilite en écran partagé nuit avec scène animée à droite (LandingVisibilityShowcase, `showcase: visibility`, généralisation du mode showcase de la page profil) : le même album vu côte à côte par Vous / Un abonné / Un visiteur, selon la section lue — album public (photos mêlées), réservé aux abonnés (invisible pour un visiteur : il faut vous suivre), privé (invisible pour tous sauf vous), photo par photo (une photo passe par Abonnés puis Privé, les colonnes suivent), tableau récapitulatif animé Vous / Abonné / Visiteur / Communauté × album public / abonnés / privé. Mobile : scène au-dessus du texte qui passe seule d’une partie à l’autre. Textes vérifiés contre lib/photoVisibility.ts (plafond de l’album, photos masquées absentes partout, communauté = photos publiques d’albums publics, compte privé, question à l’ouverture d’un album).
- Retour suivant : **footer** : fond opaque (teinte verte sur la couleur de surface) et au-dessus du ciel étoilé des pages de présentation ; « Découvrir » mène aux pages de présentation (albums, Qui voit quoi, adresses, planifier, #communaute) sur /bienvenue et ses pages, et pour un visiteur sans compte ; liens de l’appli pour un utilisateur connecté. **Charte, arrondis et ombres, une seule source** : variables --pm-radius-xs/sm/md/lg/xl (4/8/12/16/24 px)/pill et --pm-shadow-sm/md/lg/strong dans tokens.scss ; correspondance unique (src/assets/styles/designTokens.ts, testée : pas le plus proche, égalité vers le plus grand, < 3 px et cqw laissés, ombres = couches noires portées classées au flou et à l’opacité, contours simulés gardés devant la variable, ombres intérieures / colorées / vers le haut / cqw laissées). Appliquée à 822 déclarations dans 190 fichiers de l’appli, et au build au CSS de Vuetify (étape PostCSS de vite.config.ts : arrondis des composants et classes rounded-*, élévations — classées au flou seulement), donc plus de valeurs Vuetify à part. Charte : 4 niveaux d’ombre avec leurs usages, ombres « échelle » / « particulière », arrondis en variable comptés à leur valeur.
- Retour suivant : **ombres ramenées à 10** (--pm-shadow-sm/md/lg/strong, -up pour les barres du bas, -primary halo vert, --pm-ring contour fin, --pm-ring-focus sélection, -cqw et -cqw-float proportionnelles) : 110 valeurs de plus converties (contours seuls et intérieurs, halos colorés, ombres vers le haut, ombres cqw, contour + ombre → var(--pm-ring), var(--pm-shadow-…)) ; restent 8 effets voulus (spots qui assombrissent l’écran, tranches pleines du livre, prolongements). **Tailles de texte internes de Vuetify** sur l’échelle au build (font-size, --v-btn-size, --v-chip-size entre 10,5 et 40 px ; sélecteurs d’icônes, avatars, jauges, horloges et boutons ronds à icône laissés). **Synthèse de la charte** : chaque carte montre le nombre de valeurs utilisées et la cible (ex. ombres 10 / 10, arrondis 7 / 7), les exceptions voulues sur une ligne à part (« + 8 effets voulus »), plus de compteur « à corriger ». 2 tailles d’icônes en px de LandingVisibilityShowcase passées sur l’échelle.
- Retour suivant : **couleurs, une seule source** : palette fixe de 46 couleurs (src/assets/styles/palette.ts : neutres, verts, bleus, chauds, rouges, violets), ajoutée aux thèmes clair et sombre avec les mêmes valeurs (les éléments fixes ne basculent pas en mode sombre). 1 252 couleurs du CSS (blocs style, .scss/.css, attributs style) et 229 du code / des attributs de template ramenées à la couleur la plus proche (écart perceptuel Lab, opacité gardée) : rgb(var(--v-theme-pmX)) / rgba(…, a), color="pmX", PALETTE.pmX, paletteRgba(…). Ombres de tokens.scss sur pmBlack. Restent en dur, chacune dans son fichier, les palettes de données (DATA_PALETTE_FILES : catégories des finances, types d’adresses, motifs et couleurs proposées des tranches, couleurs de marques des services, logo Google, drapeau). Charte : palette fixe par famille avec usages, couleurs en dur marquées « palette de données » ou « → pmX », synthèse couleurs utilisées / cible. Tests palette.spec.ts.
- Retour suivant : **opacités, une seule échelle** : 10 pas --pm-alpha-4/8/12/18/25/35/50/60/75/90 (tokens.scss, testés contre designTokens.ts OPACITY_STEPS), au lieu de 52 valeurs différentes. 1 317 opacités de l’appli converties (couleurs translucides rgba(var(--v-theme-X), a) dans le CSS, les attributs et le code ; propriétés opacity ; paletteRgba du code ramené sur l’échelle ; 0 et 1 gardés). Vuetify : variables d’opacité des deux thèmes sur l’échelle (texte, désactivé, survol, focus, sélection, bordures…) et, au build, ses opacity et --v-border/overlay/activated-opacity. Charte : section Opacités (aperçu noir et vert sur damier, usages, pas de l’échelle) et carte de synthèse opacités / cible 10.
- Retour suivant : **boutons, lot 1 : boutons icône** → composant PmIconBtn (components/ui-kit/form) : variantes plain (sans fond ; tone primary vert, light blanc sur fond sombre), glass (verre sombre sur photo), frost (verre clair flottant), solid (plein vert) ; tailles sm 30 / md 36 / lg 44 px ; label obligatoire (aria-label + infobulle), lien avec `to`. 59 <button> faits main (fermer, flèches, actions sur couverture, barres de sélection, éditeur photo…) et 63 v-btn icon convertis (variante et taille déduites du CSS / des props ; le CSS d’origine ne garde que le positionnement ; libellé déduit de l’icône pour 26 boutons qui n’en avaient pas). Laissés : cases à cocher, pastilles de couleur, choix d’icône, boutons de moins de 26 px, v-btn rouges / tonal / flottants à taille numérique / activateurs de menu / avec chargement. Charte : PmIconBtn compté et montré dans toutes ses variantes.
- Retour suivant : charte, nouvelle section **« Boutons cibles »** (aperçu, rien de remplacé dans l’appli) : les 8 styles visés — actions en rectangle arrondi 8 px (plein, contour, texte, danger ; 32 / 40 / 48 px, avec icône, désactivé), choix en pastille pilule (active pleine verte, petite taille pour les tags), icônes rondes PmIconBtn (plein vert, blanc, icône seule, icône seule verte ; le verre sombre disparaîtrait au profit du blanc) — et 6 scènes : pied de fenêtre, confirmation de suppression, carte photo, barre de sélection sombre, filtres + boutons flottants, carte de liste.
- Retour suivant : **boutons, une seule source** (cf. section « Boutons cibles » de la charte) : PmBtn (actions, rectangle arrondi 8 px : plein, contour, texte, danger ; 32 / 40 / 48 px ; icône, chargement, lien), PmChip (choix en pilule, active pleine verte) et PmIconBtn (rond : icône seule, blanc, plein vert ; le verre sombre est retiré au profit du blanc ; ajout de la taille xl 52 px pour les boutons flottants, de la teinte danger et du chargement). Convertis : 284 boutons texte (BaseBtnPrimary, BaseBtnSecondary/Tertiary/Link, v-btn texte ; variantes Vuetify ramenées : flat/elevated → plein, outlined/tonal → contour, text/plain → texte, color error → danger), 22 pastilles faites main (filtres du fil, sections de /bienvenue, tris des listes, étapes, bascules de vue et de prix, modes de note, auteurs…), 15 v-btn icon de plus (boutons flottants 52 px, menus, suppressions rouges, visionneuse) et une dizaine de cas à la main (fermer des fenêtres, menu déroulant, budget et actions du plan de voyage, envoi de commentaire, vitrine). Restent volontairement : liens de la barre de navigation PC (BaseMenuLink, AppTabMenu) et barre du bas mobile, groupes v-btn-toggle, bouton d’album à la couleur de sa tranche, bandeau de tags défilant, pastilles de l’éditeur photo. Synthèse : styles de boutons utilisés / cible 8.
- Retour suivant : section « Boutons cibles » retirée de la charte (aperçu devenu inutile, les composants PmBtn / PmChip / PmIconBtn sont en place).
- Retour suivant : **tailles d’icônes sur une échelle de 8** (12, 14, 16, 18, 20, 24, 32, 48 px, au lieu de 27 tailles) : 183 icônes ramenées à la taille la plus proche (égalité vers le haut dans un bouton, vers le bas ailleurs ; small → 16, large → 32), icônes internes de PmIconBtn (16 / 20 / 24 / 24) alignées ; grandes illustrations (> 48 px) laissées et marquées « voulu » dans la charte ; synthèse : tailles utilisées / cible 8.
- Retour suivant : **points de rupture alignés sur Vuetify, une seule source** : BREAKPOINTS (designTokens.ts) = mobile 560, PC 1024, grand écran 1280, utilisés par les seuils de Vuetify (plugins/vuetify.ts). 81 @media de 55 fichiers ramenés (600 / 700 / 768 → 559, 900 / 960 / 1100 → 1023 / 1024, 1200 / 1400 → 1279, min 601 / 760 → 560) ; JS : smAndDown (notes et colonnes de l’album) et mdAndUp (éditeur photo) remplacés par mobile ; petits téléphones (≤ 520 px) gardés. Fini l’écran hybride entre 560 et 700 px (sidebar PC + contenu en version mobile). Test : aucun @media hors échelle. Charte : section Écrans et synthèse sur les 3 seuils.
- Retour suivant : **navigation PC en une seule colonne à gauche** (AppMainSidebar.vue) à la place de la barre du haut et des sidebars par rubrique (AppNavDesktop, AppProfileSidebar, AppSectionSidebar, AppExploreSidebar et useNavSection supprimés). En haut, collés : logo + bouton de réduction, son profil (avatar, nom, @pseudo → son profil ; plus de badges) et les notifications. Au milieu, qui défile : toutes les sous-pages sous le titre de leur rubrique, dans l’ordre Photos (Bibliothèque, Toutes mes photos, Mon globe), Adresses (Mes adresses), Explorer (Fil, Défi du jour + NEW, Photos et Adresses de la communauté, Recherche par thème, Utilisateurs), Planifier un voyage (Mes plans), Profil (Mon profil, Statistiques, Réglages, Aide, Administration pour les admins) ; sur le profil de quelqu’un d’autre, « Profil de @x » et ses pages en premier. En bas, collés : stockage en version compacte (une ligne + jauge fine + « Passer premium »), thème, déconnexion. Réductible en colonne d’icônes. Contenu sur toute la hauteur (plus de 64 px réservés) : carte des adresses, globe, Défi, album, plan de voyage ajustés.
- Retour suivant : sidebar PC sans bouton de thème ni de déconnexion (bas de la colonne : stockage seul). Thème sur PC : Paramètres › Paramètres du compte, nouvelle carte « Affichage » ; déconnexion : dans la liste des Paramètres.
- Retour suivant : Réglages, Aide et Administration sortis de la rubrique Profil de la sidebar PC, dans une nouvelle rubrique « Paramètres » tout en bas (Profil : Mon profil, Statistiques).
- Retour suivant : titres des rubriques de la sidebar PC en noir (couleur du texte), centrés au milieu d’un trait horizontal.
- Retour suivant : sidebar PC — sous-pages en majuscules, « Toutes mes photos » → « Mes photos », « Mes plans de voyage » → « Mes plans », rubrique Profil en premier (au-dessus de Photos).
- Retour suivant : sidebar PC — sous-pages en casse normale (titres de rubrique toujours en majuscules), jauge de stockage plus épaisse (10 px), pastille « Passer premium » / « Premium actif » remise sous la jauge.
- Retour suivant : sidebar PC — mode réduit aux icônes régulièrement espacées (libellés masqués, 40 px par entrée) et un peu plus large (84 px) ; entrée « Mode sombre » / « Mode clair » dans la rubrique Paramètres (bascule du thème).
- Retour suivant : titres des rubriques de la sidebar PC « Mon profil », « Mes photos », « Mes adresses ».
- Retour suivant : barre de défilement de la sidebar PC fine (6 px), sans flèches ni fond, invisible au repos et visible au survol ; fondu en haut et en bas de la liste pour signaler la suite.
- Retour suivant : recherche par thème — grille de 5 colonnes sur grand écran (≥ 1280 px), 4 puis 3 en réduisant la fenêtre (1024 / 560 px), 2 sur mobile, pour les résultats comme pour le tirage au hasard ; au survol d’une photo (PC) : avatar + nom du propriétaire en bas à gauche (→ son profil), like en haut à droite (état chargé au premier survol), téléchargement en bas à droite.
- Retour suivant : visualiseur photo PC « découverte » (piste 3, inspiré Unsplash / Lummi) pour les photos des autres — fil, recherche par thème, vitrine et albums d'un autre utilisateur (PhotoDiscoverView.vue, prop `discover` de ModalOpenPhoto). Bandeau collé en haut : propriétaire (→ profil) + Suivre / Abonné, like avec compteur, partager, Télécharger, « Plus » (signaler…). Photo en grand (clic = taille réelle), flèches sur les côtés de l'écran, infos (titre, date, appareil, « Voir l'album », tags cliquables → recherche par thème `?tags=`), carte, commentaires, puis « Photos similaires » (premier de ses tags qui en donne assez, sinon tirage au hasard) en mosaïque ; clic sur le fond / Échap = fermer. Ses propres photos et les albums partagés gardent le visualiseur de gestion ; mobile inchangé.
- Retour suivant : vues et téléchargements par photo. Colonnes `photos.view_count` / `download_count` + table `photo_views` (une vue par personne et par jour, jamais le propriétaire), créées au démarrage du serveur (initDb). Route `POST /api/photos/:id/views` (enregistre la vue, renvoie les 2 compteurs) ; téléchargement compté dans `download-link` (hors propriétaire). Affichés dans le visualiseur découverte (ligne d'infos) et dans le panneau de détails PhotoInfo (PC et mobile).
- Retour suivant : photos similaires du visualiseur découverte classées par nombre de tags en commun (pas un seul tag). Route `GET /api/photos/:id/similar?limit=` (feed.ts › getSimilar) : photos publiques ayant au moins un tag de la photo, triées par tags partagés puis mise à la une récente, sans la photo elle-même ; 404 si la photo de départ n'est pas visible. Moins de 4 résultats : tirage au hasard (« À découvrir aussi »).
- Retour suivant : visualiseur découverte — fond gris (on-surface 8 %) sur toute la largeur de la carte, à la hauteur de la photo, photo centrée sans arrondi.
- Retour suivant : visualiseur découverte — retrait de la position dans la série (« 11 / 30 »), jugée ambiguë ; non remplacée.
- Retour suivant : visualiseur découverte — « Voir l'album » déplacé dans le bandeau du haut, en lien sous le nom du propriétaire (« dans l'album « … » › », ou « Voir l'album » sans titre connu) ; nom et @pseudo sur une ligne. Plus de bouton dans le bloc d'infos.
- Retour suivant : visualiseur découverte — lien de l'album déplacé sous le titre de la photo ; le bandeau du haut ne garde que propriétaire + Suivre.
- Retour suivant : visualiseur découverte — après un téléchargement, les compteurs sont relus sur le serveur (plus de +1 local, qui pouvait s'afficher sur ses propres photos).
- Retour suivant : visualiseur découverte — « Photos similaires » seulement depuis la recherche par thème (/explorer?tab=theme), pas depuis le fil, un profil ou un album.
- Retour suivant : commentaires repris (CommentThread.vue, partout : fil, album, panneau de détails, visualiseur découverte) — titre « Commentaires » + pastille du nombre ; chaque commentaire en bulle grise (nom → profil, date relative « il y a 3 h », date complète au survol), texte avec retours à la ligne et lignes vides conservés (white-space: pre-wrap) ; Modifier / Supprimer en petits liens sous la bulle (+ « modifié ») ; modification dans la bulle (Ctrl/⌘+Entrée enregistre, Échap annule) ; saisie dans un champ arrondi qui grandit avec le texte, bouton d'envoi rond dedans, Entrée = nouvelle ligne, Ctrl/⌘+Entrée = envoyer, compteur de caractères à l'approche des 500.
- Retour suivant : visualiseur découverte — la carte prend la moitié de la largeur du bloc d'infos (deux colonnes égales au lieu de 360 / 280 px fixes), hauteur 280 px.
- Retour suivant : page d'un album — PC : 24 px d'air au-dessus de la couverture ; onglets « Toutes les photos » / « Notes » sortis du bandeau like/commentaires dans leur propre carte, collée en haut au défilement (top 16 px, comme la barre d'actions). PC et mobile : filtre par auteur (album partagé) refait en pastilles PmChip avec avatar rond à gauche (avatar cerclé de blanc sur la pastille active).
- Retour suivant : carte de la communauté (/explorer?tab=communityGlobe) — clic sur une pile = zoom sur sa zone (markercluster zoomToBounds) tant que le zoom est < 15 ; le bandeau des photos de la pile ne s'ouvre qu'à partir du zoom 15 (et ≤ 50 photos), ou si la pile ne peut plus se séparer (photos au même endroit, zoom maximal). Photos ouvertes dans le visualiseur découverte (ModalOpenPhoto discover → PhotoDiscoverView) au lieu de ModalOpenPhotoGlobe ; depuis une pile, précédent / suivant parcourent la pile et une bande « N photos ici » (vignettes 64 px, la photo affichée encadrée en vert) s'affiche sous la photo (prop placeStrip).
- Retour suivant : visualiseur découverte — lien de l'album sous le titre remplacé par une pastille PmChip active (fond primary) « Voir l'album « … » › » avec icône, titre long tronqué.
- Retour suivant : globe d'un profil (/globe, PhotoGlobeCesium) — photos ouvertes dans le visualiseur découverte (ModalOpenPhoto discover + readOnly), pour ses propres photos comme pour celles d'un autre (page de consultation, aucune action de gestion) ; pile = précédent / suivant + bande « N photos ici ». ModalOpenPhotoGlobe supprimé (plus utilisé).
- Retour suivant : visualiseur de gestion PC (ses propres photos : albums, Toutes mes photos, vitrine…) remplacé par le visualiseur découverte (PhotoDiscoverView), l'ancien (barre d'actions à gauche, PhotoInfo à droite) n'étant plus gardé que pour la simple visionneuse hidePhotoInfo (aide, défi). Pour ses photos : Modifier et Retoucher en boutons dans le bandeau ; tags avec pastille « Ajouter des tags » / « Modifier » à la suite ; visibilité rappelée dans la ligne d'infos (clic = changer) ; profil, couverture, vitrine, couverture d'album, déplacer dans « Plus », Supprimer en dernier sous un séparateur. Mobile inchangé.

## Tags des photos repris (ajout, modification, lot, page « Mes tags »)

Inspiré de Lightroom / Flickr (saisie sur place, suggestions en un clic, tags en lot, gestion des tags) ; PC et mobile.

- **Saisie** (`components/app/tags/TagInput.vue`, remplace le `v-combobox`) : pastilles dans le champ, validation par Entrée, virgule ou bouton « + » (mobile), Retour arrière retire la dernière, compteur « 3 / 10 ». Autocomplétion dans le flux de la page (pas de menu flottant : rien de coupé dans la feuille mobile) avec le nombre de photos de chaque tag. Quasi-doublon (accents, pluriel, tirets : « plages » / « plage ») : « « plage » existe déjà » → Utiliser / Garder. Tag tapé puis champ quitté : validé, pas perdu.
- **Suggestions en un clic** (`TagSuggestionGroups.vue`, `useTagSuggestions.ts`) : « Pour cette photo » (thèmes de l'album convertis en mots — `constants/themeTags.ts` —, tags de ses autres photos de l'album, pays et lieux de l'album), « Vos tags », « Populaires » (photos publiques seulement). Route `GET /api/photos/me/tag-suggestions?ids=`.
- **Sur place, enregistrement automatique** (`PhotoTagsField.vue`) dans les détails d'une photo : visualiseur PC (PhotoDiscoverView) et feuille du bas mobile (PhotoInfo). Tags cliquables → recherche par thème ; ses photos : « Ajouter des tags » / « Modifier » ouvre la saisie, enregistrée 0,5 s après chaque changement (« Enregistré ✓ »), « Terminé » referme ; changer de photo enregistre la précédente. Mobile : l'action « Tags » du menu « Plus » ouvre la feuille des détails avec la saisie prête. Vitrine : la fenêtre « Afficher sur mon profil » garde un bouton (au moins un tag requis), avec la même saisie et les mêmes suggestions ; une photo de la vitrine ne peut pas perdre son dernier tag.
- **En lot** (`ModalPhotoTagsBulk.vue`) depuis la sélection de « Toutes mes photos » et d'un album (nouvelle icône tags) : tags à ajouter (gardant les existants) + tags déjà présents (avec « 12/24 ») à retirer d'un appui. Route `POST /api/photos/me/tags/bulk` : ses propres photos seulement ; une photo qui dépasserait 10 tags ou une photo de la vitrine sans plus aucun tag est laissée telle quelle (comptées dans le message). Barres de sélection mobiles en boutons de 36 px (une icône de plus).
- **Après un ajout de photos** : sur la page de l'album, bandeau « N de vos photos n'ont pas de tag — leur ajouter « plage », « voyage » ? » (thèmes de l'album) → Ajouter / Choisir les tags ; refermé, il ne revient que si d'autres photos sans tag arrivent (localStorage par album).
- **Filtre par tag dans « Toutes mes photos »** : rangée de pastilles qui défile (Toutes, Sans tag N, 20 tags les plus utilisés avec leur nombre, « Mes tags »), dans l'adresse (`?tag=plage`, `?untagged=1`) ; `GET /api/photos/me/index` accepte ces filtres. Le bouton « Taguer mes photos » d'Explorer ouvre directement les photos sans tag.
- **Page « Mes tags »** (`/u/:username/tags`, MyTagsPage.vue) : tous ses tags avec leur nombre de photos, recherche, tri (plus utilisés / A → Z) ; toucher un tag → ses photos ; renommer (fusion s'il existe déjà, `PUT /api/photos/me/tags/rename`) ; retirer de toutes ses photos (`DELETE /api/photos/me/tags?tag=`, gardé sur les photos de la vitrine dont c'est le seul tag) ; « Doublons possibles » à fusionner en un appui ; lien vers ses photos sans tag. Confirmations dans la ligne (pas de fenêtre).
- Backend : `lib/photoTags.ts` (règles, testées) + `routes/photoTags.ts` (testées) ; `GET /api/photos/me/tags` (tags + nombre de photos sans tag).
- **Écarté pour l’instant** (décision du 2026-11-06, plus-value incertaine) : suggestions de tags par IA (analyse de l’image). Piste gardée pour plus tard : Claude Haiku 5.5, ~0,20 $ pour 1 000 photos, réservé au premium (bouton qui renvoie vers la page premium en offre gratuite).

## Reconnaissance des personnes sur ses photos (codée le 2026-11-06)

Comme l'app galerie du téléphone : les visages de ses photos sont repérés, on leur donne un nom, l'app reconnaît ensuite la personne sur les autres photos, et « Mes photos » se filtre par personne. **Strictement privé** : visages, noms et rapprochements ne sont visibles que par le propriétaire des photos (jamais dans un album partagé, le fil, le profil public ni une autre route), et jamais comparés aux visages d'un autre compte.

- **Activation** (désactivée par défaut, `users.faces_enabled`) : encart « Retrouve tes proches sur tes photos » en haut de « Mes photos » (Activer / Plus tard), ou page « Personnes ». **Désactiver efface tout** (visages, personnes, analyses) ; suppression du compte aussi.
- **Analyse dans le navigateur** (rien ne part vers un service tiers) : bibliothèque `@vladmandic/human` (MIT) dans un Web Worker (`composables/faces/face.worker.ts`, ~1,6 Mo chargé seulement quand une analyse tourne) ; modèles blazeface + facemesh + faceres servis par le site (`public/models/faces`, ~9 Mo, mis en cache). Image analysée : `photos.url`, lue directement sur R2 (règle CORS GET du bucket) ; si R2 la refuse, relayée par le serveur (`GET /api/faces/image/:photoId`, ses photos seulement) ; réduite à 1600 px ; visages de moins de 40 px ignorés. Pour chaque visage : cadre, empreinte (1024 nombres) et vignette JPEG 96 px.
- **En arrière-plan** (`stores/faceScanStore.ts`) : photos jamais analysées ou retouchées depuis (`photos.faces_scan_src` ≠ `url`), plus récentes d'abord, par lots de 5 ; pause quand l'onglet est caché ; photo ouverte dans le visualiseur traitée en priorité ; nouvelles photos analysées 3 s après la fin de l'envoi. PC : toute la photothèque démarre seule sur « Mes photos ». Téléphone : seule si ≤ 30 photos restent, sinon bouton « Analyser » (batterie). Barre d'avancement + Pause / Analyser.
- **Rapprochements côté serveur** (`lib/faces.ts`, testé) : empreintes compressées (1 octet par nombre, ~1 Ko/visage) ; ressemblance = distance euclidienne normalisée de la bibliothèque. Références = 60 derniers visages confirmés par personne. Seuils mesurés sur 39 visages de 8 personnes (aucune erreur) : ≥ 0,50 et 0,08 d'avance sur la 2e personne → **reconnu automatiquement** (compte dans la recherche, corrigeable) ; ≥ 0,38 → **proposé** (« Guillaume ? ») ; sinon « Qui est-ce ? ». Confirmer un visage relance la comparaison de tous ses visages non confirmés avec cette personne (« 12 autres visages reconnus ou à confirmer »). « Non » écarte la personne pour ce visage pour de bon. Après une retouche, un visage au même endroit garde la personne confirmée.
- **Sous la photo** (`components/app/faces/PhotoFaces.vue`) : PC, visualiseur découverte de ses photos, entre la photo et les infos ; mobile, en haut de la feuille des détails (glisser vers le haut). Rond du visage + nom, « Guillaume ? » avec ✓ / ✗, ou « Qui est-ce ? ». Un appui → `ModalFacePerson.vue` : personnes existantes (recherche sans accents), « Ajouter « … » », Retirer le nom, Ignorer ce visage. Fonctionne depuis « Mes photos » comme depuis un album (ses propres photos seulement).
- **« Mes photos »** (`MyPhotosPeople.vue`) : recherche « Rechercher une personne » (autocomplétion avec avatars), rangée des 30 personnes les plus présentes (appui = filtre, 2e appui = retirer), lien « Personnes » avec le nombre de visages à traiter. Filtre `?person=12`, combinable avec un tag (`GET /api/photos/me/index?person=`).
- **Page « Personnes »** (`/u/:username/personnes`, MyPeoplePage.vue) : avancement ; propositions groupées par personne (✓ / ✗, « Tout confirmer ») ; « Qui est-ce ? » : sélectionner plusieurs visages d'une même personne puis « Nommer » (ou « Ignorer ») ; « Mes personnes » (appui → ses photos ; Renommer, fusion si le nom existe ; Revoir ses visages, un appui retire un visage qui n'est pas elle ; Supprimer) ; « Désactiver et effacer les données ».
- Tables : `face_people` (nom unique par compte, sans casse), `photo_faces` (cadre 0..1, empreinte BYTEA, vignette BYTEA, `status` unknown / suggested / auto / confirmed / ignored, `similarity`, `rejected_person_ids`), colonnes `users.faces_enabled` et `photos.faces_scan_src` — créées au démarrage (initDb). Routes `routes/faces.ts` (`/api/faces/...`), toutes limitées au compte connecté.
- **Limites connues** : profils, lunettes de soleil, visages flous ou très petits moins bien reconnus ; enfants qui grandissent. Navigateur sans WebGL dans un worker (rare) : message « ce navigateur ne permet pas d'analyser les visages ». Seuils à réajuster si trop de propositions fausses ou pas assez de reconnaissances automatiques. Pas de regroupement automatique des visages inconnus (le téléphone en fait un) : piste pour plus tard.
- Retour suivant (test visuel sur Test1, 2026-11-06) : 34 photos analysées, 2 visages trouvés ; nommer « Guillaume » sur une photo a proposé « Guillaume ? » sur l'autre (ressemblance 0,49), confirmé, recherche « Gui » → ses 2 photos. Règle CORS du bucket R2 absente jusque-là (posée par l'utilisateur le 2026-11-06) : repli par le serveur ajouté. Fenêtre « Qui est-ce ? » élargie (440 px).
- Retour suivant : activation aussi depuis Paramètres › Paramètres du compte (/parametres?section=account), carte « Confidentialité » : interrupteur « Reconnaissance des personnes » (activer : analyse lancée — 30 photos max sur téléphone ; désactiver : confirmation, puis tout est effacé) et lien « Gérer mes personnes » (nombre de personnes, photos analysées) quand c'est activé. Utile après « Plus tard » sur l'encart de « Mes photos ».
- Retour suivant : une personne qui n'a plus aucun visage (photo ou album supprimé, seul visage corrigé) est supprimée automatiquement, comme dans la galerie du téléphone — nettoyage à la lecture de la liste des personnes et du statut (routes/faces.ts › deleteOrphanPeople), pour couvrir toutes les façons de supprimer une photo. Centre d'aide : nouveau sujet « Retrouver les personnes sur ses photos » (slug reconnaissance-personnes, catégorie Photos, icône mdiFaceRecognition ajoutée à helpIcons.ts), ajouté une seule fois au démarrage du serveur (clé settings help_seed_faces_v1) : activer, nommer, rechercher, page Personnes, confidentialité, limites.
- Retour suivant : page « Personnes » — ordre des groupes de propositions figé pendant la visite (les plus fournis d'abord au 1er affichage, puis chaque personne garde sa place, une nouvelle se met à la fin) : confirmer / refuser un visage de « Lucas ? » ne fait plus passer « Antonin ? » devant, sous la souris.
- Retour suivant : page « Personnes » — groupes de propositions (« Lucas ? » ✓ / ✗) et sélection multiple des inconnus remplacés par une seule liste « À identifier » : tous les visages pas encore confirmés (inconnus + propositions, `GET /api/faces/review?status=todo`, photos les plus récentes d'abord, visages de gauche à droite), un champ nom sous chacun (autocomplétion de ses personnes, pré-rempli en italique pointillé quand l'app propose quelqu'un). Entrée ou ✓ = enregistrer (personne existante du même nom sans casse ni accents, sinon nouvelle) et le curseur passe au visage suivant ; champ vide + Entrée = passer ; icône œil barré = ignorer. Un visage enregistré disparaît, les autres gardent leur place (relecture en arrière-plan qui met à jour les propositions des champs non touchés et ajoute les nouveaux visages à la fin).
- Retour suivant : en-tête de « Toutes mes photos » (MyPhotosHero.vue) — la pile de tirages montre les 4 photos fixes de la page Premium (assets/images/premium, 3 sur mobile) pour tous les comptes, au lieu de ses photos les plus récentes ; plus de tirages vides pour un compte sans photo.
- Retour suivant : « Toutes mes photos » épurée — plus de recherche de personnes ni de pastilles de tags au-dessus des photos, seulement les filtres actifs (« Filtré par » Martin ✕ / #plage ✕, « Tout effacer », MyPhotosActiveFilters.vue). Bouton flottant loupe (fond primary, gabarit de ScrollToTopButton, 2e étage au-dessus de lui, pastille dorée = nombre de filtres actifs, MyPhotosSearchFab.vue) qui ouvre la recherche `/u/:username/photos/recherche` (MyPhotosSearchPage.vue) : bandeau vert de la photothèque avec « Qui, quoi ? » et un grand champ arrondi (focus auto sur PC), filtres en cours ; Personnes (grille d'avatars ronds qui se soulèvent au survol, nom + nombre de photos, « Gérer », cartes « N visages à identifier » et avancement de l'analyse ; présentation + Activer si la reconnaissance est désactivée) ; Tags (nuage de pastilles en 3 tailles selon l'usage, « Sans tag » en pointillés, « Gérer »). Filtrage au fil de la frappe sans casse ni accents, partie trouvée soulignée ; Entrée = 1er résultat. Un appui renvoie sur la grille filtrée (recherche remplacée dans l'historique), personne et tag se combinent, 2e appui retire le filtre. L'encart d'activation et l'analyse automatique (PC, ou ≤ 30 photos sur téléphone) passent de MyPhotosPeople.vue (supprimé, comme MyPhotosTagFilter.vue) à MyPhotosPage.vue / la recherche.
- Retour suivant : un filtre choisi (personne ou tag) = mode « résultats » sur « Toutes mes photos » : bandeau collé en haut au défilement (MyPhotosResultsBar.vue) avec ← (retour à la recherche, filtres en cours gardés), « Résultats de la recherche » et les pastilles des filtres (✕) ; le bouton loupe flottant n'est plus affiché dans ce mode. Page de recherche : personnes resserrées (avatars 72 px sur PC / 60 px sur mobile, colonnes de 84 px, quasi sans espacement).
- Retour suivant : page de recherche, mobile seulement (< 560 px) — personnes et tags chacun sur une seule ligne qui défile au doigt, jusqu'aux bords de l'écran, sans barre visible (accroche douce sur chaque élément). PC inchangé (grille de personnes, nuage de tags).
- Retour suivant : mode résultats — plus d'en-tête « Toutes mes photos », bandeau collé « ← Résultats de la recherche » seul (sans les filtres choisis), sur toute la largeur sur mobile aussi ; « Filtré par » n'est plus affiché nulle part (MyPhotosActiveFilters.vue supprimé, plus de pastille sur le bouton loupe). Comme les filtres ne sont plus visibles, la recherche ne retient qu'une option à la fois (une personne ou un tag) ; l'option en cours reste surlignée en revenant sur la recherche.
- Retour suivant : navigation de la recherche — la recherche est toujours `/u/:username/photos/recherche` vierge (une adresse avec paramètres y est ramenée, plus d'option surlignée) ; le ← du bandeau des résultats l'ouvre en remplaçant les résultats dans l'historique ; le ← de la recherche ramène sur `/u/:username/photos` non filtré (retour dans l'historique si c'est la page d'avant, sinon remplacement). L'historique reste « Mes photos → recherche ou résultats » : le retour du navigateur / du téléphone ramène toujours sur « Mes photos » non filtré.
- Retour suivant : historique « Mes photos → recherche → résultats » — choisir une option dans la recherche ajoute les résultats à l'historique (au lieu de remplacer la recherche) : le bouton précédent du téléphone revient des résultats à la recherche, puis de la recherche à « Mes photos ». Les ← de l'app font pareil (retour dans l'historique quand la page visée est la précédente, sinon remplacement), sans empiler de doublons.
- Retour suivant : bandeau des résultats — après « Résultats de la recherche », une pastille montre ce qui est recherché : la personne (son visage + son nom), le tag (icône tag + nom) ou « Sans tag » ; le nom se coupe (…) si la place manque (MyPhotosResultsBar.vue).
- Retour suivant : page /premium — pastille « Recommandé » retirée de l'en-tête de la colonne Premium du tableau de comparaison (PremiumPage.vue).

## Détail d'un album sur PC : grille justifiée (2026-11-06)

- Demande : la grille des photos de VoyageConsultPage.vue sur PC faisait « basique, pas pro » (3 colonnes en cascade, largeur fixe selon l'orientation qui laissait des vides, ombre sur chaque photo).
- Remplacée par une grille justifiée façon Google Photos / Flickr : rangées de même hauteur (240 / 290 / 340 px selon la largeur de la grille) qui remplissent toute la largeur, chaque photo à ses proportions (bornées entre 1:2 et 3:1), 8 px d'écart, coins de 8 px, pas d'ombre. L'ordre de l'album se lit de gauche à droite, rangée par rangée. La dernière rangée incomplète garde la hauteur visée, alignée à gauche.
- Calcul des rangées dans `composables/photos/justifiedLayout.ts` (fonction pure, testée) ; la largeur est ensuite répartie au pixel près par flexbox (flex-grow = proportions). Largeur de la grille suivie avec un ResizeObserver.
- Survol : léger zoom dans le cadre, voile dégradé et date / heure de prise de vue en bas à gauche (à côté de l'avatar de l'auteur dans un album partagé). Fondu à l'apparition de chaque photo ; les 24 premières sont chargées tout de suite, les suivantes au défilement.
- Inchangés : grille mobile, mode réorganisation (grille uniforme), sélection (case ronde en haut à gauche, photo rétrécie sur fond teinté), badges vidéo et visibilité.

## Onglet Notes d'un album : frise « carnet de voyage » (2026-11-06)

- Demande : améliorer l'affichage de l'onglet Notes (VoyageNotes.vue) — une grosse carte ombrée par jour, photos en vignettes carrées de 150 px sur une demi-colonne, note coincée à droite, encadré « Pas de note » partout.
- Frise verticale : un fil à gauche, une pastille par jour (numéro du jour ; jour du mois pour un album de plus d'un mois), plus de carte par jour. En-tête : « Jour 3 » en grand + date, puis une ligne discrète « 12 photos · 2 adresses ».
- Ordre : note(s) d'abord, en texte courant plus grand (largeur de lecture ~72 caractères, sans encadré), adresses liées, puis les photos du jour.
- Photos du jour (NoteDayPhotos.vue) : petite grille justifiée (rangées de ~150 px, même calcul que l'onglet Photos), limitée à 2 rangées ; la dernière vignette porte « +N » et ouvre la visionneuse sur toutes les photos du jour. Mobile : 3 colonnes de carrés, 6 photos max puis « +N ». Photos non datées : toutes affichées.
- Jours vides : plus d'encadré « Pas de note pour ce jour » (ni visiteur ni propriétaire) ; le propriétaire garde le bouton « Ajouter une note » / « Modifier » dans l'en-tête, et le clic sur la note ouvre toujours l'édition. Un jour sans note, photo ni adresse a une pastille en creux et un bloc resserré.
- Inchangés : édition sur place (note + adresses), notes des membres d'un album partagé, panneau d'adresse.

## Détail d'un album : barre de commande unique, PC et mobile (2026-11-06)

- Demande : la barre d'actions de l'album ne plaisait pas — actions éparpillées (Partager / Télécharger dans l'en-tête, carte like + commentaires, carte des onglets collée en haut, barre verticale fixe à droite de 9 boutons au même niveau qui réservait 128 px de marge ; sur mobile, bouton ⚙ flottant en éventail).
- Nouvelle barre unique AlbumCommandBar.vue, sous l'en-tête (et sous le bandeau d'album partagé) :
  - PC, collée en haut au défilement : onglets Photos (avec le nombre) / Notes en sélecteur segmenté · like, « N commentaires » · « Partager », action principale « + Ajouter » (membre : « Ajouter mes photos »), menu ⋯.
  - Mobile, simple rangée : like, commentaires · icônes Partager, + (plein vert), ⋯ qui ouvre un panneau du bas (libellés complets, groupés) ; les onglets restent dans le sélecteur du bas de l'écran.
  - Menu ⋯ groupé : « Album » (Modifier les infos, Membres / Partager avec des membres, Ajouter des notes tant qu'il n'y en a pas, Dupliquer, Télécharger les N photos (ZIP)) · « Ordre des photos » (3 tris, coche sur le choix en cours, + Réorganiser en ordre personnalisé) · suppressions à part, en rouge, en dernier.
  - Visiteur : seulement onglets, like, commentaires et Partager (connecté) ; barre masquée si elle n'a rien à montrer.
- Commentaires : dans un panneau (AlbumCommentsPanel.vue) — à droite sur PC (Échap / clic à côté pour fermer), panneau du bas sur mobile (retour du téléphone le ferme) — au lieu de s'insérer dans la page. Le lien de notification « voir les commentaires » ouvre ce panneau.
- Supprimés : barre verticale de droite (et sa marge), carte like / commentaires, carte des onglets, bouton ⚙ flottant (AlbumSettingsFab.vue), tri au-dessus de la grille sur mobile, boutons Partager / Télécharger de l'en-tête (PC et couverture mobile).
- Mode réorganisation : la barre laisse la place à la consigne « Glissez-déposez… » + Annuler / Valider l'ordre (inchangé).

## Profil en onglets, à la Instagram (2026-11-08)

> Dépassé le 2026-11-23 : plus d'onglets, cf. « Profil sans onglets, rubriques sur leurs pages ».

Décidé avec l'utilisateur : la page profil (`HomePage.vue`) passe des sections empilées (Albums préférés, Meilleures adresses, Vitrine, Statistiques) à des **onglets**. Même page et mêmes onglets sur son propre profil et sur celui d'un autre.

- **Au-dessus des onglets** (inchangé) : couverture, en-tête (photo, nom, abonnés / abonnements, Suivre), bio, centres d'intérêt, badges (mobile), carte « Compléter mon profil » (propriétaire).
- **Albums préférés en bulles** (`HomeFavoriteAlbums.vue` réécrit) : rangée de bulles rondes (couverture dans un anneau vert, titre dessous) juste au-dessus des onglets, façon « Stories à la une » — visibles quel que soit l'onglet. Visiteur : rangée masquée sans favori. Propriétaire : une bulle en pointillés en fin de rangée (« Albums préférés » / « Modifier », ou « Créer un album » sans album), qui ouvre `ModalPickFavoriteAlbums` (ajout, retrait, ordre). Toujours 3 au plus.
- **Onglets** (`HomeProfileTabs.vue`, `v-tabs`) : **Vitrine** (par défaut) · **Adresses** · **Albums** · **Globe** · **Statistiques**. Collés en haut de l'écran en défilant ; icônes seules sur mobile (marge à droite pour la pastille des notifications). Onglet dans l'URL : `/u/:username?onglet=adresses|albums|globe|stats` (rien pour la Vitrine) — lien partageable, bouton retour. Changer d'onglet ne remonte pas en haut de page (`scrollBehavior` du routeur) ; si les onglets étaient collés, le contenu repart juste sous eux. Contenu monté à la demande (`defineAsyncComponent`) : carte, globe et stats ne se chargent qu'à l'ouverture de leur onglet. Définitions partagées : `views/homePage/helpers/profileTabs.ts`.
  - **Vitrine** : `HomeFeaturedPhotos` (inchangé).
  - **Adresses** : les meilleures adresses en tête (`HomeTopAddresses`, désormais **une ligne qui défile**, cartes 220 px / 160 px mobile ; emplacements « + » chez soi, rien chez un autre sans top adresse), puis la carte de toutes les adresses (`AdressesPage` en mode `embedded` : cadre arrondi de hauteur fixe, sans filtres ni bouton « + » ; les meilleures adresses y ont déjà leur étoile).
  - **Albums** : `VoyagesListPage` en mode `embedded` (sans bandeau, filtres, recherche ni écran de chargement global ; filtres de la bibliothèque ignorés).
  - **Globe** : `PhotoGlobeCesium` en mode `embedded` (cadre arrondi de hauteur fixe, indicateur de chargement dans le cadre seulement). Sur tous les profils (demande explicite : « si on l'affiche pour son propre profil, je le veux sur le profil des autres aussi »). Le détail d'une photo y garde le contexte « globe » (`isGlobeRoute`, PhotoInfo / usePhotoActions).
  - **Statistiques** : `HomeStats` en mode `embedded` (chiffres clés sans l'avatar / titre, déjà dans l'en-tête). `HomeProfileNumbers.vue` (« Voyages en chiffres ») supprimé.
- **Navigation** : sur **son propre profil**, les pages de gestion restent dans le menu (Bibliothèque, Mes adresses, Mon globe, Statistiques) — on ne passe pas forcément par le profil ; les onglets sont une vue de lecture (+ outils du propriétaire déjà présents : bulles, emplacements des top adresses, Réorganiser la vitrine). Sur le **profil de quelqu'un d'autre**, on accède à tout par les onglets : /u/B/albums, /u/B/adresses, /u/B/globe, /u/B/stats **redirigent** vers l'onglet correspondant (`meta.otherProfileTab` + garde globale du routeur — liens partagés et notifications compris). La section « Profil de @B » de la sidebar PC et la barre d'onglets mobile (`AppProfileMobileTabs`) pointent vers ces onglets ; la barre mobile n'apparaît plus sur le profil lui-même (onglets dans la page), seulement sur un album de B.
- Au passage : `AdressesPage` retire son écouteur `TRIGGER_RELOAD_ADRESSES` en quittant la page (il s'accumulait, la page étant maintenant montée / démontée à chaque visite de l'onglet).
- À vérifier par l'utilisateur : rendu PC / mobile des cinq onglets, défilement de la page sous la carte et le globe sur mobile.
- Bug trouvé lors des tests (2026-11-08) : en arrivant sur le profil (PC), la Vitrine s'affichait mais l'onglet « Statistiques » apparaissait sélectionné. Cause : chaque `v-tab` avait un `:to`, et vue-router ignore la query pour dire si un lien est actif — les 5 liens (même page, seul `?onglet=` change) étaient tous « actifs », Vuetify retenait le dernier. Corrigé : plus de `:to`, onglet actif = `?onglet=` seul, navigation au clic (`HomeProfileTabs.vue`).
- Retour utilisateur (2026-11-08) : la rubrique « Profil de @B » de la sidebar PC est supprimée — sur le profil de quelqu'un d'autre, tout passe par ses onglets. (La barre d'onglets mobile reste sur un album de B pour revenir à ses onglets.)
- Retour utilisateur (2026-11-08) : la barre d'onglets mobile du profil d'un autre (`AppProfileMobileTabs.vue`, au-dessus du bottom nav sur ses albums) est supprimée aussi, avec tout ce qui réservait sa hauteur (`useShowProfileMobileTabsBar`, `useMobileProfileTabsOffset` : layout, carte, globe, onglets Photos / Notes d'un album, bandeau d'installation). Plus aucune navigation propre au profil d'un autre en dehors de ses onglets ; `useProfileNavItems` ne sert plus qu'à ses propres pages (panneaux du bottom nav).
- Retour utilisateur (2026-11-08) : style de l'onglet sélectionné (trait vert Vuetify) pas apprécié, PC comme mobile. Choix parmi 4 propositions : **pastille pleine**. Les onglets deviennent des `PmChip` (charte : pastilles pour les onglets) — onglet ouvert = pastille verte pleine, texte / icône blancs ; autres = pastilles claires. PC : centrées, icône + libellé ; mobile : icônes seules, les 5 se partagent la largeur. Toujours collés en haut en défilant (`HomeProfileTabs.vue`, plus de `v-tabs`).
- Retour utilisateur (2026-11-08) : **albums préférés supprimés** (« ça s'y prête mal »). Front : bulles (`HomeFavoriteAlbums.vue`), choix (`ModalPickFavoriteAlbums.vue`), `helpers/favoriteAlbums.ts`, `usersService.setFavoriteAlbums`, `IVoyage.favoriteOrder`, chargement des albums dans `HomePage.vue` ; /bienvenue : bloc « Albums préférés » du profil d'exemple (`LandingProfileShowcase.vue`) et mention dans le texte « Votre histoire ». Back : route PUT /api/users/me/favorite-albums (`setFavoriteAlbums`, `MAX_FAVORITE_ALBUMS`), `favoriteOrder` dans la liste des albums, création de la colonne au démarrage, test `users.favoriteAlbums.test.ts` ; l'évolution en cours non publiée (table `user_favorite_albums`, albums partagés épinglables) est abandonnée. La colonne `voyages.favorite_order` reste en base (plus lue ni écrite) — à supprimer à la main si souhaité.

## Bibliothèque d'albums en étagères (2026-11-09)

Décidé avec l'utilisateur sur maquette : la liste des albums (`VoyagesListPage.vue`, /u/:username/albums et onglet Albums du profil) n'est plus une grille de cartes par année mais une **bibliothèque configurable**. Albums **posés de face** (pas en tranche).

- **PC** (`LibraryShelves.vue`) : meuble en bois, **étages** de **sections** séparées par des **cloisons** ; une section qui déborde passe à la ligne sur une nouvelle planche. Les planches passent devant les cloisons. **Étiquette** (« 2026 », « Animaux »…) vissée sur la dernière planche de la section, avec le nombre d'albums. Carte : `LibraryAlbumCard.vue` (voir plus bas) ; au survol, l'album se soulève de la planche.
- **Écran étroit** (< 560 px, container query — onglet du profil compris) : plus de meuble ni d'étages ; chaque section est une **rangée défilante** posée sur une planche, l'étiquette **centrée sur l'écran au milieu de la planche**.
- **Rangement** : un document JSON par utilisateur, `users.library_layout` (étages → sections : id, étiquette, ids d'albums). `GET /api/users/:username/library`, `PUT /api/users/me/library` (`routes/library.ts`, validation `sanitizeLibraryLayout`, `null` = défaut). Sans rangement : **une section par année, deux par étage** (`defaultLibraryLayout`, `helpers/LibraryLayout.helper.ts`). Album absent du rangement (nouvel album) : section **« Non rangés »** (« Autres albums » côté visiteur) ; album supprimé : ignoré.
- **Visiteur** : même rangement ; le serveur retire les albums qu'il ne peut pas voir (privés, abonnés s'il ne suit pas) et les sections devenues vides (leur étiquette ne fuite pas).
- **Recherche / filtres** : les albums qui ne correspondent pas sont **grisés**, l'étagère garde sa forme ; bandeau « Aucun album ne correspond » + « Effacer les filtres » si aucun.
- **Mode « Ranger »** (propriétaire, **PC seulement**, bouton dans le bandeau) : glisser-déposer des albums entre sections (vuedraggable), poignée pour déplacer une section (y compris vers un autre étage), ajouter une cloison à droite / une section / un étage, retirer une section ou un étage (albums → « Non rangés »), renommer les étiquettes, « Ranger par année ». Brouillon enregistré d'un coup (« Enregistrer » / « Annuler »).
- **Rangement rapide** (téléphone comme PC) : **« Déplacer vers une section »** dans la barre de sélection (appui long / case) → `ModalMoveToSection.vue`, ajout en fin de section, enregistré tout de suite.
- Au passage : appui long de sélection extrait de `VoyageCard.vue` dans `composables/utils/useLongPressSelect.ts` (partagé avec la carte compacte) ; couleurs du bois ajoutées à la palette (famille « Bois » : `pmWoodLight`, `pmWood`, `pmWoodDark`, `pmWoodDeep`).
- Retour utilisateur (2026-11-09) : garder les **designs d'album** (livres, polaroïd, carte postale, carnet, magazine). `LibraryAlbumCard` affiche donc la vraie carte (`VoyageCard`, nouvelle prop `compact` : livre réduit à la couverture, au titre, aux dates et au nombre de photos, la carte entière ouvre l'album ; les autres designs sont inchangés), dessinée à sa taille naturelle (230 × 334) puis réduite par `zoom` (0,77 sur PC, 0,62 sur écran étroit) et posée en bas d'un emplacement de hauteur fixe. Animations, case de sélection, personnalisation de la tranche et animation d'ouverture viennent avec.
- Bug trouvé lors des tests (2026-11-09) : en mode « Ranger », un album glissé vers une autre section y revenait. Cause : `LibraryAlbumCard.vue` commençait par un commentaire avant sa racine — en dev, Vue en fait un fragment et vuedraggable plantait au dépôt (« reading 'element' »). Commentaire déplacé dans la racine ; glisser-déposer vérifié dans un navigateur sans interface.
- Retour utilisateur (2026-11-09) : distinguer les deux séparations horizontales. Entre deux lignes d'un même étage : **planche fine** (8 px). Entre deux étages : **planche épaisse** (22 px, toute la largeur, devant les cloisons) avec moulure, une **rosace** à chaque bout et des **consoles** sculptées sous les deux coins (masque SVG, couleurs de la palette « Bois ») ; mêmes consoles **en haut, dans les coins du meuble**. **Espace** ajouté en haut de chaque étage (24 px) pour que l'étiquette de l'étage du dessus ne touche plus les livres. Consoles masquées en mode « Ranger » et sur écran étroit.
- Bug trouvé lors des tests (2026-11-09) : avec plusieurs sections sur un étage, une petite section n'avait la place que d'une carte par ligne (largeur répartie au prorata du nombre d'albums). Désormais une section part de la largeur de tous ses albums sur une ligne et rétrécit si besoin, sans descendre sous **deux cartes** — sauf si l'étage est trop étroit pour tout le monde, où chaque section garde au moins sa part égale de l'étage.
- Retour utilisateur (2026-11-09) : **plus de sections dans un étage** — « une étagère c'est sur toute sa longueur, point ». Un étage = une étiquette + ses albums, sans cloison. Document simplifié : `{ shelves: [{ id, label, albums }] }` ; l'ancien format (étages → sections) est converti à la lecture, chaque section devenant un étage (`sanitizeLibraryLayout`). Rangement par défaut : **un étage par année**. Mode « Ranger » : poignée pour déplacer un étage, « + » pour ajouter un étage en dessous, corbeille pour le retirer, « Ajouter un étage » en bas. « Déplacer vers un étage » (`ModalMoveToShelf.vue`, ex-`ModalMoveToSection`). Les points ci-dessus qui parlent de sections et de cloisons sont dépassés.
- Retour utilisateur (2026-11-09) : albums **plus grands**, quitte à en avoir moins par ligne. `zoom` passé à **1 sur PC** (cartes à leur taille naturelle, 230 px de large) et **0,72 sur écran étroit** (≈ 166 px).
- Retour utilisateur (2026-11-09) : la version compacte faisait perdre des infos — « se rapprocher un max des designs précédents ». **Mode `compact` de `VoyageCard` supprimé** : l'étagère affiche la carte de l'ancienne grille telle quelle (360 px, 420 px de haut au moins ; lieux, thèmes, résumé, bouton « Ouvrir l'album »), réduite par `zoom` **0,75 sur PC** (270 px de large, ≈ 3 par ligne sur 1 000 px) et **0,5 sur écran étroit** (180 px). Emplacement de 360 × 480 à taille réelle (livre ≈ 438 px, polaroïd ≈ 454 px), carte posée en bas.
- Retour utilisateur (2026-11-09) : textes trop petits. `zoom` **1 sur PC** (taille de l'ancienne grille, ≈ 2 par ligne sur 1 000 px, 3 sur grand écran) et **0,8 sur écran étroit** (288 px : un album à la fois dans la rangée, le suivant dépasse au bord).
- Retour utilisateur (2026-11-09) : un étage sur deux lignes se remplit **par le bas** — les premiers albums sur la planche de l'étage, ceux qui ne tiennent plus sur une ligne au-dessus (`flex-wrap: wrap-reverse`, PC).
- Retour utilisateur (2026-11-09) : glisser un album du bas de la page jusqu'en haut est fastidieux. En mode « Ranger », chaque album a un bouton **« Placer dans un étage »** (`LibraryMoveMenu.vue`, sur la couverture) : liste des étages par étiquette (nombre d'albums, étage actuel coché) et « Non rangés » ; un clic l'envoie à la fin de l'étage (en tête des non rangés). Dans le brouillon, comme le glisser-déposer : enregistré avec « Enregistrer ». Le bouton est exclu du glisser (`filter` de Sortable).
- Retour utilisateur (2026-11-09) : un étage de 9 albums faisait 4 + 4 + 1, la dernière ligne presque vide — pouvoir **placer les albums sur la ligne de son choix**. Un étage a désormais des **lignes** : document `{ shelves: [{ id, label, rows: number[][] }] }`, 1re ligne = celle du bas (sur la planche de l'étage). Une ligne a autant d'**emplacements** que la largeur le permet (mesurée : largeur du meuble / largeur d'une carte) ; on y met les albums qu'on veut, une ligne peut rester partiellement vide ; trop pleine pour l'écran, elle passe à la ligne (on enregistre quels albums sont sur quelle ligne, pas des positions). Mode « Ranger » : chaque ligne est une liste à part (glisser-déposer entre lignes et étages), **emplacements libres en pointillés**, bouton « Ajouter une ligne en haut de l'étage » ; lignes vides retirées à l'enregistrement. « Placer dans un étage » / « Déplacer vers un étage » : fin de la ligne du haut. Anciens formats (sections, liste d'albums sans lignes) lus comme une seule ligne. Mobile : les lignes d'un étage se suivent dans la rangée défilante.
- Bug trouvé lors des tests (2026-11-09) : pas d'emplacements libres en pointillés sur un étage venu d'un ancien rangement (ou du rangement par défaut) — ses 9 albums étaient sur **une seule ligne** repliée en 4 + 4 + 1, donc déjà « pleine ». En entrant en mode « Ranger » (et si la largeur change), une ligne plus pleine que l'écran est découpée en vraies lignes, telles qu'affichées (`splitOverflowingRows`, LibraryShelves.vue).
- Retour utilisateur (2026-11-17) : avec les changements de taille d'écran, on n'a jamais une bibliothèque fixe rangée comme on l'a voulu (les lignes se replient autrement). La version téléphone plaît : **sur PC aussi, un étage = une seule rangée défilante**. **Lignes supprimées** : document revenu à `{ shelves: [{ id, label, albums: number[] }] }` (les rangements à lignes sont lus en mettant les lignes bout à bout, `sanitizeLibraryLayout`). PC : le meuble reste, la planche épaisse et l'étiquette de l'étage restent en place pendant que les albums défilent ; **flèches** (`PmIconBtn` frost) aux bords tant qu'il reste des albums cachés de ce côté (un clic avance d'environ un écran), barre de défilement masquée, défilement au pavé tactile possible. Mode « Ranger » : plus de bouton « Ajouter une ligne » ni d'emplacements par ligne, un seul **emplacement libre en pointillés en fin de rangée** (dépôt dans un étage vide) ; le glisser fait défiler la rangée près des bords. Supprimés : mesure de la largeur, `splitOverflowingRows`, `shelfCount`. Les points ci-dessus sur les lignes, le remplissage par le bas et les planches fines sont dépassés.
- À vérifier par l'utilisateur : rendu PC / mobile, flèches de défilement, glisser-déposer du mode « Ranger » (y compris vers un album caché hors de la rangée), « Déplacer vers… », vue visiteur.
- Retour utilisateur (2026-11-19) : comment ranger sur mobile ? Le mode « Ranger » est désormais **aussi sur téléphone**, sans glisser-déposer (il se battrait avec le défilement au doigt) : sur chaque album, flèches **‹ ›** (décaler d'une place dans l'étage, la rangée suit l'album) autour de « Placer dans un étage » ; sur chaque étage, flèches **↑ ↓** à la place de la poignée, au-dessus de la rangée ; étiquette modifiable en la touchant ; ajout / retrait d'étage, « Ranger par année », « Annuler » / « Enregistrer » comme sur PC. Barre de recherche mobile masquée pendant le rangement, texte d'aide propre au téléphone.
- Retour utilisateur (2026-11-23) : sur la page perso, l'étagère est surchargée et peu lisible, et ce n'est pas le plus simple pour retrouver un album. **La page /u/:username/albums (« Mes albums », vue seulement par son propriétaire) devient une liste simple, PC comme téléphone** : albums regroupés par année (du plus récent au plus ancien), une ligne par album (`AlbumListRow.vue` : miniature de la couverture, titre, dates, lieux ou pays, nombre de photos, visibilité, album partagé) ; une colonne sur téléphone et tablette, deux sur PC. Recherche désormais **aussi sur PC** (filtres : onglet vertical sur PC, bouton sur téléphone) ; un album qui ne correspond pas est retiré de la liste. Sélection inchangée (case au survol sur PC, appui long sur téléphone, même barre d'actions, « Déplacer vers… » compris). Bandeau : « Nouvel album » seulement (bouton « Mon étagère » retiré le 2026-11-23). **La bibliothèque en étagères ne vit plus que dans l'onglet Albums du profil** (le sien comme celui des autres) ; le bouton **« Ranger »** y est, en haut à droite, seulement sur son propre profil (mode « Ranger » inchangé). Menu : « Bibliothèque » renommé « Mes albums ». Les points ci-dessus sur la recherche qui grise les albums et sur le bouton « Ranger » du bandeau sont dépassés.
- Retour utilisateur (2026-11-23) : **deux albums par ligne sur téléphone** (< 560 px), plus simples : chaque album devient une **tuile** (couverture 4:3 en haut, titre, période au mois près — « mars 2026 », « mars – avr. 2026 », « déc. 2025 – janv. 2026 », `formatShortPeriod` dans `Date.helper.ts` —, nombre de photos sur une ligne), **sans les lieux**, case de sélection sur la couverture. Tablette et PC inchangés (lignes avec dates complètes et lieux).
- Retour utilisateur (2026-11-23) : afficher la **taille de chaque album** sur la liste « Mes albums » (tuile comme ligne) : « 12 photos · 245 Mo ». Même calcul que Paramètres › Stockage utilisé (place réelle sur R2 de ses photos dans l'album, originaux et vidéos compris, `GET /api/users/me/storage/albums`, chargé à côté de la liste ; aucune route ajoutée). Album partagé : seulement ce que ses propres photos y occupent. Format « 350 Mo » / « 2,3 Go » mis en commun : `formatStorageSize` (`constants/plans.ts`), réutilisé par `SettingsStorageDetails.vue`.
- Retour utilisateur (2026-11-23) : icônes **album partagé** (si c'en est un) et **cadenas de visibilité** placées **juste après le titre** (tuile comme ligne) ; le titre est coupé avec « … » si besoin, les icônes restent visibles. À droite (ligne) ou sous le titre (tuile) ne reste que « 12 photos · 245 Mo ».
- Retour utilisateur (2026-11-19) : afficher les bords de l'étagère sur mobile comme sur PC. Le meuble est gardé sur écran étroit : cadre en bois plus fin (8 px, 12 px en haut), fond, ombre et corniche ; pas de consoles en haut (elles mordraient sur le premier album). Les planches restent celles du mobile.
- Retour utilisateur (2026-11-19) : consoles aussi sur mobile. Plus petites (30 × 20 px), dans les coins du haut (marge du haut du meuble portée à 24 px) et sous chaque planche (écart entre étages porté à 30 px). Pour qu'elles s'accrochent sous la planche, l'étiquette est sortie du flux (posée sur la planche en débordant vers le bas) et le message « Tout est rangé » passe au-dessus de la rangée. Plus de marge intérieure sur les côtés : la planche touche les bords du meuble, comme sur PC.
- Retour utilisateur (2026-11-19) : sur mobile, les bords gauche et droit du meuble sont collés aux bords de l'écran (plus de marge de 16 px autour de la bibliothèque, coins carrés).
- Retour utilisateur (2026-11-23) : l'étagère de l'onglet Albums du profil reste surchargée et illisible sur téléphone. Choix : **plus d'albums par rangée** — `zoom` **0,42** sur écran étroit (au lieu de 0,8) : deux albums et le bord du troisième. Les cartes y passent en **mode compact** (`compact`, VoyageCard / AlbumStyledCard, seulement sur téléphone dans l'étagère) : **plus de lieux, de thèmes ni de résumé** (carte livre : couverture agrandie à 330 px, titre et dates agrandis ; Magazine : sans lieux ; Carte postale : verso sans petit mot). Meuble, consoles et étiquettes inchangés pour l'instant (pistes gardées pour plus tard : meuble allégé, étages repliables, un étage à la fois). ⚠️ Pas encore vérifié visuellement.
- Retour utilisateur (2026-11-23, suite) : à 0,42 tout est **beaucoup trop petit**, pas convaincant. **Retour au `zoom` 0,8** (un album à la fois, le suivant dépasse au bord). Le mode compact est gardé (sans lieux, thèmes ni résumé ; couverture du livre à 330 px), mais sans titre ni dates agrandis. ⚠️ Pas encore vérifié visuellement.
- Retour utilisateur (2026-11-23) : sur les cartes d'album (étagère, aperçus du choix de design), **visibilité en icône seule** (cadenas ouvert / fermé, couleur inchangée), sans le libellé « Public / Privé… » ; libellé en infobulle et pour les lecteurs d'écran. Même chose pour « Partagé » (icône seule). Carte livre (VoyageCard) et cartes Polaroïd / Carte postale (AlbumStyledCard). ⚠️ Pas encore vérifié visuellement.
- Retour utilisateur (2026-11-23) : **la page par défaut d'un utilisateur connecté est sa liste d'albums** (/u/:username/albums) au lieu de son profil : redirection de « / », après connexion (AuthModal), logo du menu et retours depuis l'admin (`getHomeRoute`, useHomeRoute.ts, partagé avec router/index.ts). Le profil reste accessible par le menu. ⚠️ Pas encore vérifié visuellement.
- Retour utilisateur (2026-11-23) : **barre de navigation du téléphone** (AppNavMobile.vue) : **icônes seules**, sans les libellés (Photos, Adresses, Explorer, Défi, Profil gardés en `aria-label`). Bouton de la page affichée : **seule l'icône passe en primary**, plus de fond vert pâle sur tout le bouton. ⚠️ Pas encore vérifié visuellement.
- Retour utilisateur (2026-11-23) : en mode sombre, le fond de la barre de navigation du téléphone était gris très foncé (`surface`, #212121) : il prend désormais **la couleur du fond de la page** (`bg-color="background"`, noir) ; inchangé en mode clair (blanc). ⚠️ Pas encore vérifié visuellement.
- Retour utilisateur (2026-11-23, suite) : bouton sélectionné de la barre du téléphone : l'icône passe **du contour au plein** (Photos, Explorer, Défi, Profil ; Adresses n'a qu'une version), remplie en **primary pur**, avec un **liseré blanc en mode sombre, noir en mode clair** (trait SVG de la couleur du texte, peint sous le remplissage). Toujours pas de fond sur le bouton. ⚠️ Pas encore vérifié visuellement.
- Retour utilisateur (2026-11-23, suite) : primary + liseré jugés peu élégants. Bouton sélectionné : **icône pleine, dans la même couleur que les autres** (plus de primary ni de liseré, plus de `color` sur la barre). ⚠️ Pas encore vérifié visuellement.

### Objets sur l'étagère : médailles et coupes (2026-11-19)

> ⚠️ Fait, type-check, lint et tests OK, pas encore vérifié visuellement.

Demande : pouvoir poser des objets entre les albums, PC comme mobile, en commençant par les badges. Choix de l'utilisateur : objets **placés librement entre les albums** (pas d'étage réservé), **visibles des visiteurs** comme les badges du profil.
- **Objets** : une **médaille** par catégorie de badge obtenue, au plus haut palier (métal bronze / argent / or, ruban coloré selon la catégorie, icône de la catégorie, sur un petit présentoir en bois) ; une **coupe** dorée par succès du Défi obtenu (icône du succès, socle avec plaque). Dessin SVG, couleurs de la palette (`LibraryObject.vue`). Plus étroits qu'un album (42 % de sa largeur), posés sur la planche. Un clic ouvre une fiche : nom, « Médaille d'argent · Albums » / « Coupe du Défi », compteur et prochain palier (ou description du succès).
- **Rangement enregistré** : chaque étage a désormais `items` (ids d'albums et clés d'objets mêlés, dans l'ordre : `badge:<catégorie>`, `cup:<succès>`) au lieu de `albums`. Le serveur relit les anciens documents (`albums`, `rows`, `sections`), refuse une clé d'objet mal formée ; pour un visiteur, il ne retire que les albums qu'il ne peut pas voir (les objets restent). Côté appli, un objet dont le badge n'est pas (ou plus) obtenu est ignoré.
- **Rangement par défaut** (aucun rangement enregistré) : un premier étage « Trophées » avec tous les objets, puis un étage par année. « Ranger par année » refait la même chose.
- **Mode « Ranger »** : en bas, le tiroir **« Objets à exposer »** (propriétaire seulement) contient les objets obtenus mais pas posés — c'est là qu'arrivent les nouveaux badges et, pour un rangement déjà enregistré, tous les objets la première fois. PC : glisser-déposer vers un étage (un étage reçoit albums et objets, « Non rangés » seulement des albums, le tiroir seulement des objets). PC et mobile : bouton rond « Placer dans un étage » sur chaque objet (dernière entrée « Ne plus exposer ») ; mobile, flèches ‹ › comme pour les albums. Un étage retiré renvoie ses objets dans le tiroir.
- Le chiffre de l'étiquette d'un étage ne compte que ses albums (masqué pour un étage sans album) ; le menu « Placer dans… » affiche « 3 albums · 2 objets ».
- La page charge maintenant le profil aussi pour sa propre bibliothèque (badges et succès viennent de `GET /users/:username`).
- Idées pour la suite (proposées, pas faites) : globe des pays visités, souvenirs de pays (fanion, monument), cadre avec une photo préférée, boule à neige, carte postale, serre-livres, déco (plante, lampe, appareil photo ancien, valise).

### Objets, deuxième série : objets gagnés et déco Premium (2026-11-19)

> ⚠️ Fait, type-check, lint et tests OK, pas encore vérifié visuellement.

Principe validé par l'utilisateur : **objets gagnés gratuits, déco réservée au Premium**. Série validée : globe, appareil photo, valise (gagnés) ; cadre photo, plante, **longue-vue** (déco ; l'utilisateur voulait « les lunettes pour voir de loin » à la place des lunettes de soleil).
- **Objets gagnés** (uniques, tirés des statistiques du profil, `GET /users/:username/stats`, donc selon ce que le visiteur peut voir) :
  - **Globe** (`earn:globe`) dès 1 pays visité : océan, continents, cercle méridien doré, nombre de pays sur le socle. Fiche : « 23 pays visités : France, Italie… ».
  - **Appareil photo** (`earn:camera`) : l'appareil le plus utilisé d'après les photos. Fiche : modèle, nombre de photos.
  - **Valise** (`earn:suitcase`) dès 3 pays : une étiquette par pays (les plus photographiés, 6 au plus, 3 lettres).
- **Déco Premium** (posable plusieurs fois, clé avec suffixe au hasard) : **cadre photo** (`frame:<id photo>-…`, une de ses photos sur un chevalet, choisie avec le sélecteur « Choisir dans mes albums » réutilisé), **plante** en pot, **longue-vue** en laiton sur trépied (`deco:plant|spyglass-…`).
  - Ajout : bouton **« Ajouter un objet »** à côté de « Ajouter un étage » (mode « Ranger ») → catalogue ; l'objet arrive en tête du tiroir « Objets à exposer », qu'on fait venir à l'écran. La déco laissée dans le tiroir n'est pas enregistrée (note affichée).
  - Compte gratuit : catalogue avec cadenas, « Réservé aux abonnés Premium » et lien « Découvrir Premium » ; un clic affiche un message.
  - Fin du Premium : ~~la déco reste grisée pour le propriétaire~~ — retour utilisateur (2026-11-19) : **la déco est supprimée**. `endPremium` (lib/plans.ts) la retire du rangement enregistré (`removePremiumDecoration`, lib/libraryLayout.ts ; albums, objets gagnés et étages ne bougent pas). En attendant le passage de la tâche, `GET` ne renvoie plus de déco pour un propriétaire qui n'est plus premium (ni à lui ni aux visiteurs), et un compte gratuit ne peut pas en enregistrer (retirée par le serveur). Le format et les règles du rangement sont passés de routes/library.ts à lib/libraryLayout.ts (pas de dépendance circulaire avec plans.ts).
  - « Ranger par année » met la déco posée dans le tiroir (le rangement par défaut n'en a pas).
- **Serveur** (`routes/library.ts`) : nouvelles clés acceptées ; `GET` renvoie aussi `photos` (id → adresse des photos encadrées, avec les mêmes règles de visibilité que les photos du profil : un cadre dont le visiteur ne peut pas voir la photo est retiré) et `ownerIsPremium`. À l'enregistrement, un cadre doit contenir une photo du compte.
- Page Premium : ligne « Déco de la bibliothèque (cadre photo, plante, longue-vue) » ajoutée au comparatif.

## Notifications sur le téléphone (2026-11-16)

Demande de l'utilisateur : recevoir les notifications sur le téléphone « comme une vraie app », avec le choix des types de notifications par utilisateur. Fait en **Web Push** (gratuit, sans Firebase ni store) : chaque notification de la cloche est aussi envoyée aux appareils abonnés.

- **Où ça marche** : Android (Chrome, Edge, Samsung Internet) et ordinateur, dans le navigateur, app installée ou non ; **iPhone / iPad (iOS 16.4+) seulement depuis l'app ajoutée à l'écran d'accueil**. Dans Safari, la section explique le geste (Partager → « Sur l'écran d'accueil »).
- **Serveur** : `lib/push.ts` (bibliothèque `web-push`, clés VAPID `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` sur Render ; sans clés, rien n'est envoyé et la section affiche « Bientôt disponible »). Les 4 points qui écrivent une notification (`writeNotification`, `notify` des albums partagés, badges, photo du défi) appellent `pushNotificationInBackground(id)` : envoi en arrière-plan, jamais bloquant. Abonnement expiré (404 / 410) supprimé. Table `push_subscriptions` (un appareil = une ligne, qui passe au compte connecté si on change de compte), colonne `users.push_prefs` (NULL = tout activé). Routes `/api/push/config`, `/subscriptions`, `/prefs`, `/test` (`routes/push.ts`) ; désabonnement par adresse d'abonnement, sans connexion (appelé à la déconnexion).
- **Textes** : ceux de la cloche, repris dans `lib/pushText.ts` (à modifier aux deux endroits, rappel en commentaire dans `NotificationRow.vue`). Titre « PhotoMap ».
- **Catégories** (Paramètres › Notifications, toutes activées par défaut, valables pour tous les appareils) : Abonnés · J'aime · Commentaires · Albums partagés et voyages · Défi et badges · Mon compte · Administration (admins seulement). « Publications des personnes suivies » retirée le 2026-11-21 (voir plus bas).
- **Service worker** `public/sw.js` : notifications seulement, **aucune mise en cache** (le site se charge comme avant). Icône de l'app, plus une petite icône monochrome pour la barre d'état Android (`icons/badge-96.png`, silhouette du logo). Pastille sur l'icône de l'app installée (nombre de non lues, `setAppBadge`, tenue à jour aussi par la cloche). `/sw.js` servi en `Cache-Control: no-cache` (`_headers`).
- **Toucher une notification** : ouvre `/notification/:id` (`NotificationOpenPage.vue`), qui la marque comme lue et mène à la même page qu'un clic dans la cloche. Demande de suivi / invitation à un album : la liste des notifications s'ouvre (boutons Accepter / Refuser). App déjà ouverte : changement de page sans rechargement.
- Au passage : la destination d'une notification est sortie de `NotificationRow.vue` dans `composables/notifications/notificationNavigation.ts` (partagée). Depuis une autre page, la photo ou les commentaires d'un album s'ouvrent par l'URL (`?photo=<id>`, nouveau `?commentaires=1`) au lieu de l'event bus, qui partait avant que la page de l'album soit montée.
- **Appareil** : interrupteur « Recevoir les notifications » (autorisation demandée au toucher), (bouton « Envoyer une notification de test » retiré le 2026-11-21). Déconnexion = appareil désabonné (à réactiver après reconnexion).
- À faire par l'utilisateur : mettre les deux clés VAPID dans Render. À vérifier : réception sur Android et sur iPhone (app installée), toucher d'une notification, réglages par catégorie.

### Retour suivant : rappel d'installation de l'app (2026-11-19)

> ⚠️ Fait, type-check et lint OK. Non testé sur téléphone.

- **Bandeau** (`InstallAppBanner.vue`) : après une fermeture, il revient au bout de **3 jours** au lieu de 14 (`DISMISS_DURATION_MS`). Toujours sans limite du nombre de rappels.
- **Nouvelle section Paramètres › « Installer l'application »** (`views/settingsPage/components/SettingsInstallApp.vue`, `?section=install`), sous « Notifications ». Elle n'est listée (mobile comme PC) que si l'app peut être installée et ne l'est pas encore : fenêtre native disponible (Android/Chrome, Chrome ordinateur) ou iPhone/iPad.
  - « Pourquoi l'installer » : accès direct depuis l'écran d'accueil, plein écran, notifications (sur iPhone : « ne marchent que depuis l'app installée »).
  - Android/Chrome : bouton « Installer l'application » (fenêtre native). iOS : les deux gestes (Partager → « Sur l'écran d'accueil »). Fenêtre native refusée pendant la visite : explication via le menu ⋮ du navigateur. Déjà installée (lien direct) : « PhotoMap est installée ».

### Retour suivant : menu Photos mobile, photos fixes (2026-11-19)

- Les tuiles **Bibliothèque** et **Mes photos** du menu Photos (bottom nav mobile) ont maintenant une photo de fond **fixe, la même pour tous les utilisateurs** : Bibliothèque = `banners/library-reading-nook.webp` (déjà le bandeau de la page Bibliothèque), Mes photos = `banners/my-photos-istock.webp` (convertie depuis `photos-presentation/istockphoto-2083709149-612x612.jpg`). Remplace la couverture du dernier album et la mosaïque des 4 dernières photos : le menu Photos ne fait plus aucun appel au serveur (`useNavSheetImages.ts`). Mon globe, Fil d'actualité et Mon profil inchangés.

## Notifications retravaillées (2026-11-21)

> ⚠️ Fait. Type-check (front et serveur), lint et tests OK (`App.spec.ts` échouait déjà avant, sans lien avec ces changements). Non testé sur téléphone.

Demande de l'utilisateur, après un point sur les notifications existantes :

- **Notifications sur le téléphone proposées d'office.** Un navigateur interdit à un site de s'abonner aux notifications sans un toucher de l'utilisateur et son accord : impossible de les activer sans rien demander. Elles sont donc proposées (`composables/notifications/usePushInvite.ts`) :
  - par une **fenêtre** (`ModalPushInvite.vue`), une seule fois par appareil, 4 s après l'ouverture de l'app connectée, jamais par-dessus une autre fenêtre (« Plus tard » / « Activer ») ;
  - ensuite par un **bandeau** sur son propre accueil (`PushInviteBanner.vue`, sous l'en-tête du profil), tant qu'elles ne sont pas activées. Il est masquable 7 jours.
  - Rien n'est proposé si l'autorisation a déjà été donnée ou refusée dans le navigateur, ni sur iPhone hors de l'app installée. Les catégories restent toutes activées par défaut.
- **Retirées** : nouvel album / liste d'adresses / adresse d'une personne suivie (`new_voyage`, `new_address_list`, `new_address`), avec le bouton cloche du profil suivi (`FollowNotificationBell.vue`), ses routes `/api/users/:username/follow-notifications`, les colonnes `follows."notifyNew*"` (supprimées au démarrage) et la catégorie « Publications des personnes suivies ». Retirées aussi : les photos ou vidéos ajoutées à un album partagé (`shared_photos_added`) et « une de vos photos est dans le défi du jour » (`challenge_photo`). Les anciennes notifications de ces types sont effacées au démarrage du serveur.
- **Rappel quotidien du défi** (`backend/src/lib/challengeReminder.ts`) :
  - Sur le téléphone seulement, rien dans la cloche, envoyé à **tous** ceux qui ont activé les notifications et gardé « Défi et badges ».
  - Titre « Défi du jour ». Le texte tourne parmi 5 phrases, une par jour (2 retirées par l'utilisateur). Le toucher ouvre `/defi`. Tag `daily-challenge` : le rappel du jour remplace celui de la veille.
  - Rien n'est envoyé si le défi du jour est désactivé ou n'a pas pu être tiré.
  - Envoyé à partir de 10h, heure de Paris : vérification au démarrage puis toutes les 5 minutes. Une seule fois par jour grâce à la nouvelle table `scheduled_job_runs` (job, date). Serveur réveillé après 14h : pas de rappel ce jour-là.
  - Le serveur ne dort jamais (ping UptimeRobot sur `/health` toutes les 10 minutes) : pas de tâche planifiée externe nécessaire.
- À vérifier sur téléphone : fenêtre, bandeau et rappel de 10h.

### Retour suivant : notification libre depuis le board admin (2026-11-21)

> ⚠️ Fait, type-check, lint et tests OK. Non testé dans l'app.

- Admin › Gestion › Comptes : sur chaque ligne, un bouton cloche ouvre `ModalAdminMessageUser.vue`. On y tape un message de 300 caractères max (« Salut Lucas ! »), qui est envoyé dans la cloche et sur le téléphone du compte.
- Serveur : `POST /api/admin/users/:username/message` (`usersRoutes.adminSendMessage`). Nouveau type `admin_message` (`meta.message`). **Anonyme** (demande de l'utilisateur) : aucun auteur enregistré en base. Dans la cloche : icône cloche et texte seul ; sur le téléphone : titre « PhotoMap » et le message.
- Catégorie de réglage : « Mon compte ». Le clic n'ouvre aucune page : sur le téléphone, la liste des notifications s'ouvre.

### Retour suivant : bouton de test retiré, app et notifications visibles dans le board admin (2026-11-21)

- Paramètres › Notifications : bouton « Envoyer une notification de test » supprimé, avec sa route `POST /api/push/test`. Pour essayer, on peut s'envoyer un message depuis le board admin.
- Admin › Gestion › Comptes : deux pastilles par compte.
  - **App** : l'app installée a déjà été ouverte depuis l'écran d'accueil. Au survol, la date de dernière ouverture.
  - **Notifs** : les notifications sont activées sur au moins un appareil, avec le nombre d'appareils s'il y en a plusieurs.
- Suivi de l'app : `GET /api/auth/me?app=1`, envoyé à chaque ouverture en mode installé (`isStandalone()`), renseigne la nouvelle colonne `users.app_opened_at`. Compté seulement à partir du 2026-11-21 : un utilisateur qui a installé l'app avant n'apparaît qu'à sa prochaine ouverture.
- Les notifications sont comptées depuis `push_subscriptions` : c'est exact dès maintenant.

### Retour suivant : activer les notifications depuis le panneau de la cloche (mobile, 2026-11-21)

> ⚠️ Fait, type-check et lint OK. Non vérifié dans l'app.

- En haut du panneau des notifications (mobile, `AppNavMobile.vue`), une carte `PushEnableCard.vue` s'affiche tant que ce téléphone ne reçoit pas les notifications. Elle revient **à chaque ouverture**, sans masquage, même après un refus. Selon l'état :
  - **Jamais demandé**, ou désactivé dans Paramètres : bouton « Activer » (demande du navigateur, ou réabonnement direct si déjà autorisé).
  - **Bloqué dans le navigateur** (le site ne peut plus redemander) : bouton « Comment ? » vers Paramètres › Notifications, qui explique comment débloquer.
  - **iPhone hors de l'app installée** : bouton « Installer » vers Paramètres › Installer l'application.
  - Masquée si c'est déjà activé, ou si le navigateur ou le serveur ne permettent pas les notifications.
- Les bandeaux d'invitation existants (fenêtre à l'ouverture, bandeau du profil) sont inchangés.

## Retour utilisateur : écran blanc à l'ouverture de l'app sur mobile (2026-11-23)

> ⚠️ Fait, type-check, lint, tests et build OK. Non vérifié sur téléphone.

Constat : régulièrement, à l'ouverture de l'app sur le téléphone, écran blanc ; il fallait fermer et rouvrir l'app. Deux causes probables :
- **Téléchargement raté au démarrage** : `main.ts` charge plusieurs morceaux (`authStore`, `pushService`, `coldStartStore`…) avant d'afficher l'app. Un réseau qui flanche à ce moment (réveil, passage Wi-Fi → 4G) bloquait l'affichage, sans nouvel essai.
- **Nouvelle version mise en ligne pendant que l'app était en arrière-plan** : elle réclamait des fichiers de l'ancienne version, qui n'existent plus.

Corrections :
- `index.html` : filet de sécurité. Si l'app ne s'est pas affichée 10 s après le chargement de la page, elle se recharge seule. Au plus 2 fois par minute, pour ne jamais boucler. Ensuite, un message « PhotoMap n'a pas pu se charger » avec un bouton « Recharger » remplace l'écran blanc. Hors ligne, on attend le retour du réseau. `main.ts` pose `data-pm-booted` sur `<html>` une fois l'app affichée.
- `src/composables/utils/staleChunkReload.ts` : une page ou une fenêtre de l'app qui ne se télécharge pas (`router.onError`, `vite:preloadError`) recharge l'app sur la page demandée. Au plus une fois toutes les 10 s.
- `main.ts` : l'initialisation des notifications sur le téléphone est entourée d'un `try/catch`. Un échec à cet endroit n'empêche plus l'app de s'afficher.
- `public/_headers` : `/assets/*` gardé en cache par le téléphone (`immutable` ; les noms de fichiers changent à chaque version). Ça fait moins de téléchargements à l'ouverture.

## Retour utilisateur : globe de profil en 2D ou 3D (2026-11-23)

> ⚠️ Fait, type-check OK, lint OK sur les fichiers touchés. Non vérifié dans l'app.

Constat : sur certains téléphones, le globe 3D (Cesium) ne marche pas ou met longtemps à charger.

- Le globe d'un profil (`/u/:username/globe` et onglet Globe du profil) passe par `ProfileGlobe.vue`. Une bascule **2D / 3D** (deux `PmChip`) est posée en bas au centre.
- **2D par défaut** : planisphère Leaflet `PhotoMap2D.vue`, même principe que la carte de la communauté (vignettes, piles, clic sur une pile : zoom puis bandeau des photos). Les photos s'ouvrent comme sur le globe 3D.
- **3D** : le globe Cesium d'avant (`PhotoGlobeCesium.vue`), chargé seulement s'il est choisi.
- Le choix est mémorisé **sur l'appareil** (`localStorage`, `useGlobeViewMode.ts`). Il vaut pour tous les globes consultés, le sien comme ceux des autres. Sur l'appareil, parce que c'est lui qui supporte ou non la 3D.
- Bouton **Recentrer** (en bas à gauche) sur le globe 3D : revient à la vue d'arrivée (centre des photos, zoom arrière maximal). Même bouton sur la carte 2D (retour au cadrage sur toutes les photos).
- Retour suivant : la légende mobile du globe 3D (« Toutes vos photos géolocalisées » / « … de <nom> ») est retirée. L'aide aux contrôles de la souris reste sur PC.

## Profil sans onglets, rubriques sur leurs pages (2026-11-23)

Retour utilisateur : sur son propre profil, les onglets Albums, Globe, Adresses et Statistiques font doublon avec le menu ; chez quelqu'un d'autre, revenir à « ce qu'on avait avant » — un profil qui met en avant la vitrine et les meilleures adresses, des boutons vers ses pages, et sur ces pages un bandeau collé « Albums de B » avec retour à son profil. Remplace la section « Profil en onglets » (2026-11-08).

- **Page profil** (`HomePage.vue`), la sienne comme celle d'un autre : en-tête inchangé (couverture, photo, nom, abonnés / abonnements, Suivre, bio, centres d'intérêt, badges mobile, « Compléter mon profil »), puis **Meilleures adresses** (`HomeTopAddresses`, une ligne qui défile) et **Vitrine** (`HomeFeaturedPhotos`) — adresses au-dessus de la vitrine (retour utilisateur du 2026-11-23). Plus d'onglets (`HomeProfileTabs.vue` et `helpers/profileTabs.ts` supprimés, plus de `?onglet=`).
- **Chez quelqu'un d'autre** : 4 **tuiles** sous l'en-tête (`HomeProfileShortcuts.vue`) — Albums (« 12 albums »), Globe (« 340 photos »), Adresses (« 47 adresses »), Statistiques (« En chiffres ») ; 4 par ligne sur PC, 2 × 2 sur tablette et téléphone. Rien chez soi (le menu y mène).
- **Pages des rubriques** (/u/B/albums, /u/B/globe, /u/B/adresses, /u/B/stats) : de vraies pages à nouveau (fin de la redirection vers l'onglet, `meta.otherProfileTab` → `meta.profileSection`). Chez quelqu'un d'autre, **bandeau collé en haut** (`components/app/ProfileContextBar.vue`, affiché par `AppLayoutDefault.vue`) : « ← [photo] Albums de **Léa** » ; tout le bandeau est un lien vers **son profil** (pas « page précédente » : marche aussi depuis un lien partagé ou une notification). 56 px ; sur mobile, place laissée à droite pour la pastille des notifications. Hauteur exposée en `--profile-bar-h` (0 sans bandeau), retirée par la carte des adresses et le globe 2D / 3D plein cadre ; les barres collées de la page Albums (recherche, sélection, rangement) et le panneau de filtres des adresses (PC) se placent dessous.
- **Anciens liens** `/u/B?onglet=albums|globe|adresses|stats` → la page de la rubrique ; `?onglet=vitrine` → le profil (`redirectLegacyProfileTab`, `helpers/profileSections.ts`).
- **Page Albums : bascule « Liste / Étagère »** (`PmChip`, en haut de la liste, `composables/utils/useAlbumsViewMode.ts`) pour tout le monde. Sans choix : **liste sur téléphone** (l'étagère y était lourde et peu lisible), **étagère sur PC**. Choix mémorisé sur l'appareil, pour toutes les pages Albums (même principe que le globe 2D / 3D). « Ranger » à droite de la bascule, en étagère, chez soi. Bandeau, recherche, filtres et sélection dans les deux affichages (en étagère, les albums écartés restent, grisés). Les objets et la déco Premium restent visibles en étagère.
- **Mode `embedded` retiré** de `VoyagesListPage`, `AdressesPage`, `ProfileGlobe` / `PhotoMap2D` / `PhotoGlobeCesium` et `HomeStats` (il ne servait qu'aux onglets).
- **Retour du 2026-11-24 — chez un autre, étagère seulement** : sur les albums d'un autre profil, plus de bascule « Liste / Étagère » (ni de barre au-dessus) ; on voit toujours sa bibliothèque en étagères, téléphone comme PC, quel que soit le choix mémorisé sur l'appareil. La liste ne sert qu'à retrouver et gérer **ses propres** albums (`showShelf` = `!isOwnProfile || mode === 'shelf'` dans `VoyagesListPage.vue`).
- À vérifier par l'utilisateur : profil d'un autre (tuiles PC / mobile), bandeau sur les 4 pages (PC / mobile, avec la pastille des notifications), hauteur de la carte des adresses et du globe sous le bandeau, bascule Liste / Étagère (téléphone et PC), un ancien lien `?onglet=albums`.
- Retour suivant (bug) : la tuile **Globe** affichait le nombre **total** de photos du profil (vidéos et photos sans GPS comprises) — ex. « 19 photos » alors que le globe disait « Aucune photo géolocalisée ». Elle affiche désormais le nombre de **photos géolocalisées visibles** (`geoPhotoCount`, nouveau champ de `GET /api/users/:username`, même requête que le badge « Photos géolocalisées » et même filtre que le globe : image + coordonnées non nulles).
- Retour suivant (mobile) : en ouvrant l'album de B depuis le fil d'actualité, le bouton **Photos** de la barre du bas était allumé. Désormais, sur toute page d'un **autre compte** (son profil, ses albums, **un de ses albums**, son globe, ses adresses, ses statistiques), seul **Explorer** est allumé (`AppNavMobile.vue`). Pour un album (/album/:folder, sans pseudo dans l'adresse), le propriétaire vient de l'album chargé (`useProfileSidebarUsername`) ; rien n'est allumé le temps du chargement. Un album partagé dont on est membre mais créé par B compte comme une page de B.
- Retour suivant (bug PC) : sur le globe de quelqu'un d'autre, la bascule 2D / 3D était coupée à moitié en bas. Le conteneur de la page (`AllPicturesView.vue`) gardait toute la hauteur de l'écran sous le bandeau « Globe de B » et y centrait le globe, qui dépassait donc de 28 px. Le conteneur retire maintenant la hauteur du bandeau (`--profile-bar-h`).
- Retour suivant (2026-11-24) : profil de quelqu'un d'autre ouvert **depuis Explorer** (fil d'actualité, carte des photos, liste des utilisateurs, thème, adresses de la communauté) → bouton rond **← Retour** en haut à gauche de la couverture (`PmIconBtn` frost ; libellé selon l'onglet, ex. « Retour à la carte des photos »). Il fait un retour arrière : même onglet, même position. La marque est posée par le routeur dans l'état de l'historique (`helpers/exploreBack.ts`, appelé dans `router.afterEach`), pas dans l'URL : pas de bouton en arrivant par un lien partagé ni depuis une autre page. Elle marche aussi depuis le visualiseur de photos, dont la sentinelle d'historique est remplacée par le profil.
- Retour suivant (2026-11-24) : le bouton **← Retour** reste en revenant sur le profil après être passé par une de ses pages (albums, globe, adresses, statistiques, un de ses albums), même par le bandeau « Albums de B ». La marque suit ces pages (même personne) ; elle retient la position d'Explorer dans l'historique et le bouton y revient **d'un seul saut** (`router.go`), même onglet et même position, sans repasser par les pages intermédiaires.

## Profil d'un autre plus vivant (2026-11-30)

Retour utilisateur : le profil d'un autre « fonctionne mais fait un peu nul » — les 4 tuiles ressemblent à un menu de réglages et rien ne montre où la personne voyage sans cliquer. Six pistes proposées, toutes retenues (« fais tout d'un coup »). Seulement chez quelqu'un d'autre : son propre profil ne change pas (vitrine + meilleures adresses).

- **Serveur** : `GET /api/users/:username/overview` (`usersRoutes.getOverview`, calcul dans `lib/profileOverview.ts`, testé). Même visibilité que le reste du profil. Renvoie les 4 derniers albums (couverture en miniature si elle est à jour), jusqu'à 600 points du globe (arrondis à 0,1°, dédoublonnés), les types d'adresses, les pays (albums + adresses, regroupés malgré les accents), le nombre de villes (adresses + étapes des albums), l'année du premier voyage, l'année record, et chez un autre `social` : abonnés en commun (comptes que le visiteur suit et qui suivent ce profil, 3 affichés + total) et pays en commun (ses propres albums et adresses). Chargé à côté du profil, sans le retarder.
- **1. Cartes des rubriques avec aperçu** (`HomeProfileShortcuts.vue` réécrit) : chaque carte a une bande d'aperçu — Albums : les 3 dernières couvertures en éventail (elles s'écartent au survol) ; Globe : petite carte du monde plate cadrée sur ses photos, quelques points qui pulsent (`ProfileMiniMap.vue`, contours partagés avec /bienvenue dans `helpers/WorldMap.helper.ts`) ; Adresses : ses 4 types les plus fréquents (pastille de couleur + nombre) ; Statistiques : un chiffre marquant (année record si ≥ 5 photos, sinon nombre de pays). PC : 4 par ligne ; tablette : 2 ; **téléphone : une rangée qui défile au doigt**, une carte et demie visible.
- **2. Passeport** (`HomePassport.vue`, sous la bio) : pays · villes · premier voyage (chiffres qui montent), puis ses pays en pastilles drapeau sur une rangée qui défile ; les pays où le visiteur est aussi allé ont un contour et un point verts.
- **3. Dernièrement** (`HomeRecentAlbum.vue`, après les cartes) : son dernier album en grand (couverture, « Nouvel album · il y a 3 jours » avec un point qui pulse, pays, période), seulement s'il a moins de 90 jours.
- **4. En commun** (`HomeCommonGround.vue`, sous la bio) : « Suivi par Léa, Tom et 3 autres que vous suivez » (avatars empilés, noms cliquables) et « 2 pays en commun : Japon et Italie ». Rien si rien en commun.
- **5. Navigation** : le bandeau « ← Albums de B » (`ProfileContextBar.vue`) a maintenant à droite les 4 rubriques en pastilles (celle où l'on est remplie) pour passer de l'une à l'autre sans repasser par le profil ; tablette : icônes sauf la rubrique ouverte ; téléphone : à gauche seulement flèche + photo, rubriques en icônes. Sur le profil, **barre compacte collée** (`HomeStickyHeader.vue`) qui glisse en haut une fois l'en-tête sorti de l'écran : photo, nom, @pseudo, bouton Suivre / Abonné / Demandé ; un appui sur le nom remonte en haut.
- **6. Animations** : abonnés / abonnements qui comptent jusqu'à leur valeur (`composables/utils/useCountUp.ts`, aussi sur ses propres compteurs) ; couverture qui défile moins vite que la page (profondeur, sur tous les profils) ; passeport, cartes et dernier album qui apparaissent en glissant à l'entrée à l'écran (`helpers/vReveal.ts`). Tout est coupé si le système demande moins d'animations.
- À vérifier par l'utilisateur : profil d'un autre sur téléphone et PC (cartes, passeport, dernier album, en commun, barre collée avec la pastille des notifications), bandeau des rubriques sur un petit téléphone (360 px), effet de profondeur de la couverture.
- Retour suivant : la **bio** faisait « texte posé là ». Elle est maintenant dans un cadre (`HomeBio.vue`) : carte claire, bord fin, légère ombre, guillemet dans une pastille verte à gauche ; 640 px max sur PC, toute la largeur et texte aligné à gauche sur téléphone. Sur tous les profils.

## Nouveau logo : le viseur (2026-11-24)

- Retour utilisateur : l'ancien logo (carte pliée + repère + appareil photo) faisait lourd ; l'utilisateur voulait plus simple. Pistes comparées dans un artifact (12 propositions, puis un atelier de réglage). Choix : **les coins d'un viseur autour d'un repère**, le trou du repère étant un petit **objectif**. Couleurs : tuile **crème** `#f9ebd7`, cadre et objectif **vert olive** (primary `#44593a`), repère **noir** `#171a14`. Nom « PhotoMap » en **Outfit** gras.
- Dans l'app, **dessin seul** (sans tuile) : `components/app/AppLogoMark.vue` (SVG intégré, trou réellement évidé) et `components/app/AppLogo.vue` (dessin + nom en vrai texte, police `@fontsource-variable/outfit`). Couleurs tirées du thème ; en mode sombre (ou `tone="light"` sur une photo) cadre pmSage et repère pmCream ; `tone="dark"` garde les couleurs normales sur un fond blanc fixe (écran de chargement, nav de /bienvenue une fois blanche).
- Remplacés : écran de chargement, écran de démarrage du serveur, fenêtre de connexion, bandeau visiteur, page d'envoi depuis le téléphone (dessin seul) ; barre latérale, pied de page, nav de /bienvenue, page d'inscription (dessin + nom). Les anciennes images (`app_logo/*.png`) sont rangées dans `assets/images/former_logo/carte_appareil_*`.
- **Tuile crème** pour les icônes : `public/favicon.svg` (favicon, + `logo.png` 512 px en secours), `icons/icon-192|512-v2.png` (manifest), `icons/icon-maskable-512-v2.png` (fond plein, logo réduit dans la zone sûre), `icons/apple-touch-icon-v2.png` (carré plein, iOS arrondit), `icons/badge-96-v2.png` (pastille de notification Android, logo blanc sans fond).
- Retour suivant : les icônes portent un suffixe `-v2` (nouveaux noms de fichier) pour que les téléphones où l'app est déjà installée voient le changement au lieu de garder l'ancienne image en cache. Android (Chrome) met l'icône à jour seul en revérifiant le manifest au lancement de l'app (au plus une fois par jour, parfois avec une demande de confirmation) ; sur iPhone, l'icône est figée à l'installation : il faut retirer l'app de l'écran d'accueil et la réajouter.

## Défi : frontières plus précises pour le pays d'une photo (2026-11-24)

> Fait, type-check, tests et build OK. Non testé dans l'app.

- Retour utilisateur : une photo prise en France dans les Pyrénées (défi du 2 novembre, manche 4, 42,7173 N / 0,6527 E, côté Luchon / val d'Aran) avait été comptée en Espagne. Le pays était calculé sur les frontières Natural Earth **1:50m** : dans les Pyrénées, un point tous les **6,4 km** en moyenne (jusqu'à 21 km), les zigzags de la frontière étaient coupés en ligne droite.
- Le serveur passe au **1:10m** : un point tous les **1,9 km** en moyenne dans les Pyrénées (10 km au plus). La **carte du jeu** garde le 1:50m (`public/challenge/countries.geojson` inchangé, au caractère près), pour rester légère dans le navigateur ; seul le calcul du pays d'une photo change.
- Fichier `backend/data/challenge/countries.json` (8,2 Mo, remplace `backend/src/data/challenge/countries.json`), **lu au démarrage** par `lib/challengeGeo.ts` (pas importé : trop gros pour le typage de tsc ; même chemin depuis `src/lib` et `dist/lib`). Anneaux aplatis en entiers (degrés × 10 000, ~10 m) : ~9 Mo de mémoire, ~0,1 s de chargement. `placeAt` ≈ 0,8 ms par photo, appelé seulement au tirage du jour : aucun effet sur le jeu ni sur l'app. Photo en bord de mer : pays le plus proche, cherché d'abord dans les parties à moins de ~1°.
- Mêmes pays qu'avant (ceux du 1:50m). Les petites entités propres au 1:10m sont rattachées au pays qui les contient, ou au plus proche : Akrotiri, Dhekelia et la zone tampon de l'ONU → Chypre, Baïkonour → Kazakhstan, Gibraltar → Espagne, base de Guantánamo → Cuba, Bir Tawil → Soudan, champ de glace de Patagonie et île Brésilienne → Argentine. Récifs et bancs isolés (Spratleys, Clipperton…) ignorés.
- Sur les 205 photos déjà tirées, seule celle du 2 novembre aurait changé (Espagne → France). Les défis passés ne sont **pas recalculés** (demande de l'utilisateur) : la réponse est figée au tirage, seuls les défis suivants profitent du nouveau calcul.

## Couverture du profil : un seul recadrage pour PC et mobile (2026-11-25)

**Problème** : la couverture était recadrée en 3:1 (bandeau PC) mais affichée en 16:10 sur mobile (< 560 px) : `background-size: cover` coupait environ la moitié de la largeur du cadre choisi.

**Choix** (piste retenue parmi 4) : recadrer au format mobile et laisser le PC en prendre la bande centrale.
- Recadrage en **16:10** (`COVER_ASPECT_RATIO`, `useProfileImageEditor.ts`). `ModalCropImage` prend `guideAspectRatio` / `guideLabel` : bande 2,4:1 **centrée** (pointillés + « Partie affichée sur ordinateur », haut et bas du cadre assombris, légende téléphone / ordinateur sous le cadre) dessinée en CSS sur le cadre de vue-advanced-cropper. Pas de position verticale réglable (demande : centre pour le PC).
- `HomeHero` : 16:10 sur mobile (image entière), 2,4:1 au-delà (bande centrale, `background-position: center` ; 3:1 au départ, jugé trop zoomé : passé en 2,4:1 le même jour).
- Serveur : couvertures plafonnées à 1920×1200 (au lieu de 1920×640) ; la couverture de la page Albums est inchangée.
- **Anciennes couvertures** (3:1) : repérées à la taille réelle de l'image (ratio > 2,2), elles restent en 3:1 partout (sur mobile : bandeau plus bas ; rien de coupé) jusqu'à leur remplacement.

## « Choisir dans mes albums » : liste texte (2026-11-25)

**Problème** : la liste des albums (photo de profil, couverture, cadre) mettait longtemps à s'afficher : une image de couverture par album, et la couverture en taille réelle quand sa miniature n'était pas encore générée.

**Correctif** (`ModalPickAlbumPhoto.vue`) :
- Albums en **liste texte** : nom + dates (« 3 mars 2024 — 12 mars 2024 »), aucune image. Du **plus récent au plus ancien** (date de début ; sans date à la fin). Les albums sans couverture apparaissent aussi.
- Photos d'un album : miniatures (`gridThumb` / `thumb`) au lieu de la grande version (`url`).
- **Netteté** (même jour) : une photo reprise d'un album (sélecteur ou « en couverture / photo de profil » depuis la visionneuse) arrivait au recadrage dans sa version d'affichage (1400 px en gratuit) → couverture floue sur PC. `GET /api/photos/:id/download?quality=source` sert désormais l'original (ou la version retouchée) plafonné à 3200 px, en JPEG ; sans original, la version d'affichage comme avant. `fetchPhotoFile(id, title, { source: true })`. Le téléchargement et le partage ne changent pas.

## Étagère sur téléphone : lieux et résumé de retour (2026-11-25)

Retour utilisateur : remettre sur les cartes de l'étagère (téléphone) **les lieux et le résumé tronqué**, comme sur la carte classique. Le mode compact (`compact`, VoyageCard) ne retire plus que les **thèmes** ; couverture du livre revenue à 220 px (plus de 330 px). Magazine : lieux de retour ; Carte postale : petit mot (résumé) de retour au verso. `compact` retiré d'AlbumStyledCard (plus rien à y alléger). ⚠️ Pas encore vérifié visuellement.

## Aperçus des photos choisies avant l'envoi (2026-11-27)

**Problème** : avec beaucoup de photos, la fenêtre « Ajouter des photos et vidéos » ramait fortement dès la sélection, avant tout envoi : chaque tuile affichait le fichier d'origine (`URL.createObjectURL`), que le navigateur décode en pleine résolution (12 Mpx ≈ 50 Mo en mémoire par photo). Même défaut sur la page d'envoi depuis le téléphone (QR code), où chaque vidéo se chargeait aussi.

**Correctif** :
- `useFileThumbnails` (`composables/photos/`) : miniature de 320 px de large (`createImageBitmap` réduit au décodage → petit JPEG), **deux à la fois**, et seulement pour les tuiles proches de l'écran (`IntersectionObserver`, marge 400 px) ; une tuile repartie hors écran avant son tour est abandonnée. L'image décodée est libérée aussitôt. Fichier que le navigateur ne sait pas lire (HEIC hors Safari) et vidéos : icône + nom du fichier.
- `UploadFilesGrid.vue` (`components/app/`) : grille commune (croix pour retirer avant l'envoi, statut pendant l'envoi), utilisée par **`ModalAddPhotos`**, **la création d'album** (`AddAlbumPage` : la liste de noms « Voir plus / Voir moins » devient la grille de miniatures) et **`PhoneUploadPage`**.
- L'envoi lui-même ne change pas. ⚠️ Pas encore vérifié dans le navigateur.
- **« Tout retirer »** (même jour, retour utilisateur) : au-dessus de la grille, à la création d'album et dans `ModalAddPhotos` (avant l'envoi) ; un premier clic demande confirmation (« Retirer les N fichiers choisis ? » Annuler / Tout retirer). `useFileThumbnails().releaseAll()` libère toutes les miniatures.
- **Visibilité choisie avant l'envoi** (même jour, retour utilisateur) : `UploadVisibilityPicker.vue` (Public / Abonnés / Privé) à la création d'album et dans `ModalAddPhotos`, pour toutes les photos et vidéos du lot. Seuls les choix permis par l'album sont proposés (album abonnés → abonnés ou privé ; album privé → privé seulement, message à la place des choix ; album partagé → pas de choix, toujours publiques). Par défaut : celle de l'album dans le modal, « Public » à la création (ramené au plafond de l'album). Serveur : champ facultatif `visibility` sur l'envoi classique (FormData), l'enregistrement de l'envoi direct (`direct-upload/register`) et l'envoi de vidéo ; `uploadVisibility()` (`lib/photoVisibility.ts`) le ramène dans ce qu'autorise l'album, sinon visibilité de l'album comme avant. Les photos sont donc insérées directement avec la bonne visibilité (jamais visibles un instant). Pas sur la page d'envoi par QR code (inchangée). ⚠️ Pas encore vérifié dans le navigateur ; tests de `photoVisibility.test.ts` ajoutés mais la suite ne se lance pas dans cet environnement (`vi` indéfini).
- **« Arrêter l'envoi »** (même jour, retour utilisateur) : `UploadStopButton.vue` (deux temps : « Arrêter l'envoi » → « Arrêter l'envoi ? Non / Oui, arrêter »), dans `ModalAddPhotos` (à côté de « Continuer en arrière-plan »), sur l'écran de progression de la création d'album, et dans la barre du bas (`AlbumUploadSnackbar`, via `albumUploadStore.stop` → `cancel` de l'envoi). Un `AbortController` est passé à `uploadPhotosToAlbum` (`signal`, vérifié avant chaque lot) et à `addVideosToVoyage` (avant chaque vidéo, et après sa préparation : vidéo préparée mais pas envoyée). Arrêt **à la fin du lot en cours** (6 photos au plus) pour ne pas laisser sur R2 des fichiers jamais enregistrés. Les photos déjà envoyées restent dans l'album. Modal : les fichiers envoyés quittent la sélection, les autres restent sélectionnés (message « Envoi arrêté : X fichiers ajoutés… ») ; création : toast « Album créé. Envoi arrêté : X photos sur N ajoutées », puis page de l'album. Les photos jamais parties ne comptent pas comme « non envoyées ». Pendant l'envoi, le choix de visibilité et « Tout retirer » ne sont pas affichés (étape de sélection seulement).
- **Bug trouvé lors des tests** (même jour) : après « Arrêter l'envoi » à la création, on revoyait la dernière étape (photos) au lieu de l'album. L'écran de progression disparaissait dès la fin de l'envoi et l'étape photos se réaffichait le temps d'ouvrir l'album. Corrigé (`AddAlbumPage.vue`, `isOpeningAlbum`) : écran de progression gardé jusqu'à l'album (« Ouverture de votre album… »), vidéos en échec sans effet sur la suite, `router.replace` vers l'album (un retour arrière ne rouvre pas l'assistant, d'où l'on pourrait créer un doublon). Retour au formulaire seulement si la création de l'album elle-même échoue.

## Suppression d'un album : retour à la liste des albums (2026-11-27)

Retour utilisateur : après « Supprimer l'album » depuis la page de l'album, on doit arriver sur la liste des albums. Avant : simple retour arrière (`router.back()`), qui menait ailleurs selon d'où l'on venait (fil, création d'album — désormais remplacée dans l'historique —, lien partagé…). Désormais `router.replace` vers `VOYAGES` du propriétaire de l'album (`ownerUsername`, sinon l'utilisateur connecté ; admin : liste du propriétaire). Le bouton « Retour à la bibliothèque » garde le retour arrière. La liste remplace l’entrée d’historique de l’album lui-même (`replaceCurrentPage`, `modalHistory.ts` : la sentinelle de la modale de confirmation est d’abord retirée, puis la page remplacée) : « retour » depuis la liste ramène à la page d’avant l’album, plus sur l’album supprimé. ⚠️ Pas encore vérifié dans le navigateur.

## Album « supprimé » toujours visible, sans ses images (2026-11-27)

**Bug trouvé lors des tests** : un album supprimé restait accessible par son lien, avec toutes ses infos mais sans images. La suppression (`deleteVoyage`, `routes/voyages.ts`) effaçait d'abord les fichiers sur R2 (un par un, parfois plusieurs minutes), puis l'album en base : la seconde étape a échoué (connexion à la base coupée lors d'un changement de réseau, cf. `db.ts`), et `deleteVoyageEndpoint` ne vérifiait pas la réponse → « Album supprimé » affiché quand même.

**Correctif** :
- Serveur : la base d'abord (transaction photos + album), puis les fichiers R2 **après la réponse**, 8 à la fois (`R2_DELETE_CONCURRENCY`) ; un échec côté R2 ne laisse qu'un fichier orphelin, signalé dans les logs. Suppression aussi beaucoup plus rapide pour l'utilisateur.
- Front : `deleteVoyageEndpoint` et `deleteVoyageNotesEndpoint` vérifient la réponse ; en cas d'erreur, toast et modal laissée ouverte pour réessayer (comportement déjà prévu par `ModalDeleteVoyage`).
- Album déjà dans cet état : le supprimer à nouveau (les fichiers absents de R2 ne bloquent pas).
- Durcissement du pool en même temps (`db.ts`) : `keepAlive`, `connectionTimeoutMillis` 10 s, `idleTimeoutMillis` 30 s, `pool.on('error')` (une connexion inactive coupée faisait planter le serveur).

## Écran « album introuvable » (2026-11-27)

Retour utilisateur : l'ancien message (« Cet album n'existe pas ou n'a pas pu être récupéré », en rouge, + « Retour à la bibliothèque » = retour arrière, inutile en arrivant par un lien copié) était peu engageant. Nouveau composant `AlbumNotFound.vue` (`views/voyagePage/components/`) : pile de trois polaroïds dessinée en CSS (celui du dessus = cadre vide en pointillés qui flotte doucement, coupé si « animations réduites »), titre, texte et actions selon le cas :
- **introuvable** (le serveur a répondu, 4xx) : « Album introuvable » — supprimé ou pas partagé avec vous ; boutons « Mes albums » (bibliothèque de l'utilisateur connecté) et « Explorer » ;
- **serveur injoignable** (pas de réponse ou 5xx) : « Impossible d'ouvrir l'album » ; « Réessayer » (recharge l'album) et « Mes albums » ;
- **visiteur non connecté** : « Album privé ou introuvable » ; « Se connecter », comme avant.
Pour distinguer les cas, `getVoyageByFolderFromDataVoyages` lève une `ApiError` (statut HTTP) et `useConsultVoyage` le reporte sur l'erreur (`status`). ⚠️ Pas encore vérifié dans le navigateur.

## Notifications retravaillées : écran plein écran sur mobile, filtres, sections (2026-11-30)

Retour utilisateur. Contenu commun au menu de la cloche (PC, `NotificationBell.vue`) et à l'écran du mobile : `NotificationsPanel.vue` (`components/app/`).
- **En-tête** : titre « Notifications » et icône réglages (→ Paramètres › Notifications) ; flèche de retour sur mobile, croix sur PC. **Plus de compteur de non lues, plus de « Tout supprimer » ni de « Tout lire »** : la suppression reste une par une (poubelle de la ligne).
- **Lu à la fermeture** : à l'ouverture, la pastille de la cloche disparaît (comme avant) ; les non lues gardent leur point pendant la visite (même en changeant de filtre) et passent toutes en lu quand on ferme (`closeList`, store).
- **Filtres** (`PmChip`) : Toutes · Social (abonnements, demandes, j'aime, commentaires) · Partages (albums partagés, plans de voyage, listes d'adresses) · Défi (badges et succès). Compte et admin : seulement dans « Toutes ». Filtre appliqué **côté serveur** (`GET /api/notifications?category=social|shared|challenge`, mêmes familles que les réglages du téléphone) ; remis à « Toutes » à chaque ouverture.
- **Sections** « Cette semaine » (7 derniers jours) / « Plus anciennes », titre affiché seulement si la section contient quelque chose. Pages de 30, bouton **« Voir plus »** (`?before=<id>` : suite après cette notification).
- **États vides** propres à chaque filtre (icône dans un rond + phrase) ; « Défi » propose « Jouer au défi ».
- **Mobile** : écran plein écran (`NotificationsScreen.vue`, layout) qui remplace le tiroir du bas. Pas une page à part : il s'ouvre **par-dessus la page en cours**, signalé dans l'URL (`?notifications=1`, `useNotificationsScreen.ts`) → le retour du téléphone et la flèche le ferment, la page dessous n'est ni rechargée ni remise en haut (`router/index.ts` ignore ce seul changement : pas de défilement, pas d'écran de chargement). Animation : l'écran arrive de la droite pendant que la page (et la barre du bas) part d'un tiers vers la gauche ; l'inverse au retour. Toucher une notification mène à sa page ; « retour » depuis celle-ci rouvre l'écran des notifications. Encart « Activer les notifications » gardé en haut de la liste.
- PC : toujours le menu déroulant, avec les mêmes changements.
⚠️ Pas encore vérifié dans le navigateur.

## Paramètres : bandeau collé sur fond primary (2026-11-30)

Retour utilisateur. `SettingsPage.vue` : un bandeau collé en haut, **toujours affiché** (PC et téléphone, liste comme écran de section), sur fond `primary` : flèche ← (`PmIconBtn`, ton clair) + titre « Paramètres ».
- Remplace le titre « Paramètres » de la liste mobile, l'en-tête « ‹ Paramètres » des écrans de section et, sur PC, le titre + bouton « Retour au profil ».
- Flèche : sur téléphone dans une section → retour à la liste (même logique qu'avant) ; sinon page précédente, ou le profil (`homeRoute()`) si on est arrivé directement sur `/parametres`.
- Mobile : plus de marge droite pour la pastille des notifications (remplacée par la bannière du haut, cf. section suivante).
⚠️ Pas encore vérifié dans le navigateur.

## Notifications : bouton « … » et mêmes règles partout (2026-11-30)

Retour utilisateur : « je ne veux pas de notif sur l'un et pas sur l'autre » — la cloche et le téléphone suivent désormais exactement les mêmes réglages.
- **Une seule règle** (`notificationWantedSql`, `backend/src/lib/notificationQuery.ts`) pour la liste de la cloche, son compteur, l'envoi sur le téléphone et la pastille de l'icône (`lib/push.ts`) : catégorie activée dans Paramètres › Notifications (`users.push_prefs`, mêmes 7 catégories qu'avant, catégorie SQL = `pushCategoryOf`) et auteur non masqué. Filtrage à la lecture : réactiver fait réapparaître les anciennes notifications.
- **Exceptions** : les demandes de suivi passent toujours (elles ne se traitent que depuis la notification) ; l'auteur d'une notification d'administration (signalement, demande d'inscription) ne se masque pas.
- **Bouton « … »** sur chaque notification (`NotificationRow.vue`, remplace la poubelle) : « Supprimer cette notification », « Ne plus recevoir <les j'aime / les commentaires / …> » (coupe la catégorie), « Ne plus recevoir les notifications de <Nom> ». Toast avec rappel « Réactivable dans Paramètres › Notifications » ; liste et compteur rechargés.
- **Personnes masquées** : table `notification_mutes (user_id, muted_user_id)` ; routes `GET /api/notifications/mutes`, `PUT|DELETE /api/notifications/mutes/:username`. Liste « Personnes masquées » avec « Réactiver » dans Paramètres › Notifications.
- Paramètres › Notifications : les réglages par catégorie se chargent même sur un navigateur sans notifications sur le téléphone (ils pilotent aussi la cloche) ; texte « Ces choix valent partout ».
⚠️ Pas encore vérifié dans le navigateur.

## Mobile : bannière du haut avec logo et cloche (2026-11-30)

Retour utilisateur. Sur téléphone (connecté), une bannière **non collée** en haut de chaque page : logo viseur + « PhotoMap » à gauche (`AppLogo`), cloche des notifications à droite (compteur rouge, ouvre l'écran des notifications). Elle part avec le défilement.
- `AppMobileHeader.vue`, placée dans `#main` par `AppLayoutDefault.vue` (au-dessus du bandeau premium et du bandeau « Albums de B ») ; hauteur 52 px + zone de l'encoche.
- **Aussi sur les pages carte / globe** (adresses, globe du profil, globe de la communauté), demande explicite : elles retirent sa hauteur (`--mobile-header-h`, posé par `AppLayoutDefault.vue`) comme celle du bandeau « Albums de B ».
- **Absente** du jeu du défi (plein écran) et des Paramètres (leur bandeau collé suffit, demande explicite).
- **Pastille flottante des notifications supprimée** (`AppNavMobile.vue`) ; décalages qu'elle imposait retirés : boutons de la carte des adresses, titre du globe de la communauté, en-tête collé du profil (`HomeStickyHeader.vue`), bandeau des Paramètres.
⚠️ Pas encore vérifié dans le navigateur.

## Logo : tuile crème partout (2026-11-30)

Retour utilisateur : le logo dans l'app porte le même fond que l'icône de l'app sur téléphone.
- `AppLogoMark.vue` : le dessin est posé par défaut sur la tuile de l'icône (carré aux coins arrondis, mêmes proportions que `public/favicon.svg`), couleur `pmLinen` (#f9ebd7, ajoutée à la palette). Sur la tuile, couleurs fixes quel que soit le thème. Prop `bare` pour retrouver le dessin seul (non utilisée pour l'instant).
- `AppLogo.vue` (logo + nom : bannière mobile, menu PC, pied de page, accueil, inscription) : tuile 1,2× la hauteur du nom.
- Partout ailleurs (chargement, démarrage du serveur, connexion, bandeau visiteur, envoi depuis le téléphone) : tuile automatiquement.
⚠️ Pas encore vérifié dans le navigateur.

## Mobile : glisser le doigt pour sélectionner plusieurs photos (2026-12-01)

Retour utilisateur : mêmes gestes que la galerie du téléphone. Dans la grille d'un album (mobile) et dans « Toutes mes photos » (mobile) :
- **Appui long puis glisser sans lever le doigt** : toutes les photos entre la première et celle sous le doigt sont cochées ; revenir en arrière rend aux photos quittées leur état d'avant.
- Appui long sur une photo **déjà cochée** (en mode sélection) : le glissé **décoche** au lieu de cocher. L'appui long marche donc aussi en mode sélection (avant, il était ignoré).
- Doigt près du **haut ou du bas** de l'écran : la page défile toute seule (plus vite près du bord) et la sélection suit.
- Album : seules les photos qu'on a le droit de sélectionner sont cochées (membre d'un album partagé : les siennes).
- Code commun `composables/photos/useTouchDragSelect.ts` (remplace les deux appuis longs écrits dans les pages ; cases repérées par `data-select-index`). « Toutes mes photos » garde affichée la photo où le geste a commencé, même sortie de l'écran (`cellOf`, `myPhotosLayout.ts`). « Tirer pour rafraîchir » ignore un geste déjà pris par le glissé.
⚠️ Pas encore vérifié dans le navigateur.

> ❌ **Retiré le 2026-12-04** (retour utilisateur : le glissé fonctionnait, mais les photos mettaient du temps à s'afficher cochées). Il reste l'appui long pour passer en mode sélection (et cocher la photo), puis un appui simple par photo. `useTouchDragSelect` remplacé par `composables/photos/useLongPressSelect.ts` (album et « Toutes mes photos ») ; `cellOf` supprimé ; grille de l'album : photos cochées repérées par un `Set` (`selectedSet`) plutôt qu'un tableau.

## Adresses : panneau « Adresses de la communauté » (2026-12-02)

Retour utilisateur : accéder aux adresses des autres était pénible (passage obligé par leur profil). Choix retenu parmi deux idées : un panneau depuis la page Adresses (l'idée d'une page « toutes les adresses de la communauté » avec « ajoutée par… » est gardée pour plus tard, quand il y aura assez de contenu).
- **Bouton** `mdiAccountMultiple` en tête des boutons de la carte (haut à droite), pour tout utilisateur connecté, sur ses adresses comme sur celles d'un autre — affiché même sans aucune adresse (carte non créée). Zoom Leaflet décalé d'un cran dessous.
- **Panneau à droite** (`AdressesCommunityPanel.vue`, 380 px sur PC, pleine largeur sur téléphone, fond assombri, Échap pour fermer) : recherche par nom (sans accents), puis « Vos abonnements » (comptes suivis) et « Autres membres ». Chaque ligne : avatar, nom, « 12 adresses · Paris, Lyon, Rome » (3 villes les plus représentées, le pays à défaut). Clic → page Adresses de la personne ; la personne affichée est surlignée ; chez quelqu'un d'autre, ligne « Mes adresses » en tête pour revenir.
- **Backend** `GET /api/addresses/owners` (connecté) : membres hors soi-même avec au moins une adresse visible, même règle que l'annuaire (`feedVisibilityScope`) — le compteur correspond à ce qu'affichera leur page. Tri : suivis d'abord, puis nombre d'adresses. Test `addresses.getOwners.test.ts`.
⚠️ Pas encore vérifié dans le navigateur.

### Retour utilisateur, suite : filtres repliés par défaut (PC)
- Le panneau de filtres de la page Adresses (PC) est **replié à chaque arrivée** : bouton rond `mdiTune` en haut à gauche de la carte (juste après la sidebar de profil), avec une pastille indiquant le nombre de filtres actifs. Ouvert, le panneau reprend sa place à gauche ; une croix dans son en-tête (prop `closable` de `AdressesSideFilter.vue`) le replie. Masqué en `v-show` (pas démonté). Le cadrage de la carte ne réserve plus les 300 px du panneau quand il est replié.
- Téléphone : inchangé (déjà replié, bouton Filtres en bas à gauche).
⚠️ Pas encore vérifié dans le navigateur.

### Retour utilisateur, suite : cartes Explorer dans le panneau, boutons plus visibles, retour vers ses adresses
- **Panneau « Adresses de la communauté »** : chaque membre est affiché avec la carte de l'annuaire Explorer (`ExploreUserCard.vue` : vitrine en carrousel, photo de profil, badges, bio, centres d'intérêt), complétée en bas par « 12 adresses · Paris, Lyon, Rome ». Clic → ses adresses (nouvelles props `to` et `current` + emplacement `footer` sur la carte ; Explorer inchangé). Backend : vitrine + badges sortis de `users.list` dans `lib/userSummaries.ts` (`buildUserSummaries`), réutilisé par `GET /api/addresses/owners`.
- **Boutons communauté et filtres (PC)** : verts pleins (`solid`) en 44 px au lieu de boutons blancs de 36 px ; pastille rouge du nombre de filtres actifs. Zoom Leaflet redescendu en conséquence.
- **Retour** : les adresses d'un autre ouvertes depuis le panneau portent `?retour=adresses` (`adressesBackLink.ts`) ; la flèche du bandeau (`ProfileContextBar.vue`) ramène alors à **ses propres adresses** au lieu du profil de la personne. Sans ce paramètre (lien partagé, venue depuis le profil), comportement inchangé.
- Tests backend : à lancer depuis `C:\…` (lettre de lecteur en majuscule) — depuis `c:\…`, vitest échoue sur tous les fichiers (« reading 'config' », double chargement du module sous Windows).
⚠️ Pas encore vérifié dans le navigateur.
- Suite : dans le panneau, une carte **sans vitrine** n'a plus de couverture du tout : photo de profil (56 px au lieu de 76) directement en haut de la carte (prop `hideEmptyCover` d'`ExploreUserCard.vue`). Les cartes avec vitrine gardent leur carrousel. Explorer inchangé (grille alignée).
- Suite : la carte d'Explorer est **remplacée** dans le panneau par une carte en ligne dédiée (`AdresseOwnerCard.vue`) : photo de profil (52 px) à gauche ; à droite, le nom en haut collé à la photo, puis @pseudo, badges, bio (2 lignes), 3 centres d'intérêt au plus et « 📍 12 adresses · Paris, Lyon ». Plus de vitrine (le serveur ne la cherche plus pour ce panneau : option `withFeaturedPhotos: false` de `buildUserSummaries`). `ExploreUserCard.vue` revenue à son état d'origine (seul reste le commentaire déplacé dans la racine).

## Adresses : « Ajouter à mes adresses » reprend liens et photos (2026-12-04)

Retour utilisateur : en ajoutant l'adresse de quelqu'un d'autre, reprendre aussi le site web, le lien Google Maps et les photos.
- **Formulaire** (`ModalAddAdresse.vue`, nouvelle prop `copyFrom` passée par `AdresseCardSidebar.vue`) : site web et lien Maps pré-remplis ; photo principale et photos supplémentaires de la source affichées dans le champ photos, chacune retirable (et la principale remplaçable). Choisir un autre lieu via « Rechercher un autre lieu » efface liens et photos copiés. Description, points forts et notes restent vides (avis personnels).
- **Serveur** (`POST /api/addresses`, champ `copyFrom: { addressId, mainPicSrc, additionalPicsSrc }`) : `copySourcePhotos` vérifie que le visiteur peut voir l'adresse source et ne copie que des photos qui lui appartiennent, puis les **copie sur R2** dans `photos/adresses/{nouvel id}/` (`copyEntityPhotoOnR2`, sans retéléchargement) — copie indépendante, qui survit à la suppression de l'adresse d'origine. Une copie ratée est sautée. Les photos de voyages liées à l'adresse ne sont pas reprises. Test `addresses.copyPhotos.test.ts`.
⚠️ Pas encore vérifié dans le navigateur.

### Retour utilisateur : tiroir de filtres qui clignote au retour vers ses adresses (2026-12-04)
- Adresses de B → retour arrière vers ses adresses : le tiroir de filtres (`AppSidebar.vue`) s'ouvrait brièvement puis se refermait. Cause : `router.beforeEach` **forçait l'ouverture** du tiroir quand on restait sur une route du même nom (ici `/u/B/adresses` → `/u/A/adresses`). Désormais il est fermé à tout changement de page (nom **ou** chemin différent) et laissé tel quel pour un simple changement de query.
⚠️ Pas encore vérifié dans le navigateur.

## Couverture d'album : seulement une photo aussi ouverte que l'album (2026-12-04)

**Retour utilisateur** : album public vidé puis rempli de nouveau, la première photo étant « abonnés seulement » : elle devenait la couverture automatiquement (sans être marquée comme telle dans l'album).

- **Règle** (`canBeAlbumCover`, `backend/src/lib/photoVisibility.ts`) : album public → photo publique seulement ; album abonnés → photo publique ou abonnés ; album privé → n'importe laquelle. Jamais une vidéo.
- **Choix automatique** (`refreshAlbumCover`) : garde la couverture actuelle si elle reste possible, sinon prend la première photo possible dans l'ordre de l'album, sinon pas de couverture. Met à jour `voyages.picture` **et** `photos.isMain` (la photo choisie est bien marquée « couverture » dans l'album). Appelé à l'ajout de photos dans un album sans couverture, à la suppression d'une photo, au déplacement de photos (album d'origine et album cible), au départ d'un membre d'un album partagé, au changement de visibilité de photos et au changement de visibilité de l'album.
- **Choix manuel** : le serveur refuse une photo trop restreinte (`reason: 'cover_visibility'`) ; la fenêtre « Photo de couverture » grise ces photos avec un cadenas et une phrase d'explication.
- La page de l'album relit la couverture quand celle-ci change à cause d'un changement de visibilité.
- **Albums existants** : au démarrage du serveur (`initDb`), les albums dont la couverture est moins ouverte que l'album reçoivent la première photo possible (idempotent).

## Fix : page blanche au rechargement d'un album sur PC (2026-12-04)

**Symptôme** (site en ligne) : recharger la page d'un album donnait une page blanche, sans erreur dans la console ni requête en échec ; un rechargement forcé réparait. Le message « Banner not shown: beforeinstallprompt… » n'y était pour rien (simple information, invitation à installer gardée pour plus tard).

**Cause** : `leaflet.markercluster` (format UMD) lit `window.L` sans importer Leaflet. Le build le plaçait dans un petit fichier sans dépendance, exécuté aussitôt, alors que Leaflet était dans un fichier qui dépend du fichier principal, lui-même encore en attente de ses `await import` (main.ts). Avec les fichiers servis par le cache, markercluster passait avant Leaflet → « L is not defined » au chargement de la page d'album → navigation de départ abandonnée sans message (route vide = page blanche, `data-pm-booted` déjà posé donc pas de filet).

**Correctif** (`vite.config.ts`, `build.rollupOptions.output.manualChunks`) : Leaflet et markercluster (y compris les modules qui les exécutent) dans un même fichier `leaflet`, Leaflet en premier ; utilitaires commonjs dans leur propre petit fichier. Vérifié avec un navigateur automatisé et les mêmes en-têtes de cache que Cloudflare : sans le correctif, page blanche dès le 2e rechargement ; avec, 16 rechargements sur 16 corrects.

## Suppression de plusieurs photos : continue en arrière-plan (2026-12-04)

**Retour utilisateur** (PC) : pendant la suppression d'une sélection, un clic à côté du modal le fermait et la suppression semblait s'arrêter. En réalité elle continuait sans rien afficher (grille mise à jour seulement à la fin), et sa fin fermait « le modal ouvert », éventuellement un autre.

- Modal refermé pendant la suppression : la progression passe dans la barre du bas de l'ajout de photos (`AlbumUploadSnackbar.vue`, `albumUploadStore` avec `kind: 'delete'`), « N / total photos supprimées… », barre rouge et bouton « Arrêter » (après la photo en cours, sans confirmation). Bilan à la fin (supprimées, échecs, arrêt), qui disparaît seul sans échec.
- Modal resté ouvert : comportement inchangé (progression dans le modal, message en bas à la fin).
- La fin d'une suppression en arrière-plan ne ferme plus de modal ; la grille (album ou « Toutes mes photos ») est mise à jour à la fin, et un rechargement de l'onglet pendant la suppression est signalé par le navigateur.

## PC : Maj + clic pour sélectionner une plage de photos (2026-12-07)

Page d'un album et « Toutes mes photos » : en mode sélection, **Maj + clic** sur une photo (ou sa case ronde) coche toutes les photos entre la dernière cliquée et celle-ci, dans l'ordre affiché. La plage s'ajoute à la sélection (rien n'est décoché) ; la photo cliquée devient le nouveau point de départ. Dans un album, les photos non sélectionnables (celles des autres dans un album partagé) sont sautées. Hors mode sélection, Maj + clic ouvre la photo comme un clic normal.

## Albums : photos des plus anciennes aux plus récentes par défaut (2026-12-07)

**Retour utilisateur** : le tri par défaut d'un album passe de « Plus récentes d'abord » à « Plus anciennes d'abord » (`voyages.photo_sort` défaut `'date-asc'`). Migration unique au démarrage (`server.ts`) : tant que la colonne garde l'ancien défaut `'date-desc'`, tous les albums en `'date-desc'` passent en `'date-asc'` (ordres personnalisés inchangés), puis le défaut change. Option « Plus anciennes d'abord » listée en premier ; aide « Gérer les photos » réécrite une fois (`help_seed_photo_sort_v2`).
