<template>
  <v-list density="compact" min-width="200">
    <v-list-item
      v-for="section in sections"
      :key="section.id"
      :title="section.name"
      @click="emit('select', section.id)"
    >
      <template #prepend>
        <span class="section-dot mr-3" :style="{ background: sectionColor(section.colorIndex, isDarkMode) }" />
      </template>
    </v-list-item>
    <v-divider v-if="sections.length" class="my-1" />
    <v-list-item title="Non classé" :prepend-icon="mdiTagOffOutline" @click="emit('select', null)" />
  </v-list>
</template>

<script setup lang="ts">
import { useThemeStore } from '@/stores/themeStore'
import { mdiTagOffOutline } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { sectionColor } from '../helpers/financePalette'
import type { IFinanceSection } from '../interfaces/IFinance'

defineProps<{ sections: IFinanceSection[] }>()
const emit = defineEmits<{ select: [sectionId: number | null] }>()

const { isDarkMode } = storeToRefs(useThemeStore())
</script>

<style scoped>
.section-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
}
</style>
