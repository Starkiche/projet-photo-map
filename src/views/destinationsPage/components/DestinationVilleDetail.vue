<template>
  <div>
    <div v-if="isAuthenticated" class="d-flex justify-end mb-2">
      <BaseBtnPrimary text="Modifier" @click="openModify" />
    </div>
    <v-row class="mt-2 d-flex align-center justify-center">
      <!-- Photo -->
      <v-col v-if="lieu.photo" cols="8">
        <v-img :src="lieu.photo" max-height="600" class="rounded mb-4" cover />
      </v-col>
    </v-row>

    <v-divider color="primary" :content-offset="[12, 2.5]" opacity="1" thickness="2">
      <v-avatar class="border border-primary border-opacity-100" :icon="mdiHelp" size="36" />
    </v-divider>
    <BaseTypography
      :variant="ITypographyVariant.h2"
      text="Informations sur la ville"
      text-color="primary"
      class="font-weight-semiBold my-2 text-center"
    />

    <v-row class="mt-5 mx-2">
      <!-- Statistiques -->
      <v-col cols="12" md="4">
        <BaseTypography
          :variant="ITypographyVariant.body1"
          text="STATISTIQUES"
          class="font-weight-bold text-black800 mb-2 text-center"
        />
        <BaseTable>
          <template #body>
            <tr v-if="lieu.pays">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Pays" /></td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="lieu.pays" /></td>
            </tr>
            <tr v-if="lieu.stats.population">
              <td class="font-weight-medium">
                <BaseTypography :variant="ITypographyVariant.body2" text="Population" />
              </td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="lieu.stats.population" /></td>
            </tr>
            <tr v-if="lieu.stats.superficie">
              <td class="font-weight-medium">
                <BaseTypography :variant="ITypographyVariant.body2" text="Superficie" />
              </td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="lieu.stats.superficie" /></td>
            </tr>
            <tr v-if="lieu.stats.climat">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Climat" /></td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="lieu.stats.climat" /></td>
            </tr>
            <tr v-if="lieu.stats.langue">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Langue" /></td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="lieu.stats.langue" /></td>
            </tr>
            <tr v-if="lieu.stats.temperatureEteMax !== undefined || lieu.stats.temperatureEteMin !== undefined">
              <td class="font-weight-medium">
                <BaseTypography :variant="ITypographyVariant.body2" text="Température été" />
              </td>
              <td>
                <BaseTypography
                  :variant="ITypographyVariant.body2"
                  :text="`${lieu.stats.temperatureEteMin}°C / ${lieu.stats.temperatureEteMax}°C`"
                />
              </td>
            </tr>
            <tr v-if="lieu.stats.temperatureHiverMax !== undefined || lieu.stats.temperatureHiverMin !== undefined">
              <td class="font-weight-medium">
                <BaseTypography :variant="ITypographyVariant.body2" text="Température hiver" />
              </td>
              <td>
                <BaseTypography
                  :variant="ITypographyVariant.body2"
                  :text="`${lieu.stats.temperatureHiverMin}°C / ${lieu.stats.temperatureHiverMax}°C`"
                />
              </td>
            </tr>
          </template>
        </BaseTable>
      </v-col>

      <!-- Textes -->
      <v-col cols="12" md="8">
        <div v-if="lieu.histoire" class="mb-4" style="white-space: pre-wrap">
          <BaseTypography
            :variant="ITypographyVariant.body1"
            text="HISTOIRE"
            class="font-weight-bold text-black800 mb-1 text-center text-md-left"
          />
          <BaseTypography :variant="ITypographyVariant.body2" :text="lieu.histoire" />
        </div>
        <div v-if="lieu.culture" class="mb-4" style="white-space: pre-wrap">
          <BaseTypography
            :variant="ITypographyVariant.body1"
            text="CULTURE"
            class="font-weight-bold text-black800 mb-1 text-center text-md-left"
          />
          <BaseTypography :variant="ITypographyVariant.body2" :text="lieu.culture" />
        </div>
        <div v-if="lieu.interetsAVisiter" style="white-space: pre-wrap">
          <BaseTypography
            :variant="ITypographyVariant.body1"
            text="INTÉRÊTS À VISITER"
            class="font-weight-bold text-black800 mb-1 text-center text-md-left"
          />
          <BaseTypography :variant="ITypographyVariant.body2" :text="lieu.interetsAVisiter" />
        </div>
      </v-col>
    </v-row>

    <v-divider v-if="allAdditionalPics.length" color="primary" :content-offset="[12, 2.5]" opacity="1" thickness="2">
      <v-avatar class="border border-primary border-opacity-100" :icon="mdiImageMultiple" size="36" />
    </v-divider>
    <BaseTypography
      v-if="allAdditionalPics.length"
      :variant="ITypographyVariant.h2"
      text="Quelques photos"
      text-color="primary"
      class="font-weight-semiBold my-2 text-center"
    />

    <!-- Photos supplémentaires - desktop : ligne unique scrollable -->
    <div v-if="allAdditionalPics.length" class="d-none d-sm-flex my-5" style="gap: 8px; overflow-x: auto">
      <div
        v-for="(src, i) in allAdditionalPics"
        :key="i"
        style="flex: 0 0 auto; width: 120px; cursor: pointer"
        @click="openPhoto(i)"
      >
        <v-img :src="src" :aspect-ratio="1" class="rounded" cover />
      </div>
    </div>

    <!-- Photos supplémentaires - mobile : grille -->
    <v-row v-if="allAdditionalPics.length" class="d-flex d-sm-none my-5">
      <v-col v-for="(src, i) in allAdditionalPics" :key="i" cols="4">
        <v-img :src="src" :aspect-ratio="1" class="rounded" style="cursor: pointer" cover @click="openPhoto(i)" />
      </v-col>
    </v-row>

    <v-divider color="primary" :content-offset="[12, 2.5]" opacity="1" thickness="2">
      <v-avatar class="border border-primary border-opacity-100" :icon="mdiSilverwareForkKnife" size="36" />
    </v-divider>
    <BaseTypography
      :variant="ITypographyVariant.h2"
      :text="`Les bonnes adresses à ${lieu.titreAffiche || lieu.nom}`"
      text-color="primary"
      class="font-weight-semiBold my-2 text-center"
    />

    <!-- Adresses de la ville -->
    <v-row class="d-flex justify-center mt-5">
      <v-col cols="12" md="6">
        <AdressesVilleMap :lieu="lieu" />
      </v-col>
    </v-row>
  </div>
