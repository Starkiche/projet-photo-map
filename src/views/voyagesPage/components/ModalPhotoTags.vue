<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: 480px; max-width: 95vw;">
    <template #dialog-text>
      <div class="pa-6">
        <div class="d-flex align-center justify-space-between mb-4">
          <BaseTypography :variant="ITypographyVariant.h3" :text="title" class="font-weight-bold" />
          <v-btn :icon="mdiClose" variant="text" size="small" @click="close()" />
        </div>

        <BaseTypography
          :text="description"
          :variant="ITypographyVariant.body2"
          class="mb-4 text-medium-emphasis"
        />

        <v-combobox
          v-model="tags"
          :items="suggestions"
          label="Tags"
          multiple
          chips
          closable-chips
          clearable
          :delimiters="[',']"
          density="comfortable"
          variant="outlined"
          :error-messages="error"
          @update:model-value="error = ''"
        />
        <BaseTypography
          text="Un tag peut contenir des espaces (ex : « coucher de soleil »). Seule une virgule sépare deux tags."
          :variant="ITypographyVariant.caption"
          class="mt-1 text-medium-emphasis font-italic"
          style="font-size: 0.7rem"
        />

        <div class="d-flex justify-end ga-3 mt-4">
          <BaseBtnPrimary variant="outlined" text="Annuler" @click="close()" />
          <BaseBtnPrimary text="Confirmer" :loading="isSaving" @click="confirm()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { getPopularPhotoTags, modifyPhotoEndpoint } from '@/services/photosService'
import useModalStore from '@/stores/modalStore'
import useToast from '@/composables/utils/useToast'
import { mdiClose } from '@mdi/js'
import { onMounted, ref } from 'vue'

const props = defineProps<{
  photoId: number
  folder: string
  initialTags: string[]
  // true : première mise en avant (bascule isDisplayedOnHomePage à true en plus des tags).
  // false : simple édition des tags d'une photo déjà à la une.
  isFeaturing: boolean
  onConfirmed: (tags: string[]) => void
}>()

const { close } = useModalStore()
const toast = useToast()

const title = props.isFeaturing
  ? 'Afficher sur mon profil'
  : props.initialTags.length > 0
    ? 'Modifier les tags'
    : 'Ajouter des tags'
const description = props.isFeaturing
  ? 'Au moins un tag est requis pour afficher une photo dans la vitrine de votre profil (ex : mer, montagne, ville...). Ils permettent de la retrouver dans la recherche par thème.'
  : 'Les tags permettent de retrouver cette photo dans la recherche par thème (ex : mer, montagne, ville...). Au moins un tag est requis.'
const tags = ref<string[]>([...props.initialTags])
const suggestions = ref<string[]>([])
const error = ref('')
const isSaving = ref(false)

onMounted(async () => {
  suggestions.value = await getPopularPhotoTags()
})

const confirm = async () => {
  const cleaned = [...new Set(tags.value.map((t) => t.trim().toLowerCase()).filter(Boolean))]
  if (cleaned.length === 0) {
    error.value = 'Au moins un tag est requis'
    return
  }
  isSaving.value = true
  try {
    await modifyPhotoEndpoint(props.photoId, props.folder, {
      tags: cleaned,
      ...(props.isFeaturing ? { isDisplayedOnHomePage: true } : {})
    })
    props.onConfirmed(cleaned)
    close()
  } catch (err) {
    toast.displayError({ message: err instanceof Error ? err.message : String(err) })
  } finally {
    isSaving.value = false
  }
}
</script>
