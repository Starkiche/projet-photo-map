<template>
  <!-- Globe de la communauté : plein cadre sur PC comme sur mobile — pas de padding, pas de scroll
       de page (cf. AppLayoutDefault.vue). Son titre est posé par-dessus la carte
       (CommunityPhotoMap.vue), pas au-dessus, pour ne pas grignoter la hauteur. -->
  <div class="explore-page" :class="[isGlobeTab ? 'explore-page--globe' : 'px-5 py-6', { 'explore-page--feed': activeTab === 'feed' }]">
    <!-- Fil : ciel selon l'heure + courbes de niveau, fixe à l'écran derrière le fil. -->
    <FeedBackground v-if="activeTab === 'feed'" />
    <!-- Onglets avec un bandeau photo (photo entière) à la place du titre centré : cf. TAB_BANNERS. -->
    <PageHeroBanner
      v-if="tabBanner"
      :image="tabBanner.image"
      :title="pageTitle"
      :subtitle="pageSubtitle"
      :eyebrow="tabBanner.eyebrow"
      :icon="tabBanner.icon"
      :split="!tabBanner.cover"
      :focus="tabBanner.focus"
      class="explore-banner"
      :class="{ 'explore-banner--cover': tabBanner.cover, 'explore-banner--feed': activeTab === 'feed' }"
    >
      <!-- Utilisateurs : ce qu'on gagne à suivre des voyageurs. -->
      <div v-if="activeTab === 'users'" class="explore-banner__chips">
        <span v-for="chip in USERS_CHIPS" :key="chip.label" class="explore-banner__chip">
          <v-icon :icon="chip.icon" size="14" />
          {{ chip.label }}
        </span>
      </div>
    </PageHeroBanner>
    <template v-else-if="!isGlobeTab">
      <BaseTypography :text="pageTitle" :variant="ITypographyVariant.h1" class="text-center mb-2" />
      <BaseTypography
        :text="pageSubtitle"
        :variant="ITypographyVariant.body1"
        class="text-center text-medium-emphasis mb-6"
      />
    </template>

    <!-- Sous-menu : sidebar persistante desktop (AppExploreSidebar.vue, rendue au niveau du layout,
         AppLayoutDefault.vue) ou dropdown du bouton "Explorer" du bottom nav sur mobile
         (AppNavMobile.vue) — plus de sous-menu propre à cette page. -->
    <div class="explore-content" :class="{ 'explore-content--globe': isGlobeTab }">
      <!-- Fil d'actualité : derniers albums et dernières photos à la une, mélangés dans un seul
           flux trié par ordre chronologique pur (voir feed.ts côté backend) — pas de
           regroupement par type, un album peut être suivi de plusieurs photos puis d'un autre
           album. -->
      <template v-if="activeTab === 'feed'">
        <!-- PC : le fil au centre, et à droite le défi du jour, des voyageurs à suivre et les listes
             du moment (collés en défilant). -->
        <div class="feed-layout">
        <div class="feed-content">
          <!-- Filtres : une ligne coupée en deux, au-dessus du fil (même largeur que lui, PC comme
               mobile) — à gauche le type (liste déroulante : Tout, Albums, Photos à la une), à
               droite la bascule « Mes abonnements », combinables. -->
          <div class="feed-filters">
            <v-menu location="bottom start">
              <template #activator="{ props: menuProps, isActive }">
                <PmChip v-bind="menuProps" :icon="currentFeedType.icon" :active="feedType !== 'all'" class="feed-filters__btn" aria-label="Type de publications">
                  <span class="feed-filters__label">{{ currentFeedType.label }}</span>
                  <v-icon :icon="isActive ? mdiChevronUp : mdiChevronDown" size="16" class="feed-filters__chevron" />
                </PmChip>
              </template>
              <v-list density="compact" nav>
                <v-list-item
                  v-for="option in FEED_TYPES"
                  :key="option.value"
                  :prepend-icon="option.icon"
                  :title="option.label"
                  :active="feedType === option.value"
                  rounded="lg"
                  @click="setFeedType(option.value)"
                />
              </v-list>
            </v-menu>
            <PmChip :active="feedFollowingOnly" :icon="mdiAccountHeartOutline" class="feed-filters__btn" @click="toggleFeedFollowingOnly()">
              <span class="feed-filters__label">Mes abonnements</span>
            </PmChip>
          </div>

          <!-- Chargement : des formes de publications (auteur, photo, légende). -->
          <div v-if="isLoadingFeed && items.length === 0" class="feed-skeleton">
            <div v-for="n in 3" :key="n" class="feed-skeleton__card">
              <div class="feed-skeleton__author">
                <SkeletonBlock width="36px" height="36px" radius="50%" />
                <div class="feed-skeleton__author-text">
                  <SkeletonBlock width="140px" height="13px" />
                  <SkeletonBlock width="90px" height="10px" />
                </div>
              </div>
              <SkeletonBlock aspect-ratio="4 / 3" radius="14px" />
              <SkeletonBlock width="60%" height="12px" />
            </div>
          </div>
          <!-- Rien (encore) : la photo des souvenirs éparpillés, et une invitation. -->
          <div v-else-if="items.length === 0" class="feed-empty">
            <img :src="feedBanner" alt="" class="feed-empty__img" />
            <span class="feed-empty__title">{{ feedFollowingOnly ? 'Rien de neuf chez vos abonnements' : 'Rien de nouveau pour l’instant' }}</span>
            <span class="feed-empty__text">
              {{ feedFollowingOnly ? 'Suivez d’autres voyageurs pour voir ici leurs albums et leurs photos à la une.' : 'Les prochains albums et photos à la une de la communauté apparaîtront ici.' }}
            </span>
            <PmBtn v-if="feedFollowingOnly" text="Trouver des voyageurs" :icon="mdiAccountSearchOutline" @click="activeTab = 'users'" />
          </div>
          <div v-else class="feed-list">
            <template
              v-for="(item, index) in items"
              :key="`${item.feedType}-${item.feedType === 'album' ? item.id : (item.dbId ?? item.id)}`"
            >
              <!-- Repère dans le temps (Aujourd'hui, Cette semaine…), au changement de période. -->
              <div v-if="feedHeadings[index]" class="feed-period">
                <span>{{ feedHeadings[index] }}</span>
              </div>
              <div v-reveal class="feed-reveal">
                <ExploreFeedAlbumCard v-if="item.feedType === 'album'" :album="item" @hidden="removeFeedItem(item)" />
                <ExploreFeedPhotoCard v-else :photo="item" @hidden="removeFeedItem(item)" />
              </div>
            </template>
          </div>

          <!-- Défilement infini : quand ce repère approche de l'écran, la page suivante se charge
               (cf. feedSentinel plus bas). -->
          <div v-if="hasMoreFeed()" ref="feedSentinel" class="d-flex justify-center py-6">
            <v-progress-circular v-if="isLoadingFeed" indeterminate color="primary" size="28" />
          </div>
        </div>
        <ExploreFeedAside v-if="!mobile" class="feed-layout__aside" />
        </div>
      </template>

      <!-- Exploration par thème : recherche libre + tags les plus utilisés en suggestion -->
      <template v-else-if="activeTab === 'theme'">
        <ExploreThemeSearch />
      </template>

      <!-- Adresses de la communauté : listes d'adresses collaboratives -->
      <template v-else-if="activeTab === 'addressLists'">
        <ExploreCommunityAddressLists />
      </template>

      <!-- Globe de la communauté : photos géolocalisées de tout le monde sur un globe 3D -->
      <template v-else-if="activeTab === 'communityGlobe'">
        <div class="d-flex justify-center" :class="{ 'globe-wrapper': isGlobeTab }">
          <ExploreCommunityGlobe />
        </div>
      </template>

      <!-- Utilisateurs -->
      <template v-else>
        <div class="d-flex justify-center mb-6">
          <div style="width: min(500px, 100%)">
            <BaseInputTextFields
              v-model="searchInput"
              label="Rechercher un utilisateur"
              placeholder="Nom d'utilisateur ou nom affiché..."
              :prepend-inner-icon="mdiMagnify"
              clearable
              rounded
            />
          </div>
        </div>

        <div v-if="isLoadingUsers && users.length === 0" class="users-skeleton">
          <div v-for="n in 6" :key="n" class="users-skeleton__row">
            <SkeletonBlock width="44px" height="44px" radius="50%" />
            <div class="feed-skeleton__author-text">
              <SkeletonBlock width="150px" height="13px" />
              <SkeletonBlock width="100px" height="10px" />
            </div>
          </div>
        </div>

        <div v-else-if="users.length === 0" class="text-center py-8">
          <BaseTypography
            text="Aucun utilisateur trouvé"
            :variant="ITypographyVariant.body1"
            class="text-medium-emphasis"
          />
        </div>

        <div v-else ref="usersTopEl" class="explore-grid" :class="{ 'explore-grid--loading': isLoadingUsers }">
          <ExploreUserCard v-for="user in users" :key="user.username" :user="user" />
        </div>

        <ExplorePager :model-value="usersPage" :total="usersTotal" :page-size="EXPLORE_USERS_PAGE_SIZE" item-label="voyageurs" @update:model-value="onUsersPage" />
      </template>
    </div>

    <!-- Uniquement sur les onglets à contenu scrollable classique — pas sur les adresses/le globe
         de la communauté (carte/globe plein cadre, pas de scroll vertical de page à proprement
         parler). Toujours affiché sur ces 3 onglets (pas de masquage conditionnel selon le scroll
         réellement possible, cf. ScrollToTopButton.vue — demande explicite). -->
    <ScrollToTopButton v-if="hasScrollButton" />
  </div>
</template>

<script setup lang="ts">
import PmChip from '@/components/ui-kit/form/PmChip.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import PageHeroBanner from '@/components/app/PageHeroBanner.vue'
import addressListsBanner from '@/assets/images/banners/adresses-lummi.webp'
import themeBanner from '@/assets/images/banners/themes-wayfinding.webp'
import usersBanner from '@/assets/images/banners/users-beach.webp'
import feedBanner from '@/assets/images/banners/feed-tapestry.webp'
import ExploreFeedAside from './components/ExploreFeedAside.vue'
import { feedPeriodHeadings } from './feedTimeGroups'
import { vReveal } from './revealOnScroll'
import type { IFeedType } from '@/composables/feed/useFeed'
import { useDisplay } from 'vuetify'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import { EXPLORE_USERS_PAGE_SIZE, useExploreUsers } from '@/composables/users/useExploreUsers'
import ExplorePager from './components/ExplorePager.vue'
import { scrollMainTo } from './explorePagination'
import { useFeed } from '@/composables/feed/useFeed'
import useToast from '@/composables/utils/useToast'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IFeedItem } from '@/services/feedService'
import { useLoaderStore } from '@/stores/loaderStore'
import {
  mdiAccountGroupOutline,
  mdiAccountHeartOutline,
  mdiChevronDown,
  mdiChevronUp,
  mdiAccountSearchOutline,
  mdiAirplane,
  mdiBookOpenPageVariantOutline,
  mdiImageMultipleOutline,
  mdiImageOutline,
  mdiMagnify,
  mdiNewspaperVariantOutline,
  mdiSilverwareForkKnife,
  mdiTagSearchOutline,
  mdiViewDashboardOutline
} from '@mdi/js'
import router from '@/router'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import ExploreUserCard from './components/ExploreUserCard.vue'
import ExploreFeedAlbumCard from './components/ExploreFeedAlbumCard.vue'
import FeedBackground from './components/FeedBackground.vue'
import ExploreFeedPhotoCard from './components/ExploreFeedPhotoCard.vue'
import ExploreThemeSearch from './components/ExploreThemeSearch.vue'
import ExploreCommunityAddressLists from './components/ExploreCommunityAddressLists.vue'
import ExploreCommunityGlobe from './components/ExploreCommunityGlobe.vue'

