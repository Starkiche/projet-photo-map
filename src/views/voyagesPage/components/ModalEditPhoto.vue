<template>
  <BaseDialog :fullscreen="false" :transparent="false">
    <template #dialog-title>
      <BaseTypography :variant="ITypographyVariant.h3" text="Modifier la photo" class="font-weight-bold" />
    </template>

    <template #dialog-text>
      <div style="min-width: 90vh; max-height: 70vh; overflow-y: auto" class="pa-2">
        <v-form>
          <v-row>
            <v-col cols="12" md="6" class="d-flex justify-end flex-md-row flex-wrap text-right">
              <BaseInputTextFields v-model="form.title" label="Titre" />
            </v-col>
          </v-row>
          <v-col cols="12" md="6" class="d-flex justify-end flex-md-row flex-wrap text-right">
            <BaseInputTextFields v-model="form.cameraModel" label="Modèle appareil" />
          </v-col>
          <v-row>
            <v-col cols="12" md="6" class="d-flex justify-end flex-md-row flex-wrap text-right">
              <BaseInputTextFields
                v-model="form.latitude"
                label="Latitude"
                :error-messages="errors.latitude"
                @update:model-value="errors.latitude = ''"
              />
            </v-col>
            <v-col cols="12" md="6" class="d-flex justify-end flex-md-row flex-wrap text-right">
              <BaseInputTextFields
                v-model="form.longitude"
                label="Longitude"
                :error-messages="errors.longitude"
                @update:model-value="errors.longitude = ''"
              />
            </v-col>
          </v-row>
          <v-row>
            <v-col cols="12" md="6" class="d-flex justify-end flex-md-row flex-wrap text-right">
              <BaseInputTextFields
                v-model="form.date"
                label="Date de la photo (format: DD/MM/YYYY)"
                :error-messages="errors.date"
                @update:model-value="errors.date = ''"
              />
            </v-col>
            <v-col cols="12" md="6" class="d-flex justify-end flex-md-row flex-wrap text-right">
              <BaseInputTextFields v-model="form.time" label="Heure et minute de la photo" />
            </v-col>
          </v-row>
          <v-row>
            <v-col cols="12" md="6" class="d-flex justify-end flex-md-row flex-wrap text-right">
              <BaseInputTextFields
                v-model="form.size"
                label="Taille (Mo)"
                :error-messages="errors.size"
                @update:model-value="errors.size = ''"
              />
            </v-col>
          </v-row>
          <v-row>
            <v-col cols="12" md="5" class="d-flex justify-end flex-md-row flex-wrap text-right">
              <BaseInputTextFields
                v-model="form.longueurPX"
                label="Longueur"
                :error-messages="errors.longueurPX"
                @update:model-value="errors.longueurPX = ''"
              />
            </v-col>
            <v-icon :icon="mdiSwapHorizontal" color="primary" class="cursor-pointer" @click="swapDimensions" />
            <v-col cols="12" md="5" class="d-flex justify-end flex-md-row flex-wrap text-right">
              <BaseInputTextFields
                v-model="form.largeurPX"
                label="Largeur"
                :error-messages="errors.largeurPX"
                @update:model-value="errors.largeurPX = ''"
              />
            </v-col>
          </v-row>
          <v-row>
            <v-col cols="12" md="6">
              <BaseTypography :variant="ITypographyVariant.body1" text="Taille d'affichage:" class="font-weight-bold mb-2" />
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
            </v-col>
          </v-row>
          <v-row>
            <v-col cols="12" md="6" class="d-flex flex-row flex-wrap align-center">
              <BaseTypography :variant="ITypographyVariant.body1" text="Photo principale:" class="font-weight-bold" />
              <BaseInputCheckboxes
                v-for="option in optionPhotoPrincipale"
                :key="`optionPhotoPrincipale-${option.label}`"
                v-model="form.isMain"
                :label="option.label"
                :value="option.value"
                color="primary"
                hide-details="auto"
              />
            </v-col>
          </v-row>
          <v-row>
            <v-col cols="12" md="6" class="d-flex flex-row flex-wrap align-center">
              <BaseTypography
                :variant="ITypographyVariant.body1"
                text="Photo affichée sur la page d'accueil:"
                class="font-weight-bold"
              />
              <BaseInputCheckboxes
                v-for="option in optionHomePage"
                :key="`optionHomePage-${option.label}`"
                v-model="form.isDisplayedOnHomePage"
                :label="option.label"
                :value="option.value"
                color="primary"
                hide-details="auto"
              />
            </v-col>
          </v-row>
          <v-divider class="my-4" />
          <v-row>
            <v-col cols="12">
              <BaseTypography :variant="ITypographyVariant.body1" text="Associer à une adresse:" class="font-weight-bold mb-2" />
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
            </v-col>
            <v-col cols="12">
              <BaseTypography :variant="ITypographyVariant.body1" text="Associer à un lieu:" class="font-weight-bold mb-2" />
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
            </v-col>
          </v-row>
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
import BaseInputCheckboxes from '@/components/ui-kit/form/BaseInputCheckboxes.vue'
import { useModifyPhoto } from '@/composables/photos/useModifyPhoto'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { loadAddresses } from '@/services/adressesService'
import { getAllLieux } from '@/services/lieuxService'
import { updatePhotoLinks } from '@/services/photosService'
import { onMounted, ref } from 'vue'
import { mdiSwapHorizontal } from '@mdi/js'

const props = defineProps<{ photo: IPhoto; folder: string; onPhotoUpdated?: (photo: IPhoto) => void }>()
const { close } = useModalStore()
const { modifyPhoto } = useModifyPhoto()

const addresses = ref<{ id: number; title: string }[]>([])
const lieux = ref<{ id: number; nom: string }[]>([])
const loadingLinks = ref(false)
const linkedAddressId = ref<number | null>(props.photo.linked_address_id ?? null)
const linkedLieuId = ref<number | null>(props.photo.linked_lieu_id ?? null)

onMounted(async () => {
  loadingLinks.value = true
  const [ads, lx] = await Promise.all([loadAddresses(), getAllLieux()])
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
  date: '',
  size: '',
  longueurPX: '',
  largeurPX: ''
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

  const size = Number(form.value.size)
  if (form.value.size !== 0 && (isNaN(size) || size < 0)) {
    errors.value.size = 'Doit être un nombre positif'
    valid = false
  }

  const longueur = Number(form.value.longueurPX)
  if (form.value.longueurPX !== 0 && (isNaN(longueur) || longueur < 0)) {
    errors.value.longueurPX = 'Doit être un nombre positif'
    valid = false
  }

  const largeur = Number(form.value.largeurPX)
  if (form.value.largeurPX !== 0 && (isNaN(largeur) || largeur < 0)) {
    errors.value.largeurPX = 'Doit être un nombre positif'
    valid = false
  }

  return valid
}

const swapDimensions = () => {
  const temp = form.value.longueurPX
  form.value.longueurPX = form.value.largeurPX
  form.value.largeurPX = temp
}

const optionPhotoPrincipale = [
  { label: 'Oui', value: true },
  { label: 'Non', value: false }
]

const optionHomePage = [
  { label: 'Oui', value: true },
  { label: 'Non', value: false }
]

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
