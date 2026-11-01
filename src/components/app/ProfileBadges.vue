<template>
  <div v-if="unlockedBadges.length || unlockedAchievements.length" class="profile-badges">
    <!-- Une ligne pour les badges, une ligne dessous pour les succès du Défi. -->
    <div v-if="unlockedBadges.length" class="profile-badges__row">
      <v-tooltip
        v-for="badge in unlockedBadges"
        :key="badge.category"
        location="bottom"
        :open-on-click="nameOnly"
        :open-on-hover="!nameOnly || !isTouchScreen"
      >
        <template #activator="{ props: tooltipProps }">
          <div
            v-bind="tooltipProps"
            class="profile-badge"
            :style="{
              '--badge-color': BADGE_TIER_COLORS[badge.tier],
              width: `${props.size}px`,
              height: `${props.size}px`
            }"
          >
            <v-icon :icon="BADGE_CATEGORY_ICONS[badge.category]" :size="Math.round(props.size * 0.57)" color="white" />
          </div>
        </template>
        <div class="profile-badge-tooltip">
          <div class="font-weight-bold">{{ badge.label }} ({{ BADGE_TIER_LABELS[badge.tier] }})</div>
          <div v-if="!nameOnly" class="text-caption">
            {{ badge.count }} {{ BADGE_CATEGORY_UNIT_LABELS[badge.category]
            }}{{
              nextThresholdFor(badge) ? ` — prochain palier : ${nextThresholdFor(badge)}` : ' — palier maximum atteint'
            }}
          </div>
        </div>
      </v-tooltip>
    </div>
    <!-- Succès du Défi quotidien débloqués (disque violet). -->
    <div v-if="unlockedAchievements.length" class="profile-badges__row">
      <v-tooltip
        v-for="achievement in unlockedAchievements"
        :key="achievement.key"
        location="bottom"
        :open-on-click="nameOnly"
        :open-on-hover="!nameOnly || !isTouchScreen"
      >
        <template #activator="{ props: tooltipProps }">
          <div
            v-bind="tooltipProps"
            class="profile-badge"
            :style="{
              '--badge-color': CHALLENGE_ACHIEVEMENT_COLOR,
              width: `${props.size}px`,
              height: `${props.size}px`
            }"
          >
            <v-icon
              :icon="CHALLENGE_ACHIEVEMENT_ICONS[achievement.key]"
              :size="Math.round(props.size * 0.57)"
              color="#fff"
            />
          </div>
        </template>
        <div class="profile-badge-tooltip">
          <div class="font-weight-bold">{{ achievement.label }} (Défi)</div>
          <div v-if="!nameOnly" class="text-caption">{{ achievement.description }}</div>
        </div>
      </v-tooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  BADGE_CATEGORY_ICONS,
  BADGE_CATEGORY_UNIT_LABELS,
  BADGE_TIER_COLORS,
  BADGE_TIER_LABELS,
  CHALLENGE_ACHIEVEMENT_COLOR,
  CHALLENGE_ACHIEVEMENT_ICONS
} from '@/constants/badgeDisplay'
import type { BadgeCatalogEntry, ChallengeAchievement } from '@/services/usersService'
import { computed } from 'vue'

// `size` : diamètre d'un badge en px (28 par défaut ; plus petit sur les cartes de l'annuaire,
// ExploreUserCard.vue).
// `nameOnly` (profil) : infobulle réduite au nom du badge, ouverte aussi au toucher (mobile).
const props = withDefaults(
  defineProps<{
    catalog: BadgeCatalogEntry[]
    achievements?: ChallengeAchievement[]
    size?: number
    nameOnly?: boolean
  }>(),
  {
    size: 28,
    achievements: () => []
  }
)

// Écran tactile : pas d'ouverture au « survol » (un toucher le simule puis clique : l'infobulle
// s'ouvrait et se refermait aussitôt, il fallait toucher deux fois).
const isTouchScreen = typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches

const unlockedAchievements = computed(() => props.achievements.filter((a) => a.unlocked))

// Un seul badge affiché par catégorie : le palier le plus haut débloqué (pas un badge par palier
// franchi) — dérivé du catalogue complet plutôt que renvoyé séparément par le backend.
const unlockedBadges = computed(() => {
  const highestByCategory = new Map<string, BadgeCatalogEntry>()
  for (const entry of props.catalog) {
    if (!entry.unlocked) continue
    const current = highestByCategory.get(entry.category)
    if (!current || entry.threshold > current.threshold) highestByCategory.set(entry.category, entry)
  }
  return [...highestByCategory.values()]
})

const nextThresholdFor = (badge: BadgeCatalogEntry): number | null => {
  const higher = props.catalog.filter((e) => e.category === badge.category && e.threshold > badge.threshold)
  return higher.length ? Math.min(...higher.map((e) => e.threshold)) : null
}
</script>

<style scoped>
.profile-badges {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.profile-badges__row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
}

/* Taille posée en inline style (prop `size`). */
.profile-badge {
  border-radius: 50%;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--badge-color);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
  cursor: default;
}
</style>
