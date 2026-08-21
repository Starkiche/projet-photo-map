<template>
  <div class="px-5 d-flex flex-column" style="min-height: calc(100vh - 64px)" ref="mainContainer">
    <v-container fluid class="pa-0 mb-5">
      <div v-if="errorMessage" class="d-flex flex-column align-center justify-center my-12">
        <div class="d-flex flex-row align-center justify-center mb-3">
          <v-icon :icon="mdiAlertCircleOutline" color="red500" size="large" />
          <BaseTypography
            class="mx-3 text-red500 font-weight-bold"
            :text="errorMessage"
            :variant="ITypographyVariant.h2"
          />
        </div>

        <BaseBtnPrimary
          :prepend-icon="mdiKeyboardReturn"
          text="Retourner à la liste des albums"
          @click="goToVoyagesList()"
        />
      </div>
      <div v-else>
        <v-row>
          <v-col class="pa-3 justify-center align-center">
            <VoyageConsultActionBar :voyage-info="voyageInfo" :photos="photos" @voyage-modified="voyageInfo = $event" />
          </v-col>
        </v-row>

        <v-row v-if="voyageInfo">
          <v-col class="d-flex align-center ga-2">
            <LikeButton target-type="voyage" :target-id="voyageInfo.id" />
            <v-btn variant="text" @click="showComments = !showComments">
              <v-icon :icon="mdiCommentOutline" size="20" class="mr-1" />
              <BaseTypography :variant="ITypographyVariant.body2" :text="`Commentaires (${commentsCount})`" />
            </v-btn>
          </v-col>
        </v-row>
        <v-row v-if="voyageInfo && showComments">
          <v-col>
            <CommentThread
              target-type="voyage"
              :target-id="voyageInfo.id"
              :is-target-owner="isOwnAlbum"
              @count-change="commentsCount = $event"
            />
          </v-col>
        </v-row>

        <v-row v-if="isAuthenticated">
          <v-col class="d-flex justify-center gap-3 flex-wrap">
            <BaseBtnPrimary :prepend-icon="mdiPlus" text="Ajouter des photos" @click="addPhotos()" />
            <BaseBtnPrimary
              :prepend-icon="mdiNoteTextOutline"
              :text="hasNotes ? 'Modifier les notes' : 'Ajouter des notes'"
              @click="openNotesModal()"
              class="mx-3"
            />
            <BaseBtnPrimary
              v-if="hasNotes"
              :prepend-icon="mdiNoteRemoveOutline"
              text="Supprimer les notes"
              variant="outlined"
              color="error"
              @click="openDeleteNotesModal()"
            />
            <BaseBtnPrimary
              :prepend-icon="mdiTrashCanOutline"
              text="Supprimer l'album"
              variant="outlined"
              color="error"
              class="ml-3"
              @click="openDeleteVoyageModal()"
            />
          </v-col>
        </v-row>
        <v-row v-if="voyageInfo">
          <v-col class="d-flex justify-center pt-0">
            <BaseTypography
              :text="`— ${photoCountLabel} —`"
              :variant="ITypographyVariant.h5"
              class="font-weight-bold text-primary"
            />
          </v-col>
        </v-row>
        <!-- Barre de tabs (visible uniquement si le voyage a des notes) -->
        <v-row v-if="hasNotes" class="pb-5">
          <v-col class="pa-0">
            <v-btn-toggle v-model="activeTab" mandatory color="primary" class="w-100 tabs-bar" rounded="0">
              <v-btn value="photos" class="flex-grow-1" height="48">
                <v-icon :icon="mdiImageMultipleOutline" class="mr-2" />
                <BaseTypography
                  text="TOUTES LES PHOTOS"
                  class="font-weight-semiBold"
                  :text-color="activeTab === 'photos' ? 'white' : 'black800'"
                  :variant="ITypographyVariant.body2"
                />
              </v-btn>
              <v-btn value="notes" class="flex-grow-1" height="48">
                <v-icon :icon="mdiNoteTextOutline" class="mr-2" />
                <BaseTypography
                  text="NOTES DE VOYAGE"
                  class="font-weight-semiBold"
                  :text-color="activeTab === 'notes' ? 'white' : 'black800'"
                  :variant="ITypographyVariant.body2"
                />
              </v-btn>
            </v-btn-toggle>
          </v-col>
        </v-row>

        <!-- Vue "Toutes les photos" -->
        <template v-if="activeTab === 'photos'">
          <!-- Grille mobile style galerie téléphone -->
          <div
            v-if="smAndDown"
            class="mobile-photo-grid"
            :style="{ gridTemplateColumns: `repeat(${mobileColumns}, 1fr)`, gap: mobileColumns === 1 ? '12px' : '2px' }"
            @touchstart.passive="onGridTouchStart"
            @touchmove.passive="onGridTouchMove"
          >
            <div
              v-for="(photo, index) in photos"
              :key="photo.id"
              class="mobile-photo-item"
              @click="openPhotoAtIndex(index)"
            >
              <v-img
                :src="photo.url || photo.full"
                :alt="photo.title"
                cover
                eager
                :aspect-ratio="1"
                @load="onImageSettled"
                @error="onImageSettled"
              />
              <template v-if="isAuthenticated && mobileColumns === 1">
                <v-icon
                  class="delete-photo-btn border"
                  color="primary"
                  @click.stop="deletePhoto(photo)"
                  style="position: absolute; top: 10px; right: 10px; z-index: 10"
                  :icon="mdiDelete"
                />
                <v-icon
                  class="edit-photo-btn mt-2 border"
                  color="primary"
                  @click.stop="editPhoto(photo)"
                  :icon="mdiPencil"
                  style="position: absolute; top: 50px; right: 10px; z-index: 10"
                />
              </template>
            </div>
          </div>

          <!-- Masonry desktop -->
          <div v-else class="masonry-container">
            <div v-for="(col, colIndex) in masonryColumns" :key="colIndex" class="masonry-col">
              <div v-for="photo in col" :key="photo.id" class="masonry-item position-relative">
                <div :style="{ maxWidth: getPhotoWidthFromSizeLevel(photo) + 'px', margin: '20px auto' }">
                  <v-img
                    class="cursor-pointer"
                    @click="openPhoto(photo)"
                    :src="photo.url || photo.full"
                    :alt="photo.title"
                    cover
                    eager
                    @load="onImageSettled"
                    @error="onImageSettled"
                  />
                </div>
                <div v-if="isAuthenticated">
                  <v-icon
                    class="delete-photo-btn border"
                    color="primary"
                    @click.stop="deletePhoto(photo)"
                    style="position: absolute; top: 10px; right: 10px; z-index: 10"
                    :icon="mdiDelete"
                  />
                  <v-icon
                    class="edit-photo-btn mt-2 border"
                    color="primary"
                    @click.stop="editPhoto(photo)"
                    :icon="mdiPencil"
                    style="position: absolute; top: 50px; right: 10px; z-index: 10"
                  />
                </div>
              </div>
            </div>
          </div>
        </template>

        <!-- Vue "Notes de voyage" -->
        <template v-else-if="activeTab === 'notes' && voyageInfo">
          <VoyageNotes :photos="photos" :voyage-info="voyageInfo" :all-adresses="allAdresses" @open-photo="openPhotoFromNotes" />
        </template>
      </div>
    </v-container>
    <ScrollToTopButton />
  </div>
