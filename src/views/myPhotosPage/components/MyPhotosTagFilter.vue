<template>
  <!-- Filtre de « Toutes mes photos » : une rangée de pastilles qui défile (doigt ou molette) —
       Toutes, Sans tag, puis ses tags les plus utilisés —, et « Mes tags » pour tous les gérer. -->
  <nav class="tag-filter" aria-label="Filtrer par tag">
    <div class="tag-filter__row">
      <PmChip text="Toutes" size="sm" :active="!tag && !untagged" @click="emit('change', {})" />
      <PmChip
        v-if="untaggedCount"
        size="sm"
        :active="untagged"
        :icon="mdiTagOffOutline"
        @click="emit('change', { untagged: true })"
      >
        Sans tag <span class="tag-filter__count">{{ untaggedCount.toLocaleString('fr-FR') }}</span>
      </PmChip>
      <PmChip
        v-for="item in shownTags"
        :key="item.tag"
        size="sm"
        :active="item.tag === tag"
        :icon="mdiPound"
        @click="emit('change', item.tag === tag ? {} : { tag: item.tag })"
      >
        {{ item.tag }} <span class="tag-filter__count">{{ item.count.toLocaleString('fr-FR') }}</span>
      </PmChip>
      <PmChip text="Mes tags" size="sm" :icon="mdiTagMultipleOutline" :to="tagsPage" />
    </div>
  </nav>
</template>

<script setup lang="ts">
import PmChip from '@/components/ui-kit/form/PmChip.vue'
import type { IMyPhotosFilter } from '@/services/photosService'
import type { ITagCount } from '@/services/photoTagsService'
import { mdiPound, mdiTagMultipleOutline, mdiTagOffOutline } from '@mdi/js'
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

const props = defineProps<{
  tags: ITagCount[]
  untaggedCount: number
  tag?: string
  untagged?: boolean
  tagsPage: RouteLocationRaw
}>()
const emit = defineEmits<{ change: [filter: IMyPhotosFilter] }>()

const MAX_SHOWN = 20

// Les plus utilisés ; le tag choisi (depuis « Mes tags ») toujours en tête s'il n'en fait pas partie.
const shownTags = computed(() => {
  const top = props.tags.slice(0, MAX_SHOWN)
  if (!props.tag || top.some((t) => t.tag === props.tag)) return top
  const selected = props.tags.find((t) => t.tag === props.tag) ?? { tag: props.tag, count: 0 }
  return [selected, ...top]
})
</script>

<style scoped>
.tag-filter {
  margin: 4px 0 8px;
}

/* Rangée qui défile horizontalement, sans barre visible (le geste suffit, comme une galerie). */
.tag-filter__row {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding: 4px 2px;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}

.tag-filter__row::-webkit-scrollbar {
  display: none;
}

.tag-filter__count {
  font-weight: 500;
  opacity: var(--pm-alpha-75);
  font-variant-numeric: tabular-nums;
}
</style>