</template>

<script setup lang="ts">
import type { ILieu } from '@/interfaces/ILieu'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { computed } from 'vue'
import ModalOpenPhoto from '../../mainPicturesPage/components/ModalOpenPhoto.vue'
import ModalModifyInfoLieu from '../../voyagePage/components/ModalModifyInfoLieu.vue'
import AdressesVilleMap from './AdressesVilleMap.vue'
import { mdiHelp, mdiImageMultiple, mdiSilverwareForkKnife } from '@mdi/js'

interface IProps {
  lieu: ILieu
}

const props = defineProps<IProps>()
const emit = defineEmits<{ updated: [] }>()

const { open } = useModalStore()
const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)

const allAdditionalPics = computed(() => [
  ...(props.lieu.additionalPics ?? []),
  ...(props.lieu.linkedVoyagePhotos ?? [])
])

const openModify = () => {
  open({
    component: ModalModifyInfoLieu,
    componentProps: { lieu: props.lieu, onUpdated: () => emit('updated') }
  })
}

const openPhoto = (startIndex: number) => {
  const pics = allAdditionalPics.value
  const photos: IPhoto[] = pics.map((url, i) => ({
    id: i,
    title: String(i),
    url,
    thumb: url,
    full: url,
    type: 'image',
    latitude: 0,
    longitude: 0,
    size: 0,
    date: '',
    isDisplayedOnHomePage: false,
    isMain: false,
    cameraModel: '',
    largeurPX: 0,
    longueurPX: 0
  }))
  open({ component: ModalOpenPhoto, componentProps: { photos, title: String(startIndex), hidePhotoInfo: true } })
}
</script>
