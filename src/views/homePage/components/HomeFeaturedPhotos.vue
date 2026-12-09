<template>
  <!-- Compteur réservé au propriétaire (sous-titre) : vitrine limitée selon l'offre (24 / 48 photos). -->
  <HomeSectionHeader
    :icon="mdiCamera"
    title="Vitrine"
    :subtitle="isOwnProfile && !isLoading && photos.length ? countLabel : undefined"
  >
    <!-- Propriétaire : « Ajouter » mène à Toutes mes photos, d'où chaque photo s'épingle (« Afficher sur
         mon profil ») ; grisé quand la vitrine est pleine. -->
    <template v-if="isOwnProfile && !isReordering && !isLoading" #actions>
      <PmBtn variant="outline" size="sm" v-if="photos.length > 1" text="Réorganiser" :icon="mdiDrag" @click="startReorder()" />
      <!-- Mobile : icône seule, sur la ligne du titre. -->
      <PmIconBtn
        v-if="mobile"
        :icon="mdiPlus"
        :label="isFull ? 'Vitrine pleine : retirez une photo pour en ajouter une autre' : 'Ajouter des photos'"
        variant="solid"
        :disabled="isFull"
        @click="router.push({ name: RouteName.MY_PHOTOS, params: { username } })"
      />
      <PmBtn
        v-else
        size="sm"
        text="Ajouter"
        :icon="mdiPlus"
        :disabled="isFull"
        :title="isFull ? 'Vitrine pleine : retirez une photo pour en ajouter une autre' : 'Choisir des photos dans Toutes mes photos'"
        @click="router.push({ name: RouteName.MY_PHOTOS, params: { username } })"
      />
    </template>
  </HomeSectionHeader>

  <div v-if="isLoading" class="d-flex justify-center py-8">
    <v-progress-circular indeterminate color="primary" />
  </div>

  <EmptyState
    v-else-if="!photos.length"
    :icon="mdiImageOffOutline"
    title="Vitrine vide pour l'instant"
    :subtitle="isOwnProfile ? 'Choisissez vos meilleures photos avec « Afficher sur mon profil », depuis le détail d’une photo d’un album, pour les voir apparaître ici.' : undefined"
    :cta-text="isOwnProfile ? 'Créer un album' : undefined"
    :cta-icon="mdiPlus"
    @cta-click="openAddVoyageModal"
  />

  <template v-else>
    <div v-if="isOwnProfile && isReordering" class="featured-actions-row">
      <div class="d-flex flex-column align-center ga-2">
        <BaseTypography
          text="Glissez-déposez les photos pour changer leur ordre d'affichage."
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis"
        />
        <div class="d-flex ga-2">
          <PmBtn variant="outline" text="Annuler" :disabled="isSavingOrder" @click="cancelReorder()" />
          <PmBtn text="Valider l'ordre" :icon="mdiCheck" :loading="isSavingOrder" @click="saveReorder()" />
        </div>
      </div>
    </div>

    <draggable
      v-if="isReordering"
      v-model="reorderedPhotos"
      item-key="dbId"
      class="featured-grid pb-2"
      :animation="200"
      ghost-class="reorder-ghost"
      drag-class="reorder-dragging"
    >
      <template #item="{ element: photo }">
        <div class="featured-tile reorder-item">
          <v-img :src="photo.url || photo.full" :alt="photo.title" cover class="featured-img" />
          <div class="reorder-drag-handle">
            <v-icon :icon="mdiDrag" color="white" size="18" />
          </div>
        </div>
      </template>
    </draggable>

    <div v-else class="featured-grid pb-2">
      <button v-for="(photo, index) in visiblePhotos" :key="photo.dbId ?? photo.id" type="button" class="pm-btn-reset featured-tile" @click="openPhoto(index)">
        <v-img :src="photo.url || photo.full" :alt="photo.title" cover class="featured-img" />
      </button>
    </div>
  </template>

  <!-- Sentinelle invisible : dès qu'elle entre dans le viewport (scroll vers le bas), on révèle le
       prochain lot de PAGE_SIZE photos — tout est déjà chargé côté client (getHomePagePhotos), ce
       n'est qu'un affichage progressif, pas une pagination serveur. -->
  <div v-if="hasMore && !isReordering" ref="sentinelRef" class="featured-sentinel" />
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import EmptyState from '@/components/app/EmptyState.vue'
import HomeSectionHeader from './HomeSectionHeader.vue'
import { useDisplay } from 'vuetify'
import ModalOpenPhoto from '@/views/mainPicturesPage/components/ModalOpenPhoto.vue'
import { useGetHomePagePhotos } from '@/composables/photos/useGetHomePagePhotos'
import useToast from '@/composables/utils/useToast'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IPhoto } from '@/interfaces/IPhoto'
import { usersService } from '@/services/usersService'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import { useAuthStore } from '@/stores/authStore'
import { usePlanStore } from '@/stores/planStore'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import draggable from 'vuedraggable'
import { mdiCamera, mdiCheck, mdiDrag, mdiImageOffOutline, mdiPlus } from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const { username, isOwnProfile } = defineProps<{ username: string; isOwnProfile: boolean }>()

