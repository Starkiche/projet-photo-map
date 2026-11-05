<template>
  <div class="feature-shot" :class="{ 'feature-shot--phone': phoneFrames }">
    <div v-if="!phoneFrames" class="feature-shot__bar">
      <span class="feature-shot__dot" />
      <span class="feature-shot__dot" />
      <span class="feature-shot__dot" />
    </div>
    <div class="feature-shot__body">
      <div v-if="slides.length" ref="carouselRef" class="feature-shot__carousel" @scroll="onScroll">
        <div v-for="(src, i) in slides" :key="src" class="feature-shot__slide">
          <LandingPhoneFrame v-if="phoneFrames" :src="src" :alt="`${label} — capture ${i + 1}`" />
          <img v-else :src="src" :alt="`${label} — capture ${i + 1}`" class="feature-shot__img" />
        </div>
      </div>
      <img v-else-if="imageSrc" :src="imageSrc" :alt="label" class="feature-shot__img" />
      <div v-else class="feature-shot__placeholder">
        <v-icon :icon="icon" size="48" color="primary" />
        <BaseTypography
          :text="label"
          :variant="ITypographyVariant.caption"
          class="text-medium-emphasis mt-2 text-center"
        />
        <BaseTypography
          text="Capture d'écran à venir"
          :variant="ITypographyVariant.caption"
          class="text-medium-emphasis font-italic feature-shot__soon"
        />
      </div>

      <!-- Flèches : seul indice de navigation vraiment visible pour une souris (le scroll-snap
           tactile ne se découvre pas tout seul au clavier/souris) — masquées à chaque bout plutôt
           que désactivées, pour ne pas suggérer un cycle qui n'existe pas. -->
      <template v-if="slides.length > 1">
        <button
          v-if="activeSlide > 0"
          type="button"
          class="feature-shot__arrow feature-shot__arrow--prev"
          aria-label="Capture précédente"
          @click="goTo(activeSlide - 1)"
        >
          <v-icon :icon="mdiChevronLeft" size="20" />
        </button>
        <button
          v-if="activeSlide < slides.length - 1"
          type="button"
          class="feature-shot__arrow feature-shot__arrow--next"
          aria-label="Capture suivante"
          @click="goTo(activeSlide + 1)"
        >
          <v-icon :icon="mdiChevronRight" size="20" />
        </button>
      </template>
    </div>
    <div v-if="slides.length > 1" class="feature-shot__dots">
      <button
        v-for="(_, i) in slides"
        :key="i"
        type="button"
        class="feature-shot__dot-indicator"
        :aria-label="`Aller à la capture ${i + 1}`"
        :class="{ 'feature-shot__dot-indicator--active': i === activeSlide }"
        @click="goTo(i)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js'
import { computed, ref } from 'vue'
import { useDisplay } from 'vuetify'
import LandingPhoneFrame from './LandingPhoneFrame.vue'

const props = defineProps<{
  icon: string
  label: string
  // Legacy : une seule image statique (encore utilisé tant qu'une section n'a pas ses
  // welcomeN-*.png, ex. la carte des adresses actuelle).
  imageSrc?: string
  // Nouveau : index de section (1, 2, 3...) — pioche automatiquement toutes les images
  // `welcome{sectionIndex}-{1,2,3...}.png` du dossier PC ou SmartPhone (selon l'appareil) pour
  // en faire un carrousel. Convention de nommage définie avec l'utilisateur : un dossier par
  // capture, `welcome<n° de section>-<n° de capture>.png`.
  sectionIndex?: number
}>()

const { mobile } = useDisplay()

// `eager: true` : peu d'images (une poignée de sections de la page d'accueil), autant les avoir
// toutes en mémoire immédiatement plutôt que de gérer des imports asynchrones pour un gain
// négligeable ici. Chemins relatifs (pas l'alias `@/`) : import.meta.glob a besoin d'un chemin
// statique résolvable par Vite dès la compilation, plus fiable qu'un alias pour un glob.
const pcFiles = import.meta.glob('../../../assets/images/welcomePage/PC/*.png', {
  eager: true,
  import: 'default'
}) as Record<string, string>
const mobileFiles = import.meta.glob('../../../assets/images/welcomePage/SmartPhone/*.png', {
  eager: true,
  import: 'default'
}) as Record<string, string>

