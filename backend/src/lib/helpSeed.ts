// Contenu de départ du centre d'aide (/aide), inséré une seule fois quand les tables sont vides
// (cf. seedHelpCenter). Ensuite tout se gère depuis le site par les admins : catégories et cartes
// ajoutées, modifiées, réordonnées, supprimées. Les icônes sont des noms d'icônes MDI de la liste
// du frontend (src/views/helpPage/helpIcons.ts).
//
// `images` : captures reprises des anciens tutoriels de page (table settings, clés tutorial_*),
// section par section, ajoutées à la fin du contenu — à vérifier / remplacer par les admins.
import pool from '../db.js'

interface SeedTopic {
  slug: string
  title: string
  summary: string
  icon: string
  content: string
  images?: { from: string; section: string }[]
}

interface SeedCategory {
  title: string
  icon: string
  topics: SeedTopic[]
}


// Plans de voyage. Contenu refait après coup : appliqué une seule fois à un centre d'aide déjà rempli
// (cf. refreshTripPlansHelp), puis géré par les admins comme le reste.
export const TRIP_PLANS_HELP_CATEGORY: SeedCategory = {
  title: 'Planifier un voyage',
  icon: 'mdiMapMarkerPath',
  topics: [
    {
      slug: 'creer-plan-voyage',
      title: 'Créer un plan de voyage',
      summary: 'Étapes, agenda jour par jour, adresses, trajets, hébergements.',
      icon: 'mdiMapMarkerPath',
      content: `Dans **Planifier**, créez un voyage : son nom, sa date de départ et, si vous la connaissez, sa date de retour (modifiables ensuite avec **Modifier**). Un **plan d'exemple** vous attend déjà dans la liste pour voir à quoi ressemble un voyage complet.

**Étapes** : ajoutez les villes ou lieux du voyage, avec leurs dates (comprises dans le voyage). Glissez-les pour changer leur ordre.

**Agenda** : chaque étape a une zone **À visiter** (ce qui n'a pas encore de jour), puis chaque jour avec ses moments **Matin, Midi, Après-midi, Soir**, et **À caler** pour ce qui est prévu ce jour-là sans heure précise. Glissez adresses et billets d'un endroit à l'autre, dans l'ordre que vous voulez.

**Adresses** : recherchez un lieu, ajoutez une adresse conseillée, ou **ajoutez-la à la main** si elle n'est pas trouvée (nom, catégorie, adresse facultative). Touchez la pastille de couleur d'une adresse pour **changer sa catégorie**. Chaque adresse peut avoir une note et un prix.

**Notes du jour** : un « + note » sous chaque moment pour un rappel (« Acheter la Torino Card »).

**Trajets** : entre deux étapes (ou avant la première), avec le transport (avion, train, bus, voiture, bateau), la date et les horaires. En voiture, le prix est la location (voiture de location), plus le carburant estimé et les péages, partagé entre ceux qui viennent.

**Hébergements** : en bas de chaque journée, ajoutez l'hôtel ou le logement de la nuit (arrivée, nombre de nuits, horaires, prix, lien de réservation, note).

**Carte** : le bouton **Itinéraire / Carte**, en haut, affiche tout le voyage sur une carte, jour par jour, avec les adresses conseillées à proximité.

**Conseils** : le bouton rond **?**, en bas à droite du voyage, présente pas à pas chaque zone de la page.`
    },
    {
      slug: 'participants-budget',
      title: 'Participants, invitations et budget',
      summary: 'Préparer le voyage à plusieurs.',
      icon: 'mdiCashMultiple',
      content: `**Participants** : le créateur du voyage ajoute des voyageurs par leur prénom (sans compte, juste pour le budget : leur nom se modifie avec le crayon), ou **invite** parmi ses abonnés des personnes qui ont un compte.

**Invitation** : la personne invitée reçoit une notification, et le voyage apparaît dans sa liste avec le badge **Invitation**. En l'ouvrant, elle **accepte** (elle peut alors modifier le voyage) ou **refuse** (elle est retirée du voyage, des adresses et billets où elle était inscrite, et ses billets joints sont supprimés).

**Quitter un voyage** : touchez les participants, en haut du voyage, puis **Quitter le voyage**.

**Qui vient** : chaque adresse, billet ou hébergement a ses inscrits. À l'ajout, tout le monde est inscrit ; chacun peut se retirer (« Je n'y vais plus »), et le menu « Qui vient ? » inscrit ou retire les autres.

**Prix** : **par personne** (chaque inscrit le paie) ou **total** (partagé entre les inscrits). Le **budget** du voyage, en haut, fait le total par devise et la part de chacun.`
    },
    {
      slug: 'billets-fichiers',
      title: 'Billets et fichiers joints',
      summary: 'Billets de train, entrées de musée, réservations d’hôtel.',
      icon: 'mdiTicketOutline',
      content: `Joignez vos billets en **PDF ou en photo** (10 Mo par fichier, 10 fichiers maximum) :

- sur un **billet de transport** ou un trajet : bouton « Joindre un billet » ;
- sur une **adresse** (entrée d'un musée, réservation d'un restaurant) : icône **trombone** ;
- sur un **hébergement** : « Joindre la réservation ».

Choisissez d'abord **pour qui** est le fichier (un participant, ou « Pour le groupe »). Touchez un fichier pour l'ouvrir. Les fichiers sont **privés** : seuls les participants du voyage peuvent les ouvrir.`
    },
    {
      slug: 'apercu-pdf-partage',
      title: 'Aperçu, export PDF et partage',
      summary: 'Un itinéraire propre à imprimer ou à envoyer.',
      icon: 'mdiFileEyeOutline',
      content: `Le bouton **Aperçu**, en haut du voyage, affiche l'itinéraire complet en lecture seule : les étapes jour par jour, les adresses, les billets, les hébergements, qui vient, et le budget.

**Exporter en PDF** : ouvre l'impression ; choisissez « Enregistrer au format PDF ». À la fin du document sont ajoutés **tous les fichiers joints** (billets, réservations), page par page.

**Partager** : crée un **lien public** (WhatsApp, Facebook, e-mail, ou copier le lien). Toute personne qui a le lien voit l'itinéraire, sans compte et sans pouvoir le modifier ; les fichiers joints restent privés. **Désactiver le lien** le rend inutilisable (un nouveau sera créé au prochain partage).`
    },
    {
      slug: 'dupliquer-supprimer-plan',
      title: 'Dupliquer, archiver ou supprimer un voyage',
      summary: 'Repartir d’un voyage existant, ou faire le ménage.',
      icon: 'mdiContentDuplicate',
      content: `Dans la liste des voyages, le bouton **⋮** d'une carte propose :

- **Dupliquer** : une copie « … (copie) » avec toutes les étapes, adresses, billets, notes et hébergements. Vous en êtes le créateur ; les participants sans compte sont gardés, pas ceux qui ont un compte. Les fichiers joints ne sont pas copiés.
- **Archiver** : le voyage passe dans l'onglet **Archivés** de la liste (les voyages en cours restent dans **Actifs**). L'archivage ne concerne que vous : les autres participants ne voient aucun changement. Un voyage archivé s'ouvre et se modifie comme avant ; **Désarchiver** le remet dans les actifs.
- **Supprimer** (créateur du voyage) : définitif, pour tous les participants.

Le **plan d'exemple** est un voyage comme un autre : modifiez-le à votre guise, ou supprimez-le.`
    }
  ]
}

