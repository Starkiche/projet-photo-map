<template>
  <!-- « Mes tags » : tous les tags de ses photos avec leur nombre de photos. Voir les photos d'un tag
       (« Toutes mes photos » filtrée), le renommer (fusion s'il existe déjà), le retirer de toutes ses
       photos ; doublons probables (« plage » / « plages ») proposés à la fusion. Confirmations dans la
       ligne elle-même (pas de fenêtre), pratique au doigt. -->
  <div class="my-tags pa-3 pa-md-6">
    <header class="my-tags__head">
      <PmBtn
        variant="text"
        size="sm"
        :icon="mdiArrowLeft"
        text="Toutes mes photos"
        :to="{ name: RouteName.MY_PHOTOS, params: { username: authStore.currentUsername } }"
      />
      <h1 class="my-tags__title">Mes tags</h1>
      <p class="my-tags__subtitle">{{ subtitle }}</p>
    </header>

    <div v-if="isLoading && !tags.length" class="d-flex flex-column ga-2 mt-4">
      <SkeletonBlock v-for="n in 6" :key="n" height="52px" radius="12px" />
    </div>

    <EmptyState
      v-else-if="hasError"
      :icon="mdiTagOffOutline"
      title="Impossible de charger tes tags"
      subtitle="Vérifie ta connexion puis réessaie."
      cta-text="Réessayer"
      @cta-click="load"
    />

    <template v-else>
      <!-- Photos sans tag : les taguer depuis « Toutes mes photos » (filtre + sélection). -->
      <RouterLink
        v-if="untagged"
        class="my-tags__untagged"
        :to="{ name: RouteName.MY_PHOTOS, params: { username: authStore.currentUsername }, query: { untagged: '1' } }"
      >
        <v-icon :icon="mdiTagOffOutline" size="20" />
        <span class="flex-grow-1">
          <strong>{{ formatCount(untagged, 'photo') }} sans tag</strong>
          <span class="my-tags__muted"> — sélectionne-les pour les taguer d’un coup</span>
        </span>
        <v-icon :icon="mdiChevronRight" size="20" />
      </RouterLink>

      <EmptyState
        v-if="!tags.length"
        :icon="mdiTagOutline"
        title="Aucun tag pour l’instant"
        subtitle="Ajoute des tags à tes photos (mer, montagne, ville…) depuis leurs détails ou en sélectionnant plusieurs photos."
      />

      <template v-else>
        <!-- Doublons probables : même mot aux accents, pluriel ou tirets près. -->
        <section v-if="duplicates.length" class="my-tags__duplicates">
          <h2 class="my-tags__section-title">
            <v-icon :icon="mdiCallMerge" size="18" />
            Doublons possibles
          </h2>
          <div v-for="group in duplicates" :key="group.target" class="my-tags__duplicate">
            <span class="flex-grow-1">
              <span v-for="(item, i) in group.items" :key="item.tag">
                <strong>{{ item.tag }}</strong>
                <span class="my-tags__muted"> ({{ item.count }})</span>{{ i < group.items.length - 1 ? ' · ' : '' }}
              </span>
            </span>
            <PmBtn
              size="sm"
              :text="`Tout en « ${group.target} »`"
              :loading="busyTag === group.target"
              :disabled="!!busyTag"
              @click="mergeGroup(group)"
            />
          </div>
        </section>

        <div class="my-tags__tools">
          <label class="my-tags__search">
            <v-icon :icon="mdiMagnify" size="18" />
            <input v-model="search" type="search" placeholder="Rechercher un tag" aria-label="Rechercher un tag" />
          </label>
          <div class="d-flex ga-1">
            <PmChip text="Plus utilisés" size="sm" :active="sort === 'count'" @click="sort = 'count'" />
            <PmChip text="A → Z" size="sm" :active="sort === 'alpha'" @click="sort = 'alpha'" />
          </div>
        </div>

        <ul class="my-tags__list">
          <li v-for="item in shownTags" :key="item.tag" class="my-tags__row">
            <!-- Renommer : champ dans la ligne, Entrée pour valider, Échap pour annuler. -->
            <template v-if="editing === item.tag">
              <input
                ref="renameInput"
                v-model="renameValue"
                class="my-tags__rename"
                type="text"
                :maxlength="MAX_PHOTO_TAG_LENGTH"
                aria-label="Nouveau nom du tag"
                autocapitalize="none"
                enterkeyhint="done"
                @keydown.enter.prevent="confirmRename(item)"
                @keydown.esc="cancel()"
              />
              <div class="my-tags__row-actions">
                <PmBtn size="sm" variant="outline" text="Annuler" @click="cancel()" />
                <PmBtn
                  size="sm"
                  :text="mergeTarget ? 'Fusionner' : 'Renommer'"
                  :loading="busyTag === item.tag"
                  @click="confirmRename(item)"
                />
              </div>
              <p v-if="mergeTarget" class="my-tags__note">
                « {{ mergeTarget.tag }} » existe déjà ({{ formatCount(mergeTarget.count, 'photo') }}) : les deux seront
                fusionnés.
              </p>
              <p v-if="rowError" class="my-tags__error">{{ rowError }}</p>
            </template>

            <template v-else-if="confirmingDelete === item.tag">
              <span class="flex-grow-1">Retirer « {{ item.tag }} » de {{ formatCount(item.count, 'photo') }} ?</span>
              <div class="my-tags__row-actions">
                <PmBtn size="sm" variant="outline" text="Annuler" @click="cancel()" />
                <PmBtn size="sm" tone="danger" text="Retirer" :loading="busyTag === item.tag" @click="remove(item)" />
              </div>
            </template>

            <template v-else>
              <RouterLink
                class="my-tags__tag"
                :to="{
                  name: RouteName.MY_PHOTOS,
                  params: { username: authStore.currentUsername },
                  query: { tag: item.tag }
                }"
                :title="`Voir les photos « ${item.tag} »`"
              >
                <v-icon :icon="mdiPound" size="16" />
                <span class="my-tags__tag-name">{{ item.tag }}</span>
                <span class="my-tags__muted">{{ formatCount(item.count, 'photo') }}</span>
              </RouterLink>
              <PmIconBtn
                :icon="mdiPencilOutline"
                :label="`Renommer ${item.tag}`"
                size="sm"
                :disabled="!!busyTag"
                @click="startRename(item)"
              />
              <PmIconBtn
                :icon="mdiTrashCanOutline"
                :label="`Retirer ${item.tag} de toutes mes photos`"
                size="sm"
                tone="danger"
                :disabled="!!busyTag"
                @click="startDelete(item)"
              />
            </template>
          </li>
        </ul>
        <p v-if="!shownTags.length" class="my-tags__muted text-center mt-4">
          Aucun tag ne correspond à « {{ search }} ».
        </p>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import EmptyState from '@/components/app/EmptyState.vue'
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmChip from '@/components/ui-kit/form/PmChip.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import useToast from '@/composables/utils/useToast'
import { MAX_PHOTO_TAG_LENGTH } from '@/constants/tagLimits'
import { formatCount } from '@/helpers/count.helper'
import { normalizeTag, tagKey } from '@/helpers/tags.helper'
import RouteName from '@/router/RouteName'
import { deleteMyTag, listMyTags, renameMyTag, type ITagCount } from '@/services/photoTagsService'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import {
  mdiArrowLeft,
  mdiCallMerge,
  mdiChevronRight,
  mdiMagnify,
  mdiPencilOutline,
  mdiPound,
  mdiTagOffOutline,
  mdiTagOutline,
  mdiTrashCanOutline
} from '@mdi/js'
import { computed, nextTick, onMounted, ref } from 'vue'

