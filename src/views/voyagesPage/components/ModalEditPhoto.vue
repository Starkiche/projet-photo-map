<template>
  <BaseDialog :fullscreen="false" :transparent="false">
    <template #dialog-title>
      <BaseTypography :variant="ITypographyVariant.h3" text="Modifier la photo" class="font-weight-bold" />
    </template>

    <template #dialog-text>
      <div style="min-width: 90vh; max-height: 70vh; overflow-y: auto" class="pa-4">
        <BaseTypography
          text="Plus vous renseignez d'informations sur cette photo — lieu, adresse, coordonnées — plus vous profiterez des fonctionnalités de l'application : localisation sur la carte, fiches de lieux et d'adresses enrichies, et une recherche facilitée dans vos souvenirs."
          :variant="ITypographyVariant.body2"
          class="mb-5"
        />

        <v-form>
          <v-row>
            <v-col cols="12" md="6">
              <BaseInputTextFields v-model="form.title" label="Titre" />
            </v-col>
            <v-col cols="12" md="6">
              <BaseInputTextFields v-model="form.cameraModel" label="Modèle appareil" />
            </v-col>
          </v-row>
          <BaseTypography
            v-if="form.largeurPX || form.longueurPX || form.size"
            :text="`${form.largeurPX} × ${form.longueurPX} px${form.size ? ' · ' + form.size + ' Mo' : ''}`"
            :variant="ITypographyVariant.caption"
            class="text-medium-emphasis mb-3"
          />

          <v-row>
            <v-col cols="12" md="6">
              <BaseInputTextFields
                v-model="form.latitude"
                label="Latitude"
                :error-messages="errors.latitude"
                @update:model-value="errors.latitude = ''"
              />
            </v-col>
            <v-col cols="12" md="6">
              <BaseInputTextFields
                v-model="form.longitude"
                label="Longitude"
                :error-messages="errors.longitude"
                @update:model-value="errors.longitude = ''"
              />
            </v-col>
          </v-row>
          <v-row>
            <v-col cols="12" md="6">
              <BaseInputTextFields
                v-model="form.date"
                label="Date de la photo (format: DD/MM/YYYY)"
                :error-messages="errors.date"
                @update:model-value="errors.date = ''"
              />
            </v-col>
            <v-col cols="12" md="6">
              <BaseInputTextFields v-model="form.time" label="Heure et minute de la photo" />
            </v-col>
          </v-row>

          <v-divider class="my-5" />

          <BaseTypography :variant="ITypographyVariant.body1" text="Taille d'affichage" class="font-weight-bold mb-2" />
          <v-slider
            v-model="form.sizeLevel"
            :min="1"
            :max="5"
            :step="1"
            show-ticks="always"
            tick-size="4"
            color="primary"
            thumb-label
          >
            <template #thumb-label="{ modelValue }">{{ modelValue }}</template>
          </v-slider>
          <BaseTypography
            text="Vous pouvez modifier la taille que l'image prend sur la page (attention, cela n'a d'effet que sur ordinateur)."
            :variant="ITypographyVariant.caption"
            text-color="grey700"
            class="font-italic mt-n2"
            style="font-size: 0.7rem"
          />

          <v-divider class="my-5" />

          <BaseTypography :variant="ITypographyVariant.body1" text="Associer à une adresse" class="font-weight-bold mb-2" />
          <v-autocomplete
            v-model="linkedAddressId"
            :items="addresses"
            item-title="title"
            item-value="id"
            label="Adresse liée"
            clearable
            :loading="loadingLinks"
            density="compact"
            variant="outlined"
          />
          <BaseTypography
            text="Si vous avez pris votre photo dans une adresse en particulier, vous pouvez l'indiquer ici à partir de vos adresses existantes pour rattacher la photo à cette adresse. Elle apparaîtra alors sur la fiche de l'adresse."
            :variant="ITypographyVariant.caption"
            text-color="grey700"
            class="font-italic mt-n2 mb-4"
            style="font-size: 0.7rem"
          />

          <BaseTypography :variant="ITypographyVariant.body1" text="Associer à un lieu" class="font-weight-bold mb-2" />
          <v-autocomplete
            v-model="linkedLieuId"
            :items="lieux"
            item-title="nom"
            item-value="id"
            label="Lieu lié"
            clearable
            :loading="loadingLinks"
            density="compact"
            variant="outlined"
          />
          <BaseTypography
            text="Si c'est par exemple une photo de Paris, vous pouvez y associer le lieu Paris."
            :variant="ITypographyVariant.caption"
            text-color="grey700"
            class="font-italic mt-n2"
            style="font-size: 0.7rem"
          />

          <v-divider class="my-5" />

          <BaseTypography :variant="ITypographyVariant.body1" text="Actions rapides" class="font-weight-bold mb-3" />
          <v-card variant="tonal" color="primary" rounded="lg" class="pa-4 d-flex flex-column ga-3">
            <div class="d-flex align-center ga-3">
              <BaseBtnPrimary
                class="flex-grow-1"
                variant="outlined"
                text="Faire de cette photo la photo de couverture de l'album"
                :loading="settingCover"
                :disabled="form.isMain"
                @click="setCoverPhoto"
              />
              <v-icon v-if="form.isMain" :icon="mdiCheckCircle" color="success" size="22" class="flex-shrink-0" />
            </div>
            <v-divider />
            <div class="d-flex align-center ga-3">
              <BaseBtnPrimary
                class="flex-grow-1"
                variant="outlined"
                text="Afficher cette photo dans vos photos principales"
                :loading="settingHomePage"
                :disabled="form.isDisplayedOnHomePage || isAlbumPrivate"
                @click="setHomePagePhoto"
              />
              <v-icon v-if="form.isDisplayedOnHomePage" :icon="mdiCheckCircle" color="success" size="22" class="flex-shrink-0" />
            </div>
            <BaseTypography
              v-if="isAlbumPrivate"
              text="Indisponible pour un album privé (visible uniquement par vous)."
              :variant="ITypographyVariant.caption"
              text-color="grey700"
              class="font-italic"
              style="font-size: 0.7rem"
            />
          </v-card>
        </v-form>
      </div>
    </template>

    <template #dialog-actions>
      <BaseBtnPrimary class="my-2" variant="outlined" text="Annuler" @click="close()" />
      <BaseBtnPrimary class="ma-2" text="Confirmer" @click="confirm()" />
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import { useModifyPhoto } from '@/composables/photos/useModifyPhoto'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { loadAddresses } from '@/services/adressesService'
import { getAllLieux } from '@/services/lieuxService'
import { modifyPhotoEndpoint, updatePhotoLinks } from '@/services/photosService'
import { useAuthStore } from '@/stores/authStore'
import { computed, onMounted, ref } from 'vue'
import { mdiCheckCircle } from '@mdi/js'

