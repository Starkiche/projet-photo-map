<template>
  <!-- Mobile : la barre de défilement rapide est posée par-dessus les photos (pas de marge à droite) ;
       PC : marge pour qu'elle ne masque pas la dernière colonne. -->
  <div class="pa-2 pa-md-4 pr-md-10">
    <!-- Résultats d'une recherche : pas d'en-tête, le bandeau « Résultats de la recherche » à la place. -->
    <MyPhotosHero v-if="!hasFilter" :dates="dates" :mobile="mobile" />

    <!-- Recherche (personnes, tags) derrière le bouton loupe : ici, ce qui est recherché. -->
    <MyPhotosResultsBar v-if="hasFilter" :search-route="searchRoute" :filter="filter" />

    <EmptyState
      v-if="hasError"
      :icon="mdiImageOffOutline"
      title="Impossible de charger tes photos"
      subtitle="Vérifie ta connexion puis réessaie."
      cta-text="Réessayer"
      @cta-click="reload"
    />
    <!-- Personne sans photo (visages pas encore reconnus, ou combinée à un tag). -->
    <EmptyState
      v-else-if="isEmpty && filter.person"
      :icon="mdiAccountSearchOutline"
      :title="personEmptyTitle"
      cta-text="Voir toutes mes photos"
      @cta-click="setFilter({ person: undefined })"
    />
    <!-- Filtre sans résultat (plus aucune photo avec ce tag, ou toutes taguées). -->
    <EmptyState
      v-else-if="isEmpty && hasFilter"
      :icon="filter.untagged ? mdiTagCheckOutline : mdiTagOffOutline"
      :title="filter.untagged ? 'Toutes tes photos ont un tag' : `Aucune photo avec le tag « ${filter.tag} »`"
      cta-text="Voir toutes mes photos"
      @cta-click="setFilter({})"
    />
    <!-- Compte sans photo : quoi faire ensuite, selon qu'il a déjà des albums (vides) ou non. Bouton
         affiché une fois le nombre d'albums connu. -->
    <EmptyState
      v-else-if="isEmpty"
      :icon="mdiImageMultipleOutline"
      title="Aucune photo pour l'instant"
      :subtitle="
        albumCount
          ? 'Ajoute des photos à tes albums : elles apparaîtront toutes ici, de la plus récente à la plus ancienne.'
          : 'Crée un album et ajoutes-y tes photos : elles apparaîtront toutes ici, de la plus récente à la plus ancienne.'
      "
      :cta-text="albumCount === null ? undefined : albumCount ? 'Ajouter des photos' : 'Créer mon premier album'"
      :cta-icon="albumCount ? mdiImagePlusOutline : mdiPlus"
      @cta-click="onEmptyCta"
    />

    <!-- Liste pas encore arrivée : quelques cases grises qui scintillent, à la place de la grille. -->
    <div
      v-else-if="isLoading && !ids.length"
      class="my-photos-skeleton mt-2"
      :style="{ gridTemplateColumns: `repeat(${layout.columns}, 1fr)`, gap: `${layout.gap}px` }"
    >
      <SkeletonBlock v-for="n in layout.columns * 3" :key="n" aspect-ratio="1" radius="0" />
    </div>

    <!-- Grille : toute la hauteur est réservée d'avance (une case grise par photo), seuls les mois
         et les cases à l'écran existent vraiment dans la page (cf. myPhotosLayout.ts). -->
    <div ref="gridEl" class="position-relative" :style="{ height: `${layout.totalHeight}px` }">
      <div
        v-for="section in shownSections"
        :key="section.key"
        class="position-absolute d-flex align-end ga-2 pb-2 pm-text-lg font-weight-bold"
        :style="{ top: `${section.top}px`, left: 0, right: 0, height: `${SECTION_HEADER_HEIGHT}px` }"
      >
        <!-- Mode sélection : coche tout le mois d'un coup. -->
        <button
          v-if="selectionMode"
          type="button"
          class="my-photos-check my-photos-check--section"
          :class="{ 'is-selected': isSectionSelected(section) }"
          :aria-label="isSectionSelected(section) ? `Désélectionner ${section.label}` : `Sélectionner ${section.label}`"
          @click="toggleSection(section)"
        >
          <v-icon :icon="mdiCheck" size="14" color="pmWhite" />
        </button>
        {{ section.label }}
      </div>
      <!-- Appui long (mobile, puis glisser pour cocher les suivantes) ou case ronde au survol (PC) :
           mode sélection, comme dans un album. -->
      <div
        v-for="cell in shownCells"
        :key="ids[cell.index]"
        role="button"
        tabindex="0"
        class="my-photos-cell"
        :class="{ 'is-selecting': selectionMode, 'is-selected': isSelected(cell.index) }"
        :style="{
          width: `${layout.cellSize}px`,
          height: `${layout.cellSize}px`,
          transform: `translate(${cell.left}px, ${cell.top}px)`
        }"
        :aria-label="photoAt(cell.index)?.title || 'Photo'"
        :data-select-index="cell.index"
        @click="onCellClick(cell.index, $event)"
        @keydown.enter="onCellClick(cell.index)"
        @contextmenu="mobile && $event.preventDefault()"
      >
        <template v-if="photoAt(cell.index)">
          <img
            :src="imageOf(photoAt(cell.index)!)"
            alt=""
            decoding="async"
            draggable="false"
            @load="($event.target as HTMLImageElement).classList.add('is-loaded')"
          />
          <VideoBadge v-if="photoAt(cell.index)!.type === 'video'" :duration="photoAt(cell.index)!.duration" />
          <!-- Photo restreinte (abonnés / privé), comme dans la grille d'un album. -->
          <span
            v-if="restrictedBadge(photoAt(cell.index)!)"
            class="my-photos-cell__visibility"
            :title="restrictedBadge(photoAt(cell.index)!)!.label"
          >
            <v-icon :icon="restrictedBadge(photoAt(cell.index)!)!.icon" size="12" />
          </span>
        </template>
        <button
          v-if="!mobile || selectionMode"
          type="button"
          class="my-photos-check my-photos-check--cell"
          :aria-label="isSelected(cell.index) ? 'Désélectionner la photo' : 'Sélectionner la photo'"
          @click.stop="toggleSelect(cell.index, $event)"
        >
          <v-icon :icon="mdiCheck" size="16" color="pmWhite" />
        </button>
      </div>
    </div>

    <ScrollToTopButton v-if="ids.length" />
    <!-- Résultats d'une recherche : on y revient par le bandeau du haut, plus par ce bouton. -->
    <MyPhotosSearchFab v-if="!hasFilter" :to="searchRoute" />

    <MyPhotosScrubber
      v-if="ids.length"
      :layout="layout"
      :scroll-top="scrollTop"
      :max-scroll="maxScroll"
      :grid-offset="gridOffset"
      :track-top="trackTop"
      :track-height="trackHeight"
      :mobile="mobile"
      @seek="seek"
    />

    <!-- Mode sélection : même barre et mêmes actions que dans un album (VoyageConsultPage.vue), sur
         des photos qui peuvent venir de plusieurs albums. -->
    <Transition name="selection-bar">
      <div v-if="selectionMode" class="selection-bar">
        <PmIconBtn
          :icon="mdiClose"
          label="Quitter la sélection"
          :size="mobile ? 'md' : 'lg'"
          tone="light"
          class="selection-bar__btn"
          @click="exitSelection()"
        />
        <span
          class="selection-bar__count"
          :aria-label="`${selected.size} photo${selected.size > 1 ? 's' : ''} sélectionnée${selected.size > 1 ? 's' : ''}`"
        >
          {{ selected.size.toLocaleString('fr-FR') }}
        </span>
        <PmIconBtn
          :icon="allSelected ? mdiCheckboxMultipleBlankOutline : mdiCheckboxMultipleMarkedOutline"
          :label="allSelected ? 'Tout désélectionner' : 'Tout sélectionner'"
          :size="mobile ? 'md' : 'lg'"
          tone="light"
          class="selection-bar__btn ml-1"
          @click="toggleSelectAll()"
        />
        <span class="flex-grow-1" />
        <PmIconBtn
          :icon="mdiFolderMoveOutline"
          label="Déplacer ou copier les photos sélectionnées"
          :size="mobile ? 'md' : 'lg'"
          tone="light"
          class="selection-bar__btn"
          :disabled="!selected.size || isPreparing"
          @click="openTransferSelected()"
        />
        <PmIconBtn
          :icon="mdiEyeOutline"
          label="Changer la visibilité des photos sélectionnées"
          :size="mobile ? 'md' : 'lg'"
          tone="light"
          class="selection-bar__btn"
          :disabled="!selected.size || isPreparing"
          @click="openVisibilitySelected()"
        />
        <PmIconBtn
          :icon="mdiTagMultipleOutline"
          label="Ajouter ou retirer des tags sur les photos sélectionnées"
          :size="mobile ? 'md' : 'lg'"
          tone="light"
          class="selection-bar__btn"
          :disabled="!selected.size || isPreparing"
          @click="openTagsSelected()"
        />
        <PmIconBtn
          :icon="mdiCalendarEditOutline"
          label="Changer la date des photos sélectionnées"
          :size="mobile ? 'md' : 'lg'"
          tone="light"
          class="selection-bar__btn"
          :disabled="!selected.size || isPreparing"
          @click="openDateSelected()"
        />
        <PmIconBtn
          :icon="mdiTrashCanOutline"
          label="Supprimer les photos sélectionnées"
          :size="mobile ? 'md' : 'lg'"
          tone="light"
          class="selection-bar__btn selection-bar__btn--danger"
          :disabled="!selected.size || isPreparing"
          @click="openDeleteSelected()"
        />
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import EmptyState from '@/components/app/EmptyState.vue'
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import VideoBadge from '@/components/app/VideoBadge.vue'
import {
  computeMyPhotosLayout,
  SECTION_HEADER_HEIGHT,
  visibleCells,
  visibleSections,
  type IMyPhotosSection
} from '@/composables/photos/myPhotosLayout'
import { useMyPhotosGallery } from '@/composables/photos/useMyPhotosGallery'
import { useLongPressSelect } from '@/composables/photos/useLongPressSelect'
import useToast from '@/composables/utils/useToast'
import { useScrollRestore } from '@/composables/utils/scrollRestore'
import { useBackToClose } from '@/composables/utils/modalHistory'
import type { IPhoto } from '@/interfaces/IPhoto'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { getAllVoyagesFromDataVoyages, type PhotoVisibility, type TransferMode } from '@/services/voyageService'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import ModalOpenPhoto from '@/views/mainPicturesPage/components/ModalOpenPhoto.vue'
import MyPhotosHero from '@/views/myPhotosPage/components/MyPhotosHero.vue'
import MyPhotosResultsBar from '@/views/myPhotosPage/components/MyPhotosResultsBar.vue'
import MyPhotosSearchFab from '@/views/myPhotosPage/components/MyPhotosSearchFab.vue'
import { useFaceScanStore } from '@/stores/faceScanStore'
import { usePeopleList } from '@/composables/faces/usePeopleList'
import MyPhotosScrubber from '@/views/myPhotosPage/components/MyPhotosScrubber.vue'
import ModalPhotoTagsBulk from '@/views/voyagePage/components/ModalPhotoTagsBulk.vue'
import type { IMyPhotosFilter } from '@/services/photosService'
import type { IBulkTagsResult } from '@/services/photoTagsService'
import { useRoute } from 'vue-router'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import ModalDeletePhotos from '@/views/voyagePage/components/ModalDeletePhotos.vue'
import ModalPhotoDate from '@/views/voyagePage/components/ModalPhotoDate.vue'
import ModalPhotoVisibility from '@/views/voyagePage/components/ModalPhotoVisibility.vue'
import ModalTransferPhotos from '@/views/voyagePage/components/ModalTransferPhotos.vue'
import { photoVisibilityOption } from '@/views/voyagePage/constants/photoVisibility'
import {
  mdiAccountSearchOutline,
  mdiCheck,
  mdiCheckboxMultipleBlankOutline,
  mdiCheckboxMultipleMarkedOutline,
  mdiClose,
  mdiCalendarEditOutline,
  mdiEyeOutline,
  mdiFolderMoveOutline,
  mdiImageMultipleOutline,
  mdiImageOffOutline,
  mdiImagePlusOutline,
  mdiPlus,
  mdiTagCheckOutline,
  mdiTagMultipleOutline,
  mdiTagOffOutline,
  mdiTrashCanOutline
} from '@mdi/js'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useDisplay } from 'vuetify'

