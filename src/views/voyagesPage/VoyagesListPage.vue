<template>
  <v-container fluid class="pa-0 mb-5">
    <v-row class="align-start mt-4">
      <!-- Colonne contenu principal (pleine largeur : les filtres vivent désormais dans une
           sidebar masquée par défaut, cf. AppSidebar.vue, ouverte au clic sur "Filtres" ci-dessous
           — plus de colonne dédiée toujours visible sur PC, demande explicite). -->
      <v-col cols="12">
        <!-- "Ajouter un album" est un bouton flottant, voir plus bas. Sur desktop, "Filtres" est un
             onglet vertical collé à la sidebar profil (cf. .voyages-filters-tab plus bas). Sur
             mobile, pas de bouton "Filtres" (demande explicite) : la recherche et les pré-filtres
             ci-dessous le remplacent. -->

        <!-- Bandeau de la page : photo statique, titre, chiffres clés de la bibliothèque. -->
        <PageHeroBanner
          :image="libraryBanner"
          :title="pageTitle"
          :subtitle="isOwnProfile ? 'Tous vos albums, du plus récent au plus ancien' : 'Ses albums, du plus récent au plus ancien'"
          eyebrow="Albums"
          :icon="mdiBagSuitcaseOutline"
          compact
          focus="50% 60%"
          class="voyages-hero"
        >
          <div v-if="allVoyages.length" class="voyages-hero__stats">
            <span class="voyages-hero__stat"><strong>{{ allVoyages.length }}</strong> album{{ allVoyages.length > 1 ? 's' : '' }}</span>
            <span v-if="countryPrefilters.length" class="voyages-hero__stat"><strong>{{ countryPrefilters.length }}</strong> pays</span>
          </div>
          <template v-if="isOwnProfile && allVoyages.length" #actions>
            <PmBtn :icon="mdiPlus" text="Nouvel album" @click="openAddVoyageModal" />
          </template>
        </PageHeroBanner>

        <!-- Barre collante en haut de la liste — recherche, et sur mobile le bouton « Filtres » (ouvre la
             feuille du bas, VoyagesListSideFilter.vue ; sur PC, onglet vertical plus bas). Masquée pendant
             une sélection ou un rangement : leur barre prend sa place, sinon elles se superposeraient en
             haut de l'écran. -->
        <div v-if="allVoyages.length && !selectedVoyages.length && !arranging" class="mobile-filterbar">
          <div class="mobile-filterbar__top">
            <label class="mobile-search">
              <v-icon :icon="mdiMagnify" size="20" />
              <input v-model="searchQuery" type="search" class="mobile-search__input" placeholder="Rechercher un album" enterkeyhint="search" aria-label="Rechercher un album" />
              <button v-if="searchQuery" type="button" class="mobile-search__clear" aria-label="Effacer la recherche" @click.prevent="searchQuery = ''">
                <v-icon :icon="mdiClose" size="16" />
              </button>
            </label>
            <button v-if="mobile" type="button" class="mobile-filterbar__btn" :class="{ 'mobile-filterbar__btn--on': sheetFilterCount }" aria-label="Filtres" @click="openFilters()">
              <v-icon :icon="mdiTune" size="20" />
              <span v-if="sheetFilterCount" class="mobile-filterbar__badge">{{ sheetFilterCount }}</span>
            </button>
          </div>
        </div>

        <!-- Filtres actifs (PC uniquement : sur mobile, la pastille du bouton « Filtres » les résume). -->
        <div v-if="!mobile && activeFilterChips.length" class="d-flex flex-wrap ga-2 px-4 pb-2">
          <v-chip
            v-for="chip in activeFilterChips"
            :key="chip.key"
            closable
            size="small"
            color="pmSky"
            variant="flat"
            style="color: black"
            @click="removeFilter(chip.key)"
            @click:close="removeFilter(chip.key)"
          >
            {{ chip.label }}
          </v-chip>
        </div>

        <!-- Albums sélectionnés : barre d'action (modifier, partager, supprimer…) collée en haut. -->
        <VoyagesSelectionBar
          v-if="selectedVoyages.length"
          :selected="selectedVoyages"
          :is-own-profile="isOwnProfile"
          @clear="clearSelection"
          @voyage-updated="onVoyageUpdated"
          @voyages-deleted="onVoyagesDeleted"
          @move-to-shelf="openMoveToShelf"
        />

        <!-- Mode « Ranger » : barre collée en haut, rien n'est enregistré avant « Enregistrer ». -->
        <div v-if="arranging" class="library-arrange-bar" role="toolbar" aria-label="Rangement de la bibliothèque">
          <p v-if="mobile" class="library-arrange-bar__text">
            <strong>Mode rangement.</strong> Les flèches d'un album ou d'un objet le décalent d'une place, « Placer dans un
            étage » l'envoie ailleurs. Les flèches d'un étage le montent ou le descendent ; touchez son étiquette pour la
            renommer. Vos médailles et coupes attendent dans « Objets à exposer », en bas.
          </p>
          <p v-else class="library-arrange-bar__text">
            <strong>Mode rangement.</strong> Glissez les albums et les objets d'un étage à l'autre, renommez les étiquettes,
            ajoutez ou retirez des étages. La poignée d'un étage le déplace en entier. Vos médailles et coupes attendent dans
            « Objets à exposer », en bas.
          </p>
          <div class="d-flex flex-wrap ga-2">
            <PmBtn variant="text" size="sm" text="Ranger par année" :disabled="isSavingLayout" @click="arrangeByYear" />
            <PmBtn variant="outline" size="sm" text="Annuler" :disabled="isSavingLayout" @click="cancelArranging" />
            <PmBtn size="sm" text="Enregistrer" :loading="isSavingLayout" @click="saveArranging" />
          </div>
        </div>

        <!-- Sur ses propres albums : liste ou étagère (choix mémorisé sur l'appareil, useAlbumsViewMode) ;
             en étagère, on la range. Chez un autre, pas de bascule : sa bibliothèque seulement. -->
        <div v-if="isOwnProfile && allVoyages.length && !arranging && !selectedVoyages.length" class="albums-toolbar">
          <div class="albums-toolbar__switch" role="group" aria-label="Affichage des albums">
            <PmChip size="sm" :icon="mdiViewListOutline" text="Liste" :active="!showShelf" @click="setViewMode('list')" />
            <PmChip size="sm" :icon="mdiBookshelf" text="Étagère" :active="showShelf" @click="setViewMode('shelf')" />
          </div>
          <PmBtn v-if="showShelf" :icon="mdiBookshelf" text="Ranger" variant="outline" size="sm" @click="startArranging" />
        </div>

        <!-- Chargement : des lignes (liste) ou des formes de livres (étagère) à la place des albums. -->
        <div v-if="isListLoading && !showShelf" class="albums-list">
          <SkeletonBlock v-for="n in 6" :key="n" height="88px" radius="12px" />
        </div>
        <div v-else-if="isListLoading" class="voyages-grid voyages-grid--skeleton">
          <div v-for="n in 3" :key="n" class="voyages-grid__item voyage-skeleton">
            <SkeletonBlock width="22px" height="100%" radius="6px 0 0 6px" class="voyage-skeleton__spine" />
            <div class="voyage-skeleton__body">
              <SkeletonBlock height="220px" radius="0 10px 0 0" />
              <SkeletonBlock width="55%" height="16px" />
              <SkeletonBlock width="80%" height="12px" />
              <SkeletonBlock width="70%" height="12px" />
              <SkeletonBlock height="40px" radius="10px" class="mt-auto" />
            </div>
          </div>
        </div>
        <template v-else-if="allVoyages.length">
          <!-- Recherche ou filtres sans résultat (en étagère, les albums restent, grisés). -->
          <div v-if="!displayedVoyages.length" class="voyages-no-result">
            <div class="voyages-no-result__title">Aucun album ne correspond à votre recherche</div>
            <PmBtn variant="outline" size="sm" text="Effacer les filtres" :icon="mdiFilterOffOutline" @click="clearAllFilters()" />
          </div>
          <!-- Liste simple, par année, pour retrouver et gérer ses albums. -->
          <template v-if="!showShelf">
            <section v-for="group in yearGroups" :key="group.year" class="mb-4">
              <h2 class="albums-year">
                {{ group.year || 'Sans date' }}
                <span class="albums-year__count">{{ group.voyages.length }}</span>
              </h2>
              <div class="albums-list">
                <AlbumListRow
                  v-for="voyage in group.voyages"
                  :key="voyage.id"
                  :voyage="voyage"
                  :size-mb="albumSizes ? (albumSizes[voyage.folder] ?? 0) : undefined"
                  :selectable="canManageSomeAlbum"
                  :selected="selectedIds.has(voyage.id)"
                  :selection-mode="selectedIds.size > 0"
                  :eager="eagerCoverIds.has(voyage.id)"
                  @toggle-select="toggleSelect(voyage.id)"
                  @long-press="selectedIds.add(voyage.id)"
                />
              </div>
            </section>
          </template>
          <!-- La bibliothèque en étagères (vitrine, et rangement chez soi). -->
          <LibraryShelves
            v-else
            :model-value="arranging && draftLibrary ? draftLibrary : shownLibrary"
            :arranging="arranging"
            :is-own-profile="isOwnProfile"
            :selectable="canManageSomeAlbum && !arranging"
            :selected-ids="selectedIds"
            :is-dimmed="isDimmed"
            :unsorted-label="isOwnProfile ? 'Non rangés' : 'Autres albums'"
            :can-decorate="ownerIsPremium"
            class="mt-2"
            @voyage-updated="onVoyageUpdated"
            @toggle-select="toggleSelect"
            @long-press="(id) => selectedIds.add(id)"
          />
        </template>
        <EmptyState
          v-else
          :icon="mdiBagSuitcaseOutline"
          :title="isOwnProfile ? 'Vous n\'avez pas encore d\'album' : 'Aucun album pour l\'instant'"
          :subtitle="isOwnProfile ? 'Créez votre premier album pour y ajouter vos photos et le partager.' : undefined"
          :cta-text="isOwnProfile ? 'Créer un album' : undefined"
          :cta-icon="mdiPlus"
          class="mb-3"
          @cta-click="openAddVoyageModal"
        />
      </v-col>
    </v-row>
    <!-- Onglet vertical "Filtres", collé au bord droit de la sidebar profil (repli sur son état
         réduit/déployé, même logique que .adresses-filters-overlay dans AdressesPage.vue). -->
    <button
      v-if="!mobile"
      type="button"
      class="pm-btn-reset voyages-filters-tab"
      :style="{ left: `${profileSidebarCollapsed ? PROFILE_SIDEBAR_RAIL_WIDTH : PROFILE_SIDEBAR_WIDTH}px` }"
      @click="openFilters()"
    >
      <v-icon :icon="mdiTune" size="18" />
      <span class="voyages-filters-tab__label">Filtres</span>
    </button>

    <!-- Bouton flottant « Nouvel album », juste au-dessus de « remonter en haut ». Masqué pendant un
         rangement ou une sélection, comme la barre Liste / Étagère. -->
    <PmIconBtn
      v-if="isOwnProfile && allVoyages.length && !arranging && !selectedVoyages.length"
      :icon="mdiPlus"
      label="Nouvel album"
      size="xl"
      variant="solid"
      class="add-album-fab"
      :to="{ name: RouteName.ADD_ALBUM, params: { username } }"
    />
    <ScrollToTopButton />
  </v-container>
</template>

<script setup lang="ts">
import PageHeroBanner from '@/components/app/PageHeroBanner.vue'
import libraryBanner from '@/assets/images/banners/library-reading-nook.webp'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmChip from '@/components/ui-kit/form/PmChip.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { useAlbumsViewMode } from '@/composables/utils/useAlbumsViewMode'
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import EmptyState from '@/components/app/EmptyState.vue'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import { getInterestByValue } from '@/constants/photographyInterests'
import { useGetVoyagesList } from '@/composables/voyages/useGetVoyagesList'
import useToast from '@/composables/utils/useToast'
import {
  defaultLibraryLayout,
  isPremiumObject,
  libraryObjectsFrom,
  moveAlbumsToShelf,
  resolveLibrary,
  sortByRecent,
  toLibraryLayout
} from '@/helpers/LibraryLayout.helper'
import useModalStore from '@/stores/modalStore'
import {
  PROFILE_SIDEBAR_RAIL_WIDTH,
  PROFILE_SIDEBAR_WIDTH,
  useProfileSidebarCollapsed
} from '@/composables/utils/useProfileSidebarCollapsed'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useFilterVoyagesStore } from '@/stores/filterVoyagesStore'
import { useGlobalStore } from '@/stores/globalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { getVoyageYear, matchVoyage } from '@/helpers/VoyageFilter.helper'
import { usersService } from '@/services/usersService'
import { mdiBagSuitcaseOutline, mdiBookshelf, mdiClose, mdiFilterOffOutline, mdiMagnify, mdiPlus, mdiTune, mdiViewListOutline } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import AlbumListRow from './components/AlbumListRow.vue'
import LibraryShelves from './components/LibraryShelves.vue'
import ModalMoveToShelf from './components/ModalMoveToShelf.vue'
import VoyagesSelectionBar from './components/VoyagesSelectionBar.vue'
import type { ILibraryLayout, ILibraryObject, ILibraryResolved } from './interfaces/ILibraryLayout'
import type { IVoyage } from './interfaces/IVoyage'
import { useAuthStore } from '@/stores/authStore'

