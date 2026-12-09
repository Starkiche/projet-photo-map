<template>
  <!-- Publication « photo à la une » du fil : auteur (« a mis une photo à la une · il y a… »), la photo
       en grand (double-tap : J'aime, avec un cœur qui éclate), légende et thèmes, puis J'aime et
       Commentaires. -->
  <article class="feed-card">
    <header class="feed-card__head">
      <button type="button" class="feed-card__author" @click="goToProfile()">
        <v-avatar size="40" :color="photo.ownerAvatarUrl ? undefined : 'primary'">
          <v-img alt="" v-if="photo.ownerAvatarUrl" :src="photo.ownerAvatarUrl" cover />
          <span v-else class="pm-text-xs font-weight-bold text-white">{{ ownerInitial }}</span>
        </v-avatar>
        <span class="feed-card__who">
          <span class="feed-card__name">{{ ownerName }}</span>
          <span class="feed-card__what">a mis une photo à la une · {{ relativeTime }}</span>
        </span>
      </button>
      <PmIconBtn :icon="mdiClose" label="Retirer du fil" v-if="isOwn" @click="openDeleteModal()" />
    </header>

    <!-- Toucher : la photo en grand ; double-toucher : J'aime. -->
    <button type="button" class="feed-card__photo" @click="onPhotoTap">
      <img :src="photo.url || photo.full" alt="" loading="lazy" />
      <span v-if="heartBurst" :key="heartBurst" class="feed-card__heart" aria-hidden="true">
        <v-icon :icon="mdiHeart" size="96" />
      </span>
    </button>

    <div v-if="photo.title || photo.tags.length" class="feed-card__body">
      <p v-if="photo.title" class="feed-card__caption">{{ photo.title }}</p>
      <div v-if="photo.tags.length" class="feed-card__tags">
        <span v-for="tag in photo.tags" :key="tag" class="feed-card__tag">#{{ tag }}</span>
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
      <CommentThread target-type="photo" :target-id="photoId" :is-target-owner="isOwn" @count-change="commentsCount = $event" />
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
import { mdiClose, mdiCommentOutline, mdiHeart } from '@mdi/js'
import { formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'
import { computed, onMounted, ref } from 'vue'

const props = defineProps<{ photo: IFeedPhoto }>()
const emit = defineEmits<{ hidden: [] }>()

const authStore = useAuthStore()
const modalStore = useModalStore()
const { openFeedPhotoModal } = useOpenFeedPhotoModal()
const isOwn = computed(() => authStore.currentUsername === props.photo.ownerUsername)
const photoId = computed(() => props.photo.dbId ?? props.photo.id)

const { list: listComments } = useComments()
const showComments = ref(false)
const { settings: interactions } = useInteractionSettings(
  computed(() => 'photo' as const),
  photoId
)
const commentsCount = ref(0)
onMounted(async () => {
  commentsCount.value = (await listComments('photo', photoId.value)).length
})

const ownerName = computed(() => props.photo.ownerDisplayName || props.photo.ownerUsername)
const ownerInitial = computed(() => ownerName.value.charAt(0).toUpperCase())
// Toujours « à la une » ici (photo du fil) ; repli sur maintenant pour le typage.
const relativeTime = computed(() =>
  formatDistanceToNow(new Date(props.photo.displayedOnHomePageAt ?? Date.now()), { addSuffix: true, locale: fr })
)

const goToProfile = () => router.push({ name: RouteName.USER_PROFILE, params: { username: props.photo.ownerUsername } })

// Un toucher ouvre la photo (seule, sans le reste de l'album) ; deux touchers rapprochés la likent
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
    openFeedPhotoModal(props.photo, isOwn.value, { carousel: false })
  }, DOUBLE_TAP_MS)
}

// Masque seulement l'apparition de cette photo dans le fil (la photo n'est pas touchée).
const hidePost = async () => {
  await modifyPhotoEndpoint(props.photo.id, props.photo.folder, { hiddenFromFeed: true })
  emit('hidden')
}
const openDeleteModal = () => modalStore.open({ component: ModalDeleteFeedPost, componentProps: { onConfirm: hidePost } })
</script>

<style src="./feedCard.css"></style>
