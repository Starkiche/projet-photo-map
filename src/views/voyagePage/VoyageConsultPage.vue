<template>
  <div
    class="px-5 d-flex flex-column"
    :class="{ 'voyage-page--with-actions': hasDesktopActions }"
    style="min-height: 100vh"
    ref="mainContainer"
  >
    <!-- Visiteur sans compte (lien partagé vers un album public) : remplace la barre de navigation. -->
    <VisitorBanner v-if="!authStore.isAuthenticated" />
    <v-container fluid class="pa-0 mb-5">
      <div v-if="errorMessage" class="d-flex flex-column align-center justify-center my-12">
        <div class="d-flex flex-row align-center justify-center mb-3">
          <v-icon :icon="mdiAlertCircleOutline" color="red500" size="32" />
          <BaseTypography
            class="mx-3 text-red500 font-weight-bold"
            :text="errorMessage"
            :variant="ITypographyVariant.h2"
          />
        </div>

        <!-- Visiteur : seuls les albums publics sont visibles sans compte. -->
        <template v-if="!authStore.isAuthenticated">
          <BaseTypography
            class="text-medium-emphasis text-center mb-4"
            text="Cet album n'est pas public. Connectez-vous pour le voir si son auteur vous y a donné accès."
            :variant="ITypographyVariant.body1"
          />
          <PmBtn :icon="mdiLoginVariant" text="Se connecter" @click="openVisitorLogin()" />
        </template>
        <PmBtn v-else :icon="mdiKeyboardReturn" text="Retour à la bibliothèque" @click="goToVoyagesList()" />
      </div>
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

        <!-- Bandeau d'actions cohérent (like/commentaires, réorganisation, tabs) —
             remplace l'ancien empilement de v-row indépendants, qui donnait plusieurs bandes
             déconnectées les unes des autres plutôt qu'un seul bloc lisible. -->
        <!-- Masqué s'il n'a rien à montrer (likes et commentaires désactivés, ni réorganisation ni
             onglets Photos / Notes sur PC) : sinon un bloc vide restait affiché. -->
        <div v-if="voyageInfo && showToolbar" class="voyage-toolbar">
          <!-- Masquée si le propriétaire a désactivé à la fois likes et commentaires. -->
          <div v-if="hasInteractions" class="voyage-toolbar-main">
            <div class="d-flex align-center ga-1">
              <LikeButton target-type="voyage" :target-id="voyageInfo.id" />
              <PmBtn variant="text" v-if="!interactions.commentsDisabled" @click="showComments = !showComments">
                <v-icon :icon="mdiCommentOutline" size="20" class="mr-1" />
                <BaseTypography :variant="ITypographyVariant.body2" :text="`Commentaires (${commentsCount})`" />
              </PmBtn>
            </div>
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
              <PmBtn variant="outline" text="Annuler" :disabled="isSavingOrder" @click="cancelReorder()" />
              <PmBtn text="Valider l'ordre" :icon="mdiCheck" :loading="isSavingOrder" @click="saveReorder()" />
            </div>
          </div>
        </div>

        <!-- Barre de tabs (visible uniquement si le voyage a des notes ou est partagé). PC seulement,
             collée en haut au défilement : sur mobile, sélecteur flottant au-dessus du bottom nav
             (.album-tabs-dock, plus bas). -->
        <div v-if="voyageInfo && showNotesTab && !isReordering && !mobile" class="tabs-sticky">
          <v-btn-toggle v-model="activeTab" mandatory color="primary" class="w-100 tabs-bar">
            <v-btn value="photos" class="flex-grow-1" height="44">
              <v-icon :icon="mdiImageMultipleOutline" class="mr-2" />
              <span class="tabs-bar__label">Toutes les photos</span>
            </v-btn>
            <v-btn value="notes" class="flex-grow-1" height="44">
              <v-icon :icon="mdiNoteTextOutline" class="mr-2" />
              <span class="tabs-bar__label">Notes</span>
            </v-btn>
          </v-btn-toggle>
        </div>

        <!-- PC : barre d'actions de l'album (remplace le bouton réglages flottant, gardé sur mobile),
             verticale, fixée à droite et visible en permanence — même style que la barre du
             visualiseur : icône et libellé court, libellé complet au survol. -->
        <div v-if="hasDesktopActions" class="album-actions-bar">
          <!-- Tri : choisi par le créateur, appliqué à tous les visiteurs (qui ne le voient pas). -->
          <v-menu v-if="showSortControls" location="start">
            <template #activator="{ props: menuProps }">
              <button
                v-bind="menuProps"
                type="button"
                class="album-actions-bar__btn"
                :title="`Trier les photos : ${currentSortOption?.label ?? ''}`"
              >
                <v-icon :icon="currentSortOption?.icon ?? mdiSortVariant" size="20" />
                <span class="album-actions-bar__label">Trier</span>
              </button>
            </template>
            <v-list density="compact">
              <v-list-subheader>Trier les photos</v-list-subheader>
              <p class="photos-sort__hint">L'ordre choisi s'applique à tous ceux qui consultent l'album.</p>
              <v-list-item
                v-for="option in PHOTO_SORT_OPTIONS"
                :key="option.value"
                :title="option.label"
                :prepend-icon="option.icon"
                :active="photoSort === option.value"
                @click="setPhotoSort(option.value)"
              />
            </v-list>
          </v-menu>
          <button
            v-if="showSortControls && photoSort === 'custom' && canEditAlbum"
            type="button"
            class="album-actions-bar__btn"
            title="Réorganiser les photos"
            @click="startReorder"
          >
            <v-icon :icon="mdiDrag" size="20" />
            <span class="album-actions-bar__label">Réorganiser</span>
          </button>
          <button
            v-for="action in settingsActions"
            :key="action.key"
            type="button"
            class="album-actions-bar__btn"
            :class="{
              'album-actions-bar__btn--danger': action.danger
            }"
            :title="action.label"
            @click="action.onClick()"
          >
            <v-icon :icon="action.icon" size="20" />
            <span class="album-actions-bar__label">{{ ALBUM_ACTION_SHORT_LABELS[action.key] ?? action.label }}</span>
          </button>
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

          <!-- En-tête de la grille : filtre par auteur (album partagé), tri des photos, et
               « Réorganiser les photos » en tri personnalisé (créateur de l'album). -->
          <div v-if="!isReordering && (photoAuthors.length > 1 || (showSortControls && mobile))" class="photos-head">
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
            <!-- Tri (mobile ; sur PC il est dans la barre d'actions) : choisi par le créateur,
                 appliqué à tous les visiteurs (qui ne le voient pas). -->
            <div v-if="showSortControls && mobile" class="photos-sort">
              <v-menu location="bottom start">
                <template #activator="{ props: menuProps }">
                  <button v-bind="menuProps" type="button" class="photos-sort__btn">
                    <v-icon :icon="mdiSortVariant" size="18" />
                    {{ PHOTO_SORT_OPTIONS.find((o) => o.value === photoSort)?.label }}
                    <v-icon :icon="mdiChevronDown" size="16" />
                  </button>
                </template>
                <v-list density="compact">
                  <v-list-subheader>Trier les photos</v-list-subheader>
                  <p class="photos-sort__hint">L'ordre choisi s'applique à tous ceux qui consultent l'album.</p>
                  <v-list-item
                    v-for="option in PHOTO_SORT_OPTIONS"
                    :key="option.value"
                    :title="option.label"
                    :prepend-icon="option.icon"
                    :active="photoSort === option.value"
                    @click="setPhotoSort(option.value)"
                  />
                </v-list>
              </v-menu>
              <button
                v-if="photoSort === 'custom' && canEditAlbum"
                type="button"
                class="photos-sort__btn"
                @click="startReorder"
              >
                <v-icon :icon="mdiDrag" size="18" />
                Réorganiser les photos
              </button>
            </div>
          </div>

          <!-- Grille mobile style galerie téléphone -->
          <div
            v-if="!isReordering && smAndDown"
            class="mobile-photo-grid"
            :style="{ gridTemplateColumns: `repeat(${mobileColumns}, 1fr)`, gap: mobileColumns === 1 ? '12px' : '2px' }"
            @touchstart.passive="onGridTouchStart"
            @touchmove.passive="onGridTouchMove"
          >
            <!-- Appui long (propriétaire / admin) : mode sélection, comme la galerie du téléphone. -->
            <div
              v-for="(photo, index) in displayedPhotos"
              :key="photo.id"
              class="mobile-photo-item"
              :class="{
                'mobile-photo-item--selecting': selectionMode,
                'mobile-photo-item--selected': selectedIds.includes(photo.id)
              }"
              @touchstart.passive="onItemTouchStart(photo, $event)"
              @touchmove.passive="onItemTouchMove"
              @touchend.passive="cancelLongPress"
              @touchcancel.passive="cancelLongPress"
              @contextmenu.prevent
              @click="onItemClick(photo, index)"
            >
              <v-img
                :src="photo.url || photo.full"
                :alt="photo.title"
                cover
                eager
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
                <v-icon v-if="selectedIds.includes(photo.id)" :icon="mdiCheck" size="16" color="pmWhite" />
              </span>
            </div>
          </div>

          <!-- Masonry desktop -->
          <div v-else-if="!isReordering" class="masonry-container">
            <div v-for="(col, colIndex) in masonryColumns" :key="colIndex" class="masonry-col">
              <div v-for="photo in col" :key="photo.id" class="masonry-item position-relative">
                <!-- PC : case ronde au survol (propriétaire / admin) pour sélectionner, comme sur Google
                     Photos ; en mode sélection, un clic sur la photo la coche au lieu de l'ouvrir. -->
                <div
                  class="masonry-photo-frame"
                  :class="{
                    'masonry-photo-frame--selecting': selectionMode,
                    'masonry-photo-frame--selected': selectedIds.includes(photo.id)
                  }"
                  :style="{ maxWidth: getPhotoDisplayWidth(photo) + 'px', margin: '0 auto' }"
                >
                  <span
                    v-if="photo.addedBy"
                    class="photo-author photo-author--desktop"
                    :title="photo.addedBy.displayName || photo.addedBy.username"
                  >
                    <img v-if="photo.addedBy.avatarUrl" :src="photo.addedBy.avatarUrl" alt="" />
                    <span v-else>{{
                      (photo.addedBy.displayName || photo.addedBy.username).charAt(0).toUpperCase()
                    }}</span>
                  </span>
                  <button
                    v-if="canSelectPhotos && isSelectable(photo)"
                    type="button"
                    class="masonry-check"
                    :aria-label="selectedIds.includes(photo.id) ? 'Désélectionner la photo' : 'Sélectionner la photo'"
                    @click.stop="toggleSelect(photo)"
                  >
                    <v-icon :icon="mdiCheck" size="16" color="pmWhite" />
                  </button>
                  <v-img
                    class="cursor-pointer masonry-photo-img"
                    @click="selectionMode ? isSelectable(photo) && toggleSelect(photo) : openPhoto(photo)"
                    :src="photo.url || photo.full"
                    :alt="photo.title"
                    cover
                    eager
                    @load="onImageSettled"
                    @error="onImageSettled"
                  />
                  <VideoBadge v-if="photo.type === 'video'" :duration="photo.duration" />
                  <span
                    v-if="restrictedBadge(photo)"
                    class="photo-visibility-badge photo-visibility-badge--desktop"
                    :title="restrictedBadge(photo)!.label"
                  >
                    <v-icon :icon="restrictedBadge(photo)!.icon" size="14" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </template>

        <!-- Vue "Notes" -->
        <template v-else-if="activeTab === 'notes' && voyageInfo">
          <VoyageNotes
            :photos="photos"
            :voyage-info="voyageInfo"
            :all-adresses="allAdresses"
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
    <AlbumSettingsFab v-if="showSettingsMenu && mobile" :actions="settingsActions" />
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
  mdiCommentOutline,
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
import CommentThread from '@/components/app/social/CommentThread.vue'
import LikeButton from '@/components/app/social/LikeButton.vue'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import { getPhotoDisplayWidth } from '@/helpers/Photo.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IPhoto } from '@/interfaces/IPhoto'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import ModalDeletePhotos from './components/ModalDeletePhotos.vue'
import { useLoaderStore } from '@/stores/loaderStore'
import {
  mdiAlertCircleOutline,
  mdiChevronDown,
  mdiKeyboardReturn,
  mdiLoginVariant,
  mdiSortCalendarAscending,
  mdiSortCalendarDescending,
  mdiSortVariant,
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
import AlbumSettingsFab, { type IAlbumSettingsAction } from './components/AlbumSettingsFab.vue'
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
import ModalPhoneUpload from './components/ModalPhoneUpload.vue'
import ModalEditVoyage from './components/ModalEditVoyage.vue'
import { useAuthStore } from '@/stores/authStore'
import { useFabLayoutStore } from '@/stores/fabLayoutStore'
import { useMobileProfileTabsOffset } from '@/composables/utils/useProfileNavItems'
import { useComments } from '@/composables/social/useComments'
import { reorderVoyagePhotosEndpoint, setVoyagePhotoSortEndpoint } from '@/services/voyageService'
import useToast from '@/composables/utils/useToast'
import { useBackToClose } from '@/composables/utils/modalHistory'

const route = useRoute()
const { mdAndDown, mobile } = useDisplay()
// Une seule largeur « mobile » (BREAKPOINTS, assets/styles/designTokens.ts).
const smAndDown = mobile
const mobileProfileTabsOffset = useMobileProfileTabsOffset()
// Hauteur des onglets Photos / Notes (mobile) : plus compacts que la barre du profil (48px).
const ALBUM_MOBILE_TABS_HEIGHT = 36
const { mobileColumns, onGridTouchStart, onGridTouchMove } = usePhotoGrid()
const authStore = useAuthStore()
const notificationsStore = useNotificationsStore()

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
// Likes / commentaires désactivés par le propriétaire (ModalEditVoyage.vue) : LikeButton et
// CommentThread se masquent d'eux-mêmes, le bouton "Commentaires" ci-dessus aussi.
const { settings: interactions } = useInteractionSettings(
  computed(() => 'voyage' as const),
  computed(() => voyageInfo.value?.id ?? 0)
)
// Barre likes / commentaires : seulement si au moins l'un des deux est actif. Bloc entier (barre,
// réorganisation, onglets Photos / Notes sur PC) masqué s'il n'a plus rien à montrer.
// Visiteur sans compte (lien de partage d'un album public) : ni likes ni commentaires, réservés aux membres.
const hasInteractions = computed(
  () => authStore.isAuthenticated && (!interactions.value.likesDisabled || !interactions.value.commentsDisabled)
)
const showToolbar = computed(() => hasInteractions.value || isReordering.value)

const hasNotes = computed(() => voyageInfo.value?.notes !== undefined)
// Album partagé : l'onglet Notes est toujours là (chaque membre peut écrire les siennes).
const showNotesTab = computed(() => hasNotes.value || !!voyageInfo.value?.isShared)
const showMobileTabsDock = computed(() => mobile.value && showNotesTab.value && !isReordering.value)
// Juste au-dessus du bottom nav (56px) et de AppProfileMobileTabs.vue quand elle est affichée
// (album de quelqu'un d'autre) — les deux n'existent que connecté ; sinon, collée au bas de l'écran.
const mobileTabsDockBottom = computed(() =>
  authStore.isAuthenticated ? `${56 + mobileProfileTabsOffset.value}px` : '0px'
)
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
  const nav = authStore.isAuthenticated ? 56 + mobileProfileTabsOffset.value : 0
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
  displayedPhotos.value.forEach((photo) => {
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
const showSettingsMenu = computed(
  () => (canEditAlbum.value || canDeleteFromAlbum.value || isMember.value) && !isReordering.value
)

// Barre Photos / Notes (mobile) : déclarée au layout pour que tous les boutons flottants se placent
// juste au-dessus (`--fab-bottom`, AppLayoutDefault.vue), retirée en quittant la page. Placé après
// la déclaration de isReordering, lu immédiatement par showMobileTabsDock.
const { setBottomBar } = useFabLayoutStore()
watch(showMobileTabsDock, (shown) => setBottomBar('album-tabs', shown ? ALBUM_MOBILE_TABS_HEIGHT : 0), {
  immediate: true
})
onUnmounted(() => setBottomBar('album-tabs', 0))
// Actions du bouton de réglages (AlbumSettingsFab), dans l'ordre de l'arc : du haut vers la gauche,
// les suppressions en dernier.
const settingsActions = computed<IAlbumSettingsAction[]>(() => {
  const actions: IAlbumSettingsAction[] = []
  if (canEditAlbum.value) {
    actions.push({ key: 'edit', label: "Modifier les infos de l'album", icon: mdiPencil, onClick: editVoyage })
    actions.push({ key: 'add', label: 'Ajouter des photos & vidéos', icon: mdiPlus, onClick: addPhotos })
    actions.push({
      key: 'members',
      label: voyageInfo.value?.isShared ? "Membres de l'album" : 'Partager avec des membres',
      icon: mdiAccountMultiplePlusOutline,
      onClick: openMembersModal
    })
    // Un album partagé n'est pas duplicable.
    if (!voyageInfo.value?.isShared) {
      actions.push({
        key: 'duplicate',
        label: "Dupliquer l'album",
        icon: mdiContentDuplicate,
        onClick: openDuplicateModal
      })
    }
    // Une fois les notes créées, elles se modifient bloc par bloc dans l'onglet Notes
    // (VoyageNotes.vue) : l'action ne sert plus qu'à les ajouter la première fois.
    if (!hasNotes.value) {
      actions.push({ key: 'notes', label: 'Ajouter des notes', icon: mdiNoteTextOutline, onClick: createNotesTab })
    }
  }
  // Membre d'un album partagé : ses photos, la liste des membres (et quitter l'album).
  if (isMember.value) {
    actions.push({ key: 'add', label: 'Ajouter mes photos', icon: mdiPlus, onClick: addPhotos })
    actions.push({
      key: 'members',
      label: "Membres de l'album",
      icon: mdiAccountMultipleOutline,
      onClick: openMembersModal
    })
  }
  if (canDeleteFromAlbum.value && hasNotes.value) {
    actions.push({
      key: 'delete-notes',
      label: 'Supprimer les notes',
      icon: mdiNoteRemoveOutline,
      danger: true,
      onClick: openDeleteNotesModal
    })
  }
  if (canDeleteFromAlbum.value) {
    actions.push({
      key: 'delete',
      label: "Supprimer l'album",
      icon: mdiTrashCanOutline,
      danger: true,
      onClick: openDeleteVoyageModal
    })
  }
  return actions
})
// ─── Barre d'actions PC (remplace le bouton réglages flottant, gardé sur mobile) ──────────
// Libellé court sous l'icône (barre étroite) ; le libellé complet s'affiche au survol (title).
const ALBUM_ACTION_SHORT_LABELS: Record<string, string> = {
  edit: 'Modifier',
  add: 'Ajouter',
  members: 'Membres',
  duplicate: 'Dupliquer',
  notes: 'Notes',
  'delete-notes': 'Suppr. notes',
  delete: 'Supprimer'
}
const currentSortOption = computed(() => PHOTO_SORT_OPTIONS.find((o) => o.value === photoSort.value) ?? null)
const hasDesktopActions = computed(
  () => !mobile.value && !isReordering.value && (showSettingsMenu.value || showSortControls.value)
)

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

// Écran de chargement masqué dès que les premières images sont là (pas les 300 de l'album) : le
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
      // La limite (300, 600 si le créateur est Premium) porte sur l'album dans son ensemble : le modal a besoin de
      // connaître ce qui existe déjà pour calculer la marge restante (pas de limite de taille).
      existingPhotosCount: photos.value.length,
      maxPhotos: voyageInfo.value?.photoLimit ?? PLAN_LIMITS.free.photosPerAlbum,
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
// visiteurs (plus récentes d'abord par défaut) ─────
type PhotoSort = 'custom' | 'date-desc' | 'date-asc'
const PHOTO_SORT_OPTIONS: { value: PhotoSort; label: string; icon: string }[] = [
  { value: 'custom', label: 'Ordre personnalisé', icon: mdiDrag },
  { value: 'date-desc', label: 'Plus récentes d’abord', icon: mdiSortCalendarDescending },
  { value: 'date-asc', label: 'Plus anciennes d’abord', icon: mdiSortCalendarAscending }
]
const photoSort = computed<PhotoSort>(() => voyageInfo.value?.photoSort ?? 'date-desc')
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
    // Cette route (/album/:folder) ne porte pas de paramètre `:username` — AppProfileSidebar.vue/
    // AppProfileMobileTabs.vue (affichées ici, cf. meta.showProfileSidebar) ont besoin de connaître
    // le propriétaire par un autre biais pour savoir vers quel profil pointer leurs liens.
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
  } catch {
    // N'importe quel échec de chargement (album privé, inexistant, erreur réseau...) doit
    // afficher l'écran d'erreur dédié — un filtre trop étroit sur le message d'erreur laissait
    // passer certains cas (ex. album privé/inexistant : voir services/voyageService.ts) sans
    // jamais positionner errorMessage, avec `voyageInfo`/`photos` restés à leurs valeurs par
    // défaut affichées comme si l'album existait réellement.
    loaderStore.hide()
    isAlbumLoading.value = false
    errorMessage.value = "Cet album n'existe pas ou n'a pas pu être récupéré"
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
// Appui long sur une photo : entre en mode sélection avec cette photo cochée ; ensuite un appui
// coche / décoche. Supprimer est proposé dès qu'au moins une photo est cochée ; plus aucune
// photo cochée : on sort du mode. Réservé à qui peut supprimer (propriétaire ou admin).
const LONG_PRESS_MS = 450
const selectionMode = ref(false)
const selectedIds = ref<number[]>([])
let longPressTimer: ReturnType<typeof setTimeout> | null = null
let longPressOrigin = { x: 0, y: 0 }
// Le "click" qui suit un appui long ne doit pas décocher la photo qu'on vient de cocher.
let suppressNextClick = false

// Sélection : créateur / admin (toutes les photos), membre d'un album partagé (les siennes).
const canSelectPhotos = computed(() => (canDeleteFromAlbum.value || isMember.value) && !isReordering.value)
const isSelectable = (photo: IPhoto) => canDeleteFromAlbum.value || isPhotoMine(photo)
const selectablePhotos = computed(() => displayedPhotos.value.filter(isSelectable))
// Déplacer / copier : seulement ses propres photos.
const canTransferSelected = computed(() =>
  photos.value.filter((p) => selectedIds.value.includes(p.id)).every(isPhotoMine)
)

// PC (case au survol, clic en mode sélection) : coche / décoche ; plus rien de coché = fin du mode.
const toggleSelect = (photo: IPhoto) => {
  selectionMode.value = true
  selectedIds.value = selectedIds.value.includes(photo.id)
    ? selectedIds.value.filter((id) => id !== photo.id)
    : [...selectedIds.value, photo.id]
  if (!selectedIds.value.length) exitSelection()
}

const cancelLongPress = () => {
  if (longPressTimer) clearTimeout(longPressTimer)
  longPressTimer = null
}

const onItemTouchStart = (photo: IPhoto, e: TouchEvent) => {
  cancelLongPress()
  if (!canSelectPhotos.value || selectionMode.value || e.touches.length > 1 || !isSelectable(photo)) return
  longPressOrigin = { x: e.touches[0]?.clientX ?? 0, y: e.touches[0]?.clientY ?? 0 }
  longPressTimer = setTimeout(() => {
    longPressTimer = null
    selectionMode.value = true
    selectedIds.value = [photo.id]
    suppressNextClick = true
    navigator.vibrate?.(15)
  }, LONG_PRESS_MS)
}

// Le doigt bouge (défilement, pincement) : ce n'est pas un appui long.
const onItemTouchMove = (e: TouchEvent) => {
  const touch = e.touches[0]
  if (!longPressTimer || !touch) return
  if (e.touches.length > 1 || Math.hypot(touch.clientX - longPressOrigin.x, touch.clientY - longPressOrigin.y) > 10) {
    cancelLongPress()
  }
}

const exitSelection = () => {
  selectionMode.value = false
  selectedIds.value = []
}

// Mobile : « retour » quitte la sélection au lieu de quitter la page.
useBackToClose(() => mobile.value && selectionMode.value, exitSelection)

const onItemClick = (photo: IPhoto, index: number) => {
  if (suppressNextClick) {
    suppressNextClick = false
    return
  }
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

// Photos supprimées ou déplacées hors de l'album (sélection ou visualiseur) : retirées de la
// grille ; si la couverture est partie, le backend en a choisi une autre, on relit l'album.
const removePhotosFromGrid = async (removed: IPhoto[]) => {
  const removedIds = new Set(removed.map((p) => p.id))
  photos.value = photos.value.filter((p) => !removedIds.has(p.id))
  if (removed.some((p) => p.isMain || (!!voyageInfo.value?.picture && p.url === voyageInfo.value.picture))) {
    voyageInfo.value = await getVoyageBannerInfos(folder.value).catch(() => voyageInfo.value)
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
  photos.value = photos.value.map((p) => (p.id === updatedPhoto.id ? { ...p, ...updatedPhoto } : p))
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
  const sharedPhotoId = route.query.photo
  if (typeof sharedPhotoId === 'string' && sharedPhotoId) {
    pendingDeepLink.value = { openPhotoDbId: sharedPhotoId }
    const query = { ...route.query }
    delete query.photo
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
/* Onglets Photos / Notes (mobile) : copie du style de AppProfileMobileTabs.vue, `bottom` posé en
   inline style (au-dessus du bottom nav et, le cas échéant, de la barre d'onglets du profil). */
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

/* Tri centré sous la barre des likes / commentaires (avec de l'air), filtre par auteur au-dessus. */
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

.photos-sort {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
}

.photos-sort__btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-surface));
  color: inherit;
  font-size: var(--pm-text-sm);
  font-weight: 700;
  cursor: pointer;
}

.photos-sort__btn:hover {
  border-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-primary));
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

.masonry-item {
  margin-bottom: 20px;
}

/* Coins arrondis + ombre discrète au repos, accentuée + léger soulèvement au survol — les
   vignettes n'avaient jusque-là aucun chrome (bord net, aucun retour visuel au survol). */
.masonry-photo-frame {
  position: relative;
  border-radius: var(--pm-radius-md);
  overflow: hidden;
  box-shadow: var(--pm-shadow-md);
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

/* Sélection (PC) : case ronde en haut à gauche, visible au survol ou en mode sélection. */
.masonry-check {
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

.masonry-check .v-icon {
  opacity: 0;
}

.masonry-photo-frame:hover .masonry-check,
.masonry-photo-frame--selecting .masonry-check {
  opacity: 1;
}

.masonry-photo-frame--selected .masonry-check {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary));
}

.masonry-photo-frame--selected .masonry-check .v-icon {
  opacity: 1;
}

.masonry-photo-img {
  transition: transform 0.15s ease;
}

/* Photo cochée : légèrement rétrécie sur fond teinté, comme sur mobile. */
.masonry-photo-frame--selected {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-18));
}

.masonry-photo-frame--selected .masonry-photo-img {
  transform: scale(0.92);
  border-radius: var(--pm-radius-sm);
}

.masonry-photo-frame:hover {
  transform: translateY(-3px);
  box-shadow: var(--pm-shadow-lg);
}

/* Bandeau d'actions "carte élevée" — même langage que .voyage-header-card
   (VoyageConsultActionBar.vue) : ombre douce + coins généreux plutôt qu'une bordure fine, pour
   remplacer l'ancien empilement de v-row indépendants (like/commentaires, réglages, compte de
   photos, tabs) qui donnait plusieurs bandes déconnectées les unes des autres. */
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

/* PC : barre d'actions de l'album, même style que la barre verticale du visualiseur
   (ModalOpenPhoto.vue), à l'horizontale ; collante en haut au défilement. */
/* Menu de tri : le choix vaut pour tous les visiteurs de l'album */
.photos-sort__hint {
  max-width: 260px;
  margin: 0 16px 6px;
  font-size: var(--pm-text-xs);
  line-height: 1.35;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* PC : barre d'actions verticale, fixée à droite (sous la barre de navigation), toujours visible ;
   la page lui réserve sa largeur. Défile elle-même si l'écran est trop bas. */
.voyage-page--with-actions {
  padding-right: 128px !important;
}

.album-actions-bar {
  position: fixed;
  top: 16px;
  right: 16px;
  z-index: 5;
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 96px;
  max-height: calc(100vh - 120px);
  overflow-y: auto;
  padding: 8px 6px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-surface), var(--pm-alpha-75));
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(var(--v-border-color), 0.15);
  box-shadow: var(--pm-shadow-lg);
  color: rgb(var(--v-theme-on-surface));
  scrollbar-width: none;
}

