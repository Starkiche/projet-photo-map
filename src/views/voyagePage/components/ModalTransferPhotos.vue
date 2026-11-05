<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="transfer-content">
        <div class="transfer-head">
          <BaseTypography
            :text="count > 1 ? `Déplacer ou copier ${count} photos` : 'Déplacer ou copier la photo'"
            :variant="ITypographyVariant.h3"
            class="font-weight-bold"
          />
          <button type="button" class="transfer-close" aria-label="Fermer" :disabled="isSending" @click="close()">
            <v-icon :icon="mdiClose" size="20" />
          </button>
        </div>

        <!-- Déplacer (par défaut) / Copier -->
        <div class="transfer-mode" role="radiogroup">
          <button
            v-for="option in MODES"
            :key="option.value"
            type="button"
            role="radio"
            class="transfer-mode__btn"
            :class="{ 'transfer-mode__btn--active': mode === option.value }"
            :aria-checked="mode === option.value"
            :disabled="isSending"
            @click="mode = option.value"
          >
            <v-icon :icon="option.icon" size="18" />
            {{ option.label }}
          </button>
        </div>
        <p class="transfer-hint">
          {{
            mode === 'move'
              ? `${count > 1 ? 'Les photos quittent' : 'La photo quitte'} cet album, avec ${count > 1 ? 'leurs' : 'ses'} likes et commentaires.`
              : `${count > 1 ? 'Des copies sont ajoutées' : 'Une copie est ajoutée'} à l'autre album (compte dans votre espace de stockage).`
          }}
        </p>

        <!-- Albums du propriétaire (hors album courant) -->
        <v-text-field
          v-if="albums.length > 6"
          v-model="search"
          placeholder="Rechercher un album"
          density="compact"
          variant="outlined"
          rounded="lg"
          hide-details
          :prepend-inner-icon="mdiMagnify"
          class="mb-2"
        />
        <div class="transfer-list">
          <div v-if="isLoading" class="d-flex justify-center py-6">
            <v-progress-circular indeterminate color="primary" size="28" />
          </div>
          <p v-else-if="!albums.length" class="transfer-empty">Vous n'avez pas d'autre album.</p>
          <p v-else-if="!filteredAlbums.length" class="transfer-empty">Aucun album trouvé.</p>
          <button
            v-for="album in filteredAlbums"
            v-else
            :key="album.id"
            type="button"
            class="transfer-album"
            :class="{ 'transfer-album--selected': targetId === album.id }"
            :disabled="isSending || isFull(album)"
            @click="targetId = album.id"
          >
            <div class="transfer-album__cover">
              <img v-if="album.picture" :src="album.picture" alt="" loading="lazy" />
              <v-icon v-else :icon="mdiImageOutline" size="20" />
            </div>
            <div class="transfer-album__info">
              <div class="transfer-album__title">{{ album.title }}</div>
              <div class="transfer-album__meta">
                <!-- Visibilité toujours indiquée (public compris). -->
                <span
                  class="transfer-album__visibility"
                  :class="`transfer-album__visibility--${visibilityOf(album).key}`"
                >
                  <v-icon :icon="visibilityOf(album).icon" size="12" />
                  {{ visibilityOf(album).label }}
                </span>
                <span>
                  {{
                    isFull(album)
                      ? `Pas assez de place (${album.photoCount ?? 0} / ${MAX_PHOTOS} photos)`
                      : `${album.photoCount ?? 0} photo${(album.photoCount ?? 0) > 1 ? 's' : ''}`
                  }}
                </span>
              </div>
            </div>
            <v-icon v-if="targetId === album.id" :icon="mdiCheckCircle" size="22" color="primary" />
          </button>
        </div>

        <!-- Déplacement vers un album non public : les photos "à la une" quittent la vitrine. -->
        <div v-if="loosesFeatured" class="transfer-warning">
          <v-icon :icon="mdiStarOffOutline" size="16" class="flex-shrink-0" />
          <span
            >Cet album n'est pas public :
            {{ featuredCount > 1 ? 'les photos seront retirées' : 'la photo sera retirée' }} de votre vitrine.</span
          >
        </div>

        <div class="d-flex ga-3 w-100 mt-5">
          <BaseBtnPrimary
            class="flex-grow-1"
            variant="outlined"
            text="Annuler"
            :disabled="isSending"
            @click="close()"
          />
          <BaseBtnPrimary
            class="flex-grow-1"
            :text="mode === 'move' ? 'Déplacer' : 'Copier'"
            :loading="isSending"
            :disabled="!target"
            @click="confirm()"
          />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import { usePlanStore } from '@/stores/planStore'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { groupPhotosByFolder } from '@/composables/photos/photoFolder'
