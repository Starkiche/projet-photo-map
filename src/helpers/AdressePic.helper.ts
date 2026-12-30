import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'

// Photo d'une adresse (la principale par défaut) pour une petite case : sa miniature de 640 px si elle
// est prête, sinon la photo elle-même.
export const adressePicThumb = (adresse: Pick<IAdresse, 'mainPicSrc' | 'picThumbs'>, url = adresse.mainPicSrc): string =>
  adresse.picThumbs?.[url] ?? url
