<template>
  <!-- Visualiseur « découverte » (PC) : la photo de quelqu'un d'autre (fil, recherche par thème,
       vitrine ou album d'un autre utilisateur), façon banque d'images :
        - bandeau du haut, collé au défilement : propriétaire (→ profil) + Suivre, puis like,
          partage, Télécharger et « Plus » (signaler, autres actions) ;
        - la photo, aussi grande que possible (clic = taille réelle / retour) ;
        - infos (titre, date, appareil, album, tags cliquables → recherche par thème) et carte ;
        - commentaires, puis des photos similaires (mêmes tags) en mosaïque.
       Précédent / suivant sur les côtés de l'écran ; clic sur le fond ou Échap = fermer.
       Ses propres photos aussi (PC) : Modifier / Retoucher / Visibilité dans le bandeau, tags (et
       rappel de la visibilité) dans les infos, le reste de la gestion dans « Plus » (Supprimer en
       dernier). -->
  <!-- Clic sur le fond = fermer ; au clavier, Échap ou le bouton Fermer. -->
  <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
  <div ref="scrollRef" class="discover" @click.self="emit('close')">
    <PmIconBtn :icon="mdiClose" label="Fermer" size="lg" tone="light" class="discover__close" @click="emit('close')" />
    <PmIconBtn
      v-if="hasPrevious"
      :icon="mdiChevronLeft"
      label="Photo précédente"
      size="xl"
      variant="frost"
      class="discover__nav discover__nav--prev"
      @click="emit('previous')"
    />
    <PmIconBtn
      v-if="hasNext"
      :icon="mdiChevronRight"
      label="Photo suivante"
      size="xl"
      variant="frost"
      class="discover__nav discover__nav--next"
      @click="emit('next')"
    />

    <article v-if="photo" class="discover__card">
      <header class="discover__head">
        <!-- Propriétaire : avatar, nom et @pseudo (→ profil). -->
        <div v-if="ownerInfo" class="discover__who">
          <button type="button" class="discover__avatar" :aria-label="`Profil de ${ownerName}`" @click="goToOwner">
            <v-avatar size="40" :color="ownerInfo.avatarUrl ? undefined : 'primary'">
              <v-img alt="" v-if="ownerInfo.avatarUrl" :src="ownerInfo.avatarUrl" cover />
              <span v-else class="discover__initial">{{ ownerInitial }}</span>
            </v-avatar>
          </button>
          <span class="discover__owner-text">
            <button type="button" class="discover__owner" @click="goToOwner">
              <span class="discover__owner-name">{{ ownerName }}</span>
              <span class="discover__owner-handle">@{{ ownerInfo.username }}</span>
            </button>
          </span>
        </div>
        <PmBtn
          v-if="canFollow"
          :text="followLabel"
          :variant="followStatus === 'none' ? 'fill' : 'outline'"
          size="sm"
          :loading="followLoading"
          @click="onToggleFollow"
        />

        <div class="discover__actions">
          <button
            v-if="photo.dbId && !likesDisabled"
            type="button"
            class="discover__like"
            :class="{ 'discover__like--on': liked }"
            :aria-label="liked ? 'Retirer le like' : 'Liker la photo'"
            :aria-pressed="liked"
            :disabled="!authStore.isAuthenticated || likeLoading"
            @click="onLike"
          >
            <v-icon :icon="liked ? mdiHeart : mdiHeartOutline" size="18" />
            <span>{{ likeCount }}</span>
          </button>
          <!-- Ses propres photos : Modifier et Retoucher en direct, le reste de la gestion dans « Plus ». -->
          <PmBtn
            v-for="action in manageActions"
            :key="action.key"
            variant="outline"
            :icon="action.icon"
            :text="action.shortLabel === 'Info' ? 'Modifier' : (action.shortLabel ?? action.label)"
            :title="action.label"
            :disabled="action.disabled"
            @click="action.onClick()"
          />
          <!-- Visibilité (public / abonnés / privé) : la valeur actuelle, un clic la change. -->
          <PmBtn
            v-if="visibilityAction"
            variant="outline"
            :icon="visibilityAction.icon"
            :text="visibilityAction.label.replace('Visibilité : ', '')"
            :title="`${visibilityAction.label} — changer la visibilité`"
            :disabled="visibilityAction.disabled"
            @click="visibilityAction.onClick()"
          />
          <PmIconBtn
            v-if="shareAction"
            :icon="shareAction.icon"
            :label="shareAction.label"
            variant="plain"
            @click="shareAction.onClick()"
          />
          <PmBtn
            v-if="downloadAction"
            :icon="mdiDownload"
            text="Télécharger"
            :loading="downloadAction.disabled"
            @click="onDownload"
          />
          <v-menu v-if="otherActions.length || deleteAction" location="bottom end" :offset="8">
            <template #activator="{ props: menuProps }">
              <PmIconBtn v-bind="menuProps" :icon="mdiDotsHorizontal" label="Plus d'actions" variant="plain" />
            </template>
            <v-list density="compact" class="discover__menu">
              <v-list-item
                v-for="action in otherActions"
                :key="action.key"
                :prepend-icon="action.icon"
                :title="action.label"
                :disabled="action.disabled"
                :class="{ 'text-error': action.danger }"
                @click="action.onClick()"
              />
              <!-- Suppression : à part, en dernier. -->
              <template v-if="deleteAction">
                <v-divider v-if="otherActions.length" class="my-1" />
                <v-list-item
                  :prepend-icon="deleteAction.icon"
                  :title="deleteAction.label"
                  :disabled="deleteAction.disabled"
                  class="text-error"
                  @click="deleteAction.onClick()"
                />
              </template>
            </v-list>
          </v-menu>
        </div>
      </header>

      <!-- Photo : tient dans l'écran ; un clic l'affiche en taille réelle (largeur de la carte). -->
      <div class="discover__stage" :class="{ 'discover__stage--full': fullSize }">
        <Transition name="discover-fade" mode="out-in">
          <video
            v-if="isVideo"
            :key="`v-${photoKey}`"
            :src="photo.videoUrl"
            :poster="photo.url || photo.full"
            class="discover__media"
            controls
            playsinline
            preload="metadata"
          />
          <img
            v-else
            :key="`i-${photoKey}`"
            :src="photo.url || photo.full"
            :alt="photo.title"
            class="discover__media"
            :title="fullSize ? 'Ajuster à l\'écran' : 'Voir en grand'"
            role="button"
            tabindex="0"
            :aria-pressed="fullSize"
            @click="fullSize = !fullSize"
            @keydown.enter.prevent="fullSize = !fullSize"
            @keydown.space.prevent="fullSize = !fullSize"
          />
        </Transition>
      </div>

      <!-- Ses propres photos : les personnes reconnues sous la photo (données privées, PhotoFaces.vue). -->
      <PhotoFaces v-if="isOwn || isOwnPhoto" :photo="photo" class="discover__faces" />

      <!-- Pile de la carte de la communauté : toutes les photos de ce lieu, en bande défilante sous
           la photo (la photo affichée encadrée) ; un clic l'affiche. -->
      <div v-if="placePhotos && placePhotos.length > 1" ref="stripRef" class="discover__strip">
        <span class="discover__strip-label">
          <v-icon :icon="mdiMapMarkerOutline" size="16" />
          {{ placePhotos.length }} photos ici
        </span>
        <button
          v-for="(item, index) in placePhotos"
          :key="item.dbId ?? `${item.publicId ?? ''}-${item.id}`"
          type="button"
          class="discover__strip-item"
          :class="{ 'discover__strip-item--active': index === currentIndex }"
          :aria-label="item.title || `Photo ${index + 1}`"
          :aria-current="index === currentIndex"
          @click="emit('goTo', index)"
        >
          <img :src="item.gridThumb || item.thumb || item.url || item.full" :alt="item.title" loading="lazy" />
        </button>
      </div>

      <section class="discover__info">
        <div class="discover__details">
          <h2 class="discover__title">{{ photo.title }}</h2>
          <!-- Album d'où vient la photo : pastille verte pleine sous le titre, bien visible. -->
          <PmChip
            v-if="albumAction"
            active
            :icon="mdiImageMultipleOutline"
            class="discover__album-link"
            @click="albumAction.onClick()"
          >
            <span class="discover__album-label">
              {{ photo.albumTitle ? `Voir l'album « ${photo.albumTitle} »` : "Voir l'album" }}
            </span>
            <v-icon :icon="mdiChevronRight" size="16" />
          </PmChip>
          <ul class="discover__meta">
            <li v-if="displayedStats"><v-icon :icon="mdiEyeOutline" size="16" />{{ formatCount(displayedStats.views, 'vue') }}</li>
            <li v-if="displayedStats">
              <v-icon :icon="mdiDownload" size="16" />{{ formatCount(displayedStats.downloads, 'téléchargement') }}
            </li>
            <li v-if="photo.date">
              <v-icon :icon="mdiCalendarBlankOutline" size="16" />{{ formatPhotoDate(photo.date) }}
            </li>
            <li v-if="photo.cameraModel"><v-icon :icon="mdiCameraOutline" size="16" />{{ photo.cameraModel }}</li>
            <!-- Ses propres photos : visibilité actuelle, un clic la change. -->
            <li v-if="visibilityAction">
              <button type="button" class="discover__visibility" :title="visibilityAction.label" @click="visibilityAction.onClick()">
                <v-icon :icon="visibilityAction.icon" size="16" />{{ visibilityAction.label.replace('Visibilité : ', '') }}
              </button>
            </li>
          </ul>
          <!-- Tags cliquables (recherche par thème) ; ses propres photos : saisie sur place, enregistrée
               au fur et à mesure (PhotoTagsField.vue). -->
          <PhotoTagsField v-if="tags.length || tagsAction" :photo="photo" :editable="!!tagsAction" class="discover__tags" />
        </div>
        <div v-if="hasLocation" class="discover__map">
          <PhotoMap :key="`map-${photoKey}`" :photos="[photo]" :height="280" disable-popup />
        </div>
      </section>

      <section v-if="photo.dbId && authStore.isAuthenticated" class="discover__comments">
        <CommentThread :key="photo.dbId" target-type="photo" :target-id="photo.dbId" />
      </section>

      <section v-if="similar.length" class="discover__similar">
        <h3 class="discover__section-title">
          {{ similarByTags ? 'Photos similaires' : 'À découvrir aussi' }}
        </h3>
        <div class="discover__masonry">
          <button
            v-for="(item, index) in similar"
            :key="item.dbId ?? `${item.folder}-${item.id}`"
            type="button"
            class="discover__similar-item"
            @click="openSimilar(index)"
          >
            <img :src="item.url || item.thumb" :alt="item.title" loading="lazy" />
            <span class="discover__similar-owner">{{ item.ownerDisplayName || item.ownerUsername }}</span>
          </button>
        </div>
      </section>
    </article>
  </div>
</template>

<script setup lang="ts">
import PhotoFaces from '@/components/app/faces/PhotoFaces.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmChip from '@/components/ui-kit/form/PmChip.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import ModalConfirmUnfollow from '@/components/app/ModalConfirmUnfollow.vue'
import PhotoMap from '@/components/app/PhotoMap.vue'
import PhotoTagsField from '@/components/app/tags/PhotoTagsField.vue'
import CommentThread from '@/components/app/social/CommentThread.vue'
import type { IPhotoAction } from '@/composables/photos/usePhotoActions'
import { useInteractionSettings } from '@/composables/social/useInteractionSettings'
import { useLikes } from '@/composables/social/useLikes'
import { useFollow } from '@/composables/users/useFollow'
import { formatPhotoDate } from '@/helpers/Date.helper'
import type { IPhoto } from '@/interfaces/IPhoto'
import router from '@/router'
import { useRoute } from 'vue-router'
import RouteName from '@/router/RouteName'
import { feedService, type IFeedPhoto } from '@/services/feedService'
import { recordPhotoView, type IPhotoStats } from '@/services/photosService'
import { formatCount } from '@/helpers/count.helper'
import { usersService, type FollowStatus } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import {
  mdiCalendarBlankOutline,
  mdiCameraOutline,
  mdiChevronLeft,
  mdiChevronRight,
  mdiClose,
  mdiDotsHorizontal,
  mdiDownload,
  mdiEyeOutline,
  mdiHeart,
  mdiHeartOutline,
  mdiImageMultipleOutline,
  mdiMapMarkerOutline
} from '@mdi/js'
import { computed, nextTick, ref, watch } from 'vue'

interface IOwner {
  username: string
  displayName?: string
  avatarUrl?: string
}

const props = defineProps<{
  photo?: IPhoto
  owner?: IOwner
  // Actions du visualiseur (usePhotoActions › viewerActions) : réparties entre le bandeau et « Plus ».
  actions: IPhotoAction[]
  // Photo du compte connecté (ModalOpenPhoto › isCurrentOwn) : ses personnes reconnues sous la photo.
  isOwn?: boolean
  hasPrevious: boolean
  hasNext: boolean
  // Vues et téléchargements (enregistrés par ModalOpenPhoto.vue).
  stats?: IPhotoStats | null
  // Photos du même lieu (pile de la carte de la communauté) : bande de vignettes sous la photo.
  placePhotos?: IPhoto[]
  currentIndex?: number
}>()

const emit = defineEmits<{ close: []; previous: []; next: []; goTo: [index: number] }>()

const authStore = useAuthStore()
const modalStore = useModalStore()

const scrollRef = ref<HTMLElement>()
const stripRef = ref<HTMLElement>()
const fullSize = ref(false)
const photoKey = computed(() => props.photo?.dbId ?? `${props.photo?.publicId ?? ''}-${props.photo?.id}`)
const isVideo = computed(() => props.photo?.type === 'video' && !!props.photo.videoUrl)
const hasLocation = computed(() => !!props.photo?.latitude && !!props.photo?.longitude)
const tags = computed(() => props.photo?.tags ?? [])

// ── Actions : like (bandeau), partage, téléchargement, album (infos), le reste dans « Plus » ──
const actionOf = (key: string) => props.actions.find((a) => a.key === key)
const shareAction = computed(() => actionOf('share'))
const downloadAction = computed(() => actionOf('download'))
const albumAction = computed(() => actionOf('album'))
// Téléchargement depuis ce visualiseur : une fois terminé (l'action repasse de « en cours » à
// disponible), les compteurs sont relus sur le serveur — lui seul sait si le téléchargement a compté
// (jamais pour le propriétaire). Relire ne rajoute pas de vue : elle est déjà comptée pour aujourd'hui.
const freshStats = ref<IPhotoStats | null>(null)
const displayedStats = computed(() => freshStats.value ?? props.stats ?? null)
const onDownload = () => {
  downloadAction.value?.onClick()
}
watch(
  () => downloadAction.value?.disabled,
  async (downloading, wasDownloading) => {
    const dbId = props.photo?.dbId
    if (!wasDownloading || downloading || !dbId) return
    const stats = await recordPhotoView(dbId)
    if (stats && props.photo?.dbId === dbId) freshStats.value = stats
  }
)
// Gestion (ses propres photos) : Modifier et Retoucher dans le bandeau, Supprimer en bas de « Plus ».
const MANAGE_KEYS = ['edit', 'retouch']
const manageActions = computed(() => props.actions.filter((a) => MANAGE_KEYS.includes(a.key)))
const deleteAction = computed(() => actionOf('delete'))
// Visibilité de la photo (ses propres photos) : bouton du bandeau et rappel dans les infos, un clic
// la change.
const visibilityAction = computed(() => actionOf('visibility'))
// Tags (ses propres photos) : pastille « Ajouter / Modifier » à la suite des tags.
const tagsAction = computed(() => actionOf('tags'))
const otherActions = computed(() =>
  props.actions.filter(
    (a) => !['share', 'download', 'album', 'delete', 'visibility', 'tags', ...MANAGE_KEYS].includes(a.key)
  )
)

// ── Propriétaire : ce que la page connaît, complété par son profil (nom, avatar, abonnement) ──
const profiles = new Map<string, Awaited<ReturnType<typeof usersService.getByUsername>>>()
const profile = ref<Awaited<ReturnType<typeof usersService.getByUsername>>>()
const ownerInfo = computed<IOwner | undefined>(() => {
  const base = props.owner ?? props.photo?.addedBy
  if (!base) return undefined
  const fetched = profile.value?.username === base.username ? profile.value : undefined
  return {
    username: base.username,
    displayName: base.displayName || fetched?.displayName,
    avatarUrl: base.avatarUrl || fetched?.avatarUrl
  }
})
const ownerName = computed(() => ownerInfo.value?.displayName || ownerInfo.value?.username || '')
const ownerInitial = computed(() => ownerName.value.charAt(0).toUpperCase())
const isOwnPhoto = computed(() => !!ownerInfo.value && ownerInfo.value.username === authStore.currentUsername)

const followStatus = ref<FollowStatus>('none')
const canFollow = computed(() => authStore.isAuthenticated && !!ownerInfo.value && !isOwnPhoto.value && !!profile.value)
const followLabel = computed(() =>
  followStatus.value === 'following' ? 'Abonné' : followStatus.value === 'pending' ? 'Demande envoyée' : 'Suivre'
)

const loadProfile = async (username?: string) => {
  if (!username || !authStore.isAuthenticated) {
    profile.value = undefined
    return
  }
  try {
    const cached = profiles.get(username) ?? (await usersService.getByUsername(username))
    profiles.set(username, cached)
    if ((props.owner ?? props.photo?.addedBy)?.username !== username) return
    profile.value = cached
    followStatus.value = cached.followStatus
  } catch {
    profile.value = undefined
  }
}

const { isLoading: followLoading, toggleFollow } = useFollow()
const performToggleFollow = async () => {
  if (!ownerInfo.value) return
  const result = await toggleFollow(ownerInfo.value.username, followStatus.value)
  if (!result) return
  followStatus.value = result.status
  const cached = profiles.get(ownerInfo.value.username)
  if (cached) cached.followStatus = result.status
}
// Comme sur le profil : seul le désabonnement est confirmé (modale empilée : on revient ici).
const onToggleFollow = () => {
  if (followStatus.value !== 'following') {
    performToggleFollow()
    return
  }
  modalStore.open(
    { component: ModalConfirmUnfollow, componentProps: { displayName: ownerName.value, onConfirmed: performToggleFollow } },
    { stacked: true }
  )
}

const goToOwner = async () => {
  if (!ownerInfo.value) return
  const username = ownerInfo.value.username
  modalStore.close()
  await router.push({ name: RouteName.USER_PROFILE, params: { username } })
}

// ── Like ──
const likeTargetId = computed(() => props.photo?.dbId ?? 0)
const { settings: interactionSettings } = useInteractionSettings(ref('photo' as const), likeTargetId)
const likesDisabled = computed(() => interactionSettings.value.likesDisabled)
const { isLoading: likeLoading, fetchSummary, toggleLike } = useLikes()
const liked = ref(false)
const likeCount = ref(0)

const loadLikes = async (dbId?: number) => {
  liked.value = false
  likeCount.value = 0
  if (!dbId || !authStore.isAuthenticated) return
  const summary = await fetchSummary('photo', dbId)
  if (summary && props.photo?.dbId === dbId) {
    liked.value = summary.liked
    likeCount.value = summary.count
  }
}

const onLike = async () => {
  const dbId = props.photo?.dbId
  if (!dbId) return
  const result = await toggleLike('photo', dbId, liked.value)
  if (result && props.photo?.dbId === dbId) {
    liked.value = result.liked
    likeCount.value = result.count
  }
}

// ── Photos similaires : celles qui partagent le plus de tags avec la photo (classées par le serveur),
// sinon un tirage au hasard parmi toutes les photos taguées ; jamais la photo affichée ──
const SIMILAR_LIMIT = 24
const similar = ref<IFeedPhoto[]>([])
const similarByTags = ref(false)
let similarRequest = 0

// Seulement sur la recherche par thème (/explorer?tab=theme) : ailleurs (fil, profil, album), pas
// de photos similaires.
const route = useRoute()
const showSimilar = computed(() => route.name === RouteName.EXPLORE && route.query.tab === 'theme')

const loadSimilar = async (photo?: IPhoto) => {
  const requestId = ++similarRequest
  similar.value = []
  similarByTags.value = false
  if (!photo || !showSimilar.value) return
  const notCurrent = (item: IFeedPhoto) => (photo.dbId ? item.dbId !== photo.dbId : item.id !== photo.id)
  try {
    let list: IFeedPhoto[] = photo.dbId && photo.tags?.length ? await feedService.getSimilarPhotos(photo.dbId, SIMILAR_LIMIT) : []
    // Trop peu de photos sur ses thèmes : un tirage parmi toutes les photos taguées.
    const useTags = list.length >= 4
    if (!useTags) {
      const seed = Math.random().toString(36).slice(2, 10)
      list = (await feedService.getPhotosByTag({ tags: [], limit: SIMILAR_LIMIT + 1, randomSeed: seed })).photos.filter(notCurrent)
    }
    if (requestId !== similarRequest) return
    similar.value = list.slice(0, SIMILAR_LIMIT)
    similarByTags.value = useTags
  } catch {
    // Section simplement absente si la recherche échoue.
  }
}

// Clic sur une photo similaire : le visualiseur parcourt désormais ces photos-là (import différé :
// useOpenFeedPhotoModal importe lui-même le visualiseur).
const openSimilar = async (index: number) => {
  const { useOpenFeedPhotoModal } = await import('@/composables/photos/useOpenFeedPhotoModal')
  useOpenFeedPhotoModal().openFeedPhotoList(similar.value, index)
}


// Changement de photo : retour en haut, taille ajustée, et données de la nouvelle photo.
watch(
  () => props.photo,
  (photo, previous) => {
    const changed = !previous || photoKey.value !== (previous.dbId ?? `${previous.publicId ?? ''}-${previous.id}`)
    if (changed) {
      fullSize.value = false
      freshStats.value = null
      nextTick(() => scrollRef.value?.scrollTo({ top: 0 }))
      loadLikes(photo?.dbId)
      loadSimilar(photo)
    } else if ((photo?.tags ?? []).join(',') !== (previous?.tags ?? []).join(',')) {
      // Détails complétés après l'ouverture (tags connus plus tard) : suggestions recalculées.
      loadSimilar(photo)
    }
  },
  { immediate: true }
)

// Bande des photos du lieu : la vignette affichée reste visible (centrée) quand on navigue.
watch(
  () => props.currentIndex,
  (index) =>
    nextTick(() => {
      const item = stripRef.value?.querySelectorAll<HTMLElement>('.discover__strip-item')[index ?? -1]
      item?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
    }),
  { immediate: true }
)

watch(
  () => (props.owner ?? props.photo?.addedBy)?.username,
  (username) => loadProfile(username),
  { immediate: true }
)
</script>

<style scoped>
/* Fond sombre plein écran qui défile ; la carte est centrée, avec de la marge pour les flèches. */
.discover {
  position: fixed;
  inset: 0;
  overflow-y: auto;
  padding: 32px 96px 48px;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-75));
  scrollbar-width: thin;
}

