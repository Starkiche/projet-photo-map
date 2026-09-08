<template>
  <div>
    <BaseTypography text="Badges" :variant="ITypographyVariant.h3" class="font-weight-bold mb-1" />
    <BaseTypography
      text="Débloqués automatiquement en fonction de votre activité sur l'application."
      :variant="ITypographyVariant.body2"
      class="text-medium-emphasis mb-6"
    />

    <div v-if="isLoading" class="d-flex justify-center py-8">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <div v-else class="d-flex flex-column ga-6">
      <div v-for="group in groups" :key="group.category">
        <BaseTypography
          :text="BADGE_CATEGORY_NAMES[group.category]"
          :variant="ITypographyVariant.body1"
          class="font-weight-semiBold mb-3"
        />
        <div class="d-flex flex-wrap ga-5">
          <div v-for="entry in group.entries" :key="entry.tier" class="badge-tier-cell">
            <div
              class="badge-tier-icon"
              :style="{ '--badge-color': entry.unlocked ? BADGE_TIER_COLORS[entry.tier] : BADGE_LOCKED_COLOR }"
            >
              <v-icon :icon="BADGE_CATEGORY_ICONS[group.category]" size="22" color="white" />
            </div>
            <BaseTypography
              :text="`${BADGE_TIER_LABELS[entry.tier]} — ${entry.label}`"
              :variant="ITypographyVariant.caption"
              class="font-weight-semiBold mt-2 text-center"
            />
            <BaseTypography
              :text="`${Math.min(entry.count, entry.threshold)} / ${entry.threshold}`"
              :variant="ITypographyVariant.caption"
              class="text-medium-emphasis"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import {
  BADGE_CATEGORY_ICONS,
  BADGE_CATEGORY_NAMES,
  BADGE_LOCKED_COLOR,
  BADGE_TIER_COLORS,
  BADGE_TIER_LABELS
} from '@/constants/badgeDisplay'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { usersService, type BadgeCatalogEntry, type BadgeCategory } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import { computed, onMounted, ref } from 'vue'

const authStore = useAuthStore()
const isLoading = ref(true)
const catalog = ref<BadgeCatalogEntry[]>([])

onMounted(async () => {
  if (!authStore.currentUsername) {
    isLoading.value = false
    return
  }
  try {
    const profile = await usersService.getByUsername(authStore.currentUsername)
    catalog.value = profile.badgeCatalog
  } finally {
    isLoading.value = false
  }
})

// Regroupe les 12 entrées du catalogue (4 catégories x 3 paliers) par catégorie, en conservant
// l'ordre bronze/argent/or déjà garanti par computeBadgeCatalog() côté backend.
const groups = computed(() => {
  const byCategory = new Map<BadgeCategory, BadgeCatalogEntry[]>()
  for (const entry of catalog.value) {
    if (!byCategory.has(entry.category)) byCategory.set(entry.category, [])
    byCategory.get(entry.category)!.push(entry)
  }
  return [...byCategory.entries()].map(([category, entries]) => ({ category, entries }))
})
</script>

<style scoped>
.badge-tier-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 104px;
}

.badge-tier-icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--badge-color);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}
</style>
