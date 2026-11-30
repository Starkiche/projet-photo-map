<template>
  <!-- Profil d'un autre : son dernier album, en grand, s'il date de moins de trois mois — de quoi
       voir que le profil vit, et une raison d'y revenir. Rien si le dernier album est plus ancien. -->
  <section v-if="album" class="recent-album">
    <HomeSectionHeader :icon="mdiClockOutline" title="Dernièrement" :subtitle="`Le dernier album de ${displayName}`" />
    <RouterLink :to="{ name: RouteName.VOYAGE_CONSULT, params: { folder: album.folder } }" class="recent-album__card">
      <img v-if="album.cover" :src="album.cover" alt="" class="recent-album__cover" />
      <span v-else class="recent-album__cover recent-album__cover--empty">
        <v-icon :icon="mdiImageMultipleOutline" size="48" />
      </span>
      <span class="recent-album__shade" />
      <span class="recent-album__badge">
        <span class="recent-album__dot" />
        Nouvel album · {{ formatTimeAgo(album.createdAt) }}
      </span>
      <span class="recent-album__info">
        <span class="recent-album__title">{{ album.title }}</span>
        <span v-if="period || album.countries.length" class="recent-album__meta">
          <span v-for="country in album.countries.slice(0, 3)" :key="country" class="recent-album__country">
            <img v-if="codeOf(country)" :src="getFlagUrl(codeOf(country)!)" alt="" class="recent-album__flag" />
            {{ country }}
          </span>
          <span v-if="period" class="recent-album__period">{{ period }}</span>
        </span>
      </span>
      <span class="recent-album__cta">
        Voir l'album
        <v-icon :icon="mdiArrowRight" size="16" />
      </span>
    </RouterLink>
  </section>
</template>

<script setup lang="ts">
import { useCountryCodes } from '@/composables/utils/useCountryCodes'
import { formatShortPeriod, formatTimeAgo } from '@/helpers/Date.helper'
import { getFlagUrl } from '@/helpers/Flag.helper'
import RouteName from '@/router/RouteName'
import type { ProfileOverviewAlbum } from '@/services/usersService'
import { mdiArrowRight, mdiClockOutline, mdiImageMultipleOutline } from '@mdi/js'
import { computed } from 'vue'
import HomeSectionHeader from './HomeSectionHeader.vue'

const props = defineProps<{ albums: ProfileOverviewAlbum[]; displayName: string }>()

// Au-delà, « Dernièrement » n'a plus de sens.
const RECENT_DAYS = 90

const { codeOf } = useCountryCodes()

const album = computed(() => {
  const latest = props.albums[0]
  if (!latest) return null
  const age = Date.now() - new Date(latest.createdAt).getTime()
  return age <= RECENT_DAYS * 86_400_000 ? latest : null
})

const period = computed(() => (album.value ? formatShortPeriod(album.value.startDate, album.value.endDate) : ''))
</script>

<style scoped>
.recent-album__card {
  position: relative;
  display: block;
  aspect-ratio: 21 / 9;
  overflow: hidden;
  border-radius: var(--pm-radius-xl);
  box-shadow: var(--pm-shadow-md);
  color: rgb(var(--v-theme-pmWhite));
  text-decoration: none;
  isolation: isolate;
}

.recent-album__card:focus-visible {
  outline: none;
  box-shadow: var(--pm-ring-focus);
}

.recent-album__cover {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.6s ease;
}

.recent-album__card:hover .recent-album__cover {
  transform: scale(1.04);
}

.recent-album__cover--empty {
  display: grid;
  place-items: center;
  background: rgb(var(--v-theme-pmGray));
}

.recent-album__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(var(--v-theme-pmBlack), var(--pm-alpha-75)) 0%, transparent 60%);
}

.recent-album__badge {
  position: absolute;
  top: 14px;
  left: 14px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 12px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  font-size: var(--pm-text-xs);
  font-weight: 700;
}

/* Point « en direct » qui pulse. */
.recent-album__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  animation: recent-album-pulse 1.8s ease-in-out infinite;
}

@keyframes recent-album-pulse {
  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(var(--v-theme-primary), var(--pm-alpha-60));
  }
  50% {
    box-shadow: 0 0 0 6px rgba(var(--v-theme-primary), 0);
  }
}

.recent-album__info {
  position: absolute;
  right: 140px;
  bottom: 16px;
  left: 18px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.recent-album__title {
  overflow: hidden;
  font-size: var(--pm-text-3xl);
  font-weight: 800;
  line-height: 1.15;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.recent-album__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  font-size: var(--pm-text-sm);
  font-weight: 600;
}

.recent-album__country {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.recent-album__flag {
  width: 18px;
  height: 13px;
  border-radius: var(--pm-radius-xs);
  object-fit: cover;
}

.recent-album__period {
  opacity: var(--pm-alpha-75);
}

.recent-album__cta {
  position: absolute;
  right: 16px;
  bottom: 18px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-pmWhite));
  color: rgb(var(--v-theme-pmInk));
  font-size: var(--pm-text-sm);
  font-weight: 700;
  transition: gap 0.2s ease;
}

.recent-album__card:hover .recent-album__cta {
  gap: 10px;
}

@media (prefers-reduced-motion: reduce) {
  .recent-album__dot {
    animation: none;
  }
}

/* Téléphone : plus haute, titre plus petit, sans le bouton (toute la carte est un lien). */
@media (max-width: 559px) {
  .recent-album__card {
    aspect-ratio: 4 / 3;
  }

  .recent-album__info {
    right: 16px;
  }

  .recent-album__title {
    font-size: var(--pm-text-2xl);
  }

  .recent-album__cta {
    display: none;
  }
}
</style>
