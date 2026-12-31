# Administration

> Board admin, gestion des comptes, page Finances.
> Entrées dans l'ordre où elles ont été ajoutées. Sommaire général : [README.md](README.md).

## Bug trouvé par l'utilisateur : un admin voyait les albums privés/abonnés-only de n'importe qui en navigation normale

> ✅ **Fait et testé** (compte jetable passé admin en base, JWT ré-émis avec `isAdmin: true` pour que la revendication soit bien prise en compte — le token embarque `isAdmin` à l'émission, jamais revérifié en base ensuite ; victime jetable avec un album public, un "abonnés seulement" et un privé : requête authentifiée admin sur `GET /api/voyages?username=victime` confirmée identique à la requête anonyme après correctif — seul l'album public renvoyé dans les deux cas ; accès direct à l'album privé par son dossier confirmé 404 même pour l'admin ; rendu frontend de la liste confirmé n'affichant que l'album public).

**Signalement** : en tant qu'utilisateur A (admin), deux requêtes vers `GET /api/voyages?username=B` observées en parallèle sur le réseau — l'une avec un bearer token (4 albums, dont un privé et un "abonnés seulement"), l'autre sans (2 albums, les seuls réellement autorisés) — et le front affichait les 4. Pas un bug de double-requête ou de fusion : la requête sans bearer venait de `VoyagesListSideFilter.vue` (construction des options de filtre, sans lien avec l'affichage des cartes), tandis que la requête AVEC bearer — celle qui alimente réellement la liste affichée — passait par `visibilityScope()`, dont le bypass `Boolean(req.isAdmin)` faisait strictement ce qu'il était censé faire : montrer tout le contenu à un compte admin, y compris en navigation normale de profil.

**Décision** : sur avis explicite de l'utilisateur ("les 2 que je ne devrais pas voir"), ce bypass n'a pas sa place dans une navigation standard — consulter la liste d'albums ou le détail d'un album d'un profil reste une action de lecture ordinaire, pas un acte de modération. Vérifié au préalable que rien de légitime n'en dépendait : les seules routes réellement admin (`/api/stats`, `/api/admin/notes`) sont protégées indépendamment par le middleware `requireAdmin` au niveau de la route, sans jamais passer par `canView`/`visibilityScope`.

**Corrigé** dans `backend/src/lib/ownership.ts` : le bypass `req.isAdmin` retiré de `canView()` et de `visibilityScope()` (les deux fonctions qui gouvernent la lecture de tout le contenu scopé par visibilité — voyages, adresses, lieux, commentaires, likes, stats de profil) — un admin qui parcourt un profil normalement voit désormais exactement ce qu'un visiteur ordinaire verrait. `canMutate()` (édition/suppression) garde volontairement son bypass admin, non concerné par ce signalement — une capacité de modération légitime, distincte de la simple consultation.

## Retour utilisateur : page Admin — retrait du bloc "Contenu" et bouton "Retour au profil"

> ✅ **Fait et testé** (compte jetable passé admin en base, JWT ré-émis pour la revendication : bloc "Contenu" confirmé absent, ancien bouton "Accueil" confirmé absent, nouveau bouton "Retour au profil" confirmé présent et fonctionnel — clic confirmé redirigeant vers `/u/<username>` du compte admin lui-même, capture d'écran à l'appui).

`AdminDashboardPage.vue` : section "Contenu" (4 cartes Voyages/Photos/Adresses/Lieux, alimentées par `stats.content`) retirée du template avec le computed `contentStats` qui l'alimentait — jugée superflue par l'utilisateur. La section "Statistiques" (R2, Neon, Analytics Cloudflare) juste en dessous n'est pas concernée et reste inchangée (elle affiche déjà, dans sa carte "Base de données Neon", un résumé voyages/photos/adresses en texte compact — différent du gros bloc de cartes retiré, non demandé à disparaître). Backend non modifié : les compteurs `content.*` restent calculés côté API (change de coût négligeable sur une page admin peu chargée), seul l'affichage frontend disparaît.