// Albums d'un profil (/u/:username/albums, le sien comme celui d'un autre). Chez un autre : sa
// bibliothèque en étagères uniquement. Chez soi, deux affichages au choix (useAlbumsViewMode :
// liste par défaut sur téléphone, étagère sur PC) :
// - liste simple par année, pour retrouver et gérer ses albums ;
// - bibliothèque en étagères, avec les objets exposés ; c'est là que le propriétaire la range.
// Recherche, filtres et sélection dans les deux (en étagère, les albums écartés sont grisés).
const props = defineProps<{ username: string }>()

const { mobile } = useDisplay()
const { mode: viewMode, setMode: setViewMode } = useAlbumsViewMode()
// Chez un autre, toujours sa bibliothèque en étagères ; la liste n'est proposée que sur ses propres albums.
const showShelf = computed(() => !isOwnProfile.value || viewMode.value === 'shelf')
const profileSidebarCollapsed = useProfileSidebarCollapsed()
const { voyageListFilter, voyageSearch: searchQuery } = storeToRefs(useFilterVoyagesStore())
const { setVoyageListFilter, resetVoyageListFilter } = useFilterVoyagesStore()
const { toggle_sidebar, sidebarProps } = storeToRefs(useGlobalStore())

// Le sidebar mobile (drawer générique piloté par `meta.sidebar`) instancie
// `VoyagesListSideFilter` séparément de la colonne desktop ci-dessus — il a besoin
// des albums du profil consulté, déjà chargés par cette page (cf. watch sur `allVoyages`).
sidebarProps.value = { voyages: [] }

