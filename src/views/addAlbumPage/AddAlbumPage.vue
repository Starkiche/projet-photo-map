<template>
  <v-container class="py-8 d-flex flex-column align-center" style="max-width: 620px">
    <div class="w-100 mb-8">
      <div class="d-flex justify-space-between align-end mb-1">
        <BaseTypography
          :text="`Étape ${currentStepIndex + 1} sur ${steps.length}`"
          :variant="ITypographyVariant.caption"
          class="text-medium-emphasis"
        />
        <BaseBtnPrimary variant="text" size="small" text="Annuler" :disabled="isLoading" @click="goBack" />
      </div>
      <v-progress-linear
        :model-value="((currentStepIndex + 1) / steps.length) * 100"
        color="primary"
        height="6"
        rounded
      />
    </div>

    <v-form class="w-100" @submit.prevent="goNext">
      <BaseTypography
        :text="currentStep.question"
        :variant="ITypographyVariant.h2"
        class="mb-6 text-center font-weight-bold"
      />

      <!-- Titre -->
      <div v-if="currentStep.key === 'title'">
        <BaseInputTextFields
          v-model="form.title"
          label="Titre"
          placeholder="ex: Été 2025"
          autofocus
          maxlength="30"
          counter="30"
          :error-messages="error"
          @update:model-value="error = ''"
          @keyup.enter="goNext"
        />
      </div>

      <!-- Pays et lieux -->
      <div v-else-if="currentStep.key === 'countriesAndLocations'">
        <v-autocomplete
          v-model="form.countries"
          v-model:search="paysSearch"
          :items="visiblePaysOptions"
          :hide-no-data="hidePaysSuggestions"
          item-title="label"
          item-value="value"
          multiple
          chips
          closable-chips
          clearable
          class="mb-4"
          :error-messages="countriesErrorMessage"
          @update:model-value="onCountriesChange"
        >
          <template #label>
            <span class="text-body-2">Pays</span>
          </template>
          <template #item="{ item, props: itemProps }">
            <v-list-item v-bind="itemProps" :title="item.label">
              <template #prepend>
                <img :src="getFlagUrl(item.code)" width="24" height="18" class="rounded-sm mr-2" alt="" />
              </template>
            </v-list-item>
          </template>
        </v-autocomplete>
        <BaseTypography
          text="Séparez les lieux par une virgule."
          :variant="ITypographyVariant.caption"
          text-color="grey700"
          class="font-italic mb-1 d-block"
          style="font-size: 0.7rem"
        />
        <v-combobox
          v-model="form.locations"
          v-model:search="locationSearch"
          multiple
          chips
          closable-chips
          hide-no-data
          :error-messages="locationsErrorMessage"
          @update:model-value="error = ''"
          @keydown="onLocationKeydown"
        >
          <template #label>
            <span class="text-body-2">Lieux</span>
          </template>
        </v-combobox>
        <BaseTypography
          text="Quel(s) pays concerne votre album ? Un road trip ou une correspondance peuvent en traverser plusieurs. Et quels lieux précis y sont associés (villes, sites, quartiers...) ?"
          :variant="ITypographyVariant.caption"
          text-color="grey700"
          class="font-italic mt-1"
          style="font-size: 0.7rem"
        />
      </div>

      <!-- Résumé -->
      <div v-else-if="currentStep.key === 'resume'">
        <BaseInputTextarea
          v-model="form.resume"
          label="Résumé"
          placeholder="Décrivez votre album..."
          :max-length="1000"
          :max-lines="6"
          :error-messages="error"
          @update:model-value="error = ''"
        />
        <BaseTypography
          text="De quoi parle cet album, avec qui vous étiez (famille, amis, en solo...), et si c'était un voyage, ce que vous avez préféré."
          :variant="ITypographyVariant.caption"
          text-color="grey700"
          class="font-italic mt-1"
          style="font-size: 0.7rem"
        />
      </div>

      <!-- Visibilité -->
      <div v-else-if="currentStep.key === 'visibility'">
        <BaseInputSelect v-model="form.visibility" :items="ALBUM_VISIBILITY_OPTIONS" label="Visibilité" />
      </div>

      <!-- Dates -->
      <div v-else-if="currentStep.key === 'dates'">
        <BaseInputDate
          v-model:selected-dates="selectedDatesRange"
          :datepicker="{ multiple: 'range', max: new Date() }"
          label="Dates *"
        />
        <BaseTypography v-if="error" :text="error" :variant="ITypographyVariant.caption" class="text-red" />
      </div>

      <!-- Tags -->
      <div v-else-if="currentStep.key === 'tags'">
        <div class="d-flex flex-wrap justify-center ga-2">
          <v-chip
            v-for="interest in PHOTOGRAPHY_INTERESTS"
            :key="interest.value"
            :prepend-icon="interest.icon"
            :variant="form.tags.includes(interest.value) ? 'flat' : 'outlined'"
            :color="form.tags.includes(interest.value) ? 'primary' : undefined"
            size="small"
            class="cursor-pointer"
            @click="toggleTag(interest.value)"
          >
            {{ interest.label }}
          </v-chip>
        </div>
      </div>

      <!-- Photos -->
      <div v-else-if="currentStep.key === 'photos'">
        <template v-if="isLoading">
          <div class="d-flex flex-column align-center text-center pa-6">
            <v-progress-circular indeterminate color="primary" size="40" class="mb-4" />
            <BaseTypography
              text="Création de votre album en cours..."
              :variant="ITypographyVariant.body1"
              class="font-weight-semiBold mb-1"
            />
            <!-- Les photos partent par lots (cf. useCreateVoyage.ts) : progression réelle. -->
            <BaseTypography
              v-if="totalPhotos > 0"
              :text="`${uploadedPhotos} / ${totalPhotos} photos envoyées`"
              :variant="ITypographyVariant.body2"
              class="text-medium-emphasis mb-2"
            />
            <v-progress-linear
              v-if="totalPhotos > 0"
              :model-value="(uploadedPhotos / totalPhotos) * 100"
              color="primary"
              rounded
              height="6"
              class="mb-4"
              style="max-width: 320px"
            />
            <v-card variant="tonal" color="primary" rounded="lg" class="pa-4 text-left">
              <div class="d-flex ga-3">
                <v-icon :icon="mdiLightbulbOnOutline" color="primary" class="flex-shrink-0" />
                <BaseTypography
                  text="Le saviez-vous ? Une fois l'album créé, vous pourrez ajouter des notes qui décrivent jour par jour ce que vous avez fait, dans quel contexte vous avez pris ces photos, où vous êtes allé(e)... Vous pourrez aussi lier des adresses à chaque note."
                  :variant="ITypographyVariant.body2"
                />
              </div>
            </v-card>
          </div>
        </template>
        <template v-else>
          <PhotoGeoTipAlert />
          <div
            v-if="isSelectionLimitReached"
            class="d-flex flex-column align-center text-center pa-4 rounded"
            style="border: 2px dashed rgba(0, 0, 0, 0.1)"
          >
            <v-icon :icon="mdiAlertCircleOutline" size="large" color="error" class="mb-2" />
            <BaseTypography :text="limitReachedMessage" :variant="ITypographyVariant.body2" class="text-red" />
            <BaseTypography
              :text="`${form.photos.length}/${MAX_PHOTOS} fichier(s) — ${formatBytes(totalPhotosSizeBytes)} / 1 Go`"
              :variant="ITypographyVariant.caption"
              textColor="grey700"
              class="mt-1"
            />
          </div>
          <div
            v-else
            class="d-flex align-center justify-center border-2 border-dashed pa-4 rounded"
            @click="triggerFileInput()"
            style="cursor: pointer; border-color: rgba(0, 0, 0, 0.1)"
          >
            <input
              ref="fileInputRef"
              type="file"
              multiple
              :accept="IMAGE_UPLOAD_ACCEPT"
              style="display: none"
              @change="handleFileSelect"
            />
            <div class="text-center">
              <v-icon :icon="mdiCloudUploadOutline" size="large" class="mb-2" />
              <BaseTypography text="Cliquez ou glissez les photos ici" :variant="ITypographyVariant.body2" />
              <BaseTypography
                :text="`${form.photos.length}/${MAX_PHOTOS} fichier(s) — ${formatBytes(totalPhotosSizeBytes)} / 1 Go`"
                :variant="ITypographyVariant.caption"
                textColor="grey700"
                class="mt-1"
              />
            </div>
          </div>
          <BaseTypography v-if="error" :text="error" :variant="ITypographyVariant.caption" class="text-red mt-1" />
          <div v-if="form.photos.length" class="mt-3">
            <div
              v-for="{ file, index } in visiblePhotos"
              :key="index"
              class="d-flex align-center justify-space-between mb-2 pa-2 bg-blue50 rounded"
            >
              <BaseTypography :text="file.name" :variant="ITypographyVariant.caption" />
              <v-icon :icon="mdiClose" size="small" class="cursor-pointer" @click="removeFile(index)" />
            </div>
            <div
              v-if="form.photos.length > PHOTOS_PREVIEW_COUNT && !showAllPhotos"
              class="d-flex align-center justify-center mb-2 pa-2 bg-blue50 rounded cursor-pointer"
              @click="showAllPhotos = true"
            >
              <BaseTypography
                :text="`Voir plus (+${form.photos.length - PHOTOS_PREVIEW_COUNT})`"
                :variant="ITypographyVariant.caption"
                class="font-weight-semiBold"
              />
            </div>
            <div
              v-else-if="form.photos.length > PHOTOS_PREVIEW_COUNT"
              class="d-flex align-center justify-center mb-2 pa-2 bg-blue50 rounded cursor-pointer"
              @click="showAllPhotos = false"
            >
              <BaseTypography text="Voir moins -" :variant="ITypographyVariant.caption" class="font-weight-semiBold" />
            </div>
          </div>
        </template>
      </div>

      <div class="d-flex justify-space-between align-center mt-8">
        <BaseBtnPrimary
          v-if="currentStepIndex > 0"
          variant="text"
          text="Précédent"
          :prepend-icon="mdiArrowLeft"
          :disabled="isLoading"
          @click="goPrevious"
        />
        <span v-else />
        <BaseBtnPrimary
          :text="isLastStep ? 'Créer l\'album' : 'Continuer'"
          :append-icon="isLastStep ? undefined : mdiArrowRight"
          :loading="isLoading"
          @click="goNext"
        />
      </div>
    </v-form>
  </v-container>