// Délai sans défilement avant de charger les photos à l'écran (un glissement rapide jusqu'en
// 2021 ne charge rien entre les deux).
const SETTLE_DELAY_MS = 150
// Visualiseur : photos voisines ouvertes avec la photo cliquée (≤ 300, plafond d'un appel).
const VIEWER_WINDOW = 120
// Hauteur laissée libre en bas de la barre de défilement rapide pour ScrollToTopButton et, au-dessus,
// le bouton Rechercher (56px chacun, 66px d'un étage à l'autre, posés à 12px du bas de la zone de
// défilement sur mobile, 24px sur PC) + une marge.
const SCROLL_TO_TOP_SPACE = 158

const { mobile } = useDisplay()
const loaderStore = useLoaderStore()
const modalStore = useModalStore()
const authStore = useAuthStore()
const toast = useToast()
const {
  ids,
  dates,
  photos,
  isLoading,
  hasError,
  loadIndex,
  ensureLoaded,
  removePhotos,
  forgetPhotos,
  patchPhotos,
  onPhotoMoved,
  onPhotoDeleted,
  onPhotoUpdated
} = useMyPhotosGallery()

const gridEl = ref<HTMLElement>()
const gridWidth = ref(0)
// Défilement de #main (conteneur de défilement de toutes les pages, AppLayoutDefault.vue).
const scrollTop = ref(0)
const viewportHeight = ref(0)
const maxScroll = ref(0)
// Position de la grille dans la page défilante, et zone de la barre de défilement rapide.
const gridOffset = ref(0)
const trackTop = ref(0)
const trackHeight = ref(0)

