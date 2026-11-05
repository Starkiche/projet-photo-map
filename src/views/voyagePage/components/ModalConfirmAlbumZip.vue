<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="confirm-zip">
        <div class="d-flex align-center justify-space-between mb-1">
          <div class="pm-text-xl font-weight-medium font-weight-bold">Télécharger l'album</div>
          <v-btn :icon="mdiClose" variant="text" size="small" aria-label="Fermer" @click="onCancel()" />
        </div>
        <div class="pm-text-xs text-medium-emphasis mb-4">{{ voyage.title }}</div>

        <div v-if="loading" class="d-flex justify-center py-6">
          <v-progress-circular indeterminate color="primary" size="28" />
        </div>
        <div v-else-if="loadError" class="pm-text-xs text-error">{{ loadError }}</div>

        <!-- Téléchargement en cours : progression, à garder ouvert jusqu'au bout. -->
        <div v-else-if="running" class="confirm-zip__progress">
          <div class="d-flex justify-space-between pm-text-xs mb-2">
            <span>Photo {{ Math.min(currentFile, fileCount) }} sur {{ fileCount }}<template v-if="partCount > 1"> · partie {{ currentPart }} sur {{ partCount }}</template></span>
            <strong>{{ percent }} %</strong>
          </div>
          <v-progress-linear :model-value="percent" color="primary" height="8" rounded />
          <p class="pm-text-xs text-medium-emphasis mt-3 mb-0">
            Restez sur cette page jusqu'à la fin : la quitter ou mettre le téléphone en veille interrompt le téléchargement.
          </p>
        </div>

        <template v-else-if="album">
          <ul v-if="album.files.length" class="confirm-zip__list">
            <li>
              <v-icon :icon="mdiFolderZipOutline" size="20" class="confirm-zip__icon" />
              <span>
                <strong>{{ fileCount }} photo{{ fileCount > 1 ? 's' : '' }}</strong> en <strong>qualité d'origine</strong>, telles
                qu'elles ont été envoyées (retouchées le cas échéant), réunies dans
                <template v-if="parts > 1"><strong>{{ parts }} fichiers ZIP</strong></template>
                <template v-else>un fichier ZIP</template>
                d'environ <strong>{{ sizeLabel }}</strong>, numérotées dans l'ordre de l'album.
              </span>
            </li>
            <li v-if="parts > 1">
              <v-icon :icon="mdiLayersOutline" size="20" class="confirm-zip__icon" />
              <span>
                Découpé en parties d'au plus 300 Mo pour ne pas saturer votre navigateur. Sur Chrome ou Edge, sur
                ordinateur, l'album arrive en un seul fichier.
              </span>
            </li>
            <li>
              <v-icon :icon="mdiCellphoneLink" size="20" class="confirm-zip__icon" />
              <span>Les photos sont récupérées par votre navigateur : <strong>restez sur cette page</strong> jusqu'à la fin.</span>
            </li>
            <li v-if="isIos">
              <v-icon :icon="mdiCellphone" size="20" class="confirm-zip__icon" />
              <span>
                Sur iPhone, le ZIP arrive dans l'app <strong>Fichiers</strong> : touchez-le pour le décompresser, puis
                partagez les photos vers votre galerie.
              </span>
            </li>
          </ul>
          <!-- Photos envoyées avant la conservation des originaux : pas d'original à télécharger. -->
          <p v-if="album.missing" class="confirm-zip__missing">
            <v-icon :icon="mdiInformationOutline" size="18" />
            <span>{{ missingText }}</span>
          </p>
        </template>

        <div class="d-flex justify-end ga-3 mt-5">
          <BaseBtnPrimary variant="outlined" :text="running ? 'Interrompre' : 'Annuler'" @click="onCancel()" />
          <BaseBtnPrimary
            v-if="!running"
            text="Télécharger"
            :prepend-icon="mdiTrayArrowDown"
            :disabled="!album || !album.files.length"
            @click="confirm()"
          />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import useToast from '@/composables/utils/useToast'