// Tri numérique sur le suffixe `-N` (pas alphabétique : "welcome1-10" doit passer après
// "welcome1-9", pas entre "welcome1-1" et "welcome1-2").
function slidesFor(files: Record<string, string>, sectionIndex: number): string[] {
  const prefix = `welcome${sectionIndex}-`
  return Object.entries(files)
    .filter(([path]) => path.split('/').pop()?.startsWith(prefix))
    .sort(([a], [b]) => {
      const numOf = (p: string) => Number(p.match(/-(\d+)\.png$/)?.[1] ?? 0)
      return numOf(a) - numOf(b)
    })
    .map(([, url]) => url)
}

const slides = computed(() => {
  if (props.sectionIndex === undefined) return []
  return slidesFor(mobile.value ? mobileFiles : pcFiles, props.sectionIndex)
})

// Captures mobiles (dossier SmartPhone) : dans un cadre de smartphone, sans la fenêtre de
// navigateur autour.
const phoneFrames = computed(() => mobile.value && slides.value.length > 0)

const carouselRef = ref<HTMLElement>()
const activeSlide = ref(0)

const onScroll = () => {
  const el = carouselRef.value
  if (!el || !el.clientWidth) return
  activeSlide.value = Math.round(el.scrollLeft / el.clientWidth)
}

const goTo = (index: number) => {
  const el = carouselRef.value
  if (!el) return
  el.scrollTo({ left: index * el.clientWidth, behavior: 'smooth' })
}
</script>

<style scoped>
.feature-shot {
  width: 100%;
  border-radius: var(--pm-radius-lg);
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-lg);
  border: 1px solid rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
}

.feature-shot--phone {
  overflow: visible;
  background: none;
  border: none;
  box-shadow: none;
}

/* Place pour l'ombre et les boutons du téléphone, coupés sinon par le carrousel. */
.feature-shot--phone .feature-shot__slide {
  padding: 12px 36px 44px;
}

.feature-shot--phone .feature-shot__dots {
  border-top: none;
}

.feature-shot__bar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 14px;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-4));
  border-bottom: 1px solid rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
}

.feature-shot__dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-18));
}

.feature-shot__body {
  position: relative;
  display: flex;
}

.feature-shot__arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: none;
  cursor: pointer;
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  box-shadow: var(--pm-shadow-md);
  color: rgb(var(--v-theme-black900));
  transition:
    background 0.15s ease,
    transform 0.15s ease;
}

.feature-shot__arrow:hover {
  background: white;
}

.feature-shot__arrow--prev {
  left: 12px;
}

.feature-shot__arrow--next {
  right: 12px;
}

.feature-shot__carousel {
  display: flex;
  width: 100%;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}

.feature-shot__carousel::-webkit-scrollbar {
  display: none;
}

/* Les captures n'ont pas toutes la même taille : chaque image est centrée dans sa diapositive,
   dans sa proportion d'origine (réduite si besoin, jamais agrandie). Avant, l'image prenait toute
   la largeur ET la hauteur de la plus haute diapositive (étirement du flex) : elle était
   déformée. */
.feature-shot__slide {
  flex: 0 0 100%;
  scroll-snap-align: start;
  display: flex;
  align-items: center;
  justify-content: center;
}

.feature-shot__img {
  display: block;
  max-width: 100%;
  width: auto;
  height: auto;
}

.feature-shot__placeholder {
  flex: 1;
  aspect-ratio: 16 / 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: linear-gradient(160deg, rgba(var(--v-theme-primary), var(--pm-alpha-12)), rgba(var(--v-theme-primary), var(--pm-alpha-4)));
}

.feature-shot__soon {
  font-size: var(--pm-text-2xs);
  opacity: var(--pm-alpha-75);
}

.feature-shot__dots {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
  padding: 10px 0;
  border-top: 1px solid rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
}

.feature-shot__dot-indicator {
  width: 6px;
  height: 6px;
  padding: 0;
  border: none;
  border-radius: var(--pm-radius-xs);
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-18));
  cursor: pointer;
  transition: all 0.2s ease;
}

.feature-shot__dot-indicator--active {
  width: 18px;
  background: rgb(var(--v-theme-primary));
}
</style>
