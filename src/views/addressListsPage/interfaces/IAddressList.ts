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
}

// Renvoyé uniquement par getById — isOwner/canContribute dépendent du visiteur courant, pas
// pertinents dans la liste (browse) qui est vue par tout le monde en même temps.
export interface IAddressListDetail extends IAddressList {
  isOwner: boolean
  canContribute: boolean
}