const props = defineProps<{
  photo: IPhoto
  folder: string
  voyageVisibility?: 'public' | 'followers' | 'private'
  onPhotoUpdated?: (photo: IPhoto) => void
}>()
const { close } = useModalStore()
const { modifyPhoto } = useModifyPhoto()
const authStore = useAuthStore()

const isAlbumPrivate = computed(() => props.voyageVisibility === 'private')

const addresses = ref<{ id: number; title: string }[]>([])
const lieux = ref<{ id: number; nom: string }[]>([])
const loadingLinks = ref(false)
const linkedAddressId = ref<number | null>(props.photo.linked_address_id ?? null)
const linkedLieuId = ref<number | null>(props.photo.linked_lieu_id ?? null)

onMounted(async () => {
  loadingLinks.value = true
  // On ne doit pouvoir lier que ses propres adresses et lieux, pas ceux de tout le monde.
  const [ads, lx] = await Promise.all([
    loadAddresses(authStore.currentUsername ?? undefined),
    getAllLieux(authStore.currentUsername ?? undefined)
  ])
  addresses.value = ads.map(a => ({ id: a.id, title: a.title })).sort((a, b) => a.title.localeCompare(b.title, 'fr'))
  lieux.value = lx.map(l => ({ id: l.id, nom: l.nom })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  loadingLinks.value = false
})

const form = ref<IPhoto>({
  title: props.photo.title,
  cameraModel: props.photo.cameraModel,
  latitude: props.photo.latitude,
  longitude: props.photo.longitude,
  date: props.photo.date,
  time: props.photo.time,
  size: props.photo.size,
  largeurPX: props.photo.largeurPX,
  longueurPX: props.photo.longueurPX,
  isDisplayedOnHomePage: props.photo.isDisplayedOnHomePage,
  isMain: props.photo.isMain,
  full: props.photo.full,
  url: props.photo.url,
  thumb: props.photo.thumb,
  id: props.photo.id,
  type: props.photo.type,
  sizeLevel: props.photo.sizeLevel ?? 1
})

const errors = ref({
  latitude: '',
  longitude: '',
  date: ''
})

const validate = (): boolean => {
  let valid = true

  const lat = Number(form.value.latitude)
  if (form.value.latitude !== 0 && (isNaN(lat) || lat < -90 || lat > 90)) {
    errors.value.latitude = 'Doit être un nombre entre -90 et 90'
    valid = false
  }

  const lng = Number(form.value.longitude)
  if (form.value.longitude !== 0 && (isNaN(lng) || lng < -180 || lng > 180)) {
    errors.value.longitude = 'Doit être un nombre entre -180 et 180'
    valid = false
  }

  if (form.value.date) {
    const dateRegex = /^\d{2}\/\d{2}\/\d{4}$/
    if (!dateRegex.test(String(form.value.date))) {
      errors.value.date = 'Format attendu : DD/MM/YYYY'
      valid = false
    }
  }

  return valid
}

// Boutons "Actions rapides" : sauvegardent immédiatement (pas d'attente du "Confirmer" global),
// avec leur propre état de chargement/validation — cf. modifyPhotoMeta côté backend qui gère déjà
// l'exclusivité de la photo de couverture (désélectionne les autres photos de l'album).
const settingCover = ref(false)
const settingHomePage = ref(false)

const setCoverPhoto = async () => {
  settingCover.value = true
  try {
    await modifyPhotoEndpoint(props.photo.id, props.folder, { isMain: true })
    form.value.isMain = true
    props.onPhotoUpdated?.({ ...form.value, linked_address_id: linkedAddressId.value ?? undefined, linked_lieu_id: linkedLieuId.value ?? undefined })
  } finally {
    settingCover.value = false
  }
}

const setHomePagePhoto = async () => {
  settingHomePage.value = true
  try {
    await modifyPhotoEndpoint(props.photo.id, props.folder, { isDisplayedOnHomePage: true })
    form.value.isDisplayedOnHomePage = true
    props.onPhotoUpdated?.({ ...form.value, linked_address_id: linkedAddressId.value ?? undefined, linked_lieu_id: linkedLieuId.value ?? undefined })
  } finally {
    settingHomePage.value = false
  }
}

const confirm = async () => {
  if (!validate()) {
    return
  }
  await modifyPhoto(props.photo, props.folder, form.value)
  await updatePhotoLinks(props.photo.id, props.folder, linkedAddressId.value, linkedLieuId.value)
  props.onPhotoUpdated?.({ ...form.value, linked_address_id: linkedAddressId.value ?? undefined, linked_lieu_id: linkedLieuId.value ?? undefined })
  close()
}
</script>
