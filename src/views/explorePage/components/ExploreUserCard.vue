<template>
  <v-card
    class="explore-card"
    :class="{ 'explore-card--me': isMe }"
    :to="{ name: RouteName.USER_PROFILE, params: { username: user.username } }"
  >
    <div class="explore-card-info">
      <div class="d-flex align-center ga-3">
        <v-avatar size="56" color="primary">
          <v-img v-if="user.avatarUrl" :src="user.avatarUrl" :alt="displayName" cover />
          <span v-else class="text-h6 font-weight-bold text-white">{{ initial }}</span>
        </v-avatar>
        <div class="explore-card-name-block">
          <!-- Nom + badges du profil à sa droite (le nom se tronque si la place manque, jamais les
               badges). -->
          <div class="d-flex align-center ga-2" style="min-width: 0">
            <BaseTypography :text="displayName" :variant="ITypographyVariant.body1" class="font-weight-semiBold text-truncate" />
            <ProfileBadges :catalog="user.badgeCatalog ?? []" :size="20" class="explore-card-badges" />
          </div>
          <!-- Espace insécable plutôt qu'un `v-if` : garde la 2e ligne toujours réservée (même sans
               @username) pour que le bloc nom fasse la même hauteur sur toutes les cartes. -->
          <BaseTypography
            :text="user.displayName ? `@${user.username}` : ' '"
            :variant="ITypographyVariant.caption"
            class="text-medium-emphasis"
          />
        </div>
      </div>
      <!-- Hauteur fixe (pas juste `v-if`) : réservée même sans bio, pour que toutes les cartes
           fassent la même hauteur quel que soit le contenu de chaque profil. -->
      <div class="explore-card-bio">
        <BaseTypography v-if="user.bio" :text="user.bio" :variant="ITypographyVariant.body2" class="text-truncate-3" />
      </div>
      <div class="explore-card-interests">
        <template v-if="visibleInterests.length">
          <v-chip v-for="interest in visibleInterests" :key="interest.value" :prepend-icon="interest.icon" size="x-small" variant="outlined" color="primary">
            {{ interest.label }}
          </v-chip>
          <v-chip v-if="hiddenInterestsCount" size="x-small" variant="text">+{{ hiddenInterestsCount }}</v-chip>
        </template>
      </div>
    </div>

    <!-- Mini-carrousel des photos "à la une" du profil (tirées au hasard par le backend) : 3 photos
         par page, aucun défilement automatique. Défilement natif (glisser au doigt sur mobile,
         arrêt sur chaque page) ; flèches visibles au survol sur desktop uniquement. Toujours rendu
         (même sans photo, cf. .explore-card-carousel-empty) pour que la hauteur de la carte reste
         identique partout. -->
    <div class="explore-card-carousel">
      <template v-if="photoPages.length">
        <div ref="track" class="explore-card-carousel-track" @scroll.passive="onTrackScroll">
          <div
            v-for="(page, index) in photoPages"
            :key="index"
            class="explore-card-carousel-page"
            :style="{ gridTemplateColumns: `repeat(${page.length}, 1fr)` }"
          >
            <v-img v-for="photo in page" :key="photo" :src="photo" cover class="explore-card-carousel-thumb" />
          </div>
        </div>
        <template v-if="photoPages.length > 1">
          <button
            v-if="!mobile && pageIndex > 0"
            type="button"
            class="explore-card-carousel-arrow explore-card-carousel-arrow--prev"
            aria-label="Photos précédentes"
            @click.stop.prevent="prevPage"
          >
            <v-icon :icon="mdiChevronLeft" size="20" color="white" />
          </button>
          <button
            v-if="!mobile && pageIndex < photoPages.length - 1"
            type="button"
            class="explore-card-carousel-arrow explore-card-carousel-arrow--next"
            aria-label="Photos suivantes"
            @click.stop.prevent="nextPage"
          >
            <v-icon :icon="mdiChevronRight" size="20" color="white" />
          </button>
          <div class="explore-card-carousel-dots">
            <span
              v-for="(page, index) in photoPages"
              :key="index"
              class="explore-card-carousel-dot"
              :class="{ 'explore-card-carousel-dot--active': index === pageIndex }"
            />
          </div>
        </template>
      </template>
      <div v-else class="explore-card-carousel-empty">
        <v-icon :icon="mdiImageOffOutline" size="26" color="grey" />
      </div>
    </div>
  </v-card>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { getInterestByValue, type IPhotographyInterest } from '@/constants/photographyInterests'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import RouteName from '@/router/RouteName'
import type { UserSummary } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import { mdiChevronLeft, mdiChevronRight, mdiImageOffOutline } from '@mdi/js'
import { computed, ref } from 'vue'
import { useDisplay } from 'vuetify'
import ProfileBadges from '@/components/app/ProfileBadges.vue'

const MAX_VISIBLE_INTERESTS = 3
const PHOTOS_PER_PAGE = 3

const props = defineProps<{ user: UserSummary }>()

const authStore = useAuthStore()
const { mobile } = useDisplay()
const isMe = computed(() => authStore.currentUsername === props.user.username)

const displayName = computed(() => props.user.displayName || props.user.username)
const initial = computed(() => displayName.value.charAt(0).toUpperCase())

