<template>
  <!-- Page ouverte sur le téléphone en scannant le QR code (ModalPhoneUpload.vue, sur PC) : envoi de
       photos et de vidéos dans un album sans se connecter, grâce au lien signé à durée limitée. -->
  <div class="phone-upload-page">
    <div class="phone-upload-page__card">
      <img :src="logoImage" alt="Photo Map" class="phone-upload-page__logo" />

      <div v-if="isLoading" class="d-flex flex-column align-center py-8 ga-3">
        <v-progress-circular indeterminate color="primary" size="36" />
        <p v-if="slowLoading" class="phone-upload-page__text">Connexion au serveur… cela peut prendre jusqu'à une minute s'il était en veille.</p>
      </div>

      <!-- Serveur injoignable (réseau, serveur qui démarre) : on réessaie, le lien reste bon. -->
      <template v-else-if="!info && !linkExpired">
        <v-icon :icon="mdiWifiOff" size="40" class="mb-2 text-medium-emphasis" />
        <h1 class="phone-upload-page__title">Connexion impossible</h1>
        <p class="phone-upload-page__text">Le serveur ne répond pas pour l'instant. Vérifiez votre connexion puis réessayez.</p>
        <BaseBtnPrimary text="Réessayer" :prepend-icon="mdiRefresh" class="mt-3" @click="retryLoad" />
      </template>

      <!-- Lien expiré ou invalide -->
      <template v-else-if="!info">
        <v-icon :icon="mdiTimerOffOutline" size="40" class="mb-2 text-medium-emphasis" />
        <h1 class="phone-upload-page__title">Lien expiré</h1>
        <p class="phone-upload-page__text">
          Ce lien d'envoi n'est plus valable. Générez un nouveau QR code depuis votre album sur ordinateur.
        </p>
      </template>

      <template v-else>
        <div class="phone-upload-page__eyebrow">Ajouter des photos et vidéos à</div>
        <h1 class="phone-upload-page__title">{{ info.title }}</h1>
        <p class="phone-upload-page__text">{{ info.photoCount }} / {{ info.maxPhotos }} photos et vidéos dans l'album</p>
        <!-- Limites des vidéos (selon l'offre de l'auteur du lien). -->
        <p v-if="videosSupported" class="phone-upload-page__limits">
          <v-icon :icon="mdiVideoOutline" size="15" />
          Vidéos : {{ formatVideoDuration(videoMaxSeconds) }} maximum, préparées sur votre téléphone avant l'envoi (720p).
        </p>
        <p v-else class="phone-upload-page__limits">
          <v-icon :icon="mdiVideoOffOutline" size="15" />
          Ce navigateur ne permet pas de préparer les vidéos : seules les photos peuvent être envoyées.
        </p>

        <!-- Envoi terminé -->
        <div v-if="sentCount > 0 && !files.length && !isSending" class="phone-upload-page__done">
          <v-icon :icon="mdiCheckCircle" size="44" color="pmGreen" />
          <div class="font-weight-bold">{{ sentCount }} {{ sentCount > 1 ? 'fichiers ajoutés' : 'fichier ajouté' }} !</div>
          <div class="pm-text-xs text-medium-emphasis">Elles apparaissent déjà dans l'album sur votre ordinateur.</div>
        </div>

        <!-- Comment choisir ses photos sans perdre leur géolocalisation (Android / iPhone), même conseil
             que lors de la création d'un album. Affiché tant qu'aucune photo n'est choisie. -->
        <PhotoGeoTipAlert v-if="!files.length && !isSending" class="phone-upload-page__tip" />

        <!-- Photos choisies (aperçu) -->
        <div v-if="files.length" class="phone-upload-page__grid">
          <div v-for="(file, index) in files" :key="index" class="phone-upload-page__thumb">
            <video v-if="isVideoFile(file)" :src="previews[index]" muted playsinline preload="metadata" />
            <img v-else :src="previews[index]" alt="" />
            <span v-if="isVideoFile(file)" class="phone-upload-page__video-badge"><v-icon :icon="mdiVideoOutline" size="14" color="pmWhite" /></span>
            <button v-if="!isSending" type="button" class="phone-upload-page__remove" aria-label="Retirer" @click="removeFile(index)">
              <v-icon :icon="mdiClose" size="14" color="pmWhite" />
            </button>
          </div>
        </div>

        <div v-if="isSending" class="phone-upload-page__progress">
          <v-progress-linear :model-value="(sentInRun / Math.max(1, runTotal)) * 100" color="primary" height="8" rounded />
          <div class="pm-text-xs mt-2">
            <template v-if="videoStep">
              {{ videoStep.step === 'compress' ? 'Préparation' : 'Envoi' }} de la vidéo {{ videoStep.index }} / {{ videoStep.total }}
              <template v-if="videoStep.step === 'compress'"> — {{ videoStep.percent }} %</template>
            </template>
            <template v-else>{{ sentInRun }} / {{ runTotal }} fichiers envoyés…</template>
          </div>
        </div>

        <p v-if="retryNotice && isSending" class="phone-upload-page__retry">{{ retryNotice }}</p>
        <p v-if="errorMessage" class="phone-upload-page__error">{{ errorMessage }}</p>

        <input ref="fileInputRef" type="file" multiple :accept="videosSupported ? MEDIA_UPLOAD_ACCEPT : IMAGE_UPLOAD_ACCEPT" class="d-none" @change="onFilesSelected" />

        <div class="phone-upload-page__actions">
          <BaseBtnPrimary
            v-if="files.length"
            :text="`Envoyer ${files.length} ${files.length > 1 ? 'fichiers' : 'fichier'}`"
            :prepend-icon="mdiCloudUploadOutline"
            size="large"
            block
            :loading="isSending"
            @click="send()"
          />
          <BaseBtnPrimary
            :text="files.length ? 'Ajouter d\'autres photos ou vidéos' : sentCount > 0 ? 'Envoyer d\'autres photos ou vidéos' : 'Choisir mes photos et vidéos'"
            :prepend-icon="mdiImageMultipleOutline"
            :variant="files.length ? 'outlined' : 'flat'"
            size="large"
            block
            :disabled="isSending"
            @click="fileInputRef?.click()"
          />
        </div>
        <p class="phone-upload-page__hint">Lien valable {{ remainingLabel }} · aucune connexion nécessaire</p>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import logoImage from '@/assets/images/app_logo/logo.png'