</template>

<script setup lang="ts">
import PhotoGeoTipAlert from '@/components/app/PhotoGeoTipAlert.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputSelect from '@/components/ui-kit/form/BaseInputSelect.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import { IMAGE_UPLOAD_ACCEPT } from '@/constants/imageUploadAccept'
import { PHOTOGRAPHY_INTERESTS } from '@/constants/photographyInterests'
import { useCreateVoyage } from '@/composables/voyages/useCreateVoyage'
import { dateFormat } from '@/helpers/Date.helper'
import { getFlagUrl } from '@/helpers/Flag.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { getAllPays } from '@/services/paysService'
import { useLoaderStore } from '@/stores/loaderStore'
import type { IVoyageCreateForm } from '@/views/voyagesPage/interfaces/IVoyageCreateForm'
import { ALBUM_VISIBILITY_OPTIONS } from '@/views/voyagesPage/constants/albumVisibilityOptions'
import {
  mdiAlertCircleOutline,
  mdiArrowLeft,
  mdiArrowRight,
  mdiClose,
  mdiCloudUploadOutline,
  mdiLightbulbOnOutline
} from '@mdi/js'
import { computed, onMounted, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'

const props = defineProps<{ username: string }>()

const loaderStore = useLoaderStore()
const { createVoyage, isLoading, uploadedPhotos, totalPhotos } = useCreateVoyage()

const fileInputRef = ref<HTMLInputElement>()

const form = ref<IVoyageCreateForm>({
  title: '',
  resume: '',
  countries: [],
  startDate: '',
  endDate: '',
  locations: [],
  photos: [],
  tags: [],
  visibility: 'public'
})

const paysOptions = ref<{ label: string; value: string; code: string }[]>([])
const paysSearch = ref('')

const { mobile } = useDisplay()

// Sur mobile, la liste des ~200 pays en entier avant toute saisie est illisible (le clavier
// virtuel ne laisse quasiment plus de place à l'écran) — on masque les suggestions tant que
// l'utilisateur n'a pas tapé au moins 2 caractères, le filtrage natif de v-autocomplete prenant
// ensuite le relais sur la liste complète. Comportement inchangé sur desktop.
const hidePaysSuggestions = computed(() => mobile.value && paysSearch.value.trim().length < 2)
const visiblePaysOptions = computed(() => (hidePaysSuggestions.value ? [] : paysOptions.value))

onMounted(async () => {
  // Le loader global est déclenché par le routeur à chaque navigation (router.beforeEach) et
  // attend qu'on le masque nous-même — sans cet appel il reste affiché jusqu'au timeout de
  // sécurité (5s, voir loaderStore.ts), alors que l'étape 1 n'a besoin d'aucune donnée pour s'afficher.
  loaderStore.hide()

  const pays = await getAllPays()
  paysOptions.value = pays.map((p) => ({ label: p.nom, value: p.nom, code: p.code }))
})

const MAX_COUNTRIES = 10

// Vuetify ne vide pas le texte de recherche après une sélection en mode multiple : sans ça,
// le texte tapé pour trouver un premier pays reste et empêche de filtrer sur le pays suivant.
watch(
  () => form.value.countries,
  () => {
    paysSearch.value = ''
  }
)

// Géré ici plutôt que dans un `watch` séparé qui écraserait le message "Maximum X pays" : le
// `@update:model-value="error = ''"` initialement sur le champ s'exécutait après un watch sur
// form.countries, effaçant systématiquement l'erreur qu'on venait de poser sur le même changement.
const onCountriesChange = (countries: string[]) => {
  if (countries.length > MAX_COUNTRIES) {
    form.value.countries = countries.slice(0, MAX_COUNTRIES)
    error.value = `Maximum ${MAX_COUNTRIES} pays par album`
  } else {
    error.value = ''
  }
}

// La virgule valide le lieu en cours de saisie sans quitter le champ (sinon seul un blur/refocus
// le faisait, cf. demande utilisateur) — Enter reste aussi utilisable, comportement natif de
// v-combobox conservé en plus de celui-ci.
const locationSearch = ref('')

const onLocationKeydown = (event: KeyboardEvent) => {
  if (event.key !== ',') return
  event.preventDefault()

  const value = locationSearch.value.trim()
  if (!value) return

  if (!form.value.locations.includes(value)) {
    form.value.locations = [...form.value.locations, value]
  }
  locationSearch.value = ''
  error.value = ''
}

const selectedDatesRange = ref<Date[]>([])

watch(selectedDatesRange, (dates) => {
  form.value.startDate = dates[0] ? dateFormat(dates[0]) : ''
  form.value.endDate = dates[1] ? dateFormat(dates[1]) : ''
  error.value = ''
})

const toggleTag = (value: string) => {
  const index = form.value.tags.indexOf(value)
  if (index === -1) form.value.tags.push(value)
  else form.value.tags.splice(index, 1)
}

type StepKey = 'title' | 'countriesAndLocations' | 'resume' | 'visibility' | 'dates' | 'tags' | 'photos'

const steps: { key: StepKey; question: string; validate?: () => string }[] = [
  {
    key: 'title',
    question: "Comment s'appelle votre album ?",
    validate: () => (form.value.title.trim() ? '' : 'Le titre est requis')
  },
  {
    key: 'countriesAndLocations',
    question: 'Où était-ce ?',
    validate: () => {
      if (!form.value.countries.length) return 'Au moins un pays est requis'
      if (!form.value.locations.length) return 'Au moins un lieu est requis'
      return ''
    }
  },
  {
    key: 'resume',
    question: 'Décrivez votre album en quelques mots',
    validate: () => (form.value.resume.trim() ? '' : 'Le résumé est requis')
  },
  { key: 'visibility', question: 'Qui peut voir cet album ?' },
  {
    key: 'dates',
    question: 'Votre album concerne quelle période ?',
    validate: () => (form.value.startDate && form.value.endDate ? '' : 'Les dates de début et de fin sont requises')
  },
  { key: 'tags', question: 'Quels thèmes correspondent à cet album ?' },
  { key: 'photos', question: 'Ajoutez vos photos' }
]

const currentStepIndex = ref(0)
const currentStep = computed(() => steps[currentStepIndex.value]!)
const isLastStep = computed(() => currentStepIndex.value === steps.length - 1)
const error = ref('')

// L'étape "countriesAndLocations" a deux champs distincts (Pays, Lieux) mais un seul message
// d'erreur possible à la fois (`validate()` retourne au premier problème trouvé) — sans ce
// filtrage, `:error-messages="error"` sur les deux champs affichait le message pays sous le champ
// lieux (et inversement) dès que l'un des deux était rempli.
const countriesErrorMessage = computed(() => (error.value.includes('lieu') ? '' : error.value))
const locationsErrorMessage = computed(() => (error.value.includes('lieu') ? error.value : ''))

const MAX_PHOTOS = 100
const MAX_TOTAL_SIZE_BYTES = 1024 * 1024 * 1024 // 1 Go
const PHOTOS_PREVIEW_COUNT = 10

const showAllPhotos = ref(false)

// Garde l'index d'origine (dans form.photos) à chaque entrée affichée, pour que "Voir plus" /
// la suppression d'une photo continuent de cibler le bon fichier même si la liste est tronquée.
const visiblePhotos = computed(() => {
  const withIndex = form.value.photos.map((file, index) => ({ file, index }))
  return showAllPhotos.value ? withIndex : withIndex.slice(0, PHOTOS_PREVIEW_COUNT)
})

const totalPhotosSizeBytes = computed(() => form.value.photos.reduce((sum, f) => sum + f.size, 0))

// La troncature dans handleFileSelect s'arrête toujours juste EN-DESSOUS de MAX_TOTAL_SIZE_BYTES
// (jamais au-dessus) : le total ne l'atteint donc quasiment jamais exactement, un simple
// `totalPhotosSizeBytes >= MAX_TOTAL_SIZE_BYTES` ne se déclencherait donc pratiquement jamais.
// On retient plutôt le fait qu'une sélection a dû être tronquée pour cause de taille.
const sizeLimitReached = ref(false)

const isSelectionLimitReached = computed(() => form.value.photos.length >= MAX_PHOTOS || sizeLimitReached.value)

const limitReachedMessage = computed(() => {
  if (form.value.photos.length >= MAX_PHOTOS) {
    return `La limite de ${MAX_PHOTOS} photos est atteinte. Vous devez supprimer des photos pour pouvoir en ajouter d'autres.`
  }
  return "Vous avez atteint la limite de 1 Go. Pour ajouter d'autres photos, vous devez en supprimer certaines."
})

const formatBytes = (bytes: number): string => {
  const GB = 1024 * 1024 * 1024
  const MB = 1024 * 1024
  if (bytes >= GB) return `${(bytes / GB).toFixed(2)} Go`
  return `${Math.round(bytes / MB)} Mo`
}

const triggerFileInput = () => fileInputRef.value?.click()

const handleFileSelect = (event: Event) => {
  const input = event.target as HTMLInputElement
  const files = input.files
  if (!files) return

  // Une nouvelle sélection s'ajoute aux photos déjà choisies (ré-ouvrir le sélecteur ne doit pas
  // effacer ce qui a déjà été ajouté) — les limites de nombre/taille s'appliquent au total cumulé.
  // `IMAGE_UPLOAD_ACCEPT` inclut volontairement un type non-image (voir ce fichier) pour éviter le
  // Photo Picker d'Android : on filtre donc ici les fichiers réellement non-images qu'il laisse
  // passer en conséquence.
  const newFiles = Array.from(files).filter((file) => file.type.startsWith('image/'))
  const rejectedCount = files.length - newFiles.length
  const startCount = form.value.photos.length
  let totalSize = form.value.photos.reduce((sum, f) => sum + f.size, 0)
  let stoppedOnSize = false

  for (const file of newFiles) {
    if (form.value.photos.length >= MAX_PHOTOS) break
    if (totalSize + file.size > MAX_TOTAL_SIZE_BYTES) {
      stoppedOnSize = true
      break
    }
    form.value.photos.push(file)
    totalSize += file.size
  }

  input.value = ''
  const addedCount = form.value.photos.length - startCount
  sizeLimitReached.value = stoppedOnSize

  if (form.value.photos.length >= MAX_PHOTOS && addedCount < newFiles.length) {
    error.value = `Maximum ${MAX_PHOTOS} photos — seules ${addedCount} des ${newFiles.length} nouvelle(s) photo(s) ont été ajoutées`
  } else if (stoppedOnSize) {
    error.value = `Taille totale limitée à 1 Go — seules ${addedCount} des ${newFiles.length} nouvelle(s) photo(s) ont été ajoutées`
  } else if (rejectedCount > 0) {
    error.value = `${rejectedCount} fichier(s) ignoré(s) car ce ne sont pas des images`
  } else {
    error.value = ''
  }
}

const removeFile = (index: number) => {
  form.value.photos.splice(index, 1)
  // Une suppression libère potentiellement assez de place pour réessayer d'ajouter des photos ;
  // le message de troncature affiché lors de la dernière sélection n'a plus lieu d'être.
  sizeLimitReached.value = false
  error.value = ''
}

const goPrevious = () => {
  error.value = ''
  currentStepIndex.value--
}

const goBack = () => {
  router.push({ name: RouteName.VOYAGES, params: { username: props.username } })
}

const goNext = async () => {
  const validationError = currentStep.value.validate?.() ?? ''
  if (validationError) {
    error.value = validationError
    return
  }
  error.value = ''

  if (!isLastStep.value) {
    currentStepIndex.value++
    return
  }

  const result = await createVoyage(form.value)
  await router.push({ name: RouteName.VOYAGE_CONSULT, params: { folder: result.voyage.folder } })
}
</script>