const layout = computed(() => computeMyPhotosLayout(dates.value, gridWidth.value, mobile.value))

// Zone affichée (dans la grille), plus une demi-hauteur d'écran de marge au-dessus et en dessous.
const range = computed(() => {
  const from = scrollTop.value - gridOffset.value
  const margin = viewportHeight.value / 2
  return { from: from - margin, to: from + viewportHeight.value + margin }
})
const shownSections = computed(() => visibleSections(layout.value, range.value.from, range.value.to))
const shownCells = computed(() => visibleCells(layout.value, range.value.from, range.value.to))

// ── Compte sans photo ──
const isEmpty = computed(() => !isLoading.value && !hasError.value && !ids.value.length)
// Nombre de ses albums (null tant qu'inconnu) : « Créer mon premier album » ou, s'il en a déjà
// (vides), « Ajouter des photos » vers sa bibliothèque. Demandé seulement quand il n'a aucune photo.
const albumCount = ref<number | null>(null)
watch(isEmpty, async (empty) => {
  if (!empty || albumCount.value !== null || !authStore.currentUsername) return
  try {
    albumCount.value = (await getAllVoyagesFromDataVoyages(authStore.currentUsername)).length
  } catch {
    albumCount.value = 0
  }
})

const onEmptyCta = () => {
  const username = authStore.currentUsername
  if (!username) return
  router.push({ name: albumCount.value ? RouteName.VOYAGES : RouteName.ADD_ALBUM, params: { username } })
}

