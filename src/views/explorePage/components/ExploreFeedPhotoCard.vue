<template>
  <div class="feed-post">
    <div class="feed-post__inner">
      <!-- Grid (pas flex) exprès : `grid-template-areas` permet de garder un seul balisage pour les
           deux agencements (desktop : photo à gauche, infos+contenu empilés à droite / mobile façon
           Instagram : user+date en haut, photo, puis titre/tags/bouton en bas, empilés en une seule
           colonne) — voir le media query plus bas. Repéré en testant sur mobile : l'ancien layout
           flex (photo à largeur fixe 378px, `flex-shrink:0`) provoquait un débordement horizontal
           scrollable sur tout écran plus étroit que ~826px, largeur jamais atteignable sur téléphone. -->
      <div class="feed-row">
        <div class="feed-row__userinfo">
          <div class="d-flex align-start justify-space-between">
            <div class="d-flex align-center ga-2 cursor-pointer feed-owner-link" @click="goToProfile()">
              <v-avatar size="32" :color="photo.ownerAvatarUrl ? undefined : 'primary'">
                <v-img v-if="photo.ownerAvatarUrl" :src="photo.ownerAvatarUrl" cover />
                <span v-else class="text-caption font-weight-bold text-white">{{ ownerInitial }}</span>
              </v-avatar>
              <div style="min-width: 0">
                <BaseTypography :text="ownerName" :variant="ITypographyVariant.body2" class="font-weight-semiBold text-truncate feed-owner-name" />
                <BaseTypography :text="relativeTime" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
              </div>
            </div>
            <v-btn
              v-if="isOwn"
              :icon="mdiClose"
              variant="text"
              size="small"
              title="Supprimer ce post"
              @click="openDeleteModal()"
            />
          </div>
        </div>

        <div class="feed-row__photo cursor-pointer" @click="openPhotoModal()">
          <v-img :src="photo.url || photo.full" cover class="fill-height">
            <template #placeholder>
              <div class="d-flex align-center justify-center fill-height">
                <v-progress-circular color="grey-lighten-4" indeterminate />
              </div>
            </template>
          </v-img>
        </div>

        <div class="feed-row__content">
          <BaseTypography
            v-if="photo.title"
            :text="photo.title"
            :variant="ITypographyVariant.body2"
          />

          <div v-if="photo.tags.length" class="d-flex flex-wrap ga-2 mt-3">
            <v-chip v-for="tag in photo.tags" :key="tag" size="small" variant="outlined" color="primary">
              {{ tag }}
            </v-chip>
          </div>
        </div>
      </div>

      <!-- Alignée à gauche, pile sous le début (bord gauche) de la photo — même conteneur que
           .feed-row, donc même point de départ à gauche. -->
      <div class="feed-post__social">
        <LikeButton target-type="photo" :target-id="photo.dbId ?? photo.id" />
        <v-btn v-if="!interactions.commentsDisabled" variant="text" size="small" @click="showComments = !showComments">
          <v-icon :icon="mdiCommentOutline" size="18" class="mr-1" />
          <BaseTypography :variant="ITypographyVariant.body2" :text="`Commentaires (${commentsCount})`" />
        </v-btn>
      </div>
      <div v-if="showComments" class="feed-post__comments">
        <CommentThread
          target-type="photo"
          :target-id="photo.dbId ?? photo.id"
          :is-target-owner="isOwn"
          @count-change="commentsCount = $event"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import CommentThread from '@/components/app/social/CommentThread.vue'
