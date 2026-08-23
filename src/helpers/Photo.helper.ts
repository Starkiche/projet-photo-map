import type { IPhoto } from '@/interfaces/IPhoto'

export const isPictureVertical = (photo?: IPhoto) => {
  if (!photo) {
    return false
  }
  return photo.longueurPX > photo.largeurPX
}

// Taille fixe, non modifiable par l'utilisateur (l'ancien réglage manuel 1-5 par photo a été
// retiré) — les verticales reprennent l'ancienne valeur "1" (la plus compacte).
const VERTICAL_PHOTO_WIDTH = 300
const HORIZONTAL_PHOTO_WIDTH = 500

export const getPhotoDisplayWidth = (photo?: IPhoto): number => {
  return isPictureVertical(photo) ? VERTICAL_PHOTO_WIDTH : HORIZONTAL_PHOTO_WIDTH
}