// Offre Premium (lib/plans.ts). Ajoutée après coup : insérée une seule fois dans un centre d'aide
// déjà rempli (cf. seedHelpAdditions), puis gérée par les admins comme le reste.
export const PREMIUM_HELP_CATEGORY: SeedCategory = {
  title: 'Offre Premium',
  icon: 'mdiCrownOutline',
  topics: [
    {
      slug: 'premium-avantages',
      title: 'Ce que comprend Premium',
      summary: 'Plus de stockage, meilleure qualité, vidéos plus longues, designs exclusifs.',
      icon: 'mdiCrownOutline',
      content: `L'offre **Premium** coûte **5 € par mois**. Elle agrandit les limites de votre compte :

| | Gratuit | Premium |
|---|---|---|
| Stockage | 10 Go | **50 Go** |
| Qualité des photos (grand côté) | 1400 px | **2560 px** |
| Durée des vidéos | 60 s | **3 min** |
| Photos et vidéos par album | 500 | **1 000** |
| Photos en vitrine | 24 | **48** |
| Adresses en vitrine | 6 | **12** |
| Designs « Autres styles » | — | **Polaroïd, carte postale, carnet de voyage, magazine** |
| Badge Premium sur le profil | — | **Oui** |

Les designs de **livre** restent gratuits pour tout le monde.

## Bon à savoir

- La **qualité** s'applique aux photos envoyées pendant que vous êtes Premium : les photos déjà en ligne ne sont pas renvoyées en meilleure qualité.
- La limite de **1 000 éléments** dépend de l'offre du **créateur de l'album** : dans un album partagé, c'est son offre qui compte, pour tous les membres.

Tout est résumé sur la page [Premium](/premium).`
    },
    {
      slug: 'premium-souscrire',
      title: "S'abonner à Premium",
      summary: 'Passer de l’offre gratuite à Premium.',
      icon: 'mdiCashMultiple',
      content: `> Le **paiement en ligne n'est pas encore ouvert** : le bouton de la page Premium affiche « Bientôt disponible ». Cette page sera complétée à son ouverture.

## Où s'abonner

- Depuis la page [Premium](/premium).
- Depuis les **paramètres** : lien **Passer Premium** sous la jauge de stockage.
- Depuis les messages qui vous le proposent : vitrine pleine, design d'album réservé, vidéo trop longue.

## Après l'abonnement

Les nouvelles limites s'appliquent **tout de suite** : plus de stockage, designs « Autres styles » débloqués dans **Personnaliser l'album**, badge Premium sur votre profil.

Votre abonnement se suit dans **Paramètres → Abonnement** : date de début, prochain paiement, résiliation.`
    },
    {
      slug: 'premium-annuler',
      title: 'Annuler mon abonnement',
      summary: 'Arrêter Premium, et ce que vous gardez.',
      icon: 'mdiAccountRemoveOutline',
      content: `> Le **paiement en ligne n'est pas encore ouvert** : aucun prélèvement n'est effectué pour l'instant.

Vous pouvez résilier **à tout moment**, sans frais : **Paramètres → Abonnement → Résilier mon abonnement**, puis confirmez.

Votre Premium reste **actif jusqu'à la fin de la période déjà payée** (la date est indiquée dans Paramètres → Abonnement), sans nouveau paiement, puis votre compte repasse à l'offre gratuite. Changé d'avis avant cette date ? **Reprendre mon abonnement**, au même endroit.

## Ce que vous gardez

- **Toutes vos photos et vidéos** restent en ligne, si votre stockage est sous **10 Go**.
- Au-delà de 10 Go, vous avez **15 jours** pour faire de la place : voir [Fin du Premium](/aide/premium-fin).
- Les albums aux designs Premium reprennent le design **Classique**. Leur design est **gardé de côté** et revient si vous repassez Premium.
- Les photos en vitrine au-delà de la limite gratuite (24) sont retirées de la vitrine, en gardant les premières (elles restent dans vos albums). Les adresses en vitrine au-delà de la limite gratuite restent affichées, mais vous ne pouvez plus en ajouter tant que vous êtes au-dessus.
- Le **badge Premium** disparaît de votre profil.`
    },
    {
      slug: 'premium-fin',
      title: 'Fin du Premium : mes photos',
      summary: 'Les 15 jours pour repasser sous 10 Go.',
      icon: 'mdiDatabaseOutline',
      content: `Quand votre Premium se termine alors que vous utilisez **plus de 10 Go**, vos photos ne sont pas supprimées tout de suite.

## Le calendrier

1. **Le jour de la fin** : vous recevez un **e-mail** et une **notification** avec la date de suppression. Un **bandeau** s'affiche en haut du site.
2. **7 jours après** : un **rappel** par e-mail et par notification.
3. **15 jours après** : vos photos **les plus récentes** sont supprimées, en commençant par vos **derniers albums**, jusqu'à repasser sous 10 Go. Un e-mail vous indique combien de photos ont été supprimées.

## Pour garder vos photos

- **Repassez Premium** avant la date : rien n'est supprimé.
- Ou **faites de la place** : téléchargez vos albums (bouton **Télécharger** de l'album), puis supprimez des photos ou des albums. Dès que vous êtes sous 10 Go, plus rien n'est supprimé.

L'espace utilisé est visible dans les **paramètres** (jauge de stockage) et sur la page [Premium](/premium).`
    }
  ]
}