import useToast from '@/composables/utils/useToast'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { getAllVoyagesFromDataVoyages, transferPhotosEndpoint, type TransferMode } from '@/services/voyageService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import {
  mdiAccountGroupOutline,
  mdiCheckCircle,
  mdiEarth,
  mdiLockOutline,
  mdiClose,
  mdiContentCopy,
  mdiFolderMoveOutline,
  mdiImageOutline,
  mdiMagnify,
  mdiStarOffOutline
} from '@mdi/js'
import { computed, onMounted, ref } from 'vue'

// Déplacer ou copier des photos vers un autre album du propriétaire (sélection de la grille,
// VoyageConsultPage.vue, ou photo ouverte dans le visualiseur, usePhotoActions.ts). Une seule
// requête (POST /voyages/:folder/photos/transfer) par album d'origine : sans `folder` (« Toutes mes
// photos »), les photos peuvent venir de plusieurs albums ; celles déjà dans l'album cible n'y bougent
// pas. `onTransferred` reçoit le mode, l'album cible et les photos réellement transférées.
const props = defineProps<{
  photos: IPhoto[]
  folder?: string
  onTransferred: (mode: TransferMode, target: { id: number; folder: string; title: string }, transferred: IPhoto[]) => void
}>()

// Albums cibles = les siens : limite selon son offre (300 / 600).
const MAX_PHOTOS = usePlanStore().limits.photosPerAlbum
const MODES: { value: TransferMode; label: string; icon: string }[] = [
  { value: 'move', label: 'Déplacer', icon: mdiFolderMoveOutline },
  { value: 'copy', label: 'Copier', icon: mdiContentCopy }
]

const { close } = useModalStore()
const toast = useToast()
const authStore = useAuthStore()

const count = props.photos.length
const mode = ref<TransferMode>('move')
const albums = ref<IVoyage[]>([])
const isLoading = ref(true)
const isSending = ref(false)
const search = ref('')
const targetId = ref<number | null>(null)

const VISIBILITIES = {
  public: { key: 'public', label: 'Public', icon: mdiEarth },
  followers: { key: 'followers', label: 'Abonnés', icon: mdiAccountGroupOutline },
  private: { key: 'private', label: 'Privé', icon: mdiLockOutline }
} as const
const visibilityOf = (album: IVoyage) => VISIBILITIES[album.visibility ?? 'public']

const isFull = (album: IVoyage) => (album.photoCount ?? 0) + count > MAX_PHOTOS
const target = computed(() => albums.value.find((a) => a.id === targetId.value) ?? null)

const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const filteredAlbums = computed(() => {
  const q = normalize(search.value.trim())
  return q ? albums.value.filter((a) => normalize(a.title).includes(q)) : albums.value
})

const featuredCount = computed(() => props.photos.filter((p) => p.isDisplayedOnHomePage).length)
const loosesFeatured = computed(
  () =>
    mode.value === 'move' &&
    featuredCount.value > 0 &&
    !!target.value &&
    (target.value.visibility ?? 'public') !== 'public'
)

onMounted(async () => {
  try {
    const all = await getAllVoyagesFromDataVoyages(authStore.currentUsername ?? undefined)
    // Albums les plus récemment créés en premier (à défaut de date de création, l'id, croissant
    // dans l'ordre de création).
    const createdTime = (a: IVoyage) => (a.createdAt ? new Date(a.createdAt).getTime() : 0)
    albums.value = all
      .filter((a) => !props.folder || a.folder !== props.folder)
      .sort((a, b) => createdTime(b) - createdTime(a) || b.id - a.id)
  } catch {
    toast.displayError({ message: 'Impossible de charger vos albums.' })
  } finally {
    isLoading.value = false
  }
})

