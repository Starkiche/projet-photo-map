import {
  mdiAccountHeartOutline,
  mdiAccountMultipleOutline,
  mdiAccountPlusOutline,
  mdiArrowExpandVertical,
  mdiBookOpenPageVariantOutline,
  mdiCalendarClockOutline,
  mdiCalendarMonthOutline,
  mdiCardAccountDetailsStarOutline,
  mdiCashMultiple,
  mdiChartBar,
  mdiCheckboxMultipleMarkedOutline,
  mdiCompassOutline,
  mdiContentCopy,
  mdiCrop,
  mdiDownloadOutline,
  mdiEarth,
  mdiEyeOutline,
  mdiFilePdfBox,
  mdiGamepadVariantOutline,
  mdiImageEditOutline,
  mdiImageMultipleOutline,
  mdiLockOutline,
  mdiMagnify,
  mdiMapMarkerMultipleOutline,
  mdiMapMarkerPath,
  mdiMapOutline,
  mdiNewspaperVariantOutline,
  mdiNoteTextOutline,
  mdiPanoramaVariantOutline,
  mdiShareVariantOutline,
  mdiSilverwareForkKnife,
  mdiStarCircleOutline,
  mdiStarOutline,
  mdiTagSearchOutline,
  mdiTicketConfirmationOutline,
  mdiTuneVariant
} from '@mdi/js'

// Images des pages en écran partagé : un dossier `presentation_<page>` par page, avec pc-N.png
// (ordinateur) et mobile-N.png (téléphone), N = ordre des sections. Ramassées automatiquement : il
// suffit d'y déposer les fichiers.
const presentationImages = import.meta.glob<string>('@/assets/images/presentation_*/*.png', {
  eager: true,
  import: 'default'
})
const presentationImage = (folder: string, device: 'pc' | 'mobile', n: number) =>
  Object.entries(presentationImages).find(([path]) => path.endsWith(`/presentation_${folder}/${device}-${n}.png`))?.[1]
// Les deux images d'une section (la version mobile est facultative).
const sectionImages = (folder: string, n: number) => ({
  image: presentationImage(folder, 'pc', n),
  mobileImage: presentationImage(folder, 'mobile', n)
})
// Section illustrée par plusieurs images, dans l'ordre (ex : les étapes d'un ajout).
const sectionSlides = (folder: string, ...ns: number[]) => ({ slides: ns.map((n) => sectionImages(folder, n)) })

// Contenu de la page /bienvenue (bloc de chaque fonctionnalité) ET des pages « En savoir plus »
// (/bienvenue/:slug) : un seul endroit à tenir à jour quand une fonctionnalité évolue. Textes
// relus contre V2_SPEC.md — ne rien promettre qui n'existe pas dans l'appli.

export interface LandingFeatureSection {
  // Ancre de la section dans sa page (/bienvenue/<page>#<ancre>), pour y mener directement.
  anchor?: string
  icon: string
  title: string
  text: string
  bullets?: string[]
  // Image de la section, pour les pages en écran partagé (`split`). Absente = « image à venir ».
  image?: string
  // Variante téléphone de l'image ; absente = même image que sur ordinateur.
  mobileImage?: string
  // Plusieurs images pour une même section (à la place de image / mobileImage) : sur ordinateur,
  // elles se succèdent au fil du défilement du texte ; sur mobile, carrousel à faire glisser.
  slides?: LandingSectionSlide[]
}

export interface LandingSectionSlide {
  image?: string
  mobileImage?: string
}

// Images d'une section, qu'elle en ait une seule ou plusieurs.
export const sectionSlidesOf = (section: LandingFeatureSection): LandingSectionSlide[] =>
  section.slides?.length ? section.slides : [{ image: section.image, mobileImage: section.mobileImage }]

// Animations du bloc de /bienvenue (et du haut de la page « En savoir plus » quand elle n'est pas en
// écran partagé), cf. LandingFeatureAnim.vue.
export type ILandingAnimation =
  | 'albums'
  | 'photos'
  | 'retouche'
  | 'shared'
  | 'profile'
  | 'adresses'
  | 'globe'
  | 'planner'
  | 'visibility'

