<template>
  <div
    class="px-5 d-flex flex-column"
    style="min-height: 100vh"
    ref="mainContainer"
  >
    <!-- Visiteur sans compte (lien partagé vers un album public) : remplace la barre de navigation. -->
    <VisitorBanner v-if="!authStore.isAuthenticated" />
    <v-container fluid class="pa-0 mb-5">
      <!-- Album supprimé, pas accessible, ou serveur injoignable. -->
      <AlbumNotFound
        v-if="errorMessage"
        :kind="!authStore.isAuthenticated ? 'visitor' : errorKind"
        @login="openVisitorLogin()"
        @retry="retryLoad()"
      />
      <!-- Chargement : couverture, titre et grille de photos en formes grises. -->
      <div v-else-if="isAlbumLoading" class="album-skeleton" :class="{ 'album-skeleton--mobile': mobile }">
        <SkeletonBlock :height="mobile ? '240px' : '300px'" radius="18px" />
        <div class="album-skeleton__lines">
          <SkeletonBlock width="38%" height="24px" />
          <SkeletonBlock width="22%" height="13px" />
        </div>
        <div class="album-skeleton__grid">
          <SkeletonBlock v-for="n in 12" :key="n" aspect-ratio="1" :radius="mobile ? '4px' : '12px'" />
        </div>
      </div>
      <div v-else>
        <VoyageConsultActionBar
          :voyage-info="voyageInfo"
          :photos="photos"
          :can-edit-cover="canEditAlbum"
          @open-photo="openPhotoFromMap"
        />

        <!-- Album partagé : membres (avatars) et accès à la gestion des membres. -->
        <button
          v-if="voyageInfo?.isShared && albumMembers"
          type="button"
          class="shared-strip"
          @click="openMembersModal()"
        >
          <span class="shared-strip__badge">
            <v-icon :icon="mdiAccountMultipleOutline" size="16" />
            Album partagé
          </span>
          <span class="shared-strip__avatars">
            <span
              v-for="user in visibleMembers"
              :key="user.username"
              class="shared-strip__avatar"
              :title="user.displayName || user.username"
            >
              <img v-if="user.avatarUrl" :src="user.avatarUrl" alt="" />
              <span v-else>{{ (user.displayName || user.username).charAt(0).toUpperCase() }}</span>
            </span>
          </span>
          <span class="shared-strip__count"
            >{{ acceptedMembers.length }} membre{{ acceptedMembers.length > 1 ? 's' : '' }}</span
          >
          <v-icon :icon="mdiChevronRight" size="18" class="ml-auto" />
        </button>

        <!-- Barre de commande unique (AlbumCommandBar.vue) : onglets Photos / Notes (PC), like et
             commentaires, Partager, action principale et menu ⋯ pour tout le reste. -->
        <AlbumCommandBar
          v-if="voyageInfo && !isReordering"
          v-model:tab="activeTab"
          :voyage-id="voyageInfo.id"
          :show-tabs="showNotesTab"
          :photo-count="photos.length"
          :show-interactions="hasInteractions"
          :comments-enabled="!interactions.commentsDisabled"
          :comments-count="commentsCount"
          :can-share="authStore.isAuthenticated"
          :primary-action="primaryAction"
          :menu-groups="menuGroups"
          :sheet-title="voyageInfo.title"
          @comments="showComments = true"
          @share="openShare()"
        />
        <AlbumCommentsPanel
          v-if="voyageInfo && hasInteractions && !interactions.commentsDisabled"
          v-model="showComments"
          :voyage-id="voyageInfo.id"
          :is-target-owner="isOwnAlbum"
          :count="commentsCount"
          @count-change="commentsCount = $event"
        />

        <!-- Mode réorganisation : consigne et validation, à la place de la barre de commande. -->
        <div v-if="voyageInfo && isReordering" class="voyage-toolbar">
          <div class="voyage-toolbar-reorder">
            <BaseTypography
              text="Glissez-déposez les photos pour changer leur ordre d'affichage."
              :variant="ITypographyVariant.body2"
              class="text-medium-emphasis"
            />
            <div class="d-flex ga-2">
              <PmBtn variant="outline" text="Annuler" :disabled="isSavingOrder" @click="cancelReorder()" />
              <PmBtn text="Valider l'ordre" :icon="mdiCheck" :loading="isSavingOrder" @click="saveReorder()" />
            </div>
          </div>
        </div>

        <!-- Vue "Toutes les photos" -->
        <template v-if="activeTab === 'photos'">
          <!-- Mode réorganisation : grille uniforme drag & drop, identique mobile/desktop (la
               grille justifiée normale, dont les rangées se recomposent à chaque déplacement, ne se prête pas
               au glisser-déposer). -->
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
                <v-img :src="photo.gridThumb || photo.url || photo.full" :alt="photo.title" cover :aspect-ratio="1" />
                <VideoBadge v-if="photo.type === 'video'" :duration="photo.duration" />
                <div class="reorder-drag-handle">
                  <v-icon :icon="mdiDrag" color="white" size="18" />
                </div>
              </div>
            </template>
          </draggable>

          <!-- Ses photos sans tag (typiquement juste après un ajout) : proposer les thèmes de l'album. -->
          <AlbumUntaggedBanner
            v-if="!isReordering && !selectionMode && untaggedOwnPhotos.length"
            :folder="folder"
            :photos="untaggedOwnPhotos"
            :album-themes="voyageInfo?.tags ?? []"
            @updated="applyTagsToGrid"
            @choose="openTagsModalFor(untaggedOwnPhotos, $event)"
          />

          <!-- En-tête de la grille : filtre par auteur (album partagé). Le tri est dans le menu ⋯ de
               la barre de commande. -->
          <div v-if="!isReordering && photoAuthors.length > 1" class="photos-head">
            <!-- Album partagé : filtre par auteur des photos. -->
            <div v-if="photoAuthors.length > 1" class="author-filter">
              <PmChip :active="!authorFilter" @click="authorFilter = null">Tous</PmChip>
              <PmChip
                v-for="author in photoAuthors"
                :key="author.username"
                :active="authorFilter === author.username"
                class="author-filter__chip"
                @click="authorFilter = authorFilter === author.username ? null : author.username"
              >
                <span class="author-filter__avatar">
                  <img v-if="author.avatarUrl" :src="author.avatarUrl" alt="" />
                  <span v-else>{{ (author.displayName || author.username).charAt(0).toUpperCase() }}</span>
                </span>
                {{ author.displayName || author.username }}
              </PmChip>
            </div>
          </div>

          <!-- Grille mobile style galerie téléphone -->
          <div
            v-if="!isReordering && smAndDown"
            ref="mobileGrid"
            class="mobile-photo-grid"
            :style="{ gridTemplateColumns: `repeat(${mobileColumns}, 1fr)`, gap: mobileColumns === 1 ? '12px' : '2px' }"
            @touchstart.passive="onGridTouchStart"
            @touchmove.passive="onGridTouchMove"
          >
            <!-- Appui long (propriétaire / admin) : mode sélection, puis appui simple pour cocher
                 les photos une par une (useLongPressSelect). -->
            <div
              v-for="(photo, index) in displayedPhotos"
              :key="photo.id"
              :data-select-index="index"
              class="mobile-photo-item"
              :class="{
                'mobile-photo-item--selecting': selectionMode,
                'mobile-photo-item--selected': selectedSet.has(photo.id)
              }"
              role="button"
              tabindex="0"
              :aria-label="photo.title || `Photo ${index + 1}`"
              :aria-pressed="selectionMode ? selectedSet.has(photo.id) : undefined"
              @contextmenu.prevent
              @click="onItemClick(photo, index)"
              @keydown.enter.prevent="onItemClick(photo, index)"
              @keydown.space.prevent="onItemClick(photo, index)"
            >
              <v-img
                :src="mobileSrcOf(photo)"
                :alt="photo.title"
                cover
                :eager="index < EAGER_PHOTO_COUNT"
                :options="LAZY_IMAGE_OPTIONS"
                :aspect-ratio="1"
                class="mobile-photo-item__img"
                @load="onImageSettled"
                @error="onImageSettled"
              />
              <VideoBadge v-if="photo.type === 'video'" :duration="photo.duration" />
              <!-- Photo restreinte (abonnés / privé) : pastille pour son auteur et le créateur de l'album -->
              <span v-if="restrictedBadge(photo)" class="photo-visibility-badge" :title="restrictedBadge(photo)!.label">
                <v-icon :icon="restrictedBadge(photo)!.icon" size="12" />
              </span>
              <!-- Album partagé : auteur de la photo. -->
              <span
                v-if="photo.addedBy && !selectionMode"
                class="photo-author"
                :title="photo.addedBy.displayName || photo.addedBy.username"
              >
                <img v-if="photo.addedBy.avatarUrl" :src="photo.addedBy.avatarUrl" alt="" />
                <span v-else>{{ (photo.addedBy.displayName || photo.addedBy.username).charAt(0).toUpperCase() }}</span>
              </span>
              <span v-if="selectionMode && isSelectable(photo)" class="mobile-photo-item__check">
                <v-icon v-if="selectedSet.has(photo.id)" :icon="mdiCheck" size="16" color="pmWhite" />
              </span>
            </div>
          </div>

          <!-- PC : grille justifiée (rangées de même hauteur qui remplissent toute la largeur, chaque
               photo à ses proportions ; calcul dans composables/photos/justifiedLayout.ts). -->
          <div v-else-if="!isReordering" ref="justifiedGrid" class="justified-grid">
            <div
              v-for="row in justifiedRows"
              :key="row.start"
              class="justified-row"
              :class="{ 'justified-row--partial': !row.filled }"
            >
              <!-- Case ronde au survol (propriétaire / admin) pour sélectionner, comme sur Google
                   Photos ; en mode sélection, un clic sur la photo la coche au lieu de l'ouvrir. -->
              <div
                v-for="item in row.items"
                :key="item.photo.id"
                class="justified-item"
                :class="{
                  'justified-item--selecting': selectionMode,
                  'justified-item--selected': selectedIds.includes(item.photo.id),
                  'justified-item--loaded': loadedPhotoIds.has(item.photo.id)
                }"
                :style="justifiedItemStyle(item.ratio, row)"
              >
                <img
                  class="justified-item__img cursor-pointer"
                  :src="justifiedPhotoSrc(item.photo, row.height)"
                  :alt="item.photo.title"
                  :loading="item.index < EAGER_PHOTO_COUNT ? 'eager' : 'lazy'"
                  decoding="async"
                  draggable="false"
                  role="button"
                  tabindex="0"
                  :aria-pressed="selectionMode ? selectedIds.includes(item.photo.id) : undefined"
                  @click="selectionMode ? isSelectable(item.photo) && toggleSelect(item.photo, $event) : openPhoto(item.photo)"
                  @keydown.enter.prevent="selectionMode ? isSelectable(item.photo) && toggleSelect(item.photo, $event) : openPhoto(item.photo)"
                  @keydown.space.prevent="selectionMode ? isSelectable(item.photo) && toggleSelect(item.photo, $event) : openPhoto(item.photo)"
                  @load="onJustifiedImageSettled(item.photo)"
                  @error="onJustifiedImageSettled(item.photo)"
                />
                <span class="justified-item__shade" />
                <span
                  v-if="photoHoverLabel(item.photo)"
                  class="justified-item__caption"
                  :class="{ 'justified-item__caption--with-author': item.photo.addedBy }"
                >
                  {{ photoHoverLabel(item.photo) }}
                </span>
                <span
                  v-if="item.photo.addedBy"
                  class="photo-author photo-author--desktop"
                  :title="item.photo.addedBy.displayName || item.photo.addedBy.username"
                >
                  <img v-if="item.photo.addedBy.avatarUrl" :src="item.photo.addedBy.avatarUrl" alt="" />
                  <span v-else>{{
                    (item.photo.addedBy.displayName || item.photo.addedBy.username).charAt(0).toUpperCase()
                  }}</span>
                </span>
                <button
                  v-if="canSelectPhotos && isSelectable(item.photo)"
                  type="button"
                  class="justified-check"
                  :aria-label="selectedIds.includes(item.photo.id) ? 'Désélectionner la photo' : 'Sélectionner la photo'"
                  @click.stop="toggleSelect(item.photo, $event)"
                >
                  <v-icon :icon="mdiCheck" size="16" color="pmWhite" />
                </button>
                <VideoBadge v-if="item.photo.type === 'video'" :duration="item.photo.duration" />
                <span
                  v-if="restrictedBadge(item.photo)"
                  class="photo-visibility-badge photo-visibility-badge--desktop"
                  :title="restrictedBadge(item.photo)!.label"
                >
                  <v-icon :icon="restrictedBadge(item.photo)!.icon" size="14" />
                </span>
              </div>
            </div>
          </div>
        </template>

        <!-- Vue "Notes" -->
        <template v-else-if="activeTab === 'notes' && voyageInfo">
          <VoyageNotes
            :photos="photos"
            :voyage-info="voyageInfo"
            :linked-adresses="linkedAdresses"
            :is-own-profile="isOwnAlbum"
            :album-members="albumMembers"
            @open-photo="openPhotoFromNotes"
            @notes-updated="onNotesUpdated"
          />
        </template>
        <!-- Place réservée sous le contenu pour que le sélecteur flottant ne masque pas la fin. -->
        <div v-if="showMobileTabsDock" class="album-tabs-dock-spacer" />
      </div>
    </v-container>
    <!-- Mobile : onglets Photos / Notes en barre fixe juste au-dessus du bottom nav (v-tabs compacts,
         fond surface, trait en haut). -->
    <v-tabs
      v-if="showMobileTabsDock"
      v-model="activeTab"
      grow
      density="compact"
      color="primaryText"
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
    <!-- Mode sélection (mobile et PC) : barre fixe en haut, fond primary et textes blancs pour
         qu'on la remarque tout de suite, nombre de photos choisies, tout sélectionner,
         supprimer (dès qu'au moins une photo est sélectionnée). -->
    <Transition name="selection-bar">
      <div v-if="selectionMode" class="selection-bar">
        <PmIconBtn :icon="mdiClose" label="Quitter la sélection" :size="mobile ? 'md' : 'lg'" tone="light" class="selection-bar__btn" @click="exitSelection()" />
        <!-- Nombre seul dans une pastille : tient sur une ligne quel que soit le nombre. -->
        <span
          class="selection-bar__count"
          :aria-label="`${selectedIds.length} photo${selectedIds.length > 1 ? 's' : ''} sélectionnée${selectedIds.length > 1 ? 's' : ''}`"
        >
          {{ selectedIds.length }}
        </span>
        <!-- Tout sélectionner, ou tout décocher quand tout est déjà coché : juste à droite du nombre. -->
        <PmIconBtn :icon="allSelected ? mdiCheckboxMultipleBlankOutline : mdiCheckboxMultipleMarkedOutline" :label="allSelected ? 'Tout désélectionner' : 'Tout sélectionner'" :size="mobile ? 'md' : 'lg'" tone="light" class="selection-bar__btn ml-1" @click="toggleSelectAll()" />
        <span class="flex-grow-1" />
        <!-- Déplacer / copier vers un autre album : ses propres photos uniquement (pas l'admin). -->
        <PmIconBtn :icon="mdiFolderMoveOutline" label="Déplacer ou copier les photos sélectionnées" :size="mobile ? 'md' : 'lg'" tone="light" class="selection-bar__btn" v-if="canContribute"
         
         
         
         
          :disabled="!selectedIds.length || !canTransferSelected"
          @click="openTransferSelected()" />
        <!-- Visibilité (public / abonnés / privé) : ses propres photos, ou toutes pour le créateur -->
        <PmIconBtn :icon="mdiEyeOutline" label="Changer la visibilité des photos sélectionnées" :size="mobile ? 'md' : 'lg'" tone="light" class="selection-bar__btn" v-if="canContribute && !voyageInfo?.isShared"
         
         
         
         
          :disabled="!selectedIds.length || !canChangeSelectedVisibility"
          @click="openVisibilitySelected()" />
        <!-- Tags : ses propres photos seulement (chacun tague les siennes, album partagé compris). -->
        <PmIconBtn :icon="mdiTagMultipleOutline" label="Ajouter ou retirer des tags sur les photos sélectionnées" :size="mobile ? 'md' : 'lg'" tone="light" class="selection-bar__btn" v-if="canContribute"
          :disabled="!selectedIds.length || !hasOwnSelected"
          @click="openTagsSelected()" />
        <!-- Date (photos reçues sans date) : mêmes droits que la visibilité, album partagé compris. -->
        <PmIconBtn :icon="mdiCalendarEditOutline" label="Changer la date des photos sélectionnées" :size="mobile ? 'md' : 'lg'" tone="light" class="selection-bar__btn" v-if="canContribute"
         
         
         
         
          :disabled="!selectedIds.length || !canChangeSelectedVisibility"
          @click="openDateSelected()" />
        <PmIconBtn :icon="mdiTrashCanOutline" label="Supprimer les photos sélectionnées" :size="mobile ? 'md' : 'lg'" tone="light" class="selection-bar__btn selection-bar__btn--danger" :disabled="!selectedIds.length"
          @click="openDeleteSelected()" />
      </div>
    </Transition>
    <!-- Invitation en attente (ouvert depuis la notification ou non) : réponse depuis l'album, bandeau
         fixé en bas — sur mobile juste au-dessus de la barre de navigation (et des onglets Photos /
         Notes), les boutons flottants remontent au-dessus (fabLayoutStore). -->
    <Transition name="shared-invite">
      <div
        v-if="isPendingInvite"
        class="shared-invite"
        :class="{ 'shared-invite--mobile': mobile }"
        :style="mobile ? { bottom: inviteBarBottom } : undefined"
      >
        <span class="shared-invite__avatar">
          <img v-if="albumMembers?.owner?.avatarUrl" :src="albumMembers.owner.avatarUrl" alt="" />
          <v-icon v-else :icon="mdiAccountMultiplePlusOutline" size="18" />
        </span>
        <span class="shared-invite__text">
          <strong>{{ albumMembers?.owner?.displayName || albumMembers?.owner?.username }}</strong>
          vous invite à ajouter vos photos à cet album.
        </span>
        <div class="shared-invite__actions">
          <PmBtn variant="outline" size="sm" text="Refuser" :disabled="isRespondingInvite" @click="respondInvite(false)" />
          <PmBtn size="sm" text="Accepter" :loading="isRespondingInvite" @click="respondInvite(true)" />
        </div>
      </div>
    </Transition>
    <ScrollToTopButton />
    <!-- Réglages de l'album (propriétaire, ou admin pour les suppressions) : bouton flottant
         au-dessus de ScrollToTopButton, actions en arc de cercle (remplace l'ancien bouton
         "Paramètres" à menu déroulant). -->
    <!-- Mobile : actions de l'album dans le bouton réglages flottant (PC : barre d'actions). -->
  </div>
</template>

<script setup lang="ts">
import PmChip from '@/components/ui-kit/form/PmChip.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { PLAN_LIMITS } from '@/constants/plans'
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import VideoBadge from '@/components/app/VideoBadge.vue'
import {
  mdiPlus,
  mdiImageMultipleOutline,
  mdiNoteTextOutline,
  mdiContentDuplicate,
  mdiAccountMultipleOutline,
  mdiAccountMultiplePlusOutline,
  mdiChevronRight,
  mdiNoteRemoveOutline,
  mdiDrag,
  mdiFolderMoveOutline,
  mdiCheck,
  mdiCheckboxMultipleBlankOutline,
  mdiCheckboxMultipleMarkedOutline,
  mdiClose,
  mdiPencil
} from '@mdi/js'
import draggable from 'vuedraggable'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import { computeJustifiedRows, justifiedPhotoSrc, photoRatio, targetRowHeight, type IJustifiedRow } from '@/composables/photos/justifiedLayout'
import { useLongPressSelect } from '@/composables/photos/useLongPressSelect'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IPhoto } from '@/interfaces/IPhoto'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import ModalDeletePhotos from './components/ModalDeletePhotos.vue'
import { useLoaderStore } from '@/stores/loaderStore'
import {
  mdiSortCalendarAscending,
  mdiTrayArrowDown,
  mdiSortCalendarDescending,
  mdiCalendarEditOutline,
  mdiEyeOutline,
  mdiTagMultipleOutline,
  mdiTrashCanOutline
} from '@mdi/js'
import { computed, onActivated, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'
import { usePhotoGrid } from '@/composables/utils/usePhotoGrid'
import { setProfileSidebarFallbackUsername } from '@/composables/utils/useProfileSidebarUsername'
import ModalOpenPhoto from '../mainPicturesPage/components/ModalOpenPhoto.vue'
import VoyageConsultActionBar from './components/VoyageConsultActionBar.vue'
import AuthModal from '@/components/app/AuthModal.vue'
import VisitorBanner from '@/components/app/VisitorBanner.vue'
import { useInteractionSettings } from '@/composables/social/useInteractionSettings'
import AlbumCommandBar, { type IAlbumMenuAction, type IAlbumMenuGroup } from './components/AlbumCommandBar.vue'
import AlbumCommentsPanel from './components/AlbumCommentsPanel.vue'
import ModalShareAlbum from './components/ModalShareAlbum.vue'
import ModalConfirmAlbumZip from './components/ModalConfirmAlbumZip.vue'
import VoyageNotes from './components/VoyageNotes.vue'
import { useUpdateVoyageNotes } from '@/composables/voyages/useUpdateVoyageNotes'
import ModalTransferPhotos from './components/ModalTransferPhotos.vue'
import ModalPhotoDate from './components/ModalPhotoDate.vue'
import ModalPhotoTagsBulk from './components/ModalPhotoTagsBulk.vue'
import AlbumUntaggedBanner from './components/AlbumUntaggedBanner.vue'
import type { IBulkTagsResult } from '@/services/photoTagsService'
import ModalPhotoVisibility from './components/ModalPhotoVisibility.vue'
import { photoVisibilityOption } from './constants/photoVisibility'
import type { PhotoVisibility } from '@/services/voyageService'
import ModalDuplicateVoyage from './components/ModalDuplicateVoyage.vue'
import ModalAlbumMembers from './components/ModalAlbumMembers.vue'
import { sharedAlbumErrorOf, sharedAlbumService, type AlbumMembers } from '@/services/sharedAlbumService'
import { useNotificationsStore } from '@/stores/notificationsStore'
import { loadAddresses } from '@/services/adressesService'
import type { IAdresse } from '../adressesPage/interfaces/IAdresse'
import { useConsultVoyage } from '@/composables/voyages/useConsultVoyage'
import type { IVoyage } from '../voyagesPage/interfaces/IVoyage'
import ModalDeleteVoyage from '../voyagesPage/components/ModalDeleteVoyage.vue'
import ModalDeleteNotes from './components/ModalDeleteNotes.vue'
import ModalAddPhotos from './components/ModalAddPhotos.vue'
import AlbumNotFound from './components/AlbumNotFound.vue'
import ModalPhoneUpload from './components/ModalPhoneUpload.vue'
import ModalEditVoyage from './components/ModalEditVoyage.vue'
import { useAuthStore } from '@/stores/authStore'
import { useFabLayoutStore } from '@/stores/fabLayoutStore'
import { useComments } from '@/composables/social/useComments'
import { reorderVoyagePhotosEndpoint, setVoyagePhotoSortEndpoint } from '@/services/voyageService'
import useToast from '@/composables/utils/useToast'
import { replaceCurrentPage, useBackToClose } from '@/composables/utils/modalHistory'

const route = useRoute()
const { mdAndDown, mobile } = useDisplay()
// Une seule largeur « mobile » (BREAKPOINTS, assets/styles/designTokens.ts).
const smAndDown = mobile
// Hauteur des onglets Photos / Notes (mobile) : plus compacts que la barre du profil (48px).
const ALBUM_MOBILE_TABS_HEIGHT = 36
const { mobileColumns, onGridTouchStart, onGridTouchMove } = usePhotoGrid()
// 3 colonnes : miniature carrée 400 px, 5 à 10 fois plus légère ; 1 ou 2 colonnes : trop petite pour
// un écran de téléphone, on garde la photo affichée.
const mobileSrcOf = (photo: IPhoto) => (mobileColumns.value >= 3 && photo.gridThumb) || photo.url || photo.full
const authStore = useAuthStore()
const notificationsStore = useNotificationsStore()

// Grille justifiée (PC) : écart entre deux photos, horizontal comme vertical (cf. .justified-grid),
// et nombre de premières photos chargées tout de suite (les suivantes au fil du défilement).
const JUSTIFIED_GAP = 8
const EAGER_PHOTO_COUNT = 24
// Téléphone : les suivantes sont chargées un peu avant d'arriver à l'écran.
const LAZY_IMAGE_OPTIONS = { rootMargin: '1200px 0px' }

const photos = ref<IPhoto[]>([])
const mainContainer = ref<HTMLDivElement | null>(null)
const modalStore = useModalStore()
const loaderStore = useLoaderStore()
const errorMessage = ref<string>('')
const errorKind = ref<'missing' | 'network'>('missing')
// « Réessayer » (serveur injoignable).
const retryLoad = () => {
  errorMessage.value = ''
  void loadVoyageData(folder.value)
}
const voyageInfo = ref<IVoyage>()
// Adresses liées aux jours des notes, les seules chargées (rechargées si les notes changent).
const linkedAdresses = ref<IAdresse[]>([])
const linkedAdresseIds = computed(() => [...new Set(Object.values(voyageInfo.value?.dayAdresses ?? {}).flat())].join(','))
watch(linkedAdresseIds, async (ids) => {
  if (!ids) {
    linkedAdresses.value = []
    return
  }
  const adresses = await loadAddresses(undefined, { ids: ids.split(',').map(Number) }).catch(() => [])
  if (ids === linkedAdresseIds.value) linkedAdresses.value = adresses
})
const activeTab = ref<'photos' | 'notes'>('photos')
const showComments = ref(false)
const commentsCount = ref(0)
const { list: listComments } = useComments()
// Likes / commentaires désactivés par le propriétaire (ModalEditVoyage.vue) : LikeButton et
// CommentThread se masquent d'eux-mêmes, le bouton "Commentaires" ci-dessus aussi.
const { settings: interactions } = useInteractionSettings(
  computed(() => 'voyage' as const),
  computed(() => voyageInfo.value?.id ?? 0)
)
// Like / commentaires dans la barre de commande : seulement si au moins l'un des deux est actif.
// Visiteur sans compte (lien de partage d'un album public) : ni likes ni commentaires, réservés aux membres.
const hasInteractions = computed(
  () => authStore.isAuthenticated && (!interactions.value.likesDisabled || !interactions.value.commentsDisabled)
)

const hasNotes = computed(() => voyageInfo.value?.notes !== undefined)
// Album partagé : l'onglet Notes est toujours là (chaque membre peut écrire les siennes).
const showNotesTab = computed(() => hasNotes.value || !!voyageInfo.value?.isShared)
const showMobileTabsDock = computed(() => mobile.value && showNotesTab.value && !isReordering.value)
// Juste au-dessus du bottom nav (56px), qui n'existe que connecté ; sinon, collée au bas de l'écran.
const mobileTabsDockBottom = computed(() => (authStore.isAuthenticated ? '56px' : '0px'))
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

// ─── Album partagé ───────────────────────────────────────────────────────────────────────────
const albumMembers = ref<AlbumMembers | null>(null)
const isMember = computed(() => albumMembers.value?.myStatus === 'accepted')
const isPendingInvite = computed(() => albumMembers.value?.myStatus === 'pending')
// Créateur ou membre : ajoute ses photos, écrit sa note, gère ses photos.
const canContribute = computed(() => isOwnAlbum.value || isMember.value)
const acceptedMembers = computed(() => [
  ...(albumMembers.value?.owner ? [albumMembers.value.owner] : []),
  ...(albumMembers.value?.members.filter((m) => m.status === 'accepted') ?? [])
])
const visibleMembers = computed(() => acceptedMembers.value.slice(0, 6))
const isRespondingInvite = ref(false)

const loadMembers = async () => {
  // Album partagé, créateur (invitations en attente) ou visiteur invité : l'album n'est partagé
  // qu'au premier membre qui accepte.
  const album = voyageInfo.value
  if (!album || (!album.isShared && !album.myMembership && !isOwnAlbum.value)) {
    albumMembers.value = null
    return
  }
  albumMembers.value = await sharedAlbumService.members(album.id).catch(() => null)
}

// Photo à moi ? Album partagé : selon son auteur ; sinon : l'album est-il à moi.
const isPhotoMine = (photo: IPhoto) =>
  photo.addedBy ? photo.addedBy.username === authStore.currentUsername : isOwnAlbum.value

// Filtre par auteur (album partagé avec des photos de plusieurs membres).
const authorFilter = ref<string | null>(null)
const photoAuthors = computed(() => {
  const seen = new Map<string, NonNullable<IPhoto['addedBy']>>()
  photos.value.forEach((p) => p.addedBy && !seen.has(p.addedBy.username) && seen.set(p.addedBy.username, p.addedBy))
  return [...seen.values()]
})
// Heure de prise de vue : enregistrée à l'envoi, sinon lue dans le nom du fichier (photos plus
// anciennes) — « IMG_20240512_143015 », « PXL_20240512_143015123 », « 2024-05-12 14.30.15 ».
const timeFromTitle = (title: string): string => {
  const match =
    title.match(/\d{8}[_-](\d{2})(\d{2})(\d{2})/) ??
    title.match(/\d{4}-\d{2}-\d{2}[ _T](\d{2})[.:h-](\d{2})[.:m-](\d{2})/)
  return match ? `${match[1]}:${match[2]}:${match[3]}` : ''
}
const takenAt = (photo: IPhoto) => `${photo.date}T${photo.takenTime || timeFromTitle(photo.title ?? '')}`

// Tri (par date et heure de prise de vue, ou ordre de l'album choisi par son créateur), puis filtre
// par auteur. Sans heure connue, l'ordre de l'album départage ; sans date, en fin de liste.
const displayedPhotos = computed(() => {
  const list = authorFilter.value
    ? photos.value.filter((p) => p.addedBy?.username === authorFilter.value)
    : photos.value
  if (photoSort.value === 'custom') return list
  const direction = photoSort.value === 'date-desc' ? -1 : 1
  return [...list].sort((a, b) => {
    if (!a.date || !b.date) return a.date ? -1 : b.date ? 1 : 0
    return takenAt(a).localeCompare(takenAt(b)) * direction
  })
})

const respondInvite = async (accept: boolean) => {
  if (!voyageInfo.value) return
  isRespondingInvite.value = true
  try {
    await sharedAlbumService.respond(voyageInfo.value.id, accept)
    // La notification d'invitation devient « Vous avez rejoint / refusé… » (cf. backend).
    void notificationsStore.fetchList()
    if (accept)
      toast.displaySuccess({ message: "Vous avez rejoint l'album : ajoutez-y vos photos !", hideCloseButton: true })
    await reloadSharedAlbum()
  } catch (err) {
    toast.displayError({ message: sharedAlbumErrorOf(err) })
  } finally {
    isRespondingInvite.value = false
  }
}

// Après un changement de membres (invitation, départ…) : album, photos et membres relus.
const reloadSharedAlbum = async () => {
  voyageInfo.value = await getVoyageBannerInfos(folder.value).catch(() => voyageInfo.value)
  photos.value = await getVoyagePhotos(folder.value).catch(() => photos.value)
  await loadMembers()
}

// Bandeau d'invitation (mobile) : au-dessus de la barre de navigation et des onglets Photos / Notes ;
// déclaré au layout pour que les boutons flottants passent au-dessus.
const INVITE_BAR_HEIGHT = 72
const inviteBarBottom = computed(() => {
  const nav = authStore.isAuthenticated ? 56 : 0
  return `${nav + (showMobileTabsDock.value ? ALBUM_MOBILE_TABS_HEIGHT : 0)}px`
})
watch(
  () => mobile.value && isPendingInvite.value,
  (shown) => useFabLayoutStore().setBottomBar('album-invite', shown ? INVITE_BAR_HEIGHT : 0),
  { immediate: true }
)
onUnmounted(() => useFabLayoutStore().setBottomBar('album-invite', 0))

const openMembersModal = () => {
  if (!voyageInfo.value) return
  modalStore.open({
    component: ModalAlbumMembers,
    componentProps: {
      voyage: voyageInfo.value,
      // Photos abonnés / privées : deviendront visibles par tous ceux qui voient l'album une fois partagé
      restrictedPhotoCount: photos.value.filter((p) => (p.visibility ?? 'public') !== 'public').length,
      onChanged: reloadSharedAlbum,
      onLeft: reloadSharedAlbum
    }
  })
}

// Grille justifiée (PC) : largeur réelle de la grille mesurée en continu (fenêtre redimensionnée,
// menu latéral replié…), les rangées sont recalculées à partir de là.
const justifiedGrid = ref<HTMLDivElement | null>(null)
const justifiedGridWidth = ref(0)
let justifiedGridObserver: ResizeObserver | null = null
watch(justifiedGrid, (el) => {
  justifiedGridObserver?.disconnect()
  if (!el) return
  justifiedGridObserver ??= new ResizeObserver((entries) => {
    justifiedGridWidth.value = Math.floor(entries[0]?.contentRect.width ?? 0)
  })
  justifiedGridObserver.observe(el)
})
onUnmounted(() => justifiedGridObserver?.disconnect())

const justifiedRows = computed(() => {
  const list = displayedPhotos.value
  const ratios = list.map((p) => photoRatio(p.largeurPX, p.longueurPX))
  const width = justifiedGridWidth.value
  return computeJustifiedRows(ratios, width, targetRowHeight(width), JUSTIFIED_GAP).map((row) => ({
    ...row,
    items: list.slice(row.start, row.start + row.count).map((photo, i) => ({
      photo,
      ratio: ratios[row.start + i]!,
      index: row.start + i
    }))
  }))
})

// Rangée pleine : flexbox répartit la largeur selon les proportions (flex-grow), au pixel près, et
// aspect-ratio en déduit la hauteur — commune à toute la rangée. Dernière rangée incomplète : taille
// fixe à la hauteur visée, alignée à gauche.
const justifiedItemStyle = (ratio: number, row: IJustifiedRow) =>
  row.filled
    ? { flexGrow: ratio, flexBasis: 0, aspectRatio: String(ratio) }
    : { width: `${ratio * row.height}px`, height: `${row.height}px` }

// Fondu à l'apparition de chaque photo une fois chargée, plutôt qu'un affichage brutal.
const loadedPhotoIds = ref(new Set<IPhoto['id']>())
const onJustifiedImageSettled = (photo: IPhoto) => {
  loadedPhotoIds.value.add(photo.id)
  onImageSettled()
}

// Date (et heure) de prise de vue, au survol : « 12 mai 2024 · 14:30 ».
const hoverDateFormatter = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const photoHoverLabel = (photo: IPhoto): string => {
  if (!photo.date) return ''
  const date = new Date(`${photo.date}T00:00:00`)
  if (Number.isNaN(date.getTime())) return ''
  const time = (photo.takenTime || timeFromTitle(photo.title ?? '')).slice(0, 5)
  return time ? `${hoverDateFormatter.format(date)} · ${time}` : hoverDateFormatter.format(date)
}

const { getVoyagePhotos, getVoyageBannerInfos } = useConsultVoyage()
const toast = useToast()

// Mode réorganisation des photos (glisser-déposer) — grille uniforme dédiée (voir template),
// `reorderedPhotos` est une copie de travail : `photos` (et donc la grille justifiée normale) n'est
// mis à jour qu'après confirmation par l'utilisateur, jamais pendant le glisser-déposer lui-même.
const isReordering = ref(false)

// Barre Photos / Notes (mobile) : déclarée au layout pour que tous les boutons flottants se placent
// juste au-dessus (`--fab-bottom`, AppLayoutDefault.vue), retirée en quittant la page. Placé après
// la déclaration de isReordering, lu immédiatement par showMobileTabsDock.
const { setBottomBar } = useFabLayoutStore()
watch(showMobileTabsDock, (shown) => setBottomBar('album-tabs', shown ? ALBUM_MOBILE_TABS_HEIGHT : 0), {
  immediate: true
})
onUnmounted(() => setBottomBar('album-tabs', 0))
// ─── Barre de commande (AlbumCommandBar.vue) ────────────────────────────────────────────────
// Action mise en avant : ajouter des photos (créateur), ou ses photos (membre d'un album partagé).
const primaryAction = computed<IAlbumMenuAction | null>(() => {
  if (canEditAlbum.value) return { key: 'add', label: 'Ajouter', icon: mdiPlus, onClick: addPhotos }
  if (isMember.value) return { key: 'add', label: 'Ajouter mes photos', icon: mdiPlus, onClick: addPhotos }
  return null
})

const openShare = () => {
  if (!voyageInfo.value) return
  modalStore.open({ component: ModalShareAlbum, componentProps: { voyage: voyageInfo.value } })
}

const openZipConfirm = () => {
  if (!voyageInfo.value) return
  modalStore.open({ component: ModalConfirmAlbumZip, componentProps: { voyage: voyageInfo.value } })
}

// Menu ⋯ : l'album, l'ordre des photos, puis les suppressions à part (en rouge, en dernier).
const menuGroups = computed<IAlbumMenuGroup[]>(() => {
  const album: IAlbumMenuAction[] = []
  if (canEditAlbum.value) {
    album.push({ key: 'edit', label: "Modifier les infos de l'album", icon: mdiPencil, onClick: editVoyage })
    album.push({
      key: 'members',
      label: voyageInfo.value?.isShared ? "Membres de l'album" : 'Ajouter des membres',
      icon: voyageInfo.value?.isShared ? mdiAccountMultipleOutline : mdiAccountMultiplePlusOutline,
      onClick: openMembersModal
    })
    // Une fois les notes créées, elles se modifient bloc par bloc dans l'onglet Notes
    // (VoyageNotes.vue) : l'action ne sert plus qu'à les ajouter la première fois.
    if (!hasNotes.value) {
      album.push({ key: 'notes', label: 'Ajouter des notes', icon: mdiNoteTextOutline, onClick: createNotesTab })
    }
    // Un album partagé n'est pas duplicable.
    if (!voyageInfo.value?.isShared) {
      album.push({ key: 'duplicate', label: "Dupliquer l'album", icon: mdiContentDuplicate, onClick: openDuplicateModal })
    }
    // Propriétaire uniquement (même règle côté backend) : ZIP de toutes les photos en JPEG.
    if (photos.value.length) {
      album.push({
        key: 'zip',
        label: `Télécharger les ${photos.value.length} photos (ZIP)`,
        icon: mdiTrayArrowDown,
        onClick: openZipConfirm
      })
    }
  } else if (isMember.value) {
    album.push({ key: 'members', label: "Membres de l'album", icon: mdiAccountMultipleOutline, onClick: openMembersModal })
  }

  // Tri : choisi par le créateur, appliqué à tous les visiteurs (qui ne le voient pas).
  const order: IAlbumMenuAction[] = showSortControls.value
    ? PHOTO_SORT_OPTIONS.map((option) => ({
        key: `sort-${option.value}`,
        label: option.label,
        icon: option.icon,
        active: photoSort.value === option.value,
        onClick: () => setPhotoSort(option.value)
      }))
    : []
  if (showSortControls.value && photoSort.value === 'custom') {
    order.push({ key: 'reorder', label: 'Réorganiser les photos', icon: mdiDrag, onClick: startReorder })
  }

  const danger: IAlbumMenuAction[] = []
  if (canDeleteFromAlbum.value && hasNotes.value) {
    danger.push({ key: 'delete-notes', label: 'Supprimer les notes', icon: mdiNoteRemoveOutline, danger: true, onClick: openDeleteNotesModal })
  }
  if (canDeleteFromAlbum.value) {
    danger.push({ key: 'delete', label: "Supprimer l'album", icon: mdiTrashCanOutline, danger: true, onClick: openDeleteVoyageModal })
  }

  return [
    { key: 'album', title: 'Album', actions: album },
    { key: 'order', title: 'Ordre des photos', hint: "L'ordre choisi s'applique à tous ceux qui consultent l'album.", actions: order },
    { key: 'danger', actions: danger }
  ]
})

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

// Écran de chargement masqué dès que les premières images sont là (pas toutes celles de l'album) : le
// reste continue de charger en arrière-plan, sous la page déjà utilisable.
const FIRST_IMAGES_TO_WAIT = 10
// Squelette affiché tant que l'album (infos + liste des photos) n'est pas arrivé.
const isAlbumLoading = ref(true)
const settledCount = ref(0)
const imagesToWait = ref(0)
let loaderTimeout: ReturnType<typeof setTimeout> | null = null

const onImageSettled = () => {
  settledCount.value++
  if (settledCount.value >= imagesToWait.value) {
    if (loaderTimeout) {
      clearTimeout(loaderTimeout)
    }
    loaderStore.hide()
  }
}

const startLoader = (count: number) => {
  settledCount.value = 0
  imagesToWait.value = Math.min(count, FIRST_IMAGES_TO_WAIT)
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
// Dupliquer l'album : une fois la copie créée, on l'ouvre (la page se recharge sur le nouveau
// dossier, cf. watch(folder)).
const openDuplicateModal = () => {
  if (!voyageInfo.value) return
  modalStore.open({
    component: ModalDuplicateVoyage,
    componentProps: {
      voyage: voyageInfo.value,
      photoCount: photos.value.length,
      onDuplicated: (voyage: IVoyage) =>
        router.push({ name: RouteName.VOYAGE_CONSULT, params: { folder: voyage.folder } })
    }
  })
}

const editVoyage = () => {
  if (!voyageInfo.value) return
  modalStore.open({
    component: ModalEditVoyage,
    componentProps: {
      voyage: voyageInfo,
      photos: photos.value,
      hasInvites: !!albumMembers.value?.members.length,
      onModified: async (updated: IVoyage) => {
        // Fusion, pas remplacement : la réponse de la modification ne porte pas tout ce que la page
        // a chargé (propriétaire, limite de photos, invitation…). Sans le propriétaire, la page ne se
        // savait plus sur son propre album (chips et pastilles de visibilité, actions masqués).
        voyageInfo.value = { ...voyageInfo.value, ...updated }
        // L'album contraint la visibilité de ses photos (fermé : elles s'alignent ; ouvert : sur
        // demande) et un album non public n'a plus de photo "à la une" : on relit toujours les
        // photos (comparer l'ancienne visibilité ici ne marche pas : l'objet de l'album passé à la
        // modale a pu être mis à jour entre-temps).
        photos.value = await getVoyagePhotos(folder.value).catch(() => photos.value)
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
      albumTitle: voyageInfo.value?.title,
      albumFolder: voyageInfo.value?.folder,
      // La limite (500, 1 000 si le créateur est Premium) porte sur l'album dans son ensemble : le modal a besoin de
      // connaître ce qui existe déjà pour calculer la marge restante (pas de limite de taille).
      existingPhotosCount: photos.value.length,
      maxPhotos: voyageInfo.value?.photoLimit ?? PLAN_LIMITS.free.photosPerAlbum,
      // Plafond de la visibilité choisie pour les nouvelles photos.
      albumVisibility: voyageInfo.value?.visibility,
      albumIsShared: !!voyageInfo.value?.isShared,
      // Album déjà affiché : pas d'écran de chargement, les nouvelles photos apparaissent en place.
      onAdded: async () => {
        photos.value = await getVoyagePhotos(folder.value)
      },
      onOpenPhoneUpload: openPhoneUpload
    }
  })
}

// Envoi depuis le téléphone (QR code) : l'album est rechargé discrètement à chaque arrivée de
// photos (couverture comprise si l'album n'en avait pas), sans l'écran de chargement.
const refreshAfterPhoneUpload = async () => {
  photos.value = await getVoyagePhotos(folder.value)
  if (voyageInfo.value && !voyageInfo.value.picture) {
    voyageInfo.value = await getVoyageBannerInfos(folder.value).catch(() => voyageInfo.value)
  }
}

const openPhoneUpload = () => {
  if (!voyageInfo.value) return
  modalStore.open({
    component: ModalPhoneUpload,
    componentProps: {
      voyageId: voyageInfo.value.id,
      folder: folder.value,
      title: voyageInfo.value.title,
      onPhotosReceived: refreshAfterPhoneUpload
    }
  })
}

const onNotesUpdated = (notes: string[], dayAdresses: Record<number, number[]>) => {
  if (voyageInfo.value) voyageInfo.value = { ...voyageInfo.value, notes, dayAdresses }
}

// « Notes » : crée l'onglet Notes (notes vides) et l'ouvre ; chaque jour se rédige ensuite
// directement dans l'onglet (VoyageNotes.vue). Plus de modale de saisie.
const { updateVoyageNotes } = useUpdateVoyageNotes()
const isCreatingNotes = ref(false)
const createNotesTab = async () => {
  if (!voyageInfo.value || isCreatingNotes.value) return
  isCreatingNotes.value = true
  try {
    await updateVoyageNotes(voyageInfo.value.id, [], voyageInfo.value.dayAdresses ?? {}, { silent: true })
    voyageInfo.value = { ...voyageInfo.value, notes: [] }
    activeTab.value = 'notes'
  } catch {
    // Erreur déjà affichée par le composable
  } finally {
    isCreatingNotes.value = false
  }
}

const folder = computed(() => String(route.params.folder ?? ''))

// ─── Tri des photos (« Toutes les photos ») : choisi par le créateur de l'album, le même pour tous les
// visiteurs (plus anciennes d'abord par défaut) ─────
type PhotoSort = 'custom' | 'date-desc' | 'date-asc'
const PHOTO_SORT_OPTIONS: { value: PhotoSort; label: string; icon: string }[] = [
  { value: 'custom', label: 'Ordre personnalisé', icon: mdiDrag },
  { value: 'date-asc', label: 'Plus anciennes d’abord', icon: mdiSortCalendarAscending },
  { value: 'date-desc', label: 'Plus récentes d’abord', icon: mdiSortCalendarDescending }
]
const photoSort = computed<PhotoSort>(() => voyageInfo.value?.photoSort ?? 'date-asc')
const showSortControls = computed(() => canEditAlbum.value && photos.value.length > 1)
// Affiché tout de suite, puis enregistré (rétabli en cas d'échec).
const setPhotoSort = async (value: PhotoSort) => {
  if (!voyageInfo.value || value === photoSort.value) return
  const previous = photoSort.value
  voyageInfo.value = { ...voyageInfo.value, photoSort: value }
  try {
    await setVoyagePhotoSortEndpoint(voyageInfo.value.id, value)
  } catch (err) {
    voyageInfo.value = { ...voyageInfo.value, photoSort: previous }
    toast.displayError({ message: err instanceof Error ? err.message : 'Erreur lors du changement de tri' })
  }
}

const loadVoyageData = async (folderValue: string) => {
  if (!folderValue) {
    return
  }
  isAlbumLoading.value = true
  activeTab.value = 'photos'
  try {
    voyageInfo.value = await getVoyageBannerInfos(folderValue)
    // Cette route (/album/:folder) ne porte pas de paramètre `:username` — la sidebar PC
    // (AppMainSidebar.vue) a besoin de connaître le propriétaire par un autre biais pour savoir si
    // l'album est le sien (rubrique active).
    setProfileSidebarFallbackUsername(voyageInfo.value.ownerUsername ?? '')
    photos.value = await getVoyagePhotos(folderValue)
    isAlbumLoading.value = false
    authorFilter.value = null
    await loadMembers()
    startLoader(photos.value.length)
    // Compte affiché sur le bouton "Commentaires" avant même de déplier le fil (qui n'est monté,
    // et ne recharge donc ses propres commentaires, qu'une fois showComments passé à true).
    if (authStore.isAuthenticated) {
      listComments('voyage', voyageInfo.value.id).then((comments) => {
        commentsCount.value = comments.length
      })
    }
  } catch (err) {
    // N'importe quel échec de chargement (album privé, inexistant, erreur réseau...) doit
    // afficher l'écran d'erreur dédié — un filtre trop étroit sur le message d'erreur laissait
    // passer certains cas (ex. album privé/inexistant : voir services/voyageService.ts) sans
    // jamais positionner errorMessage, avec `voyageInfo`/`photos` restés à leurs valeurs par
    // défaut affichées comme si l'album existait réellement.
    loaderStore.hide()
    isAlbumLoading.value = false
    errorMessage.value = "Cet album n'existe pas ou n'a pas pu être récupéré"
    // Réponse du serveur (404, 403…) : introuvable ou pas accessible ; sinon (pas de réponse, 5xx) : panne.
    const status = (err as { status?: number } | undefined)?.status
    errorKind.value = status !== undefined && status < 500 ? 'missing' : 'network'
  }
}

const openPhoto = (photo: IPhoto) => {
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: {
      photos: displayedPhotos.value,
      title: photo.title,
      ...viewerRights()
    }
  })
}

// Clic sur une vignette de la carte de l'album : visualiseur positionné sur cette photo, parmi
// toutes les photos de l'album. Ouvert en mode empilé : depuis la carte plein écran, fermer la
// photo ramène à la carte.
// Photo ouverte depuis la carte : on ne parcourt que les photos de sa pile (bandeau d'une pile), dans
// l'ordre de l'album, ou la photo seule (vignette seule) ; sans pile fournie, tout l'album.
const openPhotoFromMap = (photo: IPhoto, pile?: IPhoto[]) => {
  const keyOf = (p: IPhoto) => p.dbId ?? p.id
  const pileKeys = pile?.length ? new Set(pile.map(keyOf)) : null
  const viewerPhotos = pileKeys ? photos.value.filter((p) => pileKeys.has(keyOf(p))) : photos.value
  const index = viewerPhotos.findIndex((p) => keyOf(p) === keyOf(photo))
  modalStore.open(
    {
      component: ModalOpenPhoto,
      componentProps: {
        photos: viewerPhotos,
        startIndex: Math.max(0, index),
        // Depuis la carte : consultation seule, sans actions sur les photos.
        readOnly: true,
        hideActions: true
      }
    },
    { stacked: true }
  )
}

// ---- Mode sélection (grille mobile) ----
// Appui long sur une photo : entre en mode sélection avec cette photo cochée ; sans lever le doigt,
// glisser coche les photos jusqu'à celle sous le doigt ; ensuite un appui coche / décoche. Supprimer
// est proposé dès qu'au moins une photo est cochée ; plus aucune photo cochée : on sort du mode.
// Réservé à qui peut supprimer (propriétaire ou admin).
const selectionMode = ref(false)
const selectedIds = ref<number[]>([])
// Recherche rapide pour la grille (une case par photo, jusqu'à plusieurs centaines)
const selectedSet = computed(() => new Set(selectedIds.value))
const mobileGrid = ref<HTMLElement>()

// Sélection : créateur / admin (toutes les photos), membre d'un album partagé (les siennes).
const canSelectPhotos = computed(() => (canDeleteFromAlbum.value || isMember.value) && !isReordering.value)
const isSelectable = (photo: IPhoto) => canDeleteFromAlbum.value || isPhotoMine(photo)
const selectablePhotos = computed(() => displayedPhotos.value.filter(isSelectable))
// Déplacer / copier : seulement ses propres photos.
const canTransferSelected = computed(() =>
  photos.value.filter((p) => selectedIds.value.includes(p.id)).every(isPhotoMine)
)

// Dernière photo cochée / décochée au clic : point de départ d'une sélection en plage (Maj + clic).
let selectionAnchorId: number | null = null

// PC (case au survol, clic en mode sélection) : coche / décoche ; plus rien de coché = fin du mode.
// Maj + clic en mode sélection : coche toutes les photos entre la dernière cliquée et celle-ci.
const toggleSelect = (photo: IPhoto, event?: MouseEvent | KeyboardEvent) => {
  if (event?.shiftKey && selectionMode.value && selectionAnchorId !== null) {
    const list = displayedPhotos.value
    const from = list.findIndex((p) => p.id === selectionAnchorId)
    const to = list.findIndex((p) => p.id === photo.id)
    if (from !== -1 && to !== -1) {
      event.preventDefault()
      const next = new Set(selectedIds.value)
      for (const p of list.slice(Math.min(from, to), Math.max(from, to) + 1)) {
        if (isSelectable(p)) next.add(p.id)
      }
      selectedIds.value = [...next]
      selectionAnchorId = photo.id
      return
    }
  }
  selectionAnchorId = photo.id
  selectionMode.value = true
  selectedIds.value = selectedIds.value.includes(photo.id)
    ? selectedIds.value.filter((id) => id !== photo.id)
    : [...selectedIds.value, photo.id]
  if (!selectedIds.value.length) exitSelection()
}

useLongPressSelect({
  grid: mobileGrid,
  enabled: () => canSelectPhotos.value,
  canSelect: (index) => {
    const photo = displayedPhotos.value[index]
    return !!photo && isSelectable(photo)
  },
  onLongPress: (index) => {
    const photo = displayedPhotos.value[index]
    if (photo) toggleSelect(photo)
  }
})

const exitSelection = () => {
  selectionMode.value = false
  selectedIds.value = []
  selectionAnchorId = null
}

// Mobile : « retour » quitte la sélection au lieu de quitter la page.
useBackToClose(() => mobile.value && selectionMode.value, exitSelection)

const onItemClick = (photo: IPhoto, index: number) => {
  if (!selectionMode.value) {
    openPhotoAtIndex(index)
    return
  }
  if (!isSelectable(photo)) return
  selectedIds.value = selectedIds.value.includes(photo.id)
    ? selectedIds.value.filter((id) => id !== photo.id)
    : [...selectedIds.value, photo.id]
  if (!selectedIds.value.length) exitSelection()
}

const allSelected = computed(
  () => selectedIds.value.length > 0 && selectedIds.value.length === selectablePhotos.value.length
)
const toggleSelectAll = () => {
  // « Tout désélectionner » décoche tout mais reste en mode sélection (on quitte avec la croix).
  if (allSelected.value) selectedIds.value = []
  else selectedIds.value = selectablePhotos.value.map((p) => p.id)
}

const openDeleteSelected = () => {
  const selected = photos.value.filter((p) => selectedIds.value.includes(p.id))
  if (!selected.length) return
  modalStore.open({
    component: ModalDeletePhotos,
    componentProps: {
      photos: selected,
      folder: folder.value,
      onDeleted: async (deleted: IPhoto[]) => {
        // Photos de sa vitrine supprimées : des places se libèrent (cf. limite de la vitrine).
        // (album partagé : seulement mes propres photos, pas celles des membres retirées par le créateur)
        authStore.adjustFeaturedPhotoCount(-deleted.filter((p) => p.isDisplayedOnHomePage && isPhotoMine(p)).length)
        exitSelection()
        await removePhotosFromGrid(deleted)
      }
    }
  })
}

// Couverture choisie par le serveur (couverture supprimée, déplacée, ou devenue moins ouverte que
// l'album) : relue avec l'album, et la grille marque la nouvelle.
const reloadCover = async () => {
  voyageInfo.value = await getVoyageBannerInfos(folder.value).catch(() => voyageInfo.value)
  const picture = voyageInfo.value?.picture
  photos.value = photos.value.map((p) => ({ ...p, isMain: !!picture && (p.url === picture || p.full === picture) }))
}

// Photos supprimées ou déplacées hors de l'album (sélection ou visualiseur) : retirées de la
// grille ; si la couverture est partie, le backend en a choisi une autre, on relit l'album.
const removePhotosFromGrid = async (removed: IPhoto[]) => {
  const removedIds = new Set(removed.map((p) => p.id))
  photos.value = photos.value.filter((p) => !removedIds.has(p.id))
  if (removed.some((p) => p.isMain || (!!voyageInfo.value?.picture && p.url === voyageInfo.value.picture))) {
    await reloadCover()
  }
}

const openTransferSelected = () => {
  const selected = photos.value.filter((p) => selectedIds.value.includes(p.id))
  if (!selected.length) return
  modalStore.open({
    component: ModalTransferPhotos,
    componentProps: {
      photos: selected,
      folder: folder.value,
      onTransferred: async (mode: 'move' | 'copy') => {
        exitSelection()
        if (mode === 'move') await removePhotosFromGrid(selected)
      }
    }
  })
}

// Visibilité photo par photo : créateur de l'album (toutes) ou membre (les siennes).
const canChangeSelectedVisibility = computed(
  () => isOwnAlbum.value || photos.value.filter((p) => selectedIds.value.includes(p.id)).every(isPhotoMine)
)

const openVisibilitySelected = () => {
  const selected = photos.value.filter((p) => selectedIds.value.includes(p.id))
  if (!selected.length) return
  modalStore.open({
    component: ModalPhotoVisibility,
    componentProps: {
      photos: selected,
      folder: folder.value,
      albumVisibility: voyageInfo.value?.visibility,
      onSaved: (visibility: PhotoVisibility) => {
        const ids = new Set(selected.map((p) => p.id))
        // Une photo qui n'est plus publique quitte la vitrine (backend)
        const leftFeatured =
          visibility === 'public' ? [] : selected.filter((p) => p.isDisplayedOnHomePage && isPhotoMine(p))
        authStore.adjustFeaturedPhotoCount(-leftFeatured.length)
        photos.value = photos.value.map((p) =>
          ids.has(p.id) ? { ...p, visibility, ...(visibility !== 'public' && { isDisplayedOnHomePage: false }) } : p
        )
        exitSelection()
        // La couverture doit rester aussi ouverte que l'album : le serveur a pu en choisir une autre
        if (visibility !== 'public' && selected.some((p) => p.isMain)) void reloadCover()
      }
    }
  })
}

// Date de plusieurs photos d'un coup (reçues par Messenger / WhatsApp sans date) : la grille se
// retrie d'elle-même (tri par date de l'album).
const openDateSelected = () => {
  const selected = photos.value.filter((p) => selectedIds.value.includes(p.id))
  if (!selected.length) return
  modalStore.open({
    component: ModalPhotoDate,
    componentProps: {
      photos: selected,
      folder: folder.value,
      onSaved: (date: string) => {
        const ids = new Set(selected.map((p) => p.id))
        photos.value = photos.value.map((p) => (ids.has(p.id) ? { ...p, date } : p))
        exitSelection()
      }
    }
  })
}

// Tags de plusieurs photos : seulement les siennes (le serveur ignore celles des autres membres).
const hasOwnSelected = computed(() => photos.value.some((p) => selectedIds.value.includes(p.id) && isPhotoMine(p)))
const applyTagsToGrid = (updated: IBulkTagsResult['updated']) => {
  const byDbId = new Map(updated.map((u) => [u.id, u.tags]))
  photos.value = photos.value.map((p) => (p.dbId !== undefined && byDbId.has(p.dbId) ? { ...p, tags: byDbId.get(p.dbId) } : p))
}
const openTagsModalFor = (selected: IPhoto[], presetTags: string[] = []) => {
  if (!selected.length) return
  modalStore.open({
    component: ModalPhotoTagsBulk,
    componentProps: {
      photos: selected,
      presetTags,
      onSaved: (updated: IBulkTagsResult['updated']) => {
        applyTagsToGrid(updated)
        exitSelection()
      }
    }
  })
}
const openTagsSelected = () =>
  openTagsModalFor(photos.value.filter((p) => selectedIds.value.includes(p.id) && isPhotoMine(p)))

// Ses photos sans tag (après un ajout de photos) : bandeau qui propose les thèmes de l'album.
const untaggedOwnPhotos = computed(() =>
  canContribute.value ? photos.value.filter((p) => isPhotoMine(p) && p.dbId !== undefined && !p.tags?.length) : []
)

// Pastille sur la vignette d'une photo restreinte, pour qui peut la gérer (son auteur, le créateur)
const restrictedBadge = (photo: IPhoto) =>
  !voyageInfo.value?.isShared &&
  photo.visibility &&
  photo.visibility !== 'public' &&
  (isOwnAlbum.value || isPhotoMine(photo))
    ? photoVisibilityOption(photo.visibility)
    : null

// Déplacement depuis le visualiseur (usePhotoActions.ts).
const onPhotoMoved = (payload: unknown) => {
  const { folder: sourceFolder, photo } = payload as { folder: string; photo: IPhoto }
  if (sourceFolder === folder.value) void removePhotosFromGrid([photo])
}
bus.on(EventBusName.PHOTO_MOVED, onPhotoMoved)
onUnmounted(() => bus.off(EventBusName.PHOTO_MOVED, onPhotoMoved))

// Quitter la page / passer en réorganisation / en desktop : on sort du mode sélection.
watch(canSelectPhotos, (can) => {
  if (!can) exitSelection()
})

// Droits du visualiseur : photo par photo dans un album partagé (chacun gère les siennes, le
// créateur peut retirer celles des autres).
// Album d'un autre (non partagé avec moi) : visualiseur « découverte » sur PC, avec son propriétaire.
const viewerRights = () =>
  voyageInfo.value?.isShared
    ? { isOwnContent: isOwnAlbum.value, isOwnPhoto: isPhotoMine, canDeleteAny: isOwnAlbum.value }
    : {
        isOwnContent: isOwnAlbum.value,
        discover: !isOwnAlbum.value && !!voyageInfo.value?.ownerUsername,
        owner: voyageInfo.value?.ownerUsername ? { username: voyageInfo.value.ownerUsername } : undefined
      }

const openPhotoAtIndex = (index: number) => {
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: {
      photos: displayedPhotos.value,
      startIndex: index,
      ...viewerRights()
    }
  })
}

