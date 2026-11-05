<template>
  <div
    ref="rootRef"
    class="stat-card"
    :class="[`stat-card--${tone}`, { 'stat-card--compact': compact, 'stat-card--with-visual': !!$slots.visual }]"
  >
    <div class="stat-card__text">
      <div class="d-flex align-center ga-3 mb-2">
        <div class="stat-card__icon">
          <v-icon :icon="icon" :size="compact ? 18 : 22" color="white" />
        </div>
        <BaseTypography
          :text="title"
          :variant="compact ? ITypographyVariant.h4 : ITypographyVariant.h2"
          class="font-weight-bold stat-card__title"
        />
      </div>
      <BaseTypography :text="subtitle" :variant="ITypographyVariant.body1" class="stat-card__subtitle" />
      <BaseTypography
        v-if="details"
        :text="details"
        :variant="ITypographyVariant.body1"
        class="stat-card__subtitle d-block mt-3"
      />
    </div>

    <!-- Illustration animée (remplace les pastilles) : `active` passe à true quand la carte est
         visible à l'écran, pour ne lancer l'animation qu'au moment où on la regarde. -->
    <div v-if="$slots.visual" class="stat-card__visual">
      <slot name="visual" :active="inView" />
    </div>

    <div v-else-if="pills.length" class="stat-card__pills">
      <div
        v-for="(pill, i) in pills"
        :key="pill.label"
        class="stat-card__pill"
        :class="{ 'stat-card__pill--highlight': cycling ? i === cycleIndex : pill.highlight }"
      >
        <v-icon :icon="pill.icon" size="16" />
        <span>{{ pill.label }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    icon: string
    title: string
    subtitle: string
    // Second paragraphe facultatif, sous le texte principal.
    details?: string
    pills?: { label: string; icon: string; highlight?: boolean }[]
    tone?: 'green' | 'blue' | 'red' | 'navy'
    // Version réduite (padding/titre plus petits, pas de colonne de pastilles) pour deux cartes
    // côte à côte sur une même ligne plutôt qu'une carte pleine largeur.
    compact?: boolean
    // La pastille mise en avant passe de l'une à l'autre, dans l'ordre, tant que la carte est à
    // l'écran (`highlight` est alors ignoré, sauf si le système demande moins d'animations).
    cyclePills?: boolean
  }>(),
  { tone: 'green', pills: () => [], compact: false, cyclePills: false }
)

const rootRef = ref<HTMLElement | null>(null)
const inView = ref(false)
let observer: IntersectionObserver | null = null

// Pas de `unobserve` après la première apparition : les animations en boucle se mettent en pause
// quand la carte sort de l'écran.
onMounted(() => {
  if (!rootRef.value) return
  observer = new IntersectionObserver(([entry]) => (inView.value = !!entry?.isIntersecting), { threshold: 0.35 })
  observer.observe(rootRef.value)
})

const PILL_STEP_MS = 2200
const cycling = props.cyclePills && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
const cycleIndex = ref(0)
let pillTimer: ReturnType<typeof setInterval> | null = null

watch(inView, (visible) => {
  if (!cycling) return
  if (visible && !pillTimer) {
    pillTimer = setInterval(() => (cycleIndex.value = (cycleIndex.value + 1) % props.pills.length), PILL_STEP_MS)
  } else if (!visible && pillTimer) {
    clearInterval(pillTimer)
    pillTimer = null
  }
})

onBeforeUnmount(() => {
  observer?.disconnect()
  if (pillTimer) clearInterval(pillTimer)
})
</script>

<style scoped>
.stat-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 32px;
  padding: 48px 56px;
  border-radius: var(--pm-radius-xl);
  background: linear-gradient(135deg, rgb(var(--v-theme-pmForest)) 0%, rgb(var(--v-theme-pmForestDeep)) 100%);
  box-shadow: var(--pm-shadow-lg);
}

.stat-card__text {
  max-width: 640px;
}

.stat-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-12));
  flex-shrink: 0;
}

.stat-card__title {
  color: white !important;
}

.stat-card__subtitle {
  color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-75)) !important;
}

.stat-card__pills {
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex-shrink: 0;
}

.stat-card__pill {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-8));
  color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-75));
  font-size: var(--pm-text-md);
  font-weight: 600;
  white-space: nowrap;
  transition:
    background 0.45s,
    color 0.45s,
    transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.stat-card__pill--highlight {
  transform: scale(1.04);
}

.stat-card__pill--highlight {
  background: rgb(var(--v-theme-primary));
  color: white;
}

/* Variantes de couleur (demande explicite, pour distinguer les cartes entre elles) : même
   traitement sombre, teinte différente à chaque fois. */
.stat-card--blue {
  background: linear-gradient(135deg, rgb(var(--v-theme-pmNavy)) 0%, rgb(var(--v-theme-pmInk)) 100%);
}

.stat-card--blue .stat-card__pill--highlight {
  background: rgb(var(--v-theme-pmSky));
}

.stat-card--red {
  background: linear-gradient(135deg, rgb(var(--v-theme-pmBrick)) 0%, rgb(var(--v-theme-pmWine)) 100%);
}

.stat-card--red .stat-card__pill--highlight {
  background: rgb(var(--v-theme-pmCoral));
}

.stat-card--navy {
  background: linear-gradient(135deg, rgb(var(--v-theme-pmNavy)) 0%, rgb(var(--v-theme-pmNight)) 100%);
}

.stat-card__visual {
  flex-shrink: 0;
  width: 380px;
  max-width: 100%;
}

/* Compact avec illustration : texte au-dessus, illustration en dessous (pas la place à côté). */
.stat-card--compact.stat-card--with-visual {
  flex-direction: column;
  align-items: stretch;
}

.stat-card--compact .stat-card__visual {
  width: 100%;
  margin-top: auto;
}

/* Compact : deux cartes côte à côte (cf. `.landing-mini-row` dans LandingPage.vue) — padding et
   titre réduits, pas de colonne de pastilles (elles ne tiendraient pas à moitié largeur). */
.stat-card--compact {
  align-items: flex-start;
  padding: 28px 32px;
}

.stat-card--compact .stat-card__icon {
  width: 32px;
  height: 32px;
  border-radius: var(--pm-radius-md);
}

.stat-card--compact .stat-card__text {
  max-width: none;
}

@media (max-width: 1023px) {
  .stat-card {
    flex-direction: column;
    align-items: flex-start;
    padding: 32px 24px;
    text-align: left;
  }

  .stat-card__pills,
  .stat-card__visual {
    width: 100%;
  }
}
</style>
