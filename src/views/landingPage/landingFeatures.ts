import {
  mdiAccountGroup,
  mdiAccountHeartOutline,
  mdiAccountMultipleOutline,
  mdiBookOpenPageVariantOutline,
  mdiCalendarClockOutline,
  mdiCalendarMonthOutline,
  mdiCashMultiple,
  mdiChartBoxOutline,
  mdiCommentTextOutline,
  mdiCompassOutline,
  mdiContentCopy,
  mdiEarth,
  mdiFilePdfBox,
  mdiFormatListChecks,
  mdiGamepadVariantOutline,
  mdiHandshakeOutline,
  mdiImageFilterHdr,
  mdiMagnify,
  mdiMapMarkerMultipleOutline,
  mdiMapMarkerPath,
  mdiMapOutline,
  mdiNoteTextOutline,
  mdiPanoramaVariantOutline,
  mdiSilverwareForkKnife,
  mdiStarOutline,
  mdiTicketConfirmationOutline,
  mdiUploadOutline
} from '@mdi/js'

// Images de /bienvenue/planifier : pc-N.png (ordinateur) et mobile-N.png (téléphone), N = ordre
// des sections. Ramassées automatiquement dans le dossier : il suffit d'y déposer les fichiers.
const plannerImages = import.meta.glob<string>('@/assets/images/presentation_planifier/*.png', {
  eager: true,
  import: 'default'
})
const plannerImage = (device: 'pc' | 'mobile', n: number) =>
  Object.entries(plannerImages).find(([path]) => path.endsWith(`/${device}-${n}.png`))?.[1]

// Contenu de la page /bienvenue (bloc de chaque fonctionnalité) ET des pages « En savoir plus »
// (/bienvenue/:slug) : un seul endroit à tenir à jour quand une fonctionnalité évolue. Textes
// relus contre V2_SPEC.md — ne rien promettre qui n'existe pas dans l'appli.

