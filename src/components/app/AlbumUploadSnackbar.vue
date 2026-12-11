<template>
  <!-- Envoi des photos d'un album, où qu'on soit dans l'appli (cf. albumUploadStore.ts) : « 120 / 300
       photos » pendant l'envoi, puis « Voir l'album ». Masqué sur la page de création, qui a son
       propre compteur. -->
  <transition-group v-if="visibleUploads.length" tag="div" name="album-upload" class="album-upload-stack">
    <div v-for="upload in visibleUploads" :key="upload.key" class="album-upload" role="status" aria-live="polite">
      <span class="album-upload__icon" :class="{ 'album-upload__icon--done': upload.status === 'done' }">
        <v-progress-circular v-if="upload.status === 'uploading'" indeterminate size="20" width="2" />
        <v-icon v-else :icon="upload.failed ? mdiAlertCircleOutline : mdiCheck" size="20" />
      </span>
      <div class="album-upload__body">
        <span class="album-upload__title">{{ upload.kind === 'delete' ? upload.title : `Album « ${upload.title} »` }}</span>
        <span class="album-upload__text">{{ statusText(upload) }}</span>
        <v-progress-linear
          v-if="upload.status === 'uploading'"
          :model-value="upload.total ? (upload.uploaded / upload.total) * 100 : 0"
          :color="upload.kind === 'delete' ? 'error' : 'primary'"
          rounded
          height="4"
          class="mt-1"
        />
      </div>
      <!-- Arrêt (fin du lot en cours) : seulement pour un envoi qui le permet. -->
      <!-- Suppression : s'arrête après la photo en cours, sans confirmation (rien n'est perdu). -->
      <PmBtn
        v-if="upload.kind === 'delete' && upload.status === 'uploading' && upload.cancel"
        variant="outline"
        size="sm"
        class="album-upload__stop"
        :text="upload.stopping ? 'Arrêt…' : 'Arrêter'"
        :disabled="upload.stopping"
        @click="store.stop(upload.key)"
      />
      <UploadStopButton
        v-else-if="upload.status === 'uploading' && upload.cancel"
        size="sm"
        class="album-upload__stop"
        :stopping="upload.stopping"
        @stop="store.stop(upload.key)"
      />
      <button v-if="upload.folder" type="button" class="album-upload__link" @click="openAlbum(upload)">Voir l'album</button>
      <PmIconBtn :icon="mdiClose" label="Fermer" size="sm" class="album-upload__close" v-if="upload.status === 'done'" @click="store.dismiss(upload.key)" />
    </div>
  </transition-group>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import UploadStopButton from '@/components/app/UploadStopButton.vue'
import RouteName from '@/router/RouteName'
import { useAlbumUploadStore, type IAlbumUpload } from '@/stores/albumUploadStore'
import { mdiAlertCircleOutline, mdiCheck, mdiClose } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const store = useAlbumUploadStore()
const { uploads } = storeToRefs(store)
const route = useRoute()
const router = useRouter()

const visibleUploads = computed(() =>
  uploads.value.filter((u) => !u.hidden && (route.name !== RouteName.ADD_ALBUM || u.status === 'done'))
)

const deletionText = (upload: IAlbumUpload) => {
  if (upload.status === 'uploading') return `${upload.uploaded} / ${upload.total} photos supprimées…`
  const plural = (n: number) => (n > 1 ? 's' : '')
  if (upload.stopped) return `Suppression arrêtée : ${upload.uploaded} photo${plural(upload.uploaded)} supprimée${plural(upload.uploaded)}`
  return upload.failed
    ? `${upload.uploaded} / ${upload.total} photos supprimées, ${upload.failed} non supprimée${plural(upload.failed)}`
    : `${upload.total} photo${plural(upload.total)} supprimée${plural(upload.total)}`
}

const statusText = (upload: IAlbumUpload) => {
  if (upload.kind === 'delete') return deletionText(upload)
  const noun = upload.kind === 'video' ? 'vidéo' : 'photo'
  if (upload.status === 'uploading') return upload.detail ?? `${upload.uploaded} / ${upload.total} ${noun}s ajoutées…`
  const added = upload.total - upload.failed
  if (upload.stopped) return `Envoi arrêté : ${added} ${noun}${added > 1 ? 's' : ''} ajoutée${added > 1 ? 's' : ''}`
  return upload.failed
    ? `${added} / ${upload.total} ${noun}s ajoutées, ${upload.failed} non envoyée${upload.failed > 1 ? 's' : ''} (à rajouter depuis l'album)`
    : `${upload.total} ${noun}${upload.total > 1 ? 's' : ''} ajoutée${upload.total > 1 ? 's' : ''}`
}

const openAlbum = (upload: IAlbumUpload) => {
  if (upload.status === 'done') store.dismiss(upload.key)
  router.push({ name: RouteName.VOYAGE_CONSULT, params: { folder: upload.folder } })
}

// Terminé sans erreur : disparaît seul après quelques secondes.
const autoDismissed = new Set<number>()
watch(
  uploads,
  (list) => {
    for (const upload of list) {
      if (upload.status !== 'done' || upload.failed || autoDismissed.has(upload.key)) continue
      autoDismissed.add(upload.key)
      setTimeout(() => store.dismiss(upload.key), 8000)
    }
  },
  { deep: true }
)
</script>

<style scoped>
/* Au-dessus de la barre de navigation mobile et des barres du bas (--fab-bottom, AppLayoutDefault.vue). */
.album-upload-stack {
  position: fixed;
  left: 50%;
  bottom: calc(var(--fab-bottom, 20px) + 4px);
  z-index: 1500;
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: min(520px, calc(100vw - 32px));
  transform: translateX(-50%);
  pointer-events: none;
}

.album-upload {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px 10px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-border-color), 0.14);
  box-shadow: var(--pm-shadow-lg);
  pointer-events: auto;
}

.album-upload__icon {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  color: rgb(var(--v-theme-primaryText));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.album-upload__icon--done {
  color: rgb(var(--v-theme-pmWhite));
  background: rgb(var(--v-theme-primary));
}

.album-upload__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

/* Bouton d'arrêt (et sa confirmation) : passe sous le texte quand la place manque (téléphone). */
.album-upload:has(.album-upload__stop) {
  flex-wrap: wrap;
}

.album-upload__body:has(~ .album-upload__stop) {
  min-width: 160px;
}

.album-upload__stop {
  flex-shrink: 0;
  margin-left: auto;
}

.album-upload__title {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: var(--pm-text-md);
  font-weight: 800;
}

.album-upload__text {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.album-upload__link {
  flex-shrink: 0;
  padding: 6px 10px;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: none;
  color: rgb(var(--v-theme-primaryText));
  font-size: var(--pm-text-sm);
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
}

.album-upload__link:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.album-upload__close {
  flex-shrink: 0;
}

.album-upload-enter-active,
.album-upload-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.album-upload-enter-from,
.album-upload-leave-to {
  opacity: 0;
  transform: translateY(12px);
}
</style>
