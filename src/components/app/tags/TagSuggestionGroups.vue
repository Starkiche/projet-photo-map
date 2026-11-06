<template>
  <!-- Suggestions en un appui, par groupe (« Pour cette photo », « Vos tags », « Populaires ») ; les
       tags déjà choisis n'y figurent plus. -->
  <div v-if="visibleGroups.length" class="tag-suggestions">
    <div v-for="group in visibleGroups" :key="group.key" class="tag-suggestions__group">
      <span class="tag-suggestions__label">{{ group.label }}</span>
      <div class="d-flex flex-wrap ga-1">
        <PmChip
          v-for="tag in group.tags"
          :key="tag"
          :text="tag"
          :icon="mdiPlus"
          size="sm"
          :disabled="disabled"
          @mousedown.prevent
          @click="emit('add', tag)"
        />
      </div>
    </div>
  </div>
  <div v-else-if="isLoading" class="d-flex flex-wrap ga-1" aria-hidden="true">
    <SkeletonBlock v-for="n in 5" :key="n" width="72px" height="28px" radius="999px" />
  </div>
</template>

<script setup lang="ts">
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import PmChip from '@/components/ui-kit/form/PmChip.vue'
import type { ITagSuggestionGroup } from '@/composables/photos/useTagSuggestions'
import { mdiPlus } from '@mdi/js'
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    groups: ITagSuggestionGroup[]
    // Tags déjà choisis : retirés des suggestions.
    exclude?: string[]
    isLoading?: boolean
    disabled?: boolean
  }>(),
  { exclude: () => [], isLoading: false, disabled: false }
)
const emit = defineEmits<{ add: [tag: string] }>()

const visibleGroups = computed(() => {
  const excluded = new Set(props.exclude)
  return props.groups.map((g) => ({ ...g, tags: g.tags.filter((t) => !excluded.has(t)) })).filter((g) => g.tags.length)
})
</script>

<style scoped>
.tag-suggestions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tag-suggestions__group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tag-suggestions__label {
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}
</style>
