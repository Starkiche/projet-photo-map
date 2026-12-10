# Notifications

> Cloche, panneau et écran de notifications, notifications sur le téléphone.
> Entrées dans l'ordre où elles ont été ajoutées. Sommaire général : [README.md](README.md).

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

## Retour utilisateur : cliquer sur une notif de like/commentaire ouvre directement la photo (avec ses commentaires)

> ✅ **Fait et testé** (Playwright, deux comptes jetables : B suit A, like + commente une photo de A ; clic sur la notif de commentaire de A ouvre bien `ModalOpenPhoto` sur la bonne photo, avec le commentaire de B visible dans le panneau latéral `PhotoInfo`, sans action supplémentaire — testé à la fois en arrivant d'une autre page et en cliquant la notif alors qu'on consulte déjà l'album concerné, dans les deux cas aucun loader visible et ouverture immédiate de la photo).

Question de l'utilisateur ("possible que user B sache quelle photo a été likée ? Ce serait bien que s'il clique sur la notif... ça lui ouvre l'album correspondant, ouvre le modal de la photo et affiche les commentaires"). En vérifiant l'existant : `PhotoInfo.vue` (panneau latéral de `ModalOpenPhoto.vue`, Phase 5) affiche déjà `LikeButton` + `CommentThread` **par défaut, sans action de l'utilisateur** — il suffisait donc de faire pointer le clic sur la bonne photo précise plutôt que sur l'album en vrac.

- `NotificationRow.vue` : le clic sur une notif dont la cible est une photo (`targetType === 'photo'`) navigue vers l'album avec un query param `?openPhoto=<dbId>` ; une notif de commentaire sur l'album lui-même (pas une photo précise) ajoute `?showComments=1` pour déplier directement le fil de commentaires de l'album.
- `VoyageConsultPage.vue` : à la fin du chargement de l'album (une fois `photos` peuplé), une nouvelle fonction `handleDeepLinkFromNotification()` résout `openPhoto` en cherchant la photo correspondante par `dbId` dans la liste chargée, puis ouvre `ModalOpenPhoto` dessus via la fonction `openPhotoAtIndex` déjà existante ; `showComments` déplie le fil de commentaires de l'album.
- Portée volontairement limitée aux notifs `like`/`comment` — les notifs `follow`/`follow_request` continuent de naviguer vers le profil de l'acteur, inchangé.

**Bugs trouvés juste après par l'utilisateur, corrigés** : deux comportements liés au loader global, signalés en testant la fonctionnalité ci-dessus.

1. _"le loader apparait pendant 2 secondes puis la photo de nouveau"_, à chaque clic sur une notif — même quand la photo s'ouvrait correctement au final. Cause : le nettoyage des query params se faisait via `router.replace({ query: {} })`, qui redéclenche `router.beforeEach` **même pour une navigation vers la même route** (`loaderStore.show()` y est inconditionnel) ; rien dans `VoyageConsultPage.vue` ne masquait ce loader pour ce cas précis (le `folder` ne change pas, donc ni `loadVoyageData` ni son mécanisme de "settling" progressif ne se relance) — il restait affiché jusqu'au timeout de sécurité de `loaderStore` (5s). Corrigé : le nettoyage de l'URL passe désormais par `window.history.replaceState` (ne traverse pas le routeur, donc ne déclenche aucun guard) plutôt que par `router.replace`.
2. _"si je clique sur la notif depuis l'album où est la photo, j'ai le loader pendant 6 secondes et il ne se passe rien"_ — cas où l'utilisateur clique une notif alors qu'il consulte déjà l'album concerné. Cause : `handleDeepLinkFromNotification()` n'était appelée que dans `onMounted` — or rester sur la même route (même `folder`) ne redéclenche ni `onMounted` ni le `watch(folder, ...)`, donc la fonction ne s'exécutait jamais, tout en subissant le même `loaderStore.show()` du guard de navigation (`router.push` déclenché par `NotificationRow.vue` reste une vraie navigation même vers la même route). Corrigé : nouveau `watch(() => [route.query.openPhoto, route.query.showComments], ...)` qui déclenche `handleDeepLinkFromNotification()` à chaque changement de ces query params, peu importe si le composant vient de se monter ou était déjà affiché ; `loaderStore.hide()` appelé explicitement à la fin du traitement pour ce cas où rien d'autre ne l'aurait fait.

## Bug trouvé par l'utilisateur : reclic sur la même notif après fermeture de la modale — la photo ne se rouvrait pas

> ✅ **Fait et testé** (Playwright, sur l'album déjà ouvert : premier clic sur la notif → photo affichée ; fermeture (Échap) → modale bien fermée ; reclic sur la **même** notif → photo réaffichée, contre aucune réaction avant correctif).

Root cause : la solution précédente (query params d'URL + `history.replaceState`) désynchronisait `route.query` du routeur Vue — le nettoyage de l'URL ne passant pas par le routeur, celui-ci pensait toujours porter l'ancienne valeur de `openPhoto`. Rejouer la même notif renvoyait donc la **même** valeur de query, que le `watch` sur `route.query.openPhoto` ne considérait pas comme un changement (comparaison par valeur), et ne se redéclenchait donc pas.

**Correctif, remplace entièrement l'approche par query params** : `NotificationRow.vue` émet désormais l'information via l'event bus existant (`bus.emit(EventBusName.NOTIFICATION_DEEP_LINK, {...})`, même mécanisme que `TRIGGER_SEARCH_VOYAGES`) plutôt que via l'URL. `VoyageConsultPage.vue` écoute cet évènement (enregistré dès le `setup()`, avant même le montage, pour ne rien manquer si la navigation arrive d'une autre page) et retient la demande dans `pendingDeepLink` si les photos ne sont pas encore chargées, retentée après `loadVoyageData`. Chaque clic, même sur une notif identique à la précédente, émet un nouvel évènement indépendamment de sa valeur — plus de comparaison par égalité qui pourrait le faire ignorer. Ce changement supprime aussi le besoin de nettoyer l'URL après coup (plus de query param du tout), donc plus aucun risque de redéclencher le loader global par ce biais.

## Retour utilisateur : bouton de suppression sur chaque notification

> ✅ **Fait et testé** (Playwright : liste passée de 2 à 1 notification après clic sur l'icône poubelle d'une des deux, le compteur non-lu ajusté en conséquence si elle était non-lue).

- Nouveau `DELETE /api/notifications/:id` (réservé au destinataire).
- `notificationsStore.deleteNotification(id)` — contrairement à `markRead`/`markAllRead` (best-effort, échec silencieux), propage l'erreur à l'appelant : une suppression est une action volontaire et visible, l'utilisateur doit savoir si elle a échoué.
- `NotificationRow.vue` : icône `mdiTrashCanOutline` discrète (grise, vire au rouge au survol) en haut à droite de chaque ligne, à côté de la pastille non-lu, `@click.stop` pour ne pas déclencher la navigation de la ligne elle-même.

## Bug trouvé par l'utilisateur : "Map container is already initialized" en rouvrant plusieurs fois la même notif

> ✅ **Fait et testé** (Playwright, photo réelle avec vraies coordonnées GPS pour que `PhotoMap` se monte : 5 cycles ouverture/fermeture consécutifs de la même notif de like, carte affichée correctement à chaque itération, zéro erreur console liée à Leaflet).

Signalé par l'utilisateur en cliquant plusieurs fois de suite sur la même notification : `leaflet.js: Uncaught (in promise) Error: Map container is already initialized. at createMap (PhotoMap.vue:68)`.

**Root cause** : `PhotoMap.vue` dérivait l'id du conteneur DOM de la carte à partir des données affichées (`String(props.photos ? props.photos[0]?.id : 'photoId')`) plutôt que de générer un id propre à chaque instance du composant. Rouvrir la même photo (même notif cliquée plusieurs fois) recrée un nouveau composant `PhotoMap` avec exactement le **même** id de conteneur que la fois précédente. Si le démontage précédent (`onUnmounted`, qui appelle `map.remove()`) n'a pas fini de nettoyer l'instance Leaflet avant que le nouveau composant tente `L.map(mapContainerId)` sur ce même id, Leaflet lève cette erreur — l'id, censé être unique dans le DOM, se retrouvait réutilisé de façon déterministe à chaque réouverture de la même photo.

**Correctif** : id généré une fois par instance via `crypto.randomUUID()` plutôt que dérivé des données — élimine toute possibilité de collision entre deux montages, quel que soit le timing exact du démontage précédent.

## Retour utilisateur : le badge de la cloche de notifications ne devait retomber à 0 qu'en cliquant sur une notif précise

> ✅ **Fait et testé** (A suit B via l'action réelle de suivi (pas un insert SQL direct) pour déclencher une vraie notification chez B : badge "1" confirmé visible sur la cloche avant ouverture ; badge confirmé disparu après ouverture puis fermeture du panneau **sans avoir cliqué sur la notification elle-même** ; panneau rouvert ensuite : la notification garde bien sa pastille "non lu" individuelle, donc pas marquée comme lue pour autant — seul le badge de la cloche a changé).

**Distinction volontaire entre deux notions déjà existantes mais jusqu'ici confondues** : `unreadCount` (le compte serveur, décrémenté par `markRead`/`markAllRead`, contrôle aussi la pastille individuelle `notif.read` de chaque ligne) pilotait directement l'affichage du badge — d'où le comportement signalé, le badge ne retombant à 0 que si chaque notif était individuellement cliquée (ou via "Tout marquer comme lu"). Une simple solution de facilité (appeler `markAllRead()` dès l'ouverture du menu) aurait réglé le chiffre affiché mais aurait aussi fait disparaître instantanément la pastille "non lu" de chaque ligne avant même d'avoir eu le temps de les voir — un changement plus large que demandé, et qui aurait rendu le lien "Tout marquer comme lu" existant redondant.

**Corrigé** en ajoutant un état purement local, séparé de `unreadCount`/`notif.read` : `badgeSeen` dans `notificationsStore.ts`, mis à `true` par une nouvelle action `dismissBadge()` (appelée à l'ouverture du menu dans `NotificationBell.vue`, en plus du `fetchList()` déjà là) — le badge se cache alors (`badgeVisible = unreadCount > 0 && !badgeSeen`) sans toucher au statut individuel de lecture de chaque notification. Un `watch` sur `unreadCount` remet `badgeSeen` à `false` dès qu'il **augmente** (une vraie nouvelle notif vient d'arriver, détectée par le polling déjà en place) — une simple baisse (lecture individuelle ou "tout marquer comme lu") ne rétablit pas le badge. Comportement standard de la plupart des applications à notifications (Gmail, Slack...) : ouvrir la cloche = "vu", cliquer une notif précise = "lu".

## Retour suivant : panneau Notifications mobile (titre et actions groupées)

> ⚠️ Fait, type-check frontend et backend OK, pas encore vérifié visuellement ni testé contre l'API.

- Le bottom sheet ouvert par la cloche (`AppNavMobile.vue`) a un en-tête « Notifications » centré, en blanc sur fond primary.
- Sous l'en-tête, au-dessus de la liste : « Tout marquer comme lu » à gauche (désactivé s'il n'y a rien de non lu) et « Tout supprimer » à droite, en rouge (désactivé si la liste est vide).
- « Tout supprimer » se fait en deux taps : le premier transforme le bouton en « Confirmer ? » pendant 3 s, le second supprime. Une erreur s'affiche en toast.
- **Nouvelle route backend** `DELETE /api/notifications` (`verifyToken`, `notificationsRoutes.removeAll`) : supprime toutes les notifications de l'utilisateur connecté. Côté frontend : `notificationsService.removeAll` et `notificationsStore.deleteAllNotifications`, qui vide la liste et remet le compteur de non-lus à 0.
- Dropdown notifications desktop (`AppNavDesktop.vue`) inchangé.

## Retour suivant : corrections du panneau Notifications

> ⚠️ Fait, type-check OK, pas encore vérifié visuellement.

- « Tout supprimer » était coupé : le bouton de gauche devient « Tout lire », et les deux boutons ne sont plus en majuscules forcées (`text-none`), pour que les deux tiennent en entier sur une ligne.
- Le titre « Notifications » restait noir : `BaseTypography` applique sa couleur en style inline (noir par défaut), qui l'emporte sur la classe `text-white`, et son `text-color="white"` suit le thème (#1a1a1a en sombre). Le titre est maintenant un simple `div` en blanc fixe.
- Date relative (« il y a … ») de `NotificationRow.vue` : variante `body-2`, la même taille que le texte de la notif (la variante `caption` s'affichait plus grande). Ce composant est partagé : le changement s'applique aussi au dropdown desktop.

## Retour suivant : refonte du panneau Notifications mobile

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

## Notifications sur PC

- Le menu des notifications (cloche) reprend le design du panneau mobile : en-tête vert dégradé (titre, « N non lues » / « Tout est lu », fermeture), actions « Tout lire » et « Tout supprimer » (confirmation en deux clics), squelettes de chargement, état vide « Vous êtes à jour » ; coins arrondis 20 px, effets de survol.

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

## Notifications : bouton « … » et mêmes règles partout (2026-11-30)

Retour utilisateur : « je ne veux pas de notif sur l'un et pas sur l'autre » — la cloche et le téléphone suivent désormais exactement les mêmes réglages.
- **Une seule règle** (`notificationWantedSql`, `backend/src/lib/notificationQuery.ts`) pour la liste de la cloche, son compteur, l'envoi sur le téléphone et la pastille de l'icône (`lib/push.ts`) : catégorie activée dans Paramètres › Notifications (`users.push_prefs`, mêmes 7 catégories qu'avant, catégorie SQL = `pushCategoryOf`) et auteur non masqué. Filtrage à la lecture : réactiver fait réapparaître les anciennes notifications.
- **Exceptions** : les demandes de suivi passent toujours (elles ne se traitent que depuis la notification) ; l'auteur d'une notification d'administration (signalement, demande d'inscription) ne se masque pas.
- **Bouton « … »** sur chaque notification (`NotificationRow.vue`, remplace la poubelle) : « Supprimer cette notification », « Ne plus recevoir <les j'aime / les commentaires / …> » (coupe la catégorie), « Ne plus recevoir les notifications de <Nom> ». Toast avec rappel « Réactivable dans Paramètres › Notifications » ; liste et compteur rechargés.
- **Personnes masquées** : table `notification_mutes (user_id, muted_user_id)` ; routes `GET /api/notifications/mutes`, `PUT|DELETE /api/notifications/mutes/:username`. Liste « Personnes masquées » avec « Réactiver » dans Paramètres › Notifications.
- Paramètres › Notifications : les réglages par catégorie se chargent même sur un navigateur sans notifications sur le téléphone (ils pilotent aussi la cloche) ; texte « Ces choix valent partout ».
⚠️ Pas encore vérifié dans le navigateur.

## Pastille de la cloche sur mobile rapprochée (2026-12-10)

Sur téléphone, le nombre de notifications en rouge était placé hors du bouton de la cloche : loin de l'icône et débordant de l'écran à droite. Il chevauche désormais le coin haut droit de la cloche (AppMobileHeader.vue).