export interface LandingFeature {
  slug: string
  icon: string
  title: string
  // Texte court du bloc sur la landing.
  description: string
  // `sectionIndex: N` pioche automatiquement toutes les images `welcomeN-*.png` (PC ou SmartPhone
  // selon l'appareil, cf. LandingFeatureShot) pour en faire un carrousel. Pas d'image = emplacement
  // « capture à venir ».
  sectionIndex: number
  imageSrc?: string
  // Animation à la place des captures dans le bloc de /bienvenue.
  animation?: ILandingAnimation
  // Page de détail : chapeau sous le titre, puis une section par aspect de la fonctionnalité.
  lead: string
  sections: LandingFeatureSection[]
  // Comparaison « avant / avec PhotoMap » en fin de page (facultative).
  comparison?: { before: string[]; after: string[] }
  // Écran partagé : texte à gauche, à droite une seule image (celle de la section en cours de
  // lecture) qui change au fil du défilement. Sur mobile, chaque image passe au-dessus de son texte.
  split?: boolean
  // Fond « nuit étoilée » (LandingNightSky), textes passés en clair.
  night?: boolean
  // Écran partagé : colonne de texte plus étroite, images plus grandes (sur ordinateur).
  wideMedia?: boolean
  // Écran partagé : à droite, au lieu des images, une seule page d'exemple qui défile jusqu'à la
  // partie de la section en cours de lecture (repérée par l'`anchor` de la section).
  showcase?: 'profile' | 'visibility'
}

export interface LandingPhase {
  label: string
  features: LandingFeature[]
}