</template>

<script setup lang="ts">
import {
  mdiDelete,
  mdiPencil,
  mdiPlus,
  mdiImageMultipleOutline,
  mdiNoteTextOutline,
  mdiNoteRemoveOutline,
  mdiCommentOutline
} from '@mdi/js'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import CommentThread from '@/components/app/social/CommentThread.vue'
import LikeButton from '@/components/app/social/LikeButton.vue'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import { getPhotoWidthFromSizeLevel } from '@/helpers/Photo.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IPhoto } from '@/interfaces/IPhoto'
import router from '@/router'
import useModalStore from '@/stores/modalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { mdiAlertCircleOutline, mdiKeyboardReturn, mdiTrashCanOutline } from '@mdi/js'
import { computed, onActivated, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'
import { usePhotoGrid } from '@/composables/utils/usePhotoGrid'
import ModalOpenPhoto from '../mainPicturesPage/components/ModalOpenPhoto.vue'
import VoyageConsultActionBar from './components/VoyageConsultActionBar.vue'
import VoyageNotes from './components/VoyageNotes.vue'
import ModalVoyageNotes from './components/ModalVoyageNotes.vue'
import { loadAddresses } from '@/services/adressesService'
import type { IAdresse } from '../adressesPage/interfaces/IAdresse'
import { useConsultVoyage } from '@/composables/voyages/useConsultVoyage'
import type { IVoyage } from '../voyagesPage/interfaces/IVoyage'
import ModalDeletePhoto from '../voyagesPage/components/ModalDeletePhoto.vue'
import ModalDeleteVoyage from '../voyagesPage/components/ModalDeleteVoyage.vue'
import ModalDeleteNotes from './components/ModalDeleteNotes.vue'
import ModalEditPhoto from '../voyagesPage/components/ModalEditPhoto.vue'
import ModalAddPhotos from './components/ModalAddPhotos.vue'
import { useAuthStore } from '@/stores/authStore'
import { useComments } from '@/composables/social/useComments'

const route = useRoute()
const { smAndDown, mdAndDown } = useDisplay()
const { mobileColumns, onGridTouchStart, onGridTouchMove } = usePhotoGrid()
const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)