import PhotoGeoTipAlert from '@/components/app/PhotoGeoTipAlert.vue'
import { chunkFiles, skippedReasons } from '@/composables/voyages/useCreateVoyage'
import type { SkippedUpload } from '@/services/voyageService'
import { IMAGE_UPLOAD_ACCEPT, MEDIA_UPLOAD_ACCEPT } from '@/constants/imageUploadAccept'
import { canCompressVideos, compressVideo } from '@/composables/photos/videoCompression'
import { formatVideoDuration, PLAN_LIMITS } from '@/constants/plans'
import { isExpiredLinkError, uploadLinkService, type UploadLinkInfo } from '@/services/uploadLinkService'
import { useLoaderStore } from '@/stores/loaderStore'
import {
  mdiCheckCircle,
  mdiClose,
  mdiCloudUploadOutline,
  mdiImageMultipleOutline,
  mdiTimerOffOutline,
  mdiRefresh,
  mdiVideoOffOutline,
  mdiVideoOutline,
  mdiWifiOff
} from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps<{ token: string }>()

const isLoading = ref(true)
const info = ref<UploadLinkInfo | null>(null)
const files = ref<File[]>([])
const previews = ref<string[]>([])
const fileInputRef = ref<HTMLInputElement>()
const isSending = ref(false)
const sentInRun = ref(0)
const runTotal = ref(0)
const sentCount = ref(0)
const errorMessage = ref('')
// Vidéos : préparées ici (720p) si le navigateur le permet, durée maximale selon l'offre.
const videosSupported = ref(true)
const videoMaxSeconds = computed(() => info.value?.videoMaxSeconds ?? PLAN_LIMITS.free.videoMaxSeconds)
const videoStep = ref<{ index: number; total: number; step: 'compress' | 'upload'; percent: number } | null>(null)
const isVideoFile = (file: File) => file.type.startsWith('video/')

