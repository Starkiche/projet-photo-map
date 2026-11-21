<template>
  <template v-if="notFound">
    <NotFoundView />
  </template>
  <template v-else>
    <!-- Profil sur le modèle de /bienvenue/profil : couverture, identité sur une ligne (photo, nom,
         @pseudo, abonnés · abonnements, Suivre), bio et centres d'intérêt, puis les onglets à la Instagram (Vitrine par défaut, Adresses, Albums, Globe,
         Statistiques) — même page sur son propre profil et sur celui d'un autre. -->
    <HomeHero ref="homeHeroRef" :cover-url="profile?.coverUrl" :is-own-profile="isOwnProfile" @cover-updated="onCoverUpdated" />
    <div class="profile-page">
      <template v-if="profile">
        <HomeProfileHeader
          ref="profileHeaderRef"
          :username="username"
          :display-name="displayName"
          :avatar-url="profile.avatarUrl"
          :is-own-profile="isOwnProfile"
          :badge-catalog="profile.badgeCatalog"
          :challenge-achievements="profile.challengeAchievements"
          :is-premium="profile.isPremium"
          @avatar-updated="onAvatarUpdated"
        >
          <template #meta>
            <span class="profile-meta__handle">
              @{{ username }}
              <v-icon v-if="profile.isPrivate" :icon="mdiLockOutline" size="14" title="Compte privé" />
            </span>
          </template>
          <!-- À droite du nom : abonnés / abonnements (pastilles chiffrées, ouvrent la liste), puis les
               boutons de suivi sur le profil d'un autre. -->
          <template #actions>
            <div class="profile-header-right">
              <div class="profile-follow-stats">
                <button type="button" class="profile-follow-stat" @click="openFollowList('followers')">
                  <span class="profile-follow-stat__value">{{ profile.followerCount.toLocaleString('fr-FR') }}</span>
                  <span class="profile-follow-stat__label">{{ profile.followerCount > 1 ? 'abonnés' : 'abonné' }}</span>
                </button>
                <button type="button" class="profile-follow-stat" @click="openFollowList('following')">
                  <span class="profile-follow-stat__value">{{ profile.followingCount.toLocaleString('fr-FR') }}</span>
                  <span class="profile-follow-stat__label">
                    {{ profile.followingCount > 1 ? 'abonnements' : 'abonnement' }}
                  </span>
                </button>
              </div>
              <HomeFollowBar
                v-if="isAuthenticated && !isOwnProfile"
                :follow-status="profile.followStatus"
                :is-private="profile.isPrivate"
                :is-loading="followLoading"
                @toggle-follow="onToggleFollow"
              />
            </div>
          </template>
        </HomeProfileHeader>

        <!-- Son propre accueil : notifications pas encore activées sur cet appareil. -->
        <PushInviteBanner v-if="isOwnProfile" />

        <div class="profile-about">
          <HomeBio :bio="profile.bio" />
          <HomeInterests :interests="profile.interests ?? []" />
          <!-- Badges : médailles débloquées seules, sous la bio — sur mobile seulement (sur PC, déjà dans la
               barre latérale du profil). -->
          <HomeBadges :catalog="profile.badgeCatalog" :achievements="profile.challengeAchievements" class="profile-badges-mobile" />
        </div>
      </template>
      <!-- Chargement : la forme de l'en-tête (photo, nom, compteurs) en attendant les données. -->
      <div v-else class="profile-skeleton">
        <SkeletonBlock width="112px" height="112px" radius="50%" class="profile-skeleton__avatar" />
        <div class="profile-skeleton__text">
          <SkeletonBlock width="200px" height="26px" />
          <SkeletonBlock width="240px" height="12px" />
        </div>
      </div>

      <HomeProfileCompletion
        v-if="isOwnProfile && profile"
        :profile="profile"
        @trigger-avatar="profileHeaderRef?.triggerAvatarInput()"
        @trigger-cover="homeHeroRef?.triggerCoverInput()"
        @add-album="openAddAlbumModal"
        @add-address="openAddAdresseModal"
      />

      <template v-if="profile">
        <!-- Espace au-dessus des onglets (repère du défilement au changement d'onglet). -->
        <div ref="tabsAnchorRef" class="profile-tabs-anchor" />
        <HomeProfileTabs :username="username" :active-tab="activeTab" />

        <!-- Contenu de l'onglet ouvert, monté à la demande (carte, globe, statistiques ne se
             chargent qu'à l'ouverture de leur onglet). `key` : remonté en changeant de profil. -->
        <div :key="`${username}-${activeTab}`" class="profile-tab-panel">
          <HomeFeaturedPhotos v-if="activeTab === 'vitrine'" :username="username" :is-own-profile="isOwnProfile" />
          <template v-else-if="activeTab === 'adresses'">
            <!-- Meilleures adresses en tête, puis la carte de toutes les adresses (étoile sur les
                 meilleures). -->
            <HomeTopAddresses :username="username" :display-name="displayName" :is-own-profile="isOwnProfile" />
            <AdressesPage :username="username" embedded class="profile-tab-panel__map" />
          </template>
          <VoyagesListPage v-else-if="activeTab === 'albums'" :username="username" embedded />
          <PhotoGlobeCesium v-else-if="activeTab === 'globe'" :username="username" embedded />
          <HomeStats v-else-if="activeTab === 'stats'" :username="username" embedded />
        </div>
      </template>
    </div>
    <ScrollToTopButton />
    <!-- Mobile seulement : sur PC, les Réglages sont déjà dans la sidebar Profil à gauche. -->
    <ProfileSettingsFab v-if="isAuthenticated && isOwnProfile && mobile" />
  </template>