const openPhotoFromNotes = (dayPhotos: IPhoto[], startIndex: number) => {
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: {
      photos: dayPhotos,
      startIndex,
      ...viewerRights()
    }
  })
}

const openVisitorLogin = () => {
  modalStore.open({ component: AuthModal, componentProps: { stayOnPage: true } })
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
      folder: voyageInfo.value.folder,
      // Toujours la liste des albums (de leur propriétaire), d'où qu'on soit arrivé sur l'album :
      // un simple retour arrière menait ailleurs (fil, création d'album, lien partagé…). La liste
      // prend la place de l'album dans l'historique : « retour » ne ramène pas sur l'album supprimé.
      onDeleted: () => {
        const username = voyageInfo.value?.ownerUsername || authStore.currentUsername
        if (username) void replaceCurrentPage({ name: RouteName.VOYAGES, params: { username } })
        else goToVoyagesList()
      }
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
  const photo = photos.value.find((p) => p.id === photoId)
  if (photo) void removePhotosFromGrid([photo])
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
  const previous = photos.value.find((p) => p.id === updatedPhoto.id)
  photos.value = photos.value.map((p) => (p.id === updatedPhoto.id ? { ...p, ...updatedPhoto } : p))
  // Couverture rendue moins publique : le serveur a pu en choisir une autre (aussi ouverte que l'album)
  if (previous?.isMain && updatedPhoto.visibility && updatedPhoto.visibility !== previous.visibility) {
    void reloadCover()
    return
  }
  if (updatedPhoto.isMain && voyageInfo.value) {
    voyageInfo.value = { ...voyageInfo.value, picture: updatedPhoto.url || updatedPhoto.full }
    photos.value = photos.value.map((p) => (p.id === updatedPhoto.id ? p : { ...p, isMain: false }))
  }
}