const loaderStore = useLoaderStore()
const toast = useToast()
const route = useRoute()

type ExploreTab = 'feed' | 'theme' | 'addressLists' | 'communityGlobe' | 'users'
const VALID_TABS: ExploreTab[] = ['feed', 'theme', 'addressLists', 'communityGlobe', 'users']

const activeTab = ref<ExploreTab>(VALID_TABS.includes(route.query.tab as ExploreTab) ? (route.query.tab as ExploreTab) : 'feed')

const TAB_TITLES: Record<ExploreTab, string> = {
  feed: "Fil d'actualité",
  theme: 'Rechercher par thème',
  addressLists: 'Adresses de la communauté',
  communityGlobe: 'Photos de la communauté',
  users: 'Utilisateurs'
}
const TAB_SUBTITLES: Record<ExploreTab, string> = {
  feed: 'Découvrez les derniers albums et photos à la une de la communauté',
  theme: 'Recherchez des photos par thème grâce aux tags de la communauté',
  addressLists: 'Créez et découvrez des listes d\'adresses collaboratives avec la communauté',
  communityGlobe: 'Toutes les photos publiques & géolocalisées des albums publics de la communauté',
  users: 'Recherchez et suivez d\'autres voyageurs'
}
const pageTitle = computed(() => TAB_TITLES[activeTab.value])
const pageSubtitle = computed(() => TAB_SUBTITLES[activeTab.value])
// Bandeau photo par onglet (les autres gardent le titre centré).
// `cover` : photo sur toute la largeur, texte par-dessus (sinon texte à gauche, photo entière à
// droite) ; `focus` : partie de la photo gardée visible quand elle est recadrée (mobile).
const TAB_BANNERS: Partial<Record<ExploreTab, { image: string; eyebrow: string; icon: string; cover?: boolean; focus?: string }>> = {
  // Souvenirs de voyage éparpillés (Tapestry of Journeys).
  feed: { image: feedBanner, eyebrow: 'À la une', icon: mdiNewspaperVariantOutline, cover: true, focus: '50% 45%' },
  theme: { image: themeBanner, eyebrow: 'Thèmes', icon: mdiTagSearchOutline },
  addressLists: { image: addressListsBanner, eyebrow: 'Bonnes adresses', icon: mdiSilverwareForkKnife },
  // Rio, le Pain de Sucre derrière, une voyageuse au premier plan (gardée visible sur mobile).
  users: { image: usersBanner, eyebrow: 'Voyageurs', icon: mdiAccountGroupOutline, cover: true, focus: '68% 55%' }
}
const USERS_CHIPS = [
  { label: 'Suivez leurs voyages', icon: mdiAirplane },
  { label: 'Leurs bonnes adresses', icon: mdiSilverwareForkKnife },
  { label: 'Leurs albums partagés', icon: mdiImageMultipleOutline }
]
const tabBanner = computed(() => TAB_BANNERS[activeTab.value])
const hasScrollButton = computed(() => activeTab.value === 'feed' || activeTab.value === 'theme' || activeTab.value === 'users')
// Plein cadre (PC et mobile) : pas de padding ni de titre au-dessus qui grignoterait la hauteur
// dispo — cf. meta géré au cas par cas pour cet onglet dans AppLayoutDefault.vue (une seule route
// pour tous les onglets Explorer, pas de meta statique possible ici).
const isGlobeTab = computed(() => activeTab.value === 'communityGlobe')

