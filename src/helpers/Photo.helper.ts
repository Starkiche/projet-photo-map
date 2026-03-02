import type { IPhoto } from '@/interfaces/IPhoto'

export const isPictureVertical = (photo?: IPhoto) => {
  if (!photo) {
    return false
  }
  return photo.longueurPX > photo.largeurPX
}

const PHOTO_WIDTH_MAP: Record<number, number> = {
  1: 400,
  2: 450,
  3: 500,
  4: 550,
  5: 600
}

export const getPhotoWidthFromSizeLevel = (sizeLevel?: number): number => {
  return PHOTO_WIDTH_MAP[sizeLevel ?? 1] ?? 400
}
