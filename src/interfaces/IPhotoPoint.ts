// Photo géolocalisée sur le globe d'un profil : juste sa position et sa miniature (GET
// /api/photos/all?points=1). Le reste est chargé au clic (useProfilePhotoPoints.ts).
export interface IPhotoPoint {
  dbId: number
  latitude: number
  longitude: number
  imageUrl: string
}
