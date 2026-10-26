import type { PhotoVisibility } from '@/services/voyageService'
import { mdiAccountMultipleOutline, mdiEarth, mdiLockOutline } from '@mdi/js'

// Visibilité photo par photo (l'album reste le plafond, cf. backend lib/photoVisibility.ts).
// `color` : même code couleur que la visibilité des albums (VoyageCard.vue).
export const PHOTO_VISIBILITY_OPTIONS: {
  value: PhotoVisibility
  label: string
  description: string
  icon: string
  color: string
}[] = [
  { value: 'public', label: 'Public', description: "Tous ceux qui voient l'album", icon: mdiEarth, color: 'success' },
  {
    value: 'followers',
    label: 'Abonnés',
    description: 'Vos abonnés et les membres de l’album',
    icon: mdiAccountMultipleOutline,
    color: 'warning'
  },
  { value: 'private', label: 'Privé', description: 'Uniquement vous', icon: mdiLockOutline, color: 'error' }
]

export const photoVisibilityOption = (visibility: PhotoVisibility | undefined) =>
  PHOTO_VISIBILITY_OPTIONS.find((o) => o.value === (visibility ?? 'public')) ?? PHOTO_VISIBILITY_OPTIONS[0]!