export const HELP_SEED: SeedCategory[] = [
  {
    title: 'Bien démarrer',
    icon: 'mdiRocketLaunchOutline',
    topics: [
      {
        slug: 'bienvenue',
        title: 'Bienvenue sur Photo Map',
        summary: 'Votre galerie augmentée de cartes, d’albums et d’adresses.',
        icon: 'mdiHandWaveOutline',
        content: `Photo Map, c'est une **galerie photo augmentée** : au lieu de dormir dans votre téléphone, vos photos de voyage deviennent des **albums** que l'on peut parcourir sur une **carte**, partager et commenter.

## Ce que vous pouvez faire

- **Créer des albums** de voyage : vos photos se placent toutes seules sur la carte grâce à leur position GPS.
- **Écrire des notes** jour par jour et y lier vos adresses.
- **Garder vos bonnes adresses** (restaurants, bars, lieux à voir) et les partager avec la communauté.
- **Explorer** les albums, photos et adresses des autres photographes, les suivre, liker et commenter.
- **Jouer au Défi du jour** : retrouver où ont été prises 5 photos de la communauté.
- **Planifier** vos prochains voyages, seul ou à plusieurs.

Bonne découverte !`
      },
      {
        slug: 'premier-album',
        title: 'Créer son premier album',
        summary: 'Les étapes pour publier votre premier voyage.',
        icon: 'mdiImagePlusOutline',
        content: `1. Ouvrez **Ma bibliothèque** et appuyez sur le bouton **+**.
2. Donnez un **titre** à l'album, ses **dates** et le ou les **pays** visités.
3. Ajoutez un **résumé** si vous le souhaitez (facultatif).
4. Choisissez jusqu'à **5 thèmes** (plage, montagne, ville…), ou passez l'étape.
5. Ajoutez vos **photos** (jusqu'à 500 par album, 1 000 avec [Premium](/premium)) et choisissez **qui peut voir l'album**.

Une fois l'album créé, vous pourrez ajouter des photos, écrire des notes jour par jour, choisir la couverture et personnaliser la tranche de l'album.

> Astuce : pour que vos photos apparaissent sur la carte, elles doivent garder leur position GPS. Voir « Garder la position GPS de ses photos ».`,
        images: [{ from: 'tutorial_albums', section: "Création d'un album" }]
      },
      {
        slug: 'installer-appli',
        title: 'Installer l’appli sur son téléphone',
        summary: 'Ajouter Photo Map à l’écran d’accueil, comme une vraie application.',
        icon: 'mdiCellphoneArrowDown',
        content: `Photo Map s'installe sur votre téléphone sans passer par un store : elle s'ouvre alors en plein écran, comme une application.

## Sur Android

Quand le bandeau **Installer Photo Map** apparaît en bas de l'écran, appuyez sur **Installer**. Sinon, ouvrez le menu de Chrome (⋮) puis **Installer l'application** ou **Ajouter à l'écran d'accueil**.

## Sur iPhone

Dans Safari, appuyez sur le bouton **Partager** (carré avec une flèche), puis **Sur l'écran d'accueil**.

Une fois installée, vous pouvez **tirer l'écran vers le bas** pour rafraîchir une page.`
      },
      {
        slug: 'se-reperer',
        title: 'Se repérer dans l’appli',
        summary: 'Les grandes sections et où les trouver, sur mobile et sur PC.',
        icon: 'mdiCompassOutline',
        content: `## Sur mobile

La **barre du bas** donne accès à tout :

- **Profil** : votre profil, vos albums, vos adresses et votre globe.
- **Explorer** : le fil d'actualité, les photos et adresses de la communauté, la recherche par thème et les utilisateurs.
- **Défi** : le défi photo du jour.
- **Planifier** : vos plans de voyage.
- **Notifications**.

## Sur PC

Le menu de gauche reprend les mêmes sections, et la cloche en haut à droite ouvre vos notifications.

Les **paramètres** (profil, confidentialité, badges, thème, aide) sont accessibles depuis votre profil.`
      }
    ]
  },
  {
    title: 'Albums',
    icon: 'mdiBookOpenPageVariantOutline',
    topics: [
      {
        slug: 'creer-un-album',
        title: 'Créer un album',
        summary: 'Titre, dates, pays, thèmes, photos et visibilité.',
        icon: 'mdiBookPlusOutline',
        content: `La création se fait en **5 étapes** :

1. **L'essentiel** : titre, dates du voyage et pays (10 maximum).
2. **Résumé** : quelques lignes pour raconter le voyage (facultatif).
3. **Thèmes** : jusqu'à 5 thèmes, avec une recherche et des catégories. Vous pouvez passer l'étape.
4. **Photos** : jusqu'à **500 photos par album** (**1 000** avec l'offre [Premium](/premium)), sans limite de taille (seul compte votre espace de stockage de 10 Go). Vous pouvez aussi créer l'album d'abord et **envoyer les photos depuis votre téléphone** par QR code.
5. **Visibilité** : public, abonnés ou privé.

Les photos sont classées par date de prise de vue et placées sur la carte grâce à leur position GPS.`,
        images: [{ from: 'tutorial_albums', section: "Création d'un album" }]
      },
      {
        slug: 'retoucher-photo-video',
        title: 'Retoucher une photo ou une vidéo',
        summary: 'Recadrer, régler la lumière, filtres ; découper une vidéo, couper le son.',
        icon: 'mdiMovieEditOutline',
        content: `Ouvrez une de vos photos ou vidéos, puis **Retoucher la photo** / **Retoucher la vidéo** dans ses actions.

- **Recadrer** : formats (carré, 4:5, 16:9…), pivoter, miroir, redresser.
- **Réglages** : exposition, luminosité, contraste, hautes lumières, ombres, saturation, température…
- **Filtres** : Vif, Chaud, Noir & blanc, Vintage… avec leur intensité.

Pour une **vidéo**, deux outils en plus :

- **Découper** : choisissez le début et la fin du passage à garder.
- **Son** : coupez le son de la vidéo, pour tout le monde.

Les réglages s'appliquent à toute la vidéo ; le bouton de lecture permet de la regarder avant d'enregistrer. À l'enregistrement, la vidéo est recalculée sur votre appareil (cela peut prendre un moment pour une longue vidéo).

Rien n'est perdu : l'**original** est conservé. Vous pouvez rouvrir l'éditeur pour changer vos retouches, ou choisir **Rétablir l'original** dans son menu.`
      },
      {
        slug: 'position-gps',
        title: 'Garder la position GPS de ses photos',
        summary: 'Pour que vos photos apparaissent bien sur la carte.',
        icon: 'mdiCrosshairsGps',
        content: `Une photo n'apparaît sur la carte que si elle contient sa **position GPS**. Selon la façon dont vous choisissez vos photos, le téléphone peut la retirer.

## Sur Android

Choisissez les photos depuis **Fichiers** (ou « Parcourir ») plutôt que depuis la galerie Google Photos, qui peut supprimer la position.

## Sur iPhone

Dans la fenêtre de choix des photos, appuyez sur **Options** en haut et activez **Position** avant de valider.

## Vérifier

Ouvrez une photo dans l'album : si elle a une position, une mini-carte s'affiche dans ses informations.`
      },
      {
        slug: 'envoyer-depuis-telephone',
        title: 'Envoyer ses photos depuis son téléphone',
        summary: 'Un QR code pour ajouter photos et vidéos sans se connecter sur le téléphone.',
        icon: 'mdiQrcodeScan',
        content: `Vous êtes sur PC mais vos photos sont sur votre téléphone ?

1. Dans l'album, ouvrez **Ajouter des photos**, puis **Vos photos sont sur votre téléphone ?**
2. **Scannez le QR code** avec l'appareil photo du téléphone.
3. Sur le téléphone, choisissez vos **photos et vidéos** et appuyez sur **Envoyer**.

Pas besoin de vous connecter sur le téléphone. Le lien est valable **30 minutes** et ne permet que d'ajouter des photos et vidéos à cet album. Elles apparaissent sur le PC au fur et à mesure.

Les **vidéos** sont préparées sur le téléphone avant l'envoi (720p) : **1 minute** maximum (**3 minutes** avec [Premium](/premium)). Les mêmes limites que depuis l'album s'appliquent : 500 photos et vidéos par album (1 000 avec Premium) et votre espace de stockage.

C'est aussi proposé à la fin de la création d'un album.`
      },
      {
        slug: 'visibilite-album',
        title: 'Public, abonnés ou privé',
        summary: 'Qui peut voir vos albums et vos photos.',
        icon: 'mdiEyeOutline',
        content: `## La visibilité d'un album

Chaque album a une visibilité, choisie à la création et modifiable ensuite (**Modifier les infos de l'album**) :

- **Public** (vert) : tout le monde, même sans compte (par exemple avec un lien partagé).
- **Abonnés** (orange) : seulement les personnes qui vous suivent.
- **Privé** (rouge) : uniquement vous.

## La visibilité de chaque photo

Dans un même album, chaque photo a **sa propre visibilité**. Par exemple, pour un voyage entre amis : les paysages en **public** pour que tout le monde les voie, les photos où l'on voit vos amis en **abonnés**, et celles qui ne regardent que vous en **privé**. Un seul album suffit, plus besoin d'en faire trois.

- **Public** (vert) : tous ceux qui voient l'album.
- **Abonnés** (orange) : vos abonnés.
- **Privé** (rouge) : uniquement vous.

Dans un **album partagé**, c'est différent : voir plus bas.

## L'album décide des choix possibles

Une photo ne peut jamais être plus ouverte que son album :

- album **public** : chaque photo peut être publique, abonnés ou privée ;
- album **abonnés** : chaque photo est abonnés ou privée (pas de public) ;
- album **privé** : toutes ses photos sont privées, et on ne peut pas changer leur visibilité.

Une nouvelle photo (ajoutée depuis l'album ou par QR code) prend la **visibilité de son album** : publique dans un album public, abonnés dans un album abonnés, privée dans un album privé. Une photo déplacée ou copiée vers un autre album garde sa visibilité si l'album d'arrivée le permet, sinon elle prend la sienne.

## Changer la visibilité d'un album

- **Vers privé** : toutes ses photos passent en **privé**.
- **De public vers abonnés** : ses photos publiques passent en **abonnés** ; celles déjà en abonnés ou en privé ne changent pas.
- **Vers plus ouvert** (privé vers abonnés ou public, abonnés vers public) : rien ne s'ouvre sans votre accord. Avant d'enregistrer, une question vous propose de rendre aussi les photos concernées publiques (ou visibles par vos abonnés), ou de garder leur visibilité. Les photos qui ne s'ouvrent pas peuvent l'être ensuite une par une.

## Changer la visibilité d'une photo

- **Une photo** : ouvrez-la, puis **Visibilité** (dans le menu **Plus** de la barre d'actions, sur PC comme sur mobile). Vous pouvez aussi toucher le **chip coloré** (Public, Abonnés ou Privé) affiché dans les détails de la photo, au-dessus de la date : sur PC à côté de la photo, sur mobile en faisant glisser les détails vers le haut.
- **Plusieurs photos** : sélectionnez-les dans l'album (case ronde sur PC, appui long sur mobile), puis le bouton **œil** de la barre de sélection.

Choisissez **Public**, **Abonnés** ou **Privé** : le choix est **enregistré dès le clic**. Le choix sélectionné prend sa couleur (vert, orange ou rouge), et les choix que l'album n'autorise pas sont grisés. La croix referme sans rien changer.

Dans la grille de l'album, une **pastille** en haut à droite des vignettes (personnes pour abonnés, cadenas pour privé) signale vos photos restreintes. Vous seul la voyez.

## Ce que voient les autres

Une photo que quelqu'un n'a pas le droit de voir n'apparaît **nulle part** pour lui, et rien n'indique qu'elle existe :

- ni dans l'album, ni dans le nombre de photos ;
- ni sur la carte ou le globe de votre profil, ni dans vos statistiques ;
- ni dans le fil, ni dans les photos liées à une adresse ;
- impossible de l'aimer, de la commenter ou de la télécharger.

Si la **couverture** de l'album est une photo restreinte, les autres voient à la place la première photo qu'ils ont le droit de voir.

## Bon à savoir

- Seules les photos **publiques** d'albums **publics** peuvent être **à la une** sur votre profil. Passer une photo (ou son album) en abonnés ou privé la retire de votre vitrine, et repasser en public ne l'y remet pas.
- Le **Défi du jour**, la recherche par thème et la carte de la communauté ne prennent que les photos **publiques** d'albums **publics**.

## Album partagé

Comme un album partagé Google Photos : **tous ceux qui voient l'album voient toutes ses photos**.

- L'album est **public** ou **abonnés** (jamais privé). En abonnés, il est visible par vos abonnés et ceux de chaque membre.
- Toutes ses photos sont visibles par ceux qui voient l'album, quel que soit leur auteur, et leur visibilité **ne se change pas** (pas de chip ni de bouton œil).
- Au moment d'inviter, si l'album contient des photos en abonnés ou privées, un message prévient : dès qu'un membre accepte, elles deviennent visibles par tous ceux qui voient l'album.
- Si l'album n'est plus partagé (plus aucun membre), ses photos restent ainsi, et vous pouvez de nouveau régler leur visibilité une par une.`,
        images: [{ from: 'tutorial_albums', section: "Statut de l'album" }]
      },
      {
        slug: 'modifier-un-album',
        title: 'Modifier un album',
        summary: 'Infos, couverture, tranche personnalisée.',
        icon: 'mdiPencilOutline',
        content: `## Les actions de l'album

- **Sur PC** : la **barre d'actions** verticale à droite des photos, toujours visible, regroupe toutes les actions : trier, **Modifier**, **Ajouter**, membres, dupliquer, notes, supprimer (libellé complet au survol).
- **Sur mobile** : le **bouton réglages** (roue dentée, en bas à droite).

**Modifier les infos de l'album** : titre, dates, pays, lieux, résumé, thèmes, visibilité, et autorisation des likes et commentaires.

Depuis la liste de vos albums, la roue dentée d'une carte (au survol sur PC, en touchant la carte sur mobile) propose aussi : modifier, dupliquer, partager, télécharger, supprimer.

## Couverture

Dans l'en-tête de l'album, choisissez la photo de couverture parmi les photos de l'album.

## Tranche

Sur la liste de vos albums, le petit bouton palette sur la tranche permet de choisir sa **couleur** et son **motif**.`,
        images: [
          { from: 'tutorial_album', section: "Changer la photo de couverture de l'album" },
          { from: 'tutorial_albums', section: "Personnaliser l'apparence de l'album" }
        ]
      },
      {
        slug: 'gerer-les-photos',
        title: 'Trier, sélectionner, réorganiser, supprimer des photos',
        summary: 'Ordre des photos de l’album, et gérer plusieurs photos d’un coup.',
        icon: 'mdiCheckboxMultipleMarkedOutline',
        content: `## Sélectionner plusieurs photos

- **Sur PC** : survolez une photo et cliquez sur la **case ronde** en haut à gauche.
- **Sur mobile** : faites un **appui long** sur une photo.

En mode sélection, chaque clic coche ou décoche une photo. La barre du haut permet de tout sélectionner, de **déplacer / copier** vers un autre album, de changer la **visibilité** (bouton œil : public, abonnés ou privé) ou de **supprimer** la sélection.

## Trier les photos

Dans **votre** album, le bouton de tri (**Trier** dans la barre d'actions à droite sur PC, au-dessus des photos sur mobile) propose :

- **Plus anciennes d'abord** (par défaut) ;
- **Plus récentes d'abord** ;
- **Ordre personnalisé** : l'ordre que vous avez choisi.

Les dates suivent la date et l'heure de prise de vue. Le tri choisi s'applique à **tous les visiteurs** de l'album : eux voient les photos dans cet ordre, sans pouvoir le changer. Dans un album partagé, c'est le créateur qui le choisit.

## Réorganiser

En **Ordre personnalisé**, le bouton **Réorganiser les photos** apparaît à côté du tri : glissez-déposez les photos puis validez l'ordre.

## Modifier une photo

Ouvrez la photo : sa barre d'actions permet de la modifier (titre, date, position), de la retoucher, de la déplacer ou de la supprimer. Le bouton **Plus** regroupe le reste : tags, **visibilité** (public, abonnés ou privé), photo de profil ou de couverture, vitrine, partage et téléchargement.`,
        images: [
          { from: 'tutorial_album', section: 'Ajouter ou supprimer une photo' },
          { from: 'tutorial_album', section: 'Modifier une photo' }
        ]
      },
      {
        slug: 'deplacer-copier',
        title: 'Déplacer ou copier des photos',
        summary: 'Ranger vos photos dans un autre de vos albums.',
        icon: 'mdiFolderMoveOutline',
        content: `Sélectionnez une ou plusieurs photos (ou ouvrez une photo), puis **Déplacer / copier**.

Choisissez **Déplacer** ou **Copier**, puis l'album de destination parmi vos albums (du plus récent au plus ancien, avec leur visibilité).

- **Déplacer** : la photo change d'album avec ses likes et commentaires. Si c'était la couverture, une autre photo la remplace.
- **Copier** : une copie est ajoutée à l'autre album. Elle compte dans votre espace de stockage et repart sans likes ni commentaires.

La photo garde sa visibilité (public, abonnés ou privé) si l'album d'arrivée le permet, sinon elle prend celle de l'album. Une photo déplacée vers un album qui n'est pas public quitte votre vitrine. Dans un album partagé, vous ne pouvez déplacer que vos propres photos.`
      },
      {
        slug: 'dupliquer-album',
        title: 'Dupliquer un album',
        summary: 'Créer une copie complète d’un de vos albums.',
        icon: 'mdiContentDuplicate',
        content: `Barre d'actions de l'album (PC) ou bouton réglages (mobile) → **Dupliquer l'album**, puis choisissez le nom de la copie (par défaut « Titre - copie »).

La copie reprend les infos, les notes, les thèmes, la tranche et **toutes les photos** (avec la même couverture). Elle ne reprend ni les likes, ni les commentaires, ni les photos à la une.

Les photos copiées comptent dans votre espace de stockage. Un album partagé ne peut pas être dupliqué.`
      },
      {
        slug: 'notes-du-jour',
        title: 'Les notes jour par jour',
        summary: 'Raconter votre voyage et y lier vos adresses.',
        icon: 'mdiNoteTextOutline',
        content: `L'onglet **Notes** de l'album présente le voyage **jour par jour**, avec les photos de chaque jour.

- Pour commencer : **Ajouter des notes** (barre d'actions à droite sur PC, bouton réglages sur mobile). L'onglet **Notes** apparaît et s'ouvre.
- Chaque jour s'écrit et se modifie directement dans l'onglet : **Ajouter une note** / **Modifier** (ou cliquez sur la note).
- Vous pouvez **lier des adresses** à chaque jour : elles apparaissent sous la note et s'ouvrent d'un clic.

## Quels jours ?

- Album d'**un mois ou moins** : tous les jours, du premier au dernier, même sans photo.
- Album de **plus d'un mois** : seulement les **jours où il y a au moins une photo**. Par exemple, un album sur 3 ans avec 30 photos prises sur 12 jours différents propose 12 jours de notes. Chaque jour est alors affiché par sa date. Ajouter des photos d'un nouveau jour ouvre ce jour aux notes.

Dans un **album partagé**, chaque membre écrit sa propre note du jour, affichée avec son nom et sa photo.`,
        images: [{ from: 'tutorial_album', section: 'Ajouter des notes' }]
      },
      {
        slug: 'telecharger-album',
        title: 'Télécharger un album',
        summary: "Récupérer toutes les photos en qualité d'origine, dans un fichier ZIP.",
        icon: 'mdiDownloadOutline',
        content: `Dans l'en-tête de l'album, le bouton **Télécharger** réunit les photos dans un fichier **ZIP**, en **qualité d'origine** : chaque photo telle que vous l'avez envoyée, ou sa version retouchée en pleine qualité.

- Les photos sont récupérées par votre navigateur : **restez sur la page** jusqu'à la fin.
- Sur **Chrome ou Edge, sur ordinateur**, vous choisissez où enregistrer l'album, qui arrive en un seul fichier. Ailleurs (téléphone, Safari, Firefox), un gros album arrive en **plusieurs ZIP** de 300 Mo au plus.
- Les photos envoyées **avant la conservation des originaux** n'ont pas d'original et ne sont pas incluses : renvoyez-les dans l'album pour pouvoir les télécharger.

Une photo seule se télécharge aussi en qualité d'origine, depuis le bouton **Partager** de la photo.

Le téléchargement d'un album est réservé au créateur de l'album et aux membres d'un album partagé.`
      },
      {
        slug: 'partager-album',
        title: 'Partager un album',
        summary: 'Envoyer le lien d’un album ou d’une photo.',
        icon: 'mdiShareVariantOutline',
        content: `Dans l'en-tête de l'album, **Partager** permet d'**envoyer le lien** (messagerie, mail, réseaux) ou de le **copier**.

- Un album **public** s'ouvre même sans compte.
- Un album **abonnés** ou **privé** ne s'ouvre que pour les personnes autorisées.

Pour une photo : ouvrez-la puis **Partager** (envoi de la photo, lien ou téléchargement en qualité d'origine).

Pour construire un album **à plusieurs**, voir « Partager un album avec ses abonnés ».`
      },
      {
        slug: 'visionneuse',
        title: 'La visionneuse de photos',
        summary: 'Zoomer, passer d’une photo à l’autre, voir les infos.',
        icon: 'mdiMagnifyPlusOutline',
        content: `## Sur PC

- **Molette** : zoom centré sur la souris (jusqu'à ×4).
- **Double-clic** : zoom sur le point cliqué, puis retour à la normale.
- **Glisser** : déplacer l'image zoomée.
- Flèches du clavier ou boutons : photo précédente / suivante.

## Sur mobile

- **Pincer** pour zoomer, **double-tap** pour zoomer / dézoomer.
- **Glisser** à gauche ou à droite pour changer de photo.
- La barre du bas regroupe les actions, et les informations s'ouvrent en feuille.

Le panneau d'informations montre la date, l'appareil, le lieu sur une mini-carte, les tags, les likes et les commentaires.`,
        images: [{ from: 'tutorial_album', section: 'Affichage de la page' }]
      }
    ]
  },
  {
    title: 'Albums partagés',
    icon: 'mdiAccountGroupOutline',
    topics: [
      {
        slug: 'partager-avec-abonnes',
        title: 'Partager un album avec ses abonnés',
        summary: 'Construire un album à plusieurs.',
        icon: 'mdiAccountMultiplePlusOutline',
        content: `Un album partagé rassemble les photos de plusieurs personnes au même endroit et sur la même carte.

1. Dans votre album, **Membres** dans la barre d'actions (PC) ou bouton réglages (mobile) → **Partager avec des membres**.
2. Invitez **jusqu'à 10 personnes parmi vos abonnés**.
3. Elles reçoivent une notification et peuvent accepter ou refuser.

L'album devient **partagé** dès que la première personne accepte. Il doit être **public ou abonnés** (jamais privé), et **toutes ses photos** sont alors visibles par ceux qui voient l'album (leur visibilité ne se règle plus photo par photo). Si l'album contient des photos en abonnés ou privées, vous êtes prévenu au moment d'inviter.

Comme tout album, un album partagé peut contenir **500 photos** (**1 000** si son créateur est [Premium](/premium) : c'est son offre qui compte pour tous les membres). Chacun ajoute ses photos, qui sont **stockées dans son propre espace**.`
      },
      {
        slug: 'rejoindre-album-partage',
        title: 'Rejoindre un album partagé',
        summary: 'Répondre à une invitation.',
        icon: 'mdiAccountCheckOutline',
        content: `Quand quelqu'un vous invite, vous recevez une **notification**.

- Répondez directement depuis la notification (**Accepter** / **Refuser**),
- ou ouvrez l'album : un bandeau en bas de l'écran vous propose d'accepter ou de refuser.

Une fois membre, vous pouvez ajouter vos photos (**Ajouter** dans la barre d'actions sur PC, bouton réglages sur mobile, ou par QR code depuis votre téléphone) et écrire vos notes du jour. L'album apparaît aussi dans la liste de vos albums.`
      },
      {
        slug: 'droits-album-partage',
        title: 'Qui peut faire quoi',
        summary: 'Les droits du créateur et des membres.',
        icon: 'mdiShieldAccountOutline',
        content: `## Chaque membre

- ajoute, modifie, tague, déplace et supprime **ses** photos ;
- écrit et modifie **sa** note de chaque jour ;
- peut télécharger l'album et le quitter.

## Le créateur, en plus

- modifie les infos, la couverture, le tri et l'ordre des photos ;
- invite et retire des membres ;
- peut retirer les photos et notes des autres ;
- est le seul à pouvoir **supprimer l'album**.

Sur chaque photo, l'avatar de son auteur est affiché, et un filtre au-dessus de la grille permet de voir les photos d'un membre en particulier. « Abonnés » concerne les abonnés du créateur **et** ceux des membres.

Toutes les photos de l'album sont visibles par tous ceux qui voient l'album (pas de visibilité photo par photo dans un album partagé).`
      },
      {
        slug: 'quitter-album-partage',
        title: 'Quitter un album ou retirer un membre',
        summary: 'Ce qui arrive aux photos.',
        icon: 'mdiAccountRemoveOutline',
        content: `Ouvrez **Membres de l'album** : bandeau « Album partagé », **Membres** dans la barre d'actions (PC) ou bouton réglages (mobile).

- **Quitter l'album** (membre) : vos photos et vos notes de cet album sont **supprimées**.
- **Retirer un membre** (créateur) : ses photos et ses notes de cet album sont supprimées, et il est prévenu.
- **Supprimer l'album** (créateur) : toutes les photos, y compris celles des membres, sont supprimées. Les membres sont prévenus.

Pensez à récupérer vos photos avant (Télécharger, ou Déplacer / copier vers un de vos albums).`
      }
    ]
  },
  {
    title: 'Photos',
    icon: 'mdiImageMultipleOutline',
    topics: [
      {
        slug: 'photos-a-la-une',
        title: 'Les photos à la une',
        summary: 'Votre vitrine de 24 photos sur votre profil (48 en Premium).',
        icon: 'mdiStarOutline',
        content: `Les photos à la une forment la **vitrine** de votre profil et apparaissent dans le fil Explorer.

- Ouvrez une photo puis **Afficher sur mon profil**. Au moins **un tag** est demandé.
- **50 photos maximum**.
- Seules les photos d'albums **publics** peuvent être à la une.
- Sur votre profil, vous pouvez **réordonner** la vitrine et retirer une photo.

Une photo de la vitrine ouvre son album d'un clic.`,
        images: [
          { from: 'tutorial_mainPictures', section: 'Ajouter une photo aux photos à la une' },
          { from: 'tutorial_mainPictures', section: 'Retirer une photo des photos à la une' },
          { from: 'tutorial_mainPictures', section: "Ordre d'affichage des photos" }
        ]
      },
      {
        slug: 'tags-et-themes',
        title: 'Tags et recherche par thème',
        summary: 'Retrouver des photos par sujet.',
        icon: 'mdiTagOutline',
        content: `## Tags des photos

Ouvrez une photo puis **Ajouter des tags** : des mots libres (mer, coucher de soleil, ville…). **10 tags maximum par photo**, 30 caractères chacun. Seule une virgule sépare deux tags.

## Thèmes des albums

Chaque album peut avoir jusqu'à **5 thèmes** choisis dans une liste (plage, montagne, architecture…). Ils s'affichent en icônes sur la carte de l'album.

## Recherche par thème

Dans **Explorer → Rechercher par thème**, tapez un mot pour retrouver les photos de la communauté qui portent ce tag.`
      },
      {
        slug: 'reconnaissance-personnes',
        title: 'Retrouver les personnes sur ses photos',
        summary: 'Nommer les visages de vos photos et retrouver toutes les photos d’une personne.',
        icon: 'mdiFaceRecognition',
        content: `Comme la galerie de votre téléphone, Photo Map peut repérer les **visages** de vos photos. Vous leur donnez un nom une fois, l'appli reconnaît ensuite la personne sur vos autres photos, et vous retrouvez toutes ses photos d'une simple recherche.

## Activer la fonction

Elle est **désactivée par défaut**. Pour l'activer :

- en haut de **Mes photos**, dans l'encart « Retrouve tes proches sur tes photos », touchez **Activer** ;
- ou dans **Paramètres → Paramètres du compte → Confidentialité**, allumez **Reconnaissance des personnes** (pratique si vous aviez choisi « Plus tard »).

Vos photos sont alors analysées **directement dans votre navigateur**, en arrière-plan, une seule fois chacune. Sur ordinateur, toute votre photothèque est analysée d'elle-même ; sur téléphone, touchez **Analyser** dans Mes photos (plus rapide depuis un ordinateur). Les photos que vous ajoutez ensuite sont analysées juste après leur envoi.

## Nommer une personne

Ouvrez une de vos photos : les visages trouvés apparaissent **sous la photo** (sur téléphone, en haut des détails, en faisant glisser la photo vers le haut).

- **Qui est-ce ?** : touchez le visage, puis choisissez une personne déjà enregistrée ou écrivez un nouveau nom.
- **Guillaume ?** : l'appli pense reconnaître quelqu'un. Touchez **✓** pour confirmer, **✗** si ce n'est pas lui (il ne sera plus proposé pour ce visage).
- Un visage déjà nommé : touchez-le pour **changer de personne**, **retirer le nom** ou **ignorer** le visage.

Plus vous confirmez de visages d'une personne, mieux l'appli la reconnaît : à chaque confirmation, vos autres photos sont comparées à nouveau, et les visages très ressemblants sont attribués directement.

## Rechercher les photos d'une personne

Dans **Mes photos**, tapez son nom dans **Rechercher une personne**, ou touchez son rond dans la rangée des personnes. Seules ses photos restent affichées ; vous pouvez combiner avec un tag. Touchez à nouveau son rond pour revoir toutes vos photos.

## La page Personnes

Depuis **Mes photos → Personnes** (ou **Paramètres du compte → Gérer mes personnes**) :

- **les propositions à confirmer**, groupées par personne, avec **Tout confirmer** ;
- **Qui est-ce ?** : sélectionnez plusieurs visages d'une même personne, puis **Nommer** (ou **Ignorer**) ;
- **Mes personnes** : touchez une personne pour voir ses photos ; le menu **⋮** permet de la **renommer** (si le nom existe déjà, les deux sont fusionnées), de **revoir ses visages** (touchez un visage qui n'est pas elle pour le retirer) ou de la **supprimer** (ses visages redeviennent « Qui est-ce ? »).

Une personne qui n'apparaît plus sur aucune photo (photo ou album supprimé) est supprimée automatiquement.

## Confidentialité

- Les visages, les noms et les recherches sont **visibles par vous seul** : jamais dans vos albums partagés, sur votre profil, dans le fil ou chez vos abonnés.
- Seules **vos propres photos** sont analysées, jamais celles des autres membres d'un album partagé.
- L'analyse se fait dans votre navigateur : vos photos ne sont envoyées à **aucun service extérieur**.
- **Désactiver** la fonction (Paramètres du compte ou page Personnes) **efface tout** : visages, personnes et analyses. Vos photos ne sont pas touchées. Supprimer votre compte efface aussi ces données.

## Bon à savoir

Les visages de profil, flous, très petits ou cachés par des lunettes de soleil sont moins bien reconnus, tout comme les enfants qui grandissent : confirmez quelques visages de plus pour aider l'appli.`
      },
      {
        slug: 'globe',
        title: 'Le globe de mes photos',
        summary: 'Toutes vos photos géolocalisées sur un globe.',
        icon: 'mdiEarth',
        content: `Le **globe** affiche toutes vos photos géolocalisées, tous albums confondus.

- **Sur PC** : faites tourner le globe en glissant, zoomez avec la molette.
- **Sur mobile** : glissez avec un doigt, pincez pour zoomer.

Cliquez sur une photo pour l'ouvrir, puis accédez à son album. Le globe d'un autre utilisateur ne montre que les photos que vous avez le droit de voir.

Dans **Explorer → Photos de la communauté**, un globe rassemble les photos publiques de tout le monde.`,
        images: [
          { from: 'tutorial_globe', section: 'Contrôles sur PC pour le globe' },
          { from: 'tutorial_globe', section: 'Consulter un album depuis le globe' }
        ]
      }
    ]
  },
  {
    title: 'Adresses',
    icon: 'mdiMapMarkerOutline',
    topics: [
      {
        slug: 'ajouter-adresse',
        title: 'Ajouter une adresse',
        summary: 'Garder vos restaurants, bars et lieux préférés.',
        icon: 'mdiMapMarkerPlusOutline',
        content: `Dans **Mes adresses**, utilisez le bouton **+** pour ajouter un lieu : recherchez-le, précisez son type, ajoutez une note, des photos et sa visibilité.

Vos adresses s'affichent sur une carte et dans une liste filtrable. Ouvrez une adresse pour la **modifier** ou la **supprimer**.

Les adresses peuvent aussi être **liées aux notes** de vos albums, jour par jour.`,
        images: [
          { from: 'tutorial_adresses', section: 'Ajouter une adresse' },
          { from: 'tutorial_adresses', section: 'Modifier une adresse' }
        ]
      },
      {
        slug: 'meilleures-adresses',
        title: 'Mes meilleures adresses',
        summary: 'Vos 6 adresses préférées sur votre profil.',
        icon: 'mdiHeartOutline',
        content: `Votre profil met en avant jusqu'à **6 meilleures adresses**.

Ajoutez-en depuis votre profil (emplacement vide **+**) ou depuis une adresse. Pour en retirer une, utilisez la croix sur sa vignette.`,
        images: [{ from: 'tutorial_adresses', section: 'Ajouter une adresse à vos tops adresses' }]
      },
      {
        slug: 'listes-communaute',
        title: 'Les listes d’adresses de la communauté',
        summary: 'Des listes thématiques construites ensemble.',
        icon: 'mdiFormatListBulleted',
        content: `Dans **Explorer → Adresses de la communauté**, retrouvez des listes thématiques (les meilleurs ramens de Paris, les rooftops de Lisbonne…).

Tout le monde peut **créer une liste** et **y ajouter des adresses**. Chaque adresse ajoutée dans une liste compte pour le badge **Contributeur** (voir « Les badges »).`
      },
      {
        slug: 'adresse-autre-utilisateur',
        title: 'Reprendre l’adresse d’un autre utilisateur',
        summary: 'Ajouter à vos adresses un lieu repéré chez quelqu’un.',
        icon: 'mdiMapMarkerRightOutline',
        content: `En consultant les adresses d'un autre utilisateur (ou d'une liste de la communauté), ouvrez une adresse puis ajoutez-la **à vos adresses** : elle est copiée chez vous, vous pouvez ensuite la modifier.`,
        images: [{ from: 'tutorial_adresses', section: "Ajouter une adresse d'un autre utilisateur" }]
      }
    ]
  },
  {
    title: 'Explorer et communauté',
    icon: 'mdiCompassRose',
    topics: [
      {
        slug: 'fil-actualite',
        title: 'Le fil d’actualité',
        summary: 'Les nouveautés des photographes que vous suivez et de la communauté.',
        icon: 'mdiNewspaperVariantOutline',
        content: `Le **fil d'actualité** (Explorer) montre les nouveaux **albums** et les nouvelles **photos à la une**, des personnes que vous suivez et de la communauté.

- Likez, commentez, ouvrez l'album d'un clic.
- Vous pouvez **masquer du fil** une de vos photos ou un de vos albums sans les supprimer.

Un album privé ou réservé aux abonnés n'apparaît qu'aux personnes autorisées.`
      },
      {
        slug: 'suivre-photographes',
        title: 'Trouver des photographes et les suivre',
        summary: 'Découvrir des profils et suivre leurs voyages.',
        icon: 'mdiAccountSearchOutline',
        content: `Dans **Explorer → Utilisateurs**, parcourez les profils : photo de couverture, centres d'intérêt, aperçu de leurs photos.

Sur un profil, **Suivre** vous abonne : vous voyez ses nouveautés dans votre fil et ses albums « abonnés ». Retrouvez vos abonnés et abonnements dans les paramètres (**Mon réseau**).`
      },
      {
        slug: 'compte-prive',
        title: 'Compte privé et demandes d’abonnement',
        summary: 'Choisir qui peut vous suivre.',
        icon: 'mdiLockOutline',
        content: `Avec un **compte privé** (Paramètres → Paramètres du compte → Confidentialité), chaque demande d'abonnement doit être **approuvée** par vous. Elles arrivent dans vos notifications avec **Accepter** / **Refuser**.

Vous pouvez aussi retirer un abonné depuis **Mes abonnés**. La visibilité de chaque album (public, abonnés, privé) reste réglable séparément.`,
        images: [{ from: 'tutorial_home', section: 'Profil public / privé' }]
      },
      {
        slug: 'likes-commentaires',
        title: 'Likes et commentaires',
        summary: 'Réagir aux albums et aux photos, ou désactiver les réactions.',
        icon: 'mdiCommentOutline',
        content: `Likez et commentez les **albums** et les **photos** que vous pouvez voir. L'auteur est prévenu par une notification.

Sur vos propres albums, vous pouvez supprimer les commentaires des autres. Dans **Modifier les infos de l'album**, vous pouvez aussi **désactiver les likes et/ou les commentaires** de l'album et de toutes ses photos (les commentaires existants sont masqués, pas supprimés).`
      },
      {
        slug: 'notifications',
        title: 'Les notifications',
        summary: 'Abonnements, likes, commentaires, invitations, défi.',
        icon: 'mdiBellOutline',
        content: `La cloche regroupe vos notifications : nouveaux abonnés et demandes, likes, commentaires, nouveaux albums des personnes suivies, invitations à des albums partagés, photo tirée pour le défi…

Un clic ouvre le contenu concerné. **Tout lire** marque tout comme lu, **Tout supprimer** vide la liste (deux clics pour confirmer). Vous pouvez aussi choisir, profil par profil, d'être prévenu de leurs nouveaux albums ou adresses.`
      }
    ]
  },
  {
    title: 'Défi du jour',
    icon: 'mdiMapMarkerQuestionOutline',
    topics: [
      {
        slug: 'comment-marche-le-defi',
        title: 'Comment marche le défi',
        summary: '5 photos, 3 étapes, jusqu’à 5 000 points par jour.',
        icon: 'mdiTargetVariant',
        content: `Chaque jour, un nouveau défi avec **5 photos géolocalisées publiques** de la communauté, les mêmes pour tout le monde.

Pour chaque photo, devinez où elle a été prise en **3 étapes** :

1. **Le continent** : 100 points.
2. **Le pays** : 300 points (100 pour un pays voisin).
3. **Le lieu exact** sur la carte : jusqu'à 600 points, puis de moins en moins vite en s'éloignant : environ 525 points à 100 km, 400 à 300 km, 160 à 1 000 km.

Soit **1 000 points par photo** et **5 000 par jour**. La bonne réponse s'affiche après chaque étape. Au début de chaque photo, elle s'affiche en grand quelques secondes, puis reste en vignette : touchez-la pour la revoir en grand.`
      },
      {
        slug: 'calendrier-classement',
        title: 'Calendrier et classement',
        summary: 'Rejouer les jours passés et se comparer.',
        icon: 'mdiPodium',
        content: `La page **Défi** affiche le calendrier du mois :

- un jour joué montre votre score ;
- les jours passés **du mois en cours** restent jouables ;
- une partie commencée peut être quittée et reprise.

Une seule partie par jour. Après chaque partie, l'onglet **Classement** compare votre score aux autres joueurs, et un **classement du mois** cumule les points.`
      },
      {
        slug: 'mes-photos-dans-le-defi',
        title: 'Mes photos dans le défi',
        summary: 'Tirage, retrait et désactivation.',
        icon: 'mdiImageMarkerOutline',
        content: `Les photos du défi sont tirées parmi les **photos publiques et géolocalisées des albums publics**. Si l'une des vôtres est tirée, vous recevez une notification.

- Si vous supprimez la photo ou l'album, ou passez la photo ou l'album en abonnés / privé, elle reste dans le défi **jusqu'à minuit** (pour que la partie du jour reste la même pour tous), puis elle en est retirée.
- Pour ne plus jamais être tiré : Paramètres → Paramètres du compte → **Ne pas utiliser mes photos dans le défi**.`
      },
      {
        slug: 'succes-du-defi',
        title: 'Les succès du défi',
        summary: 'Score parfait, série de 7 jours, moins d’1 km.',
        icon: 'mdiTrophyOutline',
        content: `Le défi débloque des **succès**, visibles sur votre profil :

- **Score parfait** sur une partie ;
- **Série de 7 jours** joués d'affilée ;
- un lieu trouvé à **moins d'1 km**.

Une **notification** vous prévient dès que vous en débloquez un.`
      }
    ]
  },
  {
    title: 'Profil et badges',
    icon: 'mdiAccountCircleOutline',
    topics: [
      {
        slug: 'badges',
        title: 'Les badges',
        summary: '4 familles de badges, bronze, argent et or.',
        icon: 'mdiMedalOutline',
        content: `Les badges récompensent votre activité. Chaque famille a 3 niveaux :

| Famille | Bronze | Argent | Or |
|---|---|---|---|
| **Adresses** | Explorateur (10) | Pro des adresses (50) | Cartographe (500) |
| **Albums** | Premier voyage (1) | Globe-trotteur (10) | Légende du carnet (100) |
| **Photos géolocalisées** | Photographe géolocalisé (20) | Traceur de route (100) | Cartographe photo (1 000) |
| **Listes de la communauté** (adresses ajoutées) | Contributeur (5) | Curateur (25) | Pilier de la communauté (75) |

Retrouvez votre progression dans Paramètres → **Badges**. Les badges débloqués s'affichent sur votre profil.

Chaque nouveau badge (et chaque nouveau palier) vous est annoncé par une **notification** ; la toucher ouvre la page Badges.`
      },
      {
        slug: 'personnaliser-profil',
        title: 'Personnaliser son profil',
        summary: 'Photo, couverture, nom, bio et centres d’intérêt.',
        icon: 'mdiAccountEditOutline',
        content: `- **Photo de profil** : touchez votre avatar sur votre profil pour la changer ou la supprimer.
- **Couverture** : bouton sur la photo de couverture.

Pour une nouvelle photo de profil ou couverture, choisissez **Depuis mon appareil** ou **Choisir dans mes albums** (un album, puis une de ses photos), puis recadrez-la.
- **Nom affiché, bio, centres d'intérêt** : Paramètres → **Modifier mon profil**. Une barre **Enregistrer** apparaît en bas dès que vous modifiez quelque chose.

Votre profil présente aussi vos derniers albums, vos photos à la une et vos meilleures adresses.`,
        images: [
          { from: 'tutorial_home', section: "Modifier ses centres d'intérêt" },
          { from: 'tutorial_home', section: 'Modifier sa bio' }
        ]
      },
      {
        slug: 'statistiques',
        title: 'Mes statistiques',
        summary: 'Pays visités, photos, appareils…',
        icon: 'mdiChartBar',
        content: `La page **Statistiques** de votre profil résume votre activité : pays et villes les plus photographiés, nombre de photos et d'albums, types de photos, appareils utilisés…`
      }
    ]
  },
  TRIP_PLANS_HELP_CATEGORY,
  PREMIUM_HELP_CATEGORY,
  {
    title: 'Compte',
    icon: 'mdiCogOutline',
    topics: [
      {
        slug: 'espace-stockage',
        title: 'Mon espace de stockage',
        summary: '10 Go pour vos photos (50 Go avec Premium).',
        icon: 'mdiDatabaseOutline',
        content: `Chaque compte dispose de **10 Go** pour ses photos (**50 Go** avec l'offre [Premium](/premium)). La jauge en bas des paramètres montre l'espace utilisé.

Ce qui compte : les photos de vos albums, les **copies** de photos (Copier, Dupliquer un album) et vos photos ajoutées dans des **albums partagés**. Supprimer des photos libère de la place.`
      },
      {
        slug: 'confidentialite',
        title: 'Confidentialité',
        summary: 'Compte privé, défi, visibilité des albums.',
        icon: 'mdiShieldLockOutline',
        content: `Dans Paramètres → **Paramètres du compte** :

- **Compte privé** : les demandes d'abonnement doivent être approuvées.
- **Ne pas utiliser mes photos dans le défi** : vos photos ne sont plus tirées pour le défi du jour.

La visibilité se règle aussi **album par album** (public, abonnés, privé).`
      },
      {
        slug: 'theme-sombre',
        title: 'Thème sombre',
        summary: 'Passer l’appli en mode sombre.',
        icon: 'mdiThemeLightDark',
        content: `Le thème clair / sombre se change dans les **paramètres** (mobile) ou depuis le menu **Réglages** (PC).`
      },
      {
        slug: 'supprimer-compte',
        title: 'Supprimer mon compte',
        summary: 'Effacer définitivement toutes vos données.',
        icon: 'mdiAccountRemoveOutline',
        content: `Paramètres → Paramètres du compte → **Zone de danger** → **Supprimer mon compte**, puis confirmez avec votre mot de passe.

Cela efface **définitivement** vos albums, photos (y compris celles ajoutées dans des albums partagés), adresses, likes, commentaires et abonnements. Vos photos sont aussi retirées du défi.`,
        images: [{ from: 'tutorial_home', section: 'Supprimer son compte' }]
      }
    ]
  }
]