const photos = ref<IPhoto[]>([])
const allAdresses = ref<IAdresse[]>([])
const mainContainer = ref<HTMLDivElement | null>(null)
const modalStore = useModalStore()
const loaderStore = useLoaderStore()
const errorMessage = ref<string>('')
const voyageInfo = ref<IVoyage>()
const activeTab = ref<'photos' | 'notes'>('photos')
const showComments = ref(false)
const commentsCount = ref(0)
const { list: listComments } = useComments()

const photoCountLabel = computed(() => `${photos.value.length} ${photos.value.length === 1 ? 'photo' : 'photos'}`)

const hasNotes = computed(() => voyageInfo.value?.notes !== undefined)
// Détermine si le visiteur consulte son propre album — permet, par exemple, de supprimer les
// commentaires d'autrui sur ses propres albums (cf. CommentThread.vue, prop isTargetOwner).
const isOwnAlbum = computed(
  () => !!voyageInfo.value?.ownerUsername && voyageInfo.value.ownerUsername === authStore.currentUsername
)

const columnCount = computed(() => {
  if (smAndDown.value) { return 1 }
  if (mdAndDown.value) { return 2 }
  return 3
})

const masonryColumns = computed(() => {
  const cols: IPhoto[][] = Array.from({ length: columnCount.value }, () => [])
  photos.value.forEach((photo, i) => {
    cols[i % columnCount.value]!.push(photo)
  })
  return cols
})

const { getVoyagePhotos, getVoyageBannerInfos } = useConsultVoyage()

const openDeleteNotesModal = () => {
  if (!voyageInfo.value) {
    return
  }
  modalStore.open({
    component: ModalDeleteNotes,
    componentProps: {
      voyageId: voyageInfo.value.id,
      onDeleted: () => {
        if (!voyageInfo.value) return
        const updated = { ...voyageInfo.value }
        delete updated.notes
        voyageInfo.value = updated
        activeTab.value = 'photos'
      }
    }
  })
}

const settledCount = ref(0)
let loaderTimeout: ReturnType<typeof setTimeout> | null = null

const onImageSettled = () => {
  settledCount.value++
  if (settledCount.value >= photos.value.length) {
    if (loaderTimeout) {
      clearTimeout(loaderTimeout)
    }
    loaderStore.hide()
  }
}

const startLoader = (count: number) => {
  settledCount.value = 0
  if (!count) {
    loaderStore.hide()
    return
  }
  loaderStore.show()
  loaderTimeout = setTimeout(() => loaderStore.hide(), 10_000)
}

// Suppression d'une photo
const deletePhoto = async (photo: IPhoto) => {
  modalStore.open({
    component: ModalDeletePhoto,
    componentProps: {
      photo: photo,
      folder: folder.value,
      onDeleted: (deleted: IPhoto) => {
        photos.value = photos.value.filter(p => p.id !== deleted.id)
      }
    }
  })
}

