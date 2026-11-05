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
      <div v-if="subtitle" class="nav-sheet__subtitle">{{ subtitle }}</div>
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
            'nav-sheet__tile--compact': item.compact,
            'nav-sheet__tile--photo': hasPhoto(item),
            'nav-sheet__tile--accent': !!item.accent && !hasPhoto(item)
          }"
          :style="{ animationDelay: `${80 + index * 45}ms`, '--accent': item.accent, '--icon-delay': `${260 + index * 45}ms` }"
          @click="onSelect(item)"
        >
          <!-- Fond photo (une photo qui avance doucement, ou une mosaïque) et voile sombre. -->
          <span v-if="hasPhoto(item)" class="nav-sheet__bg" aria-hidden="true">
            <span v-if="item.images && item.images.length >= 2" class="nav-sheet__mosaic" :class="`nav-sheet__mosaic--${Math.min(item.images.length, 4)}`">
              <img v-for="src in item.images.slice(0, 4)" :key="src" :src="src" alt="" />
            </span>
            <img v-else :src="item.image ?? item.images?.[0]" alt="" class="nav-sheet__bg-img" />
          </span>
          <span v-if="item.avatar" class="nav-sheet__avatar">
            <img :src="item.avatar" alt="" />
          </span>
          <span v-else class="nav-sheet__icon">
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
import '@fontsource-variable/fraunces'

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
  // Fond photo (texte en blanc sur voile sombre) : une photo, ou une mosaïque (2 à 4 photos).
  image?: string
  images?: string[]
  // Avatar rond à la place de l'icône (tuile « Mon profil »).
  avatar?: string
  // Couleur propre à l'entrée (fond pastel et pastille d'icône), tuiles sans photo.
  accent?: string
}

// `tileLayout` : 'vertical' (icône au-dessus du libellé, panneau "Mon profil") ou 'horizontal'
// (icône à gauche, toutes les tuiles de la même hauteur que les tuiles larges — panneau Explorer).
withDefaults(
  defineProps<{
    modelValue: boolean
    title: string
    // Petite phrase sous le titre (« Bonjour Julie »…).
    subtitle?: string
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

const hasPhoto = (item: INavMenuSheetItem) => !!item.image || !!item.images?.length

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
/* Léger dégradé vert en haut du panneau. */
.nav-sheet {
  border-radius: var(--pm-radius-xl) var(--pm-radius-xl) 0 0 !important;
  padding: 10px 16px calc(20px + env(safe-area-inset-bottom));
  background:
    radial-gradient(120% 70% at 50% -20%, rgba(var(--v-theme-primary), var(--pm-alpha-12)), transparent 60%),
    rgb(var(--v-theme-surface)) !important;
}

.nav-sheet__handle {
  width: 40px;
  height: 4px;
  margin: 0 auto 12px;
  border-radius: 2px;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-18));
}

.nav-sheet__title {
  margin-bottom: 16px;
  text-align: center;
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: var(--pm-text-2xl);
  font-weight: 700;
  letter-spacing: -0.01em;
}

.nav-sheet__title:has(+ .nav-sheet__subtitle) {
  margin-bottom: 2px;
}

.nav-sheet__subtitle {
  margin-bottom: 16px;
  text-align: center;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.nav-sheet__grid {
  display: grid;
  gap: 10px;
}

.nav-sheet__tile {
  position: relative;
  overflow: hidden;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 104px;
  padding: 14px 8px;
  border: 1.5px solid transparent;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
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

/* Appui : la tuile s'enfonce. */
.nav-sheet__tile:active {
  transform: scale(0.95);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

/* Page actuellement affichée : contour net (anneau), aussi sur les tuiles photo. */
.nav-sheet__tile--active {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  box-shadow: var(--pm-ring-focus);
}

/* Couleur propre (tuiles sans photo) : fond pastel et pastille de cette couleur. */
.nav-sheet__tile--accent {
  background: color-mix(in srgb, var(--accent) 11%, rgb(var(--v-theme-surface)));
}

.nav-sheet__tile--accent:active {
  background: color-mix(in srgb, var(--accent) 18%, rgb(var(--v-theme-surface)));
}

.nav-sheet__tile--accent .nav-sheet__icon {
  background: var(--accent);
  box-shadow: var(--pm-shadow-primary);
}

.nav-sheet__tile--accent.nav-sheet__tile--active {
  border-color: var(--accent);
  box-shadow: var(--pm-ring-focus);
}

/* ---------- Tuile photo ---------- */
.nav-sheet__tile--photo {
  min-height: 124px;
  color: rgb(var(--v-theme-pmWhite));
  background: rgb(var(--v-theme-pmForestDeep));
}

.nav-sheet__tile--photo:active {
  background: rgb(var(--v-theme-pmForestDeep));
}

.nav-sheet__bg {
  position: absolute;
  inset: 0;
  z-index: -1;
}

/* Voile : plus sombre en bas (texte), et à gauche pour les tuiles larges. */
.nav-sheet__bg::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(0deg, rgba(var(--v-theme-pmBlack), var(--pm-alpha-90)) 0%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)) 55%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)) 100%);
}

