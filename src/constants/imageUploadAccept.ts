// Sur Android, Chrome ouvre le "Photo Picker" système (au lieu du sélecteur de fichiers classique)
// dès que `accept` vaut littéralement le joker générique "image/*" (ou "video/*") — et ce picker
// retire délibérément les métadonnées de localisation EXIF des photos avant de les transmettre à
// la page, par souci de vie privée (aucune permission de localisation à accorder au site).
// Lister des types MIME précis plutôt que le joker désactive ce picker et fait retomber Chrome sur
// le sélecteur de fichiers standard, qui lui préserve l'EXIF (GPS inclus) — même mécanisme que
// l'option "Fichiers" proposée par des apps comme Smash.
export const IMAGE_UPLOAD_ACCEPT =
  'image/jpeg,image/png,image/webp,image/heic,image/heif,image/gif,image/bmp,image/tiff'