bus.on(EventBusName.PHOTO_UPDATED, onPhotoUpdated)
onUnmounted(() => bus.off(EventBusName.PHOTO_UPDATED, onPhotoUpdated))

onMounted(async () => {
  // Lien partagé (ModalSharePhoto.vue) : /album/<dossier>?photo=<id> ouvre l'album sur cette photo.
  // Le paramètre est retiré de l'URL aussitôt, pour ne pas rouvrir la photo à chaque retour.
  // Notification (notificationNavigation.ts) : ?photo=<id> aussi, ou ?commentaires=1 pour déplier
  // les commentaires de l'album.
  const sharedPhotoId = route.query.photo
  const openComments = route.query.commentaires === '1'
  if ((typeof sharedPhotoId === 'string' && sharedPhotoId) || openComments) {
    pendingDeepLink.value = {
      openPhotoDbId: typeof sharedPhotoId === 'string' && sharedPhotoId ? sharedPhotoId : undefined,
      showComments: openComments
    }
    const query = { ...route.query }
    delete query.photo
    delete query.commentaires
    router.replace({ query })
  }
  await loadVoyageData(folder.value)
  scrollToTop()
  // Album tout juste créé sur PC avec "ajouter les photos depuis mon téléphone" : QR code affiché.
  if (route.query.telephone === '1') {
    const query = { ...route.query }
    delete query.telephone
    router.replace({ query })
    if (isOwnAlbum.value) openPhoneUpload()
  }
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

// Connexion depuis la page (visiteur arrivé par un lien partagé) : on recharge l'album, qui peut
// maintenant être visible (album réservé aux abonnés) et dont on est peut-être le propriétaire.
watch(
  () => authStore.isAuthenticated,
  async (isAuthenticated) => {
    if (!isAuthenticated) return
    errorMessage.value = ''
    await loadVoyageData(folder.value)
  }
)

watch(folder, async (newFolder) => {
  await loadVoyageData(newFolder)
})
</script>

<style>
/* Onglets Photos / Notes (mobile) : `bottom` posé en inline style (au-dessus du bottom nav). */
.album-mobile-tabs {
  position: fixed;
  left: 0;
  right: 0;
  z-index: 1000;
  background: rgb(var(--v-theme-surface));
  /* Fond prolongé de 8px vers le bas, caché sous la barre du dessous (z-index supérieur) : comble
     l'interstice de quelques pixels où les photos apparaissaient entre les deux barres. */
  box-shadow: 0 8px 0 0 rgb(var(--v-theme-surface));
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.album-mobile-tabs .v-tab {
  min-width: 0;
  flex: 1 1 0;
  padding: 0 4px;
  font-size: var(--pm-text-xs);
  letter-spacing: 0.02em;
}

/* Onglet sélectionné : bloc plein en couleur primaire, texte et icône blancs (au lieu du seul
   texte en vert, peu visible). */
.album-mobile-tabs .v-tab.v-tab--selected {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary)) !important;
}

.album-mobile-tabs .v-tab.v-tab--selected .v-btn__overlay {
  opacity: 0;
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
  /* Appui long = sélection : pas de menu "Enregistrer l'image" du navigateur ni de sélection de texte. */
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
}

/* Mode sélection : la photo cochée se rétrécit légèrement (comme la galerie du téléphone). */
.mobile-photo-item__img {
  transition: transform 0.15s ease;
}

.mobile-photo-item--selected .mobile-photo-item__img {
  transform: scale(0.88);
  border-radius: var(--pm-radius-sm);
}

.mobile-photo-item--selected {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-18));
}

