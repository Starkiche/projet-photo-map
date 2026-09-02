<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: 800px; max-width: 95vw;">
    <template #dialog-text>
      <div class="pa-6">
        <div class="d-flex align-center justify-space-between mb-4">
          <BaseTypography :variant="ITypographyVariant.h3" text="Modifier l'adresse" class="font-weight-bold" />
          <v-btn :icon="mdiClose" variant="text" size="small" @click="close()" />
        </div>
        <div style="max-height: 65vh; overflow-y: auto" class="pr-1">
        <v-form>
          <v-row>
            <!-- Titre -->
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.title"
                label="Titre de l'adresse"
                required
                :error-messages="errors.title"
                @update:model-value="errors.title = ''"
              />
            </v-col>

            <!-- Adresse complète -->
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.locationName"
                label="Adresse complète"
                required
                :error-messages="errors.locationName"
                @update:model-value="errors.locationName = ''"
              />
            </v-col>

            <!-- Pays -->
            <v-col cols="12" sm="6">
              <v-autocomplete
                v-model="form.country"
                :items="paysOptions"
                item-title="label"
                item-value="value"
                clearable
                :error-messages="errors.country"
                @update:model-value="errors.country = ''"
              >
                <template #label>
                  <span class="text-body-2">Pays</span>
                  <span class="text-red"><strong> *</strong></span>
                </template>
                <template #item="{ item, props: itemProps }">
                  <v-list-item v-bind="itemProps" :title="item.label">
                    <template #prepend>
                      <img :src="getFlagUrl(item.code)" width="24" height="18" class="rounded-sm mr-2" alt="" />
                    </template>
                  </v-list-item>
                </template>
              </v-autocomplete>
            </v-col>

            <!-- Ville -->
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.city"
                label="Ville"
                required
                :error-messages="errors.city"
                @update:model-value="errors.city = ''"
              />
            </v-col>

            <!-- Latitude -->
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.latitude"
                label="Latitude"
                required
                inputmode="decimal"
                :error-messages="errors.latitude"
                @update:model-value="
                  (v: string | number | null) => {
                    form.latitude = filterNumbersAndDots(v)
                    errors.latitude = ''
                  }
                "
                @blur="form.latitude = filterNumbersAndDots(form.latitude)"
              />
            </v-col>

            <!-- Longitude -->
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.longitude"
                label="Longitude"
                required
                inputmode="decimal"
                :error-messages="errors.longitude"
                @update:model-value="
                  (v: string | number | null) => {
                    form.longitude = filterNumbersAndDots(v)
                    errors.longitude = ''
                  }
                "
                @blur="form.longitude = filterNumbersAndDots(form.longitude)"
              />
            </v-col>

            <!-- Description -->
            <v-col cols="12">
              <BaseInputTextarea v-model="form.description" label="Description" placeholder="Décrivez le lieu..." />
            </v-col>

            <!-- Types d'adresse -->
            <v-col cols="12">
              <v-label class="text-body-2 mb-2">Types d'adresse</v-label>
              <div class="d-flex flex-wrap gap-3">
                <v-checkbox
                  v-for="option in adresseTypeOptions"
                  :key="option.value"
                  v-model="form.typeOfAdress"
                  :value="option.value"
                  density="compact"
                  class="mx-3"
                  hide-details
                >
                  <template #label>
                    <div class="d-flex align-center gap-2">
                      <span>{{ option.title }}</span>
                      <v-icon v-if="option.icon" :icon="option.icon" />
                    </div>
                  </template>
                </v-checkbox>
              </div>
            </v-col>

            <!-- Points forts -->
            <v-col cols="12">
              <v-label class="text-body-2 mb-2">Points forts</v-label>
              <div class="d-flex flex-wrap gap-3">
                <v-checkbox
                  v-for="option in pointsFortsOptions"
                  :key="option.value"
                  v-model="form.pointsForts"
                  :value="option.value"
                  density="compact"
                  class="mx-3"
                  hide-details
                >
                  <template #label>
                    <span>{{ option.title }}</span>
                  </template>
                </v-checkbox>
              </div>
            </v-col>

            <!-- Notes -->
            <v-col cols="12" sm="6">
              <v-number-input
                v-model="form.noteConsomables"
                label="Note Nourriture/Boissons sur 10"
                :min="0"
                :max="10"
                variant="outlined"
                control-variant="stacked"
              />
            </v-col>
            <v-col cols="12" sm="6">
              <v-number-input
                v-model="form.noteLieu"
                label="Note du Lieu sur 10"
                :min="0"
                :max="10"
                variant="outlined"
                control-variant="stacked"
              />
            </v-col>

            <!-- Photo principale -->
            <v-col cols="12" sm="6">
              <v-label class="text-body-2 mb-2">Photo principale</v-label>

              <!-- Photo existante -->
              <div v-if="form.currentMainPicSrc && !form.newMainPic" class="mb-2">
                <div class="position-relative d-inline-block">
                  <v-img :src="form.currentMainPicSrc" width="120" height="120" cover class="rounded-lg" />
                  <v-btn
                    :icon="mdiClose"
                    size="x-small"
                    color="red"
                    style="position: absolute; top: 4px; right: 4px"
                    @click="form.currentMainPicSrc = ''"
                  />
                </div>
              </div>

              <!-- Zone d'upload (si pas de photo existante ou si on veut en changer) -->
              <div
                class="d-flex align-center justify-center border-2 border-dashed pa-4 rounded"
                tabindex="0"
                :style="
                  mainPicDragging
                    ? 'cursor:pointer;border-color:rgb(var(--v-theme-primary));background:rgba(var(--v-theme-primary),0.05)'
                    : 'cursor:pointer;border-color:rgba(0,0,0,0.1)'
                "
                :class="{ 'border-red': errors.mainPic }"
                @click="mainPicInputRef?.click()"
                @dragover.prevent="mainPicDragging = true"
                @dragleave.prevent="mainPicDragging = false"
                @drop.prevent="handleMainPicDrop"
                @paste.prevent="handleMainPicPaste"
              >
                <input
                  ref="mainPicInputRef"
                  type="file"
                  accept="image/*"
                  style="display: none"
                  @change="handleMainPicSelect"
                />
                <div class="text-center" style="pointer-events: none">
                  <v-icon :icon="mdiCloudUploadOutline" size="large" class="mb-2" />
                  <BaseTypography
                    :text="
                      form.currentMainPicSrc ? 'Changer la photo principale' : 'Cliquez, glissez ou collez une photo'
                    "
                    :variant="ITypographyVariant.body2"
                  />
                </div>
              </div>
              <p v-if="errors.mainPic" class="text-red text-caption mt-1">{{ errors.mainPic }}</p>

              <!-- Nouvelle photo sélectionnée -->
              <div v-if="form.newMainPic" class="mt-2 d-flex align-center justify-between pa-2 bg-blue50 rounded">
                <BaseTypography :text="form.newMainPic.name" :variant="ITypographyVariant.caption" />
                <v-icon :icon="mdiClose" size="small" @click="form.newMainPic = null" style="cursor: pointer" />
              </div>
            </v-col>

            <!-- Photos supplémentaires -->
            <v-col cols="12" sm="6">
              <v-label class="text-body-2 mb-2">Photos supplémentaires</v-label>

              <!-- Photos existantes -->
              <div v-if="form.currentAdditionalPicsSrc.length" class="d-flex flex-wrap gap-2 mb-2">
                <div v-for="(url, index) in form.currentAdditionalPicsSrc" :key="url" class="position-relative">
                  <v-img :src="url" width="70" height="70" cover class="rounded-lg" />
                  <v-btn
                    :icon="mdiClose"
                    size="x-small"
                    color="red"
                    style="position: absolute; top: 2px; right: 2px"
                    @click="form.currentAdditionalPicsSrc.splice(index, 1)"
                  />
                </div>
              </div>

              <!-- Zone d'upload nouvelles photos -->
              <div
                class="d-flex align-center justify-center border-2 border-dashed pa-4 rounded"
                tabindex="0"
                :style="
                  additionalPicsDragging
                    ? 'cursor:pointer;border-color:rgb(var(--v-theme-primary));background:rgba(var(--v-theme-primary),0.05)'
                    : 'cursor:pointer;border-color:rgba(0,0,0,0.1)'
                "
                @click="additionalPicsInputRef?.click()"
                @dragover.prevent="additionalPicsDragging = true"
                @dragleave.prevent="additionalPicsDragging = false"
                @drop.prevent="handleAdditionalPicsDrop"
                @paste.prevent="handleAdditionalPicsPaste"
              >
                <input
                  ref="additionalPicsInputRef"
                  type="file"
                  multiple
                  accept="image/*"
                  style="display: none"
                  @change="handleAdditionalPicsSelect"
                />
                <div class="text-center" style="pointer-events: none">
                  <v-icon :icon="mdiCloudUploadOutline" size="large" class="mb-2" />
                  <BaseTypography text="Ajouter des photos" :variant="ITypographyVariant.body2" />
                  <BaseTypography
                    v-if="form.newAdditionalPics.length"
                    :text="`${form.newAdditionalPics.length} nouveau(x) fichier(s)`"
                    :variant="ITypographyVariant.caption"
                    textColor="grey700"
                    class="mt-1"
                  />
                </div>
              </div>

              <!-- Nouvelles photos sélectionnées -->
              <div v-if="form.newAdditionalPics.length" class="mt-2">
                <div
                  v-for="(file, index) in form.newAdditionalPics"
                  :key="index"
                  class="d-flex align-center justify-between mb-1 pa-2 bg-blue50 rounded"
                >
                  <BaseTypography :text="file.name" :variant="ITypographyVariant.caption" />
                  <v-icon
                    :icon="mdiClose"
                    size="small"
                    @click="form.newAdditionalPics.splice(index, 1)"
                    style="cursor: pointer"
                  />
                </div>
              </div>
            </v-col>

            <!-- Liens -->
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.webSiteLink"
                label="Lien site web (optionnel)"
                  placeholder="https://example.com"
              />
            </v-col>
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.googleMapsLink"
                label="Lien Google Maps (optionnel)"
                placeholder="https://maps.app.goo.gl/..."
              />
            </v-col>
          </v-row>
        </v-form>
        </div>
        <div class="d-flex justify-end ga-3 mt-6">
          <BaseBtnPrimary variant="outlined" text="Annuler" :loading="isLoading" @click="close()" />
          <BaseBtnPrimary text="Enregistrer" :loading="isLoading" @click="save()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import { useModifyAdresse } from '@/composables/adresses/useModifyAdresse'
