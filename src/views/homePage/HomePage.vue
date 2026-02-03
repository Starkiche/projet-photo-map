<template>
  <div class="px-5">
    <div class="text-center my-12">
      <BaseTypography class="text-black300 font-weight-bold" text="Martin Couderc" :variant="ITypographyVariant.h2" />
    </div>
    <v-container fluid>
      <v-row>
        <v-col class="my-5" cols="4" sm="6" md="4">
          <v-card v-for="photo in col1" :key="photo.id" class="mx-4 cursor-pointer" @click="openPhoto(photo)">
            <v-img
              :max-width="isPictureVertical(photo) ? 250 : 350"
              class="mx-auto my-5"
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
            <v-card-title class="justify-center text-center">{{ photo.title }}</v-card-title>
          </v-card>
        </v-col>

        <v-col class="my-5" cols="12" sm="6" md="4">
          <v-card v-for="photo in col2" :key="photo.id" class="mx-4 cursor-pointer" @click="openPhoto(photo)">
            <v-img
              :max-width="isPictureVertical(photo) ? 250 : 350"
              class="mx-auto my-5"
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
            <v-card-title class="justify-center text-center">{{ photo.title }}</v-card-title>
          </v-card>
        </v-col>

        <v-col class="my-5" cols="12" sm="6" md="4">
          <v-card v-for="photo in col3" :key="photo.id" class="mx-4 cursor-pointer" @click="openPhoto(photo)">
            <v-img
              :max-width="isPictureVertical(photo) ? 250 : 350"
              class="mx-auto my-5"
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
            <v-card-title class="justify-center text-center bg-transparent">{{ photo.title }}</v-card-title>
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
import { loadMarseillePhotos, type IPhoto } from '@/services/photosService'
import useModalStore from '@/stores/modalStore'
import { computed, onMounted, ref } from 'vue'
import ModalOpenPhoto from './components/ModalOpenPhoto.vue'

const photos = ref<IPhoto[]>([])
const modalStore = useModalStore()

const col1 = computed(() => photos.value.filter((_, i) => i % 3 === 0))
const col2 = computed(() => photos.value.filter((_, i) => i % 3 === 1))
const col3 = computed(() => photos.value.filter((_, i) => i % 3 === 2))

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
onMounted(async () => {
  photos.value = await loadMarseillePhotos()
})
</script>

<style>
.v-card-title {
  width: 100%;
  text-align: center;
  justify-content: center;
  padding: 0.5rem 0; /* optionnel, pour espacer un peu du bas de l'image */
}
</style>
