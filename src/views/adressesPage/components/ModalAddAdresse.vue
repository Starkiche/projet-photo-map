<template>
  <AdresseFormDialog :icon="mdiMapMarkerPlusOutline" eyebrow="Nouvelle adresse" :heading="heading">
    <!-- Étape recherche : on tape le nom du lieu, le formulaire est pré-rempli depuis le résultat choisi -->
    <div v-if="mode === 'search'" class="add-search">
      <!-- pt-2 : sans cette marge, le label flottant (au-dessus du champ au focus) était rogné par le
           bord haut du conteneur qui défile. -->
      <div class="pt-2">
        <BaseInputTextFields
          v-model="searchQuery"
          label="Rechercher un lieu"
          placeholder="Ex : Le Cerf-Volant, Lyon"
          :prepend-inner-icon="mdiMagnify"
          hide-details
          autofocus
        />
      </div>

      <div v-if="isSearching" class="d-flex justify-center py-8">
        <v-progress-circular indeterminate color="primary" size="28" />
      </div>
      <div v-else-if="searchResults.length" class="add-search__results">
        <button
          v-for="result in searchResults"
          :key="`${result.latitude}-${result.longitude}`"
          type="button"
          class="add-search__result"
          @click="selectResult(result)"
        >
          <span class="add-search__result-icon"><v-icon :icon="resultIcon(result)" size="18" /></span>
          <span class="add-search__result-text">
            <span class="add-search__result-title">{{ result.title }}</span>
            <span class="add-search__result-place">{{ result.locationName }}</span>
          </span>
          <v-icon :icon="mdiChevronRight" size="20" class="add-search__result-arrow" />
        </button>
      </div>
      <div v-else class="add-search__empty">
        <span class="add-search__empty-icon"
          ><v-icon :icon="hasSearched ? mdiMapMarkerQuestionOutline : mdiMapSearchOutline" size="32"
        /></span>
        <div class="add-search__empty-title">
          {{ hasSearched ? 'Aucun lieu trouvé' : 'Quel lieu voulez-vous ajouter ?' }}
        </div>
        <p class="add-search__empty-text">
          {{
            hasSearched
              ? 'Essayez avec le nom de la ville, ou remplissez la fiche vous-même.'
              : 'Tapez le nom d’un restaurant, d’un musée, d’un hôtel… on remplit l’adresse, la ville et la position pour vous.'
          }}
        </p>
      </div>

      <div class="add-search__manual">
        <span>Lieu introuvable ?</span>
        <PmBtn variant="text" size="sm" text="Remplir à la main" :append-icon="mdiArrowRight" @click="mode = 'form'" />
      </div>
    </div>

    <!-- Étape formulaire : pré-rempli si on vient de la recherche, vide sinon -->
    <template v-else>
      <button type="button" class="add-back" :disabled="isLoading" @click="mode = 'search'">
        <v-icon :icon="mdiArrowLeft" size="16" />
        Rechercher un autre lieu
      </button>
      <AdresseFormFields v-model:form="form" v-model:errors="errors" :pays-options="paysOptions" :disabled="isLoading">
        <template #photos>
          <AdressePhotosField
            v-model:main-pic="mainPic"
            v-model:additional-pics="additionalPics"
            v-model:main-pic-src="copiedMainPicSrc"
            v-model:additional-pics-src="copiedAdditionalPicsSrc"
            :disabled="isLoading"
          />
        </template>
      </AdresseFormFields>
    </template>

    <template #footer>
      <PmBtn variant="text" text="Annuler" :disabled="isLoading" @click="close()" />
      <PmBtn v-if="mode === 'form'" text="Ajouter l'adresse" :icon="mdiCheck" :loading="isLoading" @click="add()" />
    </template>
  </AdresseFormDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import AdresseFormDialog from './adresseForm/AdresseFormDialog.vue'
import AdresseFormFields from './adresseForm/AdresseFormFields.vue'
import AdressePhotosField from './adresseForm/AdressePhotosField.vue'
import {
  emptyAdresseFormErrors,
  validateAdresseForm,
  type IAdresseFormFields,
  type IPaysOption
} from './adresseForm/adresseForm'
import { useCreateAdresse } from '@/composables/adresses/useCreateAdresse'
import { useSearchPlaces } from '@/composables/adresses/useSearchPlaces'
import type { GeocodeResult } from '@/services/geocodeService'
import { getAllPays } from '@/services/paysService'
import useModalStore from '@/stores/modalStore'
import {
  mdiArrowLeft,
  mdiArrowRight,
  mdiCheck,
  mdiChevronRight,
  mdiMagnify,
  mdiMapMarkerOutline,
  mdiMapMarkerPlusOutline,
  mdiMapMarkerQuestionOutline,
  mdiMapSearchOutline
} from '@mdi/js'
import { computed, onMounted, ref, watch } from 'vue'
import { getAdresseTypeConfig } from '../adresseTypeConfig'
import { ADRESSE_TYPE, type IAdresseType } from '../interfaces/IAdresseType'
import type { IAdresse } from '../interfaces/IAdresse'