export const landingPhases: LandingPhase[] = [
  {
    label: 'Créez',
    features: [
      {
        slug: 'albums',
        icon: mdiPanoramaVariantOutline,
        title: 'Créez vos albums',
        description:
          'Déposez vos photos et vos vidéos : PhotoMap les trie par date, les place sur la carte de l’album et vous laisse raconter chaque journée. Rangez ensuite vos albums dans une bibliothèque à votre style.',
        sectionIndex: 0,
        animation: 'albums',
        split: true,
        night: true,
        wideMedia: true,
        lead: "Un voyage, un week-end, une simple balade : déposez vos photos et vos vidéos, PhotoMap s'occupe du rangement et les replace sur la carte.",
        sections: [
          {
            icon: mdiBookOpenPageVariantOutline,
            title: 'Une bibliothèque à votre image',
            ...sectionImages('albums', 1),
            text: "Donnez un titre à votre album, ses dates, les pays et lieux visités, jusqu'à 5 thèmes (plage, randonnée, city-trip…), puis déposez vos photos. Il rejoint votre bibliothèque, rangée par année, avec son propre style : livre relié, carnet de voyage, polaroïd, carte postale ou couverture de magazine, à la couleur de votre choix.",
            bullets: [
              'Photos classées automatiquement par date de prise de vue',
              'Vidéos acceptées (jusqu’à 60 secondes), jusqu’à 300 photos et vidéos par album',
              'Envoi depuis votre téléphone en scannant un QR code, quand vous êtes sur ordinateur',
              'Filtres par date, pays, lieu et thème'
            ]
          },
          {
            icon: mdiMapOutline,
            title: 'Tout l’album en un coup d’œil',
            ...sectionImages('albums', 2),
            text: 'En haut de l’album : sa couverture, sa visibilité, ses dates, le nombre de photos, les pays et les lieux visités, votre résumé, et une carte qui montre où chaque photo a été prise — la position est lue dans vos photos, vous n’avez rien à faire.',
            bullets: [
              'Carte en plein écran, avec les photos proches regroupées en piles qui se déplient en zoomant',
              'Partager : un lien vers l’album, à envoyer à qui vous voulez',
              'Télécharger : toutes les photos de l’album en qualité d’origine, dans un fichier ZIP'
            ]
          },
          {
            icon: mdiTuneVariant,
            title: 'Votre album, vos règles',
            ...sectionImages('albums', 2),
            text: 'Toutes les actions de l’album sont réunies sur le côté (dans le bouton de réglages sur téléphone) :',
            bullets: [
              'Modifier l’album : titre, dates, pays, lieux, thèmes, résumé et visibilité',
              'Ajouter des photos & vidéos à tout moment',
              'En faire un album partagé : invitez des membres, qui y ajoutent leurs propres photos',
              'Le dupliquer : une copie avec ses photos, ses notes et ses infos',
              'Ajouter, modifier et supprimer les notes du voyage',
              'Choisir l’ordre d’affichage des photos : plus récentes ou plus anciennes d’abord, ou votre ordre à vous, par glisser-déposer'
            ]
          },
          {
            icon: mdiEyeOutline,
            title: 'Chaque photo en grand',
            ...sectionImages('albums', 3),
            text: 'Un clic sur une photo l’ouvre en grand, avec ses infos : date, appareil, et une mini-carte de l’endroit exact où elle a été prise. Passez à la suivante d’une flèche, sans quitter l’album.',
            bullets: [
              'Visibilité réglable photo par photo : public, abonnés ou privé',
              'Retoucher, déplacer ou copier vers un autre album, ajouter des tags, supprimer'
            ]
          },
          {
            icon: mdiNoteTextOutline,
            title: 'Racontez chaque journée',
            ...sectionImages('albums', 4),
            text: 'L’onglet Notes déroule le voyage jour par jour : les photos de la journée, ce que vous avez vu, mangé, ressenti, et les adresses où vous êtes passés. De quoi se souvenir, des années plus tard, du nom de ce village ou de cette crique.',
            bullets: [
              'Un clic sur une journée pour modifier sa note',
              'Adresses de votre carnet liées à chaque journée'
            ]
          }
        ]
      },
      {
        slug: 'visibilite',
        icon: mdiLockOutline,
        title: 'Qui voit quoi : c’est vous qui choisissez',
        description:
          'Un album peut être public, réservé à vos abonnés ou privé. Et dans chaque album, vous choisissez photo par photo : celles que tout le monde voit, celles que vos abonnés voient, celles que vous gardez pour vous.',
        sectionIndex: 11,
        animation: 'visibility',
        split: true,
        night: true,
        showcase: 'visibility',
        lead: 'Ajoutez tous vos souvenirs sans hésiter : chaque album est fait pour être vu par ceux qui le souhaitent, mais c’est vous qui décidez ce que vous montrez, et à qui.',
        sections: [
          {
            anchor: 'public',
            icon: mdiEarth,
            title: 'Un album public',
            text: 'Visible par tout le monde, même sans compte. Mais à l’intérieur, chaque photo garde son propre réglage : laissez-en publiques, réservez-en à vos abonnés, gardez-en pour vous.',
            bullets: [
              'Un visiteur voit les photos publiques',
              'Vos abonnés voient aussi celles qui leur sont réservées',
              'Vous voyez tout l’album'
            ]
          },
          {
            anchor: 'abonnes',
            icon: mdiAccountHeartOutline,
            title: 'Un album réservé à vos abonnés',
            text: 'Seules les personnes qui vous suivent le voient. Pour les autres, il n’existe pas : il n’apparaît ni sur votre profil, ni dans les recherches.',
            bullets: [
              'Ses photos sont réservées aux abonnés ou privées',
              'Compte privé : vous validez vous-même chaque demande d’abonnement'
            ]
          },
          {
            anchor: 'prive',
            icon: mdiLockOutline,
            title: 'Un album privé',
            text: 'Rien que pour vous : idéal pour ranger tous vos souvenirs, même ceux que vous ne montrerez jamais. Personne d’autre ne le voit, et toutes ses photos restent privées.',
            bullets: [
              'Ouvrez-le plus tard si vous le souhaitez : PhotoMap vous demande si ses photos doivent suivre, ou garder leur visibilité'
            ]
          },
          {
            anchor: 'photo',
            icon: mdiCheckboxMultipleMarkedOutline,
            title: 'Photo par photo',
            text: 'Depuis une photo, ou en en sélectionnant plusieurs d’un coup, choisissez Public, Abonnés ou Privé. Une photo masquée n’apparaît nulle part pour ceux qui ne peuvent pas la voir : ni dans l’album, ni sur la carte, ni dans le nombre de photos.',
            bullets: [
              'Une photo n’est jamais plus visible que son album',
              'Les nouvelles photos prennent la visibilité de leur album'
            ]
          },
          {
            anchor: 'resume',
            icon: mdiEyeOutline,
            title: 'Qui voit quoi, en résumé',
            text: 'Vous voyez toujours tout. Vos abonnés voient vos albums publics et ceux qui leur sont réservés, sans vos photos privées. Un visiteur ne voit que les photos publiques de vos albums publics.',
            bullets: [
              'La communauté (fil d’actualité, recherche par thème, carte, Défi du jour) ne reprend que les photos publiques des albums publics',
              'Album partagé : public ou réservé aux abonnés, et ses membres voient toujours toutes ses photos'
            ]
          }
        ]
      },
      {
        slug: 'photos',
        icon: mdiImageMultipleOutline,
        title: 'Toutes vos photos, au même endroit',
        description:
          'Une galerie qui réunit les photos de tous vos albums, rangées par mois. Remontez des années d’un glissement, et sélectionnez-en plusieurs pour les déplacer, les copier ou changer leur visibilité.',
        sectionIndex: 7,
        animation: 'photos',
        lead: 'Tous vos albums dans une seule galerie, comme sur votre téléphone : idéal pour retrouver une photo sans savoir dans quel album elle se trouve.',
        sections: [
          {
            icon: mdiCalendarMonthOutline,
            title: 'Rangées par mois',
            text: 'Toutes les photos que vous avez ajoutées à vos albums, des plus récentes aux plus anciennes, groupées par mois. Un appui ouvre la photo en grand, avec l’album d’où elle vient.'
          },
          {
            icon: mdiArrowExpandVertical,
            title: 'Des années en un glissement',
            text: 'Attrapez la barre de défilement rapide sur le côté : la date s’affiche pendant que vous glissez, et vous voilà en 2019 en une seconde. Même avec des milliers de photos, la galerie reste fluide.'
          },
          {
            icon: mdiCheckboxMultipleMarkedOutline,
            title: 'Plusieurs photos d’un coup',
            text: 'Sélectionnez des photos, ou un mois entier d’un seul geste, même si elles viennent d’albums différents.',
            bullets: [
              'Déplacer ou copier vers un autre album',
              'Changer leur visibilité',
              'Changer leur date',
              'Les supprimer'
            ]
          }
        ]
      },
      {
        slug: 'retouche',
        icon: mdiImageEditOutline,
        title: 'Retouchez, partagez, téléchargez',
        description:
          'Recadrez, réglez la lumière, appliquez un filtre, sans jamais perdre l’original. Puis envoyez la photo, copiez son lien ou téléchargez un album entier en un clic.',
        sectionIndex: 8,
        animation: 'retouche',
        lead: 'Vos photos sont belles, rendez-les parfaites : un éditeur complet directement dans l’appli, puis tout ce qu’il faut pour les envoyer.',
        sections: [
          {
            icon: mdiCrop,
            title: 'Recadrez',
            text: 'Formats tout prêts (carré, 4:5, 16:9…) ou cadre libre, rotation, miroir et redressement de l’horizon.'
          },
          {
            icon: mdiTuneVariant,
            title: 'Réglez la lumière et les couleurs',
            text: 'Exposition, contraste, hautes lumières, ombres, saturation, température, netteté, vignettage… et une dizaine de filtres (Chaud, Noir & blanc, Vintage, Film…) avec leur intensité.',
            bullets: [
              'Avant / après en maintenant un bouton',
              'Annuler, rétablir, tout réinitialiser',
              'L’original est toujours gardé : vous pouvez y revenir à tout moment'
            ]
          },
          {
            icon: mdiShareVariantOutline,
            title: 'Partagez',
            text: 'Envoyez la photo dans vos applis de messagerie, ou copiez son lien : il ouvre l’album directement sur cette photo.'
          },
          {
            icon: mdiDownloadOutline,
            title: 'Téléchargez',
            text: 'Une photo, ou tout un album d’un coup, pour garder une copie de vos souvenirs où vous voulez.'
          }
        ]
      }
    ]
  },
  {
    label: 'Explorez',
    features: [
      {
        slug: 'adresses',
        icon: mdiSilverwareForkKnife,
        title: 'Vos bonnes adresses, toujours sous la main',
        description:
          'Restaurants, bars, spots secrets… gardez une trace de tous les lieux qui valent le détour, notés et localisés sur votre propre carte du monde.',
        sectionIndex: 2,
        animation: 'adresses',
        split: true,
        wideMedia: true,
        night: true,
        lead: 'Ce petit resto à Naples, ce bar à cocktails à Lisbonne, ce point de vue introuvable : notez-les une fois, retrouvez-les toujours.',
        sections: [
          {
            icon: mdiMagnify,
            title: 'Ajoutez un lieu en le cherchant',
            ...sectionSlides('adresses', 1, 2, 3),
            text: 'Tapez le nom du lieu : PhotoMap le trouve et le place sur la carte. Choisissez son type (restaurant, café, bar, musée…) et ajoutez vos notes.'
          },
          {
            icon: mdiMapOutline,
            title: 'Une carte rien qu’à vous',
            ...sectionSlides('adresses', 4, 5),
            text: 'Toutes vos adresses sur une carte épurée, chacune avec l’icône de son type. Les adresses proches se regroupent, et les filtres vous montrent juste ce que vous cherchez.'
          },
          {
            icon: mdiStarOutline,
            title: 'Mettez en avant vos préférées',
            ...sectionImages('adresses', 6),
            text: "Choisissez jusqu'à 6 adresses coup de cœur : elles s'affichent sur votre profil, pour vos visiteurs."
          },
          {
            icon: mdiContentCopy,
            title: 'Piochez chez les autres',
            ...sectionImages('adresses', 7),
            text: 'Une adresse repérée sur le profil d’un autre voyageur ? Ajoutez-la à votre carnet en un clic.'
          }
        ]
      },
      {
        slug: 'globe',
        icon: mdiEarth,
        title: 'Explorez votre monde en 3D',
        description:
          'Toutes vos photos géolocalisées prennent vie sur un globe interactif. Zoomez, tournez, et retrouvez chaque cliché exactement là où il a été pris.',
        sectionIndex: 3,
        animation: 'globe',
        split: true,
        night: true,
        wideMedia: true,
        lead: 'Tous vos voyages, sur une seule planète : faites tourner le globe et retrouvez chaque photo là où vous l’avez prise.',
        sections: [
          {
            icon: mdiEarth,
            title: 'Votre globe',
            ...sectionSlides('globe', 1, 2, 3),
            text: 'Toutes les photos géolocalisées de tous vos albums réunies sur un globe en 3D. Zoomez sur un pays, une ville, une rue : les photos apparaissent à leur place.'
          },
          {
            icon: mdiCompassOutline,
            title: 'La carte de la communauté',
            ...sectionImages('globe', 4),
            text: 'Dans Explorer, parcourez la carte des photos publiques des autres voyageurs : de quoi trouver l’inspiration pour votre prochaine destination.'
          }
        ]
      }
    ]
  },
  {
    label: 'Partagez',
    features: [
      {
        slug: 'albums-partages',
        icon: mdiAccountMultipleOutline,
        title: 'Un album, toute la bande',
        description:
          "Créez des albums partagés et invitez-y jusqu'à 10 personnes : chacun ajoute ses photos et ses notes, et retrouvez tout le voyage au même endroit, rangé par date et sur la carte.",
        sectionIndex: 9,
        animation: 'shared',
        split: true,
        night: true,
        wideMedia: true,
        lead: 'Fini les photos éparpillées dans dix téléphones : le voyage entier, raconté à plusieurs, au même endroit.',
        sections: [
          {
            icon: mdiAccountPlusOutline,
            title: 'Invitez vos compagnons de voyage',
            ...sectionSlides('albums-partages', 1, 2),
            text: "Jusqu'à 10 membres par album. Chacun y ajoute ses propres photos et vidéos : elles se rangent avec les vôtres, par date et sur la carte."
          },
          {
            icon: mdiImageEditOutline,
            title: 'Chacun garde la main sur ses photos',
            ...sectionImages('albums-partages', 3),
            text: 'Chaque membre retouche ses propres photos ; le créateur de l’album garde la main sur l’album et ses membres.'
          },
          {
            icon: mdiNoteTextOutline,
            title: 'Les notes de chacun',
            ...sectionImages('albums-partages', 4),
            text: 'Chaque membre écrit sa note du jour : le même voyage, raconté par tous ceux qui l’ont vécu.'
          },
          {
            icon: mdiEyeOutline,
            title: 'Qui voit quoi',
            ...sectionImages('albums-partages', 5),
            text: 'C’est le créateur qui décide : l’album est public, ou réservé à ses abonnés. Toutes les photos de l’album suivent ce choix, et les membres les voient toujours toutes.'
          }
        ]
      },
      {
        slug: 'profil',
        icon: mdiCardAccountDetailsStarOutline,
        title: 'Votre profil, votre vitrine',
        description:
          'Mettez vos plus belles photos et vos adresses préférées en vitrine, et découvrez vos voyages en chiffres : pays photographiés, appareils, style photographique…',
        sectionIndex: 10,
        animation: 'profile',
        split: true,
        night: true,
        showcase: 'profile',
        lead: 'Votre profil raconte le voyageur que vous êtes : vos albums, vos plus belles photos, vos adresses coup de cœur et vos voyages en chiffres.',
        sections: [
          {
            anchor: 'histoire',
            icon: mdiBookOpenPageVariantOutline,
            title: 'Votre histoire',
            text: 'Une bio, une photo de couverture, vos centres d’intérêt et vos trois albums préférés : de quoi donner envie de vous suivre.'
          },
          {
            anchor: 'vitrine',
            icon: mdiStarCircleOutline,
            title: 'La vitrine',
            text: "Choisissez vos plus belles photos (jusqu'à 24, 48 en Premium) pour les afficher en vitrine sur votre profil : un appui sur « Afficher sur mon profil » depuis la photo suffit."
          },
          {
            anchor: 'adresses',
            icon: mdiSilverwareForkKnife,
            title: 'Vos meilleures adresses',
            text: "Jusqu'à 6 adresses coup de cœur mises en avant pour vos visiteurs."
          },
          {
            anchor: 'chiffres',
            icon: mdiChartBar,
            title: 'Vos voyages en chiffres',
            text: 'Une page de statistiques fait le bilan : pays photographiés, appareils utilisés, style photographique (focale, ouverture, vitesse, ISO), et même les villes et types de lieux de vos adresses.'
          }
        ]
      }
    ]
  },
  {
    label: 'Préparez',
    features: [
      {
        slug: 'planifier',
        icon: mdiCalendarMonthOutline,
        title: 'Préparez votre prochain voyage',
        description:
          'Ajoutez vos étapes, glissez vos adresses dans l’agenda de chaque jour, rangez vos billets et partagez le budget avec vos compagnons de route : tout votre voyage, au même endroit.',
        sectionIndex: 6,
        animation: 'planner',
        split: true,
        night: true,
        lead: 'Fini les onglets ouverts partout et les captures d’écran perdues : votre itinéraire, vos adresses, vos billets et votre budget tiennent sur une seule page.',
        sections: [
          {
            icon: mdiMapMarkerPath,
            title: 'Votre itinéraire, étape par étape',
            ...sectionImages('planifier', 1),
            text: 'Donnez un nom et des dates à votre voyage, puis ajoutez vos étapes : une ville, un parc, une région, chacune avec ses dates. Changez d’avis quand vous voulez, tout se modifie.',
            bullets: [
              'Itinéraire sous forme de frise, du départ au retour',
              'Carte du voyage, à afficher en entier ou jour par jour'
            ]
          },
          {
            icon: mdiCalendarClockOutline,
            title: 'Un agenda pour chaque jour',
            ...sectionImages('planifier', 2),
            text: 'Chaque journée se découpe en matin, midi, après-midi et soir. Glissez vos adresses d’un moment à l’autre, d’un jour à l’autre ; celles qui n’ont pas encore de place attendent dans « À visiter ».'
          },
          {
            icon: mdiSilverwareForkKnife,
            title: 'Des idées d’adresses à chaque étape',
            ...sectionImages('planifier', 3),
            text: 'Pour chaque étape, PhotoMap vous propose des adresses par catégorie (restaurants, cafés, musées…) et vous retrouvez celles de votre propre carnet. Un clic, et elles rejoignent votre voyage.'
          },
          {
            icon: mdiTicketConfirmationOutline,
            title: 'Vos billets au même endroit',
            ...sectionImages('planifier', 4),
            text: 'Train, avion, musée, concert : placez chaque billet dans la bonne journée et joignez-y le PDF ou la photo. Seuls les participants du voyage peuvent l’ouvrir.'
          },
          {
            icon: mdiCashMultiple,
            title: 'À plusieurs, budget compris',
            ...sectionImages('planifier', 5),
            text: 'Invitez vos compagnons de route, même ceux qui n’ont pas de compte. Chacun indique où il va (« J’y vais »), les prix se saisissent par personne ou au total, et le budget se calcule tout seul, pour chacun.',
            bullets: ['Lien du voyage à envoyer en un clic', 'Modifications visibles par tous les participants']
          },
          {
            icon: mdiFilePdfBox,
            title: 'Un aperçu à envoyer à tout le monde',
            ...sectionImages('planifier', 6),
            text: 'Tout est prêt ? Ouvrez l’aperçu : votre voyage tient sur une feuille claire, jour par jour. Exportez-le en PDF : tous les billets, entrées et réservations sont ajoutés à la suite, page par page. Un seul fichier à envoyer au groupe avant le départ.',
            bullets: [
              'Chaque journée en détail : moments, notes, trajets, hébergement de la nuit',
              'Qui vient à quoi, et le budget du voyage',
              'Un lien vers l’aperçu à partager, lisible même sans compte (sans les billets), et désactivable à tout moment'
            ]
          }
        ],
        comparison: {
          before: [
            'Des onglets ouverts dans tous les sens',
            'Des billets perdus entre e-mails et captures d’écran',
            'Un tableur de dépenses à refaire à chaque changement',
            'Une liste d’adresses dans une note, une autre dans une conversation'
          ],
          after: [
            'Un itinéraire clair, étape par étape, sur une carte',
            'Les billets rangés dans la bonne journée',
            'Le budget calculé tout seul, pour chacun',
            'Vos adresses et des suggestions, au même endroit'
          ]
        }
      }
    ]
  }
]

