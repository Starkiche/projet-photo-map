<template>
  <!-- Globe de la communauté : plein cadre sur PC comme sur mobile — pas de titre/sous-titre, pas de
       padding, pas de scroll de page (cf. AppLayoutDefault.vue) qui grignoterait la place ou
       laisserait deviner qu'autre chose que le globe existe sur cette page (demande explicite). -->
  <div class="explore-page" :class="isGlobeTab ? 'explore-page--globe' : 'px-5 py-6'">
    <template v-if="!isGlobeTab">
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
        <div class="feed-content">
          <div v-if="isLoadingFeed && items.length === 0" class="d-flex justify-center py-8">
            <v-progress-circular indeterminate color="primary" />
          </div>
          <div v-else-if="items.length === 0" class="text-center py-4">
            <BaseTypography
              text="Aucune publication pour l'instant"
              :variant="ITypographyVariant.body2"
              class="text-medium-emphasis"
            />
          </div>
          <div v-else class="feed-list">
            <template
              v-for="item in items"
              :key="`${item.feedType}-${item.feedType === 'album' ? item.id : (item.dbId ?? item.id)}`"
            >
              <ExploreFeedAlbumCard v-if="item.feedType === 'album'" :album="item" @hidden="removeFeedItem(item)" />
              <ExploreFeedPhotoCard v-else :photo="item" @hidden="removeFeedItem(item)" />
            </template>
          </div>

          <!-- Défilement infini : quand ce repère approche de l'écran, la page suivante se charge
               (cf. feedSentinel plus bas). -->
          <div v-if="hasMoreFeed()" ref="feedSentinel" class="d-flex justify-center py-6">
            <v-progress-circular v-if="isLoadingFeed" indeterminate color="primary" size="28" />
          </div>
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

        <div v-if="isLoadingUsers && users.length === 0" class="d-flex justify-center py-8">
          <v-progress-circular indeterminate color="primary" />
        </div>

        <div v-else-if="users.length === 0" class="text-center py-8">
          <BaseTypography
            text="Aucun utilisateur trouvé"
            :variant="ITypographyVariant.body1"
            class="text-medium-emphasis"
          />
        </div>

        <div v-else class="explore-grid">
          <ExploreUserCard v-for="user in users" :key="user.username" :user="user" />
        </div>

        <div v-if="hasMoreUsers()" class="d-flex justify-center mt-6">
          <BaseBtnPrimary text="Charger plus" variant="outlined" :loading="isLoadingUsers" @click="loadMoreUsers()" />
        </div>
      </template>
    </div>

    <!-- Uniquement sur les onglets à contenu scrollable classique — pas sur les adresses/le globe
         de la communauté (carte/globe plein cadre, pas de scroll vertical de page à proprement
         parler). Toujours affiché sur ces 3 onglets (pas de masquage conditionnel selon le scroll
         réellement possible, cf. ScrollToTopButton.vue — demande explicite). -->
    <ScrollToTopButton v-if="hasScrollButton" />
    <!-- `raised` doit suivre la présence de ScrollToTopButton ci-dessus : sinon HelpButton
         (position basse par défaut, "pas de bouton de scroll sur Explorer") se superpose
         exactement dessus sur ces 3 onglets et le cache entièrement (même position, rendu après).
         Idem sur l'onglet adresses de la communauté : "raised" laisse sa position "base" libre pour
         le bouton "+" (ExploreCommunityAddressLists.vue), même schéma que HelpButton/"+" sur
         AdressesPage.vue. -->
    <HelpButton v-if="isAuthenticated" page-key="explorer" :raised="hasScrollButton || activeTab === 'addressLists'" />
  </div>
</template>

<script setup lang="ts">
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import HelpButton from '@/components/app/HelpButton.vue'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import { useExploreUsers } from '@/composables/users/useExploreUsers'
import { useFeed } from '@/composables/feed/useFeed'
import useToast from '@/composables/utils/useToast'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IFeedItem } from '@/services/feedService'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { mdiMagnify } from '@mdi/js'
import router from '@/router'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import ExploreUserCard from './components/ExploreUserCard.vue'
import ExploreFeedAlbumCard from './components/ExploreFeedAlbumCard.vue'
import ExploreFeedPhotoCard from './components/ExploreFeedPhotoCard.vue'
import ExploreThemeSearch from './components/ExploreThemeSearch.vue'
import ExploreCommunityAddressLists from './components/ExploreCommunityAddressLists.vue'
import ExploreCommunityGlobe from './components/ExploreCommunityGlobe.vue'

const loaderStore = useLoaderStore()
const authStore = useAuthStore()
const toast = useToast()
const route = useRoute()
const isAuthenticated = computed(() => authStore.isAuthenticated)

type ExploreTab = 'feed' | 'theme' | 'addressLists' | 'communityGlobe' | 'users'
const VALID_TABS: ExploreTab[] = ['feed', 'theme', 'addressLists', 'communityGlobe', 'users']

const activeTab = ref<ExploreTab>(VALID_TABS.includes(route.query.tab as ExploreTab) ? (route.query.tab as ExploreTab) : 'feed')

const TAB_TITLES: Record<ExploreTab, string> = {
  feed: "Fil d'actualité",
  theme: 'Rechercher par thème',
  addressLists: 'Adresses de la communauté',
  communityGlobe: 'Globe de la communauté',
  users: 'Utilisateurs'
}
const TAB_SUBTITLES: Record<ExploreTab, string> = {
  feed: 'Découvrez les derniers albums et photos à la une de la communauté',
  theme: 'Recherchez des photos par thème grâce aux tags de la communauté',
  addressLists: 'Créez et découvrez des listes d\'adresses collaboratives avec la communauté',
  communityGlobe: 'Toutes les photos géolocalisées de la communauté, sur une carte',
  users: 'Recherchez et suivez d\'autres voyageurs'
}
const pageTitle = computed(() => TAB_TITLES[activeTab.value])
const pageSubtitle = computed(() => TAB_SUBTITLES[activeTab.value])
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
  await router.push({ query: { ...route.query, tab } })
  // Le guard global (router/index.ts) affiche le loader plein écran sur toute navigation, y
  // compris ce changement de query sur la même page — un changement d'onglet est instantané
  // (contenu déjà en mémoire), pas besoin de ce loader ici.
  loaderStore.hide()
})
watch(
  () => route.query.tab,
  (tab) => {
    if (VALID_TABS.includes(tab as ExploreTab) && tab !== activeTab.value) {
      activeTab.value = tab as ExploreTab
    }
  }
)

const { isLoading: isLoadingUsers, users, hasMore: hasMoreUsers, search, loadMore: loadMoreUsers } = useExploreUsers()
const {
  isLoading: isLoadingFeed,
  items,
  total: feedTotal,
  hasMore: hasMoreFeed,
  load: loadFeed,
  loadMore: loadMoreFeed
} = useFeed()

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

.feed-content {
  max-width: 900px;
  margin: 0 auto;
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
</style>