const activeFilterChips = computed(() => {
  const f = voyageListFilter.value
  if (!f) return []
  const chips: { key: string; label: string }[] = []
  if (f.country) chips.push({ key: 'country', label: f.country })
  if (f.location) chips.push({ key: 'location', label: f.location })
  if (f.startDate && f.endDate) chips.push({ key: 'dates', label: `${f.startDate} → ${f.endDate}` })
  else if (f.startDate) chips.push({ key: 'dates', label: `À partir du ${f.startDate}` })
  f.tags.forEach((t) => chips.push({ key: `tag:${t}`, label: getInterestByValue(t)?.label ?? t }))
  return chips
})

// Filtres de la feuille (pays, lieu, dates, thèmes) : pastille de compteur sur le bouton « Filtres » mobile.
const sheetFilterCount = computed(() => {
  const f = voyageListFilter.value
  if (!f) return 0
  return [f.country, f.location, f.startDate || f.endDate, f.tags.length].filter(Boolean).length
})

const removeFilter = (key: string) => {
  const f = { ...voyageListFilter.value! }
  if (key === 'country') {
    f.country = ''
    f.location = ''
  } else if (key === 'location') f.location = ''
  else if (key === 'dates') {
    f.startDate = ''
    f.endDate = ''
  } else if (key.startsWith('tag:')) f.tags = f.tags.filter((t) => `tag:${t}` !== key)
  setVoyageListFilter(f)
}
const loaderStore = useLoaderStore()
const { getVoyagesList } = useGetVoyagesList()
const authStore = useAuthStore()
const isOwnProfile = computed(() => authStore.currentUsername === props.username)

