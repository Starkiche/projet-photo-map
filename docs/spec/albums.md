# Albums et bibliothèque

> Création, détail, notes, partage, couverture, sélection de photos, bibliothèque en étagères.
> Entrées dans l'ordre où elles ont été ajoutées. Sommaire général : [README.md](README.md).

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

## Bug trouvé en discutant : loader affiché ~5s à chaque ouverture de la page d'ajout d'album

> ✅ **Fait et testé** (Playwright, compte jetable : chronométrage du clic sur "Créer un album" jusqu'à l'affichage de l'étape 1, aucun overlay de chargement encore actif à ce moment).

Signalé par l'utilisateur (loader visible "un certain temps" en arrivant sur l'étape 1 du wizard, avant même d'avoir touché à une photo). `router.beforeEach` (`src/router/index.ts`) déclenche `loaderStore.show()` à **chaque** navigation, quelle que soit la route de destination — c'est ensuite à la page elle-même de faire `loaderStore.hide()` une fois prête (pattern déjà en place dans `HomePage.vue`, `ExplorePage.vue`, `AdressesPage.vue`, etc. — 10 pages au total). `AddAlbumPage.vue` ne le faisait jamais : le loader global restait donc affiché jusqu'à retomber sur le timeout de sécurité codé en dur dans `loaderStore.ts` (`LOADER_MAX_DURATION_MS = 5000`) à **chaque** ouverture du wizard, alors que l'étape 1 (juste un champ Titre) n'a besoin d'aucune donnée pour s'afficher.

**Corrigé** en ajoutant `loaderStore.hide()` en tout début du `onMounted` de `AddAlbumPage.vue`, avant l'appel à `getAllPays()` (qui alimente le select Pays de l'étape 2 mais ne doit pas retarder l'affichage de l'étape 1). Chronométré après coup : l'étape 1 est interactive en ~2s (temps de chargement du chunk de la page), au lieu d'attendre systématiquement les 5s du timeout de sécurité.

## Bug trouvé en discutant : "Date invalide" affiché à tort sur le champ Dates du wizard