// Édition d'une photo
const editPhoto = (photo: IPhoto) => {
  modalStore.open({
    component: ModalEditPhoto,
    componentProps: {
      photo: photo,
      folder: folder.value,
      voyageVisibility: voyageInfo.value?.visibility,
      onPhotoUpdated: (updatedPhoto: IPhoto) => {
        const index = photos.value.findIndex((p) => p.id === updatedPhoto.id)
        if (index !== -1) {
          photos.value[index] = { ...updatedPhoto }
        }
        // La photo de couverture est exclusive à l'échelle de l'album (le backend désélectionne
        // déjà les autres photos en base) : on reflète ça ici, plus la miniature affichée en haut
        // sur la card de l'album (voyageInfo.picture), sans quoi seule la liste des photos se
        // mettait à jour — la card restait sur l'ancienne couverture jusqu'à un rechargement.
        if (updatedPhoto.isMain) {
          photos.value = photos.value.map((p) => (p.id === updatedPhoto.id ? p : { ...p, isMain: false }))
          if (voyageInfo.value) {
            voyageInfo.value = { ...voyageInfo.value, picture: updatedPhoto.url || updatedPhoto.full }
          }
        }
      }
    }
  })
}

// Ajout de photos
const addPhotos = () => {
  modalStore.open({
    component: ModalAddPhotos,
    componentProps: {
      voyageId: voyageInfo.value?.id,
      // Les limites (100 photos / 1 Go) portent sur l'album dans son ensemble : le modal a besoin
      // de connaître ce qui existe déjà pour calculer la marge restante.
      existingPhotosCount: photos.value.length,
      existingTotalSizeBytes: photos.value.reduce((sum, p) => sum + p.size, 0) * 1024 * 1024,
      onAdded: async () => {
        photos.value = await getVoyagePhotos(folder.value)
        startLoader(photos.value.length)
      }
    }
  })
}

// Ajout / modification des notes
const openNotesModal = () => {
  if (!voyageInfo.value) {
    return
  }
  modalStore.open({
    component: ModalVoyageNotes,
    componentProps: {
      voyage: voyageInfo.value,
      onSaved: (notes: string[], dayAdresses: Record<number, number[]>) => {
        if (voyageInfo.value) {
          voyageInfo.value = { ...voyageInfo.value, notes, dayAdresses }
        }
      }
    }
  })
}

const folder = computed(() => String(route.params.folder ?? ''))

const loadVoyageData = async (folderValue: string) => {
  if (!folderValue) {
    return
  }
  activeTab.value = 'photos'
  try {
    voyageInfo.value = await getVoyageBannerInfos(folderValue)
    photos.value = await getVoyagePhotos(folderValue)
    startLoader(photos.value.length)
    // Compte affiché sur le bouton "Commentaires" avant même de déplier le fil (qui n'est monté,
    // et ne recharge donc ses propres commentaires, qu'une fois showComments passé à true).
    listComments('voyage', voyageInfo.value.id).then((comments) => { commentsCount.value = comments.length })
  } catch (error) {
    loaderStore.hide()
    if (String(error).includes('not valid JSON')) {
      errorMessage.value = "Cet album n'existe pas ou n'a pas pu être récupéré"
    }
  }
}

const openPhoto = (photo: IPhoto) => {
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: {
      photos: photos.value,
      title: photo.title
    }
  })
}

const openPhotoAtIndex = (index: number) => {
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: {
      photos: photos.value,
      startIndex: index
    }
  })
}

const openPhotoFromNotes = (dayPhotos: IPhoto[], startIndex: number) => {
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: {
      photos: dayPhotos,
      startIndex
    }
  })
}

const goToVoyagesList = async () => {
  router.back()
}

const openDeleteVoyageModal = () => {
  if (!voyageInfo.value) {
    return
  }
  modalStore.open({
    component: ModalDeleteVoyage,
    componentProps: {
      voyageId: voyageInfo.value.id,
      voyageTitle: voyageInfo.value.title,
      onDeleted: () => goToVoyagesList()
    }
  })
}

