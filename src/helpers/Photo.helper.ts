import type { IPhoto } from '@/interfaces/IPhoto'

export const isPictureVertical = (photo?: IPhoto) => {
  if (!photo) {
    return false
  }
  return photo.longueurPX > photo.largeurPX
}

const PHOTO_VERTICAL_WIDTH_MAP: Record<number, number> = {
  1: 300,
  2: 350,
  3: 400,
  4: 450,
  5: 500
}

const PHOTO_HORIZONTAL_WIDTH_MAP: Record<number, number> = {
  1: 400,
  2: 450,
  3: 500,
  4: 550,
  5: 600
}

export const getPhotoWidthFromSizeLevel = (photo?: IPhoto): number => {
  return isPictureVertical(photo)
    ? (PHOTO_VERTICAL_WIDTH_MAP[photo?.sizeLevel ?? 3] ?? 400)
    : (PHOTO_HORIZONTAL_WIDTH_MAP[photo?.sizeLevel ?? 3] ?? 500)
}
