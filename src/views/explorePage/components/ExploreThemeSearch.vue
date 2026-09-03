<template>
  <div>
    <div class="d-flex justify-center mb-4">
      <div style="width: min(500px, 100%)">
        <v-combobox
          v-model="selectedTags"
          v-model:search="tagSearchText"
          :items="tagSuggestions"
          label="Rechercher des tags"
          hint="Combinaison en ET : les photos doivent avoir tous les tags saisis"
          persistent-hint
          multiple
          chips
          closable-chips
          clearable
          :delimiters="[',']"
          :prepend-inner-icon="mdiTagOutline"
          density="comfortable"
          variant="outlined"
        />
        <BaseTypography
          text="Un tag peut contenir des espaces (ex : « coucher de soleil »). Seule une virgule sépare deux tags."
          :variant="ITypographyVariant.caption"
          class="mt-1 text-medium-emphasis font-italic"
          style="font-size: 0.7rem"
        />
      </div>
    </div>

    <div v-if="activeTags.length === 0" class="text-center py-8">
      <BaseTypography text="Choisissez un ou plusieurs tags ci-dessus pour voir les photos correspondantes" :variant="ITypographyVariant.body2" class="text-medium-emphasis" />
    </div>

    <div v-else-if="isLoading && photos.length === 0" class="d-flex justify-center py-8">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <div v-else-if="photos.length === 0" class="text-center py-8">
      <BaseTypography :text="`Aucune photo avec ${activeTagsLabel}`" :variant="ITypographyVariant.body1" class="text-medium-emphasis" />
    </div>

    <template v-else>
      <div class="theme-masonry">
        <div v-for="photo in photos" :key="photo.dbId ?? `${photo.folder}-${photo.id}`" class="theme-masonry__item">
          <ExploreThemePhotoCard :photo="photo" />
        </div>
      </div>

      <div v-if="hasMore()" class="d-flex justify-center mt-6">
        <BaseBtnPrimary text="Charger plus" variant="outlined" :loading="isLoading" @click="loadMore()" />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useTagSearch } from '@/composables/feed/useTagSearch'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { mdiTagOutline } from '@mdi/js'
import { computed, onMounted, ref, watch } from 'vue'
import ExploreThemePhotoCard from './ExploreThemePhotoCard.vue'

const { isLoading, photos, popularTags, activeTags, hasMore, loadPopularTags, search, loadMore } = useTagSearch()

const selectedTags = ref<string[]>([])
const tagSearchText = ref('')
let debounceTimeout: ReturnType<typeof setTimeout> | null = null

// Aucune proposition tant que rien n'est tapé (liste des 30 tags populaires jugée trop longue à
// afficher d'un bloc) — dès 2 caractères, on ne propose que les tags qui matchent réellement.
const tagSuggestions = computed(() => {
  const query = tagSearchText.value.trim().toLowerCase()
  if (query.length < 2) return []
  return popularTags.value.filter((tag) => tag.toLowerCase().includes(query))
})

watch(selectedTags, (tags) => {
  if (debounceTimeout) clearTimeout(debounceTimeout)
  debounceTimeout = setTimeout(() => search(tags), 300)
}, { deep: true })

const activeTagsLabel = computed(() =>
  activeTags.value.length === 1 ? `le tag « ${activeTags.value[0]} »` : `la combinaison ${activeTags.value.map((t) => `« ${t} »`).join(' + ')}`
)

onMounted(() => {
  loadPopularTags()
})
</script>

<style scoped>
/* Cascade façon Unsplash (colonnes CSS, même motif que MainPicturesPage.vue) plutôt qu'une grille
   régulière de petites vignettes carrées — chaque photo garde ses proportions naturelles, les
   colonnes se comblent en cascade. */
.theme-masonry {
  column-count: 3;
  column-gap: 20px;
}

.theme-masonry__item {
  break-inside: avoid;
  margin-bottom: 20px;
}

@media (max-width: 1200px) {
  .theme-masonry {
    column-count: 2;
  }
}

@media (max-width: 600px) {
  .theme-masonry {
    column-count: 1;
  }
}
</style>
