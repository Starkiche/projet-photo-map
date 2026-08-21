<template>
  <template v-if="notFound">
    <NotFoundView />
  </template>
  <template v-else>
    <div class="mb-5">
      <HomeHero
        ref="homeHeroRef"
        :display-name="displayName"
        :avatar-url="profile?.avatarUrl"
        :cover-url="profile?.coverUrl"
        :is-own-profile="isOwnProfile"
        @avatar-updated="onAvatarUpdated"
        @cover-updated="onCoverUpdated"
        @edit-profile="onEditProfile"
      />
      <HomeFollowBar
        v-if="profile"
        :voyage-count="profile.voyageCount"
        :address-count="profile.addressCount"
        :follower-count="profile.followerCount"
        :following-count="profile.followingCount"
        :follow-status="profile.followStatus"
        :is-loading="followLoading"
        :show-follow-button="isAuthenticated && !isOwnProfile"
        @toggle-follow="onToggleFollow"
        @open-followers="openFollowList('followers')"
        @open-following="openFollowList('following')"
      />
      <v-divider v-if="profile && isOwnProfile" color="primary" opacity="1" thickness="2" class="mx-5" />
      <HomeMenuCards
        v-if="profile && !isOwnProfile"
        :username="username"
        :title="`Consulter les photos & adresses de ${displayName}`"
      />
      <HomeProfileCompletion
        v-if="isOwnProfile && profile"
        :profile="profile"
        :username="username"
        @edit-profile="onEditProfile"
        @trigger-avatar="homeHeroRef?.triggerAvatarInput()"
        @trigger-cover="homeHeroRef?.triggerCoverInput()"
        @add-album="openAddAlbumModal"
      />
      <HomeAccountInfo v-if="isOwnProfile" />
      <div class="px-5">
        <HomeCarousel :username="username" :is-own-profile="isOwnProfile" />
        <HomeInterests :interests="profile?.interests ?? []" />
        <HomeBio
          :bio="profile?.bio"
          :bio-photo-url="profile?.bioPhotoUrl"
          :is-own-profile="isOwnProfile"
          @bio-photo-updated="onBioPhotoUpdated"
        />
        <HomeVoyages
          :voyages="allVoyages"
          :username="username"
          :is-own-profile="isOwnProfile"
          @loaded="onVoyagesLoaded"
        />
        <HomeAdresses :username="username" :is-own-profile="isOwnProfile" :address-count="profile?.addressCount" />
      </div>
    </div>
    <ScrollToTopButton />
  </template>
</template>

<script setup lang="ts">
import { useGetVoyagesList } from '@/composables/voyages/useGetVoyagesList'
import { useFollow } from '@/composables/users/useFollow'
import { usersService, type PublicProfile } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { IVoyage } from '../voyagesPage/interfaces/IVoyage'
import NotFoundView from '../catch/views/NotFoundView.vue'
import HomeHero from './components/HomeHero.vue'
import HomeAccountInfo from './components/HomeAccountInfo.vue'
import HomeFollowBar from './components/HomeFollowBar.vue'
import HomeMenuCards from './components/HomeMenuCards.vue'
import HomeProfileCompletion from './components/HomeProfileCompletion.vue'
import HomeCarousel from './components/HomeCarousel.vue'
import HomeBio from './components/HomeBio.vue'
import HomeInterests from './components/HomeInterests.vue'
import HomeVoyages from './components/HomeVoyages.vue'
import HomeAdresses from './components/HomeAdresses.vue'
import ModalEditProfile from './components/ModalEditProfile.vue'
import ModalFollowList from './components/ModalFollowList.vue'
import router from '@/router'
import RouteName from '@/router/RouteName'

const props = defineProps<{ username: string }>()

const homeHeroRef = ref<InstanceType<typeof HomeHero>>()

const loaderStore = useLoaderStore()
const authStore = useAuthStore()
const modalStore = useModalStore()
const { getVoyagesList } = useGetVoyagesList()
const { isLoading: followLoading, toggleFollow } = useFollow()

