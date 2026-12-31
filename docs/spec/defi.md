# Défi quotidien

> Le jeu « Défi » : règles, photos, frontières.
> Entrées dans l'ordre où elles ont été ajoutées. Sommaire général : [README.md](README.md).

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

## Défi : présentation de la photo en début de round

- À chaque début de round (et à l ouverture d un défi au début d un round, pas en reprise en cours de round), la photo s affiche en grand par-dessus la carte sur fond sombre pendant 5 s (« Photo X / 5 », barre de compte à rebours lancée une fois la photo chargée, « Touchez pour commencer »), puis se replie en glissant jusqu à la vignette en bas à droite. Un appui passe directement au repli.

## Défi : frontières plus précises pour le pays d'une photo (2026-11-24)

> Fait, type-check, tests et build OK. Non testé dans l'app.

- Retour utilisateur : une photo prise en France dans les Pyrénées (défi du 2 novembre, manche 4, 42,7173 N / 0,6527 E, côté Luchon / val d'Aran) avait été comptée en Espagne. Le pays était calculé sur les frontières Natural Earth **1:50m** : dans les Pyrénées, un point tous les **6,4 km** en moyenne (jusqu'à 21 km), les zigzags de la frontière étaient coupés en ligne droite.
- Le serveur passe au **1:10m** : un point tous les **1,9 km** en moyenne dans les Pyrénées (10 km au plus). La **carte du jeu** garde le 1:50m (`public/challenge/countries.geojson` inchangé, au caractère près), pour rester légère dans le navigateur ; seul le calcul du pays d'une photo change.
- Fichier `backend/data/challenge/countries.json` (8,2 Mo, remplace `backend/src/data/challenge/countries.json`), **lu au démarrage** par `lib/challengeGeo.ts` (pas importé : trop gros pour le typage de tsc ; même chemin depuis `src/lib` et `dist/lib`). Anneaux aplatis en entiers (degrés × 10 000, ~10 m) : ~9 Mo de mémoire, ~0,1 s de chargement. `placeAt` ≈ 0,8 ms par photo, appelé seulement au tirage du jour : aucun effet sur le jeu ni sur l'app. Photo en bord de mer : pays le plus proche, cherché d'abord dans les parties à moins de ~1°.
- Mêmes pays qu'avant (ceux du 1:50m). Les petites entités propres au 1:10m sont rattachées au pays qui les contient, ou au plus proche : Akrotiri, Dhekelia et la zone tampon de l'ONU → Chypre, Baïkonour → Kazakhstan, Gibraltar → Espagne, base de Guantánamo → Cuba, Bir Tawil → Soudan, champ de glace de Patagonie et île Brésilienne → Argentine. Récifs et bancs isolés (Spratleys, Clipperton…) ignorés.
- Sur les 205 photos déjà tirées, seule celle du 2 novembre aurait changé (Espagne → France). Les défis passés ne sont **pas recalculés** (demande de l'utilisateur) : la réponse est figée au tirage, seuls les défis suivants profitent du nouveau calcul.

## Défi : carte recentrée sur le continent et le pays révélés (2026-12-31)

- Retour utilisateur : pour une photo aux États-Unis, la carte ne se recentrait ni sur le continent ni sur le pays une fois ces étapes passées. Cause : les Aléoutiennes franchissent la ligne de changement de date, l'emprise du pays couvrait donc le monde entier. Même défaut pour la Russie, la Nouvelle-Zélande, les Fidji, Kiribati, et les continents Europe, Amérique du Nord et Océanie.
- L'emprise passe désormais par la ligne de changement de date si c'est plus court (`helpers/ChallengeMapFocus.helper.ts`, testé). Cadrages fixes sur la partie principale : Europe (sans la Sibérie), Amérique du Nord, Océanie, États-Unis (48 États contigus ; Alaska et Hawaï en déplaçant la carte), Russie, Nouvelle-Zélande.
- **Zoom à chaque étape** (retour suivant) : au début de l'étape Pays, au moins un cran de plus que la vue du monde ; au début de l'étape Lieu, au moins deux (davantage si le pays est petit, jusqu'au niveau 7). Une zone très étendue peut dépasser de l'écran, surtout sur téléphone : on déplace la carte ou on dézoome.
