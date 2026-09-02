<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: 800px; max-width: 95vw;">
    <template #dialog-text>
      <div class="pa-6">
        <div class="d-flex align-center justify-space-between mb-4">
          <BaseTypography :variant="ITypographyVariant.h3" text="Ajouter une adresse" class="font-weight-bold" />
          <v-btn :icon="mdiClose" variant="text" size="small" @click="close()" />
        </div>
        <!-- pt-2 : le champ "Rechercher un lieu" est le tout premier enfant scrollable — sans cette
             marge, le label flottant (déplacé au-dessus du champ au focus) était rogné par le bord
             haut de ce conteneur `overflow-y: auto`, pile là où il doit apparaître. -->
        <div style="max-height: 65vh; overflow-y: auto" class="pr-1 pt-2">
        <!-- Étape recherche : tape le nom du lieu, on pré-remplit le formulaire depuis les résultats -->
        <template v-if="mode === 'search'">
          <BaseInputTextFields
            v-model="searchQuery"
            label="Rechercher un lieu"
            placeholder="Ex: Le Cerf-Volant, Lyon"
            :prepend-inner-icon="mdiMagnify"
            autofocus
          />
          <div v-if="isSearching" class="d-flex justify-center py-6">
            <v-progress-circular indeterminate color="primary" size="24" />
          </div>
          <div v-else-if="searchResults.length" class="d-flex flex-column ga-2 mt-3">
            <v-card
              v-for="result in searchResults"
              :key="`${result.latitude}-${result.longitude}`"
              variant="outlined"
              class="pa-3 cursor-pointer"
              @click="selectResult(result)"
            >
              <BaseTypography :text="result.title" :variant="ITypographyVariant.body1" class="font-weight-semiBold" />
              <BaseTypography :text="result.locationName" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
            </v-card>
          </div>
          <BaseTypography
            v-else-if="hasSearched"
            text="Aucun résultat trouvé pour cette recherche."
            :variant="ITypographyVariant.body2"
            class="text-medium-emphasis text-center mt-6"
          />
          <div class="text-center mt-6">
            <BaseBtnPrimary text="Remplir manuellement" variant="text" @click="mode = 'form'" />
          </div>
        </template>

        <!-- Étape formulaire : pré-rempli si on vient de la recherche, vide sinon -->
        <template v-else>
          <BaseBtnPrimary
            text="Rechercher un autre lieu"
            variant="text"
            size="small"
            :prepend-icon="mdiArrowLeft"
            class="mb-2"
            @click="mode = 'search'"
          />
        <v-form :disabled="isLoading">
          <v-row>
            <!-- Titre -->
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.title"
                label="Titre de l'adresse"
                placeholder="Ex: Le Cerf-Volant"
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
                placeholder="Ex: 186 Av. des Frères Lumière, 69008 Lyon"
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
                placeholder="Saisissez une ville"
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
                placeholder="Ex: 45.764043"
                required
                inputmode="decimal"
                :error-messages="errors.latitude"
                @update:model-value="
                  (v: string | number | null) => {
                    form.latitude = filterNumbersAndDots(v)
                    errors.latitude = ''
                  }
                "
                @blur="form.latitude = cleanCoordinate(filterNumbersAndDots(form.latitude))"
              />
            </v-col>

            <!-- Longitude -->
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.longitude"
                label="Longitude"
                placeholder="Ex: 4.835659"
                required
                inputmode="decimal"
                :error-messages="errors.longitude"
                @update:model-value="
                  (v: string | number | null) => {
                    form.longitude = filterNumbersAndDots(v)
                    errors.longitude = ''
                  }
                "
                @blur="form.longitude = cleanCoordinate(filterNumbersAndDots(form.longitude))"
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
                  :disabled="isLoading"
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
                  :disabled="isLoading"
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
                :disabled="isLoading"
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
                :disabled="isLoading"
                variant="outlined"
                control-variant="stacked"
              />
            </v-col>

            <!-- Photo principale -->
            <v-col cols="12" sm="6">
              <v-label class="text-body-2 mb-2">Photo principale</v-label>
              <div
                class="d-flex align-center justify-center border-2 border-dashed pa-4 rounded"
                :tabindex="isLoading ? -1 : 0"
                :style="
                  isLoading
                    ? 'cursor:not-allowed;border-color:rgba(0,0,0,0.1);opacity:0.5'
                    : mainPicDragging
                      ? 'cursor:pointer;border-color:rgb(var(--v-theme-primary));background:rgba(var(--v-theme-primary),0.05)'
                      : 'cursor:pointer;border-color:rgba(0,0,0,0.1)'
                "
                @click="!isLoading && mainPicInputRef?.click()"
                @dragover.prevent="!isLoading && (mainPicDragging = true)"
                @dragleave.prevent="mainPicDragging = false"
                @drop.prevent="!isLoading && handleMainPicDrop($event as DragEvent)"
                @paste.prevent="!isLoading && handleMainPicPaste($event as ClipboardEvent)"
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
                    :text="form.mainPic ? form.mainPic.name : 'Cliquez, glissez ou collez la photo principale'"
                    :variant="ITypographyVariant.body2"
                  />
                </div>
              </div>
              <div v-if="form.mainPic" class="mt-2 d-flex align-center justify-between pa-2 bg-blue50 rounded">
                <BaseTypography :text="form.mainPic.name" :variant="ITypographyVariant.caption" />
                <v-icon
                  :icon="mdiClose"
                  size="small"
                  :style="isLoading ? 'pointer-events:none;opacity:0.4' : 'cursor:pointer'"
                  @click="!isLoading && (form.mainPic = null)"
                />
              </div>
            </v-col>

            <!-- Photos supplémentaires -->
            <v-col cols="12" sm="6">
              <v-label class="text-body-2 mb-2">Photos supplémentaires</v-label>
              <div
                class="d-flex align-center justify-center border-2 border-dashed pa-4 rounded"
                :tabindex="isLoading ? -1 : 0"
                :style="
                  isLoading
                    ? 'cursor:not-allowed;border-color:rgba(0,0,0,0.1);opacity:0.5'
                    : additionalPicsDragging
                      ? 'cursor:pointer;border-color:rgb(var(--v-theme-primary));background:rgba(var(--v-theme-primary),0.05)'
                      : 'cursor:pointer;border-color:rgba(0,0,0,0.1)'
                "
                @click="!isLoading && additionalPicsInputRef?.click()"
                @dragover.prevent="!isLoading && (additionalPicsDragging = true)"
                @dragleave.prevent="additionalPicsDragging = false"
                @drop.prevent="!isLoading && handleAdditionalPicsDrop($event as DragEvent)"
                @paste.prevent="!isLoading && handleAdditionalPicsPaste($event as ClipboardEvent)"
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
                  <BaseTypography text="Cliquez, glissez ou collez des photos" :variant="ITypographyVariant.body2" />
                  <BaseTypography
                    :text="`${form.additionalPics.length} fichier(s) sélectionné(s)`"
                    :variant="ITypographyVariant.caption"
                    textColor="grey700"
                    class="mt-1"
                  />
                </div>
              </div>
              <div v-if="form.additionalPics.length" class="mt-3">
                <div
                  v-for="(file, index) in form.additionalPics"
                  :key="index"
                  class="d-flex align-center justify-between mb-2 pa-2 bg-blue50 rounded"
                >
                  <BaseTypography :text="file.name" :variant="ITypographyVariant.caption" />
                  <v-icon
                    :icon="mdiClose"
                    size="small"
                    :style="isLoading ? 'pointer-events:none;opacity:0.4' : 'cursor:pointer'"
                    @click="!isLoading && form.additionalPics.splice(index, 1)"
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
                :disabled="isLoading"
              />
            </v-col>
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.googleMapsLink"
                label="Lien Google Maps (optionnel)"
                placeholder="https://maps.app.goo.gl/..."
                :disabled="isLoading"
              />
            </v-col>
          </v-row>
        </v-form>
        </template>
        </div>
        <div class="d-flex justify-end ga-3 mt-6">
          <BaseBtnPrimary variant="outlined" text="Annuler" :loading="isLoading" @click="close()" />
          <BaseBtnPrimary
            v-if="mode === 'form'"
            text="Ajouter l'adresse"
            :loading="isLoading"
            @click="add()"
          />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import { useCreateAdresse } from '@/composables/adresses/useCreateAdresse'