const authStore = useAuthStore()
const loaderStore = useLoaderStore()
const toast = useToast()

const tags = ref<ITagCount[]>([])
const untagged = ref(0)
const isLoading = ref(true)
const hasError = ref(false)
const search = ref('')
const sort = ref<'count' | 'alpha'>('count')

const load = async () => {
  isLoading.value = true
  hasError.value = false
  try {
    const result = await listMyTags()
    tags.value = result.tags
    untagged.value = result.untagged
  } catch {
    hasError.value = true
  } finally {
    isLoading.value = false
  }
}

const subtitle = computed(() => {
  if (!tags.value.length) return 'Les mots qui permettent de retrouver tes photos.'
  return `${formatCount(tags.value.length, 'tag')} sur tes photos. Touche un tag pour voir ses photos.`
})

const shownTags = computed(() => {
  const q = tagKey(search.value)
  const list = q ? tags.value.filter((t) => tagKey(t.tag).includes(q)) : [...tags.value]
  return sort.value === 'alpha'
    ? list.sort((a, b) => a.tag.localeCompare(b.tag, 'fr'))
    : list.sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'fr'))
})

// Tags qui ont la même clé (accents, pluriel, tirets) : fusionnés dans le plus utilisé.
const duplicates = computed(() => {
  const groups = new Map<string, ITagCount[]>()
  for (const item of tags.value) {
    const key = tagKey(item.tag)
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  return [...groups.values()]
    .filter((items) => items.length > 1)
    .map((items) => {
      const sorted = [...items].sort((a, b) => b.count - a.count || a.tag.length - b.tag.length)
      return { target: sorted[0]!.tag, items: sorted }
    })
})

// ── Renommer / retirer (une ligne à la fois) ──
const editing = ref<string | null>(null)
const confirmingDelete = ref<string | null>(null)
const renameValue = ref('')
const rowError = ref('')
const busyTag = ref<string | null>(null)
const renameInput = ref<HTMLInputElement[]>()

const cancel = () => {
  editing.value = null
  confirmingDelete.value = null
  rowError.value = ''
}

const startRename = async (item: ITagCount) => {
  cancel()
  editing.value = item.tag
  renameValue.value = item.tag
  await nextTick()
  renameInput.value?.[0]?.focus()
  renameInput.value?.[0]?.select()
}

const startDelete = (item: ITagCount) => {
  cancel()
  confirmingDelete.value = item.tag
}

const mergeTarget = computed(() => {
  const to = normalizeTag(renameValue.value)
  if (!editing.value || !to || to === editing.value) return null
  return tags.value.find((t) => t.tag === to) ?? null
})

const runRename = async (from: string, to: string) => {
  busyTag.value = from
  try {
    const { updated } = await renameMyTag(from, to)
    toast.displaySuccess({
      message: `« ${from} » → « ${to} » sur ${formatCount(updated, 'photo')}.`,
      hideCloseButton: true
    })
    return true
  } catch (err) {
    rowError.value = err instanceof Error ? err.message : 'Impossible de renommer ce tag.'
    return false
  } finally {
    busyTag.value = null
  }
}

const confirmRename = async (item: ITagCount) => {
  const to = normalizeTag(renameValue.value)
  rowError.value = ''
  if (!to) {
    rowError.value = 'Le tag ne peut pas être vide.'
    return
  }
  if (to.length > MAX_PHOTO_TAG_LENGTH) {
    rowError.value = `${MAX_PHOTO_TAG_LENGTH} caractères maximum.`
    return
  }
  if (to === item.tag) {
    cancel()
    return
  }
  if (await runRename(item.tag, to)) {
    cancel()
    await load()
  }
}

const mergeGroup = async (group: { target: string; items: ITagCount[] }) => {
  cancel()
  for (const item of group.items) {
    if (item.tag === group.target) continue
    if (!(await runRename(item.tag, group.target))) {
      toast.displayError({ message: rowError.value })
      rowError.value = ''
      break
    }
  }
  await load()
}

const remove = async (item: ITagCount) => {
  busyTag.value = item.tag
  try {
    const { updated, skippedFeatured } = await deleteMyTag(item.tag)
    const kept = skippedFeatured
      ? ` Gardé sur ${formatCount(skippedFeatured, 'photo')} de la vitrine (elles n’ont pas d’autre tag).`
      : ''
    toast.displaySuccess({ message: `« ${item.tag} » retiré de ${formatCount(updated, 'photo')}.${kept}` })
    cancel()
    await load()
  } catch (err) {
    toast.displayError({ message: err instanceof Error ? err.message : 'Impossible de retirer ce tag.' })
  } finally {
    busyTag.value = null
  }
}

onMounted(async () => {
  await load()
  loaderStore.hide()
})
</script>

<style scoped>
.my-tags {
  max-width: 760px;
  margin: 0 auto;
}

.my-tags__head {
  margin-bottom: 16px;
}

.my-tags__title {
  margin: 8px 0 2px;
  font-size: var(--pm-text-3xl);
  font-weight: 800;
  line-height: 1.1;
}

.my-tags__subtitle,
.my-tags__muted {
  margin: 0;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.my-tags__untagged {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
  padding: 12px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  border: 1px solid rgba(var(--v-theme-primary), var(--pm-alpha-18));
  color: inherit;
  text-decoration: none;
  font-size: var(--pm-text-md);
}

.my-tags__section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 8px;
  font-size: var(--pm-text-md);
  font-weight: 800;
}

.my-tags__duplicates {
  margin-bottom: 16px;
  padding: 12px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-pmHoney), var(--pm-alpha-12));
}