// Profil consulté : son nom d'affichage (titre "Bibliothèque de …" — le pseudo en attendant ou à
// défaut), ses badges et ses statistiques, d'où les objets gagnés qu'il peut exposer sur l'étagère
// (médailles, coupes, globe, appareil photo, valise). Statistiques absentes : pas de ces trois-là.
const profileDisplayName = ref<string | undefined>()
const libraryObjects = ref<ILibraryObject[]>([])
const loadProfile = () => {
  profileDisplayName.value = undefined
  libraryObjects.value = []
  if (!props.username) return
  Promise.all([usersService.getByUsername(props.username), usersService.getStats(props.username).catch(() => null)])
    .then(([profile, stats]) => {
      profileDisplayName.value = profile.displayName
      libraryObjects.value = libraryObjectsFrom(profile.badgeCatalog ?? [], profile.challengeAchievements ?? [], stats)
    })
    .catch(() => {})
}
watch(() => props.username, loadProfile, { immediate: true })
const pageTitle = computed(() =>
  isOwnProfile.value ? 'Mes albums' : `Albums de ${profileDisplayName.value || props.username}`
)

const openFilters = () => {
  toggle_sidebar.value = true
}

// Squelette affiché tant que la liste n'est pas arrivée (sinon « aucun album » s'affichait un instant).
const isListLoading = ref(true)
const displayedVoyages = ref<IVoyage[]>([])
const allVoyages = ref<IVoyage[]>([])
watch(allVoyages, (voyages) => (sidebarProps.value = { voyages }))