const remainingLabel = computed(() => {
  if (!info.value?.expiresAt) return 'quelques minutes'
  const minutes = Math.max(1, Math.ceil((new Date(info.value.expiresAt).getTime() - Date.now()) / 60000))
  return `encore ${minutes} min`
})

// Lien expiré seulement si le serveur le dit ; une erreur passagère (réseau, serveur occupé ou qui
// redémarre) garde la page telle quelle (ou propose « Réessayer » au premier chargement).
const linkExpired = ref(false)
const slowLoading = ref(false)
const loadInfo = async () => {
  try {
    info.value = await uploadLinkService.info(props.token)
  } catch (err) {
    if (isExpiredLinkError(err)) {
      linkExpired.value = true
      info.value = null
    }
  }
}
const retryLoad = async () => {
  isLoading.value = true
  await loadInfo()
  isLoading.value = false
}

// Envoi : jusqu'à 3 essais par lot / vidéo en cas d'erreur passagère (pas pour un refus du serveur :
// lien expiré, album plein, quota…).
const retryNotice = ref('')
const isTransient = (err: unknown) => {
  const status = (err as { status?: number } | undefined)?.status
  return status === undefined || status >= 500 || status === 408 || status === 429
}
const withRetry = async <T>(action: () => Promise<T>): Promise<T> => {
  for (let attempt = 1; ; attempt++) {
    try {
      const result = await action()
      retryNotice.value = ''
      return result
    } catch (err) {
      if (isExpiredLinkError(err) || !isTransient(err) || attempt >= 3) throw err
      retryNotice.value = 'Le serveur est occupé, nouvel essai dans quelques secondes…'
      await new Promise((resolve) => setTimeout(resolve, attempt * 4000))
    }
  }
}
// Petits lots : requêtes plus courtes sur le réseau mobile et moins de mémoire côté serveur.
const PHONE_BATCH_SIZE = 2

const onFilesSelected = (event: Event) => {
  const input = event.target as HTMLInputElement
  // Photos et vidéos seulement (le sélecteur peut laisser passer d'autres fichiers, cf. IMAGE_UPLOAD_ACCEPT).
  const picked = Array.from(input.files ?? []).filter((f) => f.type.startsWith('image/') || (videosSupported.value && isVideoFile(f)))
  input.value = ''
  files.value = [...files.value, ...picked]
  previews.value = [...previews.value, ...picked.map((f) => URL.createObjectURL(f))]
  errorMessage.value = ''
}

const removeFile = (index: number) => {
  URL.revokeObjectURL(previews.value[index]!)
  files.value = files.value.filter((_, i) => i !== index)
  previews.value = previews.value.filter((_, i) => i !== index)
}

