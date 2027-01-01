<template>
  <v-container class="py-8 d-flex flex-column align-center" style="max-width: 620px">
    <div class="w-100 mb-8">
      <div class="d-flex justify-space-between align-end mb-1">
        <BaseTypography
          :text="`Étape ${currentStepIndex + 1} sur ${steps.length}`"
          :variant="ITypographyVariant.caption"
          class="text-medium-emphasis"
        />
        <PmBtn variant="text" size="sm" text="Annuler" :disabled="isLoading" @click="goBack" />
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
        class="text-center font-weight-bold"
        :class="currentStep.key === 'tags' ? 'mb-3' : 'mb-6'"
      />
      <!-- Étape facultative (thèmes) : "Passer cette étape" juste sous le titre, tant qu'aucun thème
           n'est choisi (sinon "Continuer" suffit). -->
      <div v-if="currentStep.key === 'tags'" class="add-album-skip-row">
        <button v-if="!form.tags.length" type="button" class="add-album-skip" @click="goNext()">
          Passer cette étape
          <v-icon :icon="mdiChevronDoubleRight" size="18" />
        </button>
      </div>

      <!-- Étape 1 : l'essentiel (titre, dates, résumé) -->
      <div v-if="currentStep.key === 'basics'" class="d-flex flex-column ga-3">
        <BaseInputTextFields
          v-model="form.title"
          label="Titre"
          placeholder="ex: Été 2025"
          autofocus
          maxlength="30"
          counter="30"
          :error-messages="fieldErrors.title"
          @update:model-value="fieldErrors.title = ''"
        />
        <BaseInputDate
          v-model:selected-dates="selectedDatesRange"
          :datepicker="{ multiple: 'range', max: new Date() }"
          label="Dates *"
          :error-messages="fieldErrors.dates"
        />
        <div>
          <BaseInputTextarea
            v-model="form.resume"
            label="Résumé"
            placeholder="Facultatif — décrivez votre album en quelques mots…"
            :max-length="1000"
            :max-lines="6"
            :error-messages="fieldErrors.resume"
            @update:model-value="fieldErrors.resume = ''"
          />
          <p class="add-album-hint">
            De quoi parle cet album, avec qui vous étiez (famille, amis, en solo...), et si c'était un voyage, ce que vous
            avez préféré.
          </p>
        </div>
      </div>

      <!-- Étape 2 : pays et lieux -->
      <div v-else-if="currentStep.key === 'place'">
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
          class="mb-2"
          :error-messages="fieldErrors.countries"
          @update:model-value="onCountriesChange"
        >
          <template #label>
            <span class="pm-text-xs">Pays</span>
          </template>
          <template #item="{ item, props: itemProps }">
            <v-list-item v-bind="itemProps" :title="item.label">
              <template #prepend>
                <img :src="getFlagUrl(item.code)" width="24" height="18" class="rounded-sm mr-2" alt="" />
              </template>
            </v-list-item>
          </template>
        </v-autocomplete>
        <!-- Lieux : la virgule sépare et valide les lieux (`delimiters` de Vuetify : découpe, retire
             les espaces autour, vide le champ — y compris avec les claviers de téléphone, qui ne
             signalent pas toujours la touche virgule, et pour "Paris, Lyon" collé d'un coup). -->
        <v-combobox
          v-model="form.locations"
          multiple
          chips
          closable-chips
          hide-no-data
          :delimiters="[',']"
          :error-messages="fieldErrors.locations"
          @update:model-value="fieldErrors.locations = ''"
        >
          <template #label>
            <span class="pm-text-xs">Lieux</span>
          </template>
        </v-combobox>
        <p class="add-album-hint">
          Un road trip peut traverser plusieurs pays. Pour les lieux (villes, sites, quartiers…), séparez-les par une
          virgule ou validez chacun avec Entrée.
        </p>
      </div>

      <!-- Étape 3 : thèmes (recherche + catégories, cf. InterestPicker.vue) -->
      <div v-else-if="currentStep.key === 'tags'">
        <InterestPicker v-model="form.tags" center :max="MAX_ALBUM_TAGS" />
        <p class="add-album-hint text-center mt-3">Facultatif : aide à retrouver l'album par thème.</p>
      </div>

      <!-- Étape 4 : visibilité (mêmes cartes que la modification d'un album) -->
      <div v-else-if="currentStep.key === 'visibility'">
        <AlbumVisibilityPicker v-model="form.visibility" />
      </div>

      <!-- Photos -->
      <div v-else-if="currentStep.key === 'photos'">
        <template v-if="isLoading || isAddingVideos || isOpeningAlbum">
          <div class="d-flex flex-column align-center text-center pa-6">
            <v-progress-circular indeterminate color="primary" size="40" class="mb-4" />
            <BaseTypography
              :text="isOpeningAlbum && !isLoading && !isAddingVideos ? 'Ouverture de votre album…' : 'Création de votre album en cours...'"
              :variant="ITypographyVariant.body1"
              class="font-weight-semiBold mb-1"
            />
            <!-- Les photos partent par lots (cf. useCreateVoyage.ts) : progression réelle. -->
            <BaseTypography
              v-if="totalPhotos > 0"
              :text="waitingForNetwork ? `${uploadedPhotos} / ${totalPhotos} — ${WAITING_FOR_NETWORK}` : `${uploadedPhotos} / ${totalPhotos} photos envoyées`"
              :variant="ITypographyVariant.body2"
              class="text-medium-emphasis mb-2"
            />
            <template v-if="videoProgress">
              <BaseTypography
                :text="`${videoProgress.step === 'compress' ? 'Préparation' : 'Envoi'} de la vidéo ${videoProgress.index} / ${videoProgress.total}${videoProgress.step === 'compress' ? ` — ${videoProgress.percent} %` : ''}`"
                :variant="ITypographyVariant.body2"
                class="text-medium-emphasis mb-2"
              />
              <v-progress-linear
                :model-value="videoProgress.step === 'compress' ? videoProgress.percent : undefined"
                :indeterminate="videoProgress.step === 'upload'"
                color="primary"
                rounded
                height="6"
                class="mb-4"
                style="width: 320px; max-width: 100%"
              />
            </template>
            <v-progress-linear
              v-else-if="totalPhotos > 0"
              :model-value="(uploadedPhotos / totalPhotos) * 100"
              color="primary"
              rounded
              height="6"
              class="mb-4"
              style="max-width: 320px"
            />
            <!-- Arrêt à la fin du lot en cours : l'album reste créé avec les photos déjà envoyées. -->
            <UploadStopButton v-if="(isLoading || isAddingVideos) && (totalPhotos > 0 || videoProgress)" :stopping="stopping" class="mb-4" @stop="stopUpload" />
            <!-- L'envoi continue hors de cette page (barre de progression en bas de l'écran). -->
            <v-card v-if="totalPhotos > 0 && uploadedPhotos > 0" variant="tonal" color="primary" rounded="lg" class="pa-4 text-left mb-3 upload-free-note">
              <div class="d-flex ga-3">
                <v-icon :icon="mdiCompassOutline" color="primaryText" class="flex-shrink-0" />
                <div>
                  <BaseTypography
                    text="Vous pouvez quitter cette page et continuer à utiliser l'appli : vos photos s'ajoutent à l'album petit à petit, avec la progression affichée en bas de l'écran."
                    :variant="ITypographyVariant.body2"
                  />
                  <BaseTypography
                    text="Gardez simplement l'appli ouverte (ne fermez pas l'onglet ni l'appli sur votre téléphone) jusqu'à la fin de l'envoi."
                    :variant="ITypographyVariant.caption"
                    class="text-medium-emphasis mt-1"
                  />
                </div>
              </div>
            </v-card>
            <v-card variant="tonal" color="primaryText" rounded="lg" class="pa-4 text-left">
              <div class="d-flex ga-3">
                <v-icon :icon="mdiLightbulbOnOutline" color="primaryText" class="flex-shrink-0" />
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
          <p class="add-album-limit">
            Jusqu'à {{ MAX_PHOTOS }} photos par album.
          </p>
          <div
            v-if="isSelectionLimitReached"
            class="d-flex flex-column align-center text-center pa-4 rounded"
            style="border: 2px dashed rgba(var(--v-theme-pmBlack), var(--pm-alpha-12))"
          >
            <v-icon :icon="mdiAlertCircleOutline" size="32" color="error" class="mb-2" />
            <BaseTypography :text="limitReachedMessage" :variant="ITypographyVariant.body2" text-color="error" />
            <BaseTypography
              :text="`${form.photos.length}/${MAX_PHOTOS} fichier(s) — ${formatBytes(totalPhotosSizeBytes)}`"
              :variant="ITypographyVariant.caption"
              textColor="grey900"
              class="mt-1"
            />
          </div>
          <div
            v-else
            class="d-flex align-center justify-center border-2 border-dashed pa-4 rounded"
            role="button"
            tabindex="0"
            @click="triggerFileInput()"
            @keydown.enter.self.prevent="triggerFileInput()"
            @keydown.space.self.prevent="triggerFileInput()"
            style="cursor: pointer; border-color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-12))"
          >
            <input aria-label="Choisir des photos"
              ref="fileInputRef"
              type="file"
              multiple
              :accept="MEDIA_UPLOAD_ACCEPT"
              style="display: none"
              @change="handleFileSelect"
            />
            <div class="text-center">
              <v-icon :icon="mdiCloudUploadOutline" size="32" class="mb-2" />
              <BaseTypography text="Cliquez ou glissez les photos et vidéos ici" :variant="ITypographyVariant.body2" />
              <BaseTypography
                :text="`${form.photos.length}/${MAX_PHOTOS} fichier(s) — ${formatBytes(totalPhotosSizeBytes)}`"
                :variant="ITypographyVariant.caption"
                textColor="grey900"
                class="mt-1"
              />
            </div>
          </div>
          <!-- PC, aucune photo choisie : les photos sont peut-être sur le téléphone → l'album est créé
               tout de suite, puis un QR code permet de les envoyer depuis le téléphone, sans s'y
               connecter (ModalPhoneUpload.vue, ouvert sur la page de l'album). -->
          <button v-if="!mobile && !form.photos.length" type="button" class="add-album-phone" :disabled="isLoading" @click="createThenPhoneUpload()">
            <span class="add-album-phone__icon"><v-icon :icon="mdiCellphoneArrowDown" size="24" /></span>
            <span class="add-album-phone__text">
              <span class="add-album-phone__title">Vos photos sont sur votre téléphone ?</span>
              <span class="add-album-phone__hint">Créez l'album maintenant et envoyez-les en scannant un QR code.</span>
            </span>
            <v-icon :icon="mdiChevronRight" size="20" class="add-album-phone__chevron" />
          </button>

          <p class="d-flex align-center ga-1 mt-2 mb-0 pm-text-xs text-medium-emphasis">
            <v-icon :icon="mdiVideoOutline" size="16" />
            Vidéos : {{ formatVideoDuration(videoMaxSeconds) }} maximum, préparées dans votre navigateur avant l'envoi (720p).
          </p>
          <BaseTypography v-if="error" :text="error" :variant="ITypographyVariant.caption" text-color="error" class="mt-1" />
          <!-- Visibilité des photos envoyées (au plus celle de l'album, choisie à l'étape précédente). -->
          <UploadVisibilityPicker v-if="form.photos.length" v-model="photosVisibility" :album-visibility="form.visibility" />
          <!-- Tout retirer d'un coup (ex : 500 photos choisies par erreur), après confirmation. -->
          <div v-if="form.photos.length" class="d-flex flex-wrap align-center justify-space-between ga-2 mt-3">
            <span class="pm-text-sm text-medium-emphasis">
              {{ confirmClear ? `Retirer les ${form.photos.length} fichiers choisis ?` : `${form.photos.length} fichier${form.photos.length > 1 ? 's' : ''} choisi${form.photos.length > 1 ? 's' : ''}` }}
            </span>
            <span class="d-flex ga-2">
              <template v-if="confirmClear">
                <PmBtn variant="text" size="sm" text="Annuler" @click="confirmClear = false" />
                <PmBtn size="sm" tone="danger" text="Tout retirer" @click="clearFiles" />
              </template>
              <PmBtn v-else variant="text" size="sm" tone="danger" :icon="mdiDeleteSweepOutline" text="Tout retirer" @click="confirmClear = true" />
            </span>
          </div>
          <UploadFilesGrid
            v-if="form.photos.length"
            class="mt-2"
            :files="form.photos"
            :thumbnails="thumbnails"
            removable
            @remove="removeFile"
          />
        </template>
      </div>

      <div class="d-flex justify-space-between align-center mt-8">
        <PmBtn variant="text" v-if="currentStepIndex > 0" text="Précédent" :icon="mdiArrowLeft" :disabled="isLoading" @click="goPrevious" />
        <span v-else />
        <PmBtn :text="isLastStep ? 'Créer l\'album' : 'Continuer'" :append-icon="isLastStep ? undefined : mdiArrowRight" :loading="isLoading" @click="goNext" />
      </div>
    </v-form>
  </v-container>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PhotoGeoTipAlert from '@/components/app/PhotoGeoTipAlert.vue'
import UploadFilesGrid from '@/components/app/UploadFilesGrid.vue'
import UploadVisibilityPicker from '@/components/app/UploadVisibilityPicker.vue'
import UploadStopButton from '@/components/app/UploadStopButton.vue'
import { useFileThumbnails } from '@/composables/photos/useFileThumbnails'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import { MEDIA_UPLOAD_ACCEPT } from '@/constants/imageUploadAccept'
import { canCompressVideos, isVideoFile } from '@/composables/photos/videoCompression'
import { formatVideoDuration } from '@/constants/plans'
import { WAITING_FOR_NETWORK } from '@/stores/albumUploadStore'
import { usePlanStore } from '@/stores/planStore'
import { useAddVideosToVoyage } from '@/composables/voyages/useAddVideosToVoyage'
import { useCreateVoyage } from '@/composables/voyages/useCreateVoyage'
import { dateFormat } from '@/helpers/Date.helper'
import { getFlagUrl } from '@/helpers/Flag.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { withFranceFirst } from '@/helpers/Pays.helper'
import { getAllPays } from '@/services/paysService'
import { useLoaderStore } from '@/stores/loaderStore'
import type { IVoyageCreateForm } from '@/views/voyagesPage/interfaces/IVoyageCreateForm'
import AlbumVisibilityPicker from '@/views/voyagesPage/components/AlbumVisibilityPicker.vue'
import InterestPicker from '@/components/app/InterestPicker.vue'
import { MAX_ALBUM_TAGS } from '@/constants/tagLimits'
import {
  mdiAlertCircleOutline,
  mdiCellphoneArrowDown,
  mdiChevronDoubleRight,
  mdiChevronRight,
  mdiArrowLeft,
  mdiArrowRight,
  mdiCloudUploadOutline,
  mdiDeleteSweepOutline,
  mdiLightbulbOnOutline,
  mdiVideoOutline, mdiCompassOutline } from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'

const props = defineProps<{ username: string }>()

const loaderStore = useLoaderStore()
const { createVoyage, isLoading, uploadedPhotos, totalPhotos, waitingForNetwork } = useCreateVoyage()
const { addVideosToVoyage, isLoading: isAddingVideos, progress: videoProgress } = useAddVideosToVoyage()
const videoMaxSeconds = computed(() => usePlanStore().limits.videoMaxSeconds)
// Navigateur capable de préparer les vidéos (sinon elles sont refusées dès la sélection).
const videosSupported = ref(true)
onMounted(async () => {
  videosSupported.value = await canCompressVideos()
})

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
  visibility: 'public',
  photosVisibility: 'public'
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
  paysOptions.value = withFranceFirst(pays).map((p) => ({ label: p.nom, value: p.nom, code: p.code }))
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
    fieldErrors.value.countries = `Maximum ${MAX_COUNTRIES} pays par album`
  } else {
    fieldErrors.value.countries = ''
  }
}