const photoAt = (index: number): IPhoto | undefined => {
  const dbId = ids.value[index]
  return dbId === undefined ? undefined : photos.get(dbId)
}
const imageOf = (photo: IPhoto) => photo.gridThumb || photo.thumb || photo.url
const restrictedBadge = (photo: IPhoto) =>
  !photo.albumShared && photo.visibility && photo.visibility !== 'public'
    ? photoVisibilityOption(photo.visibility)
    : null

let mainEl: HTMLElement | null = null
let settleTimer: ReturnType<typeof setTimeout> | null = null
let frame = 0

const measure = () => {
  if (!mainEl || !gridEl.value) return
  const mainRect = mainEl.getBoundingClientRect()
  gridWidth.value = gridEl.value.clientWidth
  scrollTop.value = mainEl.scrollTop
  viewportHeight.value = mainEl.clientHeight
  maxScroll.value = Math.max(0, mainEl.scrollHeight - mainEl.clientHeight)
  gridOffset.value = gridEl.value.getBoundingClientRect().top - mainRect.top + mainEl.scrollTop
  // Mobile : la barre démarre sous la cloche de la bannière du haut (AppMobileHeader.vue).
  const trackStart = mobile.value ? 60 : 8
  trackTop.value = mainRect.top + trackStart
  // Et s'arrête au-dessus des boutons Rechercher et « remonter en haut » (en bas à droite).
  trackHeight.value = mainEl.clientHeight - trackStart - SCROLL_TO_TOP_SPACE
}