// Captures d'une section ("## Titre") d'un ancien tutoriel.
const extractSectionImages = (markdown: string, section: string): string[] => {
  const parts = markdown.split(/^## /m)
  const match = parts.find((p) => p.split('\n')[0]?.trim() === section)
  return match ? (match.match(/!\[[^\]]*\]\([^)]+\)/g) ?? []) : []
}

// Catégories ajoutées après la mise en ligne du centre d'aide : insérées une seule fois (clé
// `settings`), même si un admin les supprime ensuite. Les sujets dont le slug existe déjà sont ignorés.
const HELP_ADDITIONS: { key: string; category: SeedCategory }[] = [{ key: 'help_seed_premium', category: PREMIUM_HELP_CATEGORY }]

const markAdditionsDone = async () => {
  for (const { key } of HELP_ADDITIONS) {
    await pool.query("INSERT INTO settings (key, value) VALUES ($1, 'done') ON CONFLICT (key) DO NOTHING", [key])
  }
}

export async function seedHelpAdditions(): Promise<void> {
  for (const { key, category } of HELP_ADDITIONS) {
    const { rows: done } = await pool.query('SELECT 1 FROM settings WHERE key = $1', [key])
    if (done.length) continue
    const { rows: existing } = await pool.query<{ slug: string }>('SELECT slug FROM help_topics WHERE slug = ANY($1)', [
      category.topics.map((t) => t.slug)
    ])
    const topics = category.topics.filter((t) => !existing.some((e) => e.slug === t.slug))
    if (topics.length) {
      // Placée avant la catégorie « Compte » si elle existe encore, sinon à la fin.
      const { rows: account } = await pool.query<{ position: number }>("SELECT position FROM help_categories WHERE title = 'Compte' LIMIT 1")
      let position: number
      if (account[0]) {
        position = account[0].position
        await pool.query('UPDATE help_categories SET position = position + 1 WHERE position >= $1', [position])
      } else {
        const { rows: max } = await pool.query<{ max: number | null }>('SELECT MAX(position) AS max FROM help_categories')
        position = (max[0]?.max ?? -1) + 1
      }
      const { rows: catRows } = await pool.query<{ id: number }>(
        'INSERT INTO help_categories (title, icon, position) VALUES ($1, $2, $3) RETURNING id',
        [category.title, category.icon, position]
      )
      for (const [topicIndex, topic] of topics.entries()) {
        await pool.query(
          `INSERT INTO help_topics (category_id, slug, title, summary, icon, content, position, published)
           VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)`,
          [catRows[0]!.id, topic.slug, topic.title, topic.summary, topic.icon, topic.content, topicIndex]
        )
      }
      console.log(`[Help] ✅ Catégorie « ${category.title} » ajoutée`)
    }
    await pool.query("INSERT INTO settings (key, value) VALUES ($1, 'done') ON CONFLICT (key) DO NOTHING", [key])
  }
}

