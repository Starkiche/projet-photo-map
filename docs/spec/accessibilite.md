# Accessibilité

> État des lieux, règles à suivre et chantier en cours. Entrées dans l'ordre où elles ont été ajoutées. Sommaire général : [README.md](README.md).

## État des lieux (2026-12-09)

L'accessibilité n'avait jamais été un chantier à part entière ; des bases existaient, posées au fil de l'eau :

- `lang="fr"` sur la page ; zoom par pincement laissé possible (le `maximum-scale=1` n'est posé que sur iOS, où le pincement reste permis, cf. `index.html`).
- `prefers-reduced-motion` respecté dans une cinquantaine de fichiers (animations de /bienvenue, révélations au défilement, compteurs…).
- Boutons icône de la charte (`PmIconBtn`) : `label` obligatoire, lu par les lecteurs d'écran ; ~140 `aria-label` dans l'app.
- Fenêtres : presque toutes passent par `BaseDialog` (`v-dialog` de Vuetify), qui apporte déjà Échap, le piège du focus et `role="dialog"`.

Manques relevés : pas d'outil de contrôle, pas de lien d'évitement, pas de contour de focus par défaut (et des `outline: none` sans remplacement), des zones cliquables en `<div>` inutilisables au clavier (dont la grille des photos d'un album sur PC), quelques images sans `alt`.

## Premier passage (2026-12-09)

- **Contrôle automatique** : `eslint-plugin-vuejs-accessibility` (config `flat/recommended`) branché dans `eslint.config.ts`, donc dans `npm run lint`. Règles écartées, avec la raison dans la config : `no-autofocus` (focus dans le 1er champ d'une fenêtre : voulu), `media-has-caption` (vidéos des utilisateurs, sans sous-titres). `label-has-for` accepte un champ placé dans son `<label>` ; `aria-role` ne contrôle que le HTML (prop `role` d'`AdminProviderCard`). Les 160 signalements de départ sont traités.
- **Styles globaux** (`src/assets/styles/scss/utilities.scss`) :
  - contour de focus clavier par défaut (`:focus-visible`, contour primary 2 px), à priorité nulle (`:where`) : le style de focus d'un composant l'emporte ;
  - `.pm-btn-reset` : `<button>` sans l'apparence du navigateur, pour les zones cliquables (lignes, tuiles, vignettes) ;
  - `.pm-sr-only` : texte pour les lecteurs d'écran seulement ;
  - `.pm-skip-link` : lien d'évitement.
- **Lien « Aller au contenu »** (`AppLayoutDefault.vue`) : 1re tabulation, visible seulement au focus ; pose le focus sur `#content` sans changer l'adresse.
- **Rendus utilisables au clavier** : ligne de notification, grille des photos d'un album (PC et mobile, sélection comprise, Maj + Entrée pour une plage), vignettes « Photos à la une », photos de la recherche par thème, couverture de son profil (affiche ses actions), carte du propriétaire et lien d'album dans les infos d'une photo, « Voir en grand » de la vue découverte, listes « qui a liké » et abonnés / abonnements, logo de /bienvenue, onglet « Filtres » des albums, bouton de tranche d'un album, croix de fermeture du visualiseur PC et de la carte d'un album, vignettes du visualiseur d'adresse, zone d'envoi de la création d'album, étape d'un plan de voyage, note d'album modifiable, écran de début de round du défi, sections de Finances (admin).
- **Échap** : ferme aussi la fiche d'une adresse (sauf fenêtre ou menu ouvert par-dessus) et passe la visite guidée ; « Passer » de la visite devient un vrai bouton.
- **Focus visible rendu** aux boutons qui le supprimaient (menu en arc, tuiles du menu mobile, actions de la couverture du profil et de l'album, avatar, top adresses).
- **Textes alternatifs** : photo ouverte (PC), photos d'une adresse, drapeaux de liste déroulante (`alt=""`, décoratifs) ; champs fichier cachés et éditeur d'un sujet d'aide nommés (`aria-label`) ; champ de tags relié à sa liste de suggestions (`aria-controls`).
- **Raccourcis souris gardés tels quels**, signalés dans le template par un commentaire `eslint-disable-next-line` qui dit pourquoi : clic sur le fond d'une fenêtre (Échap fait pareil), double-clic de remise à zéro dans l'éditeur photo, zoom à la molette, gestes tactiles du visualiseur mobile, survol du graphique Finances (valeurs dans la légende).

## Règles à suivre

- Toute action cliquable est un `<button>` (classe `pm-btn-reset` + la classe de mise en page) ou un composant de la charte (`PmBtn`, `PmIconBtn`, `PmChip`). Si un `<button>` est impossible (il contient déjà des boutons), alors `role="button"`, `tabindex="0"` et Entrée / Espace (`@keydown.enter.self.prevent`, `@keydown.space.self.prevent`).
- Un survol qui fait quelque chose (mise en avant sur une carte, infobulle) a son équivalent au focus (`@focus` / `@blur`).
- Jamais `outline: none` sur un élément focalisable sans style `:focus-visible` à la place.
- Toute image a un `alt` : le titre de la photo quand il existe, `alt=""` si elle est décorative ou si le texte à côté dit déjà tout (vérifié par `src/__tests__/accessibility.spec.ts`).
- Texte ou icône vert : `primaryText` (`rgb(var(--v-theme-primaryText))`, `color="primaryText"`, `text-primaryText`) ; `primary` seulement pour les fonds (boutons pleins, avatars, barres). Texte gris : au moins `on-surface` à 60 % (`--pm-alpha-60`) ; 50 % et moins seulement pour du désactivé ou du décoratif.
- Un commentaire `eslint-disable-next-line vuejs-accessibility/…` dit toujours, juste au-dessus, pourquoi l'exception est sans risque. Jamais de commentaire avant l'élément racine d'un composant (fragment, vuedraggable) ni entre deux branches `v-if` / `v-else`.

## Textes alternatifs et contrastes (2026-12-09)

- **`alt` partout** : les 32 `v-img` qui n'en avaient pas en ont un (`alt=""` pour les avatars à côté du nom et les couvertures sous leur titre ; texte pour les photos d'une adresse, désormais aussi ouvrables au clavier, et la vignette des photos signalées de l'admin, seul contenu de son lien). Test `src/__tests__/accessibility.spec.ts` : refuse tout `<img>` / `<v-img>` sans `alt` (commentaires ignorés).
- **Mesure des contrastes** (WCAG, minimum 4,5:1 pour le texte) des couleurs de texte réellement utilisées, dans les deux thèmes :
  - **vert primary en mode sombre : 2,1 à 2,5:1** (196 règles CSS, 48 icônes…). Corrigé par une couleur de thème `primaryText` (#44593a en clair, inchangé ; #8ABE74 en sombre, 7,4 à 9:1) pour les textes et icônes ; `primary` reste celle des fonds, avec texte blanc dessus (7,7:1). Basculés : les règles `color:`, les classes `text-primary`, les `color="primary"` des icônes, onglets, listes, groupes de boutons et cartes tonales, et les variantes contour / texte de `PmBtn` (variable `--pm-btn-text-color`). Gardés sur primary : 5 règles dont le fond est un clair fixe (#fff même en sombre), le logo, les illustrations et pages d'erreur (`fill` / `stroke`), les barres de progression et avatars (fonds) ;
  - **success / warning en texte sur blanc : 2,8 et 2,4:1** (couleurs par défaut de Vuetify). Thème clair : success = pmGreen (#2e7d32, 5,1:1), warning = #ad5c00 (4,9:1) ; le thème sombre garde les siennes (5,8 et 6,8:1) ;
  - **gris on-surface à 50 % en clair : 3,95:1** : passé à 60 % (5,7:1) sur 20 textes (« ou », « modifié », placeholders, compteurs, en-têtes du calendrier…) ; à 35 % : 2 textes d'état vide du planificateur passés à 60 %. Gardés : libellés désactivés, médailles verrouillées, poignées de glisser, chevrons ;
  - `grey700` (2,4:1) remplacé par `grey900` (5,9:1) sur la création d'album.
- Déjà lisibles : texte normal (16 à 19:1), `text-medium-emphasis` (5,7:1 en clair, 9,6 à 11:1 en sombre), error (4,5 à 7,3:1).

## Reste à faire

- Passage au clavier et au lecteur d'écran (NVDA / VoiceOver) des écrans principaux : profil, bibliothèque, album, visualiseur, adresses, Explorer.
- Contrastes non mesurés par le script : textes posés sur des photos (voile / ombre à vérifier à l'œil), couleurs de la palette fixe utilisées en texte (pmOchre 3,9:1, pmGray 3,3:1 sur blanc), astérisque des champs requis (`text-red`, 3,7:1), error sur la surface sombre (4,47:1, à la limite).
- Parties difficiles d'accès par nature : carte Leaflet, globe 3D, glisser-déposer des étagères (une alternative par boutons existe sur téléphone), menu en arc.