import LikeButton from '@/components/app/social/LikeButton.vue'
import ModalDeleteFeedPost from './ModalDeleteFeedPost.vue'
import { useComments } from '@/composables/social/useComments'
import { useOpenFeedPhotoModal } from '@/composables/photos/useOpenFeedPhotoModal'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import type { IFeedPhoto } from '@/services/feedService'
import { modifyPhotoEndpoint } from '@/services/photosService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { mdiClose, mdiCommentOutline } from '@mdi/js'
import { formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'
import { useInteractionSettings } from '@/composables/social/useInteractionSettings'
import { computed, onMounted, ref } from 'vue'

const props = defineProps<{ photo: IFeedPhoto }>()
const emit = defineEmits<{ hidden: [] }>()

const authStore = useAuthStore()
const modalStore = useModalStore()
const { openFeedPhotoModal } = useOpenFeedPhotoModal()
const isOwn = computed(() => authStore.currentUsername === props.photo.ownerUsername)

// Fil de commentaires replié par défaut — même parade que ExploreFeedAlbumCard.vue : CommentThread
// n'est monté (et ne connaît le vrai compte) qu'à l'ouverture, on charge donc la liste une fois au
// montage juste pour afficher son compte sur le bouton avant même de déplier.
const { list: listComments } = useComments()
const showComments = ref(false)
// Commentaires désactivés par le propriétaire de l'album : bouton "Commentaires" masqué.
const { settings: interactions } = useInteractionSettings(
  computed(() => 'photo' as const),
  computed(() => props.photo.dbId ?? props.photo.id)
)
const commentsCount = ref(0)

onMounted(async () => {
  commentsCount.value = (await listComments('photo', props.photo.dbId ?? props.photo.id)).length
})

const ownerName = computed(() => props.photo.ownerDisplayName || props.photo.ownerUsername)
const ownerInitial = computed(() => ownerName.value.charAt(0).toUpperCase())
// `displayedOnHomePageAt` n'est nul que pour une photo taguée jamais mise à la une (recherche par
// thème, cf. IFeedPhoto) — jamais le cas ici : cette card n'affiche que des photos du fil, donc
// toujours "à la une". Repli sur l'instant présent uniquement pour satisfaire le typage.
const relativeTime = computed(() =>
  formatDistanceToNow(new Date(props.photo.displayedOnHomePageAt ?? Date.now()), { addSuffix: true, locale: fr })
)

const goToProfile = () => {
  router.push({ name: RouteName.USER_PROFILE, params: { username: props.photo.ownerUsername } })
}

// Post « photo à la une » : seule cette photo s'ouvre, pas le reste de l'album (accessible via
// « Voir l'album » dans la barre d'actions du visualiseur).
const openPhotoModal = () => openFeedPhotoModal(props.photo, isOwn.value, { carousel: false })

// Masque uniquement l'apparition de cette photo dans le fil — la photo elle-même (mise à la une,
// tags, visibilité...) n'est pas touchée, voir modifyPhotoMeta côté backend. Erreur laissée
// remonter : ModalDeleteFeedPost.vue l'attrape et affiche le toast (modale gardée ouverte pour
// réessayer).
const hidePost = async () => {
  await modifyPhotoEndpoint(props.photo.id, props.photo.folder, { hiddenFromFeed: true })
  emit('hidden')
}

const openDeleteModal = () => {
  modalStore.open({ component: ModalDeleteFeedPost, componentProps: { onConfirm: hidePost } })
}
</script>

<style scoped>
.feed-row {
  display: grid;
  grid-template-columns: 378px 1fr;
  grid-template-areas:
    'photo userinfo'
    'photo content';
  column-gap: 28px;
  row-gap: 8px;
}

.feed-post {
  padding-bottom: 16px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

/* Même largeur totale que le cluster d'un post album (ExploreFeedAlbumCard.vue), pour que les
   deux types de post partagent le même bord gauche/droite dans un fil mélangé. */
.feed-post__inner {
  max-width: 826px;
  margin: 0 auto;
}

.feed-post__social {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}

.feed-post__comments {
  max-width: 600px;
  margin-top: 8px;
}

.feed-row__userinfo {
  grid-area: userinfo;
}

/* Même taille que .feed-row__book dans ExploreFeedAlbumCard.vue — une publi photo occupe
   exactement la même place qu'une publi album dans le fil. */
.feed-row__photo {
  grid-area: photo;
  width: 378px;
  height: 438px;
  border-radius: 12px;
  overflow: hidden;
}

.feed-row__content {
  grid-area: content;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.feed-owner-name {
  transition: text-decoration-color 0.15s ease;
}

.feed-owner-link:hover .feed-owner-name {
  text-decoration: underline;
}

/* Mobile façon Instagram (demande explicite) : une seule colonne, user+date au-dessus de la photo,
   titre/tags/bouton en dessous mais toujours au-dessus des likes/commentaires (`.feed-post__social`
   reste un bloc séparé, déjà positionné après `.feed-row` dans le balisage). */
@media (max-width: 600px) {
  .feed-row {
    grid-template-columns: 1fr;
    grid-template-areas: 'userinfo' 'photo' 'content';
    row-gap: 12px;
  }

  .feed-row__photo {
    width: 100%;
    height: auto;
    aspect-ratio: 1;
  }

  .feed-post__inner {
    max-width: 100%;
  }
}
</style>
