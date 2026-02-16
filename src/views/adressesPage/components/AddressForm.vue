<template>
  <BaseCard>
    <template #card-body>
      <v-form @submit.prevent="handleSubmit" ref="form">
        <v-row>
          <v-col cols="12" md="6">
            <BaseInputTextFields
              v-model="formData.title"
              label="Titre de l'adresse"
              placeholder="Ex: Le Cerf-Volant"
              required
            />
          </v-col>

          <v-col cols="12" md="6">
            <BaseInputTextFields
              v-model="formData.locationName"
              label="Adresse complète"
              placeholder="Ex: 186 Av. des Frères Lumière, 69008 Lyon"
              required
            />
          </v-col>

          <v-col cols="12" md="6">
            <v-select
              v-model="formData.country"
              label="Pays"
              :items="countryOptions"
              item-title="title"
              item-value="value"
              required
            />
          </v-col>

          <v-col cols="12" md="6">
            <BaseInputTextFields v-model="formData.city" label="Ville" placeholder="Saisissez une ville" required />
          </v-col>

          <v-col cols="12" md="6">
            <BaseInputTextFields
              v-model="formData.latitude"
              label="Latitude"
              placeholder="Ex: 45.764043"
              required
              inputmode="decimal"
              pattern="[-0-9.]*"
              @update:modelValue="formData.latitude = filterNumbersAndDots($event)"
            />
          </v-col>

          <v-col cols="12" md="6">
            <BaseInputTextFields
              v-model="formData.longitude"
              label="Longitude"
              placeholder="Ex: 4.835659"
              required
              inputmode="decimal"
              pattern="[-0-9.]*"
              @update:modelValue="formData.longitude = filterNumbersAndDots($event)"
            />
          </v-col>

          <v-col cols="12">
            <BaseInputTextarea v-model="formData.description" label="Description" placeholder="Décrivez le lieu..." />
          </v-col>

          <v-col cols="12">
            <v-label class="text-body-2 mb-2">Types d'adresse</v-label>
            <div class="d-flex flex-wrap gap-3">
              <v-checkbox
                v-for="option in adresseTypeOptions"
                :key="option.value"
                v-model="formData.typeOfAdress"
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

          <v-col cols="12">
            <v-label class="text-body-2 mb-2">Points forts</v-label>
            <div class="d-flex flex-wrap gap-3">
              <v-checkbox
                v-for="option in pointsFortsOptions"
                :key="option.value"
                v-model="formData.pointsForts"
                :value="option.value"
                density="compact"
                class="mx-3"
                hide-details
              >
                <template #label>
                  <div class="d-flex align-center gap-2">
                    <span>{{ option.title }}</span>
                  </div>
                </template>
              </v-checkbox>
            </div>
          </v-col>

          <v-col cols="12" md="6">
            <BaseInputNumber
              v-model="formData.noteConsomables"
              label="Note Nourriture/Boissons sur 10"
              min="0"
              max="10"
            />
          </v-col>

          <v-col cols="12" md="6">
            <BaseInputNumber v-model="formData.noteLieu" label="Note du Lieu sur 10" min="0" max="10" />
          </v-col>

          <v-col cols="12" md="6">
            <BaseInputTextFields
              v-model="formData.webSiteLink"
              label="Lien site web (optionnel)"
              placeholder="https://example.com"
            />
          </v-col>

          <v-col cols="12" md="6">
            <BaseInputTextFields
              v-model="formData.googleMapsLink"
              label="Lien Google Maps (optionnel)"
              placeholder="https://maps.app.goo.gl/..."
            />
          </v-col>

          <v-col cols="12" class="d-flex gap-2">
            <v-btn type="submit" color="primary" size="large"> Obtenir le JSON </v-btn>
            <v-btn type="button" color="grey" variant="outlined" size="large" @click="handleReset">
              Réinitialiser
            </v-btn>
          </v-col>

          <v-col v-if="lastJSON" cols="12">
            <BaseCard>
              <template #card-header>
                <div class="d-flex align-center justify-space-between">
                  <BaseTypography text="Objet JSON à copier" :variant="ITypographyVariant.h5" />
                  <v-btn
                    icon="mdiContentCopy"
                    size="x-small"
                    variant="plain"
                    @click="copyToClipboard"
                    :title="`Copier l'objet JSON`"
                  />
                </div>
              </template>
              <template #card-body>
                <v-alert type="info" class="mb-4">
                  Copie cet objet JSON et colle-le dans le tableau de dataAdresses.json :
                </v-alert>
                <pre class="bg-surface pa-4 rounded" style="overflow-x: auto">{{ lastJSON }}</pre>
              </template>
            </BaseCard>
          </v-col>
        </v-row>
      </v-form>
    </template>
  </BaseCard>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import {
  mdiBankOutline,
  mdiBed,
  mdiCamera,
  mdiCoffee,
  mdiDanceBallroom,
  mdiFoodCroissant,
  mdiGlassMugVariant,
  mdiHamburger,
  mdiShopping,
  mdiSilverwareForkKnife,
  mdiStar
} from '@mdi/js'
import { computed, reactive, ref } from 'vue'
import type { VForm } from 'vuetify/components'
import type { IAdresse } from '../interfaces/IAdresse'
import { ADRESSE_TYPE, type IAdresseType } from '../interfaces/IAdresseType'
import { COUNTRY } from '../interfaces/ICountry'
import { POINT_FORT, type IPointsForts } from '../interfaces/IPointsForts'

