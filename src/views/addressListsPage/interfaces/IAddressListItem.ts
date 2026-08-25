import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'

export interface IAddressListItem {
  itemId: number
  address: IAdresse
  addedByUsername: string
  addedByDisplayName?: string
  addedByAvatarUrl?: string
  likeCount: number
}
