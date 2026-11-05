<template>
  <!-- Carte d'un utilisateur (Explorer › Utilisateurs) : couverture (carrousel de la vitrine 3 par 3,
       ou bandeau dégradé s'il n'en a pas), photo de profil à cheval, nom, @pseudo, badges, bio et
       centres d'intérêt photo. Chaque bloc n'apparaît que s'il a du contenu : la carte reste propre sans
       badge ni vitrine. -->
  <router-link
    :to="{ name: RouteName.USER_PROFILE, params: { username: user.username } }"
    class="user-card"
    :class="{ 'user-card--me': isMe }"
  >
    <div class="user-card__cover" :class="{ 'user-card__cover--empty': !photoPages.length }">
      <!-- Carrousel de la vitrine : 3 photos par page, défilement natif (glisser au doigt, arrêt sur
           chaque page), flèches au survol sur PC, points de page. -->
      <template v-if="photoPages.length">
        <div ref="track" class="user-card__track" @scroll.passive="onTrackScroll">
          <div
            v-for="(page, index) in photoPages"
            :key="index"
            class="user-card__page"
            :style="{ gridTemplateColumns: `repeat(${page.length}, 1fr)` }"
          >
            <img v-for="photo in page" :key="photo" :src="photo" alt="" loading="lazy" class="user-card__tile" />
          </div>
        </div>
        <template v-if="photoPages.length > 1">
          <button
            v-if="!mobile && pageIndex > 0"
            type="button"
            class="user-card__arrow user-card__arrow--prev"
            aria-label="Photos précédentes"
            @click.stop.prevent="goToPage(pageIndex - 1)"
          >
            <v-icon :icon="mdiChevronLeft" size="20" color="pmWhite" />
          </button>
          <button
            v-if="!mobile && pageIndex < photoPages.length - 1"
            type="button"
            class="user-card__arrow user-card__arrow--next"
            aria-label="Photos suivantes"
            @click.stop.prevent="goToPage(pageIndex + 1)"
          >
            <v-icon :icon="mdiChevronRight" size="20" color="pmWhite" />
          </button>
          <div class="user-card__dots">
            <span
              v-for="(page, index) in photoPages"
              :key="index"
              class="user-card__dot"
              :class="{ 'user-card__dot--active': index === pageIndex }"
            />
          </div>
        </template>
      </template>
      <span v-if="isMe" class="user-card__me">Vous</span>
    </div>

    <div class="user-card__avatar">
      <v-avatar size="76" :color="user.avatarUrl ? undefined : 'primary'">
        <v-img v-if="user.avatarUrl" :src="user.avatarUrl" :alt="displayName" cover />
        <span v-else class="user-card__initial">{{ initial }}</span>
      </v-avatar>
    </div>

    <div class="user-card__body">
      <div class="user-card__name">{{ displayName }}</div>
      <div v-if="user.displayName" class="user-card__username">@{{ user.username }}</div>

      <ProfileBadges v-if="hasBadges" :catalog="user.badgeCatalog ?? []" :size="22" class="user-card__badges" />

      <p v-if="user.bio" class="user-card__bio">{{ user.bio }}</p>

      <div v-if="visibleInterests.length" class="user-card__interests">
        <span v-for="interest in visibleInterests" :key="interest.value" class="user-card__interest">
          <v-icon :icon="interest.icon" size="13" />
          {{ interest.label }}
        </span>
        <span v-if="hiddenInterestsCount" class="user-card__interest user-card__interest--more">+{{ hiddenInterestsCount }}</span>
      </div>
    </div>
  </router-link>
</template>

<script setup lang="ts">
import ProfileBadges from '@/components/app/ProfileBadges.vue'
import { getInterestByValue, type IPhotographyInterest } from '@/constants/photographyInterests'
import RouteName from '@/router/RouteName'
import type { UserSummary } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js'
import { computed, ref } from 'vue'
import { useDisplay } from 'vuetify'

// Centres d'intérêt : tous jusqu'à 6 ; au-delà, les 5 premiers et "+N" (aucune limite de choix).
const MAX_INTERESTS_SHOWN = 6
const PHOTOS_PER_PAGE = 3

const props = defineProps<{ user: UserSummary }>()

const authStore = useAuthStore()
const { mobile } = useDisplay()
const isMe = computed(() => authStore.currentUsername === props.user.username)

const displayName = computed(() => props.user.displayName || props.user.username)
const initial = computed(() => displayName.value.charAt(0).toUpperCase())
const hasBadges = computed(() => (props.user.badgeCatalog ?? []).some((b) => b.unlocked))

