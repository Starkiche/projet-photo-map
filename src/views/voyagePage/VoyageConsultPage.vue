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
        <VoyageConsultActionBar :voyage-info="voyageInfo" :photos="photos">
          <!-- Mobile : bouton "Paramètres" centré au-dessus du résumé. Il ouvre le même menu que sur
               desktop (v-menu de la barre d'actions plus bas, rattaché via son `activator`). -->
          <template v-if="mobile && showSettingsMenu" #before-resume>
            <v-btn id="album-settings-btn" variant="text" :prepend-icon="mdiCog" text="Paramètres" />
          </template>
        </VoyageConsultActionBar>

        <!-- Bandeau d'actions cohérent (like/commentaires, compte de photos, réglages, tabs) —
             remplace l'ancien empilement de v-row indépendants, qui donnait plusieurs bandes
             déconnectées les unes des autres plutôt qu'un seul bloc lisible. -->
        <div v-if="voyageInfo" class="voyage-toolbar">
          <div class="voyage-toolbar-main">
            <div class="d-flex align-center ga-1">
              <LikeButton target-type="voyage" :target-id="voyageInfo.id" />
              <v-btn variant="text" @click="showComments = !showComments">
                <v-icon :icon="mdiCommentOutline" size="20" class="mr-1" />
                <BaseTypography :variant="ITypographyVariant.body2" :text="`Commentaires (${commentsCount})`" />
              </v-btn>
            </div>

            <BaseTypography
              v-if="!isReordering"
              :text="photoCountLabel"
              :variant="ITypographyVariant.body2"
              class="voyage-toolbar-count"
            />

            <!-- Regroupées dans un seul bouton "Paramètres" à dropdown, mobile comme desktop —
                 la rangée complète de boutons (libellés longs) ne tenait pas sur mobile, et le
                 regroupement a ensuite été gardé aussi sur desktop pour la cohérence. Sur mobile,
                 le bouton est au-dessus du résumé (#album-settings-btn, cf. VoyageConsultActionBar
                 plus haut) : le menu s'y rattache par sélecteur au lieu de son propre activateur. -->
            <v-menu
              v-if="showSettingsMenu"
              :activator="mobile ? '#album-settings-btn' : undefined"
              :location="mobile ? 'bottom center' : 'bottom end'"
            >
              <template v-if="!mobile" #activator="{ props: menuProps }">
                <v-btn v-bind="menuProps" variant="text" :prepend-icon="mdiCog" text="Paramètres" />
              </template>
              <v-list min-width="260" density="comfortable">
                <v-list-item v-if="canEditAlbum" :prepend-icon="mdiPencil" @click="editVoyage()">
                  <v-list-item-title>Modifier les informations de l'album</v-list-item-title>
                </v-list-item>
                <v-list-item v-if="canEditAlbum" :prepend-icon="mdiPlus" @click="addPhotos()">
                  <v-list-item-title>Ajouter des photos</v-list-item-title>
                </v-list-item>
                <v-list-item v-if="canEditAlbum && photos.length > 1" :prepend-icon="mdiDrag" @click="startReorder()">
                  <v-list-item-title>Réorganiser les photos</v-list-item-title>
                </v-list-item>
                <v-list-item v-if="canEditAlbum" :prepend-icon="mdiNoteTextOutline" @click="openNotesModal()">
                  <v-list-item-title>{{ hasNotes ? 'Modifier les notes' : 'Ajouter des notes' }}</v-list-item-title>
                </v-list-item>
                <v-divider v-if="canEditAlbum && canDeleteFromAlbum" />
                <v-list-item v-if="canDeleteFromAlbum && hasNotes" base-color="error" :prepend-icon="mdiNoteRemoveOutline" @click="openDeleteNotesModal()">
                  <v-list-item-title>Supprimer les notes</v-list-item-title>
                </v-list-item>
                <v-list-item v-if="canDeleteFromAlbum" base-color="error" :prepend-icon="mdiTrashCanOutline" @click="openDeleteVoyageModal()">
                  <v-list-item-title>Supprimer l'album</v-list-item-title>
                </v-list-item>
              </v-list>
            </v-menu>
          </div>

          <CommentThread
            v-if="showComments"
            target-type="voyage"
            :target-id="voyageInfo.id"
            :is-target-owner="isOwnAlbum"
            class="voyage-toolbar-comments"
            @count-change="commentsCount = $event"
          />

          <div v-if="isReordering" class="voyage-toolbar-reorder">
            <BaseTypography
              text="Glissez-déposez les photos pour changer leur ordre d'affichage."
              :variant="ITypographyVariant.body2"
              class="text-medium-emphasis"
            />
            <div class="d-flex ga-2">
              <BaseBtnPrimary text="Annuler" variant="outlined" :disabled="isSavingOrder" @click="cancelReorder()" />
              <BaseBtnPrimary
                text="Valider l'ordre"
                :prepend-icon="mdiCheck"
                :loading="isSavingOrder"
                @click="saveReorder()"
              />
            </div>
          </div>

          <!-- Barre de tabs (visible uniquement si le voyage a des notes). Desktop seulement : sur
               mobile, sélecteur flottant au-dessus du bottom nav (.album-tabs-dock, plus bas). -->
          <v-btn-toggle
            v-if="hasNotes && !isReordering && !mobile"
            v-model="activeTab"
            mandatory
            color="primary"
            class="w-100 tabs-bar"
          >
            <v-btn value="photos" class="flex-grow-1" height="44">
              <v-icon :icon="mdiImageMultipleOutline" class="mr-2" />
              <BaseTypography
                text="Toutes les photos"
                class="font-weight-semiBold"
                :text-color="activeTab === 'photos' ? 'white' : 'black800'"
                :variant="ITypographyVariant.body2"
              />
            </v-btn>
            <v-btn value="notes" class="flex-grow-1" height="44">
              <v-icon :icon="mdiNoteTextOutline" class="mr-2" />
              <BaseTypography
                text="Notes de voyage"
                class="font-weight-semiBold"
                :text-color="activeTab === 'notes' ? 'white' : 'black800'"
                :variant="ITypographyVariant.body2"
              />
            </v-btn>
          </v-btn-toggle>
        </div>

        <!-- Vue "Toutes les photos" -->
        <template v-if="activeTab === 'photos'">
          <!-- Mode réorganisation : grille uniforme drag & drop, identique mobile/desktop (le
               masonry normal n'est pas praticable pour du glisser-déposer entre colonnes de
               hauteurs inégales). -->
          <draggable
            v-if="isReordering"
            v-model="reorderedPhotos"
            item-key="id"
            class="mobile-photo-grid"
            :style="{ gridTemplateColumns: `repeat(${reorderColumns}, 1fr)`, gap: '4px' }"
            :animation="200"
            ghost-class="reorder-ghost"
            drag-class="reorder-dragging"
          >
            <template #item="{ element: photo }">
              <div class="mobile-photo-item reorder-item">
                <v-img :src="photo.url || photo.full" :alt="photo.title" cover :aspect-ratio="1" />
                <div class="reorder-drag-handle">
                  <v-icon :icon="mdiDrag" color="white" size="18" />
                </div>
              </div>
            </template>
          </draggable>

          <!-- Grille mobile style galerie téléphone -->
          <div
            v-else-if="smAndDown"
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
            </div>
          </div>

          <!-- Masonry desktop -->
          <div v-else class="masonry-container">
            <div v-for="(col, colIndex) in masonryColumns" :key="colIndex" class="masonry-col">
              <div v-for="photo in col" :key="photo.id" class="masonry-item position-relative">
                <div class="masonry-photo-frame" :style="{ maxWidth: getPhotoDisplayWidth(photo) + 'px', margin: '0 auto' }">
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
              </div>
            </div>
          </div>
        </template>

        <!-- Vue "Notes de voyage" -->
        <template v-else-if="activeTab === 'notes' && voyageInfo">
          <VoyageNotes
            :photos="photos"
            :voyage-info="voyageInfo"
            :all-adresses="allAdresses"
            :is-own-profile="isOwnAlbum"
            @open-photo="openPhotoFromNotes"
          />
        </template>
        <!-- Place réservée sous le contenu pour que le sélecteur flottant ne masque pas la fin. -->
        <div v-if="showMobileTabsDock" class="album-tabs-dock-spacer" />
      </div>
    </v-container>
    <!-- Mobile : onglets Photos / Notes en barre fixe juste au-dessus du bottom nav (et de la barre
         d'onglets du profil, AppProfileMobileTabs.vue, quand elle est affichée) — même design
         qu'elle (v-tabs compacts, fond surface, trait en haut). -->
    <v-tabs
      v-if="showMobileTabsDock"
      v-model="activeTab"
      grow
      density="compact"
      color="primary"
      hide-slider
      class="album-mobile-tabs"
      :height="ALBUM_MOBILE_TABS_HEIGHT"
      :style="{ bottom: mobileTabsDockBottom }"
    >
      <v-tab value="photos">
        <v-icon :icon="mdiImageMultipleOutline" size="16" class="mr-1" />
        Photos
      </v-tab>
      <v-tab value="notes">
        <v-icon :icon="mdiNoteTextOutline" size="16" class="mr-1" />
        Notes
      </v-tab>
    </v-tabs>
    <ScrollToTopButton :mobile-extra-offset="showMobileTabsDock ? ALBUM_MOBILE_TABS_HEIGHT : 0" />
    <HelpButton v-if="isOwnAlbum" page-key="album" />
  </div>
</template>

<script setup lang="ts">
import {
  mdiPlus,
  mdiImageMultipleOutline,
  mdiNoteTextOutline,
  mdiNoteRemoveOutline,
  mdiCommentOutline,
  mdiDrag,
  mdiCheck,
  mdiCog,
  mdiPencil
} from '@mdi/js'
import draggable from 'vuedraggable'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import CommentThread from '@/components/app/social/CommentThread.vue'
import LikeButton from '@/components/app/social/LikeButton.vue'
import HelpButton from '@/components/app/HelpButton.vue'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import { getPhotoDisplayWidth } from '@/helpers/Photo.helper'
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
import { setProfileSidebarFallbackUsername } from '@/composables/utils/useProfileSidebarUsername'
import ModalOpenPhoto from '../mainPicturesPage/components/ModalOpenPhoto.vue'
import VoyageConsultActionBar from './components/VoyageConsultActionBar.vue'
import VoyageNotes from './components/VoyageNotes.vue'
import ModalVoyageNotes from './components/ModalVoyageNotes.vue'
import { loadAddresses } from '@/services/adressesService'
import type { IAdresse } from '../adressesPage/interfaces/IAdresse'
import { useConsultVoyage } from '@/composables/voyages/useConsultVoyage'
import type { IVoyage } from '../voyagesPage/interfaces/IVoyage'
import ModalDeleteVoyage from '../voyagesPage/components/ModalDeleteVoyage.vue'
import ModalDeleteNotes from './components/ModalDeleteNotes.vue'
import ModalAddPhotos from './components/ModalAddPhotos.vue'
import ModalEditVoyage from './components/ModalEditVoyage.vue'
import { useAuthStore } from '@/stores/authStore'
import { useMobileProfileTabsOffset } from '@/composables/utils/useProfileNavItems'
import { useComments } from '@/composables/social/useComments'
import { reorderVoyagePhotosEndpoint } from '@/services/voyageService'
import useToast from '@/composables/utils/useToast'

const route = useRoute()
const { smAndDown, mdAndDown, mobile } = useDisplay()
const mobileProfileTabsOffset = useMobileProfileTabsOffset()
// Hauteur des onglets Photos / Notes (mobile) : plus compacts que la barre du profil (48px).
const ALBUM_MOBILE_TABS_HEIGHT = 36
const { mobileColumns, onGridTouchStart, onGridTouchMove } = usePhotoGrid()
const authStore = useAuthStore()

// Écart vertical réel entre deux photos d'une même colonne (masonry desktop, cf. .masonry-item) —
// pris en compte dans l'estimation de hauteur de colonne ci-dessous, sinon l'algorithme sous-estime
// légèrement chaque colonne et déséquilibre la répartition sur un album avec beaucoup de photos.
const MASONRY_GAP = 20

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
const showMobileTabsDock = computed(() => mobile.value && hasNotes.value && !isReordering.value)
// Juste au-dessus du bottom nav (56px) et de AppProfileMobileTabs.vue quand elle est affichée
// (album de quelqu'un d'autre) — les deux n'existent que connecté ; sinon, collée au bas de l'écran.
const mobileTabsDockBottom = computed(() => (authStore.isAuthenticated ? `${56 + mobileProfileTabsOffset.value}px` : '0px'))
// Détermine si le visiteur consulte son propre album — permet, par exemple, de supprimer les
// commentaires d'autrui sur ses propres albums (cf. CommentThread.vue, prop isTargetOwner).
const isOwnAlbum = computed(
  () => !!voyageInfo.value?.ownerUsername && voyageInfo.value.ownerUsername === authStore.currentUsername
)
// Ajouter des photos, réorganiser, ajouter/modifier des notes : réservé au seul propriétaire — même
// un admin ne doit pas pouvoir créer ou modifier du contenu à la place d'un autre utilisateur
// (cf. isOwner côté backend). Pas juste "être connecté" non plus : un visiteur authentifié ne doit
// pas voir ces actions sur l'album d'un autre utilisateur.
const canEditAlbum = computed(() => isOwnAlbum.value)
// Supprimer les notes / l'album reste une action de modération : propriétaire OU admin, cohérent
// avec canMutate() côté backend pour ces deux actions précises.
const canDeleteFromAlbum = computed(() => isOwnAlbum.value || authStore.isAdmin)

const columnCount = computed(() => {
  if (smAndDown.value) {
    return 1
  }
  if (mdAndDown.value) {
    return 2
  }
  return 3
})

// Hauteur affichée estimée d'une photo (largeur fixe par orientation, cf. getPhotoDisplayWidth,
// mise à l'échelle selon son ratio EXIF réel) — sert uniquement à équilibrer les colonnes
// ci-dessous, pas à contraindre l'affichage réel (le v-img garde son ratio naturel via `cover`).
// Repli sur un carré si les dimensions EXIF sont absentes (anciennes photos, cf. schema.sql).
const estimatePhotoHeight = (photo: IPhoto): number => {
  const width = getPhotoDisplayWidth(photo)
  if (!photo.largeurPX || !photo.longueurPX) return width
  return width * (photo.longueurPX / photo.largeurPX)
}

// Répartition "plus courte colonne d'abord" (glouton) plutôt que round-robin : l'ancien
// `i % columnCount` ignorait complètement la hauteur de chaque photo, une colonne pouvait donc
// finir bien plus longue que les autres (ex: plusieurs verticales à la suite dans la même
// colonne). Même principe qu'un layout Pinterest classique.
const masonryColumns = computed(() => {
  const cols: IPhoto[][] = Array.from({ length: columnCount.value }, () => [])
  const colHeights: number[] = Array.from({ length: columnCount.value }, () => 0)
  photos.value.forEach((photo) => {
    const shortestIndex = colHeights.indexOf(Math.min(...colHeights))
    cols[shortestIndex]!.push(photo)
    colHeights[shortestIndex]! += estimatePhotoHeight(photo) + MASONRY_GAP
  })
  return cols
})

const { getVoyagePhotos, getVoyageBannerInfos } = useConsultVoyage()
const toast = useToast()

// Mode réorganisation des photos (glisser-déposer) — grille uniforme dédiée (voir template),
// `reorderedPhotos` est une copie de travail : `photos` (et donc l'affichage masonry normal) n'est
// mis à jour qu'après confirmation par l'utilisateur, jamais pendant le glisser-déposer lui-même.
const isReordering = ref(false)
const showSettingsMenu = computed(() => (canEditAlbum.value || canDeleteFromAlbum.value) && !isReordering.value)
const reorderedPhotos = ref<IPhoto[]>([])
const isSavingOrder = ref(false)
const reorderColumns = computed(() => {
  if (smAndDown.value) return mobileColumns.value
  if (mdAndDown.value) return 4
  return 6
})

const startReorder = () => {
  activeTab.value = 'photos'
  reorderedPhotos.value = [...photos.value]
  isReordering.value = true
}

const cancelReorder = () => {
  isReordering.value = false
  reorderedPhotos.value = []
}

const saveReorder = async () => {
  isSavingOrder.value = true
  try {
    await reorderVoyagePhotosEndpoint(
      folder.value,
      reorderedPhotos.value.map((p) => p.id)
    )
    photos.value = reorderedPhotos.value
    isReordering.value = false
    reorderedPhotos.value = []
    toast.displaySuccess({ message: 'Nouvel ordre des photos enregistré.', hideCloseButton: true })
  } catch (err) {
    toast.displayError({ message: err instanceof Error ? err.message : "Erreur lors de l'enregistrement de l'ordre" })
  } finally {
    isSavingOrder.value = false
  }
}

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

// Modifier les infos de l'album (titre, résumé, pays, dates, tags...) — regroupé dans le menu
// "Paramètres" comme les autres actions de gestion, plutôt qu'un bouton dédié sous la couverture
// (VoyageConsultActionBar.vue, qui ne possède pas `voyageInfo` et ne peut donc pas le mettre à
// jour lui-même après modification).
const editVoyage = () => {
  if (!voyageInfo.value) return
  modalStore.open({
    component: ModalEditVoyage,
    componentProps: {
      voyage: voyageInfo,
      onModified: (updated: IVoyage) => {
        voyageInfo.value = updated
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
    // Cette route (/album/:folder) ne porte pas de paramètre `:username` — AppProfileSidebar.vue/
    // AppProfileMobileTabs.vue (affichées ici, cf. meta.showProfileSidebar) ont besoin de connaître
    // le propriétaire par un autre biais pour savoir vers quel profil pointer leurs liens.
    setProfileSidebarFallbackUsername(voyageInfo.value.ownerUsername ?? '')
    photos.value = await getVoyagePhotos(folderValue)
    startLoader(photos.value.length)
    // Compte affiché sur le bouton "Commentaires" avant même de déplier le fil (qui n'est monté,
    // et ne recharge donc ses propres commentaires, qu'une fois showComments passé à true).
    listComments('voyage', voyageInfo.value.id).then((comments) => {
      commentsCount.value = comments.length
    })
  } catch {
    // N'importe quel échec de chargement (album privé, inexistant, erreur réseau...) doit
    // afficher l'écran d'erreur dédié — un filtre trop étroit sur le message d'erreur laissait
    // passer certains cas (ex. album privé/inexistant : voir services/voyageService.ts) sans
    // jamais positionner errorMessage, avec `voyageInfo`/`photos` restés à leurs valeurs par
    // défaut affichées comme si l'album existait réellement.
    loaderStore.hide()
    errorMessage.value = "Cet album n'existe pas ou n'a pas pu être récupéré"
  }
}

const openPhoto = (photo: IPhoto) => {
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: {
      photos: photos.value,
      title: photo.title,
      isOwnContent: isOwnAlbum.value
    }
  })
}

const openPhotoAtIndex = (index: number) => {
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: {
      photos: photos.value,
      startIndex: index,
      isOwnContent: isOwnAlbum.value
    }
  })
}

const openPhotoFromNotes = (dayPhotos: IPhoto[], startIndex: number) => {
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: {
      photos: dayPhotos,
      startIndex,
      isOwnContent: isOwnAlbum.value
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
  const {
    folder: targetFolder,
    openPhotoDbId,
    showComments: shouldShowComments
  } = payload as {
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

// Une photo peut désormais être supprimée uniquement depuis le modal d'ouverture (PhotoInfo.vue) —
// ce modal n'a pas accès à `photos`, on répercute donc la suppression via l'event bus.
const onPhotoDeleted = (payload: unknown) => {
  const { folder: targetFolder, photoId } = payload as { folder: string; photoId: number }
  if (targetFolder !== folder.value) return
  photos.value = photos.value.filter((p) => p.id !== photoId)
}

bus.on(EventBusName.PHOTO_DELETED, onPhotoDeleted)
onUnmounted(() => bus.off(EventBusName.PHOTO_DELETED, onPhotoDeleted))

// Même contrainte que onPhotoDeleted ci-dessus (PhotoInfo.vue n'a pas accès à `photos`/`voyageInfo`)
// — répercute la mise à jour d'une photo, en particulier le changement de photo de couverture
// (`isMain`), qui devait auparavant attendre un rechargement complet de la page pour apparaître
// sur la carte d'album en haut (VoyageConsultActionBar → VoyageCard, alimentée par `voyageInfo.picture`).
const onPhotoUpdated = (payload: unknown) => {
  const { folder: targetFolder, photo: updatedPhoto } = payload as { folder: string; photo: IPhoto }
  if (targetFolder !== folder.value) return
  photos.value = photos.value.map((p) => (p.id === updatedPhoto.id ? { ...p, ...updatedPhoto } : p))
  if (updatedPhoto.isMain && voyageInfo.value) {
    voyageInfo.value = { ...voyageInfo.value, picture: updatedPhoto.url || updatedPhoto.full }
    photos.value = photos.value.map((p) => (p.id === updatedPhoto.id ? p : { ...p, isMain: false }))
  }
}

bus.on(EventBusName.PHOTO_UPDATED, onPhotoUpdated)
onUnmounted(() => bus.off(EventBusName.PHOTO_UPDATED, onPhotoUpdated))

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
  setProfileSidebarFallbackUsername('')
})

watch(folder, async (newFolder) => {
  await loadVoyageData(newFolder)
})
</script>

<style>
/* Onglets Photos / Notes (mobile) : copie du style de AppProfileMobileTabs.vue, `bottom` posé en
   inline style (au-dessus du bottom nav et, le cas échéant, de la barre d'onglets du profil). */
.album-mobile-tabs {
  position: fixed;
  left: 0;
  right: 0;
  z-index: 1000;
  background: rgb(var(--v-theme-surface));
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.album-mobile-tabs .v-tab {
  min-width: 0;
  flex: 1 1 0;
  padding: 0 4px;
  font-size: 0.75rem;
  letter-spacing: 0.02em;
}

/* Place réservée sous le contenu pour que la barre fixe ne masque pas la fin de la page. */
.album-tabs-dock-spacer {
  height: 44px;
}

.v-card-title {
  width: 100%;
  text-align: center;
  justify-content: center;
  padding: 0.5rem 0;
}

.mobile-photo-grid {
  display: grid;
  margin: 20px -20px 0;
}

.mobile-photo-item {
  position: relative;
  overflow: hidden;
  cursor: pointer;
}

.reorder-item {
  cursor: grab;
  border-radius: 4px;
}

.reorder-item:active {
  cursor: grabbing;
}

.reorder-drag-handle {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 1;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.reorder-ghost {
  opacity: 0.3;
}

.reorder-dragging {
  opacity: 0.9;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
}

.masonry-container {
  display: flex;
  gap: 20px;
  padding: 0 20px;
  margin-top: 20px;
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

/* Coins arrondis + ombre discrète au repos, accentuée + léger soulèvement au survol — les
   vignettes n'avaient jusque-là aucun chrome (bord net, aucun retour visuel au survol). */
.masonry-photo-frame {
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.masonry-photo-frame:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.18);
}

/* Bandeau d'actions "carte élevée" — même langage que .voyage-header-card
   (VoyageConsultActionBar.vue) : ombre douce + coins généreux plutôt qu'une bordure fine, pour
   remplacer l'ancien empilement de v-row indépendants (like/commentaires, réglages, compte de
   photos, tabs) qui donnait plusieurs bandes déconnectées les unes des autres. */
.voyage-toolbar {
  margin-top: 20px;
  background: rgb(var(--v-theme-surface));
  border-radius: 20px;
  border: 1px solid rgba(var(--v-border-color), 0.08);
  box-shadow: 0 4px 28px rgba(0, 0, 0, 0.08);
  padding: 12px 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.voyage-toolbar-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.voyage-toolbar-count {
  color: rgba(var(--v-theme-on-surface), 0.6);
  font-weight: 600;
}

.voyage-toolbar-comments {
  border-top: 1px solid rgba(var(--v-border-color), 0.1);
  padding-top: 12px;
}

.voyage-toolbar-reorder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
}

/* Bordure épaisse conservée (accent volontaire déjà en place), coins arrondis en plus pour rester
   cohérent avec le reste de la carte plutôt que des angles droits tranchés. */
.tabs-bar {
  border: 3px solid rgb(var(--v-theme-primary)) !important;
  border-radius: 12px !important;
  overflow: hidden;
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
