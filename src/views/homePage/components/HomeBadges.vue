<template>
  <!-- Badges du profil (sous les statistiques) : les médailles débloquées seules ; leur nom au survol
       (PC) ou au toucher (mobile). Rien sans badge débloqué. -->
  <section v-if="hasAny" class="home-badges">
    <ProfileBadges :catalog="catalog" :achievements="achievements" :size="28" name-only class="home-badges__list" />
  </section>
</template>

<script setup lang="ts">
import ProfileBadges from '@/components/app/ProfileBadges.vue'
import type { BadgeCatalogEntry, ChallengeAchievement } from '@/services/usersService'
import { computed } from 'vue'

const props = withDefaults(defineProps<{ catalog: BadgeCatalogEntry[]; achievements?: ChallengeAchievement[] }>(), {
  achievements: () => []
})

const hasAny = computed(() => props.catalog.some((e) => e.unlocked) || props.achievements.some((a) => a.unlocked))
</script>

<style scoped>
.home-badges {
  margin: 0;
}

.home-badges__list {
  gap: 6px;
}

/* Alignés à gauche sous la bio (centrés sur mobile, comme le reste de l'en-tête). */
@media (min-width: 601px) {
  .home-badges :deep(.profile-badges) {
    align-items: flex-start;
  }

  .home-badges :deep(.profile-badges__row) {
    justify-content: flex-start;
  }
}
</style>
