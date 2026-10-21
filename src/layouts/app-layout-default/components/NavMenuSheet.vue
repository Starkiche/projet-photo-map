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
      <div
        v-if="modelValue"
        class="nav-sheet__grid"
        :class="{ 'nav-sheet__grid--horizontal': tileLayout === 'horizontal' }"
        :style="{ gridTemplateColumns: `repeat(${columns}, 1fr)` }"
      >
        <button
          v-for="(item, index) in items"
          :key="item.value"
          type="button"
          class="nav-sheet__tile"
          :class="{
            'nav-sheet__tile--active': item.active,
            'nav-sheet__tile--wide': item.wide,
            'nav-sheet__tile--compact': item.compact
          }"
          :style="{ animationDelay: `${80 + index * 45}ms` }"
          @click="onSelect(item)"
        >
          <span class="nav-sheet__icon">
            <v-icon :icon="item.icon" :size="item.compact ? 16 : 24" />
          </span>
          <span class="nav-sheet__text">
            <span class="nav-sheet__label">{{ item.label }}</span>
            <span v-if="item.wide && item.description" class="nav-sheet__description">{{ item.description }}</span>
          </span>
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
  // Tuile pleine largeur (icône à gauche, libellé + `description` à droite) pour mettre en avant
  // une entrée principale — ex : le Fil d'actualité dans le panneau Explorer.
  wide?: boolean
  description?: string
  // Tuile secondaire : même largeur, moins haute (ex : Statistiques / Aide du panneau "Mon profil").
  compact?: boolean
}

// `tileLayout` : 'vertical' (icône au-dessus du libellé, panneau "Mon profil") ou 'horizontal'
// (icône à gauche, toutes les tuiles de la même hauteur que les tuiles larges — panneau Explorer).
withDefaults(
  defineProps<{
    modelValue: boolean
    title: string
    items: INavMenuSheetItem[]
    columns?: number
    tileLayout?: 'vertical' | 'horizontal'
  }>(),
  { columns: 2, tileLayout: 'vertical' }
)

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
  /* Jamais compressée par le libellé dans une tuile horizontale (sinon le rond s'écrase). */
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  color: #fff;
  background: rgb(var(--v-theme-primary));
  box-shadow: 0 4px 12px rgba(var(--v-theme-primary), 0.35);
}

.nav-sheet__text {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 0;
}

.nav-sheet__label {
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1.25;
  text-align: center;
}

/* Tuile large, et toutes les tuiles en disposition horizontale : contenu à l'horizontale, même
   hauteur fixe (80px) pour que la grille soit parfaitement régulière. */
.nav-sheet__tile--wide,
.nav-sheet__grid--horizontal .nav-sheet__tile {
  flex-direction: row;
  justify-content: flex-start;
  gap: 12px;
  height: 80px;
  min-height: 0;
  padding: 0 14px;
}

.nav-sheet__tile--wide {
  grid-column: 1 / -1;
  gap: 14px;
  padding: 0 16px;
}

/* Petites tuiles horizontales : marges réduites pour laisser au libellé la largeur d'une ligne
   comme « Adresses de la » (cf. espaces insécables dans AppNavMobile.vue). */
.nav-sheet__grid--horizontal .nav-sheet__tile:not(.nav-sheet__tile--wide) {
  gap: 10px;
  padding: 0 10px;
}

.nav-sheet__tile--wide .nav-sheet__text,
.nav-sheet__grid--horizontal .nav-sheet__text {
  align-items: flex-start;
}

.nav-sheet__tile--wide .nav-sheet__label,
.nav-sheet__grid--horizontal .nav-sheet__label {
  text-align: left;
}

.nav-sheet__tile--wide .nav-sheet__label {
  font-size: 0.9375rem;
}

/* Pastille d'icône un peu plus petite à l'horizontale, pour laisser la place au libellé. */
.nav-sheet__grid--horizontal .nav-sheet__tile:not(.nav-sheet__tile--wide) .nav-sheet__icon {
  width: 36px;
  height: 36px;
}

/* Tuile compacte : moins haute, pastille d'icône réduite d'autant. */
.nav-sheet__grid .nav-sheet__tile--compact {
  height: 52px;
  min-height: 0;
}

.nav-sheet__grid .nav-sheet__tile--compact .nav-sheet__icon {
  width: 28px;
  height: 28px;
  box-shadow: none;
}

.nav-sheet__description {
  font-size: 0.75rem;
  line-height: 1.3;
  text-align: left;
  color: rgba(var(--v-theme-on-surface), 0.6);
}

/* Mode sombre : le vert primaire (#44593a) à 6 % disparaissait presque sur le fond sombre du
   panneau. Tuiles éclaircies (blanc translucide) avec un léger contour, et page active soulignée
   par le vert clair du thème sombre (green500), bien plus lisible que le primaire foncé. */
.v-theme--darkTheme .nav-sheet__tile {
  background: rgba(255, 255, 255, 0.09);
  border-color: rgba(255, 255, 255, 0.07);
}

.v-theme--darkTheme .nav-sheet__tile:active {
  background: rgba(255, 255, 255, 0.15);
}

.v-theme--darkTheme .nav-sheet__tile--active {
  border-color: rgb(var(--v-theme-green500));
  background: rgba(var(--v-theme-green500), 0.14);
}

.v-theme--darkTheme .nav-sheet__icon {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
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