const selectedDatesRange = ref<Date[]>([])

watch(selectedDatesRange, (dates) => {
  form.value.startDate = dates[0] ? dateFormat(dates[0]) : ''
  form.value.endDate = dates[1] ? dateFormat(dates[1]) : ''
  fieldErrors.value.dates = ''
})

// 5 étapes (au lieu de 7) : l'essentiel, le lieu, les thèmes, la visibilité, les photos.
type StepKey = 'basics' | 'place' | 'tags' | 'visibility' | 'photos'
type FieldKey = 'title' | 'dates' | 'resume' | 'countries' | 'locations'

// Erreurs par champ : une étape regroupe plusieurs champs, chacun affiche sa propre erreur.
const fieldErrors = ref<Record<FieldKey, string>>({ title: '', dates: '', resume: '', countries: '', locations: '' })

const steps: { key: StepKey; question: string; validate?: () => boolean }[] = [
  {
    key: 'basics',
    question: 'Parlez-nous de votre album',
    validate: () => {
      fieldErrors.value.title = form.value.title.trim() ? '' : 'Le titre est requis'
      fieldErrors.value.dates = form.value.startDate && form.value.endDate ? '' : 'Les dates de début et de fin sont requises'
      // Résumé facultatif.
      return !fieldErrors.value.title && !fieldErrors.value.dates
    }
  },
  {
    key: 'place',
    question: 'Où était-ce ?',
    validate: () => {
      fieldErrors.value.countries = form.value.countries.length ? '' : 'Au moins un pays est requis'
      fieldErrors.value.locations = form.value.locations.length ? '' : 'Au moins un lieu est requis'
      return !fieldErrors.value.countries && !fieldErrors.value.locations
    }
  },
  { key: 'tags', question: 'Quels thèmes correspondent à cet album ?' },
  { key: 'visibility', question: 'Qui peut voir cet album ?' },
  { key: 'photos', question: 'Ajoutez vos photos' }
]

