<template>
  <!-- Publication « album » du fil, façon publication : auteur (« a publié un album · il y a 9 jours »),
       grande couverture + mosaïque de 3 photos de l'album, titre / pays / dates, résumé, puis
       J'aime, Commentaires et « Ouvrir l'album ». -->
  <article class="feed-card">
    <header class="feed-card__head">
      <button type="button" class="feed-card__author" @click="goToProfile()">
        <v-avatar size="40" :color="album.ownerAvatarUrl ? undefined : 'primary'">
          <v-img alt="" v-if="album.ownerAvatarUrl" :src="album.ownerAvatarUrl" cover />
          <span v-else class="pm-text-xs font-weight-bold text-white">{{ ownerInitial }}</span>
        </v-avatar>
        <span class="feed-card__who">
          <span class="feed-card__name">{{ ownerName }}</span>
          <span class="feed-card__what">a publié un album · {{ relativeTime }}</span>
        </span>
      </button>
      <span v-if="visibilityLabel" class="feed-card__visibility">
        <v-icon :icon="mdiLockOutline" size="12" />
        {{ visibilityLabel }}
      </span>
      <PmIconBtn :icon="mdiClose" label="Retirer du fil" v-if="isOwn" @click="openDeleteModal()" />
    </header>

    <!-- Couverture (titre par-dessus) et jusqu'à 3 photos de l'album à côté. -->
    <button type="button" class="feed-card__media" :class="`feed-card__media--${Math.min(sidePhotos.length, 3)}`" @click="openAlbum()">
      <span class="feed-card__cover">
        <img :src="cover" alt="" loading="lazy" />
        <span class="feed-card__cover-text">
          <span class="feed-card__title">{{ album.title }}</span>
          <span v-if="dates" class="feed-card__dates">{{ dates }}</span>
        </span>
      </span>
      <span v-if="sidePhotos.length" class="feed-card__side">
        <img v-for="photo in sidePhotos" :key="photo.id" :src="photo.gridThumb || photo.thumb || photo.url" alt="" loading="lazy" />
        <span v-if="morePhotos > 0" class="feed-card__more">+{{ morePhotos }}</span>
      </span>
    </button>

    <div class="feed-card__body">
      <div v-if="album.countries.length || album.locations.length" class="feed-card__places">
        <span v-for="country in album.countries.slice(0, 3)" :key="country" class="feed-card__place">
          <img v-if="flagOf(country)" :src="flagOf(country)" alt="" class="feed-card__flag" />
          {{ country }}
        </span>
        <span v-for="place in album.locations.slice(0, 2)" :key="place" class="feed-card__place feed-card__place--city">
          <v-icon :icon="mdiMapMarkerOutline" size="12" />
          {{ place }}
        </span>
      </div>
      <p v-if="album.resume" class="feed-card__resume">{{ album.resume }}</p>
    </div>

    <footer class="feed-card__actions">
      <LikeButton target-type="voyage" :target-id="album.id" />
      <button v-if="!interactions.commentsDisabled" type="button" class="feed-card__action" @click="showComments = !showComments">
        <v-icon :icon="mdiCommentOutline" size="18" />
        {{ commentsCount }}
      </button>
      <PmBtn size="sm" class="feed-card__open" :append-icon="mdiArrowRight" @click="openAlbum()">
        <span class="text-truncate">Ouvrir l'album</span>
      </PmBtn>
    </footer>
    <div v-if="showComments" class="feed-card__comments">
      <CommentThread target-type="voyage" :target-id="album.id" :is-target-owner="isOwn" @count-change="commentsCount = $event" />
    </div>
  </article>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import CommentThread from '@/components/app/social/CommentThread.vue'
import LikeButton from '@/components/app/social/LikeButton.vue'
import ModalDeleteFeedPost from './ModalDeleteFeedPost.vue'
import { useComments } from '@/composables/social/useComments'
import { useInteractionSettings } from '@/composables/social/useInteractionSettings'
import { useCountryCodes } from '@/composables/utils/useCountryCodes'
import { formatPhotoDate } from '@/helpers/Date.helper'
import router from '@/router'
import RouteName from '@/router/RouteName'
import type { IFeedAlbum } from '@/services/feedService'
import { setVoyageHiddenFromFeedEndpoint } from '@/services/voyageService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { mdiArrowRight, mdiClose, mdiCommentOutline, mdiLockOutline, mdiMapMarkerOutline } from '@mdi/js'
import { formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'
import { computed, onMounted, ref } from 'vue'

const props = defineProps<{ album: IFeedAlbum }>()
const emit = defineEmits<{ hidden: [] }>()

const authStore = useAuthStore()
const modalStore = useModalStore()
const { codeOf } = useCountryCodes()
const isOwn = computed(() => authStore.currentUsername === props.album.ownerUsername)

// Commentaires repliés par défaut ; le compte est chargé au montage pour l'afficher sur le bouton.
const { list: listComments } = useComments()
const showComments = ref(false)
const { settings: interactions } = useInteractionSettings(
  computed(() => 'voyage' as const),
  computed(() => props.album.id)
)
const commentsCount = ref(0)
onMounted(async () => {
  commentsCount.value = (await listComments('voyage', props.album.id)).length
})

const ownerName = computed(() => props.album.ownerDisplayName || props.album.ownerUsername)
const ownerInitial = computed(() => ownerName.value.charAt(0).toUpperCase())
const relativeTime = computed(() =>
  props.album.createdAt ? formatDistanceToNow(new Date(props.album.createdAt), { addSuffix: true, locale: fr }) : ''
)
const visibilityLabel = computed(() => (props.album.visibility === 'followers' ? 'Abonnés' : props.album.visibility === 'private' ? 'Privé' : ''))

// Couverture : miniature si elle existe ; à côté, les photos suivantes de l'album (pas la couverture).
const cover = computed(() => props.album.coverThumb || props.album.picture || props.album.previewPhotos[0]?.thumb || '')
const sidePhotos = computed(() =>
  props.album.previewPhotos.filter((p) => p.url !== props.album.picture && p.full !== props.album.picture).slice(0, 3)
)
const morePhotos = computed(() => (props.album.photoCount ?? 0) - 1 - sidePhotos.value.length)
const dates = computed(() => {
  const start = formatPhotoDate(props.album.startDate)
  const end = formatPhotoDate(props.album.endDate)
  if (!start) return ''
  return !end || start === end ? start : `${start} — ${end}`
})

const flagOf = (country: string) => {
  const code = codeOf(country)
  return code ? `https://flagcdn.com/w40/${code.toLowerCase()}.png` : ''
}

const goToProfile = () => router.push({ name: RouteName.USER_PROFILE, params: { username: props.album.ownerUsername } })
// `fromFeed` dans l'état de l'historique (pas dans l'URL) : la flèche retour de l'album
// (VoyageConsultActionBar.vue) ramène alors au fil plutôt qu'à la bibliothèque de l'auteur.
const openAlbum = () => router.push({ name: RouteName.VOYAGE_CONSULT, params: { folder: props.album.folder }, state: { fromFeed: true } })

// Masque seulement l'apparition de cet album dans le fil (l'album n'est pas touché). Erreur
// laissée remonter : ModalDeleteFeedPost.vue affiche le toast.
const hidePost = async () => {
  await setVoyageHiddenFromFeedEndpoint(props.album.id, true)
  emit('hidden')
}
const openDeleteModal = () => modalStore.open({ component: ModalDeleteFeedPost, componentProps: { onConfirm: hidePost } })
</script>

<style src="./feedCard.css"></style>
