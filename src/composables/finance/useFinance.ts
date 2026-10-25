import useToast from '@/composables/utils/useToast'
import { financeService } from '@/services/financeService'
import axios from 'axios'
import type {
  IFinanceAlias,
  IFinanceGroup,
  IFinanceLayout,
  IFinanceSection,
  IFinanceTransaction,
  IParsedBankTransaction
} from '@/views/adminFinancesPage/interfaces/IFinance'
import { computed, ref } from 'vue'

type TransactionPatch = Partial<Pick<IFinanceTransaction, 'date' | 'label' | 'amount' | 'sectionId' | 'comment'>>

// Une modification annulable : son libellé (affiché sur le bouton « Annuler ») et de quoi revenir à
// l'état d'avant. L'annulation lève une erreur si elle échoue.
interface IUndoEntry {
  label: string
  undo: () => Promise<void>
}

const HISTORY_LIMIT = 50

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`

// État + actions de la page Finances (admin). Les volumes restent modestes (quelques milliers de
// lignes au plus), donc tout est chargé d'un coup et filtré/agrégé côté client.
export const useFinance = () => {
  const toast = useToast()
  const transactions = ref<IFinanceTransaction[]>([])
  const sections = ref<IFinanceSection[]>([])
  const groups = ref<IFinanceGroup[]>([])
  const aliases = ref<IFinanceAlias[]>([])
  const isLoading = ref(false)

  const sectionsById = computed(() => new Map(sections.value.map((s) => [s.id, s])))

  const handleError = (message: string, error: unknown) => {
    console.error(message, error)
    toast.displayError({ message })
  }

  // ─── Historique « Annuler » (en mémoire : vidé au rechargement de la page) ─────────────────────
  const history = ref<IUndoEntry[]>([])
  const isUndoing = ref(false)
  const lastChangeLabel = computed(() => history.value[history.value.length - 1]?.label ?? null)

  // Une suppression annulée recrée l'élément sous un nouvel id : les annulations plus anciennes qui
  // le visent suivent ce renvoi (ancien id → nouvel id).
  const remapped = {
    transaction: new Map<number, number>(),
    section: new Map<number, number>(),
    group: new Map<number, number>(),
    alias: new Map<number, number>()
  }
  const current = (kind: keyof typeof remapped, id: number) => {
    let resolved = id
    while (remapped[kind].has(resolved)) resolved = remapped[kind].get(resolved)!
    return resolved
  }
  const currentSection = (id: number | null) => (id === null ? null : current('section', id))

  const record = (label: string, undo: () => Promise<void>) => {
    if (isUndoing.value) return
    history.value = [...history.value.slice(-(HISTORY_LIMIT - 1)), { label, undo }]
  }

  const undoLast = async () => {
    const entry = history.value[history.value.length - 1]
    if (!entry || isUndoing.value) return
    history.value = history.value.slice(0, -1)
    isUndoing.value = true
    try {
      await entry.undo()
      toast.displaySuccess({ message: `Annulé : ${entry.label}` })
    } catch (error) {
      handleError(`Impossible d'annuler : ${entry.label}`, error)
    } finally {
      isUndoing.value = false
    }
  }

  const sortByPosition = <T extends { position: number }>(list: T[]) =>
    [...list].sort((a, b) => a.position - b.position)

  const reloadSectionsAndGroups = async () => {
    const [loadedSections, loadedGroups] = await Promise.all([
      financeService.listSections(),
      financeService.listGroups()
    ])
    sections.value = loadedSections
    groups.value = loadedGroups
  }

  // ─── Opérations brutes (lèvent une erreur), communes aux actions et à leurs annulations ───────
  const replaceTransaction = (updated: IFinanceTransaction) => {
    transactions.value = transactions.value.map((t) => (t.id === updated.id ? updated : t))
  }

  const removeTransactions = (ids: number[]) => {
    transactions.value = transactions.value.filter((t) => !ids.includes(t.id))
  }

  const removeSectionLocally = (id: number) => {
    sections.value = sections.value.filter((s) => s.id !== id)
    transactions.value = transactions.value.map((t) => (t.sectionId === id ? { ...t, sectionId: null } : t))
  }

  const removeGroupLocally = (id: number) => {
    groups.value = groups.value.filter((g) => g.id !== id)
    sections.value = sections.value.map((s) => (s.groupId === id ? { ...s, groupId: null } : s))
  }

  // Classement d'un lot de lignes ; renvoie les ids dont l'enregistrement a échoué
  const applySections = async (pairs: { id: number; sectionId: number | null }[]) => {
    const target = new Map(pairs.map((p) => [p.id, p.sectionId]))
    const previous = new Map(transactions.value.filter((t) => target.has(t.id)).map((t) => [t.id, t.sectionId]))
    transactions.value = transactions.value.map((t) => (target.has(t.id) ? { ...t, sectionId: target.get(t.id)! } : t))
    const results = await Promise.allSettled(
      pairs.map((p) => financeService.updateTransaction(p.id, { sectionId: p.sectionId }))
    )
    const failedIds = pairs.filter((_, i) => results[i]!.status === 'rejected').map((p) => p.id)
    if (failedIds.length) {
      transactions.value = transactions.value.map((t) =>
        failedIds.includes(t.id) ? { ...t, sectionId: previous.get(t.id) ?? null } : t
      )
    }
    return failedIds
  }

  const applyLayoutLocally = (layout: IFinanceLayout) => {
    const groupPosition = new Map(layout.groups.map((id, index) => [id, index]))
    const sectionLayout = new Map(layout.sections.map((s, index) => [s.id, { ...s, position: index }]))
    groups.value = sortByPosition(groups.value.map((g) => ({ ...g, position: groupPosition.get(g.id) ?? g.position })))
    sections.value = sortByPosition(
      sections.value.map((s) => {
        const next = sectionLayout.get(s.id)
        return next ? { ...s, position: next.position, groupId: next.groupId } : s
      })
    )
  }

  // ─── Chargement ────────────────────────────────────────────────────────────────────────────
  const load = async () => {
    isLoading.value = true
    try {
      const [loadedTransactions, loadedSections, loadedGroups, loadedAliases] = await Promise.all([
        financeService.listTransactions(),
        financeService.listSections(),
        financeService.listGroups(),
        financeService.listAliases()
      ])
      transactions.value = loadedTransactions
      sections.value = loadedSections
      groups.value = loadedGroups
      aliases.value = loadedAliases
    } catch (error) {
      handleError('Impossible de charger les finances', error)
    } finally {
      isLoading.value = false
    }
  }

  // ─── Opérations (lignes) ────────────────────────────────────────────────────────────────────
  const importTransactions = async (parsed: IParsedBankTransaction[]) => {
    try {
      const result = await financeService.importTransactions(parsed)
      transactions.value = await financeService.listTransactions()
      toast.displaySuccess({
        message: `${result.inserted} ligne${result.inserted > 1 ? 's' : ''} importée${result.inserted > 1 ? 's' : ''}${result.skipped ? ` · ${result.skipped} déjà présente${result.skipped > 1 ? 's' : ''}` : ''}`
      })
      if (result.insertedIds?.length) {
        record(`import de ${plural(result.inserted, 'ligne')}`, async () => {
          const ids = result.insertedIds.map((id) => current('transaction', id))
          await financeService.deleteTransactions(ids)
          removeTransactions(ids)
        })
      }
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
      record(`ajout de « ${created.label} »`, async () => {
        const id = current('transaction', created.id)
        await financeService.deleteTransaction(id)
        removeTransactions([id])
      })
      return true
    } catch (error) {
      handleError("Impossible d'ajouter la ligne", error)
      return false
    }
  }

  const updateTransaction = async (id: number, payload: TransactionPatch) => {
    const before = transactions.value.find((t) => t.id === id)
    try {
      const updated = await financeService.updateTransaction(id, payload)
      replaceTransaction(updated)
      if (before) {
        // Valeurs d'avant des seuls champs modifiés (la section suit aussi un changement de date,
        // qui peut l'avoir retirée côté serveur)
        const keys = Object.keys(payload) as (keyof TransactionPatch)[]
        if (keys.includes('date')) keys.push('sectionId')
        const previous = Object.fromEntries(keys.map((key) => [key, before[key]])) as TransactionPatch
        const onlyComment = keys.length === 1 && keys[0] === 'comment'
        record(`${onlyComment ? 'commentaire de' : 'modification de'} « ${before.label} »`, async () => {
          const restored = await financeService.updateTransaction(current('transaction', id), {
            ...previous,
            ...('sectionId' in previous ? { sectionId: currentSection(previous.sectionId ?? null) } : {})
          })
          replaceTransaction(restored)
        })
      }
      return true
    } catch (error) {
      handleError('Impossible de modifier la ligne', error)
      return false
    }
  }

  // Classement (glisser-déposer ou menu) : mise à jour optimiste, annulée si l'API échoue.
  const assignToSection = async (ids: number[], sectionId: number | null) => {
    const previous = transactions.value
      .filter((t) => ids.includes(t.id) && t.sectionId !== sectionId)
      .map((t) => ({ id: t.id, sectionId: t.sectionId }))
    if (!previous.length) return
    const failedIds = await applySections(previous.map((p) => ({ id: p.id, sectionId })))
    if (failedIds.length) handleError(`${failedIds.length} ligne(s) n'ont pas pu être classées`, failedIds)
    const done = previous.filter((p) => !failedIds.includes(p.id))
    if (!done.length) return
    const target =
      sectionId === null ? 'déclassement' : `classement dans « ${sectionsById.value.get(sectionId)?.name ?? ''} »`
    record(`${target} (${plural(done.length, 'ligne')})`, async () => {
      const failed = await applySections(
        done.map((p) => ({ id: current('transaction', p.id), sectionId: currentSection(p.sectionId) }))
      )
      if (failed.length) throw new Error(`${failed.length} ligne(s) non restaurées`)
    })
  }

  const deleteTransaction = async (id: number) => {
    try {
      const deleted = await financeService.deleteTransaction(id)
      removeTransactions([id])
      if (deleted) {
        record(`suppression de « ${deleted.label} »`, async () => {
          const restored = await financeService.restoreTransaction({
            ...deleted,
            sectionId: currentSection(deleted.sectionId)
          })
          remapped.transaction.set(deleted.id, restored.id)
          transactions.value = [restored, ...transactions.value]
        })
      }
    } catch (error) {
      handleError('Impossible de supprimer la ligne', error)
    }
  }

  // ─── Sections ───────────────────────────────────────────────────────────────────────────────
  const createSection = async (name: string, month: string) => {
    try {
      const created = await financeService.createSection(name, month)
      sections.value = [...sections.value, created]
      record(`création de la section « ${created.name} »`, async () => {
        const id = current('section', created.id)
        await financeService.deleteSection(id)
        removeSectionLocally(id)
      })
      return created
    } catch (error) {
      handleError('Impossible de créer la section', error)
      return null
    }
  }

  const updateSection = async (id: number, payload: { name?: string; colorIndex?: number }) => {
    const before = sectionsById.value.get(id)
    try {
      const updated = await financeService.updateSection(id, payload)
      sections.value = sections.value.map((s) => (s.id === id ? updated : s))
      if (before) {
        const previous = { name: before.name, colorIndex: before.colorIndex }
        record(`${payload.name !== undefined ? 'renommage' : 'couleur'} de la section « ${before.name} »`, async () => {
          const restored = await financeService.updateSection(current('section', id), previous)
          sections.value = sections.value.map((s) => (s.id === restored.id ? restored : s))
        })
      }
    } catch (error) {
      handleError('Impossible de modifier la section', error)
    }
  }

  const renameSection = (id: number, name: string) => updateSection(id, { name })
  const setSectionColor = (id: number, colorIndex: number) => updateSection(id, { colorIndex })

  const deleteSection = async (id: number) => {
    try {
      const deleted = await financeService.deleteSection(id)
      removeSectionLocally(id)
      if (deleted) {
        record(`suppression de la section « ${deleted.name} »`, async () => {
          const { section, transactionIds } = await financeService.restoreSection({
            ...deleted,
            groupId: deleted.groupId === null ? null : current('group', deleted.groupId),
            transactionIds: deleted.transactionIds.map((t) => current('transaction', t))
          })
          remapped.section.set(deleted.id, section.id)
          sections.value = sortByPosition([...sections.value, section])
          transactions.value = transactions.value.map((t) =>
            transactionIds.includes(t.id) ? { ...t, sectionId: section.id } : t
          )
        })
      }
    } catch (error) {
      handleError('Impossible de supprimer la section', error)
    }
  }

  // ─── Groupes ────────────────────────────────────────────────────────────────────────────────
  const createGroup = async (name: string, month: string) => {
    try {
      const created = await financeService.createGroup(name, month)
      groups.value = [...groups.value, created]
      record(`création du groupe « ${created.name} »`, async () => {
        const id = current('group', created.id)
        await financeService.deleteGroup(id)
        removeGroupLocally(id)
      })
    } catch (error) {
      handleError('Impossible de créer le groupe', error)
    }
  }

  const updateGroup = async (id: number, payload: { name?: string; colorIndex?: number }) => {
    const before = groups.value.find((g) => g.id === id)
    try {
      const updated = await financeService.updateGroup(id, payload)
      groups.value = groups.value.map((g) => (g.id === id ? updated : g))
      if (before) {
        const previous = { name: before.name, colorIndex: before.colorIndex }
        record(`${payload.name !== undefined ? 'renommage' : 'couleur'} du groupe « ${before.name} »`, async () => {
          const restored = await financeService.updateGroup(current('group', id), previous)
          groups.value = groups.value.map((g) => (g.id === restored.id ? restored : g))
        })
      }
    } catch (error) {
      handleError('Impossible de modifier le groupe', error)
    }
  }

  const renameGroup = (id: number, name: string) => updateGroup(id, { name })
  const setGroupColor = (id: number, colorIndex: number) => updateGroup(id, { colorIndex })

  const deleteGroup = async (id: number) => {
    try {
      const deleted = await financeService.deleteGroup(id)
      removeGroupLocally(id)
      if (deleted) {
        record(`suppression du groupe « ${deleted.name} »`, async () => {
          const { group, sectionIds } = await financeService.restoreGroup({
            ...deleted,
            sectionIds: deleted.sectionIds.map((s) => current('section', s))
          })
          remapped.group.set(deleted.id, group.id)
          groups.value = sortByPosition([...groups.value, group])
          sections.value = sections.value.map((s) => (sectionIds.includes(s.id) ? { ...s, groupId: group.id } : s))
        })
      }
    } catch (error) {
      handleError('Impossible de supprimer le groupe', error)
    }
  }

  const copyMonth = async (from: string, to: string) => {
    try {
      const result = await financeService.copyMonth(from, to)
      await reloadSectionsAndGroups()
      const added = result.sections + result.groups
      if (added) {
        toast.displaySuccess({
          message: `${result.sections} section${result.sections > 1 ? 's' : ''} et ${result.groups} groupe${result.groups > 1 ? 's' : ''} repris`
        })
        record(`reprise de ${plural(result.sections, 'section')}`, async () => {
          for (const id of result.sectionIds) await financeService.deleteSection(current('section', id))
          for (const id of result.groupIds) await financeService.deleteGroup(current('group', id))
          await reloadSectionsAndGroups()
        })
      } else {
        toast.displaySuccess({ message: 'Tout était déjà présent dans ce mois' })
      }
    } catch (error) {
      handleError('Impossible de reprendre les sections', error)
    }
  }

  // ─── Correspondances (noms des commerces) ─────────────────────────────────────────────────
  const sortAliases = (list: IFinanceAlias[]) =>
    [...list].sort((a, b) => a.pattern.localeCompare(b.pattern, 'fr', { sensitivity: 'base' }))

  // 409 : le mot-clé existe déjà (index unique côté serveur, casse ignorée)
  const handleAliasError = (message: string, error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 409) {
      toast.displayError({ message: 'Ce mot-clé a déjà une correspondance' })
    } else {
      handleError(message, error)
    }
  }

  const createAlias = async (payload: { pattern: string; alias: string }) => {
    try {
      const created = await financeService.createAlias(payload)
      aliases.value = sortAliases([...aliases.value, created])
      record(`correspondance « ${created.pattern} »`, async () => {
        const id = current('alias', created.id)
        await financeService.deleteAlias(id)
        aliases.value = aliases.value.filter((a) => a.id !== id)
      })
    } catch (error) {
      handleAliasError("Impossible d'ajouter la correspondance", error)
    }
  }

  const updateAlias = async (id: number, payload: { pattern: string; alias: string }) => {
    const before = aliases.value.find((a) => a.id === id)
    try {
      const updated = await financeService.updateAlias(id, payload)
      aliases.value = sortAliases(aliases.value.map((a) => (a.id === id ? updated : a)))
      if (before) {
        const previous = { pattern: before.pattern, alias: before.alias }
        record(`modification de la correspondance « ${before.pattern} »`, async () => {
          const restored = await financeService.updateAlias(current('alias', id), previous)
          aliases.value = sortAliases(aliases.value.map((a) => (a.id === restored.id ? restored : a)))
        })
      }
    } catch (error) {
      handleAliasError('Impossible de modifier la correspondance', error)
    }
  }

  const deleteAlias = async (id: number) => {
    const before = aliases.value.find((a) => a.id === id)
    try {
      await financeService.deleteAlias(id)
      aliases.value = aliases.value.filter((a) => a.id !== id)
      if (before) {
        record(`suppression de la correspondance « ${before.pattern} »`, async () => {
          const restored = await financeService.createAlias({ pattern: before.pattern, alias: before.alias })
          remapped.alias.set(before.id, restored.id)
          aliases.value = sortAliases([...aliases.value, restored])
        })
      }
    } catch (error) {
      handleError('Impossible de supprimer la correspondance', error)
    }
  }

  // ─── Agencement ─────────────────────────────────────────────────────────────────────────────
  // Après un glisser-déposer : appliqué tout de suite (optimiste), rechargé depuis l'API si
  // l'enregistrement échoue pour ne pas laisser un ordre fantôme à l'écran.
  const saveLayout = async (layout: IFinanceLayout) => {
    // Agencement d'avant, sur les mêmes groupes et sections, pour « Annuler »
    const groupBefore = new Map(groups.value.map((g) => [g.id, g.position]))
    const sectionBefore = new Map(sections.value.map((s) => [s.id, s]))
    const previous: IFinanceLayout = {
      groups: [...layout.groups].sort((a, b) => (groupBefore.get(a) ?? 0) - (groupBefore.get(b) ?? 0)),
      sections: layout.sections
        .map((s) => sectionBefore.get(s.id))
        .filter((s): s is IFinanceSection => !!s)
        .sort((a, b) => a.position - b.position)
        .map((s) => ({ id: s.id, groupId: s.groupId }))
    }
    const changed =
      previous.groups.join() !== layout.groups.join() ||
      JSON.stringify(previous.sections) !== JSON.stringify(layout.sections)
    applyLayoutLocally(layout)
    try {
      await financeService.saveLayout(layout)
      if (changed) {
        record('réorganisation des sections', async () => {
          const restored: IFinanceLayout = {
            groups: previous.groups.map((id) => current('group', id)),
            sections: previous.sections.map((s) => ({
              id: current('section', s.id),
              groupId: s.groupId === null ? null : current('group', s.groupId)
            }))
          }
          applyLayoutLocally(restored)
          await financeService.saveLayout(restored)
        })
      }
    } catch (error) {
      handleError("Impossible d'enregistrer l'ordre des sections", error)
      await reloadSectionsAndGroups()
    }
  }

  return {
    transactions,
    sections,
    groups,
    aliases,
    sectionsById,
    isLoading,
    lastChangeLabel,
    isUndoing,
    undoLast,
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
    copyMonth,
    createAlias,
    updateAlias,
    deleteAlias,
    saveLayout
  }
}
