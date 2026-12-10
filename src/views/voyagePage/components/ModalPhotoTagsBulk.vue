<template>
  <!-- Tags de plusieurs photos d'un coup (sélection d'un album, VoyageConsultPage.vue, ou de « Toutes
       mes photos », MyPhotosPage.vue) : tags à ajouter (gardant ceux déjà présents) et tags déjà sur
       la sélection à retirer, en un seul enregistrement. -->
  <BaseDialog :fullscreen="false" scrollable card-class="rounded-xl" card-style="width: 560px; max-width: 95vw;">
    <template #dialog-text>
      <div class="bulk-tags">
        <div class="bulk-tags__head d-flex align-center justify-space-between ga-3">
          <BaseTypography :text="title" :variant="ITypographyVariant.h3" class="font-weight-bold" />
          <PmIconBtn :icon="mdiClose" label="Fermer" :disabled="isSaving" @click="close()" />
        </div>

        <section>
          <h4 class="bulk-tags__label">Ajouter à {{ count > 1 ? 'toutes ces photos' : 'cette photo' }}</h4>
          <TagInput
            ref="inputRef"
            v-model="toAdd"
            :known="suggestions.known.value"
            :show-counter="false"
            placeholder="Ajouter un tag (mer, montagne, ville…)"
            autofocus
            @pending="hasPendingText = $event"
          />
          <TagSuggestionGroups
            class="mt-3"
            :groups="suggestions.groups.value"
            :exclude="[...toAdd, ...commonTags]"
            :is-loading="suggestions.isLoading.value"
            @add="add"
          />
        </section>

        <section v-if="existing.length">
          <h4 class="bulk-tags__label">
            Déjà sur ces photos <span class="bulk-tags__sub">— touchez pour retirer</span>
          </h4>
          <div class="d-flex flex-wrap ga-1">
            <button
              v-for="item in existing"
              :key="item.tag"
              type="button"
              class="bulk-tags__existing"
              :class="{ 'bulk-tags__existing--removed': toRemove.includes(item.tag) }"
              :aria-pressed="toRemove.includes(item.tag)"
              :aria-label="toRemove.includes(item.tag) ? `Garder ${item.tag}` : `Retirer ${item.tag}`"
              @click="toggleRemove(item.tag)"
            >
              <span>{{ item.tag }}</span>
              <span class="bulk-tags__existing-count">{{ item.count }}/{{ count }}</span>
              <v-icon :icon="toRemove.includes(item.tag) ? mdiUndo : mdiClose" size="14" />
            </button>
          </div>
        </section>

        <p class="bulk-tags__hint">
          Seules vos propres photos sont modifiées. Une photo garde {{ MAX_PHOTO_TAGS }} tags au plus, et une photo de
          votre vitrine au moins un.
        </p>
        <p v-if="error" class="bulk-tags__error" role="alert">{{ error }}</p>

        <div class="bulk-tags__foot d-flex justify-end ga-2">
          <PmBtn variant="outline" text="Annuler" :disabled="isSaving" @click="close()" />
          <PmBtn text="Enregistrer" :loading="isSaving" :disabled="!hasChanges && !hasPendingText" @click="save()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import TagInput from '@/components/app/tags/TagInput.vue'
import TagSuggestionGroups from '@/components/app/tags/TagSuggestionGroups.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useTagSuggestions } from '@/composables/photos/useTagSuggestions'
import useToast from '@/composables/utils/useToast'
import { MAX_PHOTO_TAGS } from '@/constants/tagLimits'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { bulkUpdatePhotoTags, type IBulkTagsResult } from '@/services/photoTagsService'
import useModalStore from '@/stores/modalStore'
import { mdiClose, mdiUndo } from '@mdi/js'
import { computed, onMounted, ref } from 'vue'

const props = defineProps<{
  photos: IPhoto[]
  // Tags proposés d'avance (ex. thèmes de l'album pour ses photos sans tag).
  presetTags?: string[]
  onSaved: (updated: IBulkTagsResult['updated']) => void
}>()

const { close } = useModalStore()
const toast = useToast()
const suggestions = useTagSuggestions()

const dbIds = props.photos.map((p) => p.dbId).filter((id): id is number => id !== undefined)
const count = props.photos.length
const title = count > 1 ? `Tags de ${count.toLocaleString('fr-FR')} photos` : 'Tags de la photo'

const toAdd = ref<string[]>([...(props.presetTags ?? [])])
const toRemove = ref<string[]>([])
const isSaving = ref(false)
const error = ref('')
const inputRef = ref<InstanceType<typeof TagInput>>()
// Un tag en cours de saisie suffit pour enregistrer (il est validé à l'enregistrement).
const hasPendingText = ref(false)