.nav-sheet__tile--wide .nav-sheet__bg::after {
  background: linear-gradient(90deg, rgba(var(--v-theme-pmBlack), var(--pm-alpha-90)) 0%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-60)) 55%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)) 100%);
}

/* La photo avance doucement à l'ouverture. */
.nav-sheet__bg-img,
.nav-sheet__mosaic {
  width: 100%;
  height: 100%;
  object-fit: cover;
  animation: nav-photo-zoom 7s ease-out both;
}

.nav-sheet__mosaic {
  display: grid;
  gap: 2px;
  grid-template-columns: 1fr 1fr;
}

.nav-sheet__mosaic img {
  width: 100%;
  height: 100%;
  min-height: 0;
  object-fit: cover;
}

.nav-sheet__mosaic--2 {
  grid-template-rows: 1fr;
}

.nav-sheet__mosaic--3 img:first-child {
  grid-row: span 2;
}

.nav-sheet__mosaic--4 {
  grid-template-rows: 1fr 1fr;
}

/* Tuile photo : icône en primary sur pastille blanche ; titre en blanc. */
.nav-sheet__tile--photo .nav-sheet__icon {
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  color: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-shadow-strong);
}

/* Tuile photo verticale (panneau Photos) : pastille en haut, libellé en bas. */
.nav-sheet__tile--photo:not(.nav-sheet__tile--wide) {
  justify-content: space-between;
  padding: 12px 8px 10px;
}

.nav-sheet__tile--photo .nav-sheet__label {
  font-weight: 800;
  text-shadow: 0 1px 8px rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
}



.nav-sheet__tile--photo .nav-sheet__description {
  color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
}

.nav-sheet__tile--photo.nav-sheet__tile--active {
  border-color: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-ring-focus);
}

/* Avatar (tuile « Mon profil »). */
.nav-sheet__avatar {
  flex-shrink: 0;
  width: 52px;
  height: 52px;
  overflow: hidden;
  border: 2px solid rgb(var(--v-theme-pmWhite));
  border-radius: 50%;
  box-shadow: var(--pm-shadow-strong);
  animation: nav-icon-pop 0.5s cubic-bezier(0.34, 1.6, 0.64, 1) var(--icon-delay, 260ms) backwards;
}

.nav-sheet__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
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
  color: rgb(var(--v-theme-pmWhite));
  background: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-shadow-primary);
  /* Petit rebond de l'icône juste après l'arrivée de sa tuile. */
  animation: nav-icon-pop 0.5s cubic-bezier(0.34, 1.6, 0.64, 1) var(--icon-delay, 260ms) backwards;
}

.nav-sheet__text {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 0;
}

.nav-sheet__label {
  font-size: var(--pm-text-sm);
  font-weight: 600;
  line-height: 1.25;
  text-align: center;
}

/* Tuile large, et toutes les tuiles en disposition horizontale : contenu à l'horizontale, même
   hauteur fixe (80px, 96px avec une photo) pour que la grille soit parfaitement régulière. */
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

.nav-sheet__tile--wide.nav-sheet__tile--photo {
  height: 96px;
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
  font-size: var(--pm-text-md);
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
  font-size: var(--pm-text-xs);
  line-height: 1.3;
  text-align: left;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

/* Mode sombre : le vert primaire (rgb(var(--v-theme-pmForest))) à 6 % disparaissait presque sur le fond sombre du
   panneau. Tuiles éclaircies (blanc translucide) avec un léger contour, et page active soulignée
   par le vert clair du thème sombre (green500), bien plus lisible que le primaire foncé. */
.v-theme--darkTheme .nav-sheet__tile {
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-8));
  border-color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-8));
}

.v-theme--darkTheme .nav-sheet__tile:active {
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
}

.v-theme--darkTheme .nav-sheet__tile--active {
  border-color: rgb(var(--v-theme-green500));
  background: rgba(var(--v-theme-green500), var(--pm-alpha-12));
}

.v-theme--darkTheme .nav-sheet__icon {
  box-shadow: var(--pm-shadow-strong);
}

/* Les tuiles photo gardent leur fond en mode sombre ; les tuiles colorées, leur teinte. */
.v-theme--darkTheme .nav-sheet__tile--photo {
  background: rgb(var(--v-theme-pmForestDeep));
  border-color: transparent;
}

.v-theme--darkTheme .nav-sheet__tile--accent {
  background: color-mix(in srgb, var(--accent) 22%, rgb(var(--v-theme-surface)));
}

@keyframes nav-photo-zoom {
  from {
    transform: scale(1.12);
  }
  to {
    transform: scale(1);
  }
}

@keyframes nav-icon-pop {
  from {
    transform: scale(0.4);
  }
  to {
    transform: scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .nav-sheet__bg-img,
  .nav-sheet__mosaic,
  .nav-sheet__icon,
  .nav-sheet__avatar {
    animation: none;
  }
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