// Photos à l'écran (plus une hauteur d'écran de marge de chaque côté) : détail demandé au serveur.
const loadVisible = () => {
  const from = scrollTop.value - gridOffset.value
  const cells = visibleCells(layout.value, from - viewportHeight.value, from + 2 * viewportHeight.value)
  void ensureLoaded(cells.map((c) => ids.value[c.index]).filter((id): id is number => id !== undefined))
}

const onScroll = () => {
  if (!frame) {
    frame = requestAnimationFrame(() => {
      frame = 0
      if (mainEl) scrollTop.value = mainEl.scrollTop
    })
  }
  if (settleTimer) clearTimeout(settleTimer)
  settleTimer = setTimeout(loadVisible, SETTLE_DELAY_MS)
}

const seek = (top: number) => {
  if (mainEl) mainEl.scrollTop = top
}

const openPhoto = async (index: number) => {
  const start = Math.max(0, index - VIEWER_WINDOW)
  const windowIds = ids.value.slice(start, index + VIEWER_WINDOW + 1)
  await ensureLoaded(windowIds)
  const clicked = ids.value[index]
  const list = windowIds.map((id) => photos.get(id)).filter((p): p is IPhoto => !!p)
  const startIndex = list.findIndex((p) => p.dbId === clicked)
  if (startIndex < 0) return
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: { photos: list, startIndex, title: list[startIndex]!.title, isOwnContent: true }
  })
}

// ── Filtres (dans l'adresse : ?tag=plage ou ?untagged=1, et ?person=12, combinable avec un tag) ──
const route = useRoute()
const filter = computed<IMyPhotosFilter>(() => {
  const tag = typeof route.query.tag === 'string' ? route.query.tag : ''
  const person = Number(route.query.person)
  return {
    ...(tag ? { tag } : route.query.untagged === '1' ? { untagged: true } : {}),
    ...(Number.isInteger(person) && person > 0 ? { person } : {})
  }
})
const hasFilter = computed(() => !!filter.value.tag || !!filter.value.untagged || !!filter.value.person)
const toQuery = (next: IMyPhotosFilter) => ({
  ...(next.tag ? { tag: next.tag } : next.untagged ? { untagged: '1' } : {}),
  ...(next.person ? { person: String(next.person) } : {})
})
// Choisir un tag garde la personne choisie (sauf `person` donné), et inversement.
const setFilter = (next: IMyPhotosFilter) => {
  void router.replace({ query: toQuery('person' in next ? next : { ...next, person: filter.value.person }) })
}
// Recherche : toujours vierge (/photos/recherche).
const searchRoute = computed(() => ({
  name: RouteName.MY_PHOTOS_SEARCH,
  params: { username: authStore.currentUsername }
}))
const { people, load: loadPeople } = usePeopleList()

// Reconnaissance des personnes activée : analyse des photos pas encore analysées. Téléphone : pas
// toute la photothèque d'un coup (batterie), seulement s'il en reste peu (sinon bouton « Analyser »
// dans la recherche et la page Personnes).
const MOBILE_AUTO_SCAN_MAX = 30
const scanStore = useFaceScanStore()
const startFaceScan = async () => {
  await scanStore.refreshStatus()
  if (!scanStore.enabled) return
  void loadPeople(true)
  if (scanStore.remaining && (!mobile.value || scanStore.remaining <= MOBILE_AUTO_SCAN_MAX)) scanStore.start()
}
const personEmptyTitle = computed(() => {
  const name = people.value.find((p) => p.id === filter.value.person)?.name
  if (!name) return 'Aucune photo de cette personne'
  return filter.value.tag ? `Aucune photo de ${name} avec le tag « ${filter.value.tag} »` : `Aucune photo de ${name}`
})

// Retour arrière (depuis un album, la recherche…) : la grille là où on l'avait quittée.
const { restoreScroll } = useScrollRestore()

