import type { BadgeCategory, BadgeTier } from '@/services/usersService'
import type { ChallengeAchievementKey } from '@/services/usersService'
import {
  mdiBookOpenVariant,
  mdiCalendarCheck,
  mdiCrosshairsGps,
  mdiFormatListBulletedType,
  mdiMapMarkerStar,
  mdiStarFourPoints,
  mdiTarget
} from '@mdi/js'
import { PALETTE } from '@/assets/styles/palette'

// Succès du Défi : icône par succès, et une couleur commune (violet du Défi, comme la pastille "NEW").
export const CHALLENGE_ACHIEVEMENT_ICONS: Record<ChallengeAchievementKey, string> = {
  perfect_score: mdiStarFourPoints,
  streak_7: mdiCalendarCheck,
  under_1km: mdiTarget
}
export const CHALLENGE_ACHIEVEMENT_COLOR = PALETTE.pmViolet
export const CHALLENGE_ACHIEVEMENT_GRADIENT = `linear-gradient(135deg, ${PALETTE.pmLavender} 0%, ${PALETTE.pmViolet} 50%, ${PALETTE.pmGrape} 100%)`

// Icônes/noms/couleurs par catégorie et par palier — pur choix d'affichage, partagé entre
// ProfileBadges.vue (badges débloqués) et SettingsBadges.vue (détail de tous les paliers). Les
// catégories/seuils/libellés eux-mêmes viennent du backend (computeBadgeCatalog, badges.ts), seule
// source de vérité pour ne pas les faire diverger.
export const BADGE_CATEGORY_ICONS: Record<BadgeCategory, string> = {
  addresses: mdiMapMarkerStar,
  voyages: mdiBookOpenVariant,
  geoPhotos: mdiCrosshairsGps,
  addressLists: mdiFormatListBulletedType
}

export const BADGE_CATEGORY_NAMES: Record<BadgeCategory, string> = {
  addresses: 'Adresses',
  voyages: 'Albums',
  geoPhotos: 'Photos géolocalisées',
  addressLists: 'Adresses partagées'
}

// Variante en minuscules pour une insertion en milieu de phrase (ex: "936 photos géolocalisées"
// dans la tooltip de ProfileBadges.vue) — BADGE_CATEGORY_NAMES ci-dessus est pensé comme titre de
// section (SettingsBadges.vue), capitalisé.
export const BADGE_CATEGORY_UNIT_LABELS: Record<BadgeCategory, string> = {
  addresses: 'adresses',
  voyages: 'albums',
  geoPhotos: 'photos géolocalisées',
  addressLists: 'adresses partagées'
}

// Couleurs "médaille" fixes, pas des couleurs de thème : aucune raison qu'elles changent avec le
// thème clair/sombre de l'appli (cf. mésaventure avec les couleurs de thème nommées "white").
export const BADGE_TIER_COLORS: Record<BadgeTier, string> = {
  bronze: PALETTE.pmRust,
  silver: PALETTE.pmGray,
  gold: PALETTE.pmGold
}

// Palier affiché en toutes lettres (Bronze/Argent/Or) plutôt qu'un simple rang numérique.
export const BADGE_TIER_LABELS: Record<BadgeTier, string> = {
  bronze: 'Bronze',
  silver: 'Argent',
  gold: 'Or'
}

// Couleur neutre pour un palier pas encore débloqué (SettingsBadges.vue, seule vue à afficher les
// paliers verrouillés — ProfileBadges.vue ne montre que les débloqués).
export const BADGE_LOCKED_COLOR = PALETTE.pmSilver