const currentStepIndex = ref(0)
const currentStep = computed(() => steps[currentStepIndex.value]!)
const isLastStep = computed(() => currentStepIndex.value === steps.length - 1)
// Messages de l'étape photos (limites, fichiers ignorés).
const error = ref('')

// Limite de l'offre (500, ou 1 000 en Premium) : suivie une fois l'offre chargée (sinon 500 par défaut).
const planStore = usePlanStore()
void planStore.ensureLoaded()
const MAX_PHOTOS = computed(() => planStore.limits.photosPerAlbum)
// Aperçus des photos choisies : petites miniatures fabriquées à la demande (useFileThumbnails.ts).
const thumbnails = useFileThumbnails()
// Visibilité des photos envoyées (champ facultatif du formulaire, « public » par défaut).
const photosVisibility = computed({
  get: () => form.value.photosVisibility ?? 'public',
  set: (value) => (form.value.photosVisibility = value)
})
onBeforeUnmount(() => thumbnails.dispose())

const totalPhotosSizeBytes = computed(() => form.value.photos.reduce((sum, f) => sum + f.size, 0))

// Pas de limite de taille par album : seul le quota de stockage du compte (10 Go) compte, vérifié
// par le serveur à l'envoi.
const isSelectionLimitReached = computed(() => form.value.photos.length >= MAX_PHOTOS.value)