const form = ref<VForm | null>(null)
const lastJSON = ref('')

const formData = reactive({
  title: '',
  locationName: '',
  country: '',
  city: '',
  latitude: '' as string,
  longitude: '' as string,
  description: '',
  typeOfAdress: [] as IAdresseType[],
  pointsForts: [] as IPointsForts[],
  noteConsomables: undefined as number | undefined,
  noteLieu: undefined as number | undefined,
  webSiteLink: '',
  googleMapsLink: ''
})

const mapAdressTypeIcon = (adresseType?: IAdresseType) => {
  switch (adresseType) {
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
    default:
      return mdiStar
  }
}

const adresseTypeOptions = computed(() =>
  Object.values(ADRESSE_TYPE).map((type) => ({
    value: type,
    title: type,
    icon: mapAdressTypeIcon(type)
  }))
)
const pointsFortsOptions = computed(() =>
  Object.values(POINT_FORT).map((point) => ({
    value: point,
    title: point
  }))
)
const countryOptions = computed(() =>
  Object.values(COUNTRY)
    .map((country) => ({
      title: country,
      value: country
    }))
    .sort((a, b) => a.title.localeCompare(b.title, 'fr'))
)

const filterNumbersAndDots = (value: string) => {
  if (!value) {
    return value
  }
  return value.replace(/[^0-9.,\- ]/g, '')
}

const copyToClipboard = async () => {
  try {
    await navigator.clipboard.writeText(lastJSON.value)
  } catch (err) {
    console.error('Erreur lors de la copie:', err)
  }
}

const handleSubmit = async () => {
  if (!form.value) {
    return
  }
  const { valid } = await form.value.validate()
  if (!valid) {
    return
  }

  // Créer l'objet JSON au format dataAdresses.json
  const newAddress: IAdresse = {
    id: 0,
    typeOfAdress: formData.typeOfAdress,
    pointsForts: formData.pointsForts,
    title: formData.title,
    locationName: formData.locationName,
    country: formData.country,
    city: formData.city,
    latitude: Number(formData.latitude),
    longitude: Number(formData.longitude),
    mainPicSrc: '',
    additionalPicsSrc: [],
    description: formData.description,
    googleMapsLink: formData.googleMapsLink
  }

  // Ajouter les champs optionnels
  if (formData.webSiteLink) {
    newAddress.webSiteLink = formData.webSiteLink
  }
  if (formData.noteConsomables) {
    newAddress.noteConsomables = formData.noteConsomables
  }
  if (formData.noteLieu) {
    newAddress.noteLieu = formData.noteLieu
  }

  lastJSON.value = JSON.stringify(newAddress, null, 2)
}

const handleReset = () => {
  form.value?.reset()
  Object.assign(formData, {
    title: '',
    locationName: '',
    country: '',
    city: '',
    latitude: '',
    longitude: '',
    description: '',
    typeOfAdress: [],
    pointsForts: [],
    noteConsomables: undefined,
    noteLieu: undefined,
    webSiteLink: '',
    googleMapsLink: ''
  })
}
</script>
