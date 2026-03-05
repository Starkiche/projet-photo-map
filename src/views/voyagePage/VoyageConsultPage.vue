<template>
  <div class="px-5 d-flex flex-column" style="min-height: calc(100vh - 64px)" ref="mainContainer">
    <v-container fluid class="pa-0 mb-5">
      <div v-if="errorMessage" class="d-flex flex-column align-center justify-center my-12">
        <div class="d-flex flex-row align-center justify-center mb-3">
          <v-icon :icon="mdiAlertCircleOutline" color="red500" size="large" />
          <BaseTypography
            class="mx-3 text-red500 font-weight-bold"
            :text="errorMessage"
            :variant="ITypographyVariant.h2"
          />
        </div>
        <BaseBtnSecondary
          :prepend-icon="mdiKeyboardReturn"
          text="Retourner à la liste des voyages"
          @click="goToVoyagesList()"
        />
      </div>
      <div v-else>
        <v-row>
          <v-col class="pa-3 justify-center align-center">
            <VoyageConsultActionBar :voyage-info="voyageInfo" :photos="photos" />
          </v-col>
        </v-row>

        <v-row v-if="isAuthenticated">
          <v-col class="d-flex justify-center my-5">
            <BaseBtnPrimary :prepend-icon="mdiPlus" text="Ajouter des photos" @click="addPhotos()" />
          </v-col>
        </v-row>

        <div class="masonry-container">
          <div v-for="photo in photos" :key="photo.id" class="masonry-item position-relative">
            <div :style="{ maxWidth: getPhotoWidthFromSizeLevel(photo) + 'px', margin: '20px auto' }">
              <v-img
                class="cursor-pointer"
                @click="openPhoto(photo)"
                :src="photo.full"
                :alt="photo.title"
                cover
                eager
                @load="onImageSettled"
                @error="onImageSettled"
              />
            </div>
            <div v-if="isAuthenticated">
              <v-icon
                class="delete-photo-btn border"
                color="primary"
                @click.stop="deletePhoto(photo)"
                style="position: absolute; top: 10px; right: 10px; z-index: 10"
                :icon="mdiDelete"
              />
              <v-icon
                class="edit-photo-btn mt-2 border"
                color="primary"
                @click.stop="editPhoto(photo)"
                :icon="mdiPencil"
                style="position: absolute; top: 50px; right: 10px; z-index: 10"
              />
            </div>
          </div>
        </div>
      </div>
    </v-container>
    <v-btn :icon="mdiChevronUp" class="scroll-to-top" variant="elevated" color="primary" @click="scrollToTop()" />
  </div>
</template>

<script setup lang="ts">
import { mdiDelete, mdiPencil, mdiPlus } from '@mdi/js'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { getPhotoWidthFromSizeLevel } from '@/helpers/Photo.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IPhoto } from '@/interfaces/IPhoto'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { mdiAlertCircleOutline, mdiKeyboardReturn, mdiChevronUp } from '@mdi/js'
import { computed, onActivated, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import ModalOpenPhoto from '../mainPicturesPage/components/ModalOpenPhoto.vue'
import VoyageConsultActionBar from './components/VoyageConsultActionBar.vue'
import { useConsultVoyage } from '@/composables/voyages/useConsultVoyage'
import type { IVoyage } from '../voyagesPage/interfaces/IVoyage'
import ModalDeletePhoto from '../voyagesPage/components/ModalDeletePhoto.vue'
import ModalEditPhoto from '../voyagesPage/components/ModalEditPhoto.vue'
import ModalAddPhotos from './components/ModalAddPhotos.vue'
import { useAuthStore } from '@/stores/authStore'

const route = useRoute()
const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)

const photos = ref<IPhoto[]>([])
const mainContainer = ref<HTMLDivElement | null>(null)
const modalStore = useModalStore()
const loaderStore = useLoaderStore()
const errorMessage = ref<string>('')
const voyageInfo = ref<IVoyage>()

const { getVoyagePhotos, getVoyageBannerInfos } = useConsultVoyage()

const settledCount = ref(0)
let loaderTimeout: ReturnType<typeof setTimeout> | null = null

const onImageSettled = () => {
  settledCount.value++
  if (settledCount.value >= photos.value.length) {
    if (loaderTimeout) clearTimeout(loaderTimeout)
    loaderStore.hide()
  }
}

const startLoader = (count: number) => {
  settledCount.value = 0
  if (!count) {
    loaderStore.hide()
    return
  }
  loaderStore.show()
  loaderTimeout = setTimeout(() => loaderStore.hide(), 10_000)
}

// Suppression d'une photo
const deletePhoto = async (photo: IPhoto) => {
  modalStore.open({
    component: ModalDeletePhoto,
    componentProps: {
      photo: photo,
      folder: folder
    }
  })
}

// Édition d'une photo
const editPhoto = (photo: IPhoto) => {
  modalStore.open({
    component: ModalEditPhoto,
    componentProps: {
      photo: photo,
      folder: folder.value,
      onPhotoUpdated: (updatedPhoto: IPhoto) => {
        const index = photos.value.findIndex((p) => p.id === updatedPhoto.id)
        if (index !== -1) {
          photos.value[index] = { ...updatedPhoto }
        }
      }
    }
  })
}

// Ajout de photos
const addPhotos = () => {
  modalStore.open({
    component: ModalAddPhotos,
    componentProps: {
      voyageId: voyageInfo.value?.id
    }
  })
}

const folder = computed(() => String(route.params.folder ?? ''))

const loadVoyageData = async (folderValue: string) => {
  if (!folderValue) {
    return
  }
  try {
    voyageInfo.value = await getVoyageBannerInfos(folderValue)
    photos.value = await getVoyagePhotos(folderValue)
    startLoader(photos.value.length)
  } catch (error) {
    loaderStore.hide()
    if (String(error).includes('not valid JSON')) {
      errorMessage.value = "Ce voyage n'existe pas ou n'a pas pu être récupéré"
    }
  }
}

const openPhoto = (photo: IPhoto) => {
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: {
      photos: photos.value,
      title: photo.title
    }
  })
}

const goToVoyagesList = async () => {
  await router.push({
    name: RouteName.VOYAGES
  })
}

const scrollToTop = () => {
  if (mainContainer.value) {
    mainContainer.value.scrollIntoView({ behavior: 'smooth', block: 'start' })
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

onMounted(async () => {
  await loadVoyageData(folder.value)
  scrollToTop()
})

onActivated(() => {
  loaderStore.hide()
})

onUnmounted(() => {
  if (loaderTimeout) {
    clearTimeout(loaderTimeout)
  }
})

watch(folder, async (newFolder) => {
  await loadVoyageData(newFolder)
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
}

.masonry-item {
  break-inside: avoid;
  margin-bottom: 20px;
}

.scroll-to-top {
  position: fixed !important;
  bottom: 30px !important;
  right: 30px !important;
  z-index: 1000 !important;
}

@media (max-width: 1023px) {
  .scroll-to-top {
    bottom: 86px !important;
  }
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
