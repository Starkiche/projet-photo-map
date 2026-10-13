<template>
  <!-- Panneau de navigation mobile (menus "Profil" et "Explorer" du bottom nav, cf. AppNavMobile.vue) :
       monte du bas avec un léger rebond (transition nav-sheet-bounce, style global plus bas), tuiles
       en grille qui apparaissent en cascade. Se ferme au tap à côté, au glissé vers le bas ou après
       un choix. -->
  <v-bottom-sheet
    :model-value="modelValue"
    max-width="500"
    transition="nav-sheet-bounce"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card class="nav-sheet" @touchstart.passive="onTouchStart" @touchend.passive="onTouchEnd">
      <div class="nav-sheet__handle" />
      <div class="nav-sheet__title">{{ title }}</div>
      <div v-if="modelValue" class="nav-sheet__grid" :style="{ gridTemplateColumns: `repeat(${columns}, 1fr)` }">
        <button
          v-for="(item, index) in items"
          :key="item.value"
          type="button"
          class="nav-sheet__tile"
          :class="{ 'nav-sheet__tile--active': item.active }"
          :style="{ animationDelay: `${80 + index * 45}ms` }"
          @click="onSelect(item)"
        >
          <span class="nav-sheet__icon">
            <v-icon :icon="item.icon" size="24" />
          </span>
          <span class="nav-sheet__label">{{ item.label }}</span>
        </button>
      </div>
    </v-card>
  </v-bottom-sheet>
</template>

<script setup lang="ts">
export interface INavMenuSheetItem {
  value: string
  label: string
  icon: string
  active?: boolean
}

withDefaults(defineProps<{ modelValue: boolean; title: string; items: INavMenuSheetItem[]; columns?: number }>(), {
  columns: 2
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  select: [item: INavMenuSheetItem]
}>()

const onSelect = (item: INavMenuSheetItem) => {
  emit('select', item)
  emit('update:modelValue', false)
}

// Glissé vers le bas (> 60px, plus vertical qu'horizontal) : ferme le panneau.
let touchStartX = 0
let touchStartY = 0
const onTouchStart = (e: TouchEvent) => {
  touchStartX = e.changedTouches[0]!.clientX
  touchStartY = e.changedTouches[0]!.clientY
}
const onTouchEnd = (e: TouchEvent) => {
  const dx = e.changedTouches[0]!.clientX - touchStartX
  const dy = e.changedTouches[0]!.clientY - touchStartY
  if (dy > 60 && dy > Math.abs(dx)) emit('update:modelValue', false)
}
</script>

<style scoped>
.nav-sheet {
  border-radius: 24px 24px 0 0 !important;
  padding: 10px 16px calc(20px + env(safe-area-inset-bottom));
}

.nav-sheet__handle {
  width: 40px;
  height: 4px;
  margin: 0 auto 12px;
  border-radius: 2px;
  background: rgba(var(--v-theme-on-surface), 0.2);
}

.nav-sheet__title {
  margin-bottom: 16px;
  text-align: center;
  font-size: 1.125rem;
  font-weight: 700;
}

.nav-sheet__grid {
  display: grid;
  gap: 10px;
}

.nav-sheet__tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 104px;
  padding: 14px 8px;
  border: 1.5px solid transparent;
  border-radius: 18px;
  background: rgba(var(--v-theme-primary), 0.06);
  color: rgb(var(--v-theme-on-surface));
  outline: none;
  -webkit-tap-highlight-color: transparent;
  transition:
    transform 0.15s ease,
    background 0.15s ease;
  /* `backwards` et pas `both` : une fois l'animation finie, elle ne doit plus imposer son transform,
     sinon l'effet d'appui (:active, scale) serait écrasé. */
  animation: nav-tile-in 0.35s cubic-bezier(0.34, 1.4, 0.64, 1) backwards;
}

.nav-sheet__tile:active {
  transform: scale(0.95);
  background: rgba(var(--v-theme-primary), 0.12);
}

/* Page actuellement affichée. */
.nav-sheet__tile--active {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.1);
}

.nav-sheet__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  color: #fff;
  background: rgb(var(--v-theme-primary));
  box-shadow: 0 4px 12px rgba(var(--v-theme-primary), 0.35);
}

.nav-sheet__label {
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1.25;
  text-align: center;
}

@keyframes nav-tile-in {
  from {
    opacity: 0;
    transform: translateY(16px) scale(0.92);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
</style>

<style>
/* Transition du panneau lui-même (appliquée par Vuetify au contenu de l'overlay, hors de la portée
   des styles scoped) : montée avec un léger dépassement, descente plus sèche. */
.nav-sheet-bounce-enter-active {
  transition: transform 0.45s cubic-bezier(0.34, 1.3, 0.64, 1);
}

.nav-sheet-bounce-leave-active {
  transition:
    transform 0.2s ease-in,
    opacity 0.2s ease-in;
}

.nav-sheet-bounce-enter-from,
.nav-sheet-bounce-leave-to {
  transform: translateY(100%);
}

.nav-sheet-bounce-leave-to {
  opacity: 0;
}
</style>
