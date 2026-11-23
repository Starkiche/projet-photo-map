<template>
  <!-- Fond du fil d'actualité : un ciel léger qui suit l'heure (aube, journée, coucher, nuit), en
       haut de l'écran, avec par-dessus de fines courbes de niveau façon carte topographique.
       Posé en absolu sur toute la page (ExplorePage.vue, `isolation: isolate`, z-index négatif) ;
       le calque intérieur est collant (sticky) : il reste fixe à l'écran pendant que le fil
       défile dans #main, sans déborder sur le pied de page. -->
  <div class="feed-bg" aria-hidden="true">
    <div ref="stickyEl" class="feed-bg__sticky" :class="`feed-bg__sticky--${period}`">
      <div class="feed-bg__topo" :style="topoUrl ? { backgroundImage: `url(${topoUrl})` } : undefined" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { paletteRgba } from '@/assets/styles/palette'
import { useThemeStore } from '@/stores/themeStore'
import { storeToRefs } from 'pinia'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

type IPeriod = 'dawn' | 'day' | 'dusk' | 'night'

const { isDarkMode } = storeToRefs(useThemeStore())

// ─── Ciel : période de la journée (heure locale), relue toutes les 10 minutes ───
const periodOf = (hour: number): IPeriod => (hour >= 5 && hour < 8 ? 'dawn' : hour >= 8 && hour < 18 ? 'day' : hour >= 18 && hour < 21 ? 'dusk' : 'night')
const period = ref<IPeriod>(periodOf(new Date().getHours()))
const periodTimer = setInterval(() => (period.value = periodOf(new Date().getHours())), 10 * 60 * 1000)

// ─── Courbes de niveau : relief imaginaire (somme de collines), tracé en « marching squares » ───
const stickyEl = ref<HTMLElement | null>(null)
const topoUrl = ref('')

// Collines tirées une fois pour toutes (graine fixe) : le dessin ne change pas d'une visite à l'autre.
const HILLS = (() => {
  let seed = 7
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280
  return Array.from({ length: 9 }, () => ({ x: rnd(), y: rnd(), a: 0.5 + rnd(), s: 0.12 + rnd() * 0.22 }))
})()
const LEVELS = 22
const STEP = 6

// Segments à tracer pour chaque cas des « marching squares » (coins au-dessus du niveau).
type IPoint = [number, number]
const segmentsFor = (index: number, t: IPoint, r: IPoint, b: IPoint, l: IPoint): IPoint[] =>
  (
    ({
      1: [l, b], 2: [b, r], 3: [l, r], 4: [t, r], 5: [l, t, b, r], 6: [t, b], 7: [l, t],
      8: [l, t], 9: [t, b], 10: [t, r, l, b], 11: [t, r], 12: [l, r], 13: [b, r], 14: [l, b]
    }) as Record<number, IPoint[]>
  )[index] ?? []

const drawTopo = () => {
  const el = stickyEl.value
  if (!el) return
  const w = el.clientWidth
  const h = el.clientHeight
  if (!w || !h) return
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * ratio)
  canvas.height = Math.round(h * ratio)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.scale(ratio, ratio)

  // Collines à l'échelle du plus grand côté : même allure sur téléphone et sur PC.
  const size = Math.max(w, h)
  const height = (x: number, y: number) =>
    HILLS.reduce((sum, k) => sum + k.a * Math.exp(-((x - k.x * w) ** 2 + (y - k.y * h) ** 2) / (k.s * size) ** 2), 0) +
    0.06 * Math.sin(x / 47) * Math.cos(y / 61)
  const cols = Math.ceil(w / STEP) + 1
  const rows = Math.ceil(h / STEP) + 1
  const grid: number[][] = []
  for (let j = 0; j < rows; j++) {
    const row: number[] = []
    for (let i = 0; i < cols; i++) row.push(height(i * STEP, j * STEP))
    grid.push(row)
  }

  ctx.lineWidth = 1
  for (let level = 1; level <= LEVELS; level++) {
    const value = level * 0.075
    // Une courbe sur cinq un peu plus marquée, comme les courbes maîtresses d'une carte.
    const strong = level % 5 === 0
    ctx.strokeStyle = isDarkMode.value ? paletteRgba('pmLeaf', strong ? 0.12 : 0.08) : paletteRgba('pmForest', strong ? 0.18 : 0.08)
    ctx.beginPath()
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < cols - 1; i++) {
        const a = grid[j]![i]!
        const b = grid[j]![i + 1]!
        const c = grid[j + 1]![i + 1]!
        const d = grid[j + 1]![i]!
        const index = (a > value ? 8 : 0) | (b > value ? 4 : 0) | (c > value ? 2 : 0) | (d > value ? 1 : 0)
        if (index === 0 || index === 15) continue
        const x = i * STEP
        const y = j * STEP
        const f = (p: number, q: number) => (value - p) / (q - p)
        const segments = segmentsFor(index, [x + STEP * f(a, b), y], [x + STEP, y + STEP * f(b, c)], [x + STEP * f(d, c), y + STEP], [x, y + STEP * f(a, d)])
        for (let s = 0; s < segments.length; s += 2) {
          ctx.moveTo(segments[s]![0], segments[s]![1])
          ctx.lineTo(segments[s + 1]![0], segments[s + 1]![1])
        }
      }
    }
    ctx.stroke()
  }
  topoUrl.value = canvas.toDataURL('image/png')
}