.my-tags__duplicate {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  font-size: var(--pm-text-sm);
}

.my-tags__tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.my-tags__search {
  flex: 1 1 220px;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-18));
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-surface));
}

.my-tags__search input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: inherit;
  /* 16 px : pas de zoom automatique d'iOS au focus. */
  font-size: var(--pm-text-lg);
}

.my-tags__list {
  list-style: none;
  margin: 0;
  padding: 0;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  border-radius: var(--pm-radius-lg);
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
}

.my-tags__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-height: 56px;
  padding: 6px 8px 6px 4px;
  font-size: var(--pm-text-md);
}

.my-tags__row + .my-tags__row {
  border-top: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.my-tags__tag {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 8px;
  border-radius: var(--pm-radius-sm);
  color: inherit;
  text-decoration: none;
}

.my-tags__tag:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.my-tags__tag-name {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-weight: 700;
}

.my-tags__rename {
  flex: 1 1 180px;
  min-width: 0;
  height: 40px;
  margin-left: 4px;
  padding: 0 12px;
  border: 1px solid rgb(var(--v-theme-primary));
  border-radius: var(--pm-radius-md);
  outline: none;
  background: transparent;
  color: inherit;
  font-size: var(--pm-text-lg);
}

.my-tags__row-actions {
  display: flex;
  gap: 6px;
  margin-left: auto;
}

.my-tags__note,
.my-tags__error {
  flex-basis: 100%;
  margin: 0 0 4px 8px;
  font-size: var(--pm-text-xs);
}

.my-tags__note {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.my-tags__error {
  color: rgb(var(--v-theme-error));
}
</style>
