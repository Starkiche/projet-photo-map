<template>
  <div class="px-5">
    <div class="d-flex flex-column text-center my-12">
      <BaseTypography
        class="text-black300 font-weight-bold"
        text="Martin Couderc"
        :variant="ITypographyVariant.body1"
      />
    </div>
    <v-container fluid class="pa-0 ma-0">
      <BaseTypography
        class="text-black300 text-center font-weight-bold my-5"
        text="Photos à la une"
        :variant="ITypographyVariant.h1"
      />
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
    </v-container>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { isPictureVertical } from '@/helpers/Photo.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { loadMarseillePhotos, loadTurinPhotos, type IPhoto } from '@/services/photosService'
import useModalStore from '@/stores/modalStore'
import { computed, onMounted, ref } from 'vue'
import ModalOpenPhoto from './components/ModalOpenPhoto.vue'

const photos = ref<IPhoto[]>([])
const modalStore = useModalStore()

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

onMounted(async () => {
  const photosMarseille = await loadMarseillePhotos()
  const photosTurin = await loadTurinPhotos()

  const mergedPhotos = [
    ...photosMarseille.filter((photo) => photo.isDisplayedOnHomePage),
    ...photosTurin.filter((photo) => photo.isDisplayedOnHomePage)
  ]

  photos.value = assignIncrementalIds(mergedPhotos)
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
