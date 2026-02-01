import type { IPhoto } from '@/services/photosService'

export const isPictureVertical = (photo?: IPhoto) => {
  if (!photo) {
    return false
  }
  return photo.longueurPX > photo.largeurPX
}
