# Technique transverse

> Stockage R2, originaux, quotas, fuseau horaire, sécurité de l'API, démarrage du serveur.
> Entrées dans l'ordre où elles ont été ajoutées. Sommaire général : [README.md](README.md).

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

## Bug important trouvé en discutant : tous les timestamps de l'app décalés de 2h (fuseau)

> ✅ **Fait et testé** (comparaison directe de l'heure UTC réelle du système contre `NOW()` Postgres et contre le `createdAt` renvoyé par l'API à la création d'une notification fraîche : décalage de ~2h04 confirmé avant correctif, `createdAt` strictement identique à l'heure UTC réelle après correctif, à la seconde près).

Signalé par l'utilisateur sur les notifications ("je viens d'en générer et ça me met 'il y a 2 heures' alors que c'est il y a genre 1 min"), mais la cause est transverse à toute l'application, pas spécifique aux notifications.

**Root cause** : toutes les colonnes de date du schéma sont en `TIMESTAMP` (sans fuseau), et la session Postgres est configurée en UTC (`SHOW timezone` → `GMT`) — le texte brut stocké représente donc bien un instant UTC. Mais le parseur par défaut de `pg` (node-postgres) pour ce type de colonne (OID 1114) construit l'objet `Date` en interprétant ces composants dans le **fuseau local du processus Node** plutôt qu'en UTC. Sur la machine de dev, en `Europe/Paris` (UTC+2 l'été), chaque timestamp lu depuis la base se retrouvait donc décalé de 2h dans le passé. Vérifié directement : `NOW() AT TIME ZONE 'UTC'` renvoyait bien la bonne heure côté Postgres, mais une fois relu par le driver Node, l'objet `Date` obtenu correspondait à 2h plus tôt que l'instant réel.

Ce bug préexistait largement à cette session (présent sur `voyages.created_at`, `comments.created_at`, `likes.created_at`, `follows.created_at`, `users.created_at`...) mais était resté invisible : rien n'affichait de date relative précise avant les notifications (` "il y a 2 minutes"` — `formatDistanceToNow`) ; les autres affichages de date dans l'app sont des dates absolues (`06/07/2024`) où un décalage de 2h ne saute pas aux yeux.

**Correctif** : `backend/src/db.ts`, un seul appel à `pg.types.setTypeParser(1114, ...)` au moment de la création du pool, pour forcer une interprétation UTC explicite du texte brut (`value.replace(' ', 'T') + 'Z'` avant de construire le `Date`) — corrige tous les timestamps de l'app d'un coup, sans migration de schéma ni modification d'aucune requête individuelle.

## Retour utilisateur : application réelle du quota de 10 Go de photos par utilisateur

> ✅ **Fait et testé** (audit préalable confirmant que le quota n'était que purement informationnel — recherché dans tout `voyages.ts`, la constante n'y apparaissait nulle part avant ce correctif — puis compte + 2 albums jetables, taille d'une photo modifiée directement en base pour simuler un compte à 9,999… Go sans déclencher la limite de 1 Go par album (répartie sur un second album minuscule, pour isoler précisément le déclenchement du quota compte de celui de l'album) : confirmé que `createVoyage` ET `addPhotosToVoyage` rejettent tous les deux avec le message et le `reason: 'storage_quota_exceeded'` attendus, qu'aucun album fantôme n'est créé en cas de rejet à la création, qu'un upload repassé sous le quota fonctionne toujours normalement (non-régression), et — point le plus important — que le message d'erreur remonte réellement jusqu'au toast affiché à l'écran, pas seulement dans la réponse API brute).

**Constaté avant de coder** (audit demandé séparément) : le quota de 10 Go affiché dans Paramètres → Informations générales (`SettingsStorageBar.vue`) était **purement informationnel** — `getMeStorage` calculait bien l'usage réel (`SUM(photos.size)`), mais aucune route d'upload ne le consultait jamais avant d'accepter un fichier. Seule la limite de 1 Go **par album** (`PHOTOS_MAX_TOTAL_SIZE_BYTES`) était réellement appliquée côté serveur.