// Contenu « Planifier un voyage » refait : appliqué une seule fois (clé `settings`) — sujets existants
// mis à jour, nouveaux ajoutés à la catégorie ; une modification faite ensuite par un admin est gardée.
// Chaque mise à jour (clé) porte sur une liste de sujets ; v3 : archivage.
const TRIP_PLANS_HELP_REFRESHES: { key: string; slugs?: string[] }[] = [
  { key: 'help_seed_trip_plans_v2' },
  { key: 'help_seed_trip_plans_v3', slugs: ['dupliquer-supprimer-plan'] }
]
export async function refreshTripPlansHelp(): Promise<void> {
  for (const refresh of TRIP_PLANS_HELP_REFRESHES) await refreshTripPlansHelpOnce(refresh.key, refresh.slugs)
}
async function refreshTripPlansHelpOnce(key: string, slugs?: string[]): Promise<void> {
  const { rows: done } = await pool.query('SELECT 1 FROM settings WHERE key = $1', [key])
  if (done.length) return
  const { rows: catRows } = await pool.query<{ id: number }>('SELECT id FROM help_categories WHERE title = $1 LIMIT 1', [TRIP_PLANS_HELP_CATEGORY.title])
  const categoryId = catRows[0]?.id
  if (categoryId) {
    for (const [index, topic] of TRIP_PLANS_HELP_CATEGORY.topics.entries()) {
      if (slugs && !slugs.includes(topic.slug)) continue
      const { rowCount } = await pool.query('UPDATE help_topics SET title = $1, summary = $2, icon = $3, content = $4 WHERE slug = $5', [
        topic.title,
        topic.summary,
        topic.icon,
        topic.content,
        topic.slug
      ])
      if (!rowCount) {
        await pool.query(
          `INSERT INTO help_topics (category_id, slug, title, summary, icon, content, position, published)
           VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)`,
          [categoryId, topic.slug, topic.title, topic.summary, topic.icon, topic.content, index]
        )
      }
    }
    console.log(`[Help] ✅ Aide « Planifier un voyage » mise à jour (${key})`)
  }
  await pool.query("INSERT INTO settings (key, value) VALUES ($1, 'done') ON CONFLICT (key) DO NOTHING", [key])
}