const confirm = async () => {
  const t = target.value
  if (!t || isSending.value) return
  isSending.value = true
  const transferMode = mode.value
  const transferred: IPhoto[] = []
  let error: unknown = null
  try {
    for (const [sourceFolder, group] of groupPhotosByFolder(props.photos, props.folder)) {
      if (sourceFolder === t.folder) continue
      await transferPhotosEndpoint(sourceFolder, {
        mode: transferMode,
        targetVoyageId: t.id,
        photoIds: group.map((p) => p.id)
      })
      transferred.push(...group)
    }
  } catch (err) {
    error = err
  } finally {
    isSending.value = false
  }
  // Échec sur un album alors que d'autres sont passés (plusieurs albums d'origine) : ceux-là restent transférés.
  if (error) toast.displayError({ message: error instanceof Error ? error.message : String(error) })
  if (!transferred.length) return
  // Photos de sa vitrine déplacées vers un album non public : des places se libèrent.
  if (loosesFeatured.value) {
    authStore.adjustFeaturedPhotoCount(-transferred.filter((p) => p.isDisplayedOnHomePage).length)
  }
  if (!error) {
    const plural = transferred.length > 1
    toast.displaySuccess({
      message: `${transferred.length} photo${plural ? 's' : ''} ${transferMode === 'move' ? 'déplacée' : 'copiée'}${plural ? 's' : ''} vers « ${t.title} ».`,
      hideCloseButton: true
    })
  }
  close()
  props.onTransferred(transferMode, { id: t.id, folder: t.folder, title: t.title }, transferred)
}
</script>

<style scoped>
.transfer-content {
  display: flex;
  flex-direction: column;
  padding: 24px 24px 22px;
  width: 440px;
  max-width: 100%;
}

.transfer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.transfer-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border: none;
  border-radius: 50%;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  color: inherit;
  cursor: pointer;
}

/* Sélecteur segmenté, même esprit que les onglets Photos / Notes de l'album. */
.transfer-mode {
  display: flex;
  border-radius: var(--pm-radius-md);
  overflow: hidden;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.transfer-mode__btn {
  flex: 1 1 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 42px;
  border: none;
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-90));
  font-weight: 600;
  font-size: var(--pm-text-md);
  cursor: pointer;
  transition: background 0.15s ease;
}

.transfer-mode__btn--active {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.transfer-hint {
  margin: 10px 2px 14px;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.transfer-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: min(340px, 45vh);
  overflow-y: auto;
  margin: 0 -6px;
  padding: 0 6px;
}

.transfer-empty {
  margin: 16px 0;
  text-align: center;
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.transfer-album {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 8px;
  border: 2px solid transparent;
  border-radius: var(--pm-radius-md);
  background: none;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    background 0.15s ease,
    border-color 0.15s ease;
}

.transfer-album:hover:not(:disabled) {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.transfer-album--selected {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8)) !important;
}

.transfer-album:disabled {
  opacity: var(--pm-alpha-50);
  cursor: default;
}

.transfer-album__cover {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.transfer-album__cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.transfer-album__info {
  flex: 1 1 auto;
  min-width: 0;
}

.transfer-album__title {
  overflow: hidden;
  font-weight: 700;
  font-size: var(--pm-text-md);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.transfer-album__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin-top: 2px;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.transfer-album__visibility {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 7px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-2xs);
  font-weight: 700;
}

.transfer-album__visibility--public {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primary));
}

.transfer-album__visibility--followers {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.transfer-album__visibility--private {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.transfer-warning {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding: 10px 14px;
  border-radius: var(--pm-radius-sm);
  background: rgba(var(--v-theme-warning), var(--pm-alpha-12));
  font-size: var(--pm-text-sm);
  font-weight: 600;
}
</style>