// Synchronise l'onglet actif avec l'URL (query `tab`) dans les deux sens : un lien direct vers
// /explorer?tab=addressLists ouvre bien cet onglet, un changement d'onglet met à jour l'URL
// (partageable/bookmarkable), et précédent/suivant du navigateur redevient utilisable pour
// naviguer entre onglets — aucun de ces trois points n'était possible avec un simple ref local.
watch(activeTab, async (tab) => {
  if (route.query.tab === tab) return
  // Simple changement de query : le routeur n'affiche pas l'écran de chargement (router/index.ts).
  await router.push({ query: { ...route.query, tab } })
})
watch(
  () => route.query.tab,
  (tab) => {
    if (VALID_TABS.includes(tab as ExploreTab) && tab !== activeTab.value) {
      activeTab.value = tab as ExploreTab
    }
  }
)

const { isLoading: isLoadingUsers, users, total: usersTotal, page: usersPage, search, goToPage: goToUsersPage } = useExploreUsers()
// Changement de page : retour en haut de la liste.
const usersTopEl = ref<HTMLElement | null>(null)
const onUsersPage = async (value: number) => {
  scrollMainTo(usersTopEl.value)
  await goToUsersPage(value)
}
const {
  isLoading: isLoadingFeed,
  items,
  total: feedTotal,
  type: feedType,
  followingOnly: feedFollowingOnly,
  hasMore: hasMoreFeed,
  load: loadFeed,
  loadMore: loadMoreFeed,
  setType: setFeedType,
  toggleFollowingOnly: toggleFeedFollowingOnly
} = useFeed()
const { mobile } = useDisplay()