export interface LandingFeatureSection {
  icon: string
  title: string
  text: string
  bullets?: string[]
  // Image de la section, pour les pages en écran partagé (`split`). Absente = « image à venir ».
  image?: string
  // Variante téléphone de l'image ; absente = même image que sur ordinateur.
  mobileImage?: string
}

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
        title: 'Créez facilement vos albums',
        description:
          "Créez un album en quelques clics : retrouvez-y toutes vos photos automatiquement triées. Filtrez votre bibliothèque d'albums par date, destination ou mot-clé pour retomber en un instant sur le bon souvenir.",
        sectionIndex: 0,
        lead: "Un voyage, un week-end, une simple balade : déposez vos photos et vos vidéos, PhotoMap s'occupe du rangement.",
        sections: [
          {
            icon: mdiUploadOutline,
            title: 'Un album en quelques étapes',
            text: "Donnez un titre à votre album, indiquez les dates, les pays et les lieux visités, choisissez jusqu'à 5 thèmes (plage, randonnée, city-trip…), puis ajoutez vos photos.",
            bullets: [
              'Photos classées automatiquement par date de prise de vue',
              'Date et position lues directement dans vos photos',
              'Vidéos acceptées (jusqu’à 60 secondes), dans le même album que les photos',
              "Jusqu'à 300 photos et vidéos par album",
              'Envoi depuis votre téléphone en scannant un QR code, quand vous êtes sur ordinateur'
            ]
          },
          {
            icon: mdiNoteTextOutline,
            title: 'Racontez votre voyage',
            text: "Chaque jour du voyage a sa note : ce que vous avez vu, mangé, ressenti. Ajoutez des tags à vos photos et retouchez-les directement dans l'appli (recadrage, lumière, couleurs, filtres)."
          },
          {
            icon: mdiBookOpenPageVariantOutline,
            title: 'Une bibliothèque à votre image',
            text: 'Vos albums sont rangés dans votre bibliothèque, chacun avec son style : livre relié, carnet de voyage, polaroïd, carte postale ou couverture de magazine, à la couleur de votre choix.',
            bullets: [
              'Filtres par date, pays, lieu et thème',
              'Photos déplaçables ou copiables d’un album à l’autre',
              'Téléchargement de tout un album en un clic'
            ]
          },
          {
            icon: mdiHandshakeOutline,
            title: 'Un album à plusieurs',
            text: "Partez entre amis ? Invitez jusqu'à 10 compagnons de voyage dans un album : chacun y ajoute ses photos et écrit ses notes du jour, et tout le monde retrouve le voyage complet au même endroit."
          }
        ]
      },
      {
        slug: 'carte',
        icon: mdiMapMarkerPath,
        title: 'Vos albums sur une carte',
        description:
          "Chaque album devient une carte interactive : lieux visités, photos géolocalisées, notes de route. Qu'il s'agisse d'un tour du monde ou d'une simple balade, revivez chaque souvenir comme si vous y étiez.",
        sectionIndex: 1,
        lead: 'Vos photos savent où elles ont été prises : PhotoMap les replace sur la carte pour que vous revoyiez tout le voyage d’un coup d’œil.',
        sections: [
          {
            icon: mdiMapOutline,
            title: 'La carte de chaque album',
            text: 'En haut de chaque album, une carte montre où ont été prises vos photos. Ouvrez-la en plein écran pour suivre le trajet, étape par étape.',
            bullets: [
              'Photos proches regroupées en piles, qui se déplient en zoomant',
              'Un clic sur une photo l’ouvre en grand, avec ses voisines de la même pile',
              'Sur ordinateur comme sur téléphone'
            ]
          },
          {
            icon: mdiNoteTextOutline,
            title: 'Les notes de route',
            text: 'Les notes que vous écrivez pour chaque jour accompagnent les photos : de quoi se souvenir, des années plus tard, du nom de ce village ou de cette crique.'
          },
          {
            icon: mdiImageFilterHdr,
            title: 'Rien à faire de votre côté',
            text: 'La position est lue automatiquement dans vos photos et vos vidéos, comme la date. Il suffit de les ajouter à l’album.'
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
        lead: 'Ce petit resto à Naples, ce bar à cocktails à Lisbonne, ce point de vue introuvable : notez-les une fois, retrouvez-les toujours.',
        sections: [
          {
            icon: mdiMagnify,
            title: 'Ajoutez un lieu en le cherchant',
            text: 'Tapez le nom du lieu : PhotoMap le trouve et le place sur la carte. Choisissez son type (restaurant, café, bar, musée…) et ajoutez vos notes.'
          },
          {
            icon: mdiMapOutline,
            title: 'Une carte rien qu’à vous',
            text: 'Toutes vos adresses sur une carte épurée, chacune avec l’icône de son type. Les adresses proches se regroupent, et les filtres vous montrent juste ce que vous cherchez.'
          },
          {
            icon: mdiStarOutline,
            title: 'Mettez en avant vos préférées',
            text: "Choisissez jusqu'à 6 adresses coup de cœur : elles s'affichent sur votre profil, pour vos visiteurs."
          },
          {
            icon: mdiContentCopy,
            title: 'Piochez chez les autres',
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
        lead: 'Tous vos voyages, sur une seule planète : faites tourner le globe et retrouvez chaque photo là où vous l’avez prise.',
        sections: [
          {
            icon: mdiEarth,
            title: 'Votre globe',
            text: 'Toutes les photos géolocalisées de tous vos albums réunies sur un globe en 3D. Zoomez sur un pays, une ville, une rue : les photos apparaissent à leur place.'
          },
          {
            icon: mdiCompassOutline,
            title: 'Le globe de la communauté',
            text: 'Dans Explorer, parcourez le globe des photos publiques des autres voyageurs : de quoi trouver l’inspiration pour votre prochaine destination.'
          },
          {
            icon: mdiChartBoxOutline,
            title: 'Vos voyages en chiffres',
            text: 'Une page de statistiques fait le bilan : pays visités, nombre de photos, style photographique… de quoi voir vos voyages sous un autre angle.'
          }
        ]
      }
    ]
  },
  {
    label: 'Partagez',
    features: [
      {
        slug: 'communaute',
        icon: mdiAccountGroup,
        title: 'Une communauté de voyageurs',
        description:
          "Suivez vos amis et d'autres voyageurs, likez et commentez leurs albums, et laissez-vous inspirer pour votre prochaine destination.",
        sectionIndex: 4,
        lead: 'Partagez vos voyages avec ceux qui comptent, et découvrez ceux des autres.',
        sections: [
          {
            icon: mdiAccountHeartOutline,
            title: 'Suivez des voyageurs',
            text: 'Abonnez-vous aux profils qui vous inspirent. Vous préférez rester discret ? Passez votre compte en privé : chaque demande d’abonnement attend votre accord.'
          },
          {
            icon: mdiCompassOutline,
            title: 'Explorer',
            text: 'Un fil d’actualité avec les derniers albums et photos de la communauté, et un annuaire pour trouver des voyageurs.'
          },
          {
            icon: mdiCommentTextOutline,
            title: 'Likes, commentaires et messages',
            text: 'Likez et commentez albums et photos, discutez en messages privés, et suivez tout ce qui se passe grâce aux notifications.'
          },
          {
            icon: mdiGamepadVariantOutline,
            title: 'Le Défi du jour',
            text: 'Chaque jour, 5 photos de voyageurs sont tirées au hasard : à vous de deviner où elles ont été prises. Les mêmes photos pour tout le monde, de quoi comparer vos scores.'
          }
        ]
      },
      {
        slug: 'listes-adresses',
        icon: mdiMapMarkerMultipleOutline,
        title: "Des listes d'adresses à partager",
        description:
          'Regroupez vos bonnes adresses par thème (bons petits restos, spots secrets, itinéraire clé en main...) et partagez-les avec la communauté — ou piochez dans celles des autres voyageurs pour préparer votre prochain séjour.',
        sectionIndex: 5,
        lead: '« Les meilleurs cafés de Lisbonne », « Road-trip en Écosse » : créez des listes à thème et construisez-les à plusieurs.',
        sections: [
          {
            icon: mdiFormatListChecks,
            title: 'Des listes à thème',
            text: 'Donnez un titre et une description à votre liste, puis ajoutez-y des adresses de votre carnet. Chaque liste a sa carte, avec toutes ses adresses.'
          },
          {
            icon: mdiAccountMultipleOutline,
            title: 'Construites à plusieurs',
            text: 'Ouvrez votre liste à tous, ou seulement à vos abonnés : chacun peut y ajouter ses propres adresses. Une même adresse ajoutée deux fois est repérée, pas de doublon.'
          },
          {
            icon: mdiCommentTextOutline,
            title: 'Likez, commentez, piochez',
            text: 'Likez les listes et les adresses qui vous plaisent, commentez-les, et ajoutez celles qui vous tentent à votre propre carnet.'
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
        split: true,
        night: true,
        lead: 'Fini les onglets ouverts partout et les captures d’écran perdues : votre itinéraire, vos adresses, vos billets et votre budget tiennent sur une seule page.',
        sections: [
          {
            icon: mdiMapMarkerPath,
            title: 'Votre itinéraire, étape par étape',
            image: plannerImage('pc', 1),
            mobileImage: plannerImage('mobile', 1),
            text: 'Donnez un nom et des dates à votre voyage, puis ajoutez vos étapes : une ville, un parc, une région, chacune avec ses dates. Changez d’avis quand vous voulez, tout se modifie.',
            bullets: [
              'Itinéraire sous forme de frise, du départ au retour',
              'Carte du voyage, à afficher en entier ou jour par jour'
            ]
          },
          {
            icon: mdiCalendarClockOutline,
            title: 'Un agenda pour chaque jour',
            image: plannerImage('pc', 2),
            mobileImage: plannerImage('mobile', 2),
            text: 'Chaque journée se découpe en matin, midi, après-midi et soir. Glissez vos adresses d’un moment à l’autre, d’un jour à l’autre ; celles qui n’ont pas encore de place attendent dans « À visiter ».'
          },
          {
            icon: mdiSilverwareForkKnife,
            title: 'Des idées d’adresses à chaque étape',
            image: plannerImage('pc', 3),
            mobileImage: plannerImage('mobile', 3),
            text: 'Pour chaque étape, PhotoMap vous propose des adresses par catégorie (restaurants, cafés, musées…) et vous retrouvez celles de votre propre carnet. Un clic, et elles rejoignent votre voyage.'
          },
          {
            icon: mdiTicketConfirmationOutline,
            title: 'Vos billets au même endroit',
            image: plannerImage('pc', 4),
            mobileImage: plannerImage('mobile', 4),
            text: 'Train, avion, musée, concert : placez chaque billet dans la bonne journée et joignez-y le PDF ou la photo. Seuls les participants du voyage peuvent l’ouvrir.'
          },
          {
            icon: mdiCashMultiple,
            title: 'À plusieurs, budget compris',
            image: plannerImage('pc', 5),
            mobileImage: plannerImage('mobile', 5),
            text: 'Invitez vos compagnons de route, même ceux qui n’ont pas de compte. Chacun indique où il va (« J’y vais »), les prix se saisissent par personne ou au total, et le budget se calcule tout seul, pour chacun.',
            bullets: ['Lien du voyage à envoyer en un clic', 'Modifications visibles par tous les participants']
          },
          {
            icon: mdiFilePdfBox,
            title: 'Un aperçu à envoyer à tout le monde',
            image: plannerImage('pc', 6),
            mobileImage: plannerImage('mobile', 6),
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

export const landingFeatures: LandingFeature[] = landingPhases.flatMap((phase) => phase.features)

export const findLandingFeature = (slug: string) => landingFeatures.find((feature) => feature.slug === slug)

export const landingPhaseOf = (slug: string) =>
  landingPhases.find((phase) => phase.features.some((feature) => feature.slug === slug))
