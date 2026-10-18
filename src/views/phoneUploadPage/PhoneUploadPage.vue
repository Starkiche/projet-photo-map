<template>
  <!-- Page ouverte sur le téléphone en scannant le QR code (ModalPhoneUpload.vue, sur PC) : envoi de
       photos dans un album sans se connecter, grâce au lien signé à durée limitée. -->
  <div class="phone-upload-page">
    <div class="phone-upload-page__card">
      <img :src="logoImage" alt="Photo Map" class="phone-upload-page__logo" />

      <div v-if="isLoading" class="d-flex justify-center py-8">
        <v-progress-circular indeterminate color="primary" size="36" />
      </div>

      <!-- Lien expiré ou invalide -->
      <template v-else-if="!info">
        <v-icon :icon="mdiTimerOffOutline" size="40" class="mb-2 text-medium-emphasis" />
        <h1 class="phone-upload-page__title">Lien expiré</h1>
        <p class="phone-upload-page__text">
          Ce lien d'envoi n'est plus valable. Générez un nouveau QR code depuis votre album sur ordinateur.
        </p>
      </template>

      <template v-else>
        <div class="phone-upload-page__eyebrow">Ajouter des photos à</div>
        <h1 class="phone-upload-page__title">{{ info.title }}</h1>
        <p class="phone-upload-page__text">{{ info.photoCount }} / {{ info.maxPhotos }} photos dans l'album</p>

        <!-- Envoi terminé -->
        <div v-if="sentCount > 0 && !files.length && !isSending" class="phone-upload-page__done">
          <v-icon :icon="mdiCheckCircle" size="44" color="#2e7d32" />
          <div class="font-weight-bold">{{ sentCount }} photo{{ sentCount > 1 ? 's' : '' }} ajoutée{{ sentCount > 1 ? 's' : '' }} !</div>
          <div class="text-body-2 text-medium-emphasis">Elles apparaissent déjà dans l'album sur votre ordinateur.</div>
        </div>

        <!-- Comment choisir ses photos sans perdre leur géolocalisation (Android / iPhone), même conseil
             que lors de la création d'un album. Affiché tant qu'aucune photo n'est choisie. -->
        <PhotoGeoTipAlert v-if="!files.length && !isSending" class="phone-upload-page__tip" />

        <!-- Photos choisies (aperçu) -->
        <div v-if="files.length" class="phone-upload-page__grid">
          <div v-for="(file, index) in files" :key="index" class="phone-upload-page__thumb">
            <img :src="previews[index]" alt="" />
            <button v-if="!isSending" type="button" class="phone-upload-page__remove" aria-label="Retirer" @click="removeFile(index)">
              <v-icon :icon="mdiClose" size="14" color="#fff" />
            </button>
          </div>
        </div>

        <div v-if="isSending" class="phone-upload-page__progress">
          <v-progress-linear :model-value="(sentInRun / Math.max(1, runTotal)) * 100" color="primary" height="8" rounded />
          <div class="text-body-2 mt-2">{{ sentInRun }} / {{ runTotal }} photos envoyées…</div>
        </div>

        <p v-if="errorMessage" class="phone-upload-page__error">{{ errorMessage }}</p>

        <input ref="fileInputRef" type="file" multiple :accept="IMAGE_UPLOAD_ACCEPT" class="d-none" @change="onFilesSelected" />

        <div class="phone-upload-page__actions">
          <BaseBtnPrimary
            v-if="files.length"
            :text="`Envoyer ${files.length} photo${files.length > 1 ? 's' : ''}`"
            :prepend-icon="mdiCloudUploadOutline"
            size="large"
            block
            :loading="isSending"
            @click="send()"
          />
          <BaseBtnPrimary
            :text="files.length ? 'Ajouter d\'autres photos' : sentCount > 0 ? 'Envoyer d\'autres photos' : 'Choisir mes photos'"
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
import { chunkFiles } from '@/composables/voyages/useCreateVoyage'
import { IMAGE_UPLOAD_ACCEPT } from '@/constants/imageUploadAccept'
import { uploadLinkService, type UploadLinkInfo } from '@/services/uploadLinkService'
import { useLoaderStore } from '@/stores/loaderStore'
import {
  mdiCheckCircle,
  mdiClose,
  mdiCloudUploadOutline,
  mdiImageMultipleOutline,
  mdiTimerOffOutline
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

const remainingLabel = computed(() => {
  if (!info.value?.expiresAt) return 'quelques minutes'
  const minutes = Math.max(1, Math.ceil((new Date(info.value.expiresAt).getTime() - Date.now()) / 60000))
  return `encore ${minutes} min`
})

const loadInfo = async () => {
  try {
    info.value = await uploadLinkService.info(props.token)
  } catch {
    info.value = null
  }
}

const onFilesSelected = (event: Event) => {
  const input = event.target as HTMLInputElement
  // Uniquement des images (le sélecteur peut laisser passer d'autres fichiers, cf. IMAGE_UPLOAD_ACCEPT).
  const images = Array.from(input.files ?? []).filter((f) => f.type.startsWith('image/'))
  input.value = ''
  files.value = [...files.value, ...images]
  previews.value = [...previews.value, ...images.map((f) => URL.createObjectURL(f))]
  errorMessage.value = ''
}

const removeFile = (index: number) => {
  URL.revokeObjectURL(previews.value[index]!)
  files.value = files.value.filter((_, i) => i !== index)
  previews.value = previews.value.filter((_, i) => i !== index)
}

// Envoi par lots (mémoire du serveur limitée, cf. useCreateVoyage.ts) ; un lot refusé arrête l'envoi
// (lien expiré, album plein, quota…) avec le message du serveur.
const send = async () => {
  if (!files.value.length || isSending.value) return
  isSending.value = true
  errorMessage.value = ''
  sentInRun.value = 0
  runTotal.value = files.value.length
  const toSend = [...files.value]
  try {
    for (const batch of chunkFiles(toSend)) {
      const formData = new FormData()
      batch.forEach((file) => formData.append('photos', file))
      await uploadLinkService.upload(props.token, formData)
      sentInRun.value += batch.length
    }
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : "L'envoi a échoué"
  } finally {
    // Photos envoyées retirées de la sélection (celles en échec restent, pour réessayer).
    const sent = sentInRun.value
    sentCount.value += sent
    previews.value.slice(0, sent).forEach((url) => URL.revokeObjectURL(url))
    files.value = files.value.slice(sent)
    previews.value = previews.value.slice(sent)
    isSending.value = false
    await loadInfo()
  }
}

onMounted(async () => {
  useLoaderStore().hide()
  await loadInfo()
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
  background: rgba(var(--v-theme-primary), 0.06);
}

.phone-upload-page__card {
  width: 100%;
  max-width: 460px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 24px 20px;
  border-radius: 24px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.08);
}

.phone-upload-page__logo {
  width: 56px;
  height: 56px;
  object-fit: contain;
  margin-bottom: 14px;
}

.phone-upload-page__eyebrow {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primary));
}

.phone-upload-page__title {
  margin: 4px 0 6px;
  font-size: 1.4rem;
  font-weight: 800;
  line-height: 1.2;
}

.phone-upload-page__text {
  margin: 0 0 16px;
  font-size: 0.9rem;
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
  border-radius: 16px;
  background: rgba(46, 125, 50, 0.1);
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
  border-radius: 10px;
  background: rgba(var(--v-theme-on-surface), 0.08);
}

.phone-upload-page__thumb img {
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
  background: rgba(0, 0, 0, 0.7);
}

.phone-upload-page__progress {
  width: 100%;
  margin-bottom: 16px;
}

.phone-upload-page__error {
  margin: 0 0 12px;
  font-size: 0.85rem;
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
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