const reload = async () => {
  await loadIndex(filter.value)
  await nextTick()
  await restoreScroll()
  measure()
  loadVisible()
}

watch(filter, async (next, previous) => {
  if (next.tag === previous.tag && next.untagged === previous.untagged && next.person === previous.person) return
  exitSelection()
  if (mainEl) mainEl.scrollTop = 0
  await reload()
})

// ── Sélection multiple (par photos.id : unique quel que soit l'album) ──
const selectionMode = ref(false)
const selected = shallowRef(new Set<number>())
// Détail des photos sélectionnées en cours de chargement (« Tout sélectionner » sur 1 600 photos).
const isPreparing = ref(false)

const isSelected = (index: number) => {
  const dbId = ids.value[index]
  return dbId !== undefined && selected.value.has(dbId)
}
const allSelected = computed(() => selected.value.size > 0 && selected.value.size === ids.value.length)

const setSelected = (next: Set<number>) => {
  selected.value = next
}

const exitSelection = () => {
  selectionMode.value = false
  setSelected(new Set())
  selectionAnchorId = null
}

// Mobile : « retour » quitte la sélection au lieu de quitter la page.
useBackToClose(() => mobile.value && selectionMode.value, exitSelection)

// Dernière photo cochée / décochée au clic : point de départ d'une sélection en plage (Maj + clic).
let selectionAnchorId: number | null = null

// Coche / décoche ; plus rien de coché = fin du mode (comme dans un album).
// Maj + clic en mode sélection : coche toutes les photos entre la dernière cliquée et celle-ci.
const toggleSelect = (index: number, event?: MouseEvent | KeyboardEvent) => {
  const dbId = ids.value[index]
  if (dbId === undefined) return
  if (event?.shiftKey && selectionMode.value && selectionAnchorId !== null) {
    const from = ids.value.indexOf(selectionAnchorId)
    if (from !== -1) {
      event.preventDefault()
      const next = new Set(selected.value)
      for (const id of ids.value.slice(Math.min(from, index), Math.max(from, index) + 1)) next.add(id)
      selectionAnchorId = dbId
      setSelected(next)
      return
    }
  }
  selectionAnchorId = dbId
  const next = new Set(selected.value)
  if (!next.delete(dbId)) next.add(dbId)
  selectionMode.value = true
  setSelected(next)
  if (!next.size) exitSelection()
}

const sectionIds = (section: IMyPhotosSection) => ids.value.slice(section.start, section.start + section.count)
const isSectionSelected = (section: IMyPhotosSection) => sectionIds(section).every((id) => selected.value.has(id))
const toggleSection = (section: IMyPhotosSection) => {
  const next = new Set(selected.value)
  const select = !isSectionSelected(section)
  for (const id of sectionIds(section)) {
    if (select) next.add(id)
    else next.delete(id)
  }
  setSelected(next)
}

// « Tout désélectionner » décoche tout mais reste en mode sélection (on quitte avec la croix).
const toggleSelectAll = () => setSelected(allSelected.value ? new Set() : new Set(ids.value))

const onCellClick = (index: number, event?: MouseEvent | KeyboardEvent) => {
  if (selectionMode.value) toggleSelect(index, event)
  else void openPhoto(index)
}

// Mobile : appui long pour passer en mode sélection, puis appui simple sur chaque photo.
useLongPressSelect({
  grid: gridEl,
  enabled: () => mobile.value,
  canSelect: (index) => ids.value[index] !== undefined,
  onLongPress: toggleSelect
})

// Détail de toutes les photos sélectionnées (les fenêtres d'actions en ont besoin), même hors écran.
const loadSelected = async (): Promise<IPhoto[]> => {
  const wanted = [...selected.value]
  isPreparing.value = true
  loaderStore.show()
  try {
    await ensureLoaded(wanted)
  } finally {
    isPreparing.value = false
    loaderStore.hide()
  }
  const list = wanted.map((id) => photos.get(id)).filter((p): p is IPhoto => !!p)
  if (list.length < wanted.length)
    toast.displayError({ message: 'Certaines photos n’ont pas pu être chargées, réessaie.' })
  return list.length === wanted.length ? list : []
}

const dbIdsOf = (list: IPhoto[]) => list.map((p) => p.dbId).filter((id): id is number => id !== undefined)