// Sujets dont le contenu a changé après coup : réécrits une seule fois (clé `settings`) dans un centre
// d'aide déjà rempli ; une modification faite ensuite par un admin est gardée.
const HELP_TOPIC_REFRESHES: { key: string; slugs: string[] }[] = [
  // Limite de photos par album selon l'offre.
  { key: 'help_seed_album_limit_v1', slugs: ['premier-album', 'creer-un-album', 'partager-avec-abonnes'] },
  // Vidéos par QR code.
  { key: 'help_seed_phone_videos_v1', slugs: ['envoyer-depuis-telephone'] },
  // Location de voiture dans un trajet.
  { key: 'help_seed_car_rental_v1', slugs: ['creer-plan-voyage'] },
  // Retouche des photos et vidéos (nouveau sujet, ajouté à la catégorie Albums).
  { key: 'help_seed_retouch_v1', slugs: ['retoucher-photo-video'] },
  // Tri des photos d'un album (choisi par le créateur pour tous).
  { key: 'help_seed_photo_sort_v1', slugs: ['gerer-les-photos', 'droits-album-partage'] },
  // Tri des photos d'un album : plus anciennes d'abord par défaut.
  { key: 'help_seed_photo_sort_v2', slugs: ['gerer-les-photos'] },
  // Photo de profil / couverture choisie dans ses albums.
  { key: 'help_seed_profile_images_v1', slugs: ['personnaliser-profil'] },
  // Bouton « ? » des conseils d'un voyage.
  { key: 'help_seed_trip_tips_v1', slugs: ['creer-plan-voyage'] },
  // Défi : nouveau barème du lieu exact.
  { key: 'help_seed_challenge_scoring_v1', slugs: ['comment-marche-le-defi'] },
  // Visibilité photo par photo (public / abonnés / privé dans un même album).
  { key: 'help_seed_photo_visibility_v1', slugs: ['visibilite-album', 'deplacer-copier', 'gerer-les-photos'] },
  // Visibilité des photos : aide complète (chip, couleurs, enregistrement au clic, albums partagés, défi).
  {
    key: 'help_seed_photo_visibility_v2',
    slugs: ['visibilite-album', 'gerer-les-photos', 'droits-album-partage', 'mes-photos-dans-le-defi']
  },
  // L'album contraint la visibilité de ses photos (choix possibles, nouvelles photos, ouverture sur demande).
  { key: 'help_seed_photo_visibility_v3', slugs: ['visibilite-album', 'deplacer-copier'] },
  // Album partagé : toutes les photos visibles par ceux qui voient l'album.
  {
    key: 'help_seed_shared_photos_public_v1',
    slugs: ['visibilite-album', 'partager-avec-abonnes', 'droits-album-partage']
  },
  // Notification à chaque nouveau badge / succès.
  { key: 'help_seed_award_notifications_v1', slugs: ['badges', 'succes-du-defi'] },
  // Notes : album de plus d'un mois, seulement les jours avec des photos.
  { key: 'help_seed_note_days_v2', slugs: ['notes-du-jour'] },
  // PC : barre d'actions de l'album au-dessus des photos (remplace le bouton réglages).
  {
    key: 'help_seed_album_toolbar_v3',
    slugs: [
      'modifier-un-album',
      'gerer-les-photos',
      'dupliquer-album',
      'notes-du-jour',
      'partager-avec-abonnes',
      'rejoindre-album-partage',
      'quitter-album-partage'
    ]
  },
  // Libellé « Utiliser comme photo de couverture ».
  { key: 'help_seed_profile_images_v2', slugs: ['personnaliser-profil'] },
  // Téléchargement en qualité d'origine (photo seule et ZIP d'album construit par le navigateur).
  { key: 'help_seed_originals_v1', slugs: ['telecharger-album', 'partager-album'] },
  // Reconnaissance des personnes sur ses photos (nouveau sujet de la catégorie « Photos »).
  { key: 'help_seed_faces_v1', slugs: ['reconnaissance-personnes'] },
  // Photo de profil / couverture : seulement depuis son profil (plus depuis les actions d'une photo).
  { key: 'help_seed_profile_images_v3', slugs: ['personnaliser-profil'] },
  // Limite de photos et vidéos par album : 500, 1 000 avec Premium.
  { key: 'help_seed_album_limit_v2', slugs: ['premium-avantages', 'premier-album', 'creer-un-album', 'envoyer-depuis-telephone', 'partager-avec-abonnes'] }
]
export async function refreshHelpTopics(): Promise<void> {
  for (const { key, slugs } of HELP_TOPIC_REFRESHES) {
    const { rows: done } = await pool.query('SELECT 1 FROM settings WHERE key = $1', [key])
    if (done.length) continue
    for (const slug of slugs) {
      const category = HELP_SEED.find((c) => c.topics.some((t) => t.slug === slug))
      const topic = category?.topics.find((t) => t.slug === slug)
      if (!category || !topic) continue
      const { rowCount } = await pool.query('UPDATE help_topics SET title = $1, summary = $2, content = $3 WHERE slug = $4', [
        topic.title,
        topic.summary,
        topic.content,
        slug
      ])
      // Sujet nouveau : ajouté à sa catégorie (si elle existe toujours), à sa place dans le contenu de départ.
      if (!rowCount) {
        const { rows: catRows } = await pool.query<{ id: number }>('SELECT id FROM help_categories WHERE title = $1 LIMIT 1', [category.title])
        if (catRows[0]) {
          await pool.query(
            `INSERT INTO help_topics (category_id, slug, title, summary, icon, content, position, published)
             VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)`,
            [catRows[0].id, topic.slug, topic.title, topic.summary, topic.icon, topic.content, category.topics.indexOf(topic)]
          )
        }
      }
    }
    await pool.query("INSERT INTO settings (key, value) VALUES ($1, 'done') ON CONFLICT (key) DO NOTHING", [key])
  }
}