</template>

<script setup lang="ts">
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import { useFollow } from '@/composables/users/useFollow'
import { usersService, type PublicProfile } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import NotFoundView from '../catch/views/NotFoundView.vue'
import HomeHero from './components/HomeHero.vue'
import HomeProfileHeader from './components/HomeProfileHeader.vue'
import HomeBadges from './components/HomeBadges.vue'
import ProfileSettingsFab from './components/ProfileSettingsFab.vue'
import HomeTopAddresses from './components/HomeTopAddresses.vue'
import HomeFollowBar from './components/HomeFollowBar.vue'
import PushInviteBanner from '@/components/app/PushInviteBanner.vue'
import HomeProfileCompletion from './components/HomeProfileCompletion.vue'
import HomeBio from './components/HomeBio.vue'
import HomeFeaturedPhotos from './components/HomeFeaturedPhotos.vue'
import HomeProfileTabs from './components/HomeProfileTabs.vue'
import { parseProfileTab } from './helpers/profileTabs'
import { mdiLockOutline } from '@mdi/js'
import HomeInterests from './components/HomeInterests.vue'
import ModalFollowList from './components/ModalFollowList.vue'
import ModalAddAdresse from '../adressesPage/components/ModalAddAdresse.vue'
import ModalConfirmUnfollow from '@/components/app/ModalConfirmUnfollow.vue'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useRoute } from 'vue-router'

// Contenus d'onglets lourds (carte Leaflet, globe Cesium, statistiques, bibliothèque) : chargés
// seulement à l'ouverture de leur onglet.
const AdressesPage = defineAsyncComponent(() => import('../adressesPage/AdressesPage.vue'))
const VoyagesListPage = defineAsyncComponent(() => import('../voyagesPage/VoyagesListPage.vue'))
const PhotoGlobeCesium = defineAsyncComponent(() => import('../allPicturesPage/components/PhotoGlobeCesium.vue'))
const HomeStats = defineAsyncComponent(() => import('./components/HomeStats.vue'))

const props = defineProps<{ username: string }>()

const route = useRoute()
const activeTab = computed(() => parseProfileTab(route.query))

// Changement d'onglet : si les onglets sont collés en haut (page défilée sous l'en-tête), le
// nouveau contenu commence juste sous eux ; sinon la page reste où elle est (le routeur ne
// remonte pas en haut pour un changement d'onglet, cf. scrollBehavior dans router/index.ts).
const tabsAnchorRef = ref<HTMLElement>()
watch(activeTab, () => {
  const main = document.getElementById('main')
  const anchor = tabsAnchorRef.value
  if (!main || !anchor) return
  // Bas de l'espace au-dessus des onglets = position à partir de laquelle ils sont collés.
  const stickTop = anchor.getBoundingClientRect().bottom - main.getBoundingClientRect().top + main.scrollTop
  if (main.scrollTop > stickTop) main.scrollTop = stickTop
})