.mobile-photo-item__check {
  position: absolute;
  top: 6px;
  right: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px solid rgb(var(--v-theme-pmWhite));
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-25));
  box-shadow: var(--pm-shadow-strong);
}

.mobile-photo-item--selected .mobile-photo-item__check {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary));
}

/* ── Album partagé ── */
/* Invitation : PC = pastille centrée en bas ; mobile = barre pleine largeur au-dessus de la nav. */
.shared-invite {
  position: fixed;
  left: 50%;
  bottom: 24px;
  z-index: 1005;
  display: flex;
  align-items: center;
  gap: 12px;
  width: min(620px, calc(100vw - 24px));
  padding: 12px 12px 12px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-surface));
  box-shadow:
    var(--pm-ring-focus), var(--pm-shadow-lg);
  transform: translateX(-50%);
}

.shared-invite--mobile {
  left: 0;
  width: 100%;
  min-height: 72px;
  padding: 10px 12px;
  border-radius: 0;
  box-shadow:
    var(--pm-shadow-up);
  transform: none;
}

.shared-invite__avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.shared-invite__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.shared-invite__text {
  flex: 1 1 auto;
  min-width: 0;
  font-size: var(--pm-text-md);
  line-height: 1.35;
}

.shared-invite__actions {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
}

.shared-invite-enter-active,
.shared-invite-leave-active {
  transition:
    opacity 0.25s ease,
    translate 0.25s ease;
}