const FEED_TYPES: { value: IFeedType; label: string; icon: string }[] = [
  { value: 'all', label: 'Tout', icon: mdiViewDashboardOutline },
  { value: 'albums', label: 'Albums', icon: mdiBookOpenPageVariantOutline },
  { value: 'photos', label: 'Photos à la une', icon: mdiImageOutline }
]
const currentFeedType = computed(() => FEED_TYPES.find((t) => t.value === feedType.value) ?? FEED_TYPES[0]!)
// Intertitre de période (Aujourd'hui, Cette semaine…) avant chaque publication, ou null.
const feedHeadings = computed(() => feedPeriodHeadings(items.value))

const removeFeedItem = (item: IFeedItem) => {
  items.value = items.value.filter((i) => i !== item)
  feedTotal.value = Math.max(0, feedTotal.value - 1)
  toast.displaySuccess({ message: 'Post masqué du fil.', hideCloseButton: true })
}

// Défilement infini du fil : repère placé sous la dernière publication, observé par rapport à
// l'écran (fonctionne aussi dans #main, le conteneur qui défile). Marge de 400px pour lancer le
// chargement un peu avant d'atteindre réellement le bas.
const feedSentinel = ref<HTMLElement | null>(null)
let feedObserver: IntersectionObserver | null = null

