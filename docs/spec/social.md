# Relations et interactions

> Abonnements, likes, commentaires, messagerie, visibilité « abonnés ».
> Entrées dans l'ordre où elles ont été ajoutées. Sommaire général : [README.md](README.md).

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

## Retour utilisateur : compteur de commentaires + modification des siens + suppression sur ses propres albums

> ✅ **Fait et testé** (Playwright, deux comptes jetables — propriétaire d'album + un autre utilisateur qui commente — puis un troisième compte pour vérifier la modification : compteur affiché avant dépliage, icônes crayon/croix correctement réparties selon qui peut faire quoi, suppression du commentaire d'autrui par le propriétaire vérifiée, modification de son propre commentaire vérifiée avec le texte réellement mis à jour et le marqueur "(modifié)").

Bonne nouvelle en creusant : le backend (`comments.ts`) gérait déjà **entièrement** les trois règles demandées — modification réservée à l'auteur (+ admin), suppression autorisée pour l'auteur, le propriétaire de l'album concerné, ou un admin (`getTargetOwnership` recalculé à chaque requête, pas de confiance aveugle dans ce que le frontend prétend). Le service frontend (`commentsService.ts`) avait même déjà une méthode `update()` prête à l'emploi. Il ne manquait que le câblage côté UI.

- **Compteur affiché sur le bouton "Commentaires"** : `VoyageConsultPage.vue` charge maintenant le nombre de commentaires dès l'ouverture de la page (pas besoin de déplier le fil, qui ne se monte — et donc ne charge ses propres commentaires — qu'une fois déplié). `CommentThread.vue` émet ensuite un événement (`count-change`) à chaque changement de sa propre liste de commentaires (`watch` sur le tableau), pour que le compteur du bouton reste synchronisé une fois le fil déplié, sans dépendre d'un rechargement.
- **Modifier son propre commentaire** : nouvelle icône crayon à côté de la croix de suppression, visible uniquement sur ses propres commentaires (`comment.username === currentUsername`, + admin). Édition en ligne (le texte devient un `textarea` pré-rempli avec Enregistrer/Annuler) plutôt qu'une popup séparée. Un badge "(modifié)" apparaît à côté de la date une fois édité (le backend renvoyait déjà `editedAt`, jamais affiché jusqu'ici).
- **Le propriétaire de l'album peut supprimer les commentaires des autres** : la logique de `CommentThread.vue` le permettait déjà via sa prop `isTargetOwner`, jamais transmise depuis la page de détail d'un album. Pour la renseigner correctement, la réponse de `GET /api/voyages/by-folder/:folder` inclut désormais le nom d'utilisateur du propriétaire de l'album (`ownerUsername`, via une jointure sur `users` — donnée non sensible, déjà visible ailleurs comme l'URL du profil). `VoyageConsultPage.vue` compare ce nom à l'utilisateur connecté (`isOwnAlbum`) et le transmet à `CommentThread`.
- **Portée délibérément limitée** : le propriétaire de l'album peut supprimer un commentaire d'autrui, mais pas le modifier — cohérent avec ce que le backend autorisait déjà et avec ce qui a été demandé (modifier le contenu de quelqu'un d'autre n'aurait pas de sens).

## Retour utilisateur : icônes modifier/supprimer d'un commentaire déplacées à côté de la date

> ✅ **Fait et testé** (Playwright, capture d'écran du fil de commentaires : icônes crayon/croix directement à droite de la date, resserrées).

Demande : les icônes crayon (modifier) et croix (supprimer) d'un commentaire, jusque-là en bout de ligne, devaient être déplacées juste après la date, avec un espacement resserré. `CommentThread.vue` : le bloc d'icônes (`v-if="editingId !== comment.id && (canEdit(comment) || canDelete(comment))"`) a été repositionné dans la même ligne flex que le nom d'auteur et la date, juste après `formatCommentDate`, avec `class="ga-1 ml-n1"` pour un espacement serré plutôt que poussé à droite par `justify-space-between`.

## Retour utilisateur : limite de caractères et de lignes sur le champ Commentaire

> ✅ **Fait et testé** (Playwright, compte jetable : collage de 600 caractères tronqué à 500 avec compteur "500 / 500" visible, collage de 8 lignes tronqué à 6 ; API testée en direct — requête de 600 caractères et requête de 8 lignes toutes deux rejetées en 400 avec le message d'erreur attendu, requête valide acceptée en 201).

Même demande et même mécanique que pour le champ Résumé ([[Retour utilisateur : limite de caractères et de lignes sur le champ Résumé]] plus haut) : 500 caractères, 6 lignes maximum.

- Réutilisation directe des props `maxLength`/`maxLines` de `BaseInputTextarea.vue` (déjà existantes, aucune modification du composant partagé) : `:max-length="500" :max-lines="6"` ajoutés aux deux `BaseInputTextarea` de `CommentThread.vue` — le champ de nouveau commentaire et le champ d'édition en ligne d'un commentaire existant.
- **Défense en profondeur côté backend** (`comments.ts`) : nouvelle fonction `validateCommentBody()` (`COMMENT_MAX_LENGTH = 500`, `COMMENT_MAX_LINES = 6`), appelée dans `create` et `update`, juste après la vérification "commentaire non vide" déjà existante.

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

## Retour utilisateur : likes/commentaires à droite des détails sur PC + pop-up "qui a liké"

> ⚠️ **Disposition remplacée** — voir plus bas "Retour utilisateur : commentaires repassés sous les détails + hauteur calée sur la photo" : retour à une colonne unique (commentaires sous les détails, plus à droite), avec hauteur calée sur la photo et défilement interne. Le pop-up "qui a liké" décrit ci-dessous est inchangé.

> ✅ **Fait et testé** (Playwright, compte jetable avec un deuxième compte likant sa photo : capture d'écran du modal photo confirmant la disposition à deux colonnes sur PC (détails à gauche, likes + commentaires à droite, séparateur vertical) ; clic sur le nombre de likes ouvrant bien un pop-up listant l'utilisateur ayant liké, aussi bien depuis une photo que — même composant partagé `LikeButton.vue` — depuis un album).

**Disposition PC** : `PhotoInfo.vue` (panneau du modal photo, `ModalOpenPhoto.vue`) restructuré en deux colonnes sur desktop uniquement (`useDisplay().mobile` — la feuille mobile, déjà empilée verticalement par nécessité d'espace, reste inchangée) : `.photo-details-col` (date, heure, appareil, carte) à gauche, `.photo-social-col` (likes + fil de commentaires) à droite avec un séparateur vertical. Le panneau `.photo-info` élargi en conséquence (`ModalOpenPhoto.vue`, de `clamp(300px, 20vw, 600px)` à `clamp(480px, 34vw, 760px)`) pour laisser la place aux deux colonnes sans les comprimer.

**Pop-up "qui a liké"** : nouveau `GET /api/likes/users` (même contrôle de visibilité que `summary` — pas d'exposition de la liste sur du contenu qu'on ne pourrait pas voir), nouveau `ModalLikersList.vue` (même patron que `ModalFollowList.vue` — avatar, nom, clic vers le profil). `LikeButton.vue` scindé en deux zones cliquables indépendantes : l'icône cœur (toggle le like, comportement inchangé) et le nombre à côté (ouvre désormais le pop-up plutôt que de togger le like comme avant — un seul bouton faisait les deux). Un seul composant `LikeButton.vue`, déjà partagé entre `VoyageConsultPage.vue` (likes d'album) et `PhotoInfo.vue` (likes de photo) : le changement s'applique aux deux sans duplication.

## Retour utilisateur : nom/avatar d'un commentaire cliquables vers le profil de son auteur

> ✅ **Fait et testé** (Playwright, deux comptes jetables : clic sur le nom du commentateur puis, séparément, clic sur son avatar — les deux amènent bien sur `/u/<username>`).

`CommentThread.vue` : nom et avatar de chaque commentaire (déjà présents, non-interactifs) rendus cliquables (`cursor-pointer`), tous deux appelant `goToProfile(comment)` → navigation vers `RouteName.USER_PROFILE`. `modalStore.close()` appelé avant la navigation pour ne pas laisser la modale ouverte par-dessus le profil quand ce fil de commentaires est affiché dans `ModalOpenPhoto` (sans effet quand il est affiché en ligne sur la page d'un album, hors modale).

## Bugs trouvés par l'utilisateur : notification de demande de follow en double + compteur d'abonnés pas à jour en direct

> ✅ **Fait et testé** (comptes jetables : séquence exacte rapportée — demande de B vers A (privé) → annulation → nouvelle demande — A n'a plus qu'**une seule** notification `follow_request`, contre deux avant correctif ; acceptation vérifiée en curl comme en Playwright (déjà sur son propre profil, dropdown de notifications, clic "Accepter") — compteur "abonnés" passé de 0 à 1 sans rechargement de page).

1. **Notification de demande de follow dupliquée** : _"User B demande à me follow puis annule sa demande. Il re demande à follow ensuite. Je me connecte : j'ai 2 notif de follow de user B."_ Root cause : annuler une demande (`unfollow` sur une relation encore `pending`) supprimait bien la ligne `follow_requests`, mais jamais la notification `follow_request` déjà écrite au moment de l'envoi — elle restait affichée indéfiniment, périmée. Renvoyer la demande créait une **deuxième** notification, la première n'ayant jamais été nettoyée. Corrigé (`backend/src/routes/users.ts`, `unfollow`) : si une demande en attente était bien annulée, sa notification associée (`recipient=cible, actor=demandeur, type='follow_request'`) est supprimée avec.
2. **Même nettoyage appliqué à l'acceptation/au refus** (`respondFollowRequest`), par cohérence — sinon la notification "souhaite vous suivre" restait affichée indéfiniment à côté de la notification "vous suit" créée par l'acceptation, alors que la demande est déjà traitée.
3. **Compteur d'abonnés pas mis à jour en direct** : _"J'accepte sa demande : j'ai encore 0 abonnés tant que je recharge pas la page."_ La page de profil charge son `profile.followerCount` une fois au montage — accepter une demande depuis la cloche de notifications (accessible depuis n'importe quelle page, y compris son propre profil déjà affiché) ne le rafraîchissait jamais. Corrigé via l'event bus existant : nouvel évènement `EventBusName.FOLLOWERS_CHANGED`, émis par `NotificationRow.vue` après une acceptation réussie, écouté par `HomePage.vue` (uniquement si on consulte bien son propre profil) pour recharger le profil et refléter le nouveau compteur sans rechargement manuel.

## Retour utilisateur : placeholder du champ commentaire toujours visible, en italique et gris

> ✅ **Fait et testé** (compte jetable : attribut `placeholder` confirmé à "Ajouter un commentaire..." ; style calculé du pseudo-élément `::placeholder` confirmé `font-style: italic`, `color: rgba(0, 0, 0, 0.6)` **sans** avoir focus le champ ; capture d'écran à l'appui).

`CommentThread.vue` est le seul et unique endroit dans l'app où ce champ existe (partagé entre les commentaires d'album et de photo) — un seul point de correction suffit pour "tous les cadres pour ajouter un com".

1. **Texte** : "Écrire un commentaire..." → "Ajouter un commentaire...".
2. **Toujours visible sans focus** : par défaut Vuetify masque le placeholder d'un `v-textarea` tant que le champ n'a pas le focus (dès qu'un label existe, même vide comme ici). Nouveau prop `persistentPlaceholder` ajouté à `BaseInputTextarea.vue` (répercuté sur `:persistent-placeholder` du `v-textarea` sous-jacent, `false` par défaut pour ne rien changer aux autres usages de ce composant partagé), activé uniquement sur le champ de saisie de commentaire.
3. **Italique + gris** : nouvelle classe `.comment-input` sur ce champ, avec un style scoped ciblant `:deep(textarea::placeholder)` — couleur `rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity))` (même convention que `.text-medium-emphasis` déjà utilisée ailleurs dans l'app, s'adapte donc automatiquement au thème clair/sombre) plutôt qu'une couleur grise fixe.

## Retour utilisateur : commentaires repassés sous les détails + hauteur calée sur la photo

> ✅ **Fait et testé** (compte jetable, photo avec 15 commentaires : capture d'écran confirmant une seule colonne (date/appareil/carte/actions puis likes+commentaires en-dessous) ; hauteur du panneau mesurée strictement égale à celle de la photo (760px des deux côtés, écart 0px) ; défilement interne vérifié — `scrollTop` passé de 0 à 743 par script, 15ᵉ commentaire et champ de saisie devenus visibles dans le panneau — pendant que `window.scrollY` restait à 0 et que la photo ne bougeait pas ; feuille mobile (bottom-sheet, déjà en une colonne) confirmée inchangée).

Retour à une colonne unique dans `PhotoInfo.vue` (desktop comme mobile) : les deux colonnes "détails à gauche / likes+commentaires à droite" introduites plus tôt cette session sont annulées — commentaires repositionnés sous les détails techniques et les boutons d'action, comme avant cette itération.

**Hauteur calée sur la photo + défilement interne** (`ModalOpenPhoto.vue` + `PhotoInfo.vue`), le point délicat de cette demande :

1. `.photo-content` (la ligne flex contenant `.photo-frame` et `.photo-info`) passe de `align-items: center` à `stretch`, pour que le panneau d'infos soit étiré à la hauteur de son voisin plutôt que centré avec du vide autour.
2. **Piège rencontré** : `stretch` seul ne suffit pas — sans borne explicite, la hauteur "auto" de la ligne se cale sur le contenu le _plus haut_ des deux enfants. Avec beaucoup de commentaires, `.photo-info` (non borné) devenait plus haut que la photo, et `stretch` étirait alors `.photo-frame` — donc la photo elle-même — pour l'égaler, avec un rendu incohérent (grande zone vide sous l'image) et sans aucun scroll réel (le panneau grandissait pour tout contenir plutôt que de scroller). Corrigé en plafonnant explicitement `.photo-content` et `.photo-frame` à `max-height: 80vh` (même plafond que `.photo-img`) : la ligne retrouve sa hauteur pilotée par la photo, et `.photo-info` (`height: 100%`) est étiré pour l'égaler exactement.
3. Cette chaîne de hauteurs à 100% doit ensuite traverser les éléments internes de Vuetify (`v-expansion-panels` → `v-expansion-panel` → `v-expansion-panel-text` → `v-expansion-panel-text__wrapper`, ciblés en `:deep()` depuis `PhotoInfo.vue`, tous mis en `flex: 1 1 auto; min-height: 0`) jusqu'à un nouveau conteneur `.photo-info-scroll` — seul élément qui scrolle réellement (`overflow-y: auto`), enveloppant tout le contenu du panneau (détails, actions, likes, commentaires). Gating desktop uniquement (`!mobile`, comme le reste du fichier) — la feuille mobile garde son propre scroll de bas en haut, inchangé.

## Signalement utilisateur : album "abonnés seulement" visible par un non-abonné — non reproduit, + badge de visibilité sur les cartes d'album

**Investigation du signalement** : reproduction tentée avec deux comptes jetables A (non abonné) et B (propriétaire) — album de B créé public, vérifié visible par A (liste `GET /api/voyages?username=B` et détail `GET /api/voyages/by-folder/:folder`), puis basculé en "Abonnés" via un vrai `PUT /api/voyages/:id` (le même endpoint que le modal d'édition réel, pas un contournement SQL), et revérifié : dans les deux cas (liste et détail), A ne voit plus l'album (`[]` / 404) une fois la visibilité changée. `visibilityScope`/`canView` (`backend/src/lib/ownership.ts`) et la cascade de visibilité vers les photos (`modifyVoyageInDataVoyages`, `voyages.ts`) se sont comportés correctement à chaque étape testée — **aucune fuite reproduite côté backend**. Hypothèse la plus probable, non vérifiable sans plus de détails : un onglet de A resté ouvert sur la liste AVANT le changement de visibilité par B, non rafraîchi ensuite (la donnée en mémoire côté client ne se met pas à jour toute seule sans rechargement). Signalé à l'utilisateur pour confirmation/repro plus précise si le problème persiste malgré le badge ci-dessous, qui devrait au moins rendre le diagnostic visuel immédiat.

> ⚠️ **Bug de fiabilité trouvé et corrigé en cours de route (sans rapport avec le signalement initial)** : `getVoyageByIdFromDataVoyages` (`GET /api/voyages/:id`) faisait `parseInt(id)` sans jamais vérifier le résultat, puis interrogeait Postgres avec ce NaN — sans try/catch autour du handler, l'exception Postgres (`invalid input syntax for type integer: "NaN"`) n'était rattrapée nulle part et **faisait planter tout le processus backend**, coupant l'accès à l'API pour tous les utilisateurs en même temps. Déclenché par accident pendant cette investigation (une requête `/api/voyages/<un-nom-de-dossier>` non numérique tombe sur cette route faute de correspondance plus spécifique). Corrigé par une garde `Number.isFinite(voyageId)` → 400 propre au lieu du crash.

**Badge de visibilité sur chaque carte d'album** (`VoyageCard.vue`) : petit `v-chip` arrondi (masqué sur la page de consultation d'un album, `isVoyageConsultPage`, où le contexte est déjà explicite) — cadenas grand ouvert vert "Public" (`mdiLockOpenVariantOutline`), cadenas mi-ouvert orange "Abonnés seulement" (`mdiLockOpenOutline`), cadenas fermé rouge "Privé" (`mdiLockOutline`), retombe sur "Public" si `visibility` est absent (même défaut que `normalizeVisibility` côté backend). Testé avec les 3 états sur les cartes du propriétaire — capture d'écran à l'appui pour les trois. **Repositionné juste après** (retour utilisateur) : d'abord affiché au-dessus de la carte, déplacé à côté du titre de l'album (sur la photo de couverture) avec un fond gris translucide fixe (`rgba(120,120,120,0.35)`, `v-chip variant="text"` pour le texte/icône dans la couleur de visibilité sans fond Vuetify propre) — lisible sur n'importe quelle photo de couverture, claire ou sombre, sans jamais imposer un fond plein coloré.

## Retour utilisateur : refonte de la liste abonnés/abonnements, confirmations de déconnexion et désabonnement, divider orphelin sur profil complet

> ✅ **Fait et testé** (deux comptes jetables A/B, A abonné à B : liste "Abonnements" de A confirmée avec le nouveau design — titre centré, croix de fermeture en cercle sombre flottant, avatar gris par défaut si pas de photo, bouton pilule gris clair ; confirmation de désabonnement testée à la fois depuis cette liste et depuis la barre de stats du profil de B — annulation confirmée sans effet, confirmation testée avec un **bug de course trouvé et corrigé en cours de route** (voir plus bas) ; confirmation de déconnexion testée depuis `/parametres` — modal affichée, token toujours présent tant que non confirmé ; divider du profil confirmé disparu une fois les 7 étapes de complétion du profil réellement complétées (compte de test avec displayName/avatar/couverture/bio/intérêts/album/adresse tous renseignés), toujours présent sur un profil incomplet — capture d'écran à l'appui pour chaque cas).

**1. Refonte de `ModalFollowList.vue`** (liste abonnés/abonnements, ouverte depuis la barre de stats du profil et depuis `SettingsAccountOptions.vue`) : `BaseDialog` reçoit désormais `card-class="follow-list-card rounded-xl"` et `card-style="width: 440px; max-width: 92vw"` (le prop `width` qu'elle recevait avant n'existait pas sur `BaseDialog` et n'avait donc jamais eu d'effet — `v-dialog` est câblé en dur sur `width="auto"` dans ce composant partagé). Titre centré et croix de fermeture transformée en cercle sombre flottant en haut à droite, en ciblant le bouton de fermeture déjà rendu par `BaseDialog` via `:deep(.follow-list-title .v-btn)` — pas de modification de `BaseDialog.vue` lui-même (partagé par de nombreuses autres modales, trop risqué à changer globalement pour un seul cas). Lignes de la liste : espacement généreux (`ga-3`, padding par ligne), coins arrondis (`border-radius: 16px`), avatar par défaut passé d'une initiale colorée à une icône silhouette grise (`mdiAccountCircle` sur fond `grey-darken-2`) quand pas de photo, bouton d'action reskiné en pilule gris clair (`rounded-pill`, `color="grey-lighten-3"`) plutôt qu'un bouton outlined rectangulaire.

**2. Confirmation avant déconnexion** — nouveau `src/components/app/ModalConfirmLogout.vue` (même patron que `ModalDeleteVoyage.vue` : icône dans un cercle teinté, titre + sous-texte centrés, paire de boutons Annuler/Confirmer), câblé aux 3 endroits qui appelaient `authStore.logout()` directement sans aucune confirmation : `AppNavDesktop.vue`, `AppNavMobile.vue` et `SettingsPage.vue` — tous passent maintenant par `modalStore.open({ component: ModalConfirmLogout, componentProps: { onConfirmed: () => { authStore.logout(); router.push(...) } } })`.

**3. Confirmation avant désabonnement** — nouveau `src/components/app/ModalConfirmUnfollow.vue`, même patron, câblé aux deux endroits qui désabonnent réellement : le bouton "Ne plus suivre" de `HomeFollowBar.vue` (interception dans `HomePage.vue`, `onToggleFollow` — seule la transition `'following' → 'none'` est confirmée ; suivre, ou annuler une demande encore `'pending'`, restent immédiats sans friction) et le bouton "Ne plus suivre" de `ModalFollowList.vue` (ouvert `{ stacked: true }` par-dessus la liste, puisque chaque ligne de cette liste en mode "following" est par définition un désabonnement).

**Bug de course trouvé et corrigé pendant les tests** : `modalStore`'s `open(state, { stacked: true })` ne préserve pas l'instance Vue déjà montée de la modale empilée — au `close()`, il ne fait que réassigner un descriptif `{component, componentProps}`, ce qui démonte/remonte réellement `ModalFollowList` (et relance donc son propre chargement de la liste, `onMounted(load)`). Le premier jet de `ModalConfirmUnfollow` fermait la modale (`close()`) puis appelait `onConfirmed()` en fire-and-forget — la requête de désabonnement et le rechargement de la liste démarraient donc en parallèle, sans garantie d'ordre : si le rechargement gagnait la course, la ligne désabonnée restait affichée (les compteurs, eux, se mettaient bien à jour via le callback `onChanged`, partagé et non affecté par le remount — d'où un état visuellement incohérent, compteur à jour mais ligne encore présente). Corrigé en rendant `confirm()` `async` et en attendant `await props.onConfirmed()` avant d'appeler `close()` — le désabonnement est donc bien persisté côté serveur avant que la liste ne se recharge.

**4. Divider orphelin quand le profil est déjà complet** — `HomePage.vue` affichait un `<v-divider>` entre la barre de stats et la section "Complétez votre profil" inconditionnellement dès `isOwnProfile` vrai, sans jamais regarder si cette section avait quelque chose à afficher en dessous ; `HomeProfileCompletion.vue` se contentant de ne rien rendre du tout une fois les 7 étapes complètes (`v-if="!allComplete"` sur sa racine), le divider se retrouvait à flotter seul, juste au-dessus du carrousel de photos. Logique de complétion extraite dans un helper partagé, `src/views/homePage/helpers/profileCompletion.ts` (`isProfileComplete(profile)`, mêmes 7 critères qu'avant, maintenant une seule source de vérité) — réutilisée à la fois dans `HomeProfileCompletion.vue` (`allComplete`) et dans la condition du divider de `HomePage.vue` (`v-if="profile && isOwnProfile && !isProfileComplete(profile)"`), qui disparaît donc désormais en même temps que la section qu'il est censé introduire.

**5. Retour utilisateur juste après : même confirmation pour "Retirer" un abonné** — nouveau `src/components/app/ModalConfirmRemoveFollower.vue`, copie conforme de `ModalConfirmUnfollow.vue` (même structure, même précaution `await props.onConfirmed()` avant `close()` pour éviter le même bug de course avec le remount de `ModalFollowList` au dépilement), câblé au bouton "Retirer" de la liste des abonnés (`mode === 'followers' && isOwnProfile`) — `usersService.removeFollower(...)` (déjà existant) n'est donc plus jamais appelé sans confirmation préalable. Testé avec deux comptes jetables (B abonné de A, A retire B depuis sa propre liste d'abonnés) : annulation confirmée sans effet, confirmation testée avec la ligne bien retirée et l'état vide affiché ensuite.

## Bug trouvé par l'utilisateur : bouton "Ne plus suivre" affiché dans la liste des abonnements de quelqu'un d'autre

> ✅ **Fait et testé** (deux comptes jetables A/B, B abonné de A : A consulte le profil de B, ouvre la liste "Abonnements" de B, y voit son propre nom — confirmé qu'aucun bouton n'apparaît sur cette ligne ni sur aucune autre, capture d'écran à l'appui).

**Règle de gestion** : dans la liste des abonnés/abonnements affichée depuis un modal, aucun bouton d'action ne doit apparaître si ce n'est pas _son propre_ profil que l'on consulte — ces listes ne montrent alors que des informations, jamais de contrôle.

`ModalFollowList.vue` : le bouton "Retirer" (mode `followers`) vérifiait déjà correctement `isOwnProfile`, mais le bouton "Ne plus suivre" (mode `following`) ne le vérifiait pas — il s'affichait sur **toutes** les lignes de la liste "Abonnements" de n'importe quel profil consulté, propriétaire ou non. Au-delà de l'aspect visuel trompeur (repéré ici quand A, en visitant le profil de B, se voyait lui-même listé avec ce bouton, puisque B le suit), le bug était plus profond qu'un simple problème d'affichage : cliquer dessus appelait `usersService.unfollow(ligne.username)`, une action qui s'applique toujours au compte de l'utilisateur **connecté** — en consultant la liste d'abonnements d'un tiers, ce bouton aurait donc tenté de désabonner le visiteur d'un compte qu'il ne suit peut-être même pas. Corrigé en ajoutant la même garde `&& isOwnProfile` déjà présente sur "Retirer".

## Modal de la liste des likes — deuxième correction du bouton fermer

La première correction (repositionner la croix en `top/right` positifs) n'était pas suffisante : la croix débordait toujours de l'écran sur ce modal précis. Abandon complet du positionnement absolu au profit du même motif "en-tête de formulaire" déjà utilisé ailleurs (titre + `v-btn` croix côte à côte dans une ligne flex `justify-space-between`, sans CSS custom) — immunisé par construction contre ce type de débordement, contrairement à une croix positionnée en absolu par rapport à une carte `overflow: hidden`.

## Avatar manquant sur les commentaires

`CommentThread.vue` n'affichait qu'un avatar à initiale, jamais la vraie photo de profil — l'API `/api/comments` ne renvoyait pas `avatar_url` (absent du `SELECT`/de l'interface `CommentRow` backend, et du type `Comment` frontend). Ajouté aux deux requêtes (liste + création), même motif `v-img` que partout ailleurs (`ModalLikersList.vue`, `ExploreFeedAlbumCard.vue`).

## Photos à la une regroupées en une seule publication du fil (2026-12-11)

Retour utilisateur : en ajoutant plein de photos à sa vitrine, le fil d'actualité affichait une publication par photo. Elles sont maintenant regroupées.
- **Règle** (backend `feed.ts`, `FEED_PHOTO_GROUP_GAP_HOURS = 3`) : les photos mises à la une par une même personne forment une seule publication tant que chaque ajout arrive moins de 3 h après le précédent (ex. une photo il y a 40 min, une autre maintenant → même publication). Limite choisie par défaut (l'utilisateur n'avait pas d'avis), à ajuster selon les retours.
- La publication est datée du **dernier ajout** (elle remonte en haut du fil quand une photo s'y ajoute) et identifiée par sa première photo. Calculée en SQL (`LAG` / `SUM` par personne puis `GROUP BY`), donc la pagination et le total comptent des publications. Réponse : la 1re photo + `groupPhotos` (toutes, dans l'ordre d'ajout) s'il y en a plusieurs. Test : `feed.photoGroups.test.ts`.
- **Carte** (`ExploreFeedPhotoCard.vue`) : « a mis 4 photos à la une », photos en carrousel carré (glisser sur téléphone, flèches sur PC, compteur « 2 / 4 » et points) ; légende, tags, J'aime, double-toucher et commentaires suivent la photo affichée ; un toucher ouvre le visualiseur sur cette photo, précédent / suivant parcourant les photos de la publication. « Retirer du fil » masque toutes ses photos.
⚠️ Pas encore vérifié dans le navigateur.