.shared-invite-enter-from,
.shared-invite-leave-to {
  opacity: 0;
  translate: 0 24px;
}

.shared-strip {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  margin: 12px 0;
  padding: 8px 12px;
  border: 1px solid rgba(var(--v-theme-primary), var(--pm-alpha-35));
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-4));
  color: inherit;
  cursor: pointer;
  text-align: left;
}

.shared-strip:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.shared-strip__badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-xs);
  font-weight: 700;
  white-space: nowrap;
}

.shared-strip__avatars {
  display: flex;
}

.shared-strip__avatar,
.author-filter__avatar,
.photo-author {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  font-weight: 700;
}

.shared-strip__avatar img,
.author-filter__avatar img,
.photo-author img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.shared-strip__avatar {
  width: 28px;
  height: 28px;
  margin-left: -8px;
  border: 2px solid rgb(var(--v-theme-surface));
  font-size: var(--pm-text-xs);
}

.shared-strip__avatar:first-child {
  margin-left: 0;
}

.shared-strip__count {
  font-size: var(--pm-text-sm);
  font-weight: 600;
  white-space: nowrap;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* En-tête de la grille : filtre par auteur (album partagé). */
.photos-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  margin: 20px 0 16px;
}

.photos-head .author-filter {
  align-self: stretch;
  min-width: 0;
  margin-bottom: 0;
}