const PAGE_SIZE = 21

const modalStore = useModalStore()
const { mobile } = useDisplay()
const authStore = useAuthStore()
const toast = useToast()
const { getHomePagePhotos } = useGetHomePagePhotos()

const photos = ref<IPhoto[]>([])
const isLoading = ref(true)
const visibleCount = ref(PAGE_SIZE)

// Limite selon l'offre (24 / 48).
const planStore = usePlanStore()
const maxFeatured = computed(() => planStore.limits.featuredPhotos)
const isFull = computed(() => photos.value.length >= maxFeatured.value)
const countLabel = computed(() =>
  isFull.value ? `Vitrine pleine · ${photos.value.length} / ${maxFeatured.value} photos` : `${photos.value.length} / ${maxFeatured.value} photos`
)

// Sur son propre profil, la liste chargée fait foi : on recale le compteur du store (qui
// désactive "Afficher sur mon profil" une fois la vitrine pleine, cf. usePhotoActions).
watch(
  () => photos.value.length,
  (count) => {
    if (isOwnProfile && !isLoading.value) authStore.setFeaturedPhotoCount(count)
  }
)

const visiblePhotos = computed(() => photos.value.slice(0, visibleCount.value))
const hasMore = computed(() => visibleCount.value < photos.value.length)

const openPhoto = (index: number) => {
  const photo = photos.value[index]
  if (!photo) return
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: {
      photos: photos.value,
      startIndex: index,
      title: photo.title,
      isOwnContent: isOwnProfile,
      // Vitrine de quelqu'un d'autre : visualiseur « découverte » sur PC.
      discover: !isOwnProfile,
      owner: isOwnProfile ? undefined : { username }
    }
  })
}

const openAddVoyageModal = () => {
  if (!isOwnProfile) return
  router.push({ name: RouteName.ADD_ALBUM, params: { username } })
}

// Mode réorganisation (glisser-déposer), même principe que sur la page d'un album
// (VoyageConsultPage.vue) : `reorderedPhotos` est une copie de travail, `photos` (et donc
// l'affichage normal) n'est mis à jour qu'après confirmation, jamais pendant le glisser-déposer.
const isReordering = ref(false)
const reorderedPhotos = ref<IPhoto[]>([])
const isSavingOrder = ref(false)

const startReorder = () => {
  reorderedPhotos.value = [...photos.value]
  isReordering.value = true
}

const cancelReorder = () => {
  isReordering.value = false
  reorderedPhotos.value = []
}