// Insère le contenu de départ si le centre d'aide est vide (premier démarrage) ; sinon, seulement
// les catégories ajoutées depuis (seedHelpAdditions).
export async function seedHelpCenter(): Promise<void> {
  const { rows } = await pool.query<{ count: string }>('SELECT COUNT(*) FROM help_categories')
  if (Number(rows[0]?.count ?? 0) > 0) {
    await seedHelpAdditions()
    await refreshTripPlansHelp()
    await refreshHelpTopics()
    return
  }

  const { rows: tutorialRows } = await pool.query<{ key: string; value: string | null }>(
    "SELECT key, value FROM settings WHERE key LIKE 'tutorial_%'"
  ).catch(() => ({ rows: [] as { key: string; value: string | null }[] }))
  const tutorials = new Map(tutorialRows.map((r) => [r.key, r.value ?? '']))

  for (const [catIndex, category] of HELP_SEED.entries()) {
    const { rows: catRows } = await pool.query<{ id: number }>(
      'INSERT INTO help_categories (title, icon, position) VALUES ($1, $2, $3) RETURNING id',
      [category.title, category.icon, catIndex]
    )
    const categoryId = catRows[0]!.id
    for (const [topicIndex, topic] of category.topics.entries()) {
      const images = (topic.images ?? []).flatMap((img) => extractSectionImages(tutorials.get(img.from) ?? '', img.section))
      const content = images.length ? `${topic.content}\n\n## En images\n\n${[...new Set(images)].join('\n\n')}` : topic.content
      await pool.query(
        `INSERT INTO help_topics (category_id, slug, title, summary, icon, content, position, published)
         VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)`,
        [categoryId, topic.slug, topic.title, topic.summary, topic.icon, content, topicIndex]
      )
    }
  }
  // Le contenu de départ contient déjà les catégories ajoutées après coup.
  await markAdditionsDone()
  for (const { key } of [...TRIP_PLANS_HELP_REFRESHES, ...HELP_TOPIC_REFRESHES]) {
    await pool.query("INSERT INTO settings (key, value) VALUES ($1, 'done') ON CONFLICT (key) DO NOTHING", [key])
  }
  console.log('[Help] ✅ Centre d\'aide initialisé')
}