// Redessin à la taille de l'écran (après un redimensionnement, une fois stabilisé) et au
// changement de thème (couleur des lignes).
let resizeTimer: ReturnType<typeof setTimeout> | null = null
let lastSize = ''
const resizeObserver = new ResizeObserver(() => {
  const el = stickyEl.value
  const sizeKey = el ? `${el.clientWidth}x${el.clientHeight}` : ''
  if (sizeKey === lastSize) return
  lastSize = sizeKey
  if (resizeTimer) clearTimeout(resizeTimer)
  resizeTimer = setTimeout(drawTopo, 150)
})
watch(isDarkMode, drawTopo)

onMounted(() => {
  if (stickyEl.value) resizeObserver.observe(stickyEl.value)
})
onBeforeUnmount(() => {
  resizeObserver.disconnect()
  if (resizeTimer) clearTimeout(resizeTimer)
  clearInterval(periodTimer)
})
</script>

<style scoped>
.feed-bg {
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
}

.feed-bg__sticky {
  position: sticky;
  top: 0;
  width: 100%;
  height: 100dvh;
  max-height: 100%;
  overflow: hidden;
}

.feed-bg__topo {
  position: absolute;
  inset: 0;
  background-position: center;
  background-size: cover;
}

/* Ciel : teinte en haut de l'écran, fondue vers le fond de l'appli avant le milieu — le bas du
   fil reste neutre. Mode clair : toujours clair (la nuit, un bleu pâle), le texte posé sur le fond
   reste lisible ; mode sombre : teintes profondes. */
.feed-bg__sticky--dawn {
  background: linear-gradient(
    180deg,
    rgba(var(--v-theme-pmRose), var(--pm-alpha-35)) 0%,
    rgba(var(--v-theme-pmCream), var(--pm-alpha-35)) 28%,
    transparent 62%
  );
}

.feed-bg__sticky--day {
  background: linear-gradient(
    180deg,
    rgba(var(--v-theme-pmWater), var(--pm-alpha-50)) 0%,
    rgba(var(--v-theme-pmWater), var(--pm-alpha-18)) 30%,
    transparent 62%
  );
}

.feed-bg__sticky--dusk {
  background: linear-gradient(
    180deg,
    rgba(var(--v-theme-pmOrange), var(--pm-alpha-25)) 0%,
    rgba(var(--v-theme-pmRose), var(--pm-alpha-25)) 22%,
    rgba(var(--v-theme-pmLavender), var(--pm-alpha-18)) 40%,
    transparent 62%
  );
}

.feed-bg__sticky--night {
  background: linear-gradient(
    180deg,
    rgba(var(--v-theme-pmIndigo), var(--pm-alpha-18)) 0%,
    rgba(var(--v-theme-pmLavender), var(--pm-alpha-18)) 30%,
    transparent 62%
  );
}

.v-theme--darkTheme .feed-bg__sticky--dawn {
  background: linear-gradient(
    180deg,
    rgba(var(--v-theme-pmPlum), var(--pm-alpha-35)) 0%,
    rgba(var(--v-theme-pmRust), var(--pm-alpha-12)) 30%,
    transparent 62%
  );
}

.v-theme--darkTheme .feed-bg__sticky--day {
  background: linear-gradient(
    180deg,
    rgba(var(--v-theme-pmNavy), var(--pm-alpha-50)) 0%,
    rgba(var(--v-theme-pmBlue), var(--pm-alpha-12)) 32%,
    transparent 62%
  );
}

.v-theme--darkTheme .feed-bg__sticky--dusk {
  background: linear-gradient(
    180deg,
    rgba(var(--v-theme-pmWine), var(--pm-alpha-50)) 0%,
    rgba(var(--v-theme-pmPlum), var(--pm-alpha-25)) 28%,
    transparent 62%
  );
}

.v-theme--darkTheme .feed-bg__sticky--night {
  background: linear-gradient(
    180deg,
    rgba(var(--v-theme-pmNight), var(--pm-alpha-90)) 0%,
    rgba(var(--v-theme-pmNavy), var(--pm-alpha-25)) 32%,
    transparent 62%
  );
}
</style>