const homeHeroRef = ref<InstanceType<typeof HomeHero>>()
const profileHeaderRef = ref<InstanceType<typeof HomeProfileHeader>>()

const loaderStore = useLoaderStore()
const authStore = useAuthStore()
const { mobile } = useDisplay()
const modalStore = useModalStore()
const { isLoading: followLoading, toggleFollow } = useFollow()

const profile = ref<PublicProfile | null>(null)
const notFound = ref(false)
const displayName = ref('')

const isAuthenticated = computed(() => authStore.isAuthenticated)
const isOwnProfile = computed(() => authStore.currentUsername === props.username)

// Le follow d'un compte privé passe en 'pending' (pas encore un vrai follower) : dans ce cas
// le compteur d'abonnés ne bouge pas encore, seul le statut affiché change.
const performToggleFollow = async () => {
  if (!profile.value) return
  const result = await toggleFollow(profile.value.username, profile.value.followStatus)
  if (result) {
    profile.value.followStatus = result.status
    if (result.followerCount !== undefined) profile.value.followerCount = result.followerCount
  }
}

// Seul le passage 'following' → 'none' (un vrai désabonnement) est confirmé — suivre, ou annuler
// une demande encore 'pending', restent des actions immédiates sans friction.
const onToggleFollow = () => {
  if (!profile.value) return
  if (profile.value.followStatus === 'following') {
    modalStore.open({
      component: ModalConfirmUnfollow,
      componentProps: {
        displayName: profile.value.displayName || profile.value.username,
        onConfirmed: performToggleFollow
      }
    })
    return
  }
  performToggleFollow()
}

const openFollowList = (mode: 'followers' | 'following') => {
  if (!profile.value) return
  modalStore.open({
    component: ModalFollowList,
    componentProps: {
      username: profile.value.username,
      mode,
      isOwnProfile: isOwnProfile.value,
      onChanged: () => {
        if (!profile.value) return
        if (mode === 'followers') profile.value.followerCount = Math.max(0, profile.value.followerCount - 1)
        else profile.value.followingCount = Math.max(0, profile.value.followingCount - 1)
      }
    }
  })
}

const onAvatarUpdated = (avatarUrl: string | undefined) => {
  if (profile.value) profile.value.avatarUrl = avatarUrl
}

const onCoverUpdated = (coverUrl: string | undefined) => {
  if (profile.value) profile.value.coverUrl = coverUrl
}

// Photo de profil / couverture changée (appareil, photo d'album…) : son propre profil suit.
const onProfileMediaUpdated = (payload: unknown) => {
  const { kind, url } = payload as { kind: 'avatar' | 'cover'; url?: string }
  if (!isOwnProfile.value) return
  if (kind === 'avatar') onAvatarUpdated(url)
  else onCoverUpdated(url)
}
bus.on(EventBusName.PROFILE_MEDIA_UPDATED, onProfileMediaUpdated)
onUnmounted(() => bus.off(EventBusName.PROFILE_MEDIA_UPDATED, onProfileMediaUpdated))

const openAddAlbumModal = () => {
  router.push({ name: RouteName.ADD_ALBUM, params: { username: props.username } })
}

const openAddAdresseModal = () => {
  modalStore.open({ component: ModalAddAdresse })
}

// Accepter une demande de follow depuis la cloche de notifications (n'importe quelle page) change
// MON nombre d'abonnés — sans ça, le compteur affiché ici restait figé jusqu'à un rechargement
// manuel si on se trouvait déjà sur son propre profil pendant l'acceptation.
const onFollowersChanged = async () => {
  if (!isOwnProfile.value) return
  profile.value = await usersService.getByUsername(props.username)
}
bus.on(EventBusName.FOLLOWERS_CHANGED, onFollowersChanged)

// Création d'adresse via le modal ouvert depuis "Complétez votre profil" : rafraîchit le
// compteur affiché ici, sinon l'étape resterait cochée "à faire" jusqu'à un rechargement manuel
// (même limite déjà rencontrée et corrigée pour le compteur d'abonnés, cf. onFollowersChanged).
const onAdresseCreated = async () => {
  if (!isOwnProfile.value) return
  profile.value = await usersService.getByUsername(props.username)
}
bus.on(EventBusName.TRIGGER_RELOAD_ADRESSES, onAdresseCreated)

