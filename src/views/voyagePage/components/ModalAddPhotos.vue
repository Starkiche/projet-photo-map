<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: 800px; max-width: 95vw;">
    <template #dialog-text>
      <div class="add-photos">
        <!-- En-tête : titre selon l'étape (choix, envoi, bilan). -->
        <div class="add-photos__head">
          <div class="add-photos__heading">
            <h3 class="add-photos__title">{{ headTitle }}</h3>
            <span v-if="albumTitle" class="add-photos__album">{{ albumTitle }}</span>
          </div>
          <PmIconBtn :icon="mdiClose" label="Fermer" v-if="phase !== 'sending'"
           
           
           
           
            @click="closeModal" />
        </div>

        <div class="add-photos__body">
          <!-- 1. Choix des fichiers -->
          <template v-if="phase === 'select'">
            <PhotoGeoTipAlert v-if="!items.length" />

            <div v-if="isSelectionLimitReached && !items.length" class="add-photos__limit">
              <v-icon :icon="mdiAlertCircleOutline" color="error" />
              <span>{{ limitReachedMessage }}</span>
            </div>
            <div
              v-else
              class="add-photos__drop"
              :class="{ 'add-photos__drop--over': isDragOver, 'add-photos__drop--compact': items.length }"
              role="button"
              tabindex="0"
              @click="triggerFileInput"
              @keydown.enter.prevent="triggerFileInput"
              @dragenter.prevent="isDragOver = true"
              @dragover.prevent="isDragOver = true"
              @dragleave.prevent="isDragOver = false"
              @drop.prevent="onDrop"
            >
              <input aria-label="Choisir des photos"
                ref="fileInputRef"
                type="file"
                multiple
                :accept="MEDIA_UPLOAD_ACCEPT"
                style="display: none"
                @change="handleFileSelect"
              />
              <v-icon :icon="items.length ? mdiPlus : mdiCloudUploadOutline" :size="items.length ? 20 : 36" color="primaryText" />
              <template v-if="items.length">
                <span class="add-photos__drop-title">Ajouter d'autres fichiers</span>
              </template>
              <template v-else>
                <span class="add-photos__drop-title">
                  {{ mobile ? 'Choisir des photos et vidéos' : 'Glissez vos photos et vidéos ici' }}
                </span>
                <span v-if="!mobile" class="add-photos__drop-hint">ou cliquez pour les choisir</span>
              </template>
            </div>

            <!-- PC : les photos sont souvent sur le téléphone → QR code (ModalPhoneUpload.vue). -->
            <button v-if="!mobile && onOpenPhoneUpload && !items.length" type="button" class="add-photos__phone" @click="onOpenPhoneUpload()">
              <v-icon :icon="mdiCellphoneArrowDown" size="18" />
              <span>Vos photos sont sur votre téléphone ? <strong>Envoyez-les avec un QR code</strong></span>
              <v-icon :icon="mdiChevronRight" size="18" />
            </button>

            <p v-if="selectionNotice" class="add-photos__notice">
              <v-icon :icon="mdiInformationOutline" size="16" />
              {{ selectionNotice }}
            </p>
          </template>

          <!-- 2. Envoi : progression globale. -->
          <div v-if="phase === 'sending'" class="add-photos__progress">
            <div class="add-photos__progress-label">
              <span>{{ processedCount }} sur {{ items.length }}</span>
              <span v-if="waitingForNetwork" class="text-medium-emphasis" role="status">{{ WAITING_FOR_NETWORK }}</span>
              <span v-else-if="videoProgress" class="text-medium-emphasis">
                {{ videoProgress.step === 'compress' ? `Préparation de la vidéo… ${videoProgress.percent} %` : 'Envoi de la vidéo…' }}
              </span>
            </div>
            <v-progress-linear :model-value="(processedCount / items.length) * 100" color="primary" rounded height="8" />
            <p class="add-photos__notice">
              <v-icon :icon="mdiInformationOutline" size="16" />
              Vous pouvez continuer en arrière-plan : la progression s'affiche en bas de l'écran. Gardez l'appli ouverte
              jusqu'à la fin.
            </p>
          </div>

          <!-- 3. Bilan (seulement s'il y a des refus ; sinon le modal se ferme). -->
          <div v-if="phase === 'result'" class="add-photos__result">
            <div class="add-photos__result-counts">
              <span v-if="doneCount" class="add-photos__pill add-photos__pill--ok">
                <v-icon :icon="mdiCheck" size="16" /> {{ doneCount }} ajoutée{{ doneCount > 1 ? 's' : '' }}
              </span>
              <span class="add-photos__pill add-photos__pill--ko">
                <v-icon :icon="mdiAlertCircleOutline" size="16" /> {{ failedItems.length }} non ajoutée{{ failedItems.length > 1 ? 's' : '' }}
              </span>
            </div>
            <ul class="add-photos__failures">
              <li v-for="item in failedItems" :key="item.id">
                <img v-if="thumbnails.urls.get(item.file)" :src="thumbnails.urls.get(item.file)!" alt="" />
                <span v-else class="add-photos__failure-icon"><v-icon :icon="mdiVideoOutline" size="18" /></span>
                <span class="add-photos__failure-text">
                  <span class="add-photos__failure-name">{{ item.file.name }}</span>
                  <span class="add-photos__failure-reason">{{ item.reason }}</span>
                </span>
              </li>
            </ul>
          </div>

          <!-- Sélection : résumé et miniatures (statut de chaque fichier pendant l'envoi). -->
          <template v-if="items.length && phase !== 'result'">
            <div class="add-photos__summary">
              <span>
                <strong>{{ items.length }}</strong> fichier{{ items.length > 1 ? 's' : '' }} · {{ formatBytes(selectionBytes) }}
              </span>
              <span class="text-medium-emphasis">Album : {{ albumPhotosCount }} / {{ MAX_PHOTOS }}</span>
            </div>
            <!-- Visibilité des photos envoyées (album partagé : toujours publiques, pas de choix). -->
            <UploadVisibilityPicker
              v-if="phase === 'select' && !albumIsShared"
              v-model="photosVisibility"
              :album-visibility="albumVisibility"
              class="mb-3"
            />
            <!-- Tout retirer d'un coup, après confirmation (avant l'envoi seulement). -->
            <div v-if="phase === 'select'" class="d-flex flex-wrap align-center justify-end ga-2 mb-2">
              <template v-if="confirmClear">
                <span class="pm-text-sm text-medium-emphasis">Retirer les {{ items.length }} fichiers choisis ?</span>
                <PmBtn variant="text" size="sm" text="Annuler" @click="confirmClear = false" />
                <PmBtn size="sm" tone="danger" text="Tout retirer" @click="clearFiles" />
              </template>
              <PmBtn v-else variant="text" size="sm" tone="danger" :icon="mdiDeleteSweepOutline" text="Tout retirer" @click="confirmClear = true" />
            </div>
            <UploadFilesGrid
              :files="selectedFiles"
              :thumbnails="thumbnails"
              :removable="phase === 'select'"
              :status-of="phase === 'select' ? undefined : statusOf"
              @remove="removeFile"
            />
          </template>

          <p v-if="phase === 'select'" class="add-photos__video-hint">
            <v-icon :icon="mdiVideoOutline" size="16" />
            Vidéos : {{ formatVideoDuration(videoMaxSeconds) }} maximum, préparées dans votre navigateur avant l'envoi (720p).
          </p>
        </div>

        <div class="add-photos__actions">
          <template v-if="phase === 'select'">
            <PmBtn variant="outline" text="Annuler" @click="closeModal" />
            <PmBtn :text="addLabel" :disabled="!items.length" @click="send()" />
          </template>
          <template v-else-if="phase === 'sending'">
            <UploadStopButton :stopping="stopping" @stop="stopSending" />
            <PmBtn variant="outline" text="Continuer en arrière-plan" @click="continueInBackground" />
          </template>
          <template v-else>
            <PmBtn variant="outline" text="Fermer" @click="closeModal" />
            <PmBtn :text="`Réessayer (${failedItems.length})`" @click="retryFailed" />
          </template>
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import PhotoGeoTipAlert from '@/components/app/PhotoGeoTipAlert.vue'
import UploadFilesGrid from '@/components/app/UploadFilesGrid.vue'
import UploadVisibilityPicker from '@/components/app/UploadVisibilityPicker.vue'
import UploadStopButton from '@/components/app/UploadStopButton.vue'
import type { PhotoVisibility } from '@/services/voyageService'
import { useFileThumbnails } from '@/composables/photos/useFileThumbnails'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import { useAddPhotosToVoyage, type UploadFileStatus } from '@/composables/voyages/useAddPhotosToVoyage'
import { useAddVideosToVoyage } from '@/composables/voyages/useAddVideosToVoyage'
import { canCompressVideos, isVideoFile } from '@/composables/photos/videoCompression'
import { formatVideoDuration } from '@/constants/plans'
import { WAITING_FOR_NETWORK } from '@/stores/albumUploadStore'
import { usePlanStore } from '@/stores/planStore'
import { MEDIA_UPLOAD_ACCEPT } from '@/constants/imageUploadAccept'
import useModalStore from '@/stores/modalStore'
import useToast from '@/composables/utils/useToast'
import {
  mdiAlertCircleOutline,
  mdiCellphoneArrowDown,
  mdiCheck,
  mdiChevronRight,
  mdiClose,
  mdiCloudUploadOutline,
  mdiDeleteSweepOutline,
  mdiInformationOutline,
  mdiPlus,
  mdiVideoOutline
} from '@mdi/js'
import { computed, onMounted, ref, onBeforeUnmount } from 'vue'
import { useDisplay } from 'vuetify'

const props = withDefaults(
  defineProps<{
    voyageId: number
    existingPhotosCount?: number
    onAdded?: () => void
    // Ouvre l'envoi depuis le téléphone (QR code), fourni par la page de l'album.
    onOpenPhoneUpload?: () => void
    // Album (titre et dossier) : en-tête, et barre de progression du bas si on ferme pendant l'envoi.
    albumTitle?: string
    albumFolder?: string
    // Limite de photos de l'album (500, 1 000 en Premium). Pas de limite de taille par album : seul le quota de
    // stockage du compte compte, vérifié par le serveur à l'envoi.
    maxPhotos?: number
    // Visibilité de l'album : plafond de celle des photos envoyées. Album partagé : toujours publiques.
    albumVisibility?: PhotoVisibility
    albumIsShared?: boolean
  }>(),
  { existingPhotosCount: 0, maxPhotos: 500, albumVisibility: 'public', albumIsShared: false }
)

const { close } = useModalStore()
const { mobile } = useDisplay()
const toast = useToast()

const MAX_PHOTOS = props.maxPhotos

// Un fichier choisi : son statut pendant l'envoi et la raison d'un refus. Les aperçus sont de petites
// miniatures fabriquées à la demande (useFileThumbnails.ts), pas les images d'origine.
interface UploadItem {
  id: number
  file: File
  status: 'pending' | UploadFileStatus
  reason?: string
}
let nextId = 1
const items = ref<UploadItem[]>([])
const selectedFiles = computed(() => items.value.map((i) => i.file))
const itemOf = computed(() => new Map(items.value.map((i) => [i.file, i])))
const statusOf = (file: File) => itemOf.value.get(file)?.status
const thumbnails = useFileThumbnails()
// Visibilité choisie avant l'envoi (par défaut celle de l'album).
const photosVisibility = ref<PhotoVisibility>(props.albumVisibility)
const phase = ref<'select' | 'sending' | 'result'>('select')
const selectionNotice = ref('')
const isDragOver = ref(false)

const selectionBytes = computed(() => items.value.reduce((sum, i) => sum + i.file.size, 0))
// La limite porte sur l'album entier, pas seulement sur ce lot.
const albumPhotosCount = computed(() => props.existingPhotosCount + items.value.length)
const isSelectionLimitReached = computed(() => albumPhotosCount.value >= MAX_PHOTOS)
const limitReachedMessage = `L'album a atteint la limite de ${MAX_PHOTOS} photos. Supprimez-en pour pouvoir en ajouter d'autres.`

const doneCount = computed(() => items.value.filter((i) => i.status === 'done').length)
const failedItems = computed(() => items.value.filter((i) => i.status === 'failed'))
const processedCount = computed(() => doneCount.value + failedItems.value.length)

const headTitle = computed(() =>
  phase.value === 'sending' ? 'Envoi en cours' : phase.value === 'result' ? "Bilan de l'envoi" : 'Ajouter des photos et vidéos'
)
const addLabel = computed(() => (items.value.length ? `Ajouter ${items.value.length} fichier${items.value.length > 1 ? 's' : ''}` : 'Ajouter'))

const formatBytes = (bytes: number): string => {
  const GB = 1024 * 1024 * 1024
  const MB = 1024 * 1024
  if (bytes >= GB) return `${(bytes / GB).toFixed(2)} Go`
  return `${Math.max(1, Math.round(bytes / MB))} Mo`
}

const { addPhotosToVoyage, waitingForNetwork, showInBackground, dismissUpload } = useAddPhotosToVoyage()
const {
  addVideosToVoyage,
  progress: videoProgress,
  showInBackground: showVideosInBackground,
  dismissUpload: dismissVideoUpload
} = useAddVideosToVoyage()
const videoMaxSeconds = computed(() => usePlanStore().limits.videoMaxSeconds)

// Navigateur capable de préparer les vidéos (sinon elles sont refusées dès la sélection).
const videosSupported = ref(true)
onMounted(async () => {
  videosSupported.value = await canCompressVideos()
})
const fileInputRef = ref<HTMLInputElement>()
const triggerFileInput = () => fileInputRef.value?.click()

// Nouvelle sélection (sélecteur ou glisser-déposer) : s'ajoute à celle en cours, dans la limite de
// l'album. `MEDIA_UPLOAD_ACCEPT` inclut volontairement un type non-image (voir ce fichier) pour
// éviter le Photo Picker d'Android : on filtre donc ici ce qui n'est ni photo ni vidéo. Vidéos
// refusées si ce navigateur ne sait pas les préparer.
const addFiles = (all: File[]) => {
  const videosRefused = videosSupported.value ? 0 : all.filter((file) => isVideoFile(file)).length
  const accepted = all.filter((file) => file.type.startsWith('image/') || (videosSupported.value && isVideoFile(file)))
  const rejected = all.length - accepted.length - videosRefused
  const room = Math.max(0, MAX_PHOTOS - albumPhotosCount.value)
  const kept = accepted.slice(0, room)
  items.value = [
    ...items.value,
    ...kept.map((file) => ({ id: nextId++, file, status: 'pending' as const }))
  ]

  const notices: string[] = []
  if (kept.length < accepted.length) notices.push(`Limite de ${MAX_PHOTOS} photos par album : ${accepted.length - kept.length} fichier(s) non ajouté(s) à la sélection.`)
  if (videosRefused) notices.push(`${videosRefused} vidéo(s) ignorée(s) : ce navigateur ne sait pas les préparer (essayez Chrome, Edge ou Safari à jour).`)
  if (rejected) notices.push(`${rejected} fichier(s) ignoré(s) : ni photo ni vidéo.`)
  selectionNotice.value = notices.join(' ')
}

const handleFileSelect = (event: Event) => {
  const input = event.target as HTMLInputElement
  addFiles(Array.from(input.files ?? []))
  input.value = ''
}

const onDrop = (event: DragEvent) => {
  isDragOver.value = false
  addFiles(Array.from(event.dataTransfer?.files ?? []))
}

const removeFile = (file: File) => {
  thumbnails.release(file)
  items.value = items.value.filter((i) => i.file !== file)
  selectionNotice.value = ''
}

// « Tout retirer » : demande d'abord confirmation.
const confirmClear = ref(false)
const clearFiles = () => {
  thumbnails.releaseAll()
  items.value = []
  confirmClear.value = false
  selectionNotice.value = ''
}

const setStatus = (file: File, status: UploadFileStatus, reason?: string) => {
  const item = itemOf.value.get(file)
  if (!item) return
  item.status = status
  item.reason = reason
}

// Fermé pendant l'envoi : l'envoi continue, sa progression passe dans la barre du bas, et le
// résultat arrive en toast.
let closedEarly = false
const continueInBackground = () => {
  closedEarly = true
  showInBackground()
  showVideosInBackground()
  close()
}

// Fermé autrement pendant l'envoi (clic à côté, Échap) : même suite en arrière-plan.
onBeforeUnmount(() => {
  if (phase.value === 'sending' && !closedEarly) {
    closedEarly = true
    showInBackground()
    showVideosInBackground()
  }
  // Envoi en cours : les fichiers restent lus, les aperçus ne servent plus.
  thumbnails.dispose()
})

const closeModal = () => close()

// « Arrêter l'envoi » : fin du lot en cours, puis les fichiers non envoyés restent sélectionnés.
// Aussi depuis la barre du bas si on a continué en arrière-plan (même contrôleur, via le store).
let controller: AbortController | null = null
const stopping = ref(false)
const stopSending = () => {
  controller?.abort()
  stopping.value = true
}

const send = async (toSend: UploadItem[] = items.value) => {
  if (!toSend.length) return
  phase.value = 'sending'
  controller = new AbortController()
  stopping.value = false
  toSend.forEach((i) => {
    i.status = 'pending'
    i.reason = undefined
  })
  const images = toSend.filter((i) => !isVideoFile(i.file)).map((i) => i.file)
  const videos = toSend.filter((i) => isVideoFile(i.file)).map((i) => i.file)
  const options = {
    onFileStatus: setStatus,
    shouldNotify: () => closedEarly,
    visibility: props.albumIsShared ? undefined : photosVisibility.value,
    controller
  }
  if (images.length) {
    await addPhotosToVoyage(props.voyageId, images, { title: props.albumTitle ?? 'Album', folder: props.albumFolder }, options)
  }
  await addVideosToVoyage(props.voyageId, videos, {
    ...options,
    album: { title: props.albumTitle ?? 'Album', folder: props.albumFolder },
    hidden: true
  })
  if (doneCount.value) props.onAdded?.()
  // Déjà fermé (« Continuer en arrière-plan ») : ne pas toucher à une autre fenêtre ouverte depuis.
  if (closedEarly) return
  dismissUpload()
  dismissVideoUpload()
  if (controller.signal.aborted) {
    // Arrêté : les fichiers envoyés quittent la sélection, les autres restent (prêts à renvoyer ou retirer).
    const added = doneCount.value
    items.value.filter((i) => i.status === 'done').forEach((i) => thumbnails.release(i.file))
    items.value = items.value.filter((i) => i.status !== 'done')
    items.value.forEach((i) => {
      i.status = 'pending'
      i.reason = undefined
    })
    stopping.value = false
    phase.value = 'select'
    selectionNotice.value = `Envoi arrêté : ${added} fichier${added > 1 ? 's' : ''} ajouté${added > 1 ? 's' : ''} à l'album. ${items.value.length > 1 ? `Les ${items.value.length} autres sont toujours sélectionnés.` : 'Le dernier est toujours sélectionné.'}`
    if (!items.value.length) close()
    return
  }
  if (!failedItems.value.length) {
    toast.displaySuccess({ message: `${doneCount.value > 1 ? `${doneCount.value} fichiers ajoutés` : 'Fichier ajouté'} à l'album !`, hideCloseButton: true })
    close()
    return
  }
  phase.value = 'result'
}

const retryFailed = () => send(failedItems.value)
</script>

<style scoped>
.add-photos {
  display: flex;
  flex-direction: column;
  max-height: 88vh;
  padding: 20px 24px;
}

.add-photos__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.add-photos__heading {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.add-photos__title {
  margin: 0;
  font-size: var(--pm-text-xl);
  font-weight: 700;
}

.add-photos__album {
  overflow: hidden;
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  white-space: nowrap;
  text-overflow: ellipsis;
}

.add-photos__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 2px;
}

.add-photos__drop {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 32px 16px;
  border: 2px dashed rgba(var(--v-theme-primary), var(--pm-alpha-35));
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-4));
  text-align: center;
  cursor: pointer;
  transition:
    background 0.15s ease,
    border-color 0.15s ease;
}