// Les 6 cartes de la section « Communauté » de /bienvenue : petite illustration animée, texte court.
export type ILandingCommunityKind = 'lists' | 'feed' | 'themes' | 'users' | 'globe' | 'defi'

export interface LandingCommunityCard {
  kind: ILandingCommunityKind
  icon: string
  title: string
  text: string
}

export const landingCommunityCards: LandingCommunityCard[] = [
  {
    kind: 'lists',
    icon: mdiMapMarkerMultipleOutline,
    title: "Des listes d'adresses à partager",
    text: 'Construisez des listes à thème à plusieurs : chacun ajoute ses adresses, les plus likées passent en tête.'
  },
  {
    kind: 'feed',
    icon: mdiNewspaperVariantOutline,
    title: 'Le fil d’actualité',
    text: 'Les derniers albums et photos de la communauté, à liker et commenter au fil de l’eau.'
  },
  {
    kind: 'themes',
    icon: mdiTagSearchOutline,
    title: 'La recherche par thème',
    text: 'Coucher de soleil, street food, randonnée : tapez un thème et parcourez les plus belles photos sur ce sujet.'
  },
  {
    kind: 'users',
    icon: mdiAccountHeartOutline,
    title: 'Les voyageurs',
    text: 'Parcourez l’annuaire : pour chaque voyageur, un aperçu de ses photos et les thèmes qui le décrivent. Abonnez-vous à ceux qui vous inspirent.'
  },
  {
    kind: 'globe',
    icon: mdiEarth,
    title: 'La carte de la communauté',
    text: 'Toutes les photos publiques des voyageurs réunies sur une carte, pour trouver votre prochaine destination.'
  },
  {
    kind: 'defi',
    icon: mdiGamepadVariantOutline,
    title: 'Le Défi du jour',
    text: 'Chaque jour, 5 photos de voyageurs : devinez où elles ont été prises. Les mêmes pour tout le monde.'
  }
]

export const landingFeatures: LandingFeature[] = landingPhases.flatMap((phase) => phase.features)

export const findLandingFeature = (slug: string) => landingFeatures.find((feature) => feature.slug === slug)

// Anciennes pages fusionnées dans une autre (liens déjà partagés) : la carte des albums fait
// désormais partie de « Créez vos albums ».
export const LANDING_SLUG_ALIASES: Record<string, string> = { carte: 'albums' }

export const landingPhaseOf = (slug: string): LandingPhase | undefined =>
  landingPhases.find((phase) => phase.features.some((feature) => feature.slug === slug))
