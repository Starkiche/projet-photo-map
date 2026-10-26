<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: 800px; max-width: 95vw;">
    <template #dialog-text>
      <div class="pa-6">
        <div class="d-flex align-center justify-space-between mb-4">
          <BaseTypography
            :variant="ITypographyVariant.h3"
            text="Ajouter des photos & vidéos"
            class="font-weight-bold"
          />
          <v-btn :icon="mdiClose" variant="text" size="small" @click="close()" />
        </div>
        <div style="max-height: 65vh; overflow-y: auto" class="pr-1">
          <v-col cols="12">
            <PhotoGeoTipAlert />
            <div
              v-if="isSelectionLimitReached"
              class="d-flex flex-column align-center text-center pa-4 rounded"
              style="border: 2px dashed rgba(0, 0, 0, 0.1)"
            >
              <v-icon :icon="mdiAlertCircleOutline" size="large" color="error" class="mb-2" />
              <BaseTypography :text="limitReachedMessage" :variant="ITypographyVariant.body2" class="text-red" />
              <BaseTypography
                :text="`${albumPhotosCount}/${MAX_PHOTOS} fichier(s) — ${formatBytes(albumTotalSizeBytes)}`"
                :variant="ITypographyVariant.caption"
                textColor="grey700"
                class="mt-1"
              />
            </div>
            <div
              v-else
              class="d-flex align-center justify-center border-2 border-dashed pa-4 rounded"
              @click="triggerFileInput"
              style="cursor: pointer; border-color: rgba(0, 0, 0, 0.1)"
            >
              <input
                ref="fileInputRef"
                type="file"
                multiple
                :accept="MEDIA_UPLOAD_ACCEPT"
                style="display: none"
                @change="handleFileSelect"
              />
              <div class="text-center">
                <v-icon :icon="mdiCloudUploadOutline" size="large" class="mb-2" />
                <BaseTypography
                  text="Cliquez ou glissez les photos et vidéos ici"
                  :variant="ITypographyVariant.body2"
                />
                <BaseTypography
                  :text="`${albumPhotosCount}/${MAX_PHOTOS} fichier(s) — ${formatBytes(albumTotalSizeBytes)}`"
                  :variant="ITypographyVariant.caption"
                  textColor="grey700"
                  class="mt-1"
                />
              </div>
            </div>

            <!-- PC : les photos sont souvent sur le téléphone → QR code pour les envoyer depuis celui-ci,
               sans s'y connecter (ModalPhoneUpload.vue). -->
            <button
              v-if="!mobile && onOpenPhoneUpload"
              type="button"
              class="add-photos-phone"
              @click="onOpenPhoneUpload()"
            >
              <span class="add-photos-phone__icon"><v-icon :icon="mdiCellphoneArrowDown" size="22" /></span>
              <span class="add-photos-phone__text">
                <span class="add-photos-phone__title">Vos photos sont sur votre téléphone ?</span>
                <span class="add-photos-phone__hint"
                  >Scannez un QR code pour les envoyer directement, sans vous connecter.</span
                >
              </span>
              <v-icon :icon="mdiChevronRight" size="20" class="add-photos-phone__chevron" />
            </button>

            <p class="add-photos-video-hint">
              <v-icon :icon="mdiVideoOutline" size="16" />
              Vidéos : {{ formatVideoDuration(videoMaxSeconds) }} maximum, préparées dans votre navigateur avant l'envoi
              (720p).
            </p>

            <BaseTypography v-if="error" :text="error" :variant="ITypographyVariant.caption" class="text-red mt-1" />

            <!-- Envoi des photos : progression, et on peut continuer ailleurs dans l'appli. -->
            <template v-if="isLoading && totalPhotos > 0">
              <div class="add-photos-progress">
                <div class="add-photos-progress__label">{{ uploadedPhotos }} / {{ totalPhotos }} photos envoyées</div>
                <v-progress-linear
                  :model-value="(uploadedPhotos / totalPhotos) * 100"
                  color="primary"
                  rounded
                  height="6"
                />
              </div>
              <v-card variant="tonal" color="primary" rounded="lg" class="pa-4 mt-3 text-left">
                <div class="d-flex ga-3">
                  <v-icon :icon="mdiCompassOutline" color="primary" class="flex-shrink-0" />
                  <div>
                    <BaseTypography
                      text="Vous pouvez fermer cette fenêtre et continuer à utiliser l'appli : vos photos s'ajoutent à l'album petit à petit, avec la progression affichée en bas de l'écran."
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
            </template>

            <!-- Préparation et envoi des vidéos, une par une. -->
            <div v-if="videoProgress" class="add-photos-progress">
              <div class="add-photos-progress__label">
                {{ videoProgress.step === 'compress' ? 'Préparation' : 'Envoi' }} de la vidéo
                {{ videoProgress.index }}/{{ videoProgress.total }}
                <span v-if="videoProgress.step === 'compress'">— {{ videoProgress.percent }} %</span>
              </div>
              <v-progress-linear
                :model-value="videoProgress.step === 'compress' ? videoProgress.percent : undefined"
                :indeterminate="videoProgress.step === 'upload'"
                color="primary"
                rounded
                height="6"
              />
            </div>

            <div v-if="photos.length" class="mt-3">
              <div
                v-for="{ file, index } in visiblePhotos"
                :key="index"
                class="d-flex align-center justify-space-between mb-2 pa-2 bg-blue50 rounded"
              >
                <span class="d-flex align-center ga-2" style="min-width: 0">
                  <v-icon :icon="isVideoFile(file) ? mdiVideoOutline : mdiImageOutline" size="16" />
                  <BaseTypography :text="file.name" :variant="ITypographyVariant.caption" class="text-truncate" />
                </span>
                <v-icon
                  v-if="!isBusy"
                  :icon="mdiClose"
                  size="small"
                  class="cursor-pointer"
                  @click="removeFile(index)"
                />
              </div>
              <div
                v-if="photos.length > PHOTOS_PREVIEW_COUNT && !showAllPhotos"
                class="d-flex align-center justify-center mb-2 pa-2 bg-blue50 rounded cursor-pointer"
                @click="showAllPhotos = true"
              >
                <BaseTypography
                  :text="`Voir plus (+${photos.length - PHOTOS_PREVIEW_COUNT})`"
                  :variant="ITypographyVariant.caption"
                  class="font-weight-semiBold"
                />
              </div>
              <div
                v-else-if="photos.length > PHOTOS_PREVIEW_COUNT"
                class="d-flex align-center justify-center mb-2 pa-2 bg-blue50 rounded cursor-pointer"
                @click="showAllPhotos = false"
              >
                <BaseTypography
                  text="Voir moins -"
                  :variant="ITypographyVariant.caption"
                  class="font-weight-semiBold"
                />
              </div>
            </div>
          </v-col>
        </div>
        <div class="d-flex justify-end ga-3 mt-6">
          <!-- Pendant l'envoi des photos : fermer sans l'interrompre (suite dans la barre du bas). -->
          <BaseBtnPrimary
            v-if="isLoading"
            variant="outlined"
            text="Continuer en arrière-plan"
            @click="continueInBackground"
          />
          <BaseBtnPrimary v-else variant="outlined" text="Annuler" @click="close()" :disabled="isBusy" />
          <BaseBtnPrimary text="Ajouter" :disabled="!photos.length" @click="add()" :loading="isBusy" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PhotoGeoTipAlert from '@/components/app/PhotoGeoTipAlert.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useAddPhotosToVoyage } from '@/composables/voyages/useAddPhotosToVoyage'
