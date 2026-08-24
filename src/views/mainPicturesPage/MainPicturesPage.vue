<template>
  <div class="px-5">
    <div class="d-flex flex-column text-center my-12">
      <BaseTypography class="text-black300 font-weight-bold" :text="username" :variant="ITypographyVariant.body1" />
    </div>
    <v-container fluid class="pa-0 ma-0">
      <BaseTypography
        class="text-black300 text-center font-weight-bold my-5"
        text="Photos à la une"
        :variant="ITypographyVariant.h1"
      />
      <div v-if="isLoading" class="d-flex justify-center py-8">
        <v-progress-circular indeterminate color="primary" />
      </div>
      <EmptyState
        v-else-if="!photos.length"
        :icon="mdiImageOffOutline"
        title="Aucune photo à la une pour l'instant"
        :subtitle="
          isOwnProfile
            ? 'Ajoutez un album puis marquez vos meilleures photos comme \'à la une\' pour les voir apparaître ici.'
            : undefined
        "
        :cta-text="isOwnProfile ? 'Créer un album' : undefined"
        :cta-icon="mdiPlus"
        @cta-click="openAddVoyageModal"
      />
      <div v-else class="masonry-container">
        <v-card v-for="photo in photos" :key="photo.title" color="transparent" class="masonry-item">
          <div :style="{ maxWidth: getPhotoDisplayWidth(photo) + 'px', margin: '0 auto' }">
            <v-img
              @click="openPhoto(photo)"
              class="cursor-pointer"
              :src="photo.url || photo.full"
              :alt="photo.title"
              cover
              eager
            >
              <template v-slot:placeholder>
                <div class="d-flex align-center justify-center fill-height">
                  <v-progress-circular color="grey-lighten-4" indeterminate></v-progress-circular>
                </div>
              </template>
            </v-img>
          </div>
        </v-card>
      </div>
    </v-container>
  </div>
  <ScrollToTopButton />
  <HelpButton v-if="isOwnProfile" page-key="mainPictures" />
</template>

<script setup lang="ts">
import EmptyState from '@/components/app/EmptyState.vue'
import HelpButton from '@/components/app/HelpButton.vue'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useGetHomePagePhotos } from '@/composables/photos/useGetHomePagePhotos'
import { getPhotoDisplayWidth } from '@/helpers/Photo.helper'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import ModalOpenPhoto from './components/ModalOpenPhoto.vue'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { mdiImageOffOutline, mdiPlus } from '@mdi/js'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'

const { username } = defineProps<{ username: string }>()

const photos = ref<IPhoto[]>([])
const isLoading = ref(true)
const modalStore = useModalStore()
const loaderStore = useLoaderStore()
const authStore = useAuthStore()
const { getHomePagePhotos } = useGetHomePagePhotos()

const isOwnProfile = computed(() => authStore.currentUsername === username)

const openPhoto = (photo: IPhoto) => {
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: {
      photos: photos.value,
      title: photo.title,
      isOwnContent: isOwnProfile.value
    }
  })
}

const shuffleArray = <T,>(array: T[]): T[] => {
  const shuffled = [...array]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = shuffled[i]!
    shuffled[i] = shuffled[j]!
    shuffled[j] = temp
  }
  return shuffled
}

const openAddVoyageModal = () => {
  if (!isOwnProfile.value) return
  router.push({ name: RouteName.ADD_ALBUM, params: { username } })
}

// Cette page n'affiche que des photos "à la une" — quand PhotoInfo.vue (dans le modal d'ouverture,
// qui n'a pas accès à `photos`) en retire une, on la retire ici de la liste plutôt que d'attendre
// un rechargement complet de la page.
const onPhotoUpdated = (payload: unknown) => {
  const { photo: updatedPhoto } = payload as { folder: string; photo: IPhoto }
  if (updatedPhoto.isDisplayedOnHomePage) return
  photos.value = photos.value.filter((p) => p.dbId !== updatedPhoto.dbId)
}

bus.on(EventBusName.PHOTO_UPDATED, onPhotoUpdated)
onUnmounted(() => bus.off(EventBusName.PHOTO_UPDATED, onPhotoUpdated))

onMounted(async () => {
  loaderStore.show()
  try {
    const homePagePhotos = await getHomePagePhotos(username)
    photos.value = shuffleArray(homePagePhotos)
  } catch {
    // l'erreur est déjà affichée via toast dans useGetHomePagePhotos
  }
  isLoading.value = false
  loaderStore.hide()
})
</script>

<style>
.v-card-title {
  width: 100%;
  text-align: center;
  justify-content: center;
  padding: 0.5rem 0;
}

.masonry-container {
  column-count: 3;
  column-gap: 20px;
  padding: 0 20px;
  margin-bottom: 2%;
}

.masonry-item {
  break-inside: avoid;
  margin-bottom: 20px;
}

@media (max-width: 1200px) {
  .masonry-container {
    column-count: 2;
  }
}

@media (max-width: 600px) {
  .masonry-container {
    column-count: 1;
  }
}

</style>