/* Album partagé : filtre par auteur — pastilles de la charte, avatar rond collé au bord gauche. */
.author-filter {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
  padding: 3px;
  overflow-x: auto;
  scrollbar-width: none;
}

.author-filter .author-filter__chip.pm-chip {
  gap: 8px;
  padding-left: 4px;
}

.author-filter__avatar {
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  font-size: var(--pm-text-2xs);
}

/* Pastille active : avatar cerclé de blanc pour rester lisible sur le vert. */
.author-filter__chip.pm-chip--active .author-filter__avatar {
  box-shadow: 0 0 0 2px rgb(var(--v-theme-pmWhite));
}

/* Auteur d'une photo (album partagé), en bas à gauche de la vignette. */
/* Photo restreinte (abonnés / privé) : pastille en haut à droite, pour son auteur et le créateur */
.photo-visibility-badge {
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
  color: rgb(var(--v-theme-pmWhite));
  pointer-events: none;
}

.photo-visibility-badge--desktop {
  top: 8px;
  right: 8px;
  width: 26px;
  height: 26px;
}

.photo-author {
  position: absolute;
  bottom: 6px;
  left: 6px;
  z-index: 1;
  width: 22px;
  height: 22px;
  border: 2px solid rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-strong);
  font-size: 0.625rem;
  pointer-events: none;
}

