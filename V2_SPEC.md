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
- `PATCH /api/users/me` utilisait `COALESCE($1, display_name)` pour ne modifier que les champs fournis — mais un champ *fourni vide* (ex. "Nom affiché" laissé vide dans la modale, cas réel de l'admin dont `display_name` n'avait jamais été défini) et un champ *omis* sont tous les deux représentés par la même valeur JS, donc `COALESCE` ne pouvait pas les distinguer : sauvegarder juste la bio écrasait aussi `display_name` avec une chaîne vide, cassant le repli `displayName ?? username` partout (titre du hero vide, avatar affichant "?"). Trouvé en testant le flux réel dans le navigateur (pas juste via curl), corrigé en construisant la requête `UPDATE` dynamiquement pour ne `SET` que les champs réellement présents dans le body, et en normalisant une valeur vide en `NULL` (repli explicite) plutôt qu'en la stockant telle quelle.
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

---

## Phase 4 — Demande d'ami + visibilité "amis"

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
- Pas d'overlay like/cœur directement sur les grilles (`mainPicturesPage`, galerie masonry de `voyagePage`) — l'intégration s'est concentrée sur les deux endroits où on regarde vraiment *un* contenu à la fois : le haut de la page d'un voyage (comme les kudos Strava sur une activité) et le panneau d'info d'une photo ouverte (`PhotoInfo`, dans `ModalOpenPhoto`). Afficher un cœur par vignette dans une grille de 100+ photos aurait demandé un vrai travail de layout (overlay par carte, état par photo) pas justifié tant que l'usage réel des likes n'est pas observé. La route `POST /api/likes/summary/batch` existe déjà côté API pour ce cas, prête à être branchée si le besoin se confirme — même logique que les pages followers/following et l'inbox de demandes d'ami, déjà déférées en Phases 3/4.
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