const saveReorder = async () => {
  isSavingOrder.value = true
  try {
    const order = reorderedPhotos.value.map((p) => p.dbId).filter((id): id is number => id !== undefined)
    await usersService.reorderFeaturedPhotos(order)
    photos.value = reorderedPhotos.value
    isReordering.value = false
    reorderedPhotos.value = []
    toast.displaySuccess({ message: 'Nouvel ordre des photos enregistré.', hideCloseButton: true })
  } catch (err) {
    toast.displayError({ message: err instanceof Error ? err.message : "Erreur lors de l'enregistrement de l'ordre" })
  } finally {
    isSavingOrder.value = false
  }
}

const sentinelRef = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null

onMounted(() => {
  observer = new IntersectionObserver(
    ([entry]) => {
      if (entry?.isIntersecting) visibleCount.value = Math.min(photos.value.length, visibleCount.value + PAGE_SIZE)
    },
    { rootMargin: '400px' }
  )
})

// La sentinelle n'est montée que si `hasMore` (v-if) — elle apparaît/disparaît donc au fil du
// scroll, contrairement à HomeBio.vue où l'élément observé n'apparaît qu'une fois.
watch(sentinelRef, (el, previousEl) => {
  if (previousEl) observer?.unobserve(previousEl)
  if (el) observer?.observe(el)
})

onBeforeUnmount(() => observer?.disconnect())

// Édition du titre/tags, ou retrait des photos à la une (menu ⋮ de PhotoInfo.vue, cf.
// isFeaturedPhotosPage) : sans cet écouteur, la grille restait figée sur les anciennes données
// jusqu'à un rechargement complet de la page — PhotoInfo.vue lit `props.photo`, alimenté par ce
// tableau, il ne peut donc pas se mettre à jour tout seul. Comparaison sur `dbId` (clé technique
// globale) plutôt que `id` (= `photo_id`, unique seulement par album — deux photos de deux albums
// différents peuvent tout à fait partager le même `photo_id`).
const onPhotoUpdated = (payload: unknown) => {
  const { photo: updatedPhoto } = payload as { folder: string; photo: IPhoto }
  if (updatedPhoto.isDisplayedOnHomePage === false) {
    photos.value = photos.value.filter((p) => p.dbId !== updatedPhoto.dbId)
    return
  }
  photos.value = photos.value.map((p) => (p.dbId === updatedPhoto.dbId ? { ...p, ...updatedPhoto } : p))
}
bus.on(EventBusName.PHOTO_UPDATED, onPhotoUpdated)
onBeforeUnmount(() => bus.off(EventBusName.PHOTO_UPDATED, onPhotoUpdated))

onMounted(async () => {
  try {
    photos.value = await getHomePagePhotos(username)
    if (isOwnProfile) authStore.setFeaturedPhotoCount(photos.value.length)
  } finally {
    isLoading.value = false
  }
})
</script>

<style scoped>
.featured-actions-row {
  display: flex;
  justify-content: center;
  padding-bottom: 16px;
}

/* Grille façon Instagram (PC) : colonnes fixes, vignettes serrées — mais en 3/4 plutôt qu'en carré
   1/1 (demande explicite), toutes les photos affichées d'un coup (pas d'échantillon limité). */
.featured-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
}

.featured-tile {
  display: block;
  width: 100%;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  cursor: pointer;
  position: relative;
}

.featured-img {
  width: 100%;
  height: 100%;
  transition: transform 0.2s ease;
}

.featured-tile:hover .featured-img {
  transform: scale(1.04);
}

.reorder-item {
  cursor: grab;
}

.reorder-item:active {
  cursor: grabbing;
}

.reorder-drag-handle {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 1;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.reorder-ghost {
  opacity: var(--pm-alpha-35);
}

.reorder-dragging {
  opacity: var(--pm-alpha-90);
  box-shadow: var(--pm-shadow-strong);
}

@media (max-width: 559px) {
  .featured-grid {
    gap: 2px;
  }
}

.featured-sentinel {
  height: 1px;
}
</style>
