<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="share-photo">
        <div class="d-flex align-center justify-space-between mb-3">
          <div class="pm-text-xl font-weight-medium font-weight-bold">Partager la photo</div>
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="close()" />
        </div>

        <div class="share-photo__list">
          <!-- Envoi du fichier lui-même par le partage natif du téléphone (WhatsApp, Messages, mail…).
               Le JPEG est préparé dès l'ouverture : Safari refuse navigator.share() s'il n'est pas
               appelé tout de suite après l'appui, on ne peut donc pas le télécharger à ce moment-là. -->
          <button v-if="canShareFiles" type="button" class="share-photo__row" :disabled="!file" @click="sendPhoto()">
            <span class="share-photo__icon"><v-icon :icon="mdiSendOutline" size="20" /></span>
            <span class="share-photo__text">
              <span class="share-photo__title">Envoyer la photo</span>
              <span class="share-photo__hint">Messagerie, mail, réseaux… avec le lien vers l'album</span>
            </span>
            <v-progress-circular v-if="!file && !fileError" indeterminate size="20" width="2" color="primary" />
          </button>

          <button v-if="shareUrl" type="button" class="share-photo__row" @click="copyLink()">
            <span class="share-photo__icon"><v-icon :icon="linkCopied ? mdiCheck : mdiLinkVariant" size="20" /></span>
            <span class="share-photo__text">
              <span class="share-photo__title">{{ linkCopied ? 'Lien copié !' : 'Copier le lien' }}</span>
              <span class="share-photo__hint">Ouvre l'album directement sur cette photo</span>
            </span>
          </button>

          <button v-if="withDownload" type="button" class="share-photo__row" :disabled="downloading" @click="download()">
            <span class="share-photo__icon"><v-icon :icon="mdiDownload" size="20" /></span>
            <span class="share-photo__text">
              <span class="share-photo__title">Télécharger la photo</span>
              <span class="share-photo__hint">Enregistrer la photo (JPEG) sur l'appareil</span>
            </span>
            <v-progress-circular v-if="downloading" indeterminate size="20" width="2" color="primary" />
          </button>
        </div>

        <div v-if="shareUrl && photo.visibility && photo.visibility !== 'public'" class="pm-text-xs text-medium-emphasis mt-3 font-italic">
          Album {{ photo.visibility === 'private' ? 'privé' : 'réservé aux abonnés' }} : seules les personnes autorisées pourront
          ouvrir le lien.
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import useToast from '@/composables/utils/useToast'
import type { IPhoto } from '@/interfaces/IPhoto'
import { downloadPhotoFile, fetchPhotoFile } from '@/services/photosService'
import useModalStore from '@/stores/modalStore'
import { mdiCheck, mdiClose, mdiDownload, mdiLinkVariant, mdiSendOutline } from '@mdi/js'
import { computed, onMounted, ref } from 'vue'

// Partage d'une photo depuis le visualiseur (ModalOpenPhoto.vue, action "Partager") :
// - "Envoyer la photo" : le fichier JPEG via la feuille de partage native (mobile surtout) ;
// - "Copier le lien" : /album/<dossier>?photo=<id>, qui ouvre l'album sur cette photo
//   (VoyageConsultPage.vue).
// Le téléchargement est une action à part du visualiseur (usePhotoActions.ts), sauf avec `withDownload`
// (vitrine de son profil : une seule action « Partager » regroupe partage et téléchargement).
const props = defineProps<{ photo: IPhoto; folder: string; withDownload?: boolean }>()

const { close } = useModalStore()
const toast = useToast()

const shareUrl = computed(() =>
  props.folder && props.photo.dbId ? `${window.location.origin}/album/${encodeURIComponent(props.folder)}?photo=${props.photo.dbId}` : ''
)

// Partage de fichiers pris en charge par le navigateur (test avec un fichier factice du bon type).
const canShareFiles = (() => {
  try {
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([''], 'photo.jpg', { type: 'image/jpeg' })] })
  } catch {
    return false
  }
})()

const file = ref<File | null>(null)
const fileError = ref(false)
const linkCopied = ref(false)

const loadFile = async (): Promise<File | null> => {
  if (file.value) return file.value
  if (!props.photo.dbId) return null
  try {
    file.value = await fetchPhotoFile(props.photo.dbId, props.photo.title)
  } catch {
    fileError.value = true
  }
  return file.value
}

onMounted(() => {
  if (canShareFiles) loadFile()
})

const sendPhoto = async () => {
  if (!file.value) return
  try {
    await navigator.share({
      files: [file.value],
      title: props.photo.title,
      // L'URL passe dans le texte : avec un fichier joint, plusieurs applis ignorent le champ `url`.
      text: shareUrl.value ? `${props.photo.title ? `${props.photo.title} — ` : ''}${shareUrl.value}` : props.photo.title
    })
    close()
  } catch (err) {
    // Feuille de partage fermée sans rien choisir : pas une erreur.
    if (err instanceof DOMException && err.name === 'AbortError') return
    toast.displayError({ message: "Le partage n'a pas pu s'ouvrir sur cet appareil." })
  }
}

const downloading = ref(false)
const download = async () => {
  if (!props.photo.dbId || downloading.value) return
  downloading.value = true
  try {
    await downloadPhotoFile(props.photo.dbId, props.photo.title)
  } catch {
    toast.displayError({ message: 'Téléchargement impossible, réessayez plus tard.' })
  } finally {
    downloading.value = false
  }
}

const copyLink = async () => {
  try {
    await navigator.clipboard.writeText(shareUrl.value)
    linkCopied.value = true
    setTimeout(() => (linkCopied.value = false), 2000)
  } catch {
    toast.displayError({ message: 'Impossible de copier le lien.' })
  }
}
</script>

<style scoped>
.share-photo {
  width: 420px;
  max-width: 100%;
  padding: 20px 20px 24px;
}

.share-photo__list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.share-photo__row {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 10px 8px;
  border: none;
  border-radius: var(--pm-radius-md);
  background: none;
  appearance: none;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}

.share-photo__row:hover,
.share-photo__row:focus-visible {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  outline: none;
}

.share-photo__row:disabled {
  cursor: default;
  opacity: var(--pm-alpha-60);
}

.share-photo__icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  color: rgb(var(--v-theme-primaryText));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.share-photo__text {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.share-photo__title {
  font-weight: 600;
  font-size: var(--pm-text-lg);
}

.share-photo__hint {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
