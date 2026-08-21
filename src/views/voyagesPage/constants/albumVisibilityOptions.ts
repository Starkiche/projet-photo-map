export type AlbumVisibility = 'public' | 'followers' | 'private'

// Palier "abonnés" (ex-"amis") : visible uniquement par les abonnés du propriétaire (système de
// follow). "Privé" reste strictement réservé au propriétaire — aucun abonné n'y a accès.
export const ALBUM_VISIBILITY_OPTIONS: { title: string; value: AlbumVisibility }[] = [
  { title: 'Public', value: 'public' },
  { title: 'Abonnés', value: 'followers' },
  { title: 'Privé (uniquement vous)', value: 'private' }
]
