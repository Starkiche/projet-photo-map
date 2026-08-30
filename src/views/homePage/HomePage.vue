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
      />
      <!-- Équivalent mobile du bouton "Retirer la couverture" de HomeHero.vue (masqué là-bas sur
           mobile) : rendu ici, en flux normal entre les deux composants, précisément pour ne jamais
           chevaucher ni le nom du profil ni cette barre de stats — voir le commentaire dans
           HomeHero.vue pour le détail du problème (bannière bien plus courte que son contenu sur un
           écran étroit, contenu qui déborde donc largement au-dessus ET en-dessous d'elle). -->
      <div v-if="mobile && isOwnProfile && profile?.coverUrl" class="d-flex justify-center mb-2 remove-cover-mobile-row">
        <BaseBtnPrimary
          variant="text"
          size="small"
          text="Retirer la couverture"
          :loading="isRemovingCoverMobile"
          @click="onRemoveCoverMobile"
        />
      </div>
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
      <v-divider
        v-if="profile && isOwnProfile && !isProfileComplete(profile)"
        color="primary"
        opacity="1"
        thickness="2"
        class="mx-5"
      />
      <HomeMenuCards
        v-if="profile && !isOwnProfile"
        :username="username"
        :title="`Consulter les photos & adresses de ${displayName}`"
      />
      <HomeProfileCompletion
        v-if="isOwnProfile && profile"
        :profile="profile"
        @trigger-avatar="homeHeroRef?.triggerAvatarInput()"
        @trigger-cover="homeHeroRef?.triggerCoverInput()"
        @add-album="openAddAlbumModal"
        @add-address="openAddAdresseModal"
      />
      <div class="px-5">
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
        <HomeCarousel :username="username" :is-own-profile="isOwnProfile" />
        <HomeAdresses :username="username" :is-own-profile="isOwnProfile" :address-count="profile?.addressCount" />
        <HomeStats v-if="profile" :username="username" :is-own-profile="isOwnProfile" />
      </div>
    </div>
    <ScrollToTopButton />
    <HelpButton v-if="isAuthenticated && isOwnProfile" page-key="home" />
  </template>
</template>

<script setup lang="ts">
import { useGetVoyagesList } from '@/composables/voyages/useGetVoyagesList'
import { useFollow } from '@/composables/users/useFollow'
import { useProfileMedia } from '@/composables/users/useProfileMedia'
import { usersService, type PublicProfile } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import HelpButton from '@/components/app/HelpButton.vue'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import type { IVoyage } from '../voyagesPage/interfaces/IVoyage'
import NotFoundView from '../catch/views/NotFoundView.vue'
import HomeHero from './components/HomeHero.vue'
import HomeFollowBar from './components/HomeFollowBar.vue'
import HomeMenuCards from './components/HomeMenuCards.vue'
import HomeProfileCompletion from './components/HomeProfileCompletion.vue'
import HomeCarousel from './components/HomeCarousel.vue'
import HomeBio from './components/HomeBio.vue'
import HomeStats from './components/HomeStats.vue'
import HomeInterests from './components/HomeInterests.vue'
import HomeVoyages from './components/HomeVoyages.vue'
import HomeAdresses from './components/HomeAdresses.vue'
import ModalFollowList from './components/ModalFollowList.vue'
import ModalAddAdresse from '../adressesPage/components/ModalAddAdresse.vue'
import ModalConfirmUnfollow from '@/components/app/ModalConfirmUnfollow.vue'
import { isProfileComplete } from './helpers/profileCompletion'
import router from '@/router'
import RouteName from '@/router/RouteName'

const props = defineProps<{ username: string }>()

const homeHeroRef = ref<InstanceType<typeof HomeHero>>()

const loaderStore = useLoaderStore()
const authStore = useAuthStore()
const modalStore = useModalStore()
const { getVoyagesList } = useGetVoyagesList()
const { isLoading: followLoading, toggleFollow } = useFollow()
const { mobile } = useDisplay()
const { isUploadingCover: isRemovingCoverMobile, removeCover } = useProfileMedia()

const profile = ref<PublicProfile | null>(null)
const notFound = ref(false)
const displayName = ref('')
const allVoyages = ref<IVoyage[]>([])
let loaderTimeout: ReturnType<typeof setTimeout> | null = null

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

// Version mobile du bouton "Retirer la couverture" (voir le v-if plus haut, entre HomeHero et
// HomeFollowBar) — même composable que HomeHero.vue, une nouvelle instance indépendante puisque
// c'est une simple factory sans état partagé, pas un store.
const onRemoveCoverMobile = async () => {
  const result = await removeCover()
  if (result) onCoverUpdated(result.coverUrl)
}

const onBioPhotoUpdated = (bioPhotoUrl: string | undefined) => {
  if (profile.value) profile.value.bioPhotoUrl = bioPhotoUrl
}

const onVoyagesLoaded = () => {
  if (loaderTimeout) clearTimeout(loaderTimeout)
  loaderStore.hide()
}

const openAddAlbumModal = () => {
  router.push({ name: RouteName.ADD_ALBUM, params: { username: props.username } })
}

const openAddAdresseModal = () => {
  modalStore.open({ component: ModalAddAdresse })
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
  bus.off(EventBusName.TRIGGER_RELOAD_ADRESSES, onAdresseCreated)
})
</script>

<style>
/* `.hero-parallax` (HomeHero.vue) est en `position: relative` — même sans z-index explicite, un
   élément positionné peint toujours par-dessus un élément statique voisin, quel que soit l'ordre
   du DOM ; le z-index ci-dessous corrige ce point (vérifié via elementFromPoint : ce bouton capte
   bien le clic en premier désormais). Mais un z-index ne résout qu'une priorité de clic, pas un
   chevauchement visuel : notre bouton est en `variant="text"` (pas de fond opaque), donc même
   "au-dessus", l'icône réglages en dessous reste visible à travers/autour du texte. Le vrai fix est
   la marge : `.hero-frame` (avatar + nom + bouton réglages) déborde encore sous la bannière sur un
   écran étroit, jusqu'à 28.5px sous son bord bas d'après la position réellement mesurée de l'icône
   réglages (pas devinée) — la marge ci-dessous la dégage avec une marge de sécurité. */
.remove-cover-mobile-row {
  position: relative;
  z-index: 999;
  margin-top: 36px;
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
