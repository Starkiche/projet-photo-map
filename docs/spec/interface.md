# Navigation et interface générale

> Barres de navigation, menus mobiles, chargement, pop-ups, logo, centre d'aide, installation de l'app.
> Entrées dans l'ordre où elles ont été ajoutées. Sommaire général : [README.md](README.md).

## Liens Email/Mapstr/Instagram déplacés de la navbar vers le footer

> ✅ **Fait et testé** (Playwright sur 3 largeurs : desktop large, desktop réduit avec sheet "Réglages", mobile — comptage réel des liens `href` présents à chaque endroit, pas juste une capture d'écran).

**Retour utilisateur** : ces 3 liens (icônes mail/Mapstr/Instagram) polluaient la navbar desktop — déplacés dans `AppFooter.vue`, à côté du logo.

**Contrainte découverte en creusant, gérée sans qu'on me le demande** : `AppFooter.vue` ne s'affiche jamais sur mobile (`AppFooter v-if="!mobile"` dans `AppLayoutDefault.vue`) — les y déplacer purement et simplement aurait rendu ces liens totalement inaccessibles sur mobile. Retiré uniquement de `AppNavDesktop.vue` (la rangée d'icônes du haut ET la liste du bottom-sheet "Réglages", qui dupliquait déjà les mêmes liens) ; `AppNavMobile.vue` garde sa propre copie dans son bottom-sheet "Réglages", seul endroit où ces liens restent joignables sur mobile.

## Bouton "retour en haut" : anneau de progression de scroll

> ✅ **Fait et testé** (Playwright : ratio de la couverture Albums vérifié à 3.000 après l'ajustement, `stroke-dashoffset` de l'anneau mesuré à 3 positions de scroll différentes — haut/milieu/bas — et clic sur le bouton vérifié en mesurant le `scrollTop` réel après l'animation).

**Retour utilisateur** : un anneau circulaire autour du bouton "remonter en haut", qui se remplit en descendant dans la page et se vide en remontant.

**Ce qui a été fait**

- Nouveau composant réutilisable `src/components/app/ScrollToTopButton.vue` : un SVG (cercle de fond + cercle de progression, `stroke-dasharray`/`stroke-dashoffset` pilotés par la position de scroll de `#main`) superposé au bouton `v-btn` existant (`mdiChevronUp`). Écoute le scroll de `#main` (le conteneur scrollable de l'app, pas `window`), calcule `progress = scrollTop / (scrollHeight - clientHeight)` borné à [0, 1].
- **Déduplication à l'occasion** : le bouton "retour en haut" était dupliqué à l'identique (markup + fonction `scrollToTop` + CSS) dans 5 pages (`HomePage.vue`, `VoyagesListPage.vue`, `MainPicturesPage.vue`, `VoyageConsultPage.vue`, `DestinationsPage.vue`) — remplacé partout par `<ScrollToTopButton />`. Sur `HomePage.vue` et `VoyageConsultPage.vue`, la fonction locale `scrollToTop()` est conservée (appelée aussi ailleurs dans leur code, pas seulement par le bouton) ; supprimée dans les 3 autres où elle ne servait qu'au bouton. `AdressesPage.vue` avait une classe CSS `.scroll-to-top` orpheline (aucun bouton ne l'utilisait déjà) — laissée telle quelle, hors scope.

**Note découverte en testant, sans lien avec ce changement** : sur la page Albums, un fait défiler jusqu'en bas déclenche parfois une réapparition brève de l'overlay de chargement plein écran (`AppLoader.vue`, z-index 9999, au-dessus du bouton) — comportement préexistant, indépendant de ce composant (`ScrollToTopButton.vue` ne touche pas `loaderStore`), non corrigé ici (hors scope).

## Retour utilisateur : "ADRESSES" déplacé dans le dropdown du profil (renommé "MES ADRESSES")

> ✅ **Fait et testé** (Playwright, compte jetable : aucun bouton "Adresses" au niveau supérieur de la navbar desktop, entrée "MES ADRESSES" présente et cliquable dans le dropdown "Profil", capture d'écran à l'appui).

Suite logique du regroupement "Photos" → dropdown "Profil" fait plus tôt cette session (`AppNavDesktop.vue`) : "Adresses" était resté un bouton isolé à côté du dropdown "Profil" et du bouton "Explorer". Retiré de la navbar de premier niveau et ajouté comme dernière entrée du dropdown "Profil" (`profileItems`), avec le même style de libellé majuscule que les autres entrées ("MON PROFIL", "MES PHOTOS", "MES ALBUMS", "MON GLOBE") : "MES ADRESSES", même icône fourchette/couteau qu'avant (`mdiSilverwareForkKnife`), même route (`RouteName.ADRESSES`). La fonction `goToAdressesPage()` devenue inutile a été supprimée.

**Portée** : changement limité à `AppNavDesktop.vue` (nav desktop, seule à utiliser le pattern "dropdown"). La nav mobile (`AppNavMobile.vue`) garde son onglet "Adresses" dédié dans la barre du bas — elle n'a pas de dropdown "Profil" équivalent (l'onglet "Profil" y navigue directement, sans menu), donc non concernée par la demande.

## Retour utilisateur : structure de la navbar desktop repartagée entre "Profil" / "Mes Photos" / "Mes Adresses"

> ✅ **Fait et testé** (Playwright, compte jetable : navbar affichant "Profil" (dropdown, "Mon profil" seul), "Mes Photos" (dropdown : Mes Photos / Mes Albums / Mon Globe), "Mes Adresses" (bouton simple), "Explorer" — capture d'écran à l'appui).

Retour en arrière explicite sur les deux regroupements faits plus tôt dans la session (fusion de "Photos" puis d'"Adresses" dans le dropdown "Profil") : l'utilisateur a demandé de séparer à nouveau. `AppNavDesktop.vue` :

- `profileItems` réduit à sa seule entrée d'origine, "MON PROFIL".
- Nouveau computed `photosItems` (MES PHOTOS, MES ALBUMS, MON GLOBE) porté par un nouveau `BaseMenuLink` dropdown dédié "Mes Photos", positionné juste après "Profil".
- "Mes Adresses" redevient un bouton simple (non-dropdown) juste après, `goToAdressesPage()` restaurée.
- Ordre final : Profil · Mes Photos · Mes Adresses · Explorer.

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

## Extension du bouton d'aide/tutoriel à 5 pages supplémentaires

Le bouton d'aide (pilote sur la page Profil) étendu à : liste des albums, détail d'un album, adresses, globe, explorer. Whitelist backend `TUTORIAL_PAGE_KEYS` étendue à `albums`/`album`/`adresses`/`globe`/`explorer` ; `PAGE_TITLES` (ModalPageTutorial.vue) et `tutorialPageOptions` (AdminDashboardPage.vue) étendus en miroir.

**Positionnement** : nouvelle prop `raised` sur `HelpButton.vue` (défaut `true`, empilé au-dessus de `ScrollToTopButton` — cas Albums/Album, qui ont déjà ce bouton). Passé à `false` sur Adresses/Globe/Explorer, qui n'ont jamais eu de `ScrollToTopButton` : le bouton d'aide reprend alors la position de base (`bottom: 30px`/`86px` mobile) au lieu de flotter avec un vide en dessous.

**Gating par page** :
- Albums (`isOwnProfile`), Album (`isOwnAlbum`, sans bypass admin — cohérent avec Profil), Adresses (`isOwnProfile`) : visible uniquement connecté sur son propre profil/album.
- Globe (`AllPicturesView.vue`) : n'avait aucune notion de propriétaire avant cette tâche — `isOwnProfile` ajouté (`authStore.currentUsername === username`).
- Explorer : pas de notion de profil (page d'annuaire) — gating simple sur `authStore.isAuthenticated`.

Vérifié par script Playwright (10 cas : 5 pages × connecté-propriétaire/anonyme) — bouton visible dans les 5 cas propriétaire, invisible dans les 5 cas anonyme ; captures d'écran confirmant un positionnement correct sans chevauchement sur les 5 pages.

**Sixième page ajoutée ensuite : Photos à la une** (`MainPicturesPage.vue`, clé `mainPictures`). Cette page avait déjà `isOwnProfile` et `ScrollToTopButton` — bouton d'aide ajouté en `raised` (défaut, empilé au-dessus du scroll-to-top), gating identique sur `isOwnProfile`. Whitelist backend, `PAGE_TITLES` et `tutorialPageOptions` étendus en miroir.

**Contenu mobile distinct du contenu PC.** Chaque tutoriel de page peut désormais avoir un Markdown différent pour mobile, stocké sous une clé `settings` séparée (`tutorial_<pageKey>_mobile`, à côté de `tutorial_<pageKey>` pour PC) — nouveau segment d'URL `/mobile` sur les routes existantes (`GET/PUT .../tutorial/:pageKey/:variant`), pas de nouvelle route dupliquée. Tant qu'aucun contenu mobile n'a été rédigé pour une page, l'affichage public retombe sur le contenu PC (repli côté backend) plutôt que de montrer un tuto vide ; l'éditeur admin, lui, appelle avec `?raw=1` pour voir le contenu mobile brut (vide si jamais rédigé), afin de ne pas laisser croire que le contenu PC a été enregistré comme contenu mobile. Côté affichage, `ModalPageTutorial.vue` choisit la variante via `useDisplay().mobile` (breakpoint Vuetify existant, même détection que le reste de l'app). Page admin : nouveau toggle PC/Mobile au-dessus de l'éditeur, avec message explicatif sur l'onglet Mobile. Vérifié en bout en bout via curl (repli PC→mobile vide, sauvegarde mobile isolée du PC, `raw=1` sans repli) et capture d'écran de l'éditeur admin.

## Retour suivant : boutons d'aide (tutoriels) masqués partout

> ⚠️ Fait, type-check OK, pas encore vérifié visuellement.

- Le bouton « ? » flottant n'est plus affiché sur aucune page (profil, albums, album, adresses, globe, explorer, liste d'adresses). Le masquage est fait à un seul endroit : la constante `HELP_BUTTONS_ENABLED = false` dans `HelpButton.vue`. Les pages gardent leur `<HelpButton>`, et les tutoriels en base ainsi que leur gestion admin ne sont pas touchés : repasser la constante à `true` réaffiche tout.
- Le bandeau des piles du globe ne réserve plus 80px à droite pour ce bouton sur mobile.
- Les autres boutons flottants (« + », retour en haut) gardent leur position.

## Retour suivant : libellé « Profil » dans la barre de navigation mobile

> ✅ Fait (changement de texte seul).

- Le bouton du bottom nav mobile (`AppNavMobile.vue`) passe de « Mon profil » à « Profil ». L'entrée « Mon profil » du menu déroulant qu'il ouvre et le bouton « Mon profil » de la navbar desktop sont inchangés.
- Le bouton Notifications du même bottom nav n'affiche plus que l'icône cloche (avec son badge), sans libellé. Un `aria-label="Notifications"` le garde accessible aux lecteurs d'écran.

## Retour suivant : menus « Profil » et « Explorer » du bottom nav mobile en panneau à tuiles

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

Le dropdown (`v-menu` + liste) était jugé peu élégant. Trois propositions ont été faites (panneau en grille, éventail au-dessus du bouton, carte flottante en verre) : **panneau en grille** retenu.
- Nouveau composant `NavMenuSheet.vue` (`layouts/app-layout-default/components/`), utilisé pour les deux menus.
- Le panneau monte du bas avec un léger rebond (transition globale `nav-sheet-bounce`) et redescend plus sèchement. Coins supérieurs arrondis (24px), poignée et titre (« Mon profil » / « Explorer »).
- **Tuiles en grille** : 2 colonnes pour Profil (4 tuiles), 3 pour Explorer (5 tuiles). Chaque tuile a une icône blanche dans une pastille primary et son libellé. Les tuiles apparaissent en cascade (décalage de 45ms) avec un petit rebond, et rétrécissent légèrement à l'appui.
- **Tuile active** (bordure primary) : la page affichée (sur son propre profil seulement pour Profil ; l'onglet `?tab=` d'Explorer, « feed » par défaut).
- Fermeture : tap à côté, glissé vers le bas (> 60px) ou après un choix.
- Navbar desktop inchangée.

## Retour suivant : libellé « Planifier » dans le bottom nav mobile

> ✅ Fait (changement de texte seul).

- « Voyage planner » était trop long dans le bottom nav mobile (`AppNavMobile.vue`). Choix proposés : Planifier, Projets, Itinéraires, Plan. **« Planifier »** retenu (même longueur qu'« Explorer »), cohérent avec « Planifier un voyage » déjà utilisé dans la navbar desktop et sur la page des plans.

## Retour suivant : proposer d'installer l'app (mobile)

> ⚠️ Fait, type-check et lint OK. Non testé : ne peut être vérifié qu'une fois déployé en HTTPS, sur un vrai téléphone.

- **Site rendu installable** : `public/manifest.json` n'avait aucune icône, donc Chrome ne le considérait pas comme installable. Ajout de `id`, `scope`, `description`, `lang` et de trois icônes générées depuis `logo.png` (fond blanc, logo centré) dans `public/icons/` : 192 et 512px (`any`), 512px `maskable` (logo réduit pour la zone sûre des icônes rondes Android). `index.html` : `apple-touch-icon` (180px, iOS n'utilise pas les icônes du manifest), `theme-color`, balises « web app capable ».
- **Bandeau** `components/app/InstallAppBanner.vue`, monté dans `AppLayoutDefault.vue`, mobile uniquement. Carte qui monte du bas avec un léger rebond, 3 s après l'arrivée sur le site, au-dessus du bottom nav (et de la barre d'onglets du profil le cas échéant) : icône de l'app, « Installer Photo Map », « Accès direct depuis votre écran d'accueil, en plein écran. », bouton « Installer l'application », croix de fermeture.
- **Android / Chrome, Edge, Samsung Internet** : `composables/utils/useInstallPrompt.ts` intercepte `beforeinstallprompt` dès le chargement (importé dans `main.ts`, l'événement pouvant précéder le montage du bandeau). Le bouton ouvre la vraie fenêtre d'installation du navigateur.
- **iOS** : aucune API d'installation. Le bouton affiche les deux gestes à faire (« Partager », puis « Sur l'écran d'accueil »).
- **Non affiché** : sur desktop, si l'app est déjà installée ou lancée depuis l'écran d'accueil (`display-mode: standalone`), ou sur un navigateur sans moyen d'installer (Firefox Android…).
- **Après une fermeture** (croix, ou refus dans la fenêtre native) : plus proposé pendant 3 jours (14 jours à l'origine, réduit le 2026-11-19) (`localStorage`, clé `photomap.installBanner.dismissedAt`).
- Pas de service worker : Chrome ne l'exige plus pour l'installation. Si le bandeau n'apparaît pas sur Android une fois déployé, c'est la première piste à vérifier.

## Retour suivant : réglages et liens légaux dans le panneau « Mon profil » (mobile)

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

- **Réglages plus visibles** : le bouton des paramètres était peu visible sur la page profil. Le panneau « Mon profil » (bouton Profil du bottom nav, `NavMenuSheet.vue`) a maintenant une icône engrenage (bouton rond tonal primary) à droite du titre, qui ouvre les paramètres. Le bouton de la page profil reste en place.
- **À propos / Contact / Mentions légales** : le pied de page (`AppFooter.vue`) n'existe que sur desktop. Ses trois liens sont repris en bas de ce même panneau, en petit, séparés de la grille par un trait.
- `NavMenuSheet.vue` gagne deux slots optionnels, `header-action` (à droite du titre, qui reste centré) et `footer` (sous la grille), qui reçoivent `close` pour refermer le panneau. Le panneau Explorer ne les utilise pas.
- Limite : ce panneau n'existe que pour un utilisateur connecté. Un visiteur non connecté sur mobile n'a toujours pas accès à ces liens.
- Ensuite : les liens À propos / Contact / Mentions légales en bas du panneau sont retirés (demande explicite : déjà accessibles depuis les paramètres). Le slot `footer` de `NavMenuSheet.vue` est supprimé ; l'engrenage à droite du titre reste.

## Retour suivant : panneau « Explorer » (mobile) en tuile large + grille 2×2

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

- Les 5 tuiles sur 3 colonnes laissaient une 2e ligne incomplète, jugée désordonnée. Trois propositions (tuile large + grille 2×2, liste avec descriptions, rangée de pastilles) : **tuile large + grille 2×2** retenue.
- Le Fil d'actualité, entrée principale, occupe toute la largeur en haut (icône à gauche, titre, et « Les derniers albums et photos de la communauté » en gris). Les 4 autres entrées (thème, adresses, carte, utilisateurs) sont en grille 2×2. Même style et même animation en cascade que le panneau « Mon profil ».
- `NavMenuSheet.vue` : nouvelles propriétés d'entrée `wide` (tuile pleine largeur, contenu à l'horizontale) et `description` (affichée sous le libellé d'une tuile large).
- Ensuite : les 4 tuiles sous le fil ont exactement la même hauteur que la tuile du fil (80px, demande explicite). Elles passent pour cela à l'horizontale (pastille d'icône 40px à gauche, libellé à droite). Nouvelle prop `tileLayout` de `NavMenuSheet.vue` (`vertical` par défaut, `horizontal` pour Explorer) ; le panneau « Mon profil » garde ses tuiles verticales.
- Ensuite : la pastille d'icône du Fil d'actualité était écrasée (compressée par le libellé dans la tuile large) : `flex-shrink: 0` sur toutes les pastilles, elle reste ronde. Libellé « Adresses de la communauté » renommé « Liste d'adresses de la communauté » dans ce panneau.
- Ensuite : libellé « Adresses de la communauté » rétabli, avec des espaces insécables entre « Adresses », « de » et « la » pour qu'il tienne sur deux lignes, « Adresses de la » puis « communauté ». Pour laisser assez de largeur à cette première ligne, les 4 petites tuiles ont des marges intérieures réduites (10px) et une pastille d'icône de 36px.

## Retour suivant : une seule règle pour la position des boutons ronds flottants

> ⚠️ Fait, type-check et lint OK, pas encore vérifié visuellement.

- Les boutons ronds flottants (retour en haut, réglages d'album / de profil, « + » des albums / adresses / listes d'adresses, aide) étaient parfois trop hauts : chacun calculait sa position avec des valeurs codées en dur (30 / 86 / 96 / 152px…) et ses propres compensations des barres secondaires, avec 30 à 40px d'écart au-dessus des barres.
- **Règle unique** : `AppLayoutDefault.vue` pose sur `v-app` deux variables CSS. `--fab-bottom` = hauteur des barres fixes du bas réellement affichées + 12px d'écart (mobile) : bottom nav (connecté), barre d'onglets du profil d'un autre, barres propres à une page ; 24px sur desktop ; au-dessus de la zone sécurisée sans aucune barre (visiteur non connecté). `--fab-step` = 66px (bouton 56px + 10px). Chaque bouton se place à `--fab-bottom` (1er étage) ou `--fab-bottom + --fab-step` (2e étage, ex. réglages au-dessus du retour en haut).
- **Barres propres à une page** : nouveau store `fabLayoutStore` (`setBottomBar(clé, hauteur)`). La page album y déclare sa barre Photos / Notes (36px) tant qu'elle est affichée, et la retire en quittant la page. Les props `mobileExtraOffset` (`ScrollToTopButton`, `AlbumSettingsFab`) et la fonction `useMobileProfileTabsButtonOffset` sont supprimées.
- Le bouton « Filtres » de la page adresses (mobile, à gauche) suit la même règle, centré verticalement sur le « + » de droite.

## Retour suivant : « tirer pour rafraîchir » seulement depuis le haut de l'écran

> ⚠️ Fait, type-check OK, pas encore vérifié sur téléphone (app installée).

- `PullToRefresh.vue` : le geste était pris en compte dès que la page était tout en haut, où que le doigt se pose, si bien qu'un glissé vers le bas parti du bas ou du milieu de l'écran rechargeait la page. Il ne démarre plus que si le doigt se pose dans les **160 premiers pixels** de la zone qui défile (`START_ZONE_HEIGHT`), en plus des conditions existantes (page tout en haut, pas sur une carte ni le globe, glissé vertical).

## Centre d'aide (remplace les boutons d'aide)

- **Page `/aide`** (utilisateurs connectés) : recherche (titres, résumés, contenus), puis catégories avec des **cartes carrées** (icône, titre, résumé). **`/aide/:sujet`** : contenu en grand (Markdown, captures cliquables pour zoomer), « Précédent / Suivant » et « Dans la même catégorie ».
- **Accès** : Paramètres (mobile : « Aide » dans Informations ; PC : menu de gauche), menu Réglages sur PC, lien depuis le tableau de bord admin.
- **Admin** : « Mode édition » sur `/aide` : ajouter / modifier / supprimer un sujet (titre, catégorie, résumé, icône, contenu Markdown avec aperçu, captures envoyées sur R2 et insérées au curseur, publié / brouillon), glisser-déposer pour réordonner, catégories ajoutables / renommables / réordonnables / supprimables (si vides). Bouton « Modifier » sur la page d'un sujet. Un seul contenu par sujet pour PC et mobile.
- **Contenu de départ** : 42 sujets en 10 catégories (Bien démarrer, Albums, Albums partagés, Photos, Adresses, Explorer et communauté, Défi du jour, Profil et badges, Planifier un voyage, Compte), rédigés d'après le fonctionnement actuel ; captures des anciens tutoriels reprises en fin de sujet (« En images ») quand elles correspondent — à vérifier par les admins. Inséré automatiquement si le centre d'aide est vide.
- **Backend** : tables `help_categories`, `help_topics` ; routes `/api/help` (liste, recherche, sujet) et `/api/admin/help/*`.
- **Supprimé** : boutons d'aide (`HelpButton`), modale des tutoriels, service et routes des tutoriels, éditeur de tutoriels du tableau de bord admin, réglage « Masquer les boutons tutoriel » (`hideTutorials`). Les anciennes lignes `tutorial_*` de la table `settings` et la colonne `users.hide_tutorials` restent en base (inutilisées).

## Retour utilisateur : navbar desktop — alignement du bouton Défi + bouton Aide

- Bouton « Défi » décalé verticalement par rapport aux autres liens : son wrapper (pour la pastille « NEW ») s'alignait sur la ligne de base. Corrigé avec `vertical-align: middle` (`AppNavDesktop.vue`).
- Nouveau bouton **Aide** (PC, connecté) entre le bouton thème clair/sombre et la cloche des notifications : bouton rond avec l'icône « ? », même style que le bouton thème, qui mène à `/aide` et reste en couleur primary sur les pages d'aide. Sur mobile, pas de bouton dédié (décision utilisateur) : l'aide reste accessible depuis la page Paramètres.

## Retour utilisateur : panneau « Mon profil » (mobile) refait

- 4 tuiles en grille 2×2, identiques à celles du panneau Explorer (disposition horizontale, mêmes tailles et pastilles d'icône) : Mon profil / Mes albums, Mes adresses / Mon globe.
- Dessous, 2 tuiles compactes (même largeur, moins hautes : 52px, pastille 28px) : **Statistiques** et **Aide** (`/aide` — l'aide est donc finalement aussi accessible depuis ce panneau sur mobile).
- `NavMenuSheet.vue` : nouvelle option `compact` sur un item.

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

## Retour utilisateur : navigation mobile réorganisée (01/11)

> ⚠️ Fait, type-check et tests OK, **pas encore vérifié dans l'appli**.

- Constat : le panneau « Profil » était lourd (7 entrées).
- **Barre du bas** (`AppNavMobile.vue`), contenus d'abord et profil à droite : **Photos** (panneau : Bibliothèque, Mes photos, Mon globe, 3 tuiles côte à côte) · **Adresses** (direct, ses adresses) · **Explorer** (inchangé) · **Défi** (inchangé) · **Profil** (panneau : « Mon profil » pleine largeur, puis Statistiques | Planifier, Réglages | Aide, toutes compactes). « Planifier » et les notifications quittent la barre.
- Bouton allumé : Photos sur la bibliothèque, un album, Mes photos, le globe ; Adresses sur ses adresses ; Profil sur le profil, les statistiques, Planifier, les réglages, l'aide. Pages d'un profil : seulement le sien.
- **Notifications** : pastille ronde flottante en haut à droite (fond flouté, compteur rouge, sous l'encoche), même panneau qu'avant. Masquée en défilant vers le bas, de retour en remontant ou en changeant de page ; absente du jeu du défi (plein écran). Sous les barres de sélection et les panneaux (fiche d'une adresse…), au-dessus des cartes.
- Pages décalées pour ne pas passer dessous (mobile) : boutons de la carte des adresses, encart d'aide du globe du profil, titre du globe de la communauté, barre de défilement rapide de « Mes photos ».
- Retour suivant : panneau « Profil » avec les mêmes tuiles que le panneau Explorer (80 px au lieu de 52, icônes de taille normale), « Planifier » renommé « Planifier un voyage ».

## Navigation et détails visuels (2026-11-04)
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

## Menus du bas sur mobile plus vivants (2026-11-04)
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

## Nouveau logo : le viseur (2026-11-24)

- Retour utilisateur : l'ancien logo (carte pliée + repère + appareil photo) faisait lourd ; l'utilisateur voulait plus simple. Pistes comparées dans un artifact (12 propositions, puis un atelier de réglage). Choix : **les coins d'un viseur autour d'un repère**, le trou du repère étant un petit **objectif**. Couleurs : tuile **crème** `#f9ebd7`, cadre et objectif **vert olive** (primary `#44593a`), repère **noir** `#171a14`. Nom « PhotoMap » en **Outfit** gras.
- Dans l'app, **dessin seul** (sans tuile) : `components/app/AppLogoMark.vue` (SVG intégré, trou réellement évidé) et `components/app/AppLogo.vue` (dessin + nom en vrai texte, police `@fontsource-variable/outfit`). Couleurs tirées du thème ; en mode sombre (ou `tone="light"` sur une photo) cadre pmSage et repère pmCream ; `tone="dark"` garde les couleurs normales sur un fond blanc fixe (écran de chargement, nav de /bienvenue une fois blanche).
- Remplacés : écran de chargement, écran de démarrage du serveur, fenêtre de connexion, bandeau visiteur, page d'envoi depuis le téléphone (dessin seul) ; barre latérale, pied de page, nav de /bienvenue, page d'inscription (dessin + nom). Les anciennes images (`app_logo/*.png`) sont rangées dans `assets/images/former_logo/carte_appareil_*`.
- **Tuile crème** pour les icônes : `public/favicon.svg` (favicon, + `logo.png` 512 px en secours), `icons/icon-192|512-v2.png` (manifest), `icons/icon-maskable-512-v2.png` (fond plein, logo réduit dans la zone sûre), `icons/apple-touch-icon-v2.png` (carré plein, iOS arrondit), `icons/badge-96-v2.png` (pastille de notification Android, logo blanc sans fond).
- Retour suivant : les icônes portent un suffixe `-v2` (nouveaux noms de fichier) pour que les téléphones où l'app est déjà installée voient le changement au lieu de garder l'ancienne image en cache. Android (Chrome) met l'icône à jour seul en revérifiant le manifest au lancement de l'app (au plus une fois par jour, parfois avec une demande de confirmation) ; sur iPhone, l'icône est figée à l'installation : il faut retirer l'app de l'écran d'accueil et la réajouter.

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

## Performances : ouverture allégée (2026-12-30)

Demande de l'utilisateur : travailler sur les performances. Mesures sur le build (gzip), avant → après : fichiers chargés à l'ouverture 475 → 352 ko (JS 390 → 284, CSS 86 → 68) ; captures de /bienvenue, cartes de démarrage et schéma des stats 34,8 → 4,2 Mo.
- **Images en WebP** : captures `presentation_*/pc-N.webp` (mêmes dimensions ; déposer désormais du `.webp`, les `.png` ne sont plus ramassés), schéma des stats du profil, cartes de l'écran « Le serveur démarre » (1200 px, au lieu de SVG de 0,9 à 6 Mo).
- **Vuetify importé composant par composant** (`vite-plugin-vuetify`) : rien à déclarer, sauf pour un `<component :is>` (import à la main). L'ordre des couches CSS est fixé dans `index.html`.
- **Vuetify verrouillé en 4.0.0-beta.0** (`package.json`, avec `overrides`) : l'installation du plugin le faisait passer en 4.4.2.
- **`main.ts`** n'enregistre plus que les `BaseXxx` utilisés ; `BaseInputDate`, `BaseInputAutocomplete`, `BaseExpansionPanels`, le calendrier et les panneaux de filtres (albums, adresses) sont chargés à la demande.
- **API** : autorisations CORS gardées en cache par le navigateur (`maxAge`), moins d'allers-retours sur les appels répétés.
⚠️ Pas encore vérifié dans le navigateur.

## Messages d’erreur et d’avertissement en rouge (2026-12-31)

Demande de l’utilisateur. Les messages écrits avec `BaseTypography` et la classe `text-red` ou `text-error` (photos refusées, limite d’albums, inscription, planificateur, suppressions définitives) s’affichaient presque noirs : le composant impose sa couleur en style inline, qui l’emporte sur la classe. Ils utilisent maintenant `text-color="error"` (couleur d’erreur du thème, clair et sombre). À retenir : la couleur d’un `BaseTypography` se choisit avec `text-color`, jamais avec une classe `text-…`.

## Retour arrière : la page là où on l’avait quittée (2027-01-01)

Demande de l’utilisateur : en revenant d’un album, la liste des albums repartait du haut.
- **Albums** : retour du téléphone / navigateur, ou flèche de l’album quand il a été ouvert depuis la liste (elle revient alors en arrière au lieu de rouvrir la liste). Les lignes qui défilent horizontalement reprennent aussi leur place.
- **Toutes mes photos** : retour depuis la recherche, ou depuis un album ouvert par « Voir l’album ». La photo n’est pas rouverte. Vaut aussi pour les résultats d’une recherche.
- **Ouverte par un lien ou le menu**, la page commence en haut. Position gardée en mémoire : perdue si l’app est rechargée.
- Code : `composables/utils/scrollRestore.ts`. Pour une autre page : `useScrollRestore()`, puis `restoreScroll()` une fois ses données affichées.
⚠️ Pas encore vérifié dans le navigateur.