const openDeleteSelected = async () => {
  const list = await loadSelected()
  if (!list.length) return
  modalStore.open({
    component: ModalDeletePhotos,
    componentProps: {
      photos: list,
      onDeleted: (deleted: IPhoto[]) => {
        // Photos de sa vitrine supprimées : des places se libèrent (cf. limite de la vitrine).
        authStore.adjustFeaturedPhotoCount(-deleted.filter((p) => p.isDisplayedOnHomePage).length)
        removePhotos(dbIdsOf(deleted))
        exitSelection()
        void nextTick(measure)
      }
    }
  })
}

const openTransferSelected = async () => {
  const list = await loadSelected()
  if (!list.length) return
  modalStore.open({
    component: ModalTransferPhotos,
    componentProps: {
      photos: list,
      onTransferred: async (mode: TransferMode, _target: unknown, transferred: IPhoto[]) => {
        exitSelection()
        if (mode === 'move') {
          // Toujours à moi, mais dans un autre album (et sous un autre numéro) : détail à relire.
          forgetPhotos(dbIdsOf(transferred))
          loadVisible()
        } else {
          // Copies = nouvelles photos à moi : la liste complète change.
          await reload()
        }
      }
    }
  })
}

const openVisibilitySelected = async () => {
  const list = await loadSelected()
  if (!list.length) return
  // Album partagé : ses photos restent publiques (visibilité non modifiable), comme dans l'album.
  const editable = list.filter((p) => !p.albumShared)
  const skipped = list.length - editable.length
  if (!editable.length) {
    toast.displayError({ message: 'Les photos d’un album partagé restent visibles par tous ses membres.' })
    return
  }
  if (skipped) {
    toast.displayInfo({
      message: `${skipped} photo${skipped > 1 ? 's' : ''} d’album partagé ${skipped > 1 ? 'restent' : 'reste'} publique${skipped > 1 ? 's' : ''}.`,
      hideCloseButton: true
    })
  }
  modalStore.open({
    component: ModalPhotoVisibility,
    componentProps: {
      photos: editable,
      onSaved: (visibility: PhotoVisibility) => {
        // Une photo qui n'est plus publique quitte la vitrine (backend)
        const leftFeatured = visibility === 'public' ? [] : editable.filter((p) => p.isDisplayedOnHomePage)
        authStore.adjustFeaturedPhotoCount(-leftFeatured.length)
        patchPhotos(dbIdsOf(editable), { visibility, ...(visibility !== 'public' && { isDisplayedOnHomePage: false }) })
        exitSelection()
      }
    }
  })
}

// Tags de plusieurs photos d'un coup. Avec un filtre, des photos peuvent ne plus y correspondre : la
// liste est relue.
const openTagsSelected = async () => {
  const list = await loadSelected()
  if (!list.length) return
  modalStore.open({
    component: ModalPhotoTagsBulk,
    componentProps: {
      photos: list,
      onSaved: async (updated: IBulkTagsResult['updated']) => {
        for (const { id, tags } of updated) patchPhotos([id], { tags })
        exitSelection()
        if (hasFilter.value && updated.length) await reload()
      }
    }
  })
}

// Date de plusieurs photos d'un coup (reçues par Messenger / WhatsApp sans date) : elles changent de
// place dans la chronologie, la liste complète est relue (le détail déjà chargé est gardé).
const openDateSelected = async () => {
  const list = await loadSelected()
  if (!list.length) return
  modalStore.open({
    component: ModalPhotoDate,
    componentProps: {
      photos: list,
      onSaved: async (date: string, updated: IPhoto[]) => {
        patchPhotos(dbIdsOf(updated), { date })
        exitSelection()
        await reload()
      }
    }
  })
}

// ── Changements faits depuis le visualiseur ──
const onMoved = (event: unknown) => {
  const { folder, photo } = event as { folder: string; photo: IPhoto }
  onPhotoMoved(folder, photo.id)
}
const onDeleted = (event: unknown) => {
  const { folder, photoId } = event as { folder: string; photoId: number }
  onPhotoDeleted(folder, photoId)
  void nextTick(measure)
}
const onUpdated = (event: unknown) => {
  const { folder, photo } = event as { folder: string; photo: IPhoto }
  onPhotoUpdated(folder, photo)
}