import { useSearchPlaces } from '@/composables/adresses/useSearchPlaces'
import type { GeocodeResult } from '@/services/geocodeService'
import { getFlagUrl } from '@/helpers/Flag.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { getAllPays } from '@/services/paysService'
import useModalStore from '@/stores/modalStore'
import {
  mdiArrowLeft,
  mdiBankOutline,
  mdiBeach,
  mdiBed,
  mdiBreadSlice,
  mdiCamera,
  mdiClose,
  mdiCloudUploadOutline,
  mdiCoffee,
  mdiDanceBallroom,
  mdiFoodCroissant,
  mdiGlassMugVariant,
  mdiHamburger,
  mdiIceCream,
  mdiMagnify,
  mdiMusic,
  mdiPizza,
  mdiShopping,
  mdiSilverwareForkKnife,
  mdiSpa,
  mdiStar,
  mdiTree
} from '@mdi/js'
import { computed, onMounted, ref, watch } from 'vue'
import { ADRESSE_TYPE, type IAdresseType } from '../interfaces/IAdresseType'
import { POINT_FORT, type IPointsForts } from '../interfaces/IPointsForts'

// Pré-remplissage optionnel : soit une sélection de recherche (voir selectResult), soit une copie
// depuis l'adresse d'un autre utilisateur (AdresseCardSidebar.vue → "Ajouter à mes adresses").
const props = defineProps<{ prefill?: GeocodeResult }>()

const { createAdresse, isLoading } = useCreateAdresse()
const { search: searchPlacesApi, isLoading: isSearching } = useSearchPlaces()
const { close } = useModalStore()

const mode = ref<'search' | 'form'>(props.prefill ? 'form' : 'search')
const searchQuery = ref('')
const searchResults = ref<GeocodeResult[]>([])
const hasSearched = ref(false)

