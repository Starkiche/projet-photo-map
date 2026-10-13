<template>
  <v-menu location="bottom start" :close-on-content-click="true">
    <template #activator="{ props: menuProps }">
      <slot name="activator" :props="menuProps" />
    </template>
    <v-card rounded="lg" class="pa-3">
      <div class="fin-small text-medium-emphasis mb-2">Couleur</div>
      <div class="swatches">
        <button
          v-for="(color, index) in palette"
          :key="color"
          type="button"
          class="swatch"
          :class="{ 'swatch--active': index === colorIndex }"
          :style="{ background: color }"
          :title="`Couleur ${index + 1}`"
          @click="emit('select', index)"
        >
          <v-icon v-if="index === colorIndex" :icon="mdiCheck" size="16" color="white" />
        </button>
      </div>
    </v-card>
  </v-menu>
</template>

<script setup lang="ts">
import { useThemeStore } from '@/stores/themeStore'
import { mdiCheck } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { FINANCE_PALETTE_SIZE, sectionColor } from '../helpers/financePalette'

// Choix restreint aux 8 teintes de la palette validée (lisibles, distinctes y compris pour les
// daltoniens) plutôt qu'une couleur libre.
defineProps<{ colorIndex: number }>()
const emit = defineEmits<{ select: [colorIndex: number] }>()

const { isDarkMode } = storeToRefs(useThemeStore())

const palette = computed(() =>
  Array.from({ length: FINANCE_PALETTE_SIZE }, (_, index) => sectionColor(index, isDarkMode.value))
)
</script>

<style scoped>
.swatches {
  display: grid;
  grid-template-columns: repeat(4, 32px);
  gap: 8px;
}

.swatch {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.12s ease;
}

.swatch:hover {
  transform: scale(1.12);
}

.swatch--active {
  box-shadow:
    0 0 0 2px rgb(var(--v-theme-surface)),
    0 0 0 4px rgb(var(--v-theme-on-surface));
}
</style>