import { useAddVideosToVoyage } from '@/composables/voyages/useAddVideosToVoyage'
import { canCompressVideos, isVideoFile } from '@/composables/photos/videoCompression'
import { formatVideoDuration } from '@/constants/plans'
import { usePlanStore } from '@/stores/planStore'
import { MEDIA_UPLOAD_ACCEPT } from '@/constants/imageUploadAccept'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import {
  mdiAlertCircleOutline,
  mdiCellphoneArrowDown,
  mdiChevronRight,
  mdiClose,
  mdiCloudUploadOutline,
  mdiImageOutline,
  mdiVideoOutline,
  mdiCompassOutline
} from '@mdi/js'
import { computed, onMounted, ref, onBeforeUnmount } from 'vue'
import { useDisplay } from 'vuetify'

const props = withDefaults(
  defineProps<{
    voyageId: number
    existingPhotosCount?: number
    existingTotalSizeBytes?: number
    onAdded?: () => void
    // Ouvre l'envoi depuis le téléphone (QR code), fourni par la page de l'album.
    onOpenPhoneUpload?: () => void
    // Album (titre et dossier) : barre de progression du bas si on ferme pendant l'envoi.
    albumTitle?: string
    albumFolder?: string
    // Limite de photos de l'album (300, 600 en Premium). Pas de limite de taille par album : seul le quota de
    // stockage du compte (10 Go) compte, vérifié par le serveur à l'envoi.
    maxPhotos?: number
  }>(),
  { existingPhotosCount: 0, existingTotalSizeBytes: 0, maxPhotos: 300 }
)