import { getFlagUrl } from '@/helpers/Flag.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { getAllPays } from '@/services/paysService'
import useModalStore from '@/stores/modalStore'
import {
  mdiBankOutline,
  mdiBed,
  mdiBeach,
  mdiBreadSlice,
  mdiCamera,
  mdiClose,
  mdiCloudUploadOutline,
  mdiCoffee,
  mdiDanceBallroom,
  mdiFoodCroissant,
  mdiGlassMugVariant,
  mdiHamburger,
  mdiMusic,
  mdiSpa,
  mdiIceCream,
  mdiPizza,
  mdiShopping,
  mdiSilverwareForkKnife,
  mdiStar,
  mdiTree
} from '@mdi/js'
import { computed, onMounted, ref } from 'vue'
import type { IAdresse } from '../interfaces/IAdresse'
import { ADRESSE_TYPE, type IAdresseType } from '../interfaces/IAdresseType'
import { POINT_FORT, type IPointsForts } from '../interfaces/IPointsForts'

const props = defineProps<{ adresse: IAdresse }>()

const { modifyAdresse, isLoading } = useModifyAdresse()
const { close } = useModalStore()

const mainPicInputRef = ref<HTMLInputElement>()
const additionalPicsInputRef = ref<HTMLInputElement>()
const mainPicDragging = ref(false)
const additionalPicsDragging = ref(false)

