<template>
  <!-- Publication « photo à la une » du fil : auteur (« a mis une photo à la une · il y a… »), la photo
       en grand (double-tap : J'aime, avec un cœur qui éclate), légende et thèmes, puis J'aime et
       Commentaires. Plusieurs photos mises à la une à la suite (groupPhotos) : une seule publication
       (« a mis 4 photos à la une »), photos en carrousel ; légende, J'aime et commentaires suivent
       la photo affichée. -->
  <article class="feed-card">
    <header class="feed-card__head">
      <button type="button" class="feed-card__author" @click="goToProfile()">
        <v-avatar size="40" :color="photo.ownerAvatarUrl ? undefined : 'primary'">
          <v-img alt="" v-if="photo.ownerAvatarUrl" :src="photo.ownerAvatarUrl" cover />
          <span v-else class="pm-text-xs font-weight-bold text-white">{{ ownerInitial }}</span>
        </v-avatar>
        <span class="feed-card__who">
          <span class="feed-card__name">{{ ownerName }}</span>
          <span class="feed-card__what">
            {{ photos.length > 1 ? `a mis ${photos.length} photos à la une` : 'a mis une photo à la une' }} · {{ relativeTime }}
          </span>
        </span>
      </button>
      <PmIconBtn :icon="mdiClose" label="Retirer du fil" v-if="isOwn" @click="openDeleteModal()" />
    </header>

    <!-- Toucher : la photo en grand ; double-toucher : J'aime. -->
    <button v-if="photos.length === 1" type="button" class="feed-card__photo" @click="onPhotoTap">
      <img :src="photo.url || photo.full" alt="" loading="lazy" />
      <span v-if="heartBurst" :key="heartBurst" class="feed-card__heart" aria-hidden="true">
        <v-icon :icon="mdiHeart" size="96" />
      </span>
    </button>
    <div v-else class="feed-card__carousel-wrap">
      <div ref="carouselRef" class="feed-card__carousel" @scroll.passive="onCarouselScroll">
        <button
          v-for="(item, index) in photos"
          :key="item.dbId ?? item.id"
          type="button"
          class="feed-card__slide"
          :aria-label="`Photo ${index + 1} sur ${photos.length}${item.title ? ` : ${item.title}` : ''}`"
          @click="onPhotoTap"
        >
          <img :src="item.url || item.full" alt="" loading="lazy" />
        </button>
      </div>
      <span v-if="heartBurst" :key="heartBurst" class="feed-card__heart" aria-hidden="true">
        <v-icon :icon="mdiHeart" size="96" />
      </span>
      <span class="feed-card__counter">{{ currentIndex + 1 }} / {{ photos.length }}</span>
      <PmIconBtn
        v-if="currentIndex > 0"
        :icon="mdiChevronLeft"
        label="Photo précédente"
        variant="frost"
        size="sm"
        class="feed-card__slide-nav feed-card__slide-nav--prev"
        @click="scrollToPhoto(currentIndex - 1)"
      />
      <PmIconBtn
        v-if="currentIndex < photos.length - 1"
        :icon="mdiChevronRight"
        label="Photo suivante"
        variant="frost"
        size="sm"
        class="feed-card__slide-nav feed-card__slide-nav--next"
        @click="scrollToPhoto(currentIndex + 1)"
      />
      <span class="feed-card__dots" aria-hidden="true">
        <span
          v-for="(item, index) in photos"
          :key="item.dbId ?? item.id"
          class="feed-card__dot"
          :class="{ 'feed-card__dot--on': index === currentIndex }"
        />
      </span>
    </div>

    <div v-if="current.title || current.tags.length" class="feed-card__body">
      <p v-if="current.title" class="feed-card__caption">{{ current.title }}</p>
      <div v-if="current.tags.length" class="feed-card__tags">
        <span v-for="tag in current.tags" :key="tag" class="feed-card__tag">#{{ tag }}</span>
      </div>
    </div>

    <footer class="feed-card__actions">
      <LikeButton ref="likeButton" target-type="photo" :target-id="photoId" />
      <button v-if="!interactions.commentsDisabled" type="button" class="feed-card__action" @click="showComments = !showComments">
        <v-icon :icon="mdiCommentOutline" size="18" />
        {{ commentsCount }}
      </button>
    </footer>
    <div v-if="showComments" class="feed-card__comments">
      <CommentThread
        :key="photoId"
        target-type="photo"
        :target-id="photoId"
        :is-target-owner="isOwn"
        @count-change="commentsCount = $event"
      />
    </div>
  </article>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import CommentThread from '@/components/app/social/CommentThread.vue'
import LikeButton from '@/components/app/social/LikeButton.vue'
import ModalDeleteFeedPost from './ModalDeleteFeedPost.vue'
import { useComments } from '@/composables/social/useComments'
import { useInteractionSettings } from '@/composables/social/useInteractionSettings'
import { useOpenFeedPhotoModal } from '@/composables/photos/useOpenFeedPhotoModal'
import router from '@/router'
import RouteName from '@/router/RouteName'
import type { IFeedPhoto } from '@/services/feedService'
import { modifyPhotoEndpoint } from '@/services/photosService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { mdiChevronLeft, mdiChevronRight, mdiClose, mdiCommentOutline, mdiHeart } from '@mdi/js'
import { formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'
import { computed, ref, watch } from 'vue'

const props = defineProps<{ photo: IFeedPhoto }>()
const emit = defineEmits<{ hidden: [] }>()

const authStore = useAuthStore()
const modalStore = useModalStore()
const { openFeedPhotoModal, openFeedPhotoList } = useOpenFeedPhotoModal()
const isOwn = computed(() => authStore.currentUsername === props.photo.ownerUsername)

// Photos de la publication (une seule, ou toutes celles mises à la une ensemble) et photo affichée.
const photos = computed(() => (props.photo.groupPhotos?.length ? props.photo.groupPhotos : [props.photo]))
const currentIndex = ref(0)
const current = computed(() => photos.value[Math.min(currentIndex.value, photos.value.length - 1)] ?? props.photo)
const photoId = computed(() => current.value.dbId ?? current.value.id)

const { list: listComments } = useComments()
const showComments = ref(false)
const { settings: interactions } = useInteractionSettings(
  computed(() => 'photo' as const),
  photoId
)
// Nombre de commentaires de la photo affichée (rechargé quand le carrousel change de photo).
const commentsCount = ref(0)
watch(
  photoId,
  async (id) => {
    commentsCount.value = 0
    const count = (await listComments('photo', id)).length
    if (id === photoId.value) commentsCount.value = count
  },
  { immediate: true }
)

const ownerName = computed(() => props.photo.ownerDisplayName || props.photo.ownerUsername)
const ownerInitial = computed(() => ownerName.value.charAt(0).toUpperCase())
// Toujours « à la une » ici (photo du fil) ; date du dernier ajout. Repli sur maintenant pour le typage.
const relativeTime = computed(() =>
  formatDistanceToNow(new Date(props.photo.displayedOnHomePageAt ?? Date.now()), { addSuffix: true, locale: fr })
)

const goToProfile = () => router.push({ name: RouteName.USER_PROFILE, params: { username: props.photo.ownerUsername } })

// Carrousel : défilement horizontal aimanté (glisser sur téléphone, flèches sur PC) ; la photo
// affichée est celle qui occupe la largeur.
const carouselRef = ref<HTMLElement>()
const onCarouselScroll = () => {
  const el = carouselRef.value
  if (!el || !el.clientWidth) return
  currentIndex.value = Math.max(0, Math.min(photos.value.length - 1, Math.round(el.scrollLeft / el.clientWidth)))
}
const scrollToPhoto = (index: number) => {
  const el = carouselRef.value
  if (!el) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollTo({ left: index * el.clientWidth, behavior: reduced ? 'auto' : 'smooth' })
}

// Un toucher ouvre la photo (seule, sans le reste de l'album ; publication de plusieurs photos :
// précédent / suivant parcourent ses photos) ; deux touchers rapprochés likent la photo affichée
// avec un cœur qui éclate (le 1er toucher attend un peu pour savoir s'il y en a un 2e).
const DOUBLE_TAP_MS = 280
const likeButton = ref<{ likeIfNeeded: () => Promise<boolean> } | null>(null)
const heartBurst = ref(0)
let tapTimer: ReturnType<typeof setTimeout> | null = null
const onPhotoTap = () => {
  if (tapTimer) {
    clearTimeout(tapTimer)
    tapTimer = null
    heartBurst.value = Date.now()
    setTimeout(() => (heartBurst.value = 0), 900)
    void likeButton.value?.likeIfNeeded()
    return
  }
  tapTimer = setTimeout(() => {
    tapTimer = null
    if (photos.value.length > 1) void openFeedPhotoList(photos.value, currentIndex.value)
    else void openFeedPhotoModal(props.photo, isOwn.value, { carousel: false })
  }, DOUBLE_TAP_MS)
}

// Masque seulement l'apparition de ces photos dans le fil (les photos ne sont pas touchées).
const hidePost = async () => {
  await Promise.all(photos.value.map((p) => modifyPhotoEndpoint(p.id, p.folder, { hiddenFromFeed: true })))
  emit('hidden')
}
const openDeleteModal = () => modalStore.open({ component: ModalDeleteFeedPost, componentProps: { onConfirm: hidePost } })
</script>

<style src="./feedCard.css"></style>
