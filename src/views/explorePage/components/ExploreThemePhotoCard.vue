<template>
  <div class="theme-photo-card cursor-pointer" @click="openPhotoModal()">
    <v-img :src="photo.url || photo.full" class="theme-photo-card__img" cover>
      <template #placeholder>
        <div class="d-flex align-center justify-center fill-height">
          <v-progress-circular color="grey-lighten-4" indeterminate />
        </div>
      </template>
      <!-- Pas de pastille du propriétaire sur la vignette (demande explicite) : il est affiché dans
           le détail de la photo (PhotoInfo, via ownerOf de useOpenFeedPhotoModal). -->
    </v-img>
  </div>
</template>

<script setup lang="ts">
import { useOpenFeedPhotoModal } from '@/composables/photos/useOpenFeedPhotoModal'
import type { IFeedPhoto } from '@/services/feedService'
import { useAuthStore } from '@/stores/authStore'
import { computed } from 'vue'

// `results` / `index` : liste des résultats affichés et position de cette photo — la photo ouverte
// permet de passer aux résultats suivants / précédents.
const props = defineProps<{ photo: IFeedPhoto; results?: IFeedPhoto[]; index?: number }>()

const authStore = useAuthStore()
const { openFeedPhotoModal, openFeedPhotoList } = useOpenFeedPhotoModal()
const isOwn = computed(() => authStore.currentUsername === props.photo.ownerUsername)

// Pas de carrousel ici : les résultats d'une recherche par tag viennent d'albums différents,
// parcourir "l'album entier" au clic précédent/suivant y montrerait des photos sans rapport avec
// la recherche en cours (bug signalé par l'utilisateur avec des résultats "montagne" mêlant
// plusieurs albums).
const openPhotoModal = () =>
  props.results && props.index !== undefined
    ? openFeedPhotoList(props.results, props.index)
    : openFeedPhotoModal(props.photo, isOwn.value, { carousel: false })
</script>

<style scoped>
/* Format "Unsplash" : grande vignette à proportions naturelles (pas de recadrage carré forcé),
   agencée en cascade façon masonry par le parent (ExploreThemeSearch.vue), plutôt qu'une grille
   régulière de petites vignettes carrées. */
.theme-photo-card {
  border-radius: var(--pm-radius-md);
  overflow: hidden;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.theme-photo-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--pm-shadow-md);
}

.theme-photo-card__img {
  position: relative;
  width: 100%;
}

</style>
