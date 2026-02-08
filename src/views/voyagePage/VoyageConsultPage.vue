<template>
  <div class="px-5 d-flex flex-column" style="min-height: calc(100vh - 64px)">
    <v-container fluid class="pa-0 ma-0">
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
          <v-col class="pa-3">
            <VoyageConsultActionBar :folder="folder" />
          </v-col>
        </v-row>

        <v-row>
          <v-col v-for="column in allColumns" :key="column.id" class="my-5" cols="4" sm="6" md="4">
            <v-card v-for="photo in column.col" :key="photo.id" color="transparent">
              <v-img
                @click="openPhoto(photo)"
                :max-width="isPictureVertical(photo) ? 250 : 350"
                class="mx-auto my-5 cursor-pointer"
                :src="photo.thumb"
                :alt="photo.title"
                cover
                lazy-src="https://picsum.photos/id/11/100/60"
              >
                <template v-slot:placeholder>
                  <div class="d-flex align-center justify-center fill-height">
                    <v-progress-circular color="grey-lighten-4" indeterminate></v-progress-circular>
                  </div>
                </template>
              </v-img>
            </v-card>
          </v-col>
        </v-row>
      </div>
    </v-container>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { isPictureVertical } from '@/helpers/Photo.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IPhoto } from '@/interfaces/Photo'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { loadSpecificFolderPhotos } from '@/services/photosService'
import useModalStore from '@/stores/modalStore'
import { mdiAlertCircleOutline, mdiKeyboardReturn } from '@mdi/js'
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import ModalOpenPhoto from '../homePage/components/ModalOpenPhoto.vue'
import VoyageConsultActionBar from './components/VoyageConsultActionBar.vue'

const route = useRoute()

const photos = ref<IPhoto[]>([])
const modalStore = useModalStore()
const errorMessage = ref<string>('')

const folder = computed(() => String(route.params.folder ?? ''))

const allColumns = computed(() => [
  { id: 1, col: photos.value.filter((_, i) => i % 3 === 0) },
  { id: 2, col: photos.value.filter((_, i) => i % 3 === 1) },
  { id: 3, col: photos.value.filter((_, i) => i % 3 === 2) }
])

const openPhoto = (photo: IPhoto) => {
  const index = photos.value.findIndex((p) => p.id === photo.id)
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: {
      photos: photos.value,
      index: index
    }
  })
}

const assignIncrementalIds = (photos: IPhoto[]): IPhoto[] => {
  return photos.map((photo, index) => ({
    ...photo,
    id: index + 1
  }))
}

const goToVoyagesList = async () => {
  await router.push({
    name: RouteName.VOYAGES
  })
}

onMounted(async () => {
  try {
    const photosData = await loadSpecificFolderPhotos(folder.value)
    photos.value = assignIncrementalIds(photosData)
  } catch (error) {
    if (String(error).includes('not valid JSON')) {
      errorMessage.value = "Ce voyage n'existe pas ou n'a pas pu être récupéré"
    }
  }
})
</script>

<style>
.v-card-title {
  width: 100%;
  text-align: center;
  justify-content: center;
  padding: 0.5rem 0;
}
</style>