.discover__close {
  position: fixed;
  top: 16px;
  right: 20px;
  z-index: 3;
}

.discover__nav {
  position: fixed;
  top: 50%;
  z-index: 3;
  transform: translateY(-50%);
}

.discover__nav--prev {
  left: 24px;
}

.discover__nav--next {
  right: 24px;
}

.discover__card {
  max-width: 1280px;
  margin: 0 auto;
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-lg);
}

/* Bandeau collé en haut pendant le défilement. */
.discover__head {
  position: sticky;
  top: -32px;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 20px;
  border-radius: var(--pm-radius-lg) var(--pm-radius-lg) 0 0;
  background: rgb(var(--v-theme-surface));
}

.discover__who {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.discover__avatar {
  flex-shrink: 0;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: none;
  cursor: pointer;
}

.discover__owner {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  max-width: 100%;
  padding: 0;
  border: none;
  background: none;
  text-align: left;
  cursor: pointer;
}

.discover__owner:hover .discover__owner-name {
  text-decoration: underline;
}

.discover__owner-text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
}

/* Album de la photo : pastille PmChip active (fond primary) sous le titre ; titre long tronqué. */
.discover__album-link {
  max-width: 100%;
  margin: 6px 0 14px;
}

.discover__album-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.discover__owner-name {
  overflow: hidden;
  font-size: var(--pm-text-md);
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: rgb(var(--v-theme-on-surface));
}