// Tags présents sur la sélection, les plus fréquents d'abord.
const existing = computed(() => {
  const counts = new Map<string, number>()
  for (const photo of props.photos) for (const tag of photo.tags ?? []) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  return [...counts]
    .map(([tag, n]) => ({ tag, count: n }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'fr'))
})
// Déjà sur toutes les photos : inutile de les proposer en ajout.
const commonTags = computed(() => existing.value.filter((e) => e.count === count).map((e) => e.tag))

const hasChanges = computed(() => toAdd.value.length > 0 || toRemove.value.length > 0)

const add = (tag: string) => {
  if (!toAdd.value.includes(tag)) toAdd.value = [...toAdd.value, tag]
  toRemove.value = toRemove.value.filter((t) => t !== tag)
}

const toggleRemove = (tag: string) => {
  toRemove.value = toRemove.value.includes(tag) ? toRemove.value.filter((t) => t !== tag) : [...toRemove.value, tag]
}

onMounted(() => {
  void suggestions.load(dbIds)
})

const plural = (n: number, word: string) => `${n.toLocaleString('fr-FR')} ${word}${n > 1 ? 's' : ''}`

const save = async () => {
  if (inputRef.value?.hasPendingText() && !inputRef.value.commit()) return
  const add = toAdd.value.filter((t) => !toRemove.value.includes(t))
  if (!add.length && !toRemove.value.length) return
  if (!dbIds.length) {
    error.value = 'Ces photos ne peuvent pas être modifiées.'
    return
  }
  error.value = ''
  isSaving.value = true
  try {
    const result = await bulkUpdatePhotoTags(dbIds, add, toRemove.value)
    const notes: string[] = []
    if (result.skipped.full) notes.push(`${plural(result.skipped.full, 'photo')} avec déjà ${MAX_PHOTO_TAGS} tags`)
    if (result.skipped.featured) notes.push(`${plural(result.skipped.featured, 'photo')} de la vitrine sans autre tag`)
    if (result.skipped.notOwned) notes.push(`${plural(result.skipped.notOwned, 'photo')} d’autres membres`)
    const message = result.updated.length
      ? `Tags mis à jour sur ${plural(result.updated.length, 'photo')}.`
      : 'Aucune photo modifiée.'
    const details = notes.length ? ` Inchangées : ${notes.join(', ')}.` : ''
    if (notes.length) toast.displayInfo({ message: message + details })
    else toast.displaySuccess({ message, hideCloseButton: true })
    close()
    props.onSaved(result.updated)
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err)
  } finally {
    isSaving.value = false
  }
}
</script>

<style scoped>
/* BaseDialog ne met aucune marge autour de son contenu (comme ModalPhotoDate). */
.bulk-tags {
  display: flex;
  flex-direction: column;
  gap: 18px;
  box-sizing: border-box;
  padding: 0 22px;
}

/* Le contenu défile (BaseDialog scrollable) : titre et boutons restent collés en haut et en bas,
   « Enregistrer » est donc toujours atteignable sur un petit écran ou clavier ouvert. */
.bulk-tags__head,
.bulk-tags__foot {
  position: sticky;
  z-index: 1;
  margin: 0 -22px;
  padding: 0 22px;
  background: rgb(var(--v-theme-surface));
}

.bulk-tags__head {
  top: 0;
  padding-top: 22px;
  padding-bottom: 4px;
}

.bulk-tags__foot {
  bottom: 0;
  padding-top: 12px;
  padding-bottom: 20px;
}

.bulk-tags__label {
  margin: 0 0 8px;
  font-size: var(--pm-text-sm);
  font-weight: 800;
}

.bulk-tags__sub {
  font-weight: 500;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

/* Tag déjà présent : pastille qui bascule « à retirer » (barrée, rouge). */
.bulk-tags__existing {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px 0 12px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-surface));
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-90));
  font-size: var(--pm-text-xs);
  font-weight: 700;
  cursor: pointer;
}

.bulk-tags__existing:hover {
  border-color: rgb(var(--v-theme-error));
}

.bulk-tags__existing-count {
  font-weight: 500;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  font-variant-numeric: tabular-nums;
}

.bulk-tags__existing--removed {
  border-color: rgb(var(--v-theme-error));
  background: rgba(var(--v-theme-error), var(--pm-alpha-8));
  color: rgb(var(--v-theme-error));
}

.bulk-tags__existing--removed > span:first-child {
  text-decoration: line-through;
}

.bulk-tags__hint {
  margin: 0;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.bulk-tags__error {
  margin: 0;
  font-size: var(--pm-text-sm);
  color: rgb(var(--v-theme-error));
}
</style>
