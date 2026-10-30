// Sur Android, Chrome ouvre le "Photo Picker" système (au lieu du sélecteur de fichiers classique)
// dès que `accept` ne référence QUE des types image/vidéo — quels qu'ils soient, y compris une
// liste de types précis comme "image/jpeg,image/png..." (testé : lister des sous-types précis au
// lieu du joker "image/*" ne suffit PAS, contrairement à ce qu'on pensait initialement). Et ce
// picker retire délibérément les métadonnées de localisation EXIF avant de transmettre les photos
// à la page, par souci de vie privée (le site n'a jamais la permission de localisation).
// Cf. bug Chromium 428394446 : le seul déclencheur fiable pour désactiver ce picker et retomber
// sur le sélecteur de fichiers standard (qui préserve l'EXIF, GPS inclus) est d'inclure dans
// `accept` un type qui n'est NI image NI vidéo — d'où ce `application/pdf` volontairement ajouté,
// qui ne sera jamais réellement accepté (voir le filtrage sur `file.type` dans handleFileSelect).
// Pas de image/heic ni image/heif : sans eux, l'iPhone convertit ses photos HEIC en JPEG avant de les
// donner à la page (le serveur ne sait pas décoder le HEIC, ces photos étaient refusées).
export const IMAGE_UPLOAD_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/bmp,image/tiff,application/pdf'

// Photos et vidéos (albums) : même astuce `application/pdf` pour éviter le Photo Picker d'Android.
export const MEDIA_UPLOAD_ACCEPT = `${IMAGE_UPLOAD_ACCEPT},video/mp4,video/quicktime,video/webm,video/3gpp,video/x-m4v`