**Backend** :
- `backend/src/lib/storage.ts` : `USER_STORAGE_QUOTA_MB` (10 × 1024, déplacée depuis `users.ts` où elle était dupliquée) et nouveau `getUserPhotosUsageMb(userId)` — source unique désormais partagée entre l'affichage (`users.ts`, `getMeStorage`, inchangé dans son comportement) et l'application réelle (`voyages.ts`).
- `backend/src/routes/voyages.ts` : nouveau helper `checkUserStorageQuota(ownerId, newFilesBytes)`, appelé à chaque point d'entrée qui insère des photos avec un `user_id` — `createVoyage`, `addPhotosToVoyage`, et l'ancien `uploadPhotosAndGenerateDataPhotosJson` (route encore active côté API bien qu'aucun appelant ne l'utilise plus côté frontend, ajouté par cohérence). Toujours vérifié **après** la limite existante de 1 Go par album (le message le plus pertinent remonte en premier), et cible toujours le **propriétaire réel de l'album** (`voyageRows[0].user_id`) plutôt que la personne qui fait la requête — un admin qui ajoute des photos à l'album de quelqu'un d'autre doit être plafonné par le quota du propriétaire, pas par le sien (les photos ajoutées héritent de toute façon de `user_id = voyageRows[0].user_id`, pas de celui de l'admin).
- Message renvoyé : `"Vous avez atteint votre quota de 10 Go de photos (X,XX Go déjà utilisés, Y,YY Go restants). Supprimez des photos existantes pour libérer de la place."` avec `reason: 'storage_quota_exceeded'`.

**Bug pré-existant trouvé et corrigé en cours de route, sans lequel le nouveau quota aurait été invisible** : `addPhotosToVoyageEndpoint` (`voyageService.ts`) ne vérifiait jamais `response.ok` — `fetch()` ne rejette jamais sur un statut 4xx/5xx, donc un refus serveur (que ce soit la limite de 1 Go par album déjà existante, ou le nouveau quota de 10 Go) passait inaperçu et affichait quand même le toast "Photos ajoutées avec succès !", sans qu'aucune photo n'ait réellement été ajoutée. Corrigé pour vérifier le statut et relancer l'erreur avec le message du serveur — même motif que `createVoyageEndpoint`, qui faisait déjà cette vérification correctement.

**Non touché, volontairement** : les images de profil (avatar/couverture/bio/couverture d'albums) et les adresses/lieux (GitHub) restent hors de ce quota, comme demandé — seules les photos d'albums (`photos.size`) sont comptées. La limite Cloudflare R2 réelle (10 Go gratuits, **tout le bucket confondu**, affichée séparément dans le tableau de bord admin via l'API Cloudflare) reste un chiffre totalement indépendant de ce quota applicatif par utilisateur — pure coïncidence qu'ils partagent la même valeur.

## Retour utilisateur : migration photos adresses/lieux GitHub → R2 + réduction de la consommation Neon

> ✅ **Fait et testé** (type-check backend/frontend + `npm test` backend, migration réelle exécutée contre la prod : 1200/1200 photos migrées, 0 échec).

**Déclenchement** : discussion sur les coûts d'infra à l'approche d'une vingtaine d'utilisateurs (chacun peut uploader ses propres photos, quota `USER_STORAGE_QUOTA_MB` = 10 Go/utilisateur). Deux constats distincts ont mené à deux chantiers dans la même session :

**1. Stockage adresses/lieux** — jusqu'ici sur un repo GitHub public (`photo-map-assets`) servi via jsDelivr, hérité d'avant l'architecture multi-utilisateur. Problématique en soi (photos publiques sans notion de confidentialité, détournement de jsDelivr comme CDN photo, repo qui grossit avec l'historique Git) indépendamment des quotas.

- `backend/src/lib/storage.ts` : nouveau `uploadEntityPhotoToR2()` (même traitement que les photos de voyages — resize 1400px + WebP 82%) et `deleteR2Folder()` (liste + suppression batch par préfixe), remplacent `uploadFileToGitHub`/`deleteFileFromGitHub`/`deleteGithubFolder` dans `addresses.ts`, `lieux.ts` et `accountDeletion.ts`.
- **Bug corrigé au passage** : `lieuxRoutes.delete` ne nettoyait jamais le dossier de photos associé (contrairement à `addressesRoutes.delete`) — laissé tel quel aurait créé des orphelins R2 après la migration. Ajouté par cohérence.
- Script `backend/src/migrateAddressLieuxPhotosToR2.ts` (`npm run migrate:addresses-lieux-r2`, idempotent ; supprimé le 2026-12-09) : télécharge chaque photo encore sur jsDelivr, la recompresse, l'uploade sur R2, met à jour la ligne DB. Ne supprime PAS les fichiers GitHub (étape de nettoyage volontairement séparée, pas encore faite).
- Avant de migrer, vérifié par un script ponctuel qu'aucun fichier du repo n'était orphelin (les 1200 fichiers présents correspondaient exactement aux 1200 URLs référencées en DB) — pas de nettoyage à faire avant migration.
- **Reste à faire, hors périmètre de cette session** : supprimer les fichiers du repo GitHub une fois la migration vérifiée en prod (confirmation explicite requise avant toute suppression).

**2. Sur-fetching Neon** — deux endpoints ramenaient bien plus de données que nécessaire à chaque appel, contribuant au compute/network transfer (métrique la plus tendue du plan gratuit Neon avec la charge d'usage projetée) :

- `GET /api/photos/all` (`voyagesRoutes.loadPhotosFromAllFolders`) : `useGetHomePagePhotos` récupérait TOUTE la photothèque visible puis filtrait `isDisplayedOnHomePage` côté client — alors que seule une poignée de photos est épinglée en accueil. Nouveau paramètre `onHomePage=true` qui ajoute le filtre en SQL ; `photosService.loadPhotosFromAllFolders()` et le composable mis à jour en conséquence. `PhotoGlobeCesium.vue` (qui a réellement besoin de tout le profil) n'est pas affecté, le paramètre reste optionnel.
- `GET /api/addresses` (`addressesRoutes.getAll`) : la requête des photos liées (`linkedVoyagePhotos`) tournait sur toute la table `photos` sans filtre, indépendamment des adresses réellement renvoyées — grossit avec l'activité de TOUS les utilisateurs à chaque appel. Scopée à `linked_address_id = ANY($1)` sur les ids des adresses du résultat courant, et sautée entièrement si la liste est vide.

**Tests** : pas d'infra de test backend avant cette session — ajout de `vitest` (`npm test` / `npm run test:watch`, config `backend/vitest.config.ts`, environnement `node`). Couverture ajoutée : `storage.test.ts` (resize/format/URL des uploads R2, garde de `deleteR2ObjectByUrl` contre les URLs externes, `deleteR2Folder`), `voyages.loadPhotosFromAllFolders.test.ts` (présence/absence du filtre `onHomePage`), `addresses.getAll.test.ts` (scoping de la requête photos liées, requête sautée si aucune adresse).

## Bug : déconnexion pendant le démarrage du serveur, et page profil « fantôme »

> ⚠️ Corrigé, type-check et lint OK. Tests frontend : 33 OK ; 1 échec préexistant sans rapport (`src/__tests__/App.spec.ts`, test d'exemple du modèle Vue qui attend « You did it! » et monte `App.vue` sans routeur). Non reproduit en conditions réelles (démarrage à froid de Render).

- **Symptôme** : pendant un démarrage à froid du serveur, on se retrouvait parfois déconnecté tout en restant sur la page profil ; une fois le serveur démarré, il fallait rafraîchir pour arriver sur /bienvenue.
- **Cause 1, la déconnexion** : `authStore.restoreUser()` (appelé au chargement, `GET /api/auth/me`) déconnectait sur **n'importe quelle** erreur. Pendant un démarrage à froid, l'appel échoue pour des raisons sans rapport avec la session (réseau, délai, 502/503) : un jeton valide était effacé.
- **Cause 2, la page fantôme** : la redirection vers /bienvenue n'est faite que par la garde du routeur, au changement de page. Une session perdue sur une page déjà affichée ne déclenchait rien.
- **Correctif 1** : `restoreUser()` ne déconnecte plus que si le serveur rejette vraiment la session : 401 (jeton absent, invalide, expiré) ou 404 (compte supprimé). Les autres erreurs sont réessayées après 2, 4, 8, 15 puis 30 s (le temps que Render démarre). Après la dernière tentative, la session est conservée plutôt que perdue sur une panne.
- **Correctif 2** : `main.ts` surveille `authStore.isAuthenticated`. Si la session disparaît alors que la page affichée n'est pas publique (`meta.public`), renvoi immédiat vers /bienvenue.

## Bug app installée : « Démarrage du serveur en cours » affiché indéfiniment, et « tirer pour rafraîchir »

> ⚠️ Fait, type-check et lint OK. Non testé sur un téléphone (app installée).

**Écran de démarrage bloqué** (`coldStartStore.ts`, intercepteur fetch de `main.ts`). L'écran restait affiché tant qu'**une seule** requête suivie n'était pas terminée, et toutes les requêtes fetch étaient suivies. Dans l'app installée, une requête en cours quand l'app passe en arrière-plan peut ne jamais aboutir (réseau coupé par le système) : compteur bloqué, écran affiché à vie. Correctif :
- seules les requêtes vers l'API sont suivies (plus les tuiles de carte ni les services tiers) ;
- l'écran se ferme dès qu'une réponse de l'API arrive, quel que soit son statut (le serveur est alors réveillé), sans attendre les autres requêtes ;
- une requête sans réponse est oubliée après 60 s ;
- tout est remis à zéro quand l'app revient au premier plan (`visibilitychange`).

**Tirer pour rafraîchir** : en mode installé, ni iOS ni Android ne proposent ce geste. Nouveau composant `components/app/PullToRefresh.vue`, monté par `AppLayoutDefault.vue` sur mobile **uniquement dans l'app installée** (`isStandalone()`, exporté de `useInstallPrompt.ts` ; dans le navigateur, Chrome le fait déjà). Le contenu défilant dans `#main`, le geste n'est pris en compte que si `#main` est tout en haut, et pas s'il part d'une carte, du globe, d'un `canvas`, d'un overlay ou d'un élément `data-no-pull-refresh`. Un glissé surtout horizontal est ignoré. Une pastille ronde descend avec le doigt (résistance progressive), sa flèche tourne et elle passe en couleur primary au seuil (70px) : relâcher recharge la page.
- Ensuite : titre de la section « Top adresses de {nom} », avec le nom affiché du profil consulté (ou son pseudo à défaut), y compris sur son propre profil.

## Chantier : conserver les originaux des photos (plan validé le 27/10, codé le 29/10)

Décisions : original toujours conservé (pas de choix à l'ajout) ; même bucket R2 que les WebP (dossier `originals/` de l'album) ; tous ceux qui ont le droit de télécharger reçoivent l'original tel quel (le GPS est déjà visible sur la carte) ; HEIC stocké tel quel ; téléchargements faits par le navigateur directement depuis R2 (Render ne donne que les autorisations) ; ZIP = originaux uniquement ; vidéos exclues (compressées en 720p dans le navigateur, l'original n'arrive jamais au serveur) ; photos déjà en ligne non rattrapées (l'utilisateur les renverra).

1. **Stockage à l'envoi** — colonnes `photos.source_key`, `source_size`, `source_mime`, `source_name` (et `edited_key`, étape 3). À chaque envoi de photo (création d'album, ajout, lien d'envoi / QR code, ancien envoi), le fichier reçu est aussi envoyé sur R2 tel quel (`photos/voyages/<album>/originals/<uuid>.<ext>`), en plus du WebP. Annulation d'un envoi en erreur : supprimer aussi l'original.
2. **Copies et suppressions** — copie vers un autre album / duplication d'album : l'original est copié aussi. Supprimé avec la photo partout : photo, album, compte, nettoyage de fin de premium, membre retiré d'un album partagé, annulations de copie. Le Défi ne copie que le WebP : inchangé.
3. **Retouche** — l'éditeur charge l'original (limité à ~16 Mpx sur mobile ; HEIC et anciennes photos : WebP comme aujourd'hui). À la validation : version retouchée pleine résolution enregistrée à part (`edited_key`), WebP recréé depuis elle. L'original n'est jamais modifié ; « Rétablir l'original » supprime la version retouchée et recrée le WebP depuis l'original.
4. **Téléchargement d'une photo** — lien R2 signé de quelques minutes (nom de fichier d'origine), mêmes droits qu'aujourd'hui ; version retouchée si elle existe, sinon l'original. Photo sans original : téléchargement actuel (JPEG via le serveur).
5. **ZIP d'un album dans le navigateur** — Render renvoie la liste des originaux (nom, taille, lien signé) ; le navigateur les récupère un par un et construit le ZIP (`client-zip`). Chrome / Edge ordinateur : écrit au fil de l'eau sur le disque. Ailleurs : en mémoire, découpé en parties de ~300 Mo. Barre de progression, écran maintenu allumé, « restez sur la page ». Photos sans original non incluses (message avec leur nombre). Prérequis : règle CORS sur le bucket R2 (GET depuis photomap.fr), à ajouter dans le tableau de bord Cloudflare.
6. **Textes** — board admin (le stockage réel R2 ≈ taille envoyée ; le plan gratuit de 10 Go sera dépassé, ~0,015 $/Go/mois au-delà), centre d'aide (téléchargement en qualité d'origine), DOCUMENTATION.md.

## Retour utilisateur : API fermée aux visiteurs non connectés

> ⚠️ Fait, type-check et tests backend OK, pas encore vérifié dans l'appli.

- Toutes les routes de contenu exigent maintenant une connexion (`verifyToken` au lieu de `optionalAuth` ou d'aucune authentification) : utilisateurs (liste, profil, stats, abonnés / abonnements — ces deux dernières n'avaient aucun contrôle), albums et membres / notes, photos (toutes, par album, par tag, points de la communauté, tags populaires, téléchargement), fil, adresses et listes d'adresses, lieux, likes, commentaires, réglages d'interactions.
- Restent ouvertes : connexion / inscription / mot de passe / confirmation, `check-username`, `settings/registrations-enabled`, `invites/:code` (inutilisée), liens à jeton (envoi par QR code `upload-links/:token`, aperçu de voyage `public/trip-plans/:token`, ZIP d'album à jeton signé), `/api/pays` (liste des pays, sans donnée personnelle), photo du Défi (affichée par une balise `<img>`, qui ne peut pas envoyer de jeton ; photo issue d'un album public), `analytics/visit`, `/health`.
- Frontend : deux appels qui n'envoyaient pas le jeton corrigés (tags populaires, albums du filtre latéral de la liste d'albums). Jeton expiré : `restoreUser` déconnecte déjà sur 401 (inchangé).

## Risque accepté : jeton d'un compte supprimé

- Le serveur vérifie la signature et l'expiration du jeton (7 jours), pas l'existence du compte. Un utilisateur supprimé dont l'onglet est resté en mémoire (pas de rechargement) peut continuer à consulter le contenu visible par tout membre jusqu'au rechargement ou à l'expiration du jeton ; écritures impossibles (compte absent en base). Au chargement de l'appli, `/api/auth/me` répond 404 → déconnexion et redirection vers /bienvenue.
- **Décision utilisateur (27/10) : pas de correctif**, cas jugé improbable. Correctif possible si besoin : vérifier l'existence du compte dans `verifyToken` (cache ~1 min, vidé à la suppression) + déconnexion côté appli sur toute réponse 401.

## Retour utilisateur : écran « serveur en cours de démarrage »

> ⚠️ Fait, type-check OK, pas encore vérifié dans l'appli.

- L'écran ne s'affiche plus quand une requête dépasse 4 s en cours d'utilisation (déclencheur supprimé de `coldStartStore.ts`) : le serveur est maintenu éveillé par un ping régulier, une requête longue ne veut pas dire qu'il démarre. Reste le test à l'ouverture de l'app (`probeAtStartup`, pas de réponse en 1,5 s → écran), pour un vrai redémarrage (mise à jour, incident, ping en défaut).
- Les réponses de l'API ferment toujours l'écran plus tôt, et une erreur réseau pendant l'attente fait recharger la page au réveil.
- Texte : « Le serveur redémarre, par exemple après une mise à jour. Cela prend en général une trentaine de secondes. » (au lieu de la mise en veille après 15 min).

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

## Fin de Cloudinary (2026-12-09)

Compte Cloudinary supprimé par l'utilisateur ; des 401 en boucle venaient des derniers liens Cloudinary restés en base (rien dans le code).

- **Données (prod)**, en une transaction : les 22 couvertures d'albums de starki encore sur Cloudinary (`voyages.picture`, `cover_thumb_src`) pointent vers l'adresse R2 de la même photo ; `photos.thumb` / `full` vidés pour 651 anciennes photos (elles avaient toutes leur `url` R2, mais la carte, le globe et « choisir une photo » lisaient `thumb` en premier). Plus aucun lien Cloudinary en base. Pas de sauvegarde (demande explicite).
- **Code** : scripts de migration ponctuelle supprimés (`migrate.ts`, `migrateToPostgres.ts`, `migratePhotosToR2.ts`, `migrateAddressLieuxPhotosToR2.ts`), avec leurs commandes `npm run migrate*` (dont `migrate:photos-github`, dont le fichier n'existait plus) et la dépendance `better-sqlite3`.

## Moins de données et d’appels à l’ouverture des pages (2026-12-30)

Demande de l’utilisateur (performances) : ne plus charger toutes les adresses, supprimer les appels en double.
- **Album** : seules les adresses liées aux notes sont demandées (`GET /api/addresses?ids=…`), aucun appel s’il n’y en a pas ; la photo d’un lien partagé s’ouvre sans attendre cette liste. Avant : toutes les adresses visibles du site.
- **Profil** : seules les top adresses sont demandées (`?username=…&top=1`) ; la liste complète se charge à l’ouverture du choix d’une top adresse (`ModalPickTopAddress.vue`).
- **Visibilité** : `ids` et `top` ne font que réduire ce que le visiteur peut déjà voir.
- **Profil et stockage demandés plusieurs fois au même moment** (sidebar, barre du profil, page) : une seule requête partagée (`shareRequest.helper.ts`), rien n’est gardé ensuite.
- **Filtres des albums** : utilisent la liste déjà chargée par la page au lieu de la redemander.
- **Serveur mesuré en production** : 0,1 à 0,2 s sur presque toutes les routes. Plus lentes : toutes les photos d’un profil, pour le globe (0,7 à 1,2 s pour starki, `GET /api/photos/all`, à alléger), et la liste de toutes les adresses (0,23 à 0,39 s).

## Globe d’un profil allégé (2026-12-30)

Demande de l’utilisateur (performances) : le globe (2D et 3D) recevait toutes les infos de toutes les photos du profil (2 Mo pour starki, 0,7 à 1,2 s en production), et chaque vignette de 40 px chargeait la photo de 1400 px.
- **À l’ouverture** : `GET /api/photos/all?points=1`, seulement la position et la miniature 400 px des photos géolocalisées (sans les vidéos).
- **Au clic** (photo ou pile) : détail de ces photos (`?ids=…`), gardé en mémoire tant que la page est ouverte ; indicateur « Chargement de la photo… » si la réponse tarde. Pile de plus de 300 photos : tout le profil est demandé, comme avant.
- **Commun aux deux vues** : `useProfilePhotoPoints.ts` (elles avaient chacune leur copie).
- **Miniatures aussi** pour la carte de la communauté et la bande « N photos ici » du visualiseur.
- **Mesuré** (local, PC, profil starki, 2D) : données 2,0 → 0,4 Mo (compressées, environ 185 → 75 ko) ; images des 7 vignettes de l’ouverture 2,5 → moins de 0,3 Mo. Adresses : album Madère 33 ko et profil 14 ko avant compression, au lieu d’environ 600.
