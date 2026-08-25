<template>
  <div class="feed-post">
    <div class="feed-post__inner">
      <div class="feed-row">
        <div class="feed-row__book">
          <VoyageCard :card-infos="album" :is-own-profile="isOwn" :max-width="360" :min-height="420" />
        </div>

        <div class="feed-row__side">
          <div class="d-flex align-start justify-space-between">
            <div class="d-flex align-center ga-2 cursor-pointer" @click="goToProfile()">
              <v-avatar size="32" :color="album.ownerAvatarUrl ? undefined : 'primary'">
                <v-img v-if="album.ownerAvatarUrl" :src="album.ownerAvatarUrl" cover />
                <span v-else class="text-caption font-weight-bold text-white">{{ ownerInitial }}</span>
              </v-avatar>
              <div style="min-width: 0">
                <BaseTypography :text="ownerName" :variant="ITypographyVariant.body2" class="font-weight-semiBold text-truncate" />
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

          <BaseTypography
            v-if="album.resume"
            :text="album.resume"
            :variant="ITypographyVariant.body2"
            class="feed-row__resume mt-3"
          />

          <div v-if="album.previewPhotos.length" class="feed-row__strip-wrapper mt-3 cursor-pointer" @click="goToAlbum()">
            <div class="feed-row__strip">
              <v-img
                v-for="photo in album.previewPhotos"
                :key="photo.id"
                :src="photo.thumb || photo.url || photo.full"
                cover
                aspect-ratio="1"
                class="feed-row__strip-photo"
              />
            </div>
            <div class="feed-row__strip-fade" />
          </div>
        </div>
      </div>

      <!-- Alignée à gauche, pile sous le début (bord gauche) de l'album — même conteneur que
           .feed-row, donc même point de départ à gauche. -->
      <div class="feed-post__social">
        <LikeButton target-type="voyage" :target-id="album.id" />
        <v-btn variant="text" size="small" @click="showComments = !showComments">
          <v-icon :icon="mdiCommentOutline" size="18" class="mr-1" />
          <BaseTypography :variant="ITypographyVariant.body2" :text="`Commentaires (${commentsCount})`" />
        </v-btn>
      </div>
      <div v-if="showComments" class="feed-post__comments">
        <CommentThread
          target-type="voyage"
          :target-id="album.id"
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
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import type { IFeedAlbum } from '@/services/feedService'
import { setVoyageHiddenFromFeedEndpoint } from '@/services/voyageService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import VoyageCard from '@/views/voyagesPage/components/VoyageCard.vue'
import { mdiClose, mdiCommentOutline } from '@mdi/js'
import { formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'
import { computed, onMounted, ref } from 'vue'

const props = defineProps<{ album: IFeedAlbum }>()
const emit = defineEmits<{ hidden: [] }>()

const authStore = useAuthStore()
const modalStore = useModalStore()
const isOwn = computed(() => authStore.currentUsername === props.album.ownerUsername)

// Fil de commentaires replié par défaut — ne pas alourdir le fil avec chaque post déjà déplié.
// CommentThread (qui charge les commentaires) n'est monté qu'à l'ouverture ; le compte affiché sur
// le bouton, lui, doit être connu avant même de déplier — même contrainte et même parade que
// VoyageConsultPage.vue : charger la liste une fois au montage juste pour son compte.
const { list: listComments } = useComments()
const showComments = ref(false)
const commentsCount = ref(0)

onMounted(async () => {
  commentsCount.value = (await listComments('voyage', props.album.id)).length
})

const ownerName = computed(() => props.album.ownerDisplayName || props.album.ownerUsername)
const ownerInitial = computed(() => ownerName.value.charAt(0).toUpperCase())
const relativeTime = computed(() =>
  props.album.createdAt ? formatDistanceToNow(new Date(props.album.createdAt), { addSuffix: true, locale: fr }) : ''
)

const goToProfile = () => {
  router.push({ name: RouteName.USER_PROFILE, params: { username: props.album.ownerUsername } })
}

const goToAlbum = () => {
  router.push({ name: RouteName.VOYAGE_CONSULT, params: { folder: props.album.folder } })
}

// Masque uniquement l'apparition de cet album dans le fil — l'album lui-même (visibilité,
// contenu...) n'est pas touché, voir setVoyageHiddenFromFeedEndpoint côté backend. Erreur laissée
// remonter : ModalDeleteFeedPost.vue l'attrape et affiche le toast (modale gardée ouverte pour
// réessayer).
const hidePost = async () => {
  await setVoyageHiddenFromFeedEndpoint(props.album.id, true)
  emit('hidden')
}

const openDeleteModal = () => {
  modalStore.open({ component: ModalDeleteFeedPost, componentProps: { onConfirm: hidePost } })
}
</script>

<style scoped>
.feed-row {
  display: flex;
  /* flex-start, pas stretch : sinon le panneau photo (plus haut à cause des 3 rangées) forçait le
     livre à s'étirer à sa hauteur via le flex interne de VoyageCard.vue, laissant un grand vide
     couleur "pages" sous le vrai contenu de la carte — chaque colonne garde sa hauteur naturelle. */
  align-items: flex-start;
  gap: 28px;
}

.feed-post {
  padding-bottom: 16px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

/* Largeur du livre (378px, marge d'ombre comprise) + gap + panneau de droite (420px max) : centre
   ce cluster complet dans .feed-content, pour que .feed-row et .feed-post__social/__comments
   (alignés à gauche, sans centrage propre) partagent le même bord gauche que l'album. */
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

/* Taille strictement fixe (pas juste max-width/min-height sur VoyageCard) : dans la liste
   d'albums, VoyageCard vit dans une colonne Vuetify block-level qui lui impose déjà une largeur
   constante — ici, en enfant flex direct de .feed-row, un simple max-width ne suffit pas : sans
   largeur explicite, chaque livre se dimensionne sur son propre contenu (longueur du titre, nombre
   de tags...) et varie d'un album à l'autre. +18px de marge de chaque côté pour ne pas rogner
   l'effet d'ombre/pages de VoyageCard (padding-right/bottom internes de .book-wrapper). */
.feed-row__book {
  flex: 0 0 378px;
  width: 378px;
  height: 438px;
  overflow: hidden;
}

.feed-row__side {
  flex: 0 1 420px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding-top: 4px;
}

.feed-row__resume {
  white-space: pre-line;
  color: rgb(var(--v-theme-on-surface));
}

.feed-row__strip-wrapper {
  position: relative;
  max-width: 320px;
}

.feed-row__strip {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}

.feed-row__strip-photo {
  border-radius: 8px;
}

/* Couvre uniquement la dernière rangée (1/3 de la hauteur totale, 3 rangées de même taille) —
   les deux premières rangées restent nettes, seule la dernière s'estompe pour signaler qu'il y a
   plus de photos dans l'album. */
.feed-row__strip-fade {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 33.34%;
  pointer-events: none;
  background: linear-gradient(to bottom, rgba(var(--v-theme-surface), 0), rgb(var(--v-theme-surface)));
}
</style>
