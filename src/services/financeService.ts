import axios from 'axios'
import type {
  IDeletedGroup,
  IDeletedSection,
  IDeletedTransaction,
  IFinanceAlias,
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
  ): Promise<{ inserted: number; insertedIds: number[]; skipped: number; invalid: number }> {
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

  // Renvoie la ligne supprimée (avec son empreinte d'import) pour pouvoir l'annuler
  async deleteTransaction(id: number): Promise<IDeletedTransaction | null> {
    const { data } = await axios.delete(`${API_URL}/admin/finance/transactions/${id}`)
    return data.deleted ?? null
  },

  async deleteTransactions(ids: number[]): Promise<void> {
    await axios.post(`${API_URL}/admin/finance/transactions/delete-many`, { ids })
  },

  async restoreTransaction(deleted: IDeletedTransaction): Promise<IFinanceTransaction> {
    const { data } = await axios.post<IFinanceTransaction>(`${API_URL}/admin/finance/transactions/restore`, deleted)
    return data
  },

  async listSections(): Promise<IFinanceSection[]> {
    const { data } = await axios.get<IFinanceSection[]>(`${API_URL}/admin/finance/sections`)
    return data
  },

  async createSection(name: string, month: string): Promise<IFinanceSection> {
    const { data } = await axios.post<IFinanceSection>(`${API_URL}/admin/finance/sections`, { name, month })
    return data
  },

  async updateSection(id: number, payload: { name?: string; colorIndex?: number }): Promise<IFinanceSection> {
    const { data } = await axios.patch<IFinanceSection>(`${API_URL}/admin/finance/sections/${id}`, payload)
    return data
  },

  async deleteSection(id: number): Promise<IDeletedSection | null> {
    const { data } = await axios.delete(`${API_URL}/admin/finance/sections/${id}`)
    return data.deleted ?? null
  },

  async restoreSection(deleted: IDeletedSection): Promise<{ section: IFinanceSection; transactionIds: number[] }> {
    const { data } = await axios.post(`${API_URL}/admin/finance/sections/restore`, deleted)
    return data
  },

  async listGroups(): Promise<IFinanceGroup[]> {
    const { data } = await axios.get<IFinanceGroup[]>(`${API_URL}/admin/finance/groups`)
    return data
  },

  async createGroup(name: string, month: string): Promise<IFinanceGroup> {
    const { data } = await axios.post<IFinanceGroup>(`${API_URL}/admin/finance/groups`, { name, month })
    return data
  },

  async updateGroup(id: number, payload: { name?: string; colorIndex?: number }): Promise<IFinanceGroup> {
    const { data } = await axios.patch<IFinanceGroup>(`${API_URL}/admin/finance/groups/${id}`, payload)
    return data
  },

  async deleteGroup(id: number): Promise<IDeletedGroup | null> {
    const { data } = await axios.delete(`${API_URL}/admin/finance/groups/${id}`)
    return data.deleted ?? null
  },

  async restoreGroup(deleted: IDeletedGroup): Promise<{ group: IFinanceGroup; sectionIds: number[] }> {
    const { data } = await axios.post(`${API_URL}/admin/finance/groups/restore`, deleted)
    return data
  },

  // Reprend les groupes et sections du mois from dans le mois to, sans opérations
  async copyMonth(
    from: string,
    to: string
  ): Promise<{ groups: number; sections: number; groupIds: number[]; sectionIds: number[] }> {
    const { data } = await axios.post(`${API_URL}/admin/finance/months/copy`, { from, to })
    return data
  },

  // Notes par mois (seulement les mois qui en ont une)
  async listNotes(): Promise<{ month: string; content: string; updatedAt: string }[]> {
    const { data } = await axios.get(`${API_URL}/admin/finance/notes`)
    return data
  },

  async saveNote(month: string, content: string): Promise<{ month: string; content: string; updatedAt: string }> {
    const { data } = await axios.put(`${API_URL}/admin/finance/notes/${month}`, { content })
    return data
  },

  async listAliases(): Promise<IFinanceAlias[]> {
    const { data } = await axios.get<IFinanceAlias[]>(`${API_URL}/admin/finance/aliases`)
    return data
  },

  async createAlias(payload: { pattern: string; alias: string }): Promise<IFinanceAlias> {
    const { data } = await axios.post<IFinanceAlias>(`${API_URL}/admin/finance/aliases`, payload)
    return data
  },

  async updateAlias(id: number, payload: { pattern: string; alias: string }): Promise<IFinanceAlias> {
    const { data } = await axios.patch<IFinanceAlias>(`${API_URL}/admin/finance/aliases/${id}`, payload)
    return data
  },

  async deleteAlias(id: number): Promise<void> {
    await axios.delete(`${API_URL}/admin/finance/aliases/${id}`)
  },

  async saveLayout(layout: IFinanceLayout): Promise<void> {
    await axios.put(`${API_URL}/admin/finance/layout`, layout)
  }
}