const form = ref({
  title: props.adresse.title,
  locationName: props.adresse.locationName,
  country: props.adresse.country,
  city: props.adresse.city ?? '',
  latitude: String(props.adresse.latitude),
  longitude: String(props.adresse.longitude),
  description: props.adresse.description ?? '',
  typeOfAdress: [...props.adresse.typeOfAdress] as IAdresseType[],
  pointsForts: [...props.adresse.pointsForts] as IPointsForts[],
  noteConsomables: props.adresse.noteConsomables as number | undefined,
  noteLieu: props.adresse.noteLieu as number | undefined,
  webSiteLink: props.adresse.webSiteLink ?? '',
  googleMapsLink: props.adresse.googleMapsLink ?? '',
  currentMainPicSrc: props.adresse.mainPicSrc ?? '',
  currentAdditionalPicsSrc: [...(props.adresse.additionalPicsSrc ?? [])],
  newMainPic: null as File | null,
  newAdditionalPics: [] as File[]
})

const errors = ref({
  title: '',
  locationName: '',
  country: '',
  city: '',
  latitude: '',
  longitude: '',
  mainPic: ''
})

const validate = (): boolean => {
  let valid = true

  if (!form.value.title.trim()) {
    errors.value.title = 'Le titre est requis'
    valid = false
  }
  if (!form.value.locationName.trim()) {
    errors.value.locationName = "L'adresse est requise"
    valid = false
  }
  if (!form.value.country) {
    errors.value.country = 'Le pays est requis'
    valid = false
  }
  if (!form.value.city.trim()) {
    errors.value.city = 'La ville est requise'
    valid = false
  }
  if (!form.value.latitude.trim()) {
    errors.value.latitude = 'La latitude est requise'
    valid = false
  }
  if (!form.value.longitude.trim()) {
    errors.value.longitude = 'La longitude est requise'
    valid = false
  }
  return valid
}

const filterNumbersAndDots = (value: string | number | null): string => {
  if (!value && value !== 0) return ''
  return String(value).replace(/[^0-9.,\- ]/g, '')
}