const profile = ref<PublicProfile | null>(null)
const notFound = ref(false)
const displayName = ref('')
const allVoyages = ref<IVoyage[]>([])
let loaderTimeout: ReturnType<typeof setTimeout> | null = null

const isAuthenticated = computed(() => authStore.isAuthenticated)
const isOwnProfile = computed(() => authStore.currentUsername === props.username)

// Le follow d'un compte privé passe en 'pending' (pas encore un vrai follower) : dans ce cas
// le compteur d'abonnés ne bouge pas encore, seul le statut affiché change.
const onToggleFollow = async () => {
  if (!profile.value) return
  const result = await toggleFollow(profile.value.username, profile.value.followStatus)
  if (result) {
    profile.value.followStatus = result.status
    if (result.followerCount !== undefined) profile.value.followerCount = result.followerCount
  }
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

const onBioPhotoUpdated = (bioPhotoUrl: string | undefined) => {
  if (profile.value) profile.value.bioPhotoUrl = bioPhotoUrl
}

const onEditProfile = () => {
  if (!profile.value) return
  modalStore.open({
    component: ModalEditProfile,
    componentProps: {
      displayName: profile.value.displayName,
      bio: profile.value.bio,
      interests: profile.value.interests,
      isPrivate: profile.value.isPrivate,
      onSaved: (result: { displayName?: string; bio?: string; interests?: string[]; isPrivate?: boolean }) => {
        if (!profile.value) return
        profile.value.displayName = result.displayName
        profile.value.bio = result.bio
        profile.value.interests = result.interests ?? profile.value.interests
        profile.value.isPrivate = result.isPrivate ?? profile.value.isPrivate
        displayName.value = result.displayName ?? profile.value.username
      }
    }
  })
}

const onVoyagesLoaded = () => {
  if (loaderTimeout) clearTimeout(loaderTimeout)
  loaderStore.hide()
}

const openAddAlbumModal = () => {
  router.push({ name: RouteName.ADD_ALBUM, params: { username: props.username } })
}

// La création d'un album se fait via un modal générique qui ne connaît pas cette page :
// on écoute l'event bus (émis par useCreateVoyage) pour rafraîchir la liste et le compteur
// affichés ici, sinon "Ajoutez un album" resterait coché comme non fait après création.
bus.on(EventBusName.TRIGGER_SEARCH_VOYAGES, async () => {
  allVoyages.value = await getVoyagesList(props.username)
  if (profile.value) profile.value.voyageCount = allVoyages.value.length
})

// Accepter une demande de follow depuis la cloche de notifications (n'importe quelle page) change
// MON nombre d'abonnés — sans ça, le compteur affiché ici restait figé jusqu'à un rechargement
// manuel si on se trouvait déjà sur son propre profil pendant l'acceptation.
const onFollowersChanged = async () => {
  if (!isOwnProfile.value) return
  profile.value = await usersService.getByUsername(props.username)
}
bus.on(EventBusName.FOLLOWERS_CHANGED, onFollowersChanged)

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
    allVoyages.value = await getVoyagesList(props.username)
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

  if (notFound.value || !allVoyages.value.length) {
    loaderStore.hide()
    return
  }
  loaderTimeout = setTimeout(() => loaderStore.hide(), 10_000)
  scrollToTop()
}

onMounted(load)
watch(() => props.username, load)

onUnmounted(() => {
  if (loaderTimeout) clearTimeout(loaderTimeout)
  bus.off(EventBusName.FOLLOWERS_CHANGED, onFollowersChanged)
})
</script>

<style>
.preview-gradient {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(to bottom, rgba(255, 255, 255, 0.05) 0%, rgba(255, 255, 255, 0.7) 10%, white 80%);
  pointer-events: none;
  z-index: 1;
}

.v-theme--darkTheme .preview-gradient {
  background: linear-gradient(to bottom, rgba(13, 13, 13, 0.05) 0%, rgba(13, 13, 13, 0.7) 10%, #0d0d0d 80%);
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
</style>
