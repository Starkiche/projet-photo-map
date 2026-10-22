export type IAddressListContributionScope = 'everyone' | 'followers'

export interface IAddressList {
  id: number
  title: string
  description: string
  contributionScope: IAddressListContributionScope
  defaultZoom?: number
  creatorUsername: string
  creatorDisplayName?: string
  creatorAvatarUrl?: string
  itemCount: number
  likeCount: number
  createdAt: string
  // Liste des listes (browse) uniquement.
  preview?: IAddressListPreview
}

// Renvoyé uniquement par getById — isOwner/canContribute dépendent du visiteur courant, pas
// pertinents dans la liste (browse) qui est vue par tout le monde en même temps.
export interface IAddressListDetail extends IAddressList {
  isOwner: boolean
  canContribute: boolean
}

// Aperçu d'une liste pour sa carte dans Explorer (backend : routes/addressLists.ts, buildListPreview).
export interface IAddressListPreview {
  coverPhotos: string[]
  places: { name: string; country: string; count: number }[]
  typeCounts: { type: string; count: number }[]
  contributors: { username: string; displayName?: string; avatarUrl?: string }[]
  contributorCount: number
}

export const EMPTY_LIST_PREVIEW: IAddressListPreview = { coverPhotos: [], places: [], typeCounts: [], contributors: [], contributorCount: 0 }