Bouton "Accueil" (icône maison, style outlined neutre) remplacé par "Retour au profil" (`BaseBtnPrimary`, `variant="outlined"`, `color="primary"`, icône `mdiArrowLeft`) — même destination qu'avant (`homeRoute()`, qui résout déjà vers le profil de l'utilisateur connecté), seul le libellé/l'icône/la couleur changent pour mieux refléter l'action réelle depuis une page admin (revenir à son profil, pas à un "accueil" générique). Imports `mdiHome`/`mdiEarth` retirés (devenus inutilisés).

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

## Retour suivant : le relevé BNP réel est un .xls, pas un CSV

> ✅ Fait et vérifié avec le fichier réel fourni par l'utilisateur, en aperçu seulement, rien d'importé en base : 92 opérations détectées sur 95 lignes (la ligne « compte », la ligne vide et l'en-tête sont écartées), période du 01/09 au 30/09, colonnes reconnues automatiquement (Date operation / Libelle operation / Montant operation en euro), aucune entité HTML restante. 8 tests unitaires du parseur passent.

- Constat : l'export « Excel » de BNP est un vrai classeur binaire (format BIFF `.xls`, signature `D0 CF 11 E0`), illisible comme du texte, d'où « ça ne détecte rien ». Structure : ligne « Compte de chèques… », ligne vide, en-tête **sans accents** (`Date operation`, `Libelle court`, `Type operation`, `Libelle operation`, `Montant operation en euro`), puis des dates Excel typées et des montants numériques. Le texte contient des entités HTML brutes (`ch&egrave;ques`, `&amp;`).
- Lecture via SheetJS (`xlsx` 0.20.3, installé depuis le CDN officiel `cdn.sheetjs.com` : la version npm 0.18.5 est abandonnée et a des failles connues). Le module est chargé à la demande (`import()`), seulement à l'import d'un fichier Excel. Code : `helpers/parseBankSpreadsheet.ts`.
- Parseur refactoré : `parseBankRows(rows)` est commun au CSV et à l'Excel, et `parseBankCsv` le réutilise. Les entités HTML sont décodées dans toutes les cellules. Les dates Excel arrivent à minuit heure locale : elles sont converties avec un décalage de 12h pour qu'un changement d'heure ne fasse jamais basculer sur la veille.
- Le dialogue d'import accepte `.xls`, `.xlsx` et `.csv`.

## Retour suivant : libellés d'opération coupés

> ✅ Fait et vérifié (capture de l'aperçu d'import avec un faux relevé aux libellés de plus de 150 caractères).

- Les libellés BNP détaillés (`Libelle operation`) dépassent souvent 100 caractères. Ils étaient tronqués avec « … » dans le tableau principal, le détail de section et l'aperçu d'import. Ils passent maintenant sur plusieurs lignes (`overflow-wrap: anywhere`). Dans le tableau principal, la colonne garde l'astuce `max-width: 0` + `width: 100%` : elle prend la place restante sans élargir le tableau.
- Le sous-titre du dialogue d'import, lui aussi coupé, passe à la ligne (`text-wrap`).

## Retour suivant : commentaire sur chaque opération

- Nouvelle colonne `finance_transactions.comment` (TEXT, ajoutée par `ALTER TABLE … ADD COLUMN IF NOT EXISTS` dans `initDb()`). L'API la renvoie toujours sous forme de chaîne (`''` si vide), l'accepte à la création et en `PATCH`, la tronque à 1000 caractères, et stocke NULL si elle est vide.
- Tableau principal : bouton bulle dans la colonne d'actions, en couleur quand un commentaire existe. Il ouvre un petit éditeur (Entrée pour valider, Échap ou clic à côté pour annuler, « Effacer » pour supprimer). Le commentaire s'affiche en italique sous le libellé, et la recherche porte aussi sur les commentaires.
- Le commentaire est aussi éditable dans le dialogue Ajouter/Modifier une ligne, et visible dans le détail d'une section.

## Retour suivant : réordonner les sections + les regrouper en « super sections »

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

## Retour suivant : choisir la couleur de chaque section (et groupe)

> ⏳ Code écrit, type-check et lint OK. Sélecteur vérifié dans le navigateur : il s'ouvre au clic sur la pastille avec les 8 couleurs et la couleur actuelle cochée, sans ouvrir le détail de la section. L'enregistrement attend la relance du backend (l'ancien répond 400 « Invalid name » à un PATCH sans nom, constaté).

- `color_index` devient modifiable. `PATCH /sections/:id` et `PATCH /groups/:id` acceptent `name` et/ou `colorIndex` (entier de 0 à 7, validé côté serveur). Le choix est limité aux 8 teintes de la palette validée, pas de couleur libre, à la demande de l'utilisateur (« entre ceux déjà possibles »). Deux sections peuvent avoir la même couleur : c'est le choix de l'utilisateur.
- Nouveau composant `FinanceColorPicker.vue` (menu de 8 pastilles, celle en cours cochée). On l'ouvre en cliquant sur l'avatar coloré d'une carte de section (le clic n'ouvre pas le détail : `@click.stop`), sur l'avatar dans le détail d'une section, ou sur la pastille d'un groupe.
- Effet de bord utile : les sections créées au-delà de la 8e (affichées en gris et réunies dans « Autres » du donut) peuvent maintenant recevoir une vraie couleur, et sortent alors de « Autres ».

## Retour suivant : réorganisation de la page Finances

> ✅ Fait et vérifié (captures desktop 1440px et mobile 390px sur les vraies données, montants floutés sur les captures).

- Ordre de haut en bas : tuiles Dépenses/Revenus/Solde, puis **graphique « Répartition des dépenses » dans sa propre rangée, centré horizontalement** (`v-row justify="center"`, carte limitée à `lg=10`/`xl=8`, titre et filtres centrés), puis la rangée tableau principal (8/12) + colonne Sections (4/12).
- Colonne Sections sur toute la longueur : le `max-height: 560px` + défilement interne est supprimé, et la carte remplit la hauteur de sa colonne (`h-100`).
- `FinanceDonutChart` gagne une prop `horizontal` : donut à gauche et légende à droite (largeur max 460px), l'ensemble centré. Sur mobile, le donut et la légende sont empilés.
- Le commentaire de tête de `FinanceDonutChart.vue` est sorti du `<template>` (même piège de fragment que pour `FinanceSectionCard`).

## Retour suivant : totaux nets des sections et des groupes

> ✅ Fait et vérifié (Playwright : section de test avec −100 € et +30 €, placée dans un groupe de test. La carte affiche « −70,00 € net » avec le détail « −100,00 € / +30,00 € », et le groupe « −70,00 € ». Données de test supprimées et agencement d'origine restauré, vérifiés.)

- **Carte de section** : le total affiché est maintenant le **net** (revenus et remboursements de la section déduits des dépenses), avec le libellé « net » quand la section a des revenus, sinon « dépensés ». Le sous-titre détaille « dépenses / revenus ». Un net positif (section remboursée au-delà de ses dépenses) s'affiche en vert avec un « + ».
- **Groupe** : le total est la somme des nets de ses sections, en vert s'il est positif.
- **« Non classé »** garde ses seules dépenses. Ses revenus (salaire…) n'ont rien à voir avec les dépenses non classées et fausseraient le total.
- **Donut** aligné sur les cartes : part de chaque section ou groupe = dépenses nettes. Une section ou un groupe net positif n'a pas de part. « Non classé » compte toujours ses dépenses seules.
- Le détail d'une section affichait déjà dépenses / revenus / coût net : inchangé.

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

## Retour utilisateur : détails des comptes dans le board admin

> ⚠️ Fait, type-check OK, pas encore vérifié dans l'appli.

- Admin › Gestion › Comptes : sous chaque utilisateur, son **email**, sa **date d'inscription** et sa **dernière connexion** (date + heure, « — » tant qu'elle n'est pas connue). La recherche porte aussi sur l'email.
- Colonne `users.last_seen_at` (TIMESTAMPTZ, ajoutée au démarrage) mise à jour à la connexion, à la confirmation d'inscription, à la réinitialisation du mot de passe et à chaque ouverture de l'appli avec une session active (`GET /api/auth/me`, appelé par `authStore.restoreUser`). Vide pour les comptes existants jusqu'à leur prochaine visite.
- `GET /api/admin/users` renvoie en plus `email`, `createdAt`, `lastSeenAt`.
- Localisation à l'inscription : écartée (décision utilisateur).

## Retour utilisateur : risque de confidentialité du stockage R2 affiché dans le board admin

> ⚠️ Fait, type-check OK, pas encore vérifié dans l'appli.

- Constat : le bucket R2 est public (adresses `pub-….r2.dev`). La visibilité (public / abonnés / privé) n'est appliquée que par l'appli, qui ne donne l'adresse qu'aux personnes autorisées ; le fichier, lui, s'ouvre pour quiconque a l'adresse. Adresses impossibles à deviner (nom aléatoire) et contenu non listable, mais une adresse obtenue un jour reste valable : photo passée en privé, abonné retiré, membre parti d'un album partagé, lien copié. Changer la visibilité ne touche pas au fichier.
- **Décision utilisateur : risque accepté, rien n'est corrigé.** Pistes notées si besoin un jour : changer l'adresse du fichier quand une photo devient privée ; domaine à soi au lieu de `r2.dev` ; stockage privé avec vérification à chaque affichage.
- Admin › Ressources & limites : encart « Confidentialité des photos : un risque connu », rédigé pour un non-initié (`AdminResourcesPage.vue`).

## Retour utilisateur : Admin › Gestion débordait à droite sur mobile

> ⚠️ Corrigé à la lecture du code (pas de navigateur mobile disponible), type-check OK, à vérifier sur téléphone.

- Grille en une colonne `minmax(0, 1fr)` au lieu de `1fr` (une colonne `1fr` ne rétrécit pas sous son contenu le plus large) + `min-width: 0` sur les colonnes.
- Emails (demandes d'inscription, comptes) et ligne « Inscrit le … · Dernière connexion … » : coupure possible n'importe où.
- Ligne d'un compte : les actions (badge Premium, couronne, suppression) passent à la ligne sous l'utilisateur quand la place manque ; idem pour les boutons Valider / Refuser d'une demande.
- Bloc « Défi du jour » : l'interrupteur « Désactiver le défi de ce jour » était écrasé sur mobile (à moitié visible) ; il garde maintenant sa taille, c'est le texte qui se replie (`AdminChallengeCard.vue`).

## Ressources & limites : répartition de tout le stockage (2026-12-31)

> ⚠️ Pas encore vérifié dans le navigateur.

Demande : voir le stockage réel, ce qu'a chaque utilisateur, et ce qui n'est chez aucun utilisateur. Les quotas ne changent pas (décision : pas besoin de tout attribuer aux utilisateurs).
- Section « Stockage par utilisateur » → **« Répartition du stockage »** : réellement stocké sur R2 = chez les utilisateurs + chez aucun utilisateur. Remplace la comparaison « envoyé / réellement stocké ».
- **Chez les utilisateurs** : tous les comptes qui ont des fichiers (plus seulement les 8 premiers), face au quota de leur offre.
- **Chez aucun utilisateur** : miniatures, copies du Défi, photos des lieux, images de profil, fichiers du planificateur, images du site, **fichiers non rattachés** (dans un dossier d'album ou d'adresse, mais liés à rien en base) et « Autres » (emplacement inconnu).
- Tout vient de la même mesure du bucket entier (`buildStorageBreakdown`, `backend/src/lib/storageUsage.ts`), chaque fichier compté une seule fois : la somme est toujours égale au total. Date de la mesure affichée.

## Ressources & limites : R2 est facturé au-delà de 10 Go (2026-12-31)

Retour utilisateur : la pastille « Plan gratuit » de Cloudflare R2 était trompeuse. Elle devient « Payant au-delà de 10 Go » (prop `plan` de `AdminProviderCard.vue`), avec un encadré sur les tarifs du dépassement (stockage, écritures, lectures), en alerte dès 85 % des 10 Go. Prix du Go : 0,0185 $ / mois (nouveau tarif 2027 ; 0,015 $ jusqu'au 15 mars 2027 pour les abonnements existants).