const mainPicInputRef = ref<HTMLInputElement>()
const additionalPicsInputRef = ref<HTMLInputElement>()
const mainPicDragging = ref(false)
const additionalPicsDragging = ref(false)

const form = ref({
  title: '',
  locationName: '',
  country: '',
  city: '',
  latitude: '',
  longitude: '',
  description: '',
  typeOfAdress: [] as IAdresseType[],
  pointsForts: [] as IPointsForts[],
  noteConsomables: undefined as number | undefined,
  noteLieu: undefined as number | undefined,
  webSiteLink: '',
  googleMapsLink: '',
  mainPic: null as File | null,
  additionalPics: [] as File[]
})

const errors = ref({
  title: '',
  locationName: '',
  country: '',
  city: '',
  latitude: '',
  longitude: ''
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

const cleanCoordinate = (value: string): string => {
  return value.replace(/,/g, '').replace(/\s/g, '')
}

const handleMainPicSelect = (event: Event) => {
  const target = event.target as HTMLInputElement
  if (target.files?.[0]) {
    form.value.mainPic = target.files[0]
  }
}

const handleAdditionalPicsSelect = (event: Event) => {
  const target = event.target as HTMLInputElement
  if (target.files) {
    form.value.additionalPics = [...form.value.additionalPics, ...Array.from(target.files)]
    target.value = ''
  }
}

const handleMainPicDrop = (event: DragEvent) => {
  mainPicDragging.value = false
  const file = event.dataTransfer?.files?.[0]
  if (file) form.value.mainPic = file
}

const handleMainPicPaste = (event: ClipboardEvent) => {
  const file = event.clipboardData?.files?.[0]
  if (file) form.value.mainPic = file
}

const handleAdditionalPicsDrop = (event: DragEvent) => {
  additionalPicsDragging.value = false
  const files = event.dataTransfer?.files
  if (files?.length) {
    form.value.additionalPics = [...form.value.additionalPics, ...Array.from(files)]
  }
}

const handleAdditionalPicsPaste = (event: ClipboardEvent) => {
  const files = event.clipboardData?.files
  if (files?.length) {
    form.value.additionalPics = [...form.value.additionalPics, ...Array.from(files)]
  }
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

// Debounce (400ms) + jeton pour ignorer une réponse tardive si l'utilisateur a retapé entre-temps
// (la requête précédente peut répondre après la suivante, réseau oblige).
let debounceTimer: ReturnType<typeof setTimeout> | undefined
let searchToken = 0

watch(searchQuery, (value) => {
  if (debounceTimer) clearTimeout(debounceTimer)
  const trimmed = value.trim()
  if (trimmed.length < 3) {
    searchResults.value = []
    hasSearched.value = false
    return
  }
  debounceTimer = setTimeout(() => runSearch(trimmed), 400)
})

const runSearch = async (query: string) => {
  const token = ++searchToken
  const results = await searchPlacesApi(query)
  if (token !== searchToken) return
  searchResults.value = results
  hasSearched.value = true
}

// Pré-remplit le formulaire depuis un résultat de recherche — uniquement avec des valeurs qui
// correspondent réellement à une option existante (pays/type), pour ne jamais laisser un champ
// silencieusement rempli d'une valeur qui ne matchera aucune option du select correspondant.
const selectResult = (result: GeocodeResult) => {
  form.value.title = result.title
  form.value.locationName = result.locationName
  form.value.city = result.city ?? ''
  form.value.country = paysOptions.value.some((o) => o.value === result.country) ? result.country : ''
  form.value.latitude = String(result.latitude)
  form.value.longitude = String(result.longitude)
  form.value.typeOfAdress = result.typeOfAdress.filter((t): t is IAdresseType =>
    adresseTypeOptions.value.some((o) => o.value === t)
  )
  mode.value = 'form'
}

onMounted(async () => {
  const pays = await getAllPays()
  paysOptions.value = pays.map((p) => ({ label: p.nom, value: p.nom, code: p.code }))
  if (props.prefill) selectResult(props.prefill)
})

const add = async () => {
  if (!validate()) {
    return
  }

  await createAdresse({
    title: form.value.title,
    locationName: form.value.locationName,
    country: form.value.country,
    city: form.value.city.trim() || undefined,
    latitude: Number(form.value.latitude),
    longitude: Number(form.value.longitude),
    description: form.value.description,
    typeOfAdress: form.value.typeOfAdress,
    pointsForts: form.value.pointsForts,
    noteConsomables: form.value.noteConsomables,
    noteLieu: form.value.noteLieu,
    webSiteLink: form.value.webSiteLink || undefined,
    googleMapsLink: form.value.googleMapsLink || undefined,
    mainPic: form.value.mainPic,
    additionalPics: form.value.additionalPics
  })

  form.value = {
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
    googleMapsLink: '',
    mainPic: null,
    additionalPics: []
  }

  errors.value = { title: '', locationName: '', country: '', city: '', latitude: '', longitude: '' }
  close()
}
</script>
