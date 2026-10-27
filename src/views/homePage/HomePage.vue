<template>
  <template v-if="notFound">
    <NotFoundView />
  </template>
  <template v-else>
    <div class="mb-5">
      <HomeHero ref="homeHeroRef" :cover-url="profile?.coverUrl" :is-own-profile="isOwnProfile" @cover-updated="onCoverUpdated" />
      <v-card v-if="profile" variant="outlined" rounded="lg" class="profile-card mx-auto">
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
        />
        <HomeFollowBar
          :username="username"
          :photo-count="profile.photoCount"
          :address-count="profile.addressCount"
          :follower-count="profile.followerCount"
          :following-count="profile.followingCount"
          :follow-status="profile.followStatus"
          :is-private="profile.isPrivate"
          :is-loading="followLoading"
          :show-follow-button="isAuthenticated && !isOwnProfile"
          @toggle-follow="onToggleFollow"
          @open-followers="openFollowList('followers')"
          @open-following="openFollowList('following')"
        />
      </v-card>
      <!-- Chargement : la forme de la carte de profil (photo, nom, compteurs) en attendant les données. -->
      <v-card v-else variant="outlined" rounded="lg" class="profile-card profile-card--skeleton mx-auto">
        <div class="profile-skeleton">
          <SkeletonBlock width="112px" height="112px" radius="50%" class="profile-skeleton__avatar" />
          <div class="profile-skeleton__text">
            <SkeletonBlock width="180px" height="22px" />
            <SkeletonBlock width="110px" height="12px" />
          </div>
        </div>
        <div class="profile-skeleton__stats">
          <SkeletonBlock v-for="n in 4" :key="n" height="52px" radius="12px" />
        </div>
      </v-card>
      <!-- Badges : bloc dédié sous les statistiques (plus à côté du nom, trop chargé sur mobile). -->
      <HomeBadges
        v-if="profile"
        :catalog="profile.badgeCatalog"
        :achievements="profile.challengeAchievements"
      />
      <v-divider
        v-if="profile && isOwnProfile && !isProfileComplete(profile)"
        color="primary"
        opacity="1"
        thickness="2"
        class="mx-5"
      />
      <HomeProfileCompletion
        v-if="isOwnProfile && profile"
        :profile="profile"
        @trigger-avatar="profileHeaderRef?.triggerAvatarInput()"
        @trigger-cover="homeHeroRef?.triggerCoverInput()"
        @add-album="openAddAlbumModal"
        @add-address="openAddAdresseModal"
      />
      <div class="px-5">
        <HomeInterests :interests="profile?.interests ?? []" />
        <DevNoticeBanner v-if="profile" class="my-4" />
        <HomeBio :bio="profile?.bio" />
      </div>
      <HomeTopAddresses
        v-if="profile"
        :username="username"
        :display-name="displayName"
        :is-own-profile="isOwnProfile"
      />
      <HomeFeaturedPhotos
        v-if="profile"
        :username="username"
        :is-own-profile="isOwnProfile"
      />
    </div>
    <ScrollToTopButton />
    <ProfileSettingsFab v-if="isAuthenticated && isOwnProfile" />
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
import DevNoticeBanner from '@/components/app/DevNoticeBanner.vue'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import NotFoundView from '../catch/views/NotFoundView.vue'
import HomeHero from './components/HomeHero.vue'
import HomeProfileHeader from './components/HomeProfileHeader.vue'
import HomeBadges from './components/HomeBadges.vue'
import ProfileSettingsFab from './components/ProfileSettingsFab.vue'
import HomeTopAddresses from './components/HomeTopAddresses.vue'
import HomeFollowBar from './components/HomeFollowBar.vue'
import HomeProfileCompletion from './components/HomeProfileCompletion.vue'
import HomeBio from './components/HomeBio.vue'
import HomeFeaturedPhotos from './components/HomeFeaturedPhotos.vue'
import HomeInterests from './components/HomeInterests.vue'
import ModalFollowList from './components/ModalFollowList.vue'
import ModalAddAdresse from '../adressesPage/components/ModalAddAdresse.vue'
import ModalConfirmUnfollow from '@/components/app/ModalConfirmUnfollow.vue'
import { isProfileComplete } from './helpers/profileCompletion'
import router from '@/router'
import RouteName from '@/router/RouteName'

const props = defineProps<{ username: string }>()

const homeHeroRef = ref<InstanceType<typeof HomeHero>>()
const profileHeaderRef = ref<InstanceType<typeof HomeProfileHeader>>()

const loaderStore = useLoaderStore()
const authStore = useAuthStore()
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
/* Chevauchement avatar/bannière (cf. .profile-header-avatar-wrapper dans HomeProfileHeader.vue,
   qui remonte l'avatar via une margin-top négative) : nécessite overflow visible ici, Vuetify
   mettant `overflow: hidden` par défaut sur v-card pour respecter les coins arrondis. */
.profile-card {
  max-width: 720px;
  overflow: visible !important;
  margin-top: -1px;
  padding-top: 4px;
}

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

@media (max-width: 1200px) {
  .masonry-container {
    column-count: 2;
  }
}

@media (max-width: 600px) {
  .masonry-container {
    column-count: 1;
  }
}

/* Squelette de la carte de profil pendant le chargement. */
.profile-skeleton {
  display: flex;
  align-items: flex-end;
  gap: 20px;
  padding: 0 20px;
}

.profile-skeleton__avatar {
  margin-top: -56px;
  border: 4px solid rgb(var(--v-theme-surface));
}

.profile-skeleton__text {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 8px;
}

.profile-skeleton__stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  padding: 20px;
}
</style>
