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
          rounded
        >
          <!-- Remplace la ligne par défaut (case à cocher + libellé, jugée trop basique) par une
               puce # + coche à droite seulement si sélectionné, fond teinté au survol/sélection.
               `item` ici est déjà la chaîne brute (Vuetify passe `item: item.raw` à ce slot, cf.
               VSelect.js — pas l'objet interne {title, value, raw}, contrairement à d'autres slots
               Vuetify). -->
          <template #item="{ item: tag, props: itemProps }">
            <v-list-item
              v-bind="itemProps"
              :title="undefined"
              class="theme-search-suggestion"
              :class="{ 'theme-search-suggestion--active': selectedTags.includes(tag) }"
            >
              <template #prepend>
                <v-icon :icon="mdiPound" size="16" class="theme-search-suggestion-icon" />
              </template>
              <span class="theme-search-suggestion-text">{{ tag }}</span>
              <template #append>
                <v-icon v-if="selectedTags.includes(tag)" :icon="mdiCheck" size="16" color="primary" />
              </template>
            </v-list-item>
          </template>
        </v-combobox>
        <BaseTypography
          text="Un tag peut contenir des espaces (ex : « coucher de soleil »). Seule une virgule sépare deux tags."
          :variant="ITypographyVariant.caption"
          class="mt-1 text-medium-emphasis font-italic"
          style="font-size: 0.7rem"
        />
      </div>
    </div>

    <!-- Suggestions de tags populaires, défilement continu droite → gauche (jamais interactif au
         clavier/lecteur d'écran, purement une invitation à cliquer) — s'arrête au survol pour
         faciliter le clic. Masqué tant que la liste n'est pas chargée, et une fois qu'au moins un
         tag est sélectionné (l'utilisateur regarde alors les résultats, plus les suggestions). -->
    <div v-if="popularTags.length && selectedTags.length === 0" class="theme-marquee mb-6">
      <div v-for="track in 2" :key="track" class="theme-marquee-track" :aria-hidden="track === 2">
        <button
          v-for="(tag, index) in popularTags"
          :key="`${track}-${tag}`"
          type="button"
          class="theme-marquee-tag"
          :style="{ background: gradientFor(index) }"
          :tabindex="track === 2 ? -1 : 0"
          @click="addTag(tag)"
        >
          {{ tag }}
        </button>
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
        <div v-for="(photo, index) in photos" :key="photo.dbId ?? `${photo.folder}-${photo.id}`" class="theme-masonry__item">
          <ExploreThemePhotoCard :photo="photo" :results="photos" :index="index" />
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
import { mdiCheck, mdiPound, mdiTagOutline } from '@mdi/js'
import { computed, onMounted, ref, watch } from 'vue'
import ExploreThemePhotoCard from './ExploreThemePhotoCard.vue'

// Cycle de dégradés gris (demande explicite : pas de couleur) pour les puces du bandeau défilant —
// légère variation de nuance entre puces plutôt qu'un aplat unique. Valeurs fixes (pas des
// couleurs de thème type grey700/black500) : ces dernières s'inversent entre thème clair/sombre
// (cf. vuetify.ts), un gradient "toujours gris" ne doit pas se retrouver presque blanc en mode
// sombre — même choix déjà fait pour les couleurs de palier des badges (ProfileBadges.vue).
const MARQUEE_GRADIENTS = [
  'linear-gradient(135deg, #6b6b6b, #3a3a3a)',
  'linear-gradient(135deg, #7d7d7d, #4a4a4a)',
  'linear-gradient(135deg, #595959, #2c2c2c)'
]
const gradientFor = (index: number) => MARQUEE_GRADIENTS[index % MARQUEE_GRADIENTS.length]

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

// Clic sur une puce du bandeau défilant : ajoute le tag comme s'il avait été saisi dans le champ
// (même `selectedTags`, donc même recherche déclenchée par le watcher ci-dessus).
const addTag = (tag: string) => {
  if (!selectedTags.value.includes(tag)) {
    selectedTags.value = [...selectedTags.value, tag]
  }
}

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

/* Bandeau de tags défilant en continu, droite → gauche : 2 copies identiques du même contenu
   côte à côte, animées ensemble sur exactement 100% de la largeur d'UNE copie — boucle sans
   accroc, motif classique. Masque en fondu sur les bords pour que l'entrée/sortie ne soit pas
   une coupure nette. */
.theme-marquee {
  display: flex;
  overflow: hidden;
  -webkit-mask-image: linear-gradient(to right, transparent, black 6%, black 94%, transparent);
  mask-image: linear-gradient(to right, transparent, black 6%, black 94%, transparent);
}

.theme-marquee-track {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 10px;
  padding-right: 10px;
  animation: theme-marquee-scroll 32s linear infinite;
}

.theme-marquee:hover .theme-marquee-track {
  animation-play-state: paused;
}

@keyframes theme-marquee-scroll {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(-100%);
  }
}

.theme-marquee-tag {
  flex-shrink: 0;
  border: none;
  border-radius: 999px;
  padding: 6px 16px;
  font-size: 0.8rem;
  font-weight: 600;
  color: #fff;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
  cursor: pointer;
  transition: transform 0.15s ease;
}

.theme-marquee-tag:hover {
  transform: translateY(-1px);
}
</style>

<!-- Non scopé, volontairement : le menu déroulant de v-combobox (slot #item) est téléporté hors de
     l'arbre DOM de ce composant par v-menu/v-overlay (même contrainte que AuthModal.vue/
     ModalPageTutorial.vue) — un <style scoped> ne l'atteindrait jamais. Classes suffisamment
     spécifiques pour ne pas fuiter sur le reste de l'app. -->
<style>
.theme-search-suggestion {
  border-radius: 8px;
  margin: 2px 6px;
}

.theme-search-suggestion .theme-search-suggestion-icon {
  opacity: 0.6;
}

.theme-search-suggestion-text {
  font-size: 0.9rem;
}

.theme-search-suggestion--active {
  background: rgba(var(--v-theme-primary), 0.1);
}

.theme-search-suggestion--active .theme-search-suggestion-text {
  font-weight: 600;
  color: rgb(var(--v-theme-primary));
}

.theme-search-suggestion--active .theme-search-suggestion-icon {
  opacity: 1;
  color: rgb(var(--v-theme-primary));
}
</style>