const scrollToTop = () => {
  const main = document.getElementById('main')
  if (main) {
    main.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

const fetchData = async (): Promise<boolean> => {
  try {
    profile.value = await usersService.getByUsername(props.username)
    displayName.value = profile.value.displayName ?? profile.value.username
    return true
  } catch (err) {
    if (isNotFoundError(err)) {
      notFound.value = true
      return true
    }
    return false
  }
}

function isNotFoundError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'response' in err &&
    (err as { response?: { status?: number } }).response?.status === 404
  )
}

const load = async () => {
  loaderStore.show()
  notFound.value = false

  let success = await fetchData()

  // Retry up to 3 times with 8s delay between attempts (Render cold start ~30-50s)
  let attempts = 0
  while (!success && attempts < 3) {
    await new Promise((resolve) => setTimeout(resolve, 8000))
    success = await fetchData()
    attempts++
  }

  loaderStore.hide()
  if (!notFound.value) scrollToTop()
}

onMounted(load)
watch(() => props.username, load)

onUnmounted(() => {
  bus.off(EventBusName.FOLLOWERS_CHANGED, onFollowersChanged)
  bus.off(EventBusName.TRIGGER_RELOAD_ADRESSES, onAdresseCreated)
})
</script>

<style>
.v-card-title {
  width: 100%;
  text-align: center;
  justify-content: center;
  padding: 0.5rem 0;
}

.masonry-container {
  column-count: 3;
  column-gap: 20px;
  padding: 0 20px;
  margin-bottom: 2%;
}

.masonry-item {
  break-inside: avoid;
  margin-bottom: 20px;
}

@media (max-width: 1279px) {
  .masonry-container {
    column-count: 2;
  }
}

@media (max-width: 559px) {
  .masonry-container {
    column-count: 1;
  }
}

</style>

<style scoped>
/* Colonne du profil (même largeur que la vitrine d'avant). */
.profile-page {
  max-width: 980px;
  margin: 0 auto;
  padding: 0 24px 56px;
}

.profile-meta__handle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--pm-text-lg);
  font-weight: 500;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.profile-header-right {
  display: flex;
  align-items: center;
  gap: 14px;
}

.profile-follow-stats {
  display: flex;
  gap: 8px;
}

/* Pastille chiffrée : nombre en gros, libellé en petites capitales dessous. */
.profile-follow-stat {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 92px;
  padding: 7px 16px 8px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-md);
  text-align: left;
  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    translate 0.2s ease;
}

.profile-follow-stat:hover {
  border-color: rgba(var(--v-theme-primary), var(--pm-alpha-50));
  translate: 0 -2px;
}

.profile-follow-stat__value {
  font-size: var(--pm-text-xl);
  font-weight: 800;
  line-height: 1.15;
  color: rgb(var(--v-theme-primary));
}

.profile-follow-stat__label {
  font-size: var(--pm-text-xs);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.profile-about {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 18px;
}

.profile-tabs-anchor {
  height: 28px;
}

/* Contenu d'un onglet : le premier titre de section (Vitrine, Meilleures adresses) sans la grande
   marge prévue entre deux sections. */
.profile-tab-panel :deep(.section-head:first-child) {
  margin-top: 4px;
}

.profile-tab-panel__map {
  margin-top: 20px;
}

@media (min-width: 560px) {
  .profile-badges-mobile {
    display: none;
  }
}

/* Chargement : la forme de l'en-tête. */
.profile-skeleton {
  display: flex;
  align-items: flex-end;
  gap: 20px;
}

.profile-skeleton__avatar {
  flex-shrink: 0;
  margin-top: -56px;
  border: 4px solid rgb(var(--v-theme-surface));
}

.profile-skeleton__text {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 8px;
}

@media (max-width: 559px) {
  .profile-page {
    padding: 0 16px 40px;
  }

  .profile-header-right {
    flex-direction: column;
  }

  .profile-follow-stat {
    align-items: center;
    text-align: center;
  }

  .profile-about {
    align-items: center;
    text-align: center;
  }

  .profile-tabs-anchor {
    height: 20px;
  }

  .profile-about :deep(.profile-interests) {
    justify-content: center;
  }

  .profile-skeleton {
    flex-direction: column;
    align-items: center;
  }
}
</style>