const limitReachedMessage = computed(
  () => `La limite de ${MAX_PHOTOS.value} photos est atteinte. Vous devez supprimer des photos pour pouvoir en ajouter d'autres.`
)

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
  // effacer ce qui a déjà été ajouté) — la limite de nombre s'applique au total cumulé.
  // `MEDIA_UPLOAD_ACCEPT` inclut volontairement un type non-image (voir ce fichier) pour éviter le
  // Photo Picker d'Android : on filtre donc ici les fichiers qui ne sont ni photo ni vidéo. Vidéos
  // refusées si ce navigateur ne sait pas les préparer.
  const all = Array.from(files)
  const videosRefused = !videosSupported.value ? all.filter((file) => isVideoFile(file)).length : 0
  const newFiles = all.filter((file) => file.type.startsWith('image/') || (videosSupported.value && isVideoFile(file)))
  const rejectedCount = files.length - newFiles.length - videosRefused
  const startCount = form.value.photos.length

  for (const file of newFiles) {
    if (form.value.photos.length >= MAX_PHOTOS.value) break
    form.value.photos.push(file)
  }

  input.value = ''
  const addedCount = form.value.photos.length - startCount

  if (form.value.photos.length >= MAX_PHOTOS.value && addedCount < newFiles.length) {
    error.value = `Maximum ${MAX_PHOTOS.value} photos — seules ${addedCount} des ${newFiles.length} nouvelle(s) photo(s) ont été ajoutées`
  } else if (videosRefused > 0) {
    error.value = `${videosRefused} vidéo(s) ignorée(s) : ce navigateur ne permet pas de les préparer. Essayez avec Chrome, Edge ou Safari à jour.`
  } else if (rejectedCount > 0) {
    error.value = `${rejectedCount} fichier(s) ignoré(s) car ce ne sont ni des photos ni des vidéos`
  } else {
    error.value = ''
  }
}