const handleMainPicSelect = (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (file) {
    form.value.newMainPic = file
    form.value.currentMainPicSrc = ''
    errors.value.mainPic = ''
  }
}

const handleMainPicDrop = (event: DragEvent) => {
  mainPicDragging.value = false
  const file = event.dataTransfer?.files?.[0]
  if (file) {
    form.value.newMainPic = file
    form.value.currentMainPicSrc = ''
    errors.value.mainPic = ''
  }
}

const handleMainPicPaste = (event: ClipboardEvent) => {
  const file = event.clipboardData?.files?.[0]
  if (file) {
    form.value.newMainPic = file
    form.value.currentMainPicSrc = ''
    errors.value.mainPic = ''
  }
}

const handleAdditionalPicsSelect = (event: Event) => {
  const files = (event.target as HTMLInputElement).files
  if (files?.length) form.value.newAdditionalPics = [...form.value.newAdditionalPics, ...Array.from(files)]
}

const handleAdditionalPicsDrop = (event: DragEvent) => {
  additionalPicsDragging.value = false
  const files = event.dataTransfer?.files
  if (files?.length) form.value.newAdditionalPics = [...form.value.newAdditionalPics, ...Array.from(files)]
}

const handleAdditionalPicsPaste = (event: ClipboardEvent) => {
  const files = event.clipboardData?.files
  if (files?.length) form.value.newAdditionalPics = [...form.value.newAdditionalPics, ...Array.from(files)]
}

const mapAdressTypeIcon = (type: IAdresseType) => {
  switch (type) {
    case ADRESSE_TYPE.BAR:
      return mdiGlassMugVariant
    case ADRESSE_TYPE.CAFE:
      return mdiCoffee
    case ADRESSE_TYPE.MUSEE:
      return mdiBankOutline
    case ADRESSE_TYPE.RESTAURANT:
      return mdiSilverwareForkKnife
    case ADRESSE_TYPE.BAR_DANSANT:
      return mdiDanceBallroom
    case ADRESSE_TYPE.A_VISITER:
      return mdiCamera
    case ADRESSE_TYPE.PATISSERIE:
      return mdiFoodCroissant
    case ADRESSE_TYPE.FAST_FOOD:
      return mdiHamburger
    case ADRESSE_TYPE.MAGASIN:
      return mdiShopping
    case ADRESSE_TYPE.HOTEL:
      return mdiBed
    case ADRESSE_TYPE.PLAGE:
      return mdiBeach
    case ADRESSE_TYPE.BOULANGERIE:
      return mdiBreadSlice
    case ADRESSE_TYPE.GLACIER:
      return mdiIceCream
    case ADRESSE_TYPE.PIZZERIA:
      return mdiPizza
    case ADRESSE_TYPE.SPA:
      return mdiSpa
    case ADRESSE_TYPE.CLUB:
      return mdiMusic
    case ADRESSE_TYPE.PARC:
      return mdiTree
    default:
      return mdiStar
  }
}

const adresseTypeOptions = computed(() =>
  Object.values(ADRESSE_TYPE).map((type) => ({ value: type, title: type, icon: mapAdressTypeIcon(type) }))
)
const pointsFortsOptions = computed(() => Object.values(POINT_FORT).map((point) => ({ value: point, title: point })))

const paysOptions = ref<{ label: string; value: string; code: string }[]>([])

onMounted(async () => {
  const pays = await getAllPays()
  paysOptions.value = pays.map((p) => ({ label: p.nom, value: p.nom, code: p.code }))
})

const save = async () => {
  if (!validate()) return

  const formData = new FormData()
  formData.append(
    'adresseData',
    JSON.stringify({
      title: form.value.title,
      locationName: form.value.locationName,
      country: form.value.country,
      city: form.value.city.trim(),
      latitude: form.value.latitude,
      longitude: form.value.longitude,
      description: form.value.description,
      typeOfAdress: JSON.stringify(form.value.typeOfAdress),
      pointsForts: JSON.stringify(form.value.pointsForts),
      noteConsomables: form.value.noteConsomables,
      noteLieu: form.value.noteLieu,
      webSiteLink: form.value.webSiteLink,
      googleMapsLink: form.value.googleMapsLink,
      keepMainPicSrc: form.value.currentMainPicSrc,
      keepAdditionalPicsSrc: JSON.stringify(form.value.currentAdditionalPicsSrc)
    })
  )

  if (form.value.newMainPic) formData.append('newMainPic', form.value.newMainPic)
  for (const pic of form.value.newAdditionalPics) formData.append('newAdditionalPics', pic)

  await modifyAdresse(props.adresse.id, formData)
  close()
}
</script>
