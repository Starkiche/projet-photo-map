<template>
  <div
    class="theme-photo-card cursor-pointer"
    role="button"
    tabindex="0"
    :aria-label="photo.title || 'Ouvrir la photo'"
    @click="openPhotoModal()"
    @keydown.enter.self.prevent="openPhotoModal()"
    @keydown.space.self.prevent="openPhotoModal()"
    @mouseenter="onHover"
    @focus="onHover"
  >
    <v-img alt="" :src="photo.url || photo.full" class="theme-photo-card__img" cover>
      <template #placeholder>
        <div class="d-flex align-center justify-center fill-height">
          <v-progress-circular color="grey-lighten-4" indeterminate />
        </div>
      </template>
      <!-- PC, au survol seulement : propriétaire en bas à gauche (→ son profil), like en haut à
           droite, téléchargement en bas à droite. Sur mobile, rien sur la vignette : le propriétaire
           est dans le détail de la photo (PhotoInfo, via ownerOf de useOpenFeedPhotoModal). -->
      <div v-if="!mobile" class="theme-photo-card__overlay">
        <PmIconBtn
          v-if="photo.dbId && !likesDisabled"
          :icon="liked ? mdiHeart : mdiHeartOutline"
          :label="liked ? 'Retirer le like' : 'Liker la photo'"
          size="sm"
          variant="frost"
          class="theme-photo-card__like"
          :class="{ 'theme-photo-card__like--on': liked }"
          :loading="isLiking"
          :disabled="!authStore.isAuthenticated"
          @click.stop="onLike"
        />
        <button type="button" class="theme-photo-card__owner" @click.stop="goToOwner">
          <v-avatar size="24" :color="photo.ownerAvatarUrl ? undefined : 'primary'">
            <v-img alt="" v-if="photo.ownerAvatarUrl" :src="photo.ownerAvatarUrl" cover />
            <span v-else class="theme-photo-card__initial">{{ ownerInitial }}</span>
          </v-avatar>
          <span class="theme-photo-card__name">{{ ownerName }}</span>
        </button>
        <PmIconBtn
          v-if="photo.dbId"
          :icon="mdiDownload"
          label="Télécharger la photo"
          size="sm"
          variant="frost"
          class="theme-photo-card__download"
          :loading="isDownloading"
          @click.stop="onDownload"
        />
      </div>
    </v-img>
  </div>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { useOpenFeedPhotoModal } from '@/composables/photos/useOpenFeedPhotoModal'
import { useLikes } from '@/composables/social/useLikes'
import useToast from '@/composables/utils/useToast'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { downloadPhotoFile } from '@/services/photosService'
import { mdiDownload, mdiHeart, mdiHeartOutline } from '@mdi/js'
import { useDisplay } from 'vuetify'
import type { IFeedPhoto } from '@/services/feedService'
import { useAuthStore } from '@/stores/authStore'
import { computed, ref } from 'vue'

// `results` / `index` : liste des résultats affichés et position de cette photo — la photo ouverte
// permet de passer aux résultats suivants / précédents.
const props = defineProps<{ photo: IFeedPhoto; results?: IFeedPhoto[]; index?: number }>()

const authStore = useAuthStore()
const { openFeedPhotoModal, openFeedPhotoList } = useOpenFeedPhotoModal()
const isOwn = computed(() => authStore.currentUsername === props.photo.ownerUsername)
const { mobile } = useDisplay()
const toast = useToast()

const ownerName = computed(() => props.photo.ownerDisplayName || props.photo.ownerUsername)
const ownerInitial = computed(() => ownerName.value.charAt(0).toUpperCase())
const goToOwner = () => router.push({ name: RouteName.USER_PROFILE, params: { username: props.photo.ownerUsername } })

// Like : état chargé au premier survol seulement (pas une requête par photo de la grille).
const { fetchSummary, toggleLike } = useLikes()
const liked = ref(false)
const likesDisabled = ref(false)
const isLiking = ref(false)
let summaryLoaded = false
const onHover = async () => {
  if (mobile.value || summaryLoaded || !props.photo.dbId || !authStore.isAuthenticated) return
  summaryLoaded = true
  const summary = await fetchSummary('photo', props.photo.dbId)
  if (summary) liked.value = summary.liked
}
const onLike = async () => {
  if (!props.photo.dbId || isLiking.value) return
  isLiking.value = true
  try {
    const result = await toggleLike('photo', props.photo.dbId, liked.value)
    if (result) liked.value = result.liked
  } finally {
    isLiking.value = false
  }
}

const isDownloading = ref(false)
const onDownload = async () => {
  if (!props.photo.dbId || isDownloading.value) return
  isDownloading.value = true
  try {
    await downloadPhotoFile(props.photo.dbId, props.photo.title)
  } catch {
    toast.displayError({ message: 'Téléchargement impossible, réessayez plus tard.' })
  } finally {
    isDownloading.value = false
  }
}

// Pas de carrousel ici : les résultats d'une recherche par tag viennent d'albums différents,
// parcourir "l'album entier" au clic précédent/suivant y montrerait des photos sans rapport avec
// la recherche en cours (bug signalé par l'utilisateur avec des résultats "montagne" mêlant
// plusieurs albums).
const openPhotoModal = () =>
  props.results && props.index !== undefined
    ? openFeedPhotoList(props.results, props.index)
    : openFeedPhotoModal(props.photo, isOwn.value, { carousel: false })
</script>

<style scoped>
/* Format "Unsplash" : grande vignette à proportions naturelles (pas de recadrage carré forcé),
   agencée en cascade façon masonry par le parent (ExploreThemeSearch.vue), plutôt qu'une grille
   régulière de petites vignettes carrées. */
.theme-photo-card {
  border-radius: var(--pm-radius-md);
  overflow: hidden;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.theme-photo-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--pm-shadow-md);
}

.theme-photo-card__img {
  position: relative;
  width: 100%;
}


/* Survol (PC) : voile en dégradé et boutons qui apparaissent. */
.theme-photo-card__overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, rgba(var(--v-theme-pmBlack), var(--pm-alpha-25)) 0%, transparent 30%, transparent 60%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)) 100%);
  opacity: 0;
  transition: opacity 0.2s ease;
}

.theme-photo-card:hover .theme-photo-card__overlay,
.theme-photo-card:focus-within .theme-photo-card__overlay {
  opacity: 1;
}

.theme-photo-card__like {
  position: absolute;
  top: 8px;
  right: 8px;
}

.theme-photo-card__like--on {
  color: rgb(var(--v-theme-pmRed)) !important;
}

.theme-photo-card__download {
  position: absolute;
  right: 8px;
  bottom: 8px;
}

.theme-photo-card__owner {
  position: absolute;
  left: 8px;
  bottom: 8px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  max-width: calc(100% - 60px);
  padding: 3px 10px 3px 3px;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  backdrop-filter: blur(6px);
  cursor: pointer;
}

.theme-photo-card__name {
  min-width: 0;
  overflow: hidden;
  font-size: var(--pm-text-xs);
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: rgb(var(--v-theme-pmWhite));
}

.theme-photo-card__owner:hover .theme-photo-card__name {
  text-decoration: underline;
}

.theme-photo-card__initial {
  font-size: var(--pm-text-2xs);
  font-weight: 800;
  color: rgb(var(--v-theme-pmWhite));
}
</style>