// Photos par lots (mémoire du serveur limitée, cf. useCreateVoyage.ts), puis vidéos une par une
// (préparées ici). Un envoi refusé arrête tout (lien expiré, album plein, quota, vidéo trop longue…)
// avec le message du serveur ; les fichiers non envoyés restent sélectionnés, pour réessayer.
const send = async () => {
  if (!files.value.length || isSending.value) return
  isSending.value = true
  errorMessage.value = ''
  sentInRun.value = 0
  runTotal.value = files.value.length
  const images = files.value.filter((f) => !isVideoFile(f))
  const videos = files.value.filter((f) => isVideoFile(f))
  const sentFiles = new Set<File>()
  // Photos refusées par le serveur : gardées dans la sélection, avec la raison.
  const skipped: SkippedUpload[] = []
  try {
    for (const batch of chunkFiles(images, PHONE_BATCH_SIZE)) {
      const formData = new FormData()
      batch.forEach((file) => formData.append('photos', file))
      // Date du fichier sur le téléphone : date de repli quand la photo n'en contient pas (backend lib/photoDate.ts).
      formData.append('fileDates', JSON.stringify(batch.map((file) => file.lastModified)))
      const batchSkipped = await withRetry(() => uploadLinkService.upload(props.token, formData))
      skipped.push(...batchSkipped)
      const skippedNames = new Set(batchSkipped.map((s) => s.name))
      batch.filter((file) => !skippedNames.has(file.name)).forEach((file) => sentFiles.add(file))
      sentInRun.value += batch.length
    }
    if (skipped.length) {
      errorMessage.value = `${skipped.length} photo${skipped.length > 1 ? 's' : ''} non envoyée${skipped.length > 1 ? 's' : ''} : ${skippedReasons(skipped)}.`
    }
    for (const [i, file] of videos.entries()) {
      videoStep.value = { index: i + 1, total: videos.length, step: 'compress', percent: 0 }
      const compressed = await compressVideo(
        file,
        (p) => {
          if (videoStep.value) videoStep.value = { ...videoStep.value, percent: Math.round(p * 100) }
        },
        videoMaxSeconds.value
      )
      videoStep.value = { index: i + 1, total: videos.length, step: 'upload', percent: 100 }
      await withRetry(() => uploadLinkService.uploadVideo(props.token, { ...compressed, title: file.name }))
      sentFiles.add(file)
      sentInRun.value++
    }
  } catch (err) {
    if (isExpiredLinkError(err)) {
      linkExpired.value = true
      info.value = null
    }
    errorMessage.value = err instanceof Error ? err.message : "L'envoi a échoué"
  } finally {
    retryNotice.value = ''
    videoStep.value = null
    // Fichiers envoyés retirés de la sélection (ceux en échec restent, pour réessayer).
    sentCount.value += sentFiles.size
    const kept = files.value.map((file, index) => ({ file, preview: previews.value[index]! })).filter(({ file, preview }) => {
      if (!sentFiles.has(file)) return true
      URL.revokeObjectURL(preview)
      return false
    })
    files.value = kept.map((k) => k.file)
    previews.value = kept.map((k) => k.preview)
    isSending.value = false
    await loadInfo()
  }
}

onMounted(async () => {
  useLoaderStore().hide()
  videosSupported.value = await canCompressVideos()
  // Serveur en veille : message après quelques secondes (l'écran « le serveur démarre » ne s'affiche
  // pas sur cette page).
  const slowTimer = setTimeout(() => (slowLoading.value = true), 4000)
  await loadInfo()
  clearTimeout(slowTimer)
  isLoading.value = false
})

onBeforeUnmount(() => previews.value.forEach((url) => URL.revokeObjectURL(url)))
</script>

<style scoped>
.phone-upload-page {
  min-height: 100dvh;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: calc(24px + env(safe-area-inset-top)) 16px 32px;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.phone-upload-page__retry {
  margin: 8px 0 0;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.phone-upload-page__limits {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  gap: 5px;
  margin: -4px 0 12px;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.phone-upload-page__video-badge {
  position: absolute;
  left: 4px;
  bottom: 4px;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
}

.phone-upload-page__card {
  width: 100%;
  max-width: 460px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 24px 20px;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-lg);
}

.phone-upload-page__logo {
  width: 56px;
  height: 56px;
  object-fit: contain;
  margin-bottom: 14px;
}

.phone-upload-page__eyebrow {
  font-size: var(--pm-text-xs);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primary));
}

.phone-upload-page__title {
  margin: 4px 0 6px;
  font-size: var(--pm-text-2xl);
  font-weight: 800;
  line-height: 1.2;
}

.phone-upload-page__text {
  margin: 0 0 16px;
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.phone-upload-page__done {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 100%;
  margin-bottom: 16px;
  padding: 16px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-pmGreen), var(--pm-alpha-12));
}

.phone-upload-page__tip {
  text-align: left;
}

.phone-upload-page__grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  width: 100%;
  margin-bottom: 16px;
}

.phone-upload-page__thumb {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.phone-upload-page__thumb img,
.phone-upload-page__thumb video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.phone-upload-page__remove {
  position: absolute;
  top: 4px;
  right: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-75));
}

.phone-upload-page__progress {
  width: 100%;
  margin-bottom: 16px;
}

.phone-upload-page__error {
  margin: 0 0 12px;
  font-size: var(--pm-text-md);
  font-weight: 600;
  color: rgb(var(--v-theme-error));
}

.phone-upload-page__actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
}

.phone-upload-page__hint {
  margin: 14px 0 0;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
