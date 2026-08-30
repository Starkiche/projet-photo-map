<template>
  <div class="px-5 py-6">
    <BaseTypography :text="pageTitle" :variant="ITypographyVariant.h1" class="text-center mb-2" />
    <BaseTypography
      :text="pageSubtitle"
      :variant="ITypographyVariant.body1"
      class="text-center text-medium-emphasis mb-6"
    />

    <!-- Sur PC : sidebar de sous-menus à gauche (même motif que SettingsPage.vue). Sur mobile,
         une sidebar pleine largeur pousserait tout le contenu vers le bas — le sélecteur compact
         en boutons reste plus adapté, conservé pour ce cas. -->
    <!-- `overflow-x: auto` (classe .explore-tabs-scroll ci-dessous) : 5 onglets avec icône + libellé
         complet ne tiennent sur aucune largeur de téléphone — repéré visuellement, le dernier onglet
         se faisait purement et simplement couper ("Rechercher par thème" tronqué, "Adresses"/"Globe"/
         "Utilisateurs" poussés hors écran, inatteignables). Défilement horizontal plutôt que
         tronquer les libellés ou passer en icônes seules, pour rester lisible sans redesign. -->
    <div v-if="mobile" class="d-flex mb-6 explore-tabs-scroll">
      <v-btn-toggle v-model="activeTab" mandatory color="primary" rounded="lg" density="comfortable">
        <v-btn value="feed" :prepend-icon="mdiNewspaperVariantOutline">Fil d'actualité</v-btn>
        <v-btn value="theme" :prepend-icon="mdiTagOutline">Rechercher par thème</v-btn>
        <v-btn value="addressLists" :prepend-icon="mdiMapMarkerMultipleOutline">Adresses de la communauté</v-btn>
        <v-btn value="communityGlobe" :prepend-icon="mdiEarth">Globe de la communauté</v-btn>
        <v-btn value="users" :prepend-icon="mdiAccountSearchOutline">Utilisateurs</v-btn>
      </v-btn-toggle>
    </div>

    <div class="explore-layout">
      <v-list v-if="!mobile" class="explore-sidebar" nav>
        <v-list-item
          :active="activeTab === 'feed'"
          :prepend-icon="mdiNewspaperVariantOutline"
          title="Fil d'actualité"
          rounded="lg"
          color="primary"
          @click="activeTab = 'feed'"
        />
        <v-list-item
          :active="activeTab === 'theme'"
          :prepend-icon="mdiTagOutline"
          title="Rechercher par thème"
          rounded="lg"
          color="primary"
          @click="activeTab = 'theme'"
        />
        <v-list-item
          :active="activeTab === 'addressLists'"
          :prepend-icon="mdiMapMarkerMultipleOutline"
          title="Adresses de la communauté"
          rounded="lg"
          color="primary"
          @click="activeTab = 'addressLists'"
        />
        <v-list-item
          :active="activeTab === 'communityGlobe'"
          :prepend-icon="mdiEarth"
          title="Globe de la communauté"
          rounded="lg"
          color="primary"
          @click="activeTab = 'communityGlobe'"
        />
        <v-list-item
          :active="activeTab === 'users'"
          :prepend-icon="mdiAccountSearchOutline"
          title="Utilisateurs"
          rounded="lg"
          color="primary"
          @click="activeTab = 'users'"
        />
      </v-list>

      <div class="explore-content">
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

            <div v-if="hasMoreFeed()" class="d-flex justify-center mt-4">
              <BaseBtnPrimary text="Charger plus" variant="outlined" :loading="isLoadingFeed" @click="loadMoreFeed()" />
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
          <div class="d-flex justify-center">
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
    </div>

    <HelpButton v-if="isAuthenticated" page-key="explorer" :raised="false" />
  </div>
</template>

<script setup lang="ts">
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import HelpButton from '@/components/app/HelpButton.vue'
import { useExploreUsers } from '@/composables/users/useExploreUsers'
import { useFeed } from '@/composables/feed/useFeed'
import useToast from '@/composables/utils/useToast'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IFeedItem } from '@/services/feedService'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { mdiAccountSearchOutline, mdiEarth, mdiMagnify, mdiMapMarkerMultipleOutline, mdiNewspaperVariantOutline, mdiTagOutline } from '@mdi/js'
import router from '@/router'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'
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
const { mobile } = useDisplay()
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
  communityGlobe: 'Toutes les photos géolocalisées de la communauté, sur un globe 3D',
  users: 'Recherchez et suivez d\'autres voyageurs'
}
const pageTitle = computed(() => TAB_TITLES[activeTab.value])
const pageSubtitle = computed(() => TAB_SUBTITLES[activeTab.value])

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
.explore-tabs-scroll {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  /* Marge négative + padding égal : la barre peut défiler jusqu'au bord de l'écran (pas juste
     jusqu'au padding de `.px-5` du conteneur parent) sans que le premier/dernier onglet ne soit
     collé pile au bord. */
  margin: 0 -20px;
  padding: 0 20px;
}

/* !important nécessaire : les styles internes de Vuetify pour .v-btn-toggle/.v-btn (flex par
   défaut, susceptible de rétrécir) l'emportaient sinon sur ces règles à spécificité égale — sans
   ça le groupe se contentait de se comprimer pour tenir dans le conteneur au lieu de déborder,
   d'où le texte tronqué au lieu d'un vrai défilement (vérifié : scrollWidth == clientWidth tant
   que ces règles n'étaient pas forcées). */
.explore-tabs-scroll :deep(.v-btn-toggle) {
  flex: 0 0 auto !important;
  width: max-content !important;
  max-width: none !important;
}

.explore-tabs-scroll :deep(.v-btn) {
  flex: 0 0 auto !important;
  white-space: nowrap !important;
}

.explore-layout {
  display: flex;
  align-items: flex-start;
  gap: 32px;
}

.explore-sidebar {
  width: 240px;
  flex-shrink: 0;
  position: sticky;
  top: 24px;
}

.explore-content {
  flex: 1 1 auto;
  min-width: 0;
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