// Album modifié depuis sa carte (bouton Modifier, ModalEditVoyage.vue) : mis à jour sur place.
// Fusion avec l'existant : la réponse du backend ne contient pas les champs calculés de la liste
// (nombre de photos, propriétaire…).
// Album supprimé : sa carte disparaît aussitôt.
const onVoyagesDeleted = (ids: number[]) => {
  allVoyages.value = allVoyages.value.filter((v) => !ids.includes(v.id))
  displayedVoyages.value = displayedVoyages.value.filter((v) => !ids.includes(v.id))
  ids.forEach((id) => selectedIds.delete(id))
}

// Sélection d'albums (case sur PC, appui long sur mobile) : l'état vit ici, les actions dans
// VoyagesSelectionBar.vue. Réservée à qui peut agir sur au moins un album de la liste (propriétaire,
// ou admin pour la suppression).
const selectedIds = reactive(new Set<number>())
const canManageSomeAlbum = computed(() => isOwnProfile.value || authStore.isAdmin)
const selectedVoyages = computed(() => displayedVoyages.value.filter((v) => selectedIds.has(v.id)))
const toggleSelect = (id: number) => {
  if (selectedIds.has(id)) selectedIds.delete(id)
  else selectedIds.add(id)
}
const clearSelection = () => selectedIds.clear()
// Échap quitte la sélection (PC).
const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && selectedIds.size && !document.querySelector('.v-overlay--active')) clearSelection()
}
window.addEventListener('keydown', onKeydown)
// Un album masqué par un filtre ne reste pas sélectionné (l'action porterait sur du caché).
watch(displayedVoyages, (list) => {
  const visible = new Set(list.map((v) => v.id))
  selectedIds.forEach((id) => !visible.has(id) && selectedIds.delete(id))
})

const onVoyageUpdated = (updated: IVoyage) => {
  allVoyages.value = allVoyages.value.map((v) => (v.id === updated.id ? { ...v, ...updated } : v))
  // Ce qui est affiché (`displayedVoyages`) n'est recalculé que par updateFilters() (cf. reloadList).
  updateFilters()
}

// Pays présents dans les albums du profil (chiffre clé du bandeau).
const countryPrefilters = computed(() => {
  const names = new Map<string, string>()
  allVoyages.value.forEach((v) => (v.countries ?? []).forEach((c) => names.set(c.toUpperCase(), c)))
  return Array.from(names, ([value, label]) => ({ value, label }))
})

// Liste de ses propres albums : place occupée par ses photos dans chaque album (dossier → Mo), même
// calcul que Paramètres › Stockage utilisé. Null tant que non chargée (ou en cas d'erreur : rien d'affiché).
const albumSizes = ref<Record<string, number> | null>(null)
const loadAlbumSizes = () => {
  if (!isOwnProfile.value) return
  usersService
    .getMeStorageAlbums()
    .then((details) => (albumSizes.value = Object.fromEntries(details.albums.map((a) => [a.folder, a.usedMb]))))
    .catch(() => {})
}

// Liste « Mes albums » : albums affichés (déjà du plus récent au plus ancien) regroupés par année.
const yearGroups = computed(() => {
  const groups: { year: number; voyages: IVoyage[] }[] = []
  displayedVoyages.value.forEach((voyage) => {
    const year = getVoyageYear(voyage)
    const last = groups[groups.length - 1]
    if (last?.year === year) last.voyages.push(voyage)
    else groups.push({ year, voyages: [voyage] })
  })
  return groups
})