.discover__owner-handle {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.discover__initial {
  font-size: var(--pm-text-md);
  font-weight: 800;
  color: rgb(var(--v-theme-pmWhite));
}

.discover__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

/* Like : pastille contour avec le nombre, cœur rouge une fois liké. */
.discover__like {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 40px;
  padding: 0 14px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-18));
  border-radius: var(--pm-radius-sm);
  background: none;
  font-size: var(--pm-text-sm);
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.discover__like:hover:not(:disabled) {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  border-color: rgba(var(--v-theme-on-surface), var(--pm-alpha-35));
}

.discover__like:disabled {
  cursor: default;
  opacity: 0.6;
}

.discover__like--on .v-icon {
  color: rgb(var(--v-theme-pmRed));
}

/* Photo : tient dans l'écran (sous le bandeau) ; taille réelle au clic, dans la largeur de la carte. */
/* Bande grise sur toute la largeur de la carte, à la hauteur de la photo (bords de la photo nets). */
.discover__stage {
  display: flex;
  justify-content: center;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.discover__media {
  display: block;
  max-width: 100%;
  max-height: calc(100vh - 220px);
  object-fit: contain;
  cursor: zoom-in;
}

.discover__stage--full .discover__media {
  max-height: none;
  cursor: zoom-out;
}

video.discover__media {
  cursor: auto;
}

/* Photos du même lieu : bande de vignettes carrées sous la photo, défilement horizontal. */
/* Personnes reconnues sur sa photo, entre la photo et les infos. */
.discover__faces {
  padding: 16px 28px 4px;
}

.discover__strip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  overflow-x: auto;
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  scrollbar-width: thin;
}