const resolvedInterests = computed<IPhotographyInterest[]>(() =>
  props.user.interests.map(getInterestByValue).filter((i): i is IPhotographyInterest => i !== undefined)
)
const visibleInterests = computed(() => resolvedInterests.value.slice(0, MAX_VISIBLE_INTERESTS))
const hiddenInterestsCount = computed(() => resolvedInterests.value.length - visibleInterests.value.length)

// Groupes de 3 photos ("3 par 3", demande explicite) — une page = un écran du carrousel, jamais de
// défilement automatique.
const photoPages = computed(() => {
  const pages: string[][] = []
  for (let i = 0; i < props.user.featuredPhotos.length; i += PHOTOS_PER_PAGE) {
    pages.push(props.user.featuredPhotos.slice(i, i + PHOTOS_PER_PAGE))
  }
  return pages
})

// Le carrousel est un conteneur à défilement horizontal natif (scroll-snap) : la page courante se
// déduit de sa position, et les flèches (desktop) le font simplement défiler d'une page.
const track = ref<HTMLElement | null>(null)
const pageIndex = ref(0)
const onTrackScroll = () => {
  if (!track.value) return
  pageIndex.value = Math.round(track.value.scrollLeft / track.value.clientWidth)
}
const goToPage = (index: number) => {
  track.value?.scrollTo({ left: index * track.value.clientWidth, behavior: 'smooth' })
}
const prevPage = () => {
  if (pageIndex.value > 0) goToPage(pageIndex.value - 1)
}
const nextPage = () => {
  if (pageIndex.value < photoPages.value.length - 1) goToPage(pageIndex.value + 1)
}
</script>

<style scoped>
.explore-card {
  cursor: pointer;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  /* Variable de bordure native de Vuetify (pas une couleur de thème custom) : noir en thème clair,
     blanc en thème sombre, automatiquement — même mécanisme que .border-b-thin/.border-e-thin déjà
     utilisés ailleurs dans l'app. */
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.explore-card:hover {
  transform: translateY(-2px);
}

/* Un peu plus épaisse que la bordure par défaut (1px → 2px) pour signaler sa propre carte dans
   la grille, en primary plutôt qu'en noir/blanc. */
.explore-card--me {
  border: 2px solid rgb(var(--v-theme-primary));
}

/* Chaque bloc ci-dessous a une hauteur fixe (pas juste `min-height`, avec overflow: hidden en
   filet de sécurité) : la somme est constante quel que soit le contenu réel du profil (bio vide,
   pas de tags...), donc toutes les cartes de la grille font la même hauteur — demande explicite. */
.explore-card-info {
  padding: 16px;
}

.explore-card-name-block {
  min-width: 0;
  height: 40px;
}

.explore-card-bio {
  height: 60px;
  margin-top: 12px;
  overflow: hidden;
}

.text-truncate-3 {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.explore-card-interests {
  /* 2 lignes de chips x-small (~22px + 4px de gap chacune) : les profils avec 4 tags visibles
     (3 + "+N") passent souvent sur 2 lignes, la 1ère était coupée avec une hauteur d'une seule
     ligne. Reste une hauteur FIXE (pas juste min-height) : la carte garde une taille uniforme. */
  height: 48px;
  margin-top: 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  overflow: hidden;
}

.explore-card-carousel {
  position: relative;
  height: 140px;
  margin-top: auto;
  padding: 10px;
  background: rgba(0, 0, 0, 0.06);
  overflow: hidden;
}

.explore-card-carousel-empty {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Défilement horizontal natif avec arrêt sur chaque page (glisser au doigt sur mobile), barre de
   défilement masquée. */
.explore-card-carousel-track {
  display: flex;
  height: 100%;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}

.explore-card-carousel-track::-webkit-scrollbar {
  display: none;
}

/* Badges à droite du nom : ne rétrécissent jamais (c'est le nom qui se tronque). */
.explore-card-badges {
  flex-wrap: nowrap;
  flex-shrink: 0;
  gap: 4px;
}

.explore-card-carousel-page {
  display: grid;
  gap: 2px;
  width: 100%;
  height: 100%;
  flex-shrink: 0;
  scroll-snap-align: start;
  /* Empêche tout débordement sub-pixel des colonnes `1fr` de déborder dans le padding ajouté à
     .explore-card-carousel (bug réel repéré : un léger dépassement, jusque-là masqué car clippé pile
     au bord du conteneur sans marge, redevenait visible dans cette marge — sous forme d'un bout de
     la page suivante qui semblait "apparaître sans slider"). */
  overflow: hidden;
}

.explore-card-carousel-thumb {
  width: 100%;
  height: 100%;
  border-radius: 6px;
}

.explore-card-carousel-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.45);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.15s ease, background 0.15s ease;
  z-index: 1;
}

/* Visibles seulement au survol du carrousel (jamais en permanence, jamais automatique — demande
   explicite : slide uniquement au clic). */
.explore-card-carousel:hover .explore-card-carousel-arrow {
  opacity: 1;
}

.explore-card-carousel-arrow:hover {
  background: rgba(0, 0, 0, 0.65);
}

.explore-card-carousel-arrow--prev {
  left: 8px;
}

.explore-card-carousel-arrow--next {
  right: 8px;
}

.explore-card-carousel-dots {
  position: absolute;
  bottom: 8px;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  gap: 4px;
  pointer-events: none;
}

.explore-card-carousel-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.5);
  box-shadow: 0 0 2px rgba(0, 0, 0, 0.4);
  transition: background 0.2s ease;
}

.explore-card-carousel-dot--active {
  background: rgba(255, 255, 255, 0.95);
}
</style>