// Pré-remplissage optionnel : soit une sélection de recherche (voir selectResult), soit une copie
// depuis l'adresse d'un autre utilisateur (AdresseCardSidebar.vue → "Ajouter à mes adresses").
// `copyFrom` (ce second cas) : ses liens et ses photos sont repris aussi ; les photos gardées dans le
// formulaire sont copiées par le serveur dans la nouvelle adresse.
const props = defineProps<{ prefill?: GeocodeResult; copyFrom?: IAdresse }>()

const { createAdresse, isLoading } = useCreateAdresse()
const { search: searchPlacesApi, isLoading: isSearching } = useSearchPlaces()
const { close } = useModalStore()

const mode = ref<'search' | 'form'>(props.prefill ? 'form' : 'search')
const searchQuery = ref('')
const searchResults = ref<GeocodeResult[]>([])
const hasSearched = ref(false)

const form = ref<IAdresseFormFields>({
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
const errors = ref(emptyAdresseFormErrors())
const mainPic = ref<File | null>(null)
const additionalPics = ref<File[]>([])
const copiedMainPicSrc = ref(props.copyFrom?.mainPicSrc ?? '')
const copiedAdditionalPicsSrc = ref<string[]>([...(props.copyFrom?.additionalPicsSrc ?? [])])

const heading = computed(() => (mode.value === 'form' && form.value.title.trim()) || 'Ajouter une adresse')

const adresseTypes = Object.values(ADRESSE_TYPE) as IAdresseType[]
const resultIcon = (result: GeocodeResult) =>
  result.typeOfAdress.length ? getAdresseTypeConfig(result.typeOfAdress[0] as IAdresseType).icon : mdiMapMarkerOutline

const paysOptions = ref<IPaysOption[]>([])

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
const selectResult = (result: GeocodeResult, isPrefill = false) => {
  // Autre lieu choisi après une copie : les liens et photos de l'adresse copiée ne lui vont plus.
  if (props.copyFrom && !isPrefill) {
    copiedMainPicSrc.value = ''
    copiedAdditionalPicsSrc.value = []
    form.value.webSiteLink = ''
    form.value.googleMapsLink = ''
  }
  form.value.title = result.title
  form.value.locationName = result.locationName
  form.value.city = result.city ?? ''
  form.value.country = paysOptions.value.some((o) => o.value === result.country) ? result.country : ''
  form.value.latitude = String(result.latitude)
  form.value.longitude = String(result.longitude)
  form.value.typeOfAdress = result.typeOfAdress.filter((t): t is IAdresseType =>
    adresseTypes.includes(t as IAdresseType)
  )
  errors.value = emptyAdresseFormErrors()
  mode.value = 'form'
}

onMounted(async () => {
  const pays = await getAllPays()
  paysOptions.value = pays.map((p) => ({ label: p.nom, value: p.nom, code: p.code }))
  if (props.prefill) selectResult(props.prefill, true)
  if (props.copyFrom) {
    form.value.webSiteLink = props.copyFrom.webSiteLink ?? ''
    form.value.googleMapsLink = props.copyFrom.googleMapsLink ?? ''
  }
})

const add = async () => {
  if (!validateAdresseForm(form.value, errors.value)) return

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
    mainPic: mainPic.value,
    additionalPics: additionalPics.value,
    copyFrom: props.copyFrom
      ? {
          addressId: props.copyFrom.id,
          mainPicSrc: copiedMainPicSrc.value,
          additionalPicsSrc: copiedAdditionalPicsSrc.value
        }
      : undefined
  })
  close()
}
</script>

<style scoped>
/* ---------- Recherche ---------- */
.add-search__results {
  display: flex;
  flex-direction: column;
  margin-top: 14px;
  overflow: hidden;
  border-radius: var(--pm-radius-lg);
  border: 1px solid rgba(var(--v-border-color), 0.14);
}

.add-search__result {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 14px;
  border: none;
  background: none;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}

.add-search__result + .add-search__result {
  border-top: 1px solid rgba(var(--v-border-color), 0.1);
}

.add-search__result:hover,
.add-search__result:focus-visible {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.add-search__result-icon {
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.add-search__result-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.add-search__result-title {
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.add-search__result-place {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.add-search__result-arrow {
  flex-shrink: 0;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-35));
}

.add-search__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 36px 16px 20px;
  text-align: center;
}

.add-search__empty-icon {
  width: 64px;
  height: 64px;
  display: grid;
  place-items: center;
  margin-bottom: 12px;
  border-radius: 50%;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.add-search__empty-title {
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

.add-search__empty-text {
  max-width: 400px;
  margin: 6px 0 0;
  font-size: var(--pm-text-md);
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.add-search__manual {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 2px 4px;
  margin-top: 18px;
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

/* ---------- Formulaire ---------- */
.add-back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 14px;
  padding: 0;
  border: none;
  background: none;
  color: rgb(var(--v-theme-primaryText));
  font-size: var(--pm-text-md);
  font-weight: 700;
  cursor: pointer;
}

.add-back:disabled {
  cursor: not-allowed;
  opacity: var(--pm-alpha-50);
}
</style>