> ✅ **Fait et testé** (Playwright : sélection d'une plage valide → blur → refocus → blur sans rien changer, aucune erreur affichée à aucune étape).

Signalé par l'utilisateur : sélectionner une plage de dates valide à l'étape "Quand y étiez-vous ?", puis reposer le focus sur le champ et le quitter à nouveau (sans rien changer) faisait apparaître "Date invalide". Racine du bug dans `BaseInputDate.vue` (composant partagé, aussi utilisé par le filtre de dates sur la liste des albums) : au blur, `validInputTextFormat()` vérifie le texte affiché contre une regex attendant le format `"Du DD/MM/YYYY au DD/MM/YYYY"` — mais `setInputDateText()` produit en réalité `"DD/MM/YY - DD/MM/YY"` (année sur 2 chiffres, séparateur `-`). Résidu d'un ancien format jamais mis à jour : la regex ne matchait donc **jamais**, peu importe si la date était valide, déclenchant l'erreur à chaque perte de focus.

**Corrigé** en alignant la regex sur le format réellement produit. Comme seule la chaîne de comparaison a changé (pas la logique de validation elle-même), une saisie réellement incomplète continue de déclencher l'erreur normalement.

**Vérification demandée en parallèle** : le format de date envoyé au backend a été audité de bout en bout (`BaseInputDate` → `DD/MM/YYYY` slashes → conversion en `DD-MM-YYYY` tirets avant l'envoi, à la fois à la création `useCreateVoyage.ts` et à l'édition `useModifyVoyage.ts`, cohérent avec le stockage `TEXT` brut côté backend et avec tout ce qui lit ensuite ces dates — `formatPhotoDate`, filtre par année sur `voyage.startDate.split('-')[2]`). Rien à corriger, déjà cohérent (l'édition porte même un commentaire explicite garde-fou contre cette régression précise).

## Retour utilisateur : limite de caractères et de lignes sur le champ Résumé

> ✅ **Fait et testé** (Playwright : collage de 600 caractères tronqué à 500, collage de 10 lignes tronqué à 6, compteur "X / 500" visible et à jour).

Demande explicite : 6 lignes maximum, et une limite de caractères "à juger" — 500 proposé par l'utilisateur, retenu tel quel.

- **`BaseInputTextarea.vue`** (composant partagé, 10 usages dans l'app — bio, notes, adresses, commentaires...) : ajout de deux props optionnelles `maxLength`/`maxLines`, non appliquées par défaut pour ne pas affecter les 9 autres usages. `maxLength` est bindé au `maxlength` natif de `v-textarea` + active le compteur Vuetify (`counter`). Pour `maxLines`, pas d'équivalent natif Vuetify (`max-rows` ne plafonne que la hauteur visuelle, un collage peut toujours dépasser en lignes réelles) : un `watch` sur le modèle tronque la valeur dès qu'elle dépasse le nombre de lignes autorisé, aussi bien à la frappe qu'au collage.
- Appliqué uniquement au champ Résumé (`maxLength="1000"` `maxLines="6"` — la limite de caractères, proposée à 500, a été portée à 1000 sur demande juste après), dans la page d'ajout ET la modal d'édition (`AddAlbumPage.vue`, `VoyageFormFields.vue`).
- **Défense en profondeur côté backend** (`voyages.ts`) : nouvelle fonction `validateResume()` (limites dupliquées : `RESUME_MAX_LENGTH = 1000`, `RESUME_MAX_LINES = 6`), appelée à la création et à l'édition, juste après la vérification "résumé requis" déjà existante — au cas où l'API serait appelée directement en contournant le formulaire.

## Retour utilisateur : conseil pendant l'upload d'album + bug de fuite d'adresses entre utilisateurs

> ✅ **Fait et testé** (Playwright, deux comptes jetables avec chacun une adresse publique : dropdown de liaison d'adresse sur une note vérifié pour ne montrer que l'adresse du compte connecté, jamais celle de l'autre compte ; conseil affiché pendant un upload de 6 photos, capturé en capture d'écran).

**Nouveau — conseil affiché pendant la création de l'album** : demande explicite, sur l'étape "Ajoutez vos photos" du wizard, une fois "Créer l'album" cliqué et le traitement des photos en cours (cf. plus haut — traitement séquentiel, peut prendre du temps), la zone de dépôt de fichiers est remplacée par un indicateur de progression + une carte `tonal` expliquant qu'on pourra ensuite ajouter des notes jour par jour (ce qui a été fait, contexte des photos, lieux visités) et lier des adresses à chaque note. Objectif : occuper l'attente avec une information utile plutôt qu'un simple spinner. Texte proposé par l'utilisateur, reformulé légèrement pour fluidité (accepté tel quel, "si t'as mieux fais mieux").

**Bug corrigé — fuite d'adresses entre utilisateurs** : signalé par l'utilisateur, en essayant de lier une adresse à une note d'album, le menu déroulant proposait les adresses de **tous** les utilisateurs, pas seulement les siennes. Racine : `loadAddresses()` (`adressesService.ts`) accepte un paramètre `username` optionnel pour scoper la requête, mais deux call sites l'appelaient sans argument (`loadAddresses()`, toutes adresses visibles confondues) :

- `ModalVoyageNotes.vue` (lier une adresse à une note d'album) — corrigé.
- `ModalEditPhoto.vue` (lier une adresse à une photo) — même bug, même correction appliquée par cohérence (non signalé explicitement mais identique).

Les deux scopent désormais sur `authStore.currentUsername`. Un troisième site avec le même appel non scopé existe (`VoyageConsultPage.vue`, `allAdresses` transmis à `VoyageNotes.vue`) mais n'a **pas** été touché : son rôle est de résoudre le nom d'affichage d'une adresse déjà liée à une note existante (qui peut appartenir à n'importe quel propriétaire d'album consulté, pas seulement le visiteur courant) — le scoper sur l'utilisateur courant aurait cassé l'affichage du nom d'adresse en visitant l'album de quelqu'un d'autre. `getAllLieux()` (liste "lieux" séparée, référentiel partagé non lié à un utilisateur — cf. refonte "Ajouter un album" plus haut) n'a délibérément pas été touché non plus.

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

## Retour utilisateur : affichage de la taille cumulée + blocage explicite une fois une limite atteinte

> ✅ **Fait et testé** (Playwright, compte jetable : compteur de taille visible en usage normal ; sélection de 105 photos → zone de dépôt remplacée par le message de limite de nombre ; sélection de 6×200 Mo → remplacée par le message de limite de taille avec "5/100 fichier(s) — 1000 Mo / 1 Go" ; suppression d'une photo en état bloqué → zone de dépôt revient).

Suite de la demande précédente (limite 100 photos / 1 Go). Deux ajouts demandés : afficher la taille cumulée de la sélection par rapport au 1 Go, et remplacer la zone de dépôt ("Cliquez ou glissez...") par un message bloquant explicite dès qu'une limite est atteinte — plutôt que de laisser une zone cliquable qui ne ferait plus rien d'utile.

- **Taille cumulée affichée** : nouveau `formatBytes()` local (Go à 2 décimales si ≥ 1 Go, sinon Mo arrondi) et computed `totalPhotosSizeBytes`. Affiché à côté du compteur de fichiers, dans les deux états (normal et bloqué) : `"X/100 fichier(s) — Y Mo / 1 Go"`.
- **Message bloquant à la place de la zone de dépôt**, avec le texte exact demandé par l'utilisateur (légèrement retouché : "100 photo" → "100 photos", et "1GB" → "1 Go" pour rester cohérent avec le reste de l'interface, déjà en français partout ailleurs) :
  - Limite de nombre : _"La limite de 100 photos est atteinte. Vous devez supprimer des photos pour pouvoir en ajouter d'autres."_
  - Limite de taille : _"Vous avez atteint la limite de 1 Go. Pour ajouter d'autres photos, vous devez en supprimer certaines."_

**Piège trouvé en testant, avant même de livrer** : un premier essai définissait "limite de taille atteinte" comme `totalPhotosSizeBytes >= MAX_TOTAL_SIZE_BYTES` (calculé à la volée) — mais la troncature de `handleFileSelect` s'arrête toujours **juste en-dessous** du seuil (jamais au-dessus), donc ce total n'atteint quasiment jamais exactement 1 Go pile : la condition ne se déclenchait presque jamais en pratique, même quand une sélection venait d'être tronquée pour cause de taille. Remplacé par un flag d'état (`sizeLimitReached`, un `ref` plutôt qu'un computed) : mis à `true` quand `handleFileSelect` a dû tronquer pour cause de taille, remis à `false` dès qu'une photo est supprimée (`removeFile`) — pour redonner une chance d'ajouter à nouveau. Le plafond de nombre (100), lui, reste un simple computed (`length >= MAX_PHOTOS`) : contrairement à la taille, un compte entier peut atteindre exactement la limite sans souci d'arrondi.

**Bug trouvé juste après par l'utilisateur** : le message de troncature ("Maximum 100 photos — seules X des Y nouvelle(s) photo(s) ont été ajoutées", stocké dans `error`) restait affiché indéfiniment une fois apparu — y compris après avoir supprimé une photo, alors qu'il ne reflétait plus l'état courant de la sélection. `removeFile` remettait déjà `sizeLimitReached` à `false` mais oubliait de faire de même pour `error`. Corrigé : `removeFile` vide maintenant aussi `error`. Reproduit le scénario exact rapporté (sélection de 99 photos puis 16 de plus, une seule acceptée) puis vérifié que le message disparaît bien après suppression d'une photo.

## Retour utilisateur : suppression d'album — vrai modal (au lieu du `confirm()` natif) + suppression possible depuis le détail

> ✅ **Fait et testé** (Playwright, compte jetable : suppression depuis la liste des albums et depuis la page de détail, dans les deux cas vérifié qu'aucun `confirm()` natif du navigateur ne se déclenche, que "Annuler" préserve l'album, que "Supprimer" le retire bien en base et navigue hors de la page si on était sur son détail).

- **Remplacement du `confirm()` natif** : `useDeleteVoyage.ts` appelait `confirm(...)` (popup native moche, non stylable) avant de supprimer. Nouveau composant `ModalDeleteVoyage.vue`, ouvert via `modalStore.open()` (même mécanisme que les autres modals de l'app) ; le composable ne fait plus que la suppression elle-même, la confirmation est désormais uniquement portée par le modal.
- **Nouveau : suppression possible depuis la page de détail d'un album** (`VoyageConsultPage.vue`) — jusque-là uniquement possible depuis la liste (petite croix sur la card). Bouton "Supprimer l'album" ajouté à côté de "Ajouter des photos"/"Ajouter des notes" (même style `outlined`/`color="error"` que "Supprimer les notes", déjà établi sur cette page pour les actions destructives) ; navigue vers la liste des albums après suppression réussie (`router.back()`, même fonction déjà utilisée par le bouton "Retourner à la liste des albums" de cette page).
- **Redesign du modal, sur retour explicite de l'utilisateur** ("le modal est immonde, fais quelque chose de beau et moderne, quitte à reprendre le composant de base") : plutôt que d'utiliser les slots `#dialog-title`/`#dialog-actions` standard de `BaseDialog.vue` (en-tête avec bordure + petite croix, actions alignées à droite avec bordure du dessus — l'apparence générique utilisée par tous les autres modals de l'app), tout le contenu est construit dans le seul slot `#dialog-text` : badge circulaire rouge pâle avec icône poubelle centré en haut, titre centré avec le nom de l'album, description courte, encart d'avertissement teinté rouge clair (icône + texte "Attention, cette suppression est définitive." — texte exact demandé), puis deux boutons pleine largeur "Annuler"/"Supprimer". `BaseDialog.vue` lui-même n'a **pas** été modifié (le composant partagé par tous les modals de l'app reste intact) — seul `ModalDeleteVoyage.vue` adopte cette présentation en n'utilisant qu'un seul de ses slots, plus `card-class="rounded-xl"` pour des coins plus doux.

## Bug trouvé juste après par l'utilisateur : la liste des albums ne se rafraîchissait pas visuellement après suppression

> ✅ **Fait et testé** (Playwright, deux albums créés, suppression de l'un depuis la liste sans aucun rechargement manuel de page : l'album supprimé disparaît immédiatement, l'autre reste affiché).

Après suppression depuis la liste, l'album restait affiché visuellement tant qu'on ne rechargeait pas la page à la main. Racine : `bus.on(TRIGGER_SEARCH_VOYAGES, ...)` (déclenché par `useDeleteVoyage.ts` après une suppression réussie) appelle `reloadList()`, qui ne fait que rafraîchir `allVoyages` (la liste brute côté API) — mais ce qui est réellement affiché à l'écran vient de `displayedVoyages`, peuplé uniquement par `updateFilters()`, jamais rappelée automatiquement quand `allVoyages` change (seulement au montage de la page et quand les filtres eux-mêmes changent, via un `watch` dédié). L'album supprimé disparaissait donc bien de `allVoyages` en mémoire, mais `displayedVoyages` restait figé sur l'ancien état tant qu'un filtre n'était pas modifié.

**Corrigé** en faisant appeler `updateFilters()` directement à la fin de `reloadList()`, pour que les deux restent toujours synchronisés quel que soit l'appelant (au passage, l'appel redondant à `updateFilters()` au montage de la page, devenu inutile, a été retiré).

## Retour utilisateur : limite de 10 pays par album

> ✅ **Fait et testé** (Playwright : sélection de 11 pays, tronqué à 10 avec message d'erreur affiché sous les deux champs — pays et lieux, qui partagent la même variable d'erreur).

- **Frontend** : `MAX_COUNTRIES = 10` dans `AddAlbumPage.vue` (wizard) et `VoyageFormFields.vue` (modal d'édition). Sélectionner un 11e pays le retire immédiatement et affiche "Maximum 10 pays par album".
- **Backend** (défense en profondeur) : même limite dans `voyages.ts` (`MAX_COUNTRIES`), vérifiée à la création et à l'édition, juste après la vérification "au moins un pays est requis" déjà existante.

**Bug trouvé en testant, avant même de livrer** : la première version enforçait la limite dans un `watch(() => form.countries, ...)`, mais le champ avait aussi `@update:model-value="error = ''"` pour effacer les erreurs des autres étapes — les deux réagissaient au même changement, et le `error = ''` s'exécutait après le watch, effaçant systématiquement le message "Maximum 10 pays" qu'on venait de poser (le plafonnement à 10 fonctionnait bien, seul le message n'apparaissait jamais). Corrigé en déplaçant toute la logique (troncature + message) dans le handler `@update:model-value` lui-même (`onCountriesChange`), qui remplace l'ancien `error = ''` plutôt que de coexister avec un watch séparé sur la même source.

## Retour utilisateur : simplification du résumé sur le détail d'un album (pays/lieux rappelés, ancien bloc "En savoir plus" retiré)

> ✅ **Fait et testé** (Playwright : bloc "En savoir plus"/"Ajouter les infos du lieu" confirmé absent, nouveau résumé de pays/lieux confirmé visible sous "RÉSUMÉ" et au-dessus du texte, sur les deux layouts mobile et desktop).

- **Retiré** (`VoyageConsultActionBar.vue`) : le bloc de la colonne de droite qui répétait pays/lieu en gros texte, avec parfois une image statique par ville (`mapImagePath`, lookup sur un fichier `assets/map/{ville}.png` — présent seulement pour quelques villes, d'où le "parfois"), et les boutons "En savoir plus : {lieu}" / "Ajouter les infos du lieu : {lieu}" (fonctionnalité de fiches-lieux au niveau de l'album, distincte de la carte interactive des photos géolocalisées `PhotoMap`, elle-même conservée).
- **Ajouté** : un rappel compact pays + lieux (icônes `mdiEarth`/`mdiMapMarkerOutline` + texte, séparés par nom, en `caption` discret) directement sous le titre "RÉSUMÉ" et au-dessus du texte du résumé — sur les deux layouts (mobile et desktop, qui dupliquent déjà ce bloc dans ce fichier plutôt que de partager un sous-composant, cohérent avec l'existant).
- **Nettoyage en cascade** : une fois ce bloc retiré, `ModalConsultLieux.vue`, `ModalAddInfoLieu.vue`, `ModalModifyInfoLieu.vue`, `ModalDeleteInfoLieu.vue` et le composable `useGetLieux.ts` se sont retrouvés totalement orphelins (plus aucun import nulle part dans le code, vérifié par recherche) — supprimés, même logique que les nettoyages précédents (`ParticipantsChart.vue`, `CountriesChart.vue`). La fonctionnalité "lier une photo à un lieu" (via `ModalEditPhoto.vue`, un chemin de code entièrement séparé) n'est **pas** affectée — elle passe directement par `lieuxService.ts`/`GET /api/lieux`, jamais par les composants supprimés. Les routes backend de CRUD sur les fiches-lieux (`POST`/`PUT /api/lieux/...`) n'ont pas été touchées : leurs seuls appelants côté frontend viennent d'être supprimés, elles sont donc désormais inatteignables depuis l'UI, mais les retirer serait une décision de portée plus large (perte de capacité API) que ce qui a été demandé — signalé mais non fait.

## Bug trouvé en discutant : la card de l'album ne reflétait pas la nouvelle couverture sans recharger la page

> ✅ **Fait et testé** (Playwright, album à 2 photos : changement de couverture via le bouton d'action rapide, vérifié que l'image de la card en haut de la page se met à jour immédiatement, sans rechargement).

Après clic sur "Faire de cette photo la photo de couverture de l'album", le backend met bien à jour `voyages.picture` en base (déjà vérifié lors de l'implémentation initiale du bouton) — mais rien ne rafraîchissait la valeur déjà chargée en mémoire côté frontend (`voyageInfo.picture`, affichée par la `VoyageCard` en haut de la page). Le callback `onPhotoUpdated` de `editPhoto()` (`VoyageConsultPage.vue`) ne mettait à jour que le tableau `photos` (la liste "Toutes les photos"), jamais `voyageInfo`.

**Corrigé** : quand la photo mise à jour a `isMain: true`, le callback met maintenant aussi à jour `voyageInfo.value.picture` avec l'URL de cette photo, et désélectionne localement `isMain` sur les autres photos du tableau (cohérent avec le backend, qui ne permet qu'une seule photo principale par album).

**Question posée en parallèle, pas un bug** : "si je clique sur le bouton depuis une photo mais que je clique sur Annuler, ça la laisse [changée], c'est réglable ?" — Oui c'est réglable, mais ça irait à l'encontre de ce qui avait été explicitement demandé pour ce bouton (sauvegarde immédiate au clic, indépendante du "Confirmer"/"Annuler" du reste du formulaire — la coche verte qui "reste affichée" en est la preuve). Rendre "Annuler" capable de défaire une action déjà confirmée et affichée comme validée serait un changement de comportement, pas une correction — pas fait sans confirmation explicite.

## Retour utilisateur : limites 100 photos / 1 Go étendues à l'ajout de photos sur un album existant

> ✅ **Fait et testé** (compte jetable, album seedé directement en base pour simuler différents états : à 96/100 photos, une tentative d'ajout de 5 photos rejetée côté API — `"Maximum 100 photos par album (96 déjà présentes)"` ; à ~1,03 Go, une tentative d'ajout d'un fichier de 100 Mo rejetée — `"La taille totale des photos de l'album ne peut pas dépasser 1 Go"` ; côté UI, modal ouvert sur cet album à 1,03 Go : compteur affichant correctement le total de l'album ("1/100 fichier(s) — 1.03 Go / 1 Go"), message bloquant affiché à la place de la zone de dépôt ; sur un album vide, deux sélections de fichiers successives (2 puis 3) vérifiées comme cumulatives — 5/100 au total, aucun fichier perdu).

Question de l'utilisateur, en creusant l'ajout de photos sur un album déjà existant (bouton "Ajouter des photos" sur la page de détail, différent du wizard de création) : les limites de 100 photos / 1 Go posées plus tôt cette session étaient-elles bien appliquées ici aussi ? Réponse à l'époque : non — portée initialement limitée à la création (`AddAlbumPage.vue` / `createVoyage`), jamais étendue à `ModalAddPhotos.vue` / `addPhotosToVoyage`. Demande de l'utilisateur : combler cet écart.

- **`ModalAddPhotos.vue`** entièrement repris sur le modèle de l'étape "photos" du wizard de création : compteur "X/100 fichier(s) — Y / 1 Go" toujours visible, zone de dépôt remplacée par un message bloquant explicite une fois une limite atteinte, liste des fichiers sélectionnés repliable (10 affichés, "Voir plus"/"Voir moins"), et correction du même bug "remplace au lieu d'ajouter" déjà corrigé dans le wizard mais jamais porté ici (rouvrir le sélecteur ajoutait — remplaçait en réalité — la sélection précédente).
- **Différence clé avec le wizard** : les limites portent ici sur l'**album dans son ensemble**, pas seulement sur le lot en cours d'ajout — un album qui a déjà 96 photos ou 900 Mo ne doit plus pouvoir en recevoir qu'à hauteur de la marge restante. `VoyageConsultPage.vue` transmet au modal le nombre de photos déjà présentes et leur taille cumulée (`existingPhotosCount`, `existingTotalSizeBytes`, calculés depuis la liste de photos déjà chargée pour la page) ; le modal les additionne à sa propre sélection pour calculer compteur, troncature et message bloquant.
- **Défense en profondeur côté backend** (`addPhotosToVoyage`) : nouvelle requête `SELECT COUNT(*), SUM(size) FROM photos WHERE voyage_folder = ...` avant tout traitement des fichiers reçus, comparée à `MAX_PHOTOS_PER_VOYAGE` (100, nouvelle constante — jusqu'ici seul `upload.array('photos', 100)` de multer plafonnait, mais uniquement par requête, jamais par rapport au total déjà en base) et `PHOTOS_MAX_TOTAL_SIZE_BYTES` (1 Go, déjà défini pour `createVoyage`, réutilisé ici). Rejette en 400 avant tout traitement d'image si l'ajout ferait dépasser l'une des deux limites.

## Bug signalé par l'utilisateur : "Retourner à la liste des albums" ne fonctionnait pas depuis le détail d'un album

> ✅ **Fait et testé** (Playwright, compte jetable : clic sur le bouton depuis `/album/:folder`, navigation effective vers `/u/<username>/albums`, aucune erreur console — contre `Uncaught Error: Missing required param "username"` avant correction, capturée en direct par l'utilisateur dans sa console navigateur).

**Root cause** : `VoyageCard.vue`, fonction `goToVoyagesList()` — utilisait `route.params.username` pour construire la navigation vers la liste des albums. Or ce bouton n'apparaît que sur la page de détail d'un album (`isVoyageConsultPage`), dont la route est `/album/:folder` — **sans paramètre `username`** (cf. le bug corrigé plus tôt cette session sur l'absence de ce paramètre, qui avait nécessité l'ajout de `ownerUsername` à `IVoyage`). `route.params.username` valait donc toujours `undefined`, et `router.push` vers une route qui exige ce paramètre (`/u/:username/albums`) levait une erreur bloquante au clic.

**Correctif** : `props.cardInfos.ownerUsername ?? authStore.currentUsername` — `VoyageCard.vue` reçoit déjà `voyageInfo` (qui inclut `ownerUsername` depuis le correctif précédent) en tant que `cardInfos` depuis `VoyageConsultActionBar.vue`. Repli sur l'utilisateur courant si `ownerUsername` est absent (garde défensive, ne devrait pas arriver en pratique).

## Retour utilisateur : "Supprimer les notes" utilisait encore un `confirm()` natif du navigateur

> ✅ **Fait et testé** (Playwright, compte jetable avec notes : aucun dialogue natif du navigateur déclenché au clic — écouteur `page.on('dialog', ...)` resté silencieux —, modal personnalisé affiché avec le texte attendu, "Annuler" laisse les notes intactes, "Supprimer" les supprime bien).

Signalé par l'utilisateur : le bouton "Supprimer les notes" sur le détail d'un album n'était "pas bon" — il voulait le même traitement que "Supprimer l'album" ("iso supprimer l'album"). En creusant : `useDeleteVoyageNotes.ts` appelait encore `confirm()` (popup native du navigateur) avant de supprimer — exactement le pattern que l'utilisateur avait fait remplacer plus tôt cette session pour la suppression d'album, jamais porté ici.

- **`useDeleteVoyageNotes.ts`** : `confirm()` natif retiré — le composable ne fait plus que l'appel de suppression, la confirmation se fait désormais via un modal applicatif (même changement de responsabilité que `useDeleteVoyage.ts` avait déjà reçu).
- **Nouveau `ModalDeleteNotes.vue`** : repris à l'identique du patron visuel de `ModalDeleteVoyage.vue` (badge circulaire rouge pâle, titre centré, encart d'avertissement "Attention, cette suppression est définitive.", deux boutons pleine largeur) — mêmes styles, adaptés au contexte notes (icône `mdiNoteRemoveOutline`, texte précisant que seules les notes sont supprimées, pas les photos).
- `VoyageConsultPage.vue` : le bouton "Supprimer les notes" ouvre désormais ce modal (`openDeleteNotesModal()`) au lieu d'appeler la suppression directement.

## Retour utilisateur : espacement entre "Supprimer les notes" et "Supprimer l'album"

> ✅ **Fait et testé** (capture d'écran : espace visible entre les deux boutons, plus de risque de clic accidentel sur le mauvais bouton destructif).

Demande explicite : un peu plus d'espace entre ces deux boutons adjacents (tous deux rouges/destructifs, juste à côté l'un de l'autre). `class="ml-3"` ajoutée sur le bouton "Supprimer l'album".

## Bug signalé par l'utilisateur : la carte du haut s'affichait même sans aucune photo géolocalisée

> ✅ **Fait et testé** (Playwright, compte jetable : album avec une seule photo sans coordonnées GPS → carte absente du DOM ; même album après ajout d'une photo avec coordonnées réelles → carte apparaît).

**Root cause** : `VoyageConsultActionBar.vue` — la version mobile de la carte était déjà correctement gardée par `v-if="photosWithLoc.length"` (uniquement les photos géolocalisées), mais la version desktop (bloc `#right-side` de la mise en page desktop) utilisait `v-if="props.photos && !lgAndDown"` — vérifiait seulement qu'il existe des photos, sans tenir compte du fait qu'elles soient géolocalisées ou non. Un album avec des photos mais aucune coordonnée GPS affichait donc quand même la carte (vide).

**Correctif** : condition alignée sur celle déjà utilisée côté mobile — `v-if="photosWithLoc.length && !lgAndDown"`.

## Retour utilisateur : nombre de photos affiché sur la card d'un album (liste + détail)

> ⚠️ **Placement remplacé** — voir plus bas "Retour utilisateur : troncature résumé/tags/lieux + compteur photos déplacé sur la card album" : le compteur n'est plus à côté du titre mais à côté du bouton "Ouvrir l'album" (peu visible à cet endroit selon l'utilisateur). Le backend (`photo_count` en sous-requête, `IVoyage.photoCount`) est inchangé, seul le placement en template a bougé.

> ✅ **Fait et testé** (compte jetable, album de 2 photos : `photoCount: 2` confirmé sur `GET /api/voyages` (liste) et `GET /api/voyages/by-folder/:folder` (détail) ; "— 2 photos" visible sur la card à la fois sur la page liste des albums et sur la page détail d'un album, `VoyageCard.vue` étant le même composant partagé par les deux).

Placement suggéré par l'utilisateur, retenu tel quel : à droite du titre, séparé par un tiret cadratin (même séparateur "—" déjà utilisé ailleurs sur cette card pour la plage de dates). Le titre et le compteur sont dans une même ligne flex (`flex-wrap`) : reste sur la même ligne si la largeur de la card le permet, repasse à la ligne sous le titre sinon (titres longs) — pas de troncature nécessaire.

- Backend (`backend/src/routes/voyages.ts`) : sous-requête corrélée `(SELECT COUNT(*) FROM photos WHERE photos.voyage_folder = voyages.folder) AS photo_count`, ajoutée aux trois requêtes qui alimentent `VoyageCard.vue` — liste (`getAllVoyagesFromDataVoyages`), détail par id (`getVoyageByIdFromDataVoyages`) et détail par folder (`getVoyageByFolderFromDataVoyages`). `rowToVoyage()` expose `photoCount` seulement si la colonne a été sélectionnée (comme `ownerUsername`) — les autres endpoints (create/update) continuent de fonctionner sans, la card masque simplement le compteur si absent.
- Frontend : `IVoyage.photoCount?: number` ; pluralisation ("1 photo" / "N photos", même convention que "abonné"/"abonnés").

## Retour utilisateur : troncature résumé/tags/lieux + compteur photos déplacé sur la card album

> ✅ **Fait et testé** (compte jetable, album créé en base directement avec un résumé de 152 caractères, 5 tags et 5 lieux, 3 photos ; page liste des albums vérifiée en Playwright : résumé tronqué à 100 caractères + "…", seuls les 3 premiers tags affichés + "…", seuls les 3 premiers lieux affichés + "…", "(3 photos)" bien affiché à droite du texte du bouton "Ouvrir l'album" — capture d'écran à l'appui).

`VoyageCard.vue` (partagé par la page liste des albums et la card résumé de la page détail, distingué en interne via `isVoyageConsultPage`) :

1. **Résumé** : nouveau computed `truncatedResume` — tronque à 100 caractères (`RESUME_PREVIEW_LENGTH`) et ajoute "..." si le résumé dépasse cette longueur. L'ancien bouton "Voir le résumé" / "Masquer le résumé" (`v-expand-transition` + état `show`) est supprimé : le résumé (tronqué) est désormais toujours visible directement, plus besoin de dépli/repli vu qu'il tient sur une longueur bornée.
2. **Tags** et **lieux** : même patron pour les deux, factorisé en deux paires de computed (`visibleTags`/`hasMoreTags`, `visibleLocations`/`hasMoreLocations`) — seuls les 3 premiers éléments (`CARD_PREVIEW_LIMIT`) sont rendus, un "..." final s'affiche si la liste complète en contient davantage.
3. **Compteur de photos** : retiré de côté du titre (voir section précédente, marquée remplacée) et déplacé dans le bouton "Ouvrir l'album" lui-même, à droite du texte du bouton (`(${photoCountLabel})`, visible seulement si `photoCount` est défini) — l'utilisateur le trouvait peu visible à son ancien emplacement. Aucun changement backend nécessaire, `photoCount` était déjà exposé sur les trois endpoints concernés.

## Retour utilisateur : nombre de photos sur la page détail d'un album

> ✅ **Fait et testé** (compte jetable, album de 5 photos : "— 5 photos —" confirmé visible sans focus/interaction sur `GET /album/:folder`, capture d'écran à l'appui — bien positionné sous la rangée de boutons "Ajouter des photos" / "Ajouter des notes" / "Supprimer l'album", au-dessus de la grille de photos).

Emplacement choisi après un premier essai refusé par l'utilisateur (un petit chip à côté du pays sur l'image de couverture, jugé "bof") : `VoyageConsultPage.vue` affiche désormais le compte en gros, centré, en `h5` gras couleur primaire, encadré de tirets ("— N photos —"), dans sa propre ligne juste après la rangée d'actions et juste avant la barre d'onglets/grille de photos. Nouveau computed local `photoCountLabel` basé sur `photos.value.length` (le tableau déjà chargé par cette page pour la grille) plutôt que sur `voyageInfo.photoCount` — évite une dépendance à un champ qui pourrait diverger du rendu réel si des photos sont ajoutées/supprimées sans recharger `voyageInfo`.

## Bugs trouvés par l'utilisateur : boutons de gestion visibles pour un simple visiteur, carte vide sur un album sans photo localisée, pop-up "qui a liké" qui fermait tout le modal photo

> ✅ **Fait et testé** (deux comptes jetables A et B, A consultant l'album de B : "Modifier les informations de l'album", "Ajouter des photos", "Ajouter des notes", "Supprimer l'album", "Modifier la photo" et "Supprimer la photo" tous confirmés absents pour A — visibles seulement pour B ou un admin ; bloc carte confirmé totalement absent du DOM sur un album de 3 photos sans aucune localisée ; modal "qui a liké" ouvert depuis le modal photo puis fermé — retour confirmé sur le modal photo plutôt que fermeture totale, capture d'écran à l'appui).

**1. Boutons de gestion visibles pour n'importe quel visiteur connecté** — plusieurs `v-if="isAuthenticated"` ne vérifiaient que la connexion, pas la propriété du contenu : un visiteur A connecté voyait "Modifier"/"Supprimer" sur l'album et les photos de B. Le backend, lui, a toujours correctement refusé ces actions (403 via `canMutate`, propriétaire ou admin) — un problème d'affichage trompeur plutôt qu'une faille de sécurité, mais trompeur quand même (clic → erreur). Corrigé à trois endroits :

- `VoyageConsultActionBar.vue` ("Modifier les informations de l'album", desktop + mobile) : nouveau `canEditVoyage` (`isAdmin || ownerUsername === currentUsername`), remplace `isAuthenticated`.
- `VoyageConsultPage.vue` (rangée "Ajouter des photos"/"Ajouter des notes"/"Supprimer l'album") : nouveau `canManageAlbum` (même formule, réutilise `isOwnAlbum` déjà existant pour la modération des commentaires), remplace `isAuthenticated`.
- `PhotoInfo.vue` ("Modifier la photo"/"Supprimer la photo", dans le modal d'ouverture d'une photo — partagé entre l'album, "Photos à la une" et le carrousel du profil) : nouveau prop `isOwnContent`, transmis par chaque page appelante qui sait déjà si on consulte son propre contenu (`isOwnAlbum` sur l'album, `isOwnProfile` ailleurs) via `ModalOpenPhoto.vue` ; combiné avec `authStore.isAdmin` dans un `canManagePhoto` local.

**2. Carte vide (grise, sans tuiles) sur un album sans aucune photo localisée** — `VoyageConsultActionBar.vue` décidait d'afficher le bloc carte via `photo.latitude !== 0 && photo.longitude !== 0`, un test vulnérable à `NaN` (`NaN !== 0` vaut `true`). Or 46 photos réelles en base (issues d'un bug d'extraction GPS déjà corrigé côté backend depuis, cf. `extractExifData`) ont justement `latitude`/`longitude` à `NaN`. Le bloc carte s'affichait donc (liste non vide), mais `PhotoMap.vue` lui-même filtre déjà correctement ses marqueurs par test de vérité (`p.latitude && p.longitude`, faux pour `NaN`) — d'où une carte sans aucun marqueur, rendue vide. Corrigé en alignant `photosWithLoc` sur le même test de vérité que `PhotoMap.vue`. Les 46 photos concernées n'ont pas été retouchées en base (hors-scope, contenu réel existant) — signalé à l'utilisateur, correctif proposé si souhaité.

**3. Pop-up "qui a liké" qui fermait tout le modal photo** — `modalStore` (Pinia) ne gère qu'un seul modal actif à la fois (pas d'empilement) : ouvrir le pop-up des likes depuis le modal photo _remplaçait_ ce dernier plutôt que de s'empiler dessus, et le fermer (X, clic sur le fond, Échap — tous convergent vers le même `close()`) réinitialisait donc tout l'état plutôt que de revenir en arrière. Corrigé en ajoutant une pile légère à `modalStore.ts` : `open(state, { stacked: true })` empile le modal courant avant de le remplacer, `close()` dépile s'il y a un précédent au lieu de tout réinitialiser (comportement inchangé pour tout usage normal de `open()`, la pile restant vide). Appliqué uniquement à `LikeButton.vue` → `ModalLikersList` (seul cas signalé) ; limite connue acceptée : le modal photo remonté est une nouvelle instance, donc si l'utilisateur avait navigué vers une autre photo (flèches suivant/précédent) avant d'ouvrir les likes, il retombe sur la photo initialement ouverte plutôt que celle qu'il consultait juste avant.

**Nettoyage en passant** : un dernier reliquat du champ `time` (retiré de l'app plus tôt cette session) avait été oublié dans la route `GET /api/photos/:folder` de `server.ts` (définie inline, pas dans `voyages.ts` où le reste avait été nettoyé) — supprimé.

## Retour utilisateur : filtre "Tags" de la liste des albums en select multiple, avec icônes, bug du bouton "Supprimer ce filtre"

> ✅ **Fait et testé** (Playwright sur `/u/starki/albums` : dropdown compact confirmé à la place des 20 puces toujours affichées, icônes mdi confirmées visibles à la fois dans la liste déroulante et sur les puces sélectionnées, sélection de plusieurs tags confirmée persistée dans `tempVoyageListFilter.tags` ; bug du bouton de suppression reproduit puis corrigé dans les trois scénarios testés — clic direct pendant que le menu est encore ouvert, clic juste après fermeture au clavier (Échap), et clic après un blur normal — les trois ramènent bien `tempVoyageListFilter.tags` à `[]` et font disparaître le bouton).

**Passage en select multiple** (`VoyagesListSideFilter.vue`) : les 20 puces `PHOTOGRAPHY_INTERESTS` toujours affichées dans le panneau "Tags" remplacées par un unique `BaseInputAutocomplete` (`multiple chips closable-chips`), `v-model` directement sur `tempVoyageListFilter.tags` — même tableau qu'avant, juste un composant d'affichage différent. Fonction `toggleTagFilter` devenue inutile, supprimée.

**Icônes mdi dans le filtre** : `BaseInputAutocomplete.vue` (composant partagé, utilisé aussi par les champs Pays/Lieu) modifié pour transmettre au `v-autocomplete` interne les slots `#item`/`#chip` du parent quand ils sont fournis (`v-if="$slots.item"` / `v-if="$slots.chip"`, sinon le rendu par défaut de Vuetify reste inchangé — non-régressif pour tous les autres usages du composant). **Piège Vuetify 4 (bêta) rencontré en cours de route** : contrairement à Vuetify 3, dans cette version les slots `#item`/`#chip` de `VSelect`/`VAutocomplete` exposent l'objet brut directement via `item` (ex. `item.icon`), pas sous `item.raw.icon` comme la documentation Vuetify 3 le laisserait penser — la première tentative avec `item.raw.icon` plantait la page (`Cannot read properties of undefined`), corrigé en lisant le code source de `VSelect.js` directement plutôt que de deviner. Sans lien avec le bug déjà documenté plus haut (`#item` + `#selection` combinés → boucle de réactivité infinie sur le champ Pays) : `#chip` n'est pas `#selection`, aucun crash observé ici.

**Bug trouvé et corrigé : le bouton "Supprimer ce filtre" ne répondait pas au clic** — tant que le champ Tags gardait le focus (menu encore ouvert, ou juste refermé au clavier via Échap), le premier clic sur ce bouton était systématiquement absorbé par la fermeture/le blur du menu Vuetify avant d'atteindre le handler `@click` du bouton (comportement standard mais gênant des overlays Vuetify : le clic "consommé" par la fermeture ne se propage pas plus loin). Reproduit avec Playwright dans trois scénarios (clic direct menu ouvert, Échap puis clic, clic normal après un blur ailleurs) — seul le troisième fonctionnait avant correctif. Corrigé en remplaçant `@click` par `@mousedown.prevent` sur ce bouton spécifiquement : `.prevent` sur `mousedown` coupe le blur natif du champ avant que Vuetify ne reprenne la main sur l'événement, donc l'action s'exécute immédiatement quel que soit l'état du menu.

## Retouches sur le badge de visibilité, + bug trouvé : photo de couverture d'album pas mise à jour sans recharger la page

> ✅ **Fait et testé** (badge : allers-retours sur l'opacité du fond confirmés à l'écran, actuellement `rgba(60, 60, 60, 0.8)`, gris opaque foncé, texte dans la couleur de visibilité — visible aussi bien sur la carte de la liste des albums que sur celle en haut de la page de consultation d'un album ; couverture : compte jetable avec un album 2 photos (rouge = couverture initiale, bleue = à définir), changement de couverture depuis le modal "Modifier la photo" ouvert sur la photo bleue, confirmé sans recharger la page — la carte d'album en haut passe bien du rouge au bleu, vérifié par comparaison directe du `src` de l'image avant/après).

**Badge de visibilité** : fond repassé plusieurs fois selon retours successifs — d'abord opaque coloré, puis gris très translucide (`0.18`), correction finale vers un gris opaque foncé (`rgba(60, 60, 60, 0.8)`) qui reste lisible sur n'importe quelle photo de couverture tout en gardant le texte/icône dans la couleur de visibilité (vert/orange/rouge, `v-chip variant="text"`, sans fond Vuetify propre). Affiché désormais aussi sur la carte de la page de consultation d'un album (`isVoyageConsultPage`) — la condition qui le masquait spécifiquement à cet endroit a été retirée, seuls les autres éléments propres à cette page (bouton spine, suppression, "Ouvrir l'album") restent conditionnés par `isVoyageConsultPage`.

**Bug trouvé et corrigé : photo de couverture pas mise à jour sans recharger la page** — `ModalEditPhoto.vue` a bien un bouton "Faire de cette photo la photo de couverture de l'album" (`setCoverPhoto`) qui persiste correctement côté serveur (`isMain: true`, cascade déjà en place dans `modifyPhotoMeta` pour mettre à jour `voyages.picture`) et appelle même déjà `props.onPhotoUpdated?.(photo)` — mais le seul endroit qui ouvre ce modal pour une photo consultée dans le viewer (`PhotoInfo.vue`, bouton "Modifier la photo", utilisé par la page de consultation d'un album ET par "Mes Photos"/le globe/le carrousel du profil) ne passait **aucun** callback `onPhotoUpdated` à `ModalEditPhoto` — l'information n'allait donc nulle part, y compris vers `VoyageConsultPage.vue` dont la carte du haut (`VoyageConsultActionBar` → `VoyageCard`) est alimentée par son propre état local `voyageInfo.picture`, jamais retouché après un tel changement. Corrigé sur le même patron déjà en place pour la suppression de photo (`PHOTO_DELETED`, déjà émis par ce même fichier avec un commentaire expliquant que `PhotoInfo.vue` n'a pas accès à l'état des pages appelantes) : nouvel événement `EventBusName.PHOTO_UPDATED`, émis par `PhotoInfo.vue` avec `{ folder, photo }`, écouté par `VoyageConsultPage.vue` qui met à jour `photos.value` (photo modifiée remplacée dans le tableau local) et, si `photo.isMain` est vrai, `voyageInfo.value.picture` (+ retire `isMain` des autres photos locales pour rester cohérent avec l'exclusivité déjà appliquée côté serveur). Passage par l'event bus plutôt que par un prop/callback classique par cohérence avec le patron déjà établi dans ce fichier pour la suppression — pas une nouvelle convention introduite pour l'occasion.

## Signalement utilisateur : album privé de user B "consultable" par user A — pas une vraie fuite, mais un vrai bug d'affichage

> ✅ **Fait et testé** (compte jetable A non abonné à B, album privé de B — d'abord créé directement `visibility='private'`, puis re-testé après un vrai `PUT` de public à privé comme lors d'un vrai retour utilisateur sur ce même sujet : liste des albums de B via l'API confirmée vide pour A, détail par dossier et par id confirmés 404, page profil de B confirmée sans le titre de l'album privé, page liste confirmée sans lui non plus. Navigation directe vers l'URL de l'album privé, AVANT correctif : reproduite exactement — une carte d'album "vide" avec titre placeholder "Titre" et badge "Public" s'affichait à la place d'un message d'erreur, malgré un toast d'erreur discret en bas d'écran ; APRÈS correctif : écran "Cet album n'existe pas ou n'a pas pu être récupéré" confirmé à la place, plus aucune carte. Non-régression vérifiée sur un album public réel existant, toujours chargé normalement).

**Investigation** : `visibilityScope`/`canView` (`backend/src/lib/ownership.ts`) et la route `GET /api/voyages/by-folder/:folder` ont été revérifiés de bout en bout (liste scopée par profil, détail par dossier, détail par id, accès anonyme) — **aucune fuite de données réelle constatée à aucun niveau**, le backend renvoie systématiquement une liste vide ou un 404 à un non-propriétaire/non-abonné sur du contenu privé, avec ou sans authentification.

**Le vrai bug, purement frontend** : `getVoyageByFolderFromDataVoyages` (`src/services/voyageService.ts`) utilisait `fetch()` sans jamais vérifier `response.ok` avant d'appeler `response.json()` — or `fetch` ne rejette **jamais** sur un statut 4xx/5xx (seulement sur une vraie erreur réseau). Sur le 404 renvoyé pour un album privé, cette fonction retournait donc silencieusement le corps d'erreur JSON (`{ error: "Voyage not found for folder: ..." }`) comme si c'était un `IVoyage` valide. `VoyageConsultPage.vue` assignait ce résultat à `voyageInfo.value` sans qu'aucune exception ne soit levée, et `VoyageCard.vue` — recevant un objet qui n'a aucun des champs attendus — retombait sur ses valeurs de prop par défaut ("Titre", pays "France", badge "Public"), affichant une carte d'album factice mais crédible plutôt qu'un message d'erreur. Le second appel de la même fonction de chargement (`getVoyagePhotos`, dans `photosService.ts`, qui lui vérifiait déjà correctement `response.ok`) levait bien une exception — mais le `catch` de `loadVoyageData` ne positionnait `errorMessage` que si le message contenait le texte `"not valid JSON"` (un cas d'erreur bien plus spécifique que celui-ci), donc cette exception réelle n'aboutissait finalement qu'à un toast discret, sans jamais remplacer le contenu de la page par l'écran d'erreur pourtant déjà prévu pour ce cas.

**Corrigé à la fois à la source et en profondeur** : `voyageService.ts` — `getVoyageByFolderFromDataVoyages`, `getVoyageByIdFromDataVoyages` et `getAllVoyagesFromDataVoyages` vérifient désormais `response.ok` et lèvent une exception sur un statut d'erreur (même patron déjà utilisé dans `photosService.ts`, qui n'avait jamais eu ce problème). `VoyageConsultPage.vue` — le filtre étroit sur le texte de l'erreur dans `loadVoyageData` a été retiré : **tout** échec de chargement (album privé, inexistant, erreur réseau...) affiche désormais l'écran d'erreur dédié, sans dépendre de la formulation exacte du message.

## Bug trouvé en aparté (signalé par l'utilisateur après coup) : boutons de gestion sur `VoyageCard.vue` visibles pour n'importe quel visiteur connecté

> ✅ **Fait et testé** (deux comptes jetables A/B avec un album chez B : A consultant la liste d'albums de B confirmé sans le bouton suppression ni la pastille de personnalisation de tranche sur la carte ; B consultant sa propre liste confirmé avec les deux — capture d'écran à l'appui pour le cas A).

Repéré en testant le correctif précédent (le badge "Public" d'une carte affichée à l'admin en train de tester). `VoyageCard.vue` : le bouton de suppression et la pastille "personnaliser la tranche" ne vérifiaient que `isAuthenticated`, sans aucune vérification de propriété — même classe de bug que celle déjà corrigée cette session sur `VoyageConsultActionBar.vue`/`PhotoInfo.vue`, mais ce composant-carte (utilisé dans les listes d'albums et sur la page profil, contrairement aux deux premiers) n'avait pas été couvert par ce correctif-là.

**Complication** : `cardInfos.ownerUsername` n'est disponible que sur l'endpoint de détail d'un album (avec sa jointure `users`) — l'endpoint de liste, lui, ne le renseigne jamais. Un test par propriétaire au niveau de la carte elle-même était donc impossible sans changer l'API. Contourné en s'appuyant sur le fait que les deux pages qui affichent des listes de cartes (`VoyagesListPage.vue`, `HomeVoyages.vue`) sont elles-mêmes déjà scopées à un seul profil et connaissent déjà `isOwnProfile` (comparaison route/profil vs utilisateur connecté) — nouveau prop `isOwnProfile` sur `VoyageCard.vue`, transmis par ces deux pages, combiné à `authStore.isAdmin` (même logique que `canMutate()` côté backend, cohérent avec la décision prise juste au-dessus de garder le bypass admin pour la modération) dans un nouveau `canManageAlbum`, qui remplace `isAuthenticated` sur les deux boutons concernés. Par défaut à `false` si non renseigné (les deux usages sur `VoyageConsultActionBar.vue` n'ont pas besoin de ce prop, `isVoyageConsultPage` y masque déjà ces boutons intégralement).

## Retour utilisateur : titre d'album limité à 20 caractères (étape 1 de la création)

> ✅ **Fait et testé** (compte jetable, page `/u/<username>/albums/nouveau` : saisie d'un texte de 52 caractères confirmée tronquée à exactement 20 dans le champ, compteur "20 / 20" affiché sous le champ, capture d'écran à l'appui).

`AddAlbumPage.vue`, étape "Titre" (`currentStep.key === 'title'`) : ajout de `maxlength="20"` et `counter="20"` sur le `BaseInputTextFields` du titre. `BaseInputTextFields.vue` ne déclare pas ces props explicitement, mais son unique racine de template est un `v-text-field` — les attributs non déclarés (`maxlength`, `counter`) retombent donc automatiquement dessus via le comportement standard de Vue (fallthrough attributes), sans qu'il soit nécessaire de modifier le composant partagé. Limite appliquée uniquement à la création (demande explicitement scopée à l'étape 1) ; aucune contrainte de longueur équivalente n'existe côté backend, donc pas de conflit.

## Retour utilisateur : faux "Démarrage du serveur..." pendant l'upload d'un album

> ✅ **Fait et testé** (Playwright, requêtes API ralenties artificiellement à 5s via interception réseau : confirmé que l'overlay "Démarrage du serveur..." s'affiche toujours pour une requête lente normale (`GET /api/pays`), et confirmé qu'il ne s'affiche plus pour un envoi de photos lent (`POST /api/voyages/create` en `FormData`) — le comportement inverse de celui signalé).

**Signalé** : le message "Le serveur démarre..." (censé indiquer un réveil Render après 15 min d'inactivité) apparaissait souvent en créant un album, alors que la dernière requête datait de 2 minutes à peine — trop récent pour un vrai cold start.

**Cause réelle** (`src/main.ts`) : l'intercepteur global de `window.fetch` déclenche l'overlay dès qu'**une requête quelconque dépasse 4 secondes**, sans aucune vérification de l'état réel du serveur — un pur "ça traîne, donc je suppose un cold start". Les appels de création d'album et d'ajout de photos (`voyageService.ts`) passent par `fetch` avec un corps `FormData` (upload de plusieurs photos, traitement `sharp` + envoi R2 côté backend), qui dépasse très normalement 4 secondes sans que le serveur ait jamais dormi.

**Corrigé** : l'intercepteur ignore désormais les requêtes dont le corps est une instance de `FormData` (uploads) — leur durée dépend de la taille réelle du transfert, pas de l'état du serveur. Un vrai cold start pendant le flux de création d'album reste détecté normalement : `AddAlbumPage.vue` charge la liste des pays (`GET /api/pays`, pas un upload) dès son montage, avant que l'utilisateur n'atteigne l'étape photos — un serveur réellement endormi aurait donc déjà déclenché l'overlay à ce moment-là.

## Retour utilisateur : boutons "couverture"/"à la une" déplacés du modal d'édition vers le détail de la photo

> ✅ **Fait et testé** (bout en bout avec un compte + album jetables, backend redémarré : confirmé que les deux boutons ont disparu de `ModalEditPhoto.vue` ; confirmé qu'ils apparaissent sur le panneau de détail de la photo (`PhotoInfo.vue`) uniquement sur son propre album, absents pour un visiteur anonyme sur le même album ; clic sur les deux boutons vérifié fonctionnel — état en base confirmé mis à jour, exclusivité de la photo de couverture entre photos du même album confirmée préservée (backend, inchangé) ; vérifié que "Définir comme couverture" n'apparaît que sur la page de détail d'un album (`VOYAGE_CONSULT`), pas sur "Photos à la une" où seul "Mettre/Retirer des photos à la une" reste pertinent — capture d'écran à l'appui pour ce cas précis, demandé en cours de route).

**Demandé** : les boutons "Afficher comme couverture de l'album" et "Mettre dans les photos à la une", jusqu'ici dans le modal "Modifier la photo" (section "Actions rapides"), déplacés vers le panneau de détail de la photo lui-même (visible en cliquant sur une photo, sans ouvrir le modal d'édition) — visibles uniquement sur son propre contenu.

**Backend** : aucun changement — `modifyPhotoEndpoint` (déjà utilisé par les deux emplacements) et l'exclusivité de la photo de couverture (une seule par album) restent gérés côté `voyages.ts` comme avant.

**Frontend** : `ModalEditPhoto.vue` perd sa section "Actions rapides" (les deux boutons, leurs refs `settingCover`/`settingHomePage`, la fonction `setCoverPhoto`/`setHomePagePhoto`, le computed `isFeaturedUnavailable`) — redevient un formulaire d'édition classique (titre, coordonnées, date, adresse/lieu liés). `PhotoInfo.vue` (le panneau partagé par `ModalOpenPhoto.vue`, utilisé aussi bien depuis le détail d'un album que depuis "Photos à la une"/le globe) récupère les deux boutons, réutilise le garde `canManagePhoto` déjà en place pour Modifier/Supprimer (propriétaire ou admin — jamais un simple visiteur connecté), et suit le même schéma que le bouton "Retirer des photos à la une" déjà existant : appel direct à `modifyPhotoEndpoint` + événement `PHOTO_UPDATED` sur le bus (pour que la carte d'album en haut de la page de consultation reflète tout de suite un changement de couverture, sans recharger). Un état local (`localIsMain`/`localIsFeatured`, réinitialisé à chaque changement de `photo`) reflète immédiatement le résultat du clic (bouton désactivé + coche verte), le prop `photo` transmis par la page appelante n'étant pas garanti se resynchroniser avant le prochain rendu.

**Ajusté en cours de retour** : "Définir comme couverture de l'album" n'a de sens que depuis le détail de l'album lui-même — restreint à `route.name === RouteName.VOYAGE_CONSULT` (nouveau computed `isVoyageConsultPage`), pour ne pas apparaître aussi sur la page "Photos à la une" où l'action équivalente de mise en avant existe déjà juste en dessous (et où toutes les photos listées sont par définition déjà en couverture d'aucun ou d'un autre album, donc hors contexte). "Mettre dans les photos à la une" reste disponible aux deux endroits, comme avant.

**Bug sans rapport, corrigé au passage** : un `@click` multi-lignes dans `AppNavMobile.vue` (probablement reformaté par un outil externe pendant la session, hors de mes éditions) avait perdu son point-virgule entre les deux instructions (`accountSheet = false` / `notificationsSheet = true` sur des lignes séparées sans séparateur) — erreur de compilation du template Vue qui cassait le rendu de **toute** l'application (page blanche), `AppNavMobile.vue` étant importé statiquement par le layout par défaut quel que soit le breakpoint. Recollé sur une seule ligne avec point-virgule.

## Ordre des photos d'un album modifiable par glisser-déposer

Nouvelle colonne `photos."displayOrder"` (défaut 0 pour toutes les photos existantes — `ORDER BY "displayOrder", id` retombe alors sur l'ordre actuel par id, aucun backfill nécessaire). `GET /api/photos/:folder` trie désormais dessus ; les nouvelles photos uploadées s'ajoutent toujours à la fin de l'ordre existant (`MAX("displayOrder") + 1`), jamais au début, pour ne pas bousculer un ordre déjà personnalisé. Nouvel endpoint `PUT /api/voyages/:folder/photos/order` (propriétaire ou admin, `canMutate`) — reçoit le tableau des `photo_id` dans le nouvel ordre, rejette (409) un payload dont l'ensemble ne correspond plus exactement aux photos actuelles de l'album (protection contre une désynchronisation avec un autre onglet).

**Décision d'implémentation** (tranchée avec l'utilisateur avant de coder) : l'affichage desktop normal est en masonry (colonnes de hauteurs inégales, peu fiable pour du glisser-déposer) — un **mode "Réorganiser" dédié** a été retenu plutôt qu'un drag direct dans le masonry. Ce mode bascule temporairement vers une grille uniforme carrée (réutilise le style de la grille mobile existante, identique desktop/mobile) avec glisser-déposer via `vuedraggable` (nouvelle dépendance, wrapper Vue 3 de SortableJS, support tactile natif). Boutons "Annuler"/"Valider l'ordre" dédiés ; le tableau de travail (`reorderedPhotos`) ne remplace `photos` (et donc l'affichage masonry réel) qu'après validation réussie côté serveur — un "Annuler" ou une erreur d'enregistrement n'affecte jamais l'ordre déjà affiché.

Vérifié en bout en bout avec un compte et un album jetables (4 photos de couleurs distinctes) : glisser-déposer simulé via Playwright (déplacement de la première photo en dernière position), validation, puis confirmation via l'API brute (`GET /api/photos/:folder`) que l'ordre `[2,3,4,1]` a bien été persisté après rechargement complet de la page.

## Backfill ponctuel des dates de création des albums pré-existants

Les 50 albums créés avant l'ajout de `voyages.created_at` (Phase feed) portaient tous la même valeur plate posée au déploiement de la migration — recalculée en une fois vers `endDate + 7 jours` (approximation raisonnable de "quand l'album a probablement été publié", faute de vraie date). Script ponctuel exécuté directement en base (`UPDATE ... WHERE created_at = TIMESTAMP '...'`), volontairement **pas** ajouté aux migrations idempotentes de `server.ts` — une vraie migration au boot doit rester sûre à rejouer indéfiniment, alors que ce backfill, rejoué plus tard, corromprait les dates des albums créés entre-temps. Même piège de dérive de fuseau que le bug `displayedOnHomePageAt` (retrouvé en comparant le JSON sérialisé côté JS à la valeur `::text` brute de la colonne) : la clause `WHERE` finale compare directement le texte brut de la colonne plutôt qu'une valeur `Date` JS reconstruite. Conséquence attendue et vérifiée : la plupart de ces 50 albums sortent désormais de la fenêtre de 30 jours du fil (leur vraie date de fin remonte à plus d'un mois) — seul "Album de test" (le plus récent) y reste visible.

## Retour suivant : recherche et pré-filtres sur la page Albums (mobile)

> ⚠️ Fait, type-check OK, pas encore vérifié visuellement.

Sur mobile seulement, en haut de `VoyagesListPage.vue`. Le bouton « Filtres » mobile a ensuite été retiré (demande explicite) : la recherche et les pré-filtres le remplacent. Les filtres lieu, dates et tags de la sidebar ne sont donc plus accessibles sur mobile. L'onglet « Filtres » desktop est inchangé.
- **Barre de recherche** par nom d'album (insensible à la casse et aux accents).
- **Pré-filtres pays** : un chip par pays présent dans les albums du profil, avec le drapeau (nom du pays → code ISO via `getAllPays`, puisque les albums ne stockent que le nom). Un tap sélectionne le pays, un second le désélectionne. Il passe par le même filtre `country` que la sidebar (store), donc les deux restent synchronisés. Le chip « filtre actif » du pays est masqué sur mobile pour éviter le doublon.
- **Pré-filtres années** : un chip par année de début présente, la même que les intertitres de la liste. Un seul choix à la fois.
- Une rangée n'apparaît que s'il y a au moins 2 choix (un seul pays ou une seule année ne filtrerait rien). Les rangées défilent horizontalement si elles débordent.
- La recherche et l'année sont propres à la page (pas dans le store) et sont réinitialisées si l'écran passe en desktop, où elles n'ont pas d'interface.
- Desktop inchangé.

## Retour suivant : pré-filtres pays en drapeaux seuls (page Albums, mobile)

> ⚠️ Fait, type-check OK, correspondance vérifiée sur les 12 pays réels des albums, pas encore vérifié visuellement.

- Les chips pays n'affichent plus que le drapeau (24×18). Le nom reste en `title` et `aria-label`, et ne s'affiche à la place du drapeau que si aucun drapeau n'est connu.
- **Drapeaux manquants (Écosse, États-Unis)** : les albums écrivent « Ecosse » et « Etats-Unis » sans accent, alors que la table `pays` a « États-Unis » et pas d'Écosse (seulement « Royaume-Uni »). La correspondance nom → code se fait maintenant sans tenir compte des accents ni de la casse, et les nations britanniques (Écosse, Angleterre, Pays de Galles, Irlande du Nord) sont ajoutées en dur avec les codes flagcdn `gb-sct`, `gb-eng`, `gb-wls` et `gb-nir`.

## Retour suivant : onglets Photos / Notes de l'album en bas d'écran (mobile)

> ⚠️ Fait (deuxième version), type-check et lint OK, pas encore vérifié visuellement.

- Sur mobile, la barre « Toutes les photos / Notes de voyage » en haut de la page d'un album (`VoyageConsultPage.vue`) est remplacée par une barre d'onglets fixe en bas, juste au-dessus du bottom nav.
- Première version (pilule flottante « verre » avec pastille glissante) rejetée : la barre reprend maintenant **exactement le design de la barre d'onglets du profil d'un autre utilisateur** (`AppProfileMobileTabs.vue`) : `v-tabs` compacts de 48px pleine largeur, fond surface, trait en haut, couleur primary. Deux onglets « Photos » et « Notes » avec icône.
- Sur l'album de quelqu'un d'autre, cette barre de profil est déjà affichée : la barre Photos / Notes s'empile juste au-dessus. Visiteur non connecté (pas de bottom nav) : collée au bas de l'écran.
- Pas de soulignement sous l'onglet actif (`hide-slider`, demande explicite) : il se distingue par sa couleur primary.
- Plus compacte que la barre du profil (demande explicite) : 36px de haut au lieu de 48 (`ALBUM_MOBILE_TABS_HEIGHT`), texte 0.75rem, icônes 16px. Le décalage du bouton retour en haut suit cette hauteur ; espace réservé en bas du contenu ramené à 44px.

## Retour suivant : bouton « Paramètres » de l'album au-dessus du résumé (mobile)

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement (notamment l'ouverture du menu).

- Sur mobile, le bouton « Paramètres » quitte la barre d'actions (likes, commentaires, nombre de photos) et passe au-dessus du bloc « Résumé », centré horizontalement, juste sous la couverture de l'album.
- `VoyageConsultActionBar.vue` gagne un slot `before-resume` (layout mobile). La page y place le bouton (`#album-settings-btn`), et le `v-menu` existant s'y rattache par son prop `activator` (sélecteur) au lieu de son propre activateur : la liste des actions n'est pas dupliquée. Menu ouvert sous le bouton, centré.
- Mêmes conditions d'affichage qu'avant (`showSettingsMenu` : propriétaire ou admin, hors mode réorganisation). Desktop inchangé.

> 🔁 **Remplacé** par le bouton flottant de réglages en arc de cercle (retour suivant plus bas) : le slot `before-resume` et le bouton « Paramètres » ont été retirés.

## Retour suivant : réglages de l'album en bouton flottant à actions en arc de cercle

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

## Bug prod : création d'un album de 25 photos en échec (« Failed to fetch »)

> ⚠️ Corrigé, type-check OK, tests backend de `storage.ts` OK. Non reproduit ni re-testé sur la prod (nécessite un déploiement). Cause la plus probable déduite des données, pas confirmée par les logs Render.

- **Symptôme** : sur la prod, créer un album avec 25 photos échouait avec « Failed to fetch » ; les mêmes photos passaient en local.
- **Constat en base (lecture seule)** : chaque tentative a créé un album « Test » (id 171 et 172) **avec 0 photo**. La ligne de l'album est insérée avant le traitement des photos, et les photos ne sont enregistrées qu'à la fin. Ni l'enregistrement final ni le nettoyage prévu en cas d'échec de toutes les photos n'ont eu lieu : le processus s'est arrêté net en plein traitement, et la connexion a été coupée (d'où « Failed to fetch », sans réponse HTTP).
- **Cause probable** : mémoire de l'instance Render. `POST /api/voyages/create` garde tous les fichiers de la requête en mémoire (multer `memoryStorage`), soit les 25 originaux, en plus du redimensionnement sharp. En local, la mémoire disponible est bien plus grande.
- **Correctif frontend** : envoi des photos **par lots de 5** (`PHOTO_UPLOAD_BATCH_SIZE`, `useCreateVoyage.ts`). Le 1er lot part avec la création de l'album (couverture et notification des abonnés inchangées), les suivants via `PUT /api/voyages/:id/photos/add`, un par un. Un lot en échec n'arrête pas les suivants ; un message final indique combien de photos n'ont pas pu être ajoutées. Barre de progression « X / N photos envoyées » sur la page de création. Même envoi par lots pour « Ajouter des photos » sur un album existant (`useAddPhotosToVoyage.ts`).
- **Correctif backend** : `sharp.cache(false)` et `sharp.concurrency(1)` (`lib/storage.ts`, réglage global) pour réduire la mémoire de chaque redimensionnement.
- **À nettoyer** : les deux albums vides « Test » (171, 172) restent en prod. Des fichiers déjà envoyés sur R2 avant l'arrêt du serveur peuvent aussi y être orphelins.

## Retour suivant : actions de la photo de couverture au premier appui (mobile)

> ⚠️ Fait, type-check et lint OK, pas encore vérifié sur téléphone.

- Sur mobile, sur son propre profil (`HomeHero.vue`), les icônes modifier / supprimer ne sont plus affichées en permanence en haut à droite de la couverture. Un premier appui sur la photo l'assombrit (voile noir à 55 %) et affiche au centre deux actions : rond « verre » avec icône et libellé dessous, « Modifier » (ou « Ajouter » sans couverture) et « Supprimer » (rond rouge, seulement s'il y a une couverture). Un appui en dehors des boutons masque à nouveau les actions, et elles se masquent d'elles-mêmes après un choix. Actions centrées dans la partie visible de la couverture (marge pour la photo de profil qui en chevauche le bas).
- Desktop inchangé (icônes en haut à droite).
- Ensuite : fond gris disgracieux sous les boutons retiré (style par défaut du navigateur sur les `<button>`, non remis à zéro dans ce `<style>` non scopé : fond, bordure, padding, `appearance` réinitialisés), et libellés texte supprimés (icônes seules, `aria-label` conservés).

## Retour suivant : la couverture de l'album se choisit dans « Modifier la photo »

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

- 6 actions dans la barre du visualiseur (page album) étaient trop. Trois emplacements proposés (modale « Modifier la photo », réglages de l'album avec grille de choix, feuille de détails) : **« Modifier la photo »** retenu.
- `ModalEditPhoto.vue` : nouvel interrupteur « Photo de couverture de l'album » sous la date. Le champ `isMain` était déjà envoyé au serveur par cette modale (le backend gère `isMain: true` : couverture retirée aux autres photos de l'album) ; seul l'interrupteur manquait. Seulement activable : sur la couverture actuelle, il est activé et verrouillé, avec « C'est la couverture actuelle. Pour en changer, activez cette option sur une autre photo. » (décocher laisserait l'album sans couverture).
- L'action « Couverture » est retirée de `usePhotoActions.ts` (barre du visualiseur et arc du panneau de détails) : 5 actions au plus.
- Ensuite : l'interrupteur débordait du cadre (variante `inset`, la plus grande, et `v-switch` qui s'étire sur toute la largeur). Passé en taille compacte (`density="compact"`, sans `inset`), limité à sa propre largeur (`flex-grow-0 flex-shrink-0`) ; le texte prend le reste de la ligne.

## Retour suivant : carte d'un album en vignettes et piles

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

- La carte de la page d'un album (bloc carte mobile et desktop, et carte plein écran `ModalVoyageMap.vue`) affichait un simple repère bleu par photo. Elle passe au même principe que la carte de la communauté : chaque photo est une vignette, les photos proches forment une pile (vignette de la première photo + compteur), via `leaflet.markercluster`. Seules les photos géolocalisées **de l'album** sont affichées (photos chargées par dossier, `loadPhotosFromFolder`).
- `PhotoMap.vue` : nouveau mode `thumbnails` (et callback `onPhotoClick`). Clic sur une vignette : ouvre la photo. Clic sur une pile : jusqu'à 50 photos (ou au zoom maximum), bandeau des photos de la pile (`PhotoPileStrip`, loupe pour zoomer dessus) ; au-delà, zoom sur la pile. Cadrage initial sur toutes les photos (mémorisé pour « Recentrer »). Sans ce mode (mini-carte d'une seule photo dans ses détails), repère bleu inchangé. La carte passe en `shallowRef` (markercluster casse si Vue enveloppe la carte Leaflet dans un proxy).
- Ouverture d'une photo (`VoyageConsultActionBar.vue` → événement `open-photo` → `VoyageConsultPage.vue`, `openPhotoFromMap`) : visualiseur positionné sur la photo cliquée, parmi toutes les photos de l'album, ouvert en mode empilé (depuis la carte plein écran, fermer la photo ramène à la carte).
- Construction des vignettes extraite dans `helpers/PhotoMapMarker.helper.ts` (`buildPhotoMarkerIcon`), partagée avec `CommunityPhotoMap.vue`.

## Albums publics visibles sans compte (lien partagé, « option 1 », façon Polarsteps)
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

## Partager un album, télécharger toutes ses photos, désactiver likes / commentaires
- **Bouton « Partager »** dans la barre de l'album (à côté du like et de « Commentaires » ; icône seule sur mobile), pour les utilisateurs connectés uniquement. Le menu réglages (propriétaire) reste inchangé. Ouvre `ModalShareAlbum.vue` :
  - « Envoyer le lien » (partage natif), « Copier le lien » (`/album/<dossier>`, visible sans compte si l'album est public) ; mention si l'album n'est pas public.
  - **Propriétaire uniquement** : « Télécharger toutes les photos » (x photos en JPEG, dans un ZIP).
- **ZIP de l'album** (backend) : `POST /api/voyages/:folder/download-token` (session + propriétaire) renvoie un jeton de 5 min, signé avec un secret dérivé propre à cet usage (jamais accepté comme session) ; `GET /api/voyages/:folder/download?token=…` construit le ZIP en flux, photo par photo (récupération R2 → JPEG qualité 92 → ajout au ZIP, sans compression), dans l'ordre de l'album, fichiers numérotés « 01 - titre.jpg ». Le navigateur télécharge par simple navigation (progression native, rien en mémoire dans la page). Photo illisible : ignorée. Dépendance ajoutée : `archiver` (+ `@types/archiver`).
- **Likes / commentaires désactivables** par le propriétaire, dans « Modifier l'album » (section « Interactions » : « Autoriser les likes », « Autoriser les commentaires »). Colonnes `voyages."likesDisabled"` / `"commentsDisabled"`.
  - S'applique à l'album **et à toutes ses photos**, partout (page album, visualiseur, fil Explorer) : bouton like, fil de commentaires et bouton « Commentaires (n) » masqués, pour tout le monde.
  - Backend : like / commentaire refusés (403), liste des commentaires renvoyée vide. Les likes et commentaires existants sont conservés et réapparaissent si on réactive. Retirer son like reste possible.
  - Nouvelle route `GET /api/interactions/settings?target_type&target_id` lue par `LikeButton.vue` / `CommentThread.vue` (composable `useInteractionSettings`, cache partagé vidé après modification de l'album).

## Notes de l'album : modification bloc par bloc
- Action « Modifier les notes » retirée du menu réglages de l'album. « Ajouter des notes » y reste, uniquement tant que l'album n'a pas de notes (sinon l'onglet Notes n'existe pas encore).
- Onglet Notes (`VoyageNotes.vue`) : bouton crayon en haut à droite de chaque bloc jour (propriétaire, y compris les jours sans note). Au clic, le bloc passe en édition sur place : texte modifiable, adresses liées du jour (ajout via « Lier une adresse… », retrait via la croix des chips ; seulement ses propres adresses), boutons « Annuler » / « Enregistrer ». Un seul bloc en édition à la fois.
- Enregistrement : seul le jour modifié change, l'ensemble des notes + adresses liées est renvoyé à la route existante (`PATCH /api/voyages/:id/notes`). Un texte vidé supprime la note du jour.

## Nouvel en-tête du détail d'un album (bannière immersive)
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

## Modale « Modifier l'album » refaite
- **En-tête** reprenant la couverture de l'album (dégradé, « MODIFIER L'ALBUM » + titre de l'album, mis à jour en direct pendant la saisie), bouton fermer rond « verre ».
- **Formulaire en sections** (cartes douces avec pastille d'icône + titre) qui défile : « L'essentiel » (titre, résumé), « Où et quand » (pays, lieux, dates), « Thèmes » (tags), « Qui peut voir l'album », « Interactions » (likes / commentaires).
- **Visibilité en 3 cartes à choisir** (Public — tout le monde, même sans compte ; Abonnés — seulement vos abonnés ; Privé — uniquement vous) au lieu d'une liste déroulante.
- **Boutons fixés en bas** (« Annuler » / « Enregistrer »), toujours visibles. **Plein écran sur mobile**, 640px de large sur PC.
- `VoyageFormFields.vue` (utilisé uniquement par cette modale) restructuré en sections, avec un slot pour ajouter des sections ; la page de création d'album n'est pas concernée.

## Sélection multiple et suppression dans la grille d'un album (mobile)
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

## Création d'album : 5 étapes au lieu de 7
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

## Liste des albums : thèmes en icônes

- Carte d album : thèmes affichés en icônes rondes seules (tous, 5 max), au lieu des 3 premières pastilles avec texte + « ... ».
- Nom du thème en infobulle : au survol sur PC ; au toucher sur mobile (refermée après 2,5 s ou en touchant un autre thème).

## Carte d'album : bouton réglages + libellés des menus en arc cliquables

- Liste des albums (et cartes du fil) : les boutons ronds Modifier / Supprimer sont remplacés par un seul bouton réglages (roue dentée, en haut à droite, visible au survol de la carte sur PC / quand on touche la carte sur mobile, et tant que l arc est ouvert) qui ouvre un menu en arc vers le bas : Modifier les infos de l'album, Dupliquer l'album, Partager l'album, Télécharger l'album (si l'album a des photos), Supprimer l'album. Propriétaire : toutes les actions ; admin non propriétaire : Supprimer seulement. Dupliquer ouvre ensuite le nouvel album.
- Tant que l'arc est ouvert, la carte passe au premier plan (devant le voile et les cartes voisines) ; voile plein écran rendu dans `<body>` (option `teleportScrim` d'ArcActionMenu).
- Tous les menus en arc (réglages de l'album, actions d'une photo, adresse, carte d'album) : le libellé d'une action est cliquable et déclenche l'action, comme le rond.
- Modale de téléchargement ZIP : photos relues si elle est ouverte depuis une carte.

- Modale Déplacer / copier : albums triés par date de création (plus récent en haut) ; visibilité toujours affichée en pastille (Public / Abonnés / Privé, avec icône).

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

## Retour utilisateur : 300 photos par album pour tous les albums

- Limite de photos par album passée de 100 à **300 pour tous les albums**, partagés ou non (`backend/src/lib/sharedAlbums.ts` : une seule constante `MAX_PHOTOS_PER_ALBUM`). **Plus aucune limite de taille par album** (ni 1 Go, ni 3 Go pour un album partagé) : seul le quota de stockage de l’utilisateur (10 Go) est vérifié, à la création, à l’ajout et à la copie de photos.
- Également à 300 : nombre de photos déplaçables/copiables en une fois, frontend (création d'album, ajout de photos, transfert vers un autre album). Le plafond multer de 100 fichiers par requête reste inchangé (les envois se font par lots de 5).
- Centre d'aide : 3 sujets mis à jour directement en base (« Créer un album », « Créer son premier album », « Partager un album avec ses abonnés »), ainsi que `helpSeed.ts`.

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

## Retour utilisateur : couverture d'album, thèmes repliés, dates des cartes magazine / polaroïd

> ⚠️ Fait, type-check OK, pas encore vérifié dans l'appli.

- Modale « Modifier les infos de l'album » : section **Thèmes repliée par défaut** (clic sur l'en-tête pour l'ouvrir ; le nombre de thèmes choisis reste affiché). `VoyageFormFields.vue`.
- **Suppression de la photo de couverture** : la première photo restante (ordre d'affichage) devient la couverture (`deletePhotoFromVoyage`, même règle qu'au déplacement) ; la réponse renvoie `picture`. La page de l'album relit la bannière après une suppression depuis le visualiseur comme depuis la sélection (`removePhotosFromGrid`). Les albums dont la couverture pointe déjà vers une photo supprimée ne sont pas corrigés automatiquement : choisir une nouvelle couverture.
- Visualiseur, page d'un album : action **« Mettre en couverture de l'album »** (« Couv. album »), pour le créateur de l'album seulement (album partagé : pas pour les membres, comme le backend), photos uniquement, masquée sur la couverture actuelle. `usePhotoActions.ts`.
- Correctif : cartes d'album **magazine et polaroïd** — le mois affiché venait de `new Date("01-07-2026")`, lu en mois-jour (→ janvier 2026 au lieu de juillet). Parse via `parsePhotoDateFlexible` (`AlbumStyledCard.vue`), comme les autres styles.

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

## Mobile : glisser le doigt pour sélectionner plusieurs photos (2026-12-01)

Retour utilisateur : mêmes gestes que la galerie du téléphone. Dans la grille d'un album (mobile) et dans « Toutes mes photos » (mobile) :
- **Appui long puis glisser sans lever le doigt** : toutes les photos entre la première et celle sous le doigt sont cochées ; revenir en arrière rend aux photos quittées leur état d'avant.
- Appui long sur une photo **déjà cochée** (en mode sélection) : le glissé **décoche** au lieu de cocher. L'appui long marche donc aussi en mode sélection (avant, il était ignoré).
- Doigt près du **haut ou du bas** de l'écran : la page défile toute seule (plus vite près du bord) et la sélection suit.
- Album : seules les photos qu'on a le droit de sélectionner sont cochées (membre d'un album partagé : les siennes).
- Code commun `composables/photos/useTouchDragSelect.ts` (remplace les deux appuis longs écrits dans les pages ; cases repérées par `data-select-index`). « Toutes mes photos » garde affichée la photo où le geste a commencé, même sortie de l'écran (`cellOf`, `myPhotosLayout.ts`). « Tirer pour rafraîchir » ignore un geste déjà pris par le glissé.
⚠️ Pas encore vérifié dans le navigateur.

> ❌ **Retiré le 2026-12-04** (retour utilisateur : le glissé fonctionnait, mais les photos mettaient du temps à s'afficher cochées). Il reste l'appui long pour passer en mode sélection (et cocher la photo), puis un appui simple par photo. `useTouchDragSelect` remplacé par `composables/photos/useLongPressSelect.ts` (album et « Toutes mes photos ») ; `cellOf` supprimé ; grille de l'album : photos cochées repérées par un `Set` (`selectedSet`) plutôt qu'un tableau.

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

## Vidéos envoyées en arrière-plan suivies dans la barre du bas (2026-12-11)

Retour utilisateur : des vidéos ne s'ajoutaient parfois pas quand on continuait l'envoi en arrière-plan. Cause : les vidéos (préparées une par une dans le navigateur puis envoyées, après les photos) n'étaient pas suivies par `albumUploadStore`. Après « Continuer en arrière-plan », la barre du bas affichait « N photos ajoutées » dès la fin des photos (rien du tout si on n'envoyait que des vidéos) et l'avertissement de fermeture de l'onglet disparaissait : fermer ou recharger à ce moment perdait les vidéos restantes, sans message.
- `useAddVideosToVoyage` crée maintenant sa propre ligne dans la barre du bas (`kind: 'video'`) : « Préparation de la vidéo 1 / 3… 45 % », « Envoi de la vidéo 1 / 3… », puis « 3 vidéos ajoutées » ; bouton Arrêter ; « Voir l'album ». Masquée tant que le modal d'ajout est ouvert (`showInBackground` / `dismissUpload`, comme les photos), visible dès le départ depuis la création d'album.
- L'avertissement « quitter la page ? » reste actif tant qu'une vidéo est en cours.
- Limite connue : sur téléphone, si l'appli passe en arrière-plan du système (autre appli, écran éteint), le navigateur peut suspendre la préparation ou l'envoi de la vidéo (non vérifié : reprise ou échec au retour).

## France en tête du champ Pays (2026-12-11)

Retour utilisateur. Création d'album (`AddAlbumPage.vue`) et modification d'album (`VoyageFormFields.vue`) : la France est en tête de la liste des pays, les autres gardent l'ordre alphabétique (`withFranceFirst`, `helpers/Pays.helper.ts`, testé). La recherche par saisie ne change pas.

## Miniatures et chargement différé (2026-12-30)

Demande de l’utilisateur (performances) : les pages chargeaient des photos bien plus grandes que leur case.
- **Miniature carrée 400 px** (`gridThumb`, déjà utilisée par « Toutes mes photos ») aussi dans : grille d’un album sur téléphone (3 colonnes ; à 1 ou 2 colonnes, photo normale), réorganisation, notes par jour sur téléphone, choix de la couverture, petites photos des albums dans le fil. Sur PC la grille garde la photo normale : ses cases suivent les proportions, la miniature carrée les rognerait. Miniatures manquantes générées en arrière-plan à l’ouverture d’un album ou du fil.
- **Étagères** : une couverture n’est chargée qu’à l’approche de l’écran (`useNearViewport`, dans `LibraryAlbumCard.vue`). Ouverture d’une bibliothèque de 56 albums : 6,7 → 0,9 Mo.
- **Grille d’un album sur téléphone** : 24 premières photos tout de suite, les suivantes au défilement (avant : toutes d’un coup).
- **Couvertures sans miniature** : un échec passager était noté comme définitif (18 albums concernés) ; il est maintenant retenté une fois par démarrage du serveur.

## Grille d’un album sur PC : miniatures non recadrées (2026-12-30)

Demande de l’utilisateur, suite des miniatures : la grille PC chargeait encore les photos en 1400 px.
- **Nouveau format « rangée »** (`rowThumb`, `row_thumb_key` / `row_thumb_src`) : 640 px de haut, proportions gardées, pour la grille justifiée de l’onglet Photos et les photos des notes par jour (rangées de 240 à 340 px, nettes aussi sur écran haute densité). Rangée trop haute pour elle : photo normale (`justifiedPhotoSrc`).
- Créées par le serveur à la première ouverture d’un album, une à la fois ; ce premier affichage garde donc les grandes photos. Refaites après une retouche, supprimées avec la photo.
- **Panne passagère du stockage** : plus notée comme définitive, la miniature est redemandée au prochain affichage (seuls un fichier absent ou illisible sont abandonnés).
- **Repères de la carte de l’album** (35 px) : miniature carrée au lieu de la photo de 1400 px.

## Miniatures créées dès l’ajout (2026-12-30)

Demande de l’utilisateur (performances) : la première ouverture d’un album restait lourde, ses miniatures n’étant créées qu’à ce moment-là.
- **À l’ajout** (photos, vidéo, copie vers un album, duplication) et **après une retouche** : miniatures créées en arrière-plan, 5 s après le dernier lot, une à la fois (`scheduleAlbumThumbs`). La création à l’ouverture reste, en secours.
- **Photos existantes** : `npm run thumbs:backfill` dans `backend/` compte les miniatures manquantes ; avec `-- --go`, il les crée (base et stockage de `backend/.env`, donc la production). Peut être arrêté et relancé.

## Bouton flottant « Nouvel album » (2026-12-31)

Demande de l’utilisateur. Liste de ses propres albums (`VoyagesListPage.vue`), sur PC et mobile : bouton rond « + » vert, fixe, juste au-dessus de « remonter en haut » (même taille, même ombre), qui ouvre la création d’album. Masqué chez un autre, sans aucun album (le bouton « Créer un album » suffit) et pendant un rangement ou une sélection.

## Erreur du champ « Dates » visible (2026-12-31)

Retour utilisateur : à l’étape 1 de la création d’un album, « Continuer » sans dates ne semblait afficher aucune erreur. Le message existait, mais en petit texte presque noir (`BaseTypography` impose sa couleur, la classe `text-red` était sans effet) et sans contour rouge. L’erreur passe maintenant par le champ (`errorMessages` de `BaseInputDate`) : contour et texte rouges, comme le titre. Même correction dans la modification d’un album (`VoyageFormFields.vue`). Test : `BaseInputDate.spec.ts`.

## Page Albums : bouton « Affichage » et lignes défilantes (2026-12-31)

Demande de l’utilisateur. Sur ses propres albums, le bouton « Affichage » remplace la bascule « Liste / Étagère » ; il ouvre une fenêtre (`ModalAlbumsView.vue`) avec un petit dessin de chaque affichage, appliqué dès le clic :
- **Liste** : grille par année, comme avant ;
- **Lignes par année** : les albums d’une année sur une seule ligne, à faire glisser (`AlbumsRow.vue`) ;
- **Lignes par pays** : pareil, du pays qui a le plus d’albums à celui qui en a le moins (à égalité, ordre alphabétique). Un album de plusieurs pays apparaît dans chacun ; les albums sans pays sont à la fin (`AlbumGroups.helper.ts`) ;
- **Étagère** : comme avant, avec « Ranger ».

Les quatre choix existent aussi sur PC, où des flèches font défiler les lignes. Choix mémorisé sur l’appareil ; affichage par défaut inchangé (liste sur téléphone, étagère sur PC). Chez un autre : toujours son étagère.

## Page Albums : bandeau allégé (2026-12-31)

Retour de l’utilisateur : trop de texte inutile en haut de la page. Le bandeau ne garde que le titre, le nombre d’albums et le bouton « Nouvel album » ; retirés : la pastille « Albums », le sous-titre et le nombre de pays (chez soi comme chez un autre). Le titre est en haut de l’image, le nombre d’albums et le bouton restent en bas (`title-top` de `PageHeroBanner.vue`).

## Page Albums : « Affichage » dans la barre de recherche (2026-12-31)

Retour de l’utilisateur : l’emplacement du bouton, seul sur sa ligne, ne plaisait pas. C’est maintenant un bouton rond à droite du champ de recherche (avant « Filtres » sur téléphone), donc accessible en défilant ; son icône est celle de l’affichage en cours (grille, lignes ou étagère). « Ranger » reste au-dessus de l’étagère, à droite ; sa ligne disparaît dans les autres affichages.

## Étagère supprimée (2026-12-31)

Décision de l’utilisateur : l’idée plaît, mais le rendu n’est pas bon dans l’app. Retirés : la bibliothèque en étagères, le mode « Ranger », « Déplacer vers un étage », les objets exposés (médailles, coupes, globe…), la déco Premium (cadre, plante, longue-vue) et sa ligne sur la page Premium, les routes `/library` du serveur.
- **Trois affichages** restent : liste par année (par défaut, sur téléphone comme sur PC), lignes par année, lignes par pays. Qui avait choisi l’étagère retrouve la liste.
- **Chez un autre** : mêmes affichages et même bouton « Affichage » (avant : son étagère seulement). Le choix vaut pour toutes les pages Albums.
- **Données** : la colonne `users.library_layout` n’est plus créée ni lue, mais elle reste dans la base de production avec les rangements enregistrés.
- **Designs de carte** (livre, polaroïd, carte postale…) : ils ne s’affichaient que sur l’étagère. Le code et « Personnaliser l’album » sont gardés, mais un design choisi n’est plus visible que dans cette fenêtre ; à décider (voir l’entrée suivante).

## Page Albums : interrupteur « Affichage simplifié » (2026-12-31)

Décision de l’utilisateur : garder les designs d’album. La fenêtre « Affichage » a un interrupteur **Affichage simplifié**, activé par défaut :
- **activé** : les tuiles simples ;
- **désactivé** : chaque album avec son design (livre, polaroïd, carte postale, magazine…), ses animations et son bouton de personnalisation (`AlbumStyledTile.vue`, qui reprend `VoyageCard.vue`).

Il se combine avec les trois affichages (liste, lignes par année, lignes par pays), chez soi comme chez un autre. En liste, un album stylisé par ligne sur téléphone ; dans les lignes défilantes, des cartes plus larges que les tuiles. L’interrupteur s’applique aussitôt et laisse la fenêtre ouverte ; choix mémorisé sur l’appareil.

## Albums stylisés : cartes moins hautes (2026-12-31)

Retour de l’utilisateur : en affichage détaillé (« Affichage simplifié » désactivé), les cartes étaient trop hautes. La description de l’album n’y figure plus (elle reste au dos de la carte postale, où elle sert de petit mot), et les photos sont plus basses : livres 220 → 140 px, polaroïd carré → 3/2, magazine et carnet de voyage 4/5 → carré. La fenêtre « Personnaliser l’album » montre les mêmes formats.

## Albums stylisés : cartes moins larges (2026-12-31)

Retour de l’utilisateur : une fois moins hautes, les cartes étaient trop carrées. Largeur 360 → 260 px (carte postale : 300 px, elle est en largeur par nature et son dos doit rester lisible). Magazine et carnet de voyage reviennent en 4/5 et la photo du polaroïd en carré : avec cette largeur, ils restent moins hauts qu’à l’origine. Bouton des livres raccourci : « Ouvrir (12 photos) ».

## « Affichage simplifié » : plus de latence au clic (2026-12-31)

Retour de l’utilisateur : l’interrupteur ne bougeait qu’après un temps d’attente, car toutes les cartes stylisées étaient dessinées d’un coup. Il bouge maintenant tout de suite, avec un indicateur de chargement dans le bouton le temps que la page change. Et chaque carte n’est dessinée qu’à l’approche de l’écran, avec un bloc gris en attendant (`AlbumStyledTile.vue`).

## Page Albums d’un autre : affichage fixe (2026-12-31)

Demande de l’utilisateur. Chez un autre, la page montre toujours une ligne par année avec le design de chaque album (affichage détaillé), sans bouton « Affichage ». Chez soi, rien ne change : trois affichages et l’interrupteur, avec liste + affichage simplifié tant que rien n’a été choisi.

## 500 photos et vidéos par album, 1 000 en Premium (2027-01-01)

Demande de l’utilisateur (il avait d’abord pensé retirer toute limite). Avant : 300 en gratuit, 600 en Premium. La limite suit toujours l’offre du créateur de l’album, ajouts des membres compris ; le quota de stockage ne change pas. Valeurs dans `PLAN_LIMITS` (`backend/src/lib/plans.ts` et `src/constants/plans.ts`) ; page Premium, présentation du site et centre d’aide mis à jour.