let resizeObserver: ResizeObserver | null = null

onMounted(async () => {
  mainEl = document.getElementById('main')
  mainEl?.addEventListener('scroll', onScroll, { passive: true })
  // La barre de défilement rapide remplace celle du navigateur (cf. style global ci-dessous).
  mainEl?.classList.add('my-photos-hide-scrollbar')
  resizeObserver = new ResizeObserver(measure)
  if (gridEl.value) resizeObserver.observe(gridEl.value)
  // En-tête dont la hauteur suit son texte (MyPhotosHero.vue) : la grille se décale avec lui.
  if (gridEl.value?.parentElement) resizeObserver.observe(gridEl.value.parentElement)
  if (mainEl) resizeObserver.observe(mainEl)
  bus.on(EventBusName.PHOTO_MOVED, onMoved)
  bus.on(EventBusName.PHOTO_DELETED, onDeleted)
  bus.on(EventBusName.PHOTO_UPDATED, onUpdated)
  measure()
  void startFaceScan()
  await reload()
  loaderStore.hide()
})

onBeforeUnmount(() => {
  mainEl?.removeEventListener('scroll', onScroll)
  mainEl?.classList.remove('my-photos-hide-scrollbar')
  resizeObserver?.disconnect()
  if (settleTimer) clearTimeout(settleTimer)
  if (frame) cancelAnimationFrame(frame)
  bus.off(EventBusName.PHOTO_MOVED, onMoved)
  bus.off(EventBusName.PHOTO_DELETED, onDeleted)
  bus.off(EventBusName.PHOTO_UPDATED, onUpdated)
})
</script>

<style scoped>
/* Cases grises pendant le chargement de la liste (même grille que les photos). */
.my-photos-skeleton {
  display: grid;
}

/* Cases positionnées à la main (grille virtualisée) : aucune classe Vuetify ne couvre ce besoin. */
.my-photos-cell {
  position: absolute;
  top: 0;
  left: 0;
  overflow: hidden;
  cursor: pointer;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
  transition: background 0.15s ease;
}

.my-photos-cell img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  opacity: 0;
  transition:
    opacity 0.2s ease,
    transform 0.15s ease;
}

.my-photos-cell img.is-loaded {
  opacity: 1;
}

.my-photos-cell:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
}

/* Photo cochée : légèrement rétrécie sur fond teinté (comme dans un album). */
.my-photos-cell.is-selected {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-18));
}

.my-photos-cell.is-selected img {
  transform: scale(0.88);
  border-radius: var(--pm-radius-sm);
}

.my-photos-cell__visibility {
  position: absolute;
  top: 6px;
  right: 6px;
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

/* Case ronde : en haut à gauche d'une photo (PC : au survol ou en mode sélection), ou devant un mois. */
.my-photos-check {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 2px solid rgb(var(--v-theme-pmWhite));
  border-radius: 50%;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-35));
  box-shadow: var(--pm-shadow-strong);
  cursor: pointer;
  transition:
    opacity 0.15s ease,
    background 0.15s ease;
}

.my-photos-check .v-icon {
  opacity: 0;
}

.my-photos-check--cell {
  position: absolute;
  top: 6px;
  left: 6px;
  width: 22px;
  height: 22px;
  opacity: 0;
}

.my-photos-cell:hover .my-photos-check--cell,
.my-photos-cell.is-selecting .my-photos-check--cell {
  opacity: 1;
}

.my-photos-check--section {
  width: 22px;
  height: 22px;
  margin-bottom: 2px;
  border-color: rgba(var(--v-theme-on-surface), var(--pm-alpha-50));
  background: transparent;
  box-shadow: none;
}

.my-photos-cell.is-selected .my-photos-check--cell,
.my-photos-check--section.is-selected {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary));
}

.my-photos-cell.is-selected .my-photos-check--cell .v-icon,
.my-photos-check--section.is-selected .v-icon {
  opacity: 1;
}

/* Barre du mode sélection, fixée en haut de l'écran (même rendu que dans un album). */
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
</style>

<style>
#main.my-photos-hide-scrollbar {
  scrollbar-width: none;
}

#main.my-photos-hide-scrollbar::-webkit-scrollbar {
  display: none;
}
</style>