const scrollToTop = () => {
  if (mainContainer.value) {
    mainContainer.value.scrollIntoView({ behavior: 'smooth', block: 'start' })
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

// Suite d'un clic sur une notification (like/commentaire) : ouvre directement la photo visée
// (le panneau latéral de ModalOpenPhoto affiche déjà les commentaires par défaut, cf. PhotoInfo.vue)
// ou déplie le fil de commentaires de l'album si la notif concernait l'album lui-même.
//
// Passé par l'event bus (NotificationRow.vue) plutôt que par un query param d'URL — deux essais
// précédents avaient chacun leur défaut : `router.replace` pour nettoyer l'URL après coup
// redéclenchait `router.beforeEach` (loader global affiché ~5s, rien ne le masquant) ; et même en
// évitant ça, un query param identique (reclic sur la même notif après avoir fermé la modale) ne
// "change" pas aux yeux de Vue, donc un watcher dessus ne se redéclenche pas. L'event bus n'a ni
// l'un ni l'autre problème : chaque émission est traitée indépendamment de sa précédente valeur,
// et ne touche jamais le routeur.
//
// `pendingDeepLink` retient la demande si elle arrive avant que `photos` soit peuplé (navigation
// fraîche depuis une autre page) ; `tryOpenPendingPhoto` est retentée après le chargement des
// photos dans ce cas, et immédiatement si on était déjà sur cette page (photos déjà en mémoire).
const pendingDeepLink = ref<{ openPhotoDbId?: string | number; showComments?: boolean } | null>(null)

const tryOpenPendingPhoto = () => {
  const pending = pendingDeepLink.value
  if (!pending) return
  if (pending.openPhotoDbId !== undefined) {
    const index = photos.value.findIndex((p) => String(p.dbId) === String(pending.openPhotoDbId))
    if (index === -1) return // photos pas encore chargées — retenté après loadVoyageData
    openPhotoAtIndex(index)
  }
  if (pending.showComments) {
    showComments.value = true
  }
  pendingDeepLink.value = null
}

const onNotificationDeepLink = (payload: unknown) => {
  const { folder: targetFolder, openPhotoDbId, showComments: shouldShowComments } = payload as {
    folder: string
    openPhotoDbId?: string | number
    showComments?: boolean
  }
  if (targetFolder !== folder.value) return
  pendingDeepLink.value = { openPhotoDbId, showComments: shouldShowComments }
  tryOpenPendingPhoto()
}

bus.on(EventBusName.NOTIFICATION_DEEP_LINK, onNotificationDeepLink)
onUnmounted(() => bus.off(EventBusName.NOTIFICATION_DEEP_LINK, onNotificationDeepLink))

onMounted(async () => {
  await loadVoyageData(folder.value)
  scrollToTop()
  allAdresses.value = await loadAddresses()
  tryOpenPendingPhoto()
})

onActivated(() => {
  loaderStore.hide()
})

onUnmounted(() => {
  if (loaderTimeout) {
    clearTimeout(loaderTimeout)
  }
})

watch(folder, async (newFolder) => {
  await loadVoyageData(newFolder)
})
</script>

<style>
.v-card-title {
  width: 100%;
  text-align: center;
  justify-content: center;
  padding: 0.5rem 0;
}

.mobile-photo-grid {
  display: grid;
  margin: 0 -20px;
}

.mobile-photo-item {
  position: relative;
  overflow: hidden;
  cursor: pointer;
}

.masonry-container {
  display: flex;
  gap: 20px;
  padding: 0 20px;
  align-items: flex-start;
}

.masonry-col {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.masonry-item {
  margin-bottom: 20px;
}

.tabs-bar {
  border: 3px solid rgb(var(--v-theme-primary)) !important;
}

.tabs-bar .v-btn {
  font-weight: 600;
  letter-spacing: 0.02em;
}

@media (max-width: 600px) {
  .tabs-bar {
    flex-direction: column !important;
    height: auto !important;
  }

  .tabs-bar .v-btn {
    width: 100% !important;
    height: 44px !important;
  }
}

</style>