import { canStreamZipToDisk, splitIntoParts, useAlbumZipDownload } from '@/composables/voyages/useAlbumZipDownload'
import { getAlbumOriginals, type AlbumOriginals } from '@/services/voyageService'
import useModalStore from '@/stores/modalStore'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import {
  mdiCellphone,
  mdiCellphoneLink,
  mdiClose,
  mdiFolderZipOutline,
  mdiInformationOutline,
  mdiLayersOutline,
  mdiTrayArrowDown
} from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

// Téléchargement des originaux d'un album en ZIP (en-tête de l'album ou carte d'album, créateur et
// membres) : explique ce qui va se passer, puis affiche la progression — le ZIP est construit par le
// navigateur (useAlbumZipDownload.ts), la fenêtre doit rester ouverte jusqu'à la fin.
const props = defineProps<{ voyage: IVoyage }>()

const { close } = useModalStore()
const toast = useToast()
const { download, cancel, running, receivedBytes, totalBytes, currentFile, currentPart, partCount } = useAlbumZipDownload()

const album = ref<AlbumOriginals | null>(null)
const loading = ref(true)
const loadError = ref('')
onMounted(async () => {
  try {
    album.value = await getAlbumOriginals(props.voyage.folder)
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : 'Téléchargement impossible.'
  } finally {
    loading.value = false
  }
})
// Fenêtre fermée en cours de route : téléchargement interrompu.
onBeforeUnmount(cancel)

const fileCount = computed(() => album.value?.files.length ?? 0)
const parts = computed(() => (album.value && !canStreamZipToDisk() ? splitIntoParts(album.value.files).length : 1))
const estimatedBytes = computed(() => (album.value?.files ?? []).reduce((sum, f) => sum + (f.size ?? 0), 0))
const sizeLabel = computed(() => {
  const mb = estimatedBytes.value / 1024 / 1024
  return mb >= 1000 ? `${(mb / 1024).toFixed(1).replace('.', ',')} Go` : `${Math.max(1, Math.round(mb))} Mo`
})
const missingText = computed(() => {
  const missing = album.value?.missing ?? 0
  if (!fileCount.value) {
    return "Les photos de cet album ont été envoyées avant la conservation des originaux : il n'y a rien à télécharger pour l'instant. Renvoyez-les dans l'album pour pouvoir les télécharger en qualité d'origine."
  }
  return missing > 1
    ? `${missing} photos de cet album ont été envoyées avant la conservation des originaux : elles ne sont pas incluses. Renvoyez-les dans l'album pour les inclure.`
    : "1 photo de cet album a été envoyée avant la conservation des originaux : elle n'est pas incluse. Renvoyez-la dans l'album pour l'inclure."
})
const percent = computed(() => (totalBytes.value ? Math.min(100, Math.floor((receivedBytes.value / totalBytes.value) * 100)) : 0))

const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent)

const confirm = async () => {
  if (!album.value) return
  try {
    const result = await download(album.value)
    if (result === 'done') {
      toast.displaySuccess({ message: 'Album téléchargé.', hideCloseButton: true })
      close()
    }
  } catch (err) {
    toast.displayError({ message: err instanceof Error ? err.message : 'Le téléchargement a échoué, réessayez.' })
  }
}

const onCancel = () => {
  cancel()
  close()
}
</script>

<style scoped>
.confirm-zip {
  width: 460px;
  max-width: 100%;
  padding: 20px 20px 24px;
}

.confirm-zip__list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--pm-text-md);
  line-height: 1.45;
}

.confirm-zip__list li {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.confirm-zip__icon {
  flex-shrink: 0;
  margin-top: 1px;
  color: rgb(var(--v-theme-primary));
}

.confirm-zip__missing {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 14px 0 0;
  padding: 10px 12px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-warning), var(--pm-alpha-12));
  font-size: var(--pm-text-md);
  line-height: 1.45;
}
</style>