const { close } = useModalStore()
const { mobile } = useDisplay()

const MAX_PHOTOS = props.maxPhotos
const PHOTOS_PREVIEW_COUNT = 10

const photos = ref<File[]>([])
const error = ref('')
const showAllPhotos = ref(false)

// Voir "Voir plus" / suppression individuelle : garde l'index d'origine dans `photos` pour cibler
// le bon fichier même une fois la liste tronquée à l'affichage.
const visiblePhotos = computed(() => {
  const withIndex = photos.value.map((file, index) => ({ file, index }))
  return showAllPhotos.value ? withIndex : withIndex.slice(0, PHOTOS_PREVIEW_COUNT)
})

const newPhotosSizeBytes = computed(() => photos.value.reduce((sum, f) => sum + f.size, 0))

// La limite de photos (300, 600 si le créateur est Premium) porte sur l'album dans son ensemble, pas seulement sur ce lot ajouté — un
// album déjà bien rempli doit voir sa marge restante réduite en conséquence. La taille totale est
// affichée à titre indicatif.
const albumPhotosCount = computed(() => props.existingPhotosCount + photos.value.length)
const albumTotalSizeBytes = computed(() => props.existingTotalSizeBytes + newPhotosSizeBytes.value)

const isSelectionLimitReached = computed(() => albumPhotosCount.value >= MAX_PHOTOS)

const limitReachedMessage = computed(
  () => `L'album a atteint la limite de ${MAX_PHOTOS} photos. Vous devez en supprimer pour pouvoir en ajouter d'autres.`
)

const formatBytes = (bytes: number): string => {
  const GB = 1024 * 1024 * 1024
  const MB = 1024 * 1024
  if (bytes >= GB) return `${(bytes / GB).toFixed(2)} Go`
  return `${Math.round(bytes / MB)} Mo`
}

const {
  addPhotosToVoyage,
  isLoading,
  uploaded: uploadedPhotos,
  total: totalPhotos,
  showInBackground,
  dismissUpload
} = useAddPhotosToVoyage()
const { addVideosToVoyage, isLoading: isAddingVideos, progress: videoProgress } = useAddVideosToVoyage()
const isBusy = computed(() => isLoading.value || isAddingVideos.value)
const videoMaxSeconds = computed(() => usePlanStore().limits.videoMaxSeconds)

// Navigateur capable de préparer les vidéos (sinon elles sont refusées dès la sélection).
const videosSupported = ref(true)
onMounted(async () => {
  videosSupported.value = await canCompressVideos()
})
const fileInputRef = ref<HTMLInputElement>()

const triggerFileInput = () => {
  fileInputRef.value?.click()
}

