import axios from 'axios'
import type {
  IFinanceGroup,
  IFinanceLayout,
  IFinanceSection,
  IFinanceTransaction,
  IParsedBankTransaction
} from '@/views/adminFinancesPage/interfaces/IFinance'

const API_URL = import.meta.env.VITE_API_URL || '/api'

export const financeService = {
  async listTransactions(): Promise<IFinanceTransaction[]> {
    const { data } = await axios.get<IFinanceTransaction[]>(`${API_URL}/admin/finance/transactions`)
    return data
  },

  async createTransaction(payload: {
    date: string
    label: string
    amount: number
    sectionId: number | null
    comment?: string
  }): Promise<IFinanceTransaction> {
    const { data } = await axios.post<IFinanceTransaction>(`${API_URL}/admin/finance/transactions`, payload)
    return data
  },

  async importTransactions(
    transactions: IParsedBankTransaction[]
  ): Promise<{ inserted: number; skipped: number; invalid: number }> {
    const { data } = await axios.post(`${API_URL}/admin/finance/transactions/import`, { transactions })
    return data
  },

  async updateTransaction(
    id: number,
    payload: Partial<Pick<IFinanceTransaction, 'date' | 'label' | 'amount' | 'sectionId' | 'comment'>>
  ): Promise<IFinanceTransaction> {
    const { data } = await axios.patch<IFinanceTransaction>(`${API_URL}/admin/finance/transactions/${id}`, payload)
    return data
  },

  async deleteTransaction(id: number): Promise<void> {
    await axios.delete(`${API_URL}/admin/finance/transactions/${id}`)
  },

  async listSections(): Promise<IFinanceSection[]> {
    const { data } = await axios.get<IFinanceSection[]>(`${API_URL}/admin/finance/sections`)
    return data
  },

  async createSection(name: string): Promise<IFinanceSection> {
    const { data } = await axios.post<IFinanceSection>(`${API_URL}/admin/finance/sections`, { name })
    return data
  },

  async updateSection(id: number, payload: { name?: string; colorIndex?: number }): Promise<IFinanceSection> {
    const { data } = await axios.patch<IFinanceSection>(`${API_URL}/admin/finance/sections/${id}`, payload)
    return data
  },

  async deleteSection(id: number): Promise<void> {
    await axios.delete(`${API_URL}/admin/finance/sections/${id}`)
  },

  async listGroups(): Promise<IFinanceGroup[]> {
    const { data } = await axios.get<IFinanceGroup[]>(`${API_URL}/admin/finance/groups`)
    return data
  },

  async createGroup(name: string): Promise<IFinanceGroup> {
    const { data } = await axios.post<IFinanceGroup>(`${API_URL}/admin/finance/groups`, { name })
    return data
  },

  async updateGroup(id: number, payload: { name?: string; colorIndex?: number }): Promise<IFinanceGroup> {
    const { data } = await axios.patch<IFinanceGroup>(`${API_URL}/admin/finance/groups/${id}`, payload)
    return data
  },

  async deleteGroup(id: number): Promise<void> {
    await axios.delete(`${API_URL}/admin/finance/groups/${id}`)
  },

  async saveLayout(layout: IFinanceLayout): Promise<void> {
    await axios.put(`${API_URL}/admin/finance/layout`, layout)
  }
}