// Liste : couvertures des premiers albums chargées dès l'ouverture, les suivantes à l'approche
// (AlbumListRow.vue).
const EAGER_COVERS = 12
const eagerCoverIds = computed(() => new Set(displayedVoyages.value.slice(0, EAGER_COVERS).map((voyage) => voyage.id)))

// ── Bibliothèque (LibraryShelves.vue) ────────────────────────────────────────────────────────
// Rangement enregistré (étages : étiquette + albums et objets) ; null = rangement par défaut (objets
// sur un étage « Trophées », puis un étage par année). Recherche et filtres grisent les albums au lieu de les retirer de l'étagère.
const toast = useToast()
const { open } = useModalStore()
const savedLayout = ref<ILibraryLayout | null>(null)
// Adresse des photos encadrées (cadres de la déco), et premium du propriétaire : sans premium, pas
// de déco (supprimée à la fin du premium, catalogue avec cadenas).
const libraryPhotos = ref<Record<number, string>>({})
const ownerIsPremium = ref(false)
const effectiveLayout = computed(() => savedLayout.value ?? defaultLibraryLayout(allVoyages.value, libraryObjects.value))
const resolveOptions = (keepEmpty = false) => ({ objects: libraryObjects.value, photos: libraryPhotos.value, keepEmpty })
const shownLibrary = computed(() => resolveLibrary(effectiveLayout.value, allVoyages.value, resolveOptions()))
const matchingIds = computed(() => new Set(displayedVoyages.value.map((v) => v.id)))
const isDimmed = (voyage: IVoyage) => !matchingIds.value.has(voyage.id)

// Mode « Ranger » (propriétaire) : un brouillon que le glisser-déposer (PC) ou les boutons
// (téléphone) modifient, enregistré d'un coup.
const arranging = ref(false)
const draftLibrary = ref<ILibraryResolved | null>(null)
const isSavingLayout = ref(false)
const startArranging = () => {
  clearSelection()
  draftLibrary.value = resolveLibrary(effectiveLayout.value, allVoyages.value, resolveOptions(true))
  arranging.value = true
}
const cancelArranging = () => {
  arranging.value = false
  draftLibrary.value = null
}
// La déco posée est perdue (le rangement par défaut n'en a pas) : elle part dans le tiroir, d'où on
// peut la reposer avant d'enregistrer.
const arrangeByYear = () => {
  const deco = draftLibrary.value?.shelves.flatMap((s) => s.items.filter((i) => i.kind === 'object' && isPremiumObject(i.object))) ?? []
  const draft = resolveLibrary(defaultLibraryLayout(allVoyages.value, libraryObjects.value), allVoyages.value, resolveOptions(true))
  draft.drawer.unshift(...deco)
  draftLibrary.value = draft
}
const saveLayout = async (layout: ILibraryLayout) => {
  try {
    const saved = await usersService.saveLibraryLayout(layout)
    libraryPhotos.value = saved.photos
    savedLayout.value = saved.layout
  } catch (err) {
    toast.displayError({ message: `Le rangement n'a pas pu être enregistré : ${err instanceof Error ? err.message : String(err)}` })
    throw err
  }
}
const saveArranging = async () => {
  if (!draftLibrary.value) return
  isSavingLayout.value = true
  try {
    await saveLayout(toLibraryLayout(draftLibrary.value))
    cancelArranging()
    toast.displaySuccess({ message: 'Rangement enregistré' })
  } catch {
    // Erreur déjà affichée : on reste en mode « Ranger » pour réessayer.
  } finally {
    isSavingLayout.value = false
  }
}

// « Déplacer vers… » depuis la barre de sélection : enregistré tout de suite.
const openMoveToShelf = () => {
  const ids = selectedVoyages.value.map((v) => v.id)
  open({
    component: ModalMoveToShelf,
    componentProps: {
      shelves: effectiveLayout.value.shelves,
      count: ids.length,
      onChoose: async (shelfId: string | null) => {
        await saveLayout(moveAlbumsToShelf(effectiveLayout.value, ids, shelfId))
        clearSelection()
        toast.displaySuccess({ message: `${ids.length} album${ids.length > 1 ? 's' : ''} déplacé${ids.length > 1 ? 's' : ''}` })
      }
    }
  })
}