.photo-author--desktop {
  bottom: 10px;
  left: 10px;
  width: 28px;
  height: 28px;
  font-size: var(--pm-text-xs);
}

/* Barre du mode sélection, fixée en haut de l'écran. */
.selection-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 1010;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: calc(8px + env(safe-area-inset-top)) 8px 8px;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-md);
}

/* Pastille blanche, chiffre en primary : lisible d'un coup d'œil, jamais sur deux lignes. */
.selection-bar__count {
  flex-shrink: 0;
  min-width: 32px;
  height: 28px;
  padding: 0 10px;
  border-radius: var(--pm-radius-pill);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--v-theme-pmWhite));
  color: rgb(var(--v-theme-primary));
  font-weight: 800;
  font-size: var(--pm-text-lg);
  font-variant-numeric: tabular-nums;
}

.selection-bar__btn {
  flex-shrink: 0;
}

.selection-bar-enter-active,
.selection-bar-leave-active {
  transition: transform 0.2s ease;
}

.selection-bar-enter-from,
.selection-bar-leave-to {
  transform: translateY(-100%);
}

.reorder-item {
  cursor: grab;
  border-radius: var(--pm-radius-xs);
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
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.reorder-ghost {
  opacity: var(--pm-alpha-35);
}

.reorder-dragging {
  opacity: var(--pm-alpha-90);
  box-shadow: var(--pm-shadow-strong);
}

.album-skeleton {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 16px;
}

.album-skeleton__lines {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.album-skeleton__grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

.album-skeleton--mobile .album-skeleton__grid {
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
}

/* Grille justifiée (PC) : rangées de même hauteur, bord à bord, écart fin et coins discrets —
   rendu « galerie » plutôt que cartes ombrées posées les unes à côté des autres. */
.justified-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 16px;
}

.justified-row {
  display: flex;
  gap: 8px;
}

.justified-item {
  position: relative;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  border-radius: var(--pm-radius-sm);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  transition: background 0.2s ease;
}

.justified-row--partial .justified-item {
  flex: none;
}

.justified-item__img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  user-select: none;
  transition:
    opacity 0.35s ease,
    transform 0.35s ease,
    border-radius 0.2s ease;
}

