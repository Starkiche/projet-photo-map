<template>
  <!-- Tags d'une photo dans une fenêtre : mise en vitrine (au moins un tag requis, enregistré avec la
       mise en vitrine) et, à défaut de saisie sur place, l'action « Tags ». Même saisie et mêmes
       suggestions que dans les détails d'une photo (PhotoTagsField.vue). -->
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: 520px; max-width: 95vw;">
    <template #dialog-text>
      <div class="pa-5 pa-sm-6">
        <div class="d-flex align-center justify-space-between mb-2">
          <BaseTypography :variant="ITypographyVariant.h3" :text="title" class="font-weight-bold" />
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="close()" />
        </div>

        <BaseTypography :text="description" :variant="ITypographyVariant.body2" class="mb-4 text-medium-emphasis" />

        <TagInput
          ref="inputRef"
          v-model="tags"
          :known="suggestions.known.value"
          :allow-long="initialTags"
          placeholder="Ajouter un tag (mer, montagne, ville…)"
          autofocus
        />
        <p v-if="error" class="photo-tags-modal__error" role="alert">{{ error }}</p>

        <TagSuggestionGroups
          class="mt-4"
          :groups="suggestions.groups.value"
          :exclude="tags"
          :is-loading="suggestions.isLoading.value"
          :disabled="tags.length >= MAX_PHOTO_TAGS"
          @add="add"
        />

        <div class="d-flex justify-end ga-3 mt-5">
          <PmBtn variant="outline" text="Annuler" @click="close()" />
          <PmBtn
            :text="isFeaturing ? 'Afficher sur mon profil' : 'Enregistrer'"
            :loading="isSaving"
            @click="confirm()"
          />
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
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { modifyPhotoEndpoint } from '@/services/photosService'
import useModalStore from '@/stores/modalStore'
import useToast from '@/composables/utils/useToast'
import { mdiClose } from '@mdi/js'
import { onMounted, ref, watch } from 'vue'
import { MAX_PHOTO_TAGS } from '@/constants/tagLimits'

const props = defineProps<{
  photoId: number
  // photos.id : suggestions propres à la photo (album, lieux).
  dbId?: number
  folder: string
  initialTags: string[]
  // true : première mise en avant (bascule isDisplayedOnHomePage à true en plus des tags).
  // false : simple édition des tags.
  isFeaturing: boolean
  onConfirmed: (tags: string[]) => void
}>()

const { close } = useModalStore()
const toast = useToast()
const suggestions = useTagSuggestions()

const title = props.isFeaturing
  ? 'Afficher sur mon profil'
  : props.initialTags.length > 0
    ? 'Modifier les tags'
    : 'Ajouter des tags'
const description = props.isFeaturing
  ? 'Ajoutez au moins un tag (mer, montagne, ville…) : il permet de retrouver la photo dans la recherche par thème.'
  : 'Les tags permettent de retrouver cette photo dans la recherche par thème.'
const tags = ref<string[]>([...props.initialTags])
const error = ref('')
const isSaving = ref(false)
const inputRef = ref<InstanceType<typeof TagInput>>()

watch(tags, () => (error.value = ''))

const add = (tag: string) => {
  if (tags.value.length < MAX_PHOTO_TAGS && !tags.value.includes(tag)) tags.value = [...tags.value, tag]
}

onMounted(() => {
  void suggestions.load(props.dbId ? [props.dbId] : [])
})

const confirm = async () => {
  // Tag encore en cours de saisie : validé avec le reste (ou à confirmer s'il ressemble à un autre).
  if (inputRef.value?.hasPendingText() && !inputRef.value.commit()) return
  if (props.isFeaturing && tags.value.length === 0) {
    error.value = 'Au moins un tag est requis pour afficher une photo sur votre profil'
    return
  }
  isSaving.value = true
  try {
    await modifyPhotoEndpoint(props.photoId, props.folder, {
      tags: tags.value,
      ...(props.isFeaturing ? { isDisplayedOnHomePage: true } : {})
    })
    props.onConfirmed(tags.value)
    close()
  } catch (err) {
    toast.displayError({ message: err instanceof Error ? err.message : String(err) })
  } finally {
    isSaving.value = false
  }
}
</script>

<style scoped>
.photo-tags-modal__error {
  margin: 6px 0 0;
  font-size: var(--pm-text-sm);
  color: rgb(var(--v-theme-error));
}
</style>