const handleFileSelect = (event: Event) => {
  const input = event.target as HTMLInputElement
  const files = input.files
  if (!files) return

  // Une nouvelle sélection s'ajoute à celle déjà en cours (rouvrir le sélecteur ne doit pas
  // effacer ce qui a déjà été choisi) — la limite de photos s'applique au total cumulé de l'album.
  // `MEDIA_UPLOAD_ACCEPT` inclut volontairement un type non-image (voir ce fichier) pour éviter le
  // Photo Picker d'Android : on filtre donc ici les fichiers qui ne sont ni photo ni vidéo. Vidéos
  // refusées si ce navigateur ne sait pas les préparer.
  const all = Array.from(files)
  const videosRefused = !videosSupported.value ? all.filter((file) => isVideoFile(file)).length : 0
  const newFiles = all.filter((file) => file.type.startsWith('image/') || (videosSupported.value && isVideoFile(file)))
  const rejectedCount = files.length - newFiles.length - videosRefused
  const startCount = photos.value.length
  let count = props.existingPhotosCount + photos.value.length

  for (const file of newFiles) {
    if (count >= MAX_PHOTOS) break
    photos.value.push(file)
    count++
  }

  input.value = ''
  const addedCount = photos.value.length - startCount

  if (count >= MAX_PHOTOS && addedCount < newFiles.length) {
    error.value = `Maximum ${MAX_PHOTOS} photos par album — seules ${addedCount} des ${newFiles.length} nouvelle(s) photo(s) ont été ajoutées`
  } else if (videosRefused > 0) {
    error.value = `${videosRefused} vidéo(s) ignorée(s) : ce navigateur ne permet pas de les préparer. Essayez avec Chrome, Edge ou Safari à jour.`
  } else if (rejectedCount > 0) {
    error.value = `${rejectedCount} fichier(s) ignoré(s) car ce ne sont ni des photos ni des vidéos`
  } else {
    error.value = ''
  }
}

const removeFile = (index: number) => {
  photos.value.splice(index, 1)
  // Une suppression libère de la place : le message de troncature de la dernière sélection n'a
  // plus lieu d'être.
  error.value = ''
}

// Fermé pendant l'envoi : l'envoi continue, sa progression passe dans la barre du bas.
let closedEarly = false
const continueInBackground = () => {
  closedEarly = true
  showInBackground()
  close()
}

// Fermé autrement pendant l'envoi (clic à côté, Échap) : même suite en arrière-plan.
onBeforeUnmount(() => {
  if (isLoading.value && !closedEarly) {
    closedEarly = true
    showInBackground()
  }
})

const add = async () => {
  const images = photos.value.filter((file) => !isVideoFile(file))
  const videos = photos.value.filter((file) => isVideoFile(file))
  if (images.length)
    await addPhotosToVoyage(props.voyageId, images, { title: props.albumTitle ?? 'Album', folder: props.albumFolder })
  await addVideosToVoyage(props.voyageId, videos)
  props.onAdded?.()
  // Déjà fermé (« Continuer en arrière-plan ») : ne pas fermer une autre fenêtre ouverte depuis.
  if (closedEarly) return
  dismissUpload()
  close()
}
</script>

<style scoped>
.add-photos-phone {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  margin-top: 12px;
  padding: 12px 14px;
  border: 1px solid rgba(var(--v-theme-primary), 0.25);
  border-radius: 14px;
  background: rgba(var(--v-theme-primary), 0.06);
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}

.add-photos-video-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 8px 0 0;
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), 0.6);
}

.add-photos-progress {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(var(--v-theme-primary), 0.06);
}

.add-photos-progress__label {
  margin-bottom: 6px;
  font-size: 0.8rem;
  font-weight: 600;
}

.add-photos-phone:hover {
  background: rgba(var(--v-theme-primary), 0.12);
}

.add-photos-phone__icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  color: #fff;
  background: rgb(var(--v-theme-primary));
}

.add-photos-phone__text {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.add-photos-phone__title {
  font-weight: 700;
  font-size: 0.92rem;
}

.add-photos-phone__hint {
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.add-photos-phone__chevron {
  color: rgb(var(--v-theme-primary));
}
</style>