const observeFeedSentinel = () => {
  feedObserver?.disconnect()
  if (!feedSentinel.value) return
  feedObserver ??= new IntersectionObserver(
    async (entries) => {
      if (!entries.some((e) => e.isIntersecting) || isLoadingFeed.value) return
      await loadMoreFeed()
      // Le repère peut être encore visible (page courte, grand écran) : le ré-observer déclenche
      // une nouvelle vérification, sans quoi l'observateur ne se redéclencherait pas.
      observeFeedSentinel()
    },
    { rootMargin: '400px 0px' }
  )
  feedObserver.observe(feedSentinel.value)
}

// Le repère apparaît / disparaît avec l'onglet fil et selon qu'il reste des pages à charger.
watch(feedSentinel, () => observeFeedSentinel())

onBeforeUnmount(() => {
  feedObserver?.disconnect()
  feedObserver = null
})

const searchInput = ref('')
let debounceTimeout: ReturnType<typeof setTimeout> | null = null

watch(searchInput, (value) => {
  if (debounceTimeout) clearTimeout(debounceTimeout)
  debounceTimeout = setTimeout(() => search(value.trim()), 300)
})

onMounted(async () => {
  await Promise.all([loadFeed(), search('')])
  loaderStore.hide()
})
</script>

<style scoped>
/* Bandeau photo (Thèmes, Adresses de la communauté) : même largeur que la grille des listes. */
/* Page suivante en cours de chargement : la page affichée s'estompe. */
.explore-grid--loading {
  opacity: var(--pm-alpha-50);
  transition: opacity 0.2s ease;
}

