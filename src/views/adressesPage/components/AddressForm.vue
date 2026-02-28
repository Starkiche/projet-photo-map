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

          <v-col v-if="submitError" cols="12">
            <v-alert type="error" closable @click:close="submitError = ''">{{ submitError }}</v-alert>
          </v-col>

          <v-col cols="12" class="d-flex gap-2">
            <v-btn type="submit" color="primary" size="large" :loading="isSubmitting"> Ajouter l'adresse </v-btn>
            <v-btn type="button" color="grey" variant="outlined" size="large" @click="handleReset">
              Réinitialiser
            </v-btn>
          </v-col>
        </v-row>
      </v-form>
    </template>
  </BaseCard>
</template>

<script setup lang="ts">
import { createAddress } from '@/services/adressesService'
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

const emit = defineEmits<{ addressAdded: [address: IAdresse] }>()

const form = ref<VForm | null>(null)
const isSubmitting = ref(false)
const submitError = ref('')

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


const handleSubmit = async () => {
  if (!form.value) {
    return
  }
  const { valid } = await form.value.validate()
  if (!valid) {
    return
  }

  isSubmitting.value = true
  submitError.value = ''

  try {
    const created = await createAddress({
      title: formData.title,
      locationName: formData.locationName,
      country: formData.country,
      city: formData.city || undefined,
      latitude: Number(formData.latitude),
      longitude: Number(formData.longitude),
      description: formData.description,
      typeOfAdress: formData.typeOfAdress,
      pointsForts: formData.pointsForts,
      noteConsomables: formData.noteConsomables,
      noteLieu: formData.noteLieu,
      webSiteLink: formData.webSiteLink || undefined,
      googleMapsLink: formData.googleMapsLink || undefined
    })
    emit('addressAdded', created)
    handleReset()
  } catch (err) {
    submitError.value = err instanceof Error ? err.message : 'Une erreur est survenue'
  } finally {
    isSubmitting.value = false
  }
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
