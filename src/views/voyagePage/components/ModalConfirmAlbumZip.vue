<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="confirm-zip">
        <div class="d-flex align-center justify-space-between mb-1">
          <div class="text-h6 font-weight-bold">Télécharger l'album</div>
          <v-btn :icon="mdiClose" variant="text" size="small" aria-label="Fermer" @click="close()" />
        </div>
        <div class="text-body-2 text-medium-emphasis mb-4">{{ voyage.title }}</div>

        <ul class="confirm-zip__list">
          <li>
            <v-icon :icon="mdiFolderZipOutline" size="20" class="confirm-zip__icon" />
            <span>
              <strong>{{ photoCount }} photo{{ photoCount > 1 ? 's' : '' }}</strong> en JPEG (format photo standard),
              réunies dans un seul fichier ZIP<template v-if="estimatedSizeLabel">
                d'environ <strong>{{ estimatedSizeLabel }}</strong></template
              >, numérotées dans l'ordre de l'album.
            </span>
          </li>
          <li>
            <v-icon :icon="mdiTimerSandComplete" size="20" class="confirm-zip__icon" />
            <span>
              Le téléchargement démarre tout de suite dans votre navigateur, puis avance au fur et à mesure que le
              serveur prépare les photos : comptez <strong>{{ durationLabel }}</strong
              >. Laissez-le aller jusqu'au bout.
            </span>
          </li>
          <li>
            <v-icon :icon="mdiImageSizeSelectLarge" size="20" class="confirm-zip__icon" />
            <span>Même qualité que les photos affichées sur Photo Map (les originaux ne sont pas conservés).</span>
          </li>
          <li v-if="isIos">
            <v-icon :icon="mdiCellphone" size="20" class="confirm-zip__icon" />
            <span>
              Sur iPhone, le ZIP arrive dans l'app <strong>Fichiers</strong> : touchez-le pour le décompresser, puis
              partagez les photos vers votre galerie.
            </span>
          </li>
        </ul>

        <div class="d-flex justify-end ga-3 mt-5">
          <BaseBtnPrimary variant="outlined" text="Annuler" @click="close()" />
          <BaseBtnPrimary
            text="Télécharger"
            :prepend-icon="mdiTrayArrowDown"
            :loading="preparingZip"
            @click="confirm()"
          />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import { useAlbumZipDownload } from '@/composables/voyages/useAlbumZipDownload'
import type { IPhoto } from '@/interfaces/IPhoto'
import useModalStore from '@/stores/modalStore'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import {
  mdiCellphone,
  mdiClose,
  mdiFolderZipOutline,
  mdiImageSizeSelectLarge,
  mdiTimerSandComplete,
  mdiTrayArrowDown
} from '@mdi/js'
import { computed, onMounted, ref } from 'vue'
import { loadPhotosFromFolder } from '@/services/photosService'

// Confirmation avant le téléchargement de toutes les photos d'un album en ZIP (icône de l'en-tête,
// VoyageConsultActionBar.vue, propriétaire) : explique ce qui va se passer avant de lancer.
// `photos` : déjà chargées par la page de l'album ; relues ici depuis une carte d'album (liste).
const props = defineProps<{ voyage: IVoyage; photos?: IPhoto[] }>()
const albumPhotos = ref<IPhoto[]>(props.photos ?? [])
onMounted(async () => {
  if (!props.photos) albumPhotos.value = await loadPhotosFromFolder(props.voyage.folder).catch(() => [])
})

const { close } = useModalStore()
const { downloadAlbumZip, preparingZip } = useAlbumZipDownload()

const photoCount = computed(() => albumPhotos.value.length)

// `size` = poids en Mo de la photo stockée (WebP). Un JPEG de même qualité pèse environ 1,8 fois plus.
const JPEG_SIZE_FACTOR = 1.8
const estimatedSizeLabel = computed(() => {
  const totalMb = albumPhotos.value.reduce((sum, p) => sum + (Number(p.size) || 0), 0) * JPEG_SIZE_FACTOR
  if (!totalMb) return ''
  return totalMb >= 1000
    ? `${(totalMb / 1000).toFixed(1).replace('.', ',')} Go`
    : `${Math.max(1, Math.round(totalMb))} Mo`
})

// Ordre de grandeur constaté : ~0,5 s par photo (récupération + conversion JPEG côté serveur).
const SECONDS_PER_PHOTO = 0.5
const durationLabel = computed(() => {
  const seconds = photoCount.value * SECONDS_PER_PHOTO
  if (seconds < 30) return 'quelques secondes'
  if (seconds < 90) return 'environ 1 minute'
  return `environ ${Math.round(seconds / 60)} minutes`
})

const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent)

const confirm = async () => {
  await downloadAlbumZip(props.voyage.folder, photoCount.value)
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
  font-size: 0.9rem;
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
</style>
