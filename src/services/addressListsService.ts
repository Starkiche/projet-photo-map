import axios from 'axios'

// Tri d'Explorer › Adresses de la communauté (cf. BROWSE_SORTS côté serveur).
export type IAddressListsSort = 'recent' | 'likes' | 'items' | 'active'
import type { IAddressList, IAddressListContributionScope, IAddressListDetail } from '@/views/addressListsPage/interfaces/IAddressList'
import type { IAddressListItem } from '@/views/addressListsPage/interfaces/IAddressListItem'

const API_URL = import.meta.env.VITE_API_URL || '/api'

export const addressListsService = {
  async create(data: { title: string; description?: string; contributionScope: IAddressListContributionScope }): Promise<{ id: number }> {
    const { data: result } = await axios.post<{ id: number }>(`${API_URL}/address-lists`, data)
    return result
  },

  async browse(params: { search?: string; sort?: IAddressListsSort; limit?: number; offset?: number }): Promise<{ items: IAddressList[]; total: number }> {
    const { data } = await axios.get<{ items: IAddressList[]; total: number }>(`${API_URL}/address-lists`, { params })
    return data
  },

  async getById(id: number): Promise<IAddressListDetail> {
    const { data } = await axios.get<IAddressListDetail>(`${API_URL}/address-lists/${id}`)
    return data
  },

  async updateDescription(id: number, description: string): Promise<void> {
    await axios.patch(`${API_URL}/address-lists/${id}`, { description })
  },

  async updateDefaultZoom(id: number, defaultZoom: number): Promise<void> {
    await axios.patch(`${API_URL}/address-lists/${id}`, { defaultZoom })
  },

  async remove(id: number): Promise<void> {
    await axios.delete(`${API_URL}/address-lists/${id}`)
  },

  async listItems(id: number): Promise<IAddressListItem[]> {
    const { data } = await axios.get<IAddressListItem[]>(`${API_URL}/address-lists/${id}/items`)
    return data
  },

  async addItem(listId: number, addressId: number): Promise<{ itemId: number }> {
    const { data } = await axios.post<{ itemId: number }>(`${API_URL}/address-lists/${listId}/items`, { addressId })
    return data
  },

  async removeItem(listId: number, itemId: number): Promise<void> {
    await axios.delete(`${API_URL}/address-lists/${listId}/items/${itemId}`)
  }
}
