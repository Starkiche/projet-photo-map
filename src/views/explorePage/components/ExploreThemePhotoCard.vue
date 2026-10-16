<template>
  <div class="theme-photo-card cursor-pointer" @click="openPhotoModal()">
    <v-img :src="photo.url || photo.full" class="theme-photo-card__img" cover>
      <template #placeholder>
        <div class="d-flex align-center justify-center fill-height">
          <v-progress-circular color="grey-lighten-4" indeterminate />
        </div>
      </template>
      <!-- Propriétaire dans une pastille semi-opaque : nom lisible sur n'importe quelle photo (blanc
           fixe : la couleur de thème "white" vaut #1a1a1a en mode sombre). -->
      <div class="theme-photo-card__owner" @click.stop="goToProfile()">
        <v-avatar size="26" :color="photo.ownerAvatarUrl ? undefined : 'primary'">
          <v-img v-if="photo.ownerAvatarUrl" :src="photo.ownerAvatarUrl" cover />
          <span class="theme-photo-card__initial" v-else>{{ ownerInitial }}</span>
        </v-avatar>
        <span class="theme-photo-card__name">{{ ownerName }}</span>
      </div>
    </v-img>
  </div>
</template>

<script setup lang="ts">
import { useOpenFeedPhotoModal } from '@/composables/photos/useOpenFeedPhotoModal'
import router from '@/router'
import RouteName from '@/router/RouteName'
import type { IFeedPhoto } from '@/services/feedService'
import { useAuthStore } from '@/stores/authStore'
import { computed } from 'vue'

// `results` / `index` : liste des résultats affichés et position de cette photo — la photo ouverte
// permet de passer aux résultats suivants / précédents.
const props = defineProps<{ photo: IFeedPhoto; results?: IFeedPhoto[]; index?: number }>()

const authStore = useAuthStore()
const { openFeedPhotoModal, openFeedPhotoList } = useOpenFeedPhotoModal()
const isOwn = computed(() => authStore.currentUsername === props.photo.ownerUsername)

const ownerName = computed(() => props.photo.ownerDisplayName || props.photo.ownerUsername)
const ownerInitial = computed(() => ownerName.value.charAt(0).toUpperCase())

// Pas de carrousel ici : les résultats d'une recherche par tag viennent d'albums différents,
// parcourir "l'album entier" au clic précédent/suivant y montrerait des photos sans rapport avec
// la recherche en cours (bug signalé par l'utilisateur avec des résultats "montagne" mêlant
// plusieurs albums).
const openPhotoModal = () =>
  props.results && props.index !== undefined
    ? openFeedPhotoList(props.results, props.index)
    : openFeedPhotoModal(props.photo, isOwn.value, { carousel: false })

const goToProfile = () => {
  router.push({ name: RouteName.USER_PROFILE, params: { username: props.photo.ownerUsername } })
}
</script>

<style scoped>
/* Format "Unsplash" : grande vignette à proportions naturelles (pas de recadrage carré forcé),
   agencée en cascade façon masonry par le parent (ExploreThemeSearch.vue), plutôt qu'une grille
   régulière de petites vignettes carrées. */
.theme-photo-card {
  border-radius: 12px;
  overflow: hidden;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.theme-photo-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
}

.theme-photo-card__img {
  position: relative;
  width: 100%;
}

.theme-photo-card__owner {
  position: absolute;
  left: 8px;
  bottom: 8px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: calc(100% - 16px);
  padding: 4px 12px 4px 4px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  cursor: pointer;
}

.theme-photo-card__name {
  min-width: 0;
  font-size: 0.85rem;
  font-weight: 600;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.theme-photo-card__initial {
  font-size: 0.75rem;
  font-weight: 700;
  color: #fff;
}
</style>
