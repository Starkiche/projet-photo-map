<template>
  <div class="theme-photo-card cursor-pointer" @click="openPhotoModal()">
    <v-img :src="photo.url || photo.full" class="theme-photo-card__img" cover>
      <template #placeholder>
        <div class="d-flex align-center justify-center fill-height">
          <v-progress-circular color="grey-lighten-4" indeterminate />
        </div>
      </template>
      <div class="theme-photo-card__owner d-flex align-center ga-2 pa-3 cursor-pointer" @click.stop="goToProfile()">
        <v-avatar size="28" :color="photo.ownerAvatarUrl ? undefined : 'primary'">
          <v-img v-if="photo.ownerAvatarUrl" :src="photo.ownerAvatarUrl" cover />
          <span v-else class="text-caption font-weight-bold text-white">{{ ownerInitial }}</span>
        </v-avatar>
        <BaseTypography :text="ownerName" :variant="ITypographyVariant.body2" text-color="white" class="font-weight-semiBold text-truncate" />
      </div>
    </v-img>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useOpenFeedPhotoModal } from '@/composables/photos/useOpenFeedPhotoModal'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import type { IFeedPhoto } from '@/services/feedService'
import { useAuthStore } from '@/stores/authStore'
import { computed } from 'vue'

const props = defineProps<{ photo: IFeedPhoto }>()

const authStore = useAuthStore()
const { openFeedPhotoModal } = useOpenFeedPhotoModal()
const isOwn = computed(() => authStore.currentUsername === props.photo.ownerUsername)

const ownerName = computed(() => props.photo.ownerDisplayName || props.photo.ownerUsername)
const ownerInitial = computed(() => ownerName.value.charAt(0).toUpperCase())

// Pas de carrousel ici : les résultats d'une recherche par tag viennent d'albums différents,
// parcourir "l'album entier" au clic précédent/suivant y montrerait des photos sans rapport avec
// la recherche en cours (bug signalé par l'utilisateur avec des résultats "montagne" mêlant
// plusieurs albums).
const openPhotoModal = () => openFeedPhotoModal(props.photo, isOwn.value, { carousel: false })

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
  left: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.65), transparent);
}
</style>