// Album créé / supprimé ailleurs : liste rechargée (écouteur retiré en quittant la page).
const onTriggerSearch = () => void reloadList()
bus.on(EventBusName.TRIGGER_SEARCH_VOYAGES, onTriggerSearch)

const reloadList = async () => {
  // Sans rangement lisible, la bibliothèque retombe sur le rangement par défaut (par année).
  const [voyages, library] = await Promise.all([
    getVoyagesList(props.username),
    usersService.getLibraryLayout(props.username).catch(() => null)
  ])
  allVoyages.value = voyages
  loadAlbumSizes()
  savedLayout.value = library?.layout ?? null
  libraryPhotos.value = library?.photos ?? {}
  ownerIsPremium.value = library?.ownerIsPremium ?? false
  // `displayedVoyages` (ce qui est réellement affiché) n'est peuplé que par updateFilters() — sans
  // cet appel, un album supprimé reste visible tant que allVoyages a changé mais pas les filtres.
  await updateFilters()
}

const openAddVoyageModal = () => {
  router.push({ name: RouteName.ADD_ALBUM, params: { username: props.username } })
}

const updateFilters = async () => {
  displayedVoyages.value = allVoyages.value.filter((voyage: IVoyage) =>
    matchVoyage(voyage, { filter: voyageListFilter.value, search: searchQuery.value })
  )

  // Du plus récent au plus ancien, par date de fin (sinon de début)
  displayedVoyages.value = sortByRecent(displayedVoyages.value)
}

watch(voyageListFilter, () => updateFilters(), { deep: true })
watch(searchQuery, () => updateFilters())

const clearAllFilters = () => {
  searchQuery.value = ''
  resetVoyageListFilter()
}
onMounted(async () => {
  loaderStore.show()
  try {
    await reloadList()
  } finally {
    isListLoading.value = false
    // Petites miniatures chargées au fil du défilement, inutile de les attendre.
    loaderStore.hide()
  }
})

onUnmounted(() => {
  bus.off(EventBusName.TRIGGER_SEARCH_VOYAGES, onTriggerSearch)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped lang="scss">
/* 2e étage des boutons flottants : même place, ombre et survol que ScrollToTopButton, un cran au-dessus
   (`--fab-bottom` + `--fab-step`, calculés par AppLayoutDefault.vue). */
.add-album-fab {
  position: fixed;
  right: 16px;
  bottom: calc(var(--fab-bottom, 24px) + var(--fab-step, 66px));
  z-index: 1002;
  box-shadow: var(--pm-shadow-strong);
  transition:
    translate 0.2s ease,
    box-shadow 0.2s ease;
}

.add-album-fab:hover {
  translate: 0 -2px;
}

.voyages-hero {
  margin: 4px 16px 16px;
}

/* PC : bandeau plus haut pour laisser respirer la photo. */
@media (min-width: 1024px) {
  .voyages-hero {
    min-height: 400px;
  }
}

.voyages-hero__stats {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}

.voyages-hero__stat {
  padding: 6px 14px;
  border: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-35));
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-12));
  backdrop-filter: blur(6px);
  font-size: var(--pm-text-sm);
}

.voyages-hero__stat strong {
  font-weight: 800;
}

/* Aucun album ne correspond : bandeau au-dessus de l'étagère (les albums y restent, grisés). */
.voyages-no-result {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px 16px;
  margin: 0 16px 12px;
  padding: 10px 16px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  text-align: center;
}

.voyages-no-result__title {
  font-size: var(--pm-text-md);
  font-weight: 700;
  line-height: 1.3;
}

/* Barre du mode « Ranger », collée en haut au défilement. */
.library-arrange-bar {
  position: sticky;
  top: calc(12px + var(--profile-bar-h, 0px));
  z-index: 5;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  margin: 0 16px 12px;
  padding: 10px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-ring), var(--pm-shadow-md);
}

.library-arrange-bar__text {
  flex: 1 1 320px;
  min-width: 0;
  margin: 0;
  font-size: var(--pm-text-sm);
  line-height: 1.4;
}

/* Liste « Mes albums » : deux tuiles par ligne sur téléphone, une ligne d'album par rangée sur
   tablette, deux colonnes sur PC. */
.albums-list {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  padding: 0 16px;
}