.album-actions-bar__btn {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 4px;
  border: none;
  border-radius: var(--pm-radius-md);
  background: none;
  color: inherit;
  cursor: pointer;
  transition: background 0.15s ease;
}

.album-actions-bar__btn:hover {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.album-actions-bar__btn--danger {
  color: rgb(var(--v-theme-error));
}

.album-actions-bar__label {
  font-size: var(--pm-text-xs);
  font-weight: 600;
  line-height: 1.2;
  text-align: center;
}

.voyage-toolbar-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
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

/* PC : carte des onglets Photos / Notes, collée en haut au défilement (à la hauteur de la barre
   d'actions de droite), au-dessus des photos. */
.tabs-sticky {
  position: sticky;
  top: 16px;
  z-index: 4;
  margin-top: 16px;
  padding: 8px;
  border: 1px solid rgba(var(--v-border-color), 0.08);
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-lg);
}

/* Sélecteur segmenté : fond légèrement teinté, sans contour, à la hauteur exacte des boutons (le
   v-btn-toggle, plus haut, laissait dépasser une bande en bas) ; l'onglet actif remplit sa moitié
   jusqu'aux coins arrondis. */
.tabs-bar {
  height: 44px !important;
  border: none !important;
  border-radius: var(--pm-radius-md) !important;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  overflow: hidden;
}

.tabs-bar .v-btn {
  border-radius: 0 !important;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-90));
}

/* Onglet actif : fond primary plein, texte et icône blancs (rgb(var(--v-theme-pmWhite)), le "white" du thème sombre
   est foncé). */
.tabs-bar .v-btn--active {
  background: rgb(var(--v-theme-primary)) !important;
  color: rgb(var(--v-theme-pmWhite)) !important;
}

.tabs-bar .v-btn--active .v-btn__overlay {
  opacity: 0;
}

.tabs-bar__label {
  font-size: var(--pm-text-md);
  font-weight: 600;
}

@media (max-width: 559px) {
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