const removeFile = (file: File) => {
  thumbnails.release(file)
  form.value.photos = form.value.photos.filter((f) => f !== file)
  // Une suppression libère de la place : le message de troncature de la dernière sélection n'a
  // plus lieu d'être.
  error.value = ''
}

// « Tout retirer » : demande d'abord confirmation (bouton qui se change en Annuler / Tout retirer).
const confirmClear = ref(false)
const clearFiles = () => {
  thumbnails.releaseAll()
  form.value.photos = []
  confirmClear.value = false
  error.value = ''
}

// « Arrêter l'envoi » : photos (fin du lot en cours) puis vidéos ; on arrive ensuite sur l'album.
let uploadController: AbortController | null = null
const stopping = ref(false)
const isOpeningAlbum = ref(false)
const stopUpload = () => {
  uploadController?.abort()
  stopping.value = true
}

const goPrevious = () => {
  error.value = ''
  currentStepIndex.value--
}

const goBack = () => {
  router.push({ name: RouteName.VOYAGES, params: { username: props.username } })
}

const goNext = async () => {
  if (currentStep.value.validate && !currentStep.value.validate()) return
  error.value = ''

  if (!isLastStep.value) {
    currentStepIndex.value++
    return
  }

  // Photos envoyées avec la création de l'album, puis les vidéos (préparées une par une).
  const videos = form.value.photos.filter((file) => isVideoFile(file))
  const controller = new AbortController()
  uploadController = controller
  stopping.value = false
  // Écran de progression gardé jusqu'à l'album (envoi terminé ou arrêté) : l'étape photos ne doit
  // pas réapparaître entre la fin de l'envoi et l'ouverture de l'album. Création de l'album en
  // échec (createVoyage lève) : retour au formulaire, rien n'a été créé.
  isOpeningAlbum.value = true
  let result: Awaited<ReturnType<typeof createVoyage>>
  try {
    result = await createVoyage({ ...form.value, photos: form.value.photos.filter((file) => !isVideoFile(file)) }, { controller })
  } catch {
    isOpeningAlbum.value = false
    return
  }
  if (videos.length && result?.voyage?.id) {
    // Une vidéo en échec (toast déjà affiché) n'empêche pas d'aller sur l'album.
    await addVideosToVoyage(result.voyage.id, videos, {
      visibility: form.value.photosVisibility,
      controller,
      album: { title: form.value.title || 'Nouvel album', folder: result.voyage.folder }
    }).catch(() => undefined)
  }
  // Parti ailleurs pendant l'envoi : on ne l'y ramène pas (la barre du bas propose « Voir l'album »).
  if (router.currentRoute.value.name !== RouteName.ADD_ALBUM) return
  // `replace` : l'album existe, un retour arrière ne doit pas rouvrir l'assistant (doublon possible).
  await router.replace({ name: RouteName.VOYAGE_CONSULT, params: { folder: result.voyage.folder } })
}

