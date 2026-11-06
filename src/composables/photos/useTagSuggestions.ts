import { themeTag } from '@/constants/themeTags'
import { normalizeTag } from '@/helpers/tags.helper'
import { getTagSuggestions, type ITagCount, type ITagSuggestions } from '@/services/photoTagsService'
import { computed, ref, shallowRef } from 'vue'

export interface ITagSuggestionGroup {
  key: 'context' | 'mine' | 'popular'
  label: string
  tags: string[]
}

const GROUP_SIZE = 12

// Suggestions de tags pour une ou plusieurs de ses photos (champ des tags, modale de lot) :
// « Pour cette photo » (thèmes, tags et lieux de son album), « Vos tags », « Populaires ». Et la
// liste de tous les tags connus avec leur nombre de photos, pour l'autocomplétion.
export const useTagSuggestions = () => {
  const data = shallowRef<ITagSuggestions | null>(null)
  const isLoading = ref(false)
  let loadedFor = ''

  const load = async (dbIds: number[]) => {
    const key = dbIds.join(',')
    if (key === loadedFor && data.value) return
    loadedFor = key
    isLoading.value = true
    try {
      const result = await getTagSuggestions(dbIds)
      if (loadedFor === key) data.value = result
    } catch {
      // Pas de suggestions : la saisie reste possible.
    } finally {
      if (loadedFor === key) isLoading.value = false
    }
  }

  // Tags de ses photos qui viennent de changer : à ajouter aux suggestions sans tout recharger.
  const learned = ref<string[]>([])
  const learn = (tags: string[]) => {
    learned.value = [...new Set([...learned.value, ...tags])]
  }

  // Tous les tags connus (les siens d'abord), avec le plus grand nombre de photos connu pour chacun.
  const known = computed<ITagCount[]>(() => {
    const counts = new Map<string, number>()
    const add = (tag: string, count: number) => counts.set(tag, Math.max(counts.get(tag) ?? 0, count))
    for (const item of data.value?.mine ?? []) add(item.tag, item.count)
    for (const item of data.value?.albumTags ?? []) add(item.tag, item.count)
    for (const item of data.value?.popular ?? []) add(item.tag, item.count)
    for (const tag of learned.value) add(tag, 1)
    return [...counts].map(([tag, count]) => ({ tag, count }))
  })

  const groups = computed<ITagSuggestionGroup[]>(() => {
    const d = data.value
    if (!d) return []
    const context = [
      ...d.albumThemes.map((key) => normalizeTag(themeTag(key))),
      ...d.albumTags.map((t) => t.tag),
      ...d.places
    ]
    const used = new Set<string>()
    const take = (list: string[]) => {
      const out: string[] = []
      for (const tag of list) {
        if (out.length >= GROUP_SIZE || used.has(tag)) continue
        used.add(tag)
        out.push(tag)
      }
      return out
    }
    return [
      { key: 'context' as const, label: 'Pour cette photo', tags: take(context) },
      { key: 'mine' as const, label: 'Vos tags', tags: take(d.mine.map((t) => t.tag)) },
      { key: 'popular' as const, label: 'Populaires', tags: take(d.popular.map((t) => t.tag)) }
    ].filter((g) => g.tags.length)
  })

  return { load, learn, known, groups, isLoading }
}