.add-photos__drop:hover,
.add-photos__drop:focus-visible,
.add-photos__drop--over {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  outline: none;
}

.add-photos__drop--compact {
  flex-direction: row;
  padding: 12px 16px;
}

.add-photos__drop-title {
  font-weight: 600;
}

.add-photos__drop-hint {
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.add-photos__limit {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-error), var(--pm-alpha-8));
  color: rgb(var(--v-theme-error));
  font-size: var(--pm-text-md);
}

.add-photos__phone {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  margin-top: 10px;
  padding: 8px 4px;
  border: none;
  background: none;
  color: inherit;
  font-size: var(--pm-text-md);
  text-align: left;
  cursor: pointer;
}

.add-photos__phone strong {
  color: rgb(var(--v-theme-primaryText));
}

.add-photos__phone > span {
  flex: 1;
  min-width: 0;
}

.add-photos__notice,
.add-photos__video-hint {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 10px 0 0;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.add-photos__notice .v-icon,
.add-photos__video-hint .v-icon {
  flex-shrink: 0;
  margin-top: 1px;
}

.add-photos__summary {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 12px;
  margin: 16px 0 8px;
  font-size: var(--pm-text-md);
}

.add-photos__progress {
  padding: 14px 16px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.add-photos__progress-label {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 12px;
  margin-bottom: 8px;
  font-size: var(--pm-text-md);
  font-weight: 600;
}

.add-photos__result-counts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.add-photos__pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-md);
  font-weight: 600;
}

.add-photos__pill--ok {
  background: rgba(var(--v-theme-success), var(--pm-alpha-12));
  color: rgb(var(--v-theme-success));
}

.add-photos__pill--ko {
  background: rgba(var(--v-theme-error), var(--pm-alpha-12));
  color: rgb(var(--v-theme-error));
}

.add-photos__failures {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.add-photos__failures li {
  display: flex;
  align-items: center;
  gap: 10px;
}

.add-photos__failures img,
.add-photos__failure-icon {
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border-radius: var(--pm-radius-sm);
  object-fit: cover;
}

.add-photos__failure-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.add-photos__failure-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.add-photos__failure-name {
  overflow: hidden;
  font-size: var(--pm-text-md);
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.add-photos__failure-reason {
  font-size: var(--pm-text-sm);
  color: rgb(var(--v-theme-error));
}

.add-photos__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 20px;
}

@media (max-width: 559px) {
  .add-photos {
    padding: 16px;
  }
}
</style>