.discover__strip-label {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  margin-right: 4px;
  font-size: var(--pm-text-xs);
  font-weight: 700;
  white-space: nowrap;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.discover__strip-item {
  flex-shrink: 0;
  width: 64px;
  height: 64px;
  padding: 0;
  overflow: hidden;
  border: none;
  border-radius: var(--pm-radius-sm);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  opacity: var(--pm-alpha-60);
  cursor: pointer;
  transition:
    opacity 0.15s ease,
    box-shadow 0.15s ease;
}

.discover__strip-item:hover {
  opacity: 1;
}

.discover__strip-item--active {
  opacity: 1;
  box-shadow:
    inset 0 0 0 3px rgb(var(--v-theme-primary)),
    var(--pm-shadow-sm);
}

.discover__strip-item img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.discover-fade-enter-active,
.discover-fade-leave-active {
  transition: opacity 0.18s ease;
}

.discover-fade-enter-from,
.discover-fade-leave-to {
  opacity: 0;
}

.discover__info {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 32px;
  padding: 24px 28px 8px;
}

.discover__info:not(:has(.discover__map)) {
  grid-template-columns: minmax(0, 1fr);
}

.discover__title {
  margin: 0 0 4px;
  font-size: var(--pm-text-xl);
  font-weight: 700;
  overflow-wrap: anywhere;
}

.discover__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 20px;
  margin: 0 0 14px;
  padding: 0;
  list-style: none;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.discover__meta li {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

/* Visibilité (ses propres photos) : comme les autres infos, soulignée au survol (cliquable). */
.discover__visibility {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

.discover__visibility:hover {
  text-decoration: underline;
  color: rgb(var(--v-theme-primaryText));
}

/* Champ des tags (PhotoTagsField.vue) : pleine largeur des infos. */
.discover__tags {
  width: 100%;
}

.discover__map {
  overflow: hidden;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: var(--pm-radius-md);
}

.discover__comments,
.discover__similar {
  padding: 20px 28px 8px;
}

.discover__similar {
  padding-bottom: 28px;
}

.discover__section-title {
  margin: 0 0 12px;
  font-size: var(--pm-text-lg);
  font-weight: 700;
}

/* Photos similaires : mosaïque comme la recherche par thème (4 colonnes, 3 en fenêtre réduite). */
.discover__masonry {
  column-count: 4;
  column-gap: 12px;
}

@media (max-width: 1279px) {
  .discover__masonry {
    column-count: 3;
  }

  .discover {
    padding-left: 80px;
    padding-right: 80px;
  }
}

.discover__similar-item {
  position: relative;
  display: block;
  width: 100%;
  margin-bottom: 12px;
  padding: 0;
  overflow: hidden;
  border: none;
  border-radius: var(--pm-radius-sm);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  break-inside: avoid;
  cursor: zoom-in;
}

.discover__similar-item img {
  display: block;
  width: 100%;
  transition: transform 0.3s ease;
}

.discover__similar-item:hover img {
  transform: scale(1.03);
}

.discover__similar-owner {
  position: absolute;
  left: 8px;
  bottom: 8px;
  max-width: calc(100% - 16px);
  padding: 2px 8px;
  overflow: hidden;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  font-size: var(--pm-text-xs);
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: rgb(var(--v-theme-pmWhite));
  opacity: 0;
  transition: opacity 0.2s ease;
}

.discover__similar-item:hover .discover__similar-owner,
.discover__similar-item:focus-visible .discover__similar-owner {
  opacity: 1;
}

.discover__menu .text-error :deep(.v-list-item-title),
.discover__menu .text-error :deep(.v-icon) {
  color: rgb(var(--v-theme-error));
}
</style>
