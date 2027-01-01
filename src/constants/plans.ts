// Offres Photo Map — même définition que le serveur (backend/src/lib/plans.ts), qui fait foi et
// applique les limites. Sert à l'affichage (page Premium) et de valeurs par défaut tant que l'offre
// du compte n'est pas chargée (stores/planStore.ts).
export type PlanId = 'free' | 'premium'

export interface IPlanLimits {
  storageMb: number
  featuredPhotos: number
  topAddresses: number
  photosPerAlbum: number
  videoMaxSeconds: number
  photoMaxSide: number
  premiumCardStyles: boolean
}

export const PLAN_LIMITS: Record<PlanId, IPlanLimits> = {
  free: { storageMb: 10 * 1024, featuredPhotos: 24, topAddresses: 6, photosPerAlbum: 500, videoMaxSeconds: 60, photoMaxSide: 1400, premiumCardStyles: false },
  premium: { storageMb: 50 * 1024, featuredPhotos: 48, topAddresses: 12, photosPerAlbum: 1000, videoMaxSeconds: 180, photoMaxSide: 2560, premiumCardStyles: true }
}

export const PREMIUM_PRICE_EUR_PER_MONTH = 5
// Designs d'album réservés au premium (famille « autres styles », cf. albumCardStyles.ts).
export const PREMIUM_CARD_STYLES = ['polaroid', 'postcard', 'travelbook', 'magazine']
export const PREMIUM_GRACE_DAYS = 15

export const formatVideoDuration = (seconds: number) => (seconds >= 120 ? `${seconds / 60} min` : `${seconds} s`)
export const formatStorage = (mb: number) => `${Math.round(mb / 1024)} Go`
// Place occupée : « 350 Mo » sous 1 Go (« < 1 Mo » pour un reste), sinon « 2,3 Go » (réglages du
// stockage, liste « Mes albums »).
export const formatStorageSize = (mb: number) => {
  if (mb < 1024) return `${mb > 0 && mb < 1 ? '< 1' : Math.round(mb)} Mo`
  return `${String(Math.round((mb / 1024) * 10) / 10).replace('.', ',')} Go`
}

export interface IUserPlan {
  plan: PlanId
  isPremium: boolean
  limits: IPlanLimits
  premiumUntil: string | null
  // Abonnement : début du premium en cours, résiliation à la fin de la période, prochain paiement
  // (null si résilié ou premium sans date de fin).
  premiumSince: string | null
  cancelAtPeriodEnd: boolean
  nextPaymentAt: string | null
  // Fin du premium et suppression prévue (période de grâce de 15 jours), sinon null.
  endedAt: string | null
  deletionAt: string | null
  usedMb: number
  priceEurPerMonth: number
}