.justified-item--loaded .justified-item__img {
  opacity: 1;
}

/* Survol : léger zoom dans le cadre, voile en dégradé et date de prise de vue. */
.justified-item:not(.justified-item--selecting):hover .justified-item__img {
  transform: scale(1.04);
}

.justified-item__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    to bottom,
    rgba(var(--v-theme-pmBlack), var(--pm-alpha-25)) 0%,
    transparent 28%,
    transparent 58%,
    rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)) 100%
  );
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
}

.justified-item__caption {
  position: absolute;
  left: 12px;
  right: 48px;
  bottom: 16px;
  overflow: hidden;
  font-size: var(--pm-text-xs);
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: rgb(var(--v-theme-pmWhite));
  text-shadow: 0 1px 2px rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  opacity: 0;
  transform: translateY(4px);
  pointer-events: none;
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

/* À côté de l'avatar de l'auteur (album partagé), en bas à gauche. */
.justified-item__caption--with-author {
  left: 46px;
}

.justified-item:hover .justified-item__shade,
.justified-item:hover .justified-item__caption {
  opacity: 1;
}

.justified-item:hover .justified-item__caption {
  transform: translateY(0);
}

/* Sélection (PC) : case ronde en haut à gauche, visible au survol ou en mode sélection. */
.justified-check {
  position: absolute;
  top: 10px;
  left: 10px;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 2px solid rgb(var(--v-theme-pmWhite));
  border-radius: 50%;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-35));
  box-shadow: var(--pm-shadow-strong);
  opacity: 0;
  cursor: pointer;
  transition:
    opacity 0.15s ease,
    background 0.15s ease;
}

.justified-check .v-icon {
  opacity: 0;
}

.justified-item:hover .justified-check,
.justified-item--selecting .justified-check {
  opacity: 1;
}

.justified-item--selected .justified-check {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary));
}

.justified-item--selected .justified-check .v-icon {
  opacity: 1;
}

/* Photo cochée : légèrement rétrécie sur fond teinté, comme sur mobile. */
.justified-item--selected {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-18));
}

.justified-item--selected .justified-item__img {
  transform: scale(0.9);
  border-radius: var(--pm-radius-xs);
}

/* Mode réorganisation : consigne et validation, à la place de la barre de commande. */
.voyage-toolbar {
  margin-top: 20px;
  background: rgb(var(--v-theme-surface));
  border-radius: var(--pm-radius-xl);
  border: 1px solid rgba(var(--v-border-color), 0.08);
  box-shadow: var(--pm-shadow-lg);
  padding: 12px 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.voyage-toolbar-reorder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
}

</style>