.explore-banner {
  max-width: 1160px;
  margin: 0 auto 28px;
}

/* Photo pleine largeur : plus haute, pour laisser respirer la plage et les montagnes. */
.explore-banner--cover {
  min-height: 360px;
}

.explore-banner__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}

/* Pastilles en verre dépoli (comme sur la page des plans de voyage). */
.explore-banner__chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-35));
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-12));
  backdrop-filter: blur(8px);
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-sm);
  font-weight: 700;
}

@media (max-width: 559px) {
  .explore-banner--cover {
    min-height: 420px;
  }

  /* Fil d'actualité : bandeau en paysage, bas, pour arriver vite aux publications. */
  .explore-banner--cover.explore-banner--feed {
    min-height: 240px;
  }
}

.explore-page--globe {
  height: 100%;
}

.explore-content--globe {
  height: 100%;
}

.globe-wrapper {
  width: 100%;
  height: 100%;
}

/* Fil au centre (cartes ~640 px) et colonne de droite collée en défilant (PC). */
.feed-layout {
  display: grid;
  grid-template-columns: minmax(0, 640px) 300px;
  justify-content: center;
  align-items: start;
  gap: 28px;
}

.feed-layout__aside {
  position: sticky;
  top: 16px;
}

.feed-content {
  min-width: 0;
}

@media (max-width: 1023px) {
  .feed-layout {
    grid-template-columns: minmax(0, 640px);
  }
}

/* Filtres du fil : pastilles, une seule active. */
/* Fond du fil (FeedBackground.vue, z-index négatif) : contenu dans la page, sous le fil. */
.explore-page--feed {
  position: relative;
  isolation: isolate;
  min-height: 100%;
}

.feed-filters {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 22px;
}

/* Chaque moitié prend toute sa colonne ; texte tronqué plutôt que débordant. */
.feed-filters__btn {
  justify-content: center;
  width: 100%;
  min-width: 0;
}

.feed-filters__label {
  overflow: hidden;
  text-overflow: ellipsis;
}

.feed-filters__chevron {
  margin-left: auto;
}

/* Repère dans le temps : petit intertitre entre deux traits. */
.feed-period {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 6px 0 -6px;
  font-size: var(--pm-text-xs);
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primaryText));
}

.feed-period::before,
.feed-period::after {
  content: '';
  flex: 1;
  height: 1px;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-18));
}

/* Publication : apparaît en douceur en arrivant à l'écran (cf. revealOnScroll.ts). */
.feed-reveal {
  opacity: 0;
  transform: translateY(24px);
  transition:
    opacity 0.5s ease,
    transform 0.5s cubic-bezier(0.2, 0.8, 0.3, 1);
}

.feed-reveal.is-revealed {
  opacity: 1;
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  .feed-reveal {
    opacity: 1;
    transform: none;
    transition: none;
  }
}

/* Fil vide : la photo des souvenirs, un titre et une invitation. */
.feed-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 8px 0 32px;
  text-align: center;
}

.feed-empty__img {
  width: min(360px, 100%);
  aspect-ratio: 3 / 2;
  margin-bottom: 8px;
  border-radius: var(--pm-radius-xl);
  object-fit: cover;
  box-shadow: var(--pm-shadow-lg);
}

.feed-empty__title {
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: var(--pm-text-2xl);
  font-weight: 700;
}

.feed-empty__text {
  max-width: 380px;
  margin-bottom: 8px;
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.explore-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.feed-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Squelettes du fil et de la liste des utilisateurs pendant le chargement. */
.feed-skeleton {
  display: flex;
  flex-direction: column;
  gap: 28px;
  padding: 8px 0 24px;
}

.feed-skeleton__card {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.feed-skeleton__author,
.users-skeleton__row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.feed-skeleton__author-text {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.users-skeleton {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 12px 4px;
}
</style>
