import type { IPhoto } from '@/interfaces/IPhoto'

export const isPictureVertical = (photo?: IPhoto) => {
  if (!photo) {
    return false
  }
  return photo.longueurPX > photo.largeurPX
}