// Pages de 3 photos de la vitrine (jamais de défilement automatique).
const photoPages = computed(() => {
  const pages: string[][] = []
  for (let i = 0; i < props.user.featuredPhotos.length; i += PHOTOS_PER_PAGE) {
    pages.push(props.user.featuredPhotos.slice(i, i + PHOTOS_PER_PAGE))
  }
  return pages
})

// Page courante déduite de la position de défilement ; les flèches font défiler d'une page.
const track = ref<HTMLElement | null>(null)
const pageIndex = ref(0)
const onTrackScroll = () => {
  if (track.value) pageIndex.value = Math.round(track.value.scrollLeft / track.value.clientWidth)
}
const goToPage = (index: number) => {
  track.value?.scrollTo({ left: index * track.value.clientWidth, behavior: 'smooth' })
}

const resolvedInterests = computed<IPhotographyInterest[]>(() =>
  props.user.interests.map(getInterestByValue).filter((i): i is IPhotographyInterest => i !== undefined)
)
const visibleInterests = computed(() =>
  resolvedInterests.value.length <= MAX_INTERESTS_SHOWN
    ? resolvedInterests.value
    : resolvedInterests.value.slice(0, MAX_INTERESTS_SHOWN - 1)
)
const hiddenInterestsCount = computed(() => resolvedInterests.value.length - visibleInterests.value.length)
</script>

<style scoped>
.user-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  border-radius: var(--pm-radius-xl);
  border: 1px solid rgba(var(--v-border-color), 0.1);
  background: rgb(var(--v-theme-surface));
  color: inherit;
  text-decoration: none;
  box-shadow: var(--pm-shadow-md);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

.user-card:hover {
  transform: translateY(-3px);
  box-shadow: var(--pm-shadow-lg);
}

.user-card--me {
  border-color: rgba(var(--v-theme-primary), var(--pm-alpha-50));
}

/* --- Couverture --- */
.user-card__cover {
  position: relative;
  flex-shrink: 0;
  height: 130px;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

/* Sans vitrine : bandeau dégradé aux couleurs de l'app, motif de points discret. */
.user-card__cover--empty {
  background:
    radial-gradient(rgba(var(--v-theme-pmWhite), var(--pm-alpha-18)) 1.2px, transparent 1.2px) 0 0 / 14px 14px,
    linear-gradient(135deg, rgb(var(--v-theme-primary)), rgb(var(--v-theme-pmForest)));
}

/* Carrousel : défilement horizontal natif avec arrêt sur chaque page, barre masquée. */
.user-card__track {
  display: flex;
  height: 100%;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}

.user-card__track::-webkit-scrollbar {
  display: none;
}

.user-card__page {
  flex: 0 0 100%;
  display: grid;
  gap: 2px;
  height: 100%;
  scroll-snap-align: start;
}

.user-card__tile {
  width: 100%;
  height: 100%;
  min-height: 0;
  object-fit: cover;
  display: block;
}

.user-card__arrow {
  position: absolute;
  top: 50%;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  transform: translateY(-50%);
  opacity: 0;
  cursor: pointer;
  transition: opacity 0.15s ease;
}

.user-card__cover:hover .user-card__arrow {
  opacity: 1;
}

.user-card__arrow--prev {
  left: 6px;
}

.user-card__arrow--next {
  right: 6px;
}

.user-card__dots {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 44px;
  display: flex;
  justify-content: center;
  gap: 5px;
  pointer-events: none;
}

.user-card__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-60));
  box-shadow: var(--pm-shadow-strong);
}

.user-card__dot--active {
  background: rgb(var(--v-theme-pmWhite));
}

.user-card__me {
  position: absolute;
  left: 8px;
  top: 8px;
  padding: 2px 10px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-xs);
  font-weight: 800;
  color: rgb(var(--v-theme-pmWhite));
  background: rgb(var(--v-theme-primary));
}

/* --- Photo de profil à cheval sur la couverture --- */
.user-card__avatar {
  display: flex;
  justify-content: center;
  margin-top: -38px;
  position: relative;
  z-index: 1;
}

.user-card__avatar :deep(.v-avatar) {
  border: 4px solid rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-md);
}

.user-card__initial {
  font-size: var(--pm-text-3xl);
  font-weight: 800;
  color: rgb(var(--v-theme-pmWhite));
}

/* --- Infos --- */
.user-card__body {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 16px 18px;
  text-align: center;
  min-width: 0;
}

.user-card__name {
  max-width: 100%;
  font-size: var(--pm-text-lg);
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-card__username {
  margin-top: -3px;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.user-card__badges {
  margin-top: 4px;
}

.user-card__bio {
  margin: 6px 0 0;
  font-size: var(--pm-text-md);
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.user-card__interests {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 5px;
  margin-top: 8px;
}

.user-card__interest {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-xs);
  font-weight: 600;
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.user-card__interest--more {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}
</style>