// Album créé sans photos, puis page de l'album avec le QR code d'envoi depuis le téléphone.
const createThenPhoneUpload = async () => {
  error.value = ''
  const result = await createVoyage({ ...form.value, photos: [] })
  await router.push({ name: RouteName.VOYAGE_CONSULT, params: { folder: result.voyage.folder }, query: { telephone: '1' } })
}
</script>

<style scoped>
.add-album-limit {
  margin: 0 0 12px;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.add-album-phone {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  margin-top: 12px;
  padding: 12px 14px;
  border: 1px solid rgba(var(--v-theme-primary), var(--pm-alpha-25));
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}

.add-album-phone:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.add-album-phone:disabled {
  opacity: var(--pm-alpha-60);
  cursor: default;
}

.add-album-phone__icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--pm-radius-md);
  color: rgb(var(--v-theme-pmWhite));
  background: rgb(var(--v-theme-primary));
}

.add-album-phone__text {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.add-album-phone__title {
  font-weight: 700;
  font-size: var(--pm-text-md);
}

.add-album-phone__hint {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.add-album-phone__chevron {
  color: rgb(var(--v-theme-primaryText));
}

.add-album-skip-row {
  display: flex;
  justify-content: center;
  min-height: 34px;
  margin-bottom: 18px;
}

/* "Passer cette étape" : pastille discrète, flèche qui glisse au survol. */
.add-album-skip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 14px 6px 16px;
  border: 1px dashed rgba(var(--v-theme-primary), var(--pm-alpha-50));
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  font-size: var(--pm-text-md);
  font-weight: 700;
  color: rgb(var(--v-theme-primaryText));
  cursor: pointer;
  transition:
    background 0.15s ease,
    border-color 0.15s ease;
}

.add-album-skip .v-icon {
  transition: transform 0.2s ease;
}

.add-album-skip:hover {
  border-style: solid;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.add-album-skip:hover .v-icon {
  transform: translateX(3px);
}

.add-album-hint {
  margin: 4px 0 0;
  font-size: var(--pm-text-xs);
  font-style: italic;
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