@media (max-width: 559px) {
  .albums-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
}

@media (min-width: 1024px) {
  .albums-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 12px;
  }

  /* PC : la recherche ne s'étire pas sur toute la largeur. */
  .mobile-filterbar__top {
    max-width: 480px;
  }
}

.albums-year {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 8px 16px 8px;
  font-size: var(--pm-text-xl);
  font-weight: 800;
}

.albums-year__count {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  font-size: var(--pm-text-sm);
  font-weight: 600;
}

.voyages-grid {
  display: flex;
  flex-wrap: wrap;
  /* Les cartes ont déjà un padding-right/bottom interne (VoyageCard.vue), mais il est occupé par
     les pseudo-éléments qui dessinent les pages du livre en profondeur — visuellement, deux cartes
     adjacentes n'ont donc aucun vrai blanc entre elles. Ce gap ajoute un espace réellement visible
     (un peu plus entre deux lignes qu'entre deux cartes d'une même ligne). */
  gap: 24px 12px;
  padding: 0 16px;
}

/* Affichage liste / étagère à gauche, « Ranger » à droite. */
.albums-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 16px 12px;
}

.albums-toolbar__switch {
  display: flex;
  gap: 4px;
}

/* Barre collante mobile, la plus fine possible : juste la recherche et le bouton Filtres, sans fond
   (le champ et le bouton ont leur propre fond). Sous le bandeau « Albums de B » s'il est affiché. */
.mobile-filterbar {
  position: sticky;
  top: var(--profile-bar-h, 0px);
  z-index: 5;
  padding: 8px 16px;
  pointer-events: none;
}

.mobile-filterbar > * {
  pointer-events: auto;
}

.mobile-filterbar__top {
  display: flex;
  align-items: center;
  gap: 10px;
}

/* Champ de recherche maison (pilule pleine, ombre légère) : le v-text-field de Vuetify laissait un
   carré blanc visible autour de la pilule. */
.mobile-search {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 44px;
  padding: 0 8px 0 14px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.mobile-search:focus-within {
  border-color: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-ring-focus);
}

.mobile-search__input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: none;
  background: transparent;
  color: rgb(var(--v-theme-on-surface));
  font: inherit;
  font-size: var(--pm-text-lg);
  appearance: none;
}

.mobile-search__input::placeholder {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.mobile-search__input::-webkit-search-cancel-button {
  display: none;
}

.mobile-search__clear {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 50%;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  color: inherit;
  cursor: pointer;
}

.mobile-filterbar__btn {
  position: relative;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: 50%;
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  cursor: pointer;
}

.mobile-filterbar__btn--on {
  border-color: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-primaryText));
}

.mobile-filterbar__btn:focus-visible {
  outline: none;
  box-shadow: var(--pm-ring-focus);
}

.mobile-filterbar__badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-2xs);
  font-weight: 800;
  line-height: 18px;
  text-align: center;
}

.voyage-skeleton {
  display: flex;
  height: 440px;
  padding: 0 18px 18px 0;
}

.voyage-skeleton__body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 12px;
  border-radius: 0 var(--pm-radius-md) var(--pm-radius-md) 0;
  border: 1px solid rgba(var(--v-border-color), 0.12);
  overflow: hidden;
}

.voyage-skeleton__body > :not(:first-child) {
  margin-left: 12px;
  margin-right: 12px;
}

.voyages-grid__item {
  flex: 0 0 360px;
  max-width: 100%;
}

/* Onglet vertical "Filtres", collé au bord droit de la sidebar profil (position gérée en inline
   style ci-dessus, dépend de son état réduit/déployé) — centré verticalement dans le viewport,
   indépendant du scroll de page. */
.voyages-filters-tab {
  position: fixed;
  top: 50%;
  transform: translateY(-50%);
  z-index: 900;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 14px 8px;
  border-radius: 0 var(--pm-radius-md) var(--pm-radius-md) 0;
  background: rgb(var(--v-theme-primary));
  color: white;
  cursor: pointer;
  box-shadow: var(--pm-shadow-md);
  transition:
    left 0.2s ease,
    padding 0.15s ease;
}

.voyages-filters-tab:hover {
  padding-right: 12px;
}

.voyages-filters-tab__label {
  writing-mode: vertical-rl;
  letter-spacing: 0.04em;
  font-weight: 600;
  font-size: var(--pm-text-sm);
}

</style>
