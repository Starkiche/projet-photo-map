import useToast from '@/composables/utils/useToast'
import { financeService } from '@/services/financeService'
import type {
  IFinanceGroup,
  IFinanceLayout,
  IFinanceSection,
  IFinanceTransaction,
  IParsedBankTransaction
} from '@/views/adminFinancesPage/interfaces/IFinance'
import { computed, ref } from 'vue'

// État + actions de la page Finances (admin). Les volumes restent modestes (quelques milliers de
// lignes au plus), donc tout est chargé d'un coup et filtré/agrégé côté client.
export const useFinance = () => {
  const toast = useToast()
  const transactions = ref<IFinanceTransaction[]>([])
  const sections = ref<IFinanceSection[]>([])
  const groups = ref<IFinanceGroup[]>([])
  const isLoading = ref(false)

  const sectionsById = computed(() => new Map(sections.value.map((s) => [s.id, s])))

  const handleError = (message: string, error: unknown) => {
    console.error(message, error)
    toast.displayError({ message })
  }

  const load = async () => {
    isLoading.value = true
    try {
      const [loadedTransactions, loadedSections, loadedGroups] = await Promise.all([
        financeService.listTransactions(),
        financeService.listSections(),
        financeService.listGroups()
      ])
      transactions.value = loadedTransactions
      sections.value = loadedSections
      groups.value = loadedGroups
    } catch (error) {
      handleError('Impossible de charger les finances', error)
    } finally {
      isLoading.value = false
    }
  }

  const importTransactions = async (parsed: IParsedBankTransaction[]) => {
    try {
      const result = await financeService.importTransactions(parsed)
      transactions.value = await financeService.listTransactions()
      toast.displaySuccess({
        message: `${result.inserted} ligne${result.inserted > 1 ? 's' : ''} importée${result.inserted > 1 ? 's' : ''}${result.skipped ? ` · ${result.skipped} déjà présente${result.skipped > 1 ? 's' : ''}` : ''}`
      })
      return true
    } catch (error) {
      handleError("L'import a échoué", error)
      return false
    }
  }

  const createTransaction = async (payload: {
    date: string
    label: string
    amount: number
    sectionId: number | null
    comment?: string
  }) => {
    try {
      const created = await financeService.createTransaction(payload)
      transactions.value = [created, ...transactions.value]
      return true
    } catch (error) {
      handleError("Impossible d'ajouter la ligne", error)
      return false
    }
  }

  const updateTransaction = async (
    id: number,
    payload: Partial<Pick<IFinanceTransaction, 'date' | 'label' | 'amount' | 'sectionId' | 'comment'>>
  ) => {
    try {
      const updated = await financeService.updateTransaction(id, payload)
      transactions.value = transactions.value.map((t) => (t.id === id ? updated : t))
      return true
    } catch (error) {
      handleError('Impossible de modifier la ligne', error)
      return false
    }
  }

  // Classement (glisser-déposer ou menu) : mise à jour optimiste, annulée si l'API échoue.
  const assignToSection = async (ids: number[], sectionId: number | null) => {
    const previous = new Map(transactions.value.filter((t) => ids.includes(t.id)).map((t) => [t.id, t.sectionId]))
    transactions.value = transactions.value.map((t) => (ids.includes(t.id) ? { ...t, sectionId } : t))
    const results = await Promise.allSettled(ids.map((id) => financeService.updateTransaction(id, { sectionId })))
    const failedIds = ids.filter((_, i) => results[i]!.status === 'rejected')
    if (failedIds.length) {
      transactions.value = transactions.value.map((t) =>
        failedIds.includes(t.id) ? { ...t, sectionId: previous.get(t.id) ?? null } : t
      )
      handleError(`${failedIds.length} ligne(s) n'ont pas pu être classées`, results)
    }
  }

  const deleteTransaction = async (id: number) => {
    try {
      await financeService.deleteTransaction(id)
      transactions.value = transactions.value.filter((t) => t.id !== id)
    } catch (error) {
      handleError('Impossible de supprimer la ligne', error)
    }
  }

  const createSection = async (name: string) => {
    try {
      const created = await financeService.createSection(name)
      sections.value = [...sections.value, created]
      return created
    } catch (error) {
      handleError('Impossible de créer la section', error)
      return null
    }
  }

  const updateSection = async (id: number, payload: { name?: string; colorIndex?: number }) => {
    try {
      const updated = await financeService.updateSection(id, payload)
      sections.value = sections.value.map((s) => (s.id === id ? updated : s))
    } catch (error) {
      handleError('Impossible de modifier la section', error)
    }
  }

  const renameSection = (id: number, name: string) => updateSection(id, { name })
  const setSectionColor = (id: number, colorIndex: number) => updateSection(id, { colorIndex })

  const deleteSection = async (id: number) => {
    try {
      await financeService.deleteSection(id)
      sections.value = sections.value.filter((s) => s.id !== id)
      transactions.value = transactions.value.map((t) => (t.sectionId === id ? { ...t, sectionId: null } : t))
    } catch (error) {
      handleError('Impossible de supprimer la section', error)
    }
  }

  const createGroup = async (name: string) => {
    try {
      const created = await financeService.createGroup(name)
      groups.value = [...groups.value, created]
    } catch (error) {
      handleError('Impossible de créer le groupe', error)
    }
  }

  const updateGroup = async (id: number, payload: { name?: string; colorIndex?: number }) => {
    try {
      const updated = await financeService.updateGroup(id, payload)
      groups.value = groups.value.map((g) => (g.id === id ? updated : g))
    } catch (error) {
      handleError('Impossible de modifier le groupe', error)
    }
  }

  const renameGroup = (id: number, name: string) => updateGroup(id, { name })
  const setGroupColor = (id: number, colorIndex: number) => updateGroup(id, { colorIndex })

  const deleteGroup = async (id: number) => {
    try {
      await financeService.deleteGroup(id)
      groups.value = groups.value.filter((g) => g.id !== id)
      sections.value = sections.value.map((s) => (s.groupId === id ? { ...s, groupId: null } : s))
    } catch (error) {
      handleError('Impossible de supprimer le groupe', error)
    }
  }

  // Agencement après un glisser-déposer : appliqué tout de suite (optimiste), rechargé depuis
  // l'API si l'enregistrement échoue pour ne pas laisser un ordre fantôme à l'écran.
  const saveLayout = async (layout: IFinanceLayout) => {
    const groupPosition = new Map(layout.groups.map((id, index) => [id, index]))
    const sectionLayout = new Map(layout.sections.map((s, index) => [s.id, { ...s, position: index }]))
    groups.value = groups.value
      .map((g) => ({ ...g, position: groupPosition.get(g.id) ?? g.position }))
      .sort((a, b) => a.position - b.position)
    sections.value = sections.value
      .map((s) => {
        const next = sectionLayout.get(s.id)
        return next ? { ...s, position: next.position, groupId: next.groupId } : s
      })
      .sort((a, b) => a.position - b.position)
    try {
      await financeService.saveLayout(layout)
    } catch (error) {
      handleError("Impossible d'enregistrer l'ordre des sections", error)
      const [loadedSections, loadedGroups] = await Promise.all([
        financeService.listSections(),
        financeService.listGroups()
      ])
      sections.value = loadedSections
      groups.value = loadedGroups
    }
  }

  return {
    transactions,
    sections,
    groups,
    sectionsById,
    isLoading,
    load,
    importTransactions,
    createTransaction,
    updateTransaction,
    assignToSection,
    deleteTransaction,
    createSection,
    renameSection,
    setSectionColor,
    deleteSection,
    createGroup,
    renameGroup,
    setGroupColor,
    deleteGroup,
    saveLayout
  }
}
