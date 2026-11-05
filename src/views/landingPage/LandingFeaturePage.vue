<template>
  <div v-if="feature" class="feature-page" :class="{ 'feature-page--night': feature.night }">
    <LandingNightSky v-if="feature.night" />
    <LandingNav @open-login="openAuthModal" @open-register="goToRegister" />

    <!-- Bandeau sombre sous la nav (même chevauchement que le hero de la landing, cf. LandingPage) :
         la nav transparente reste lisible dessus avant de devenir une pastille blanche au scroll. -->
    <header class="feature-hero">
      <div class="feature-hero__content">
        <router-link :to="{ name: RouteName.LANDING, hash: `#${feature.slug}` }" class="feature-hero__back">
          <v-icon :icon="mdiArrowLeft" size="18" />
          <span>Retour à la présentation</span>
        </router-link>

        <div class="feature-hero__icon">
          <v-icon :icon="feature.icon" size="24" color="white" />
        </div>
        <div v-if="phase" class="feature-hero__phase">{{ phase.label }}</div>
        <h1 class="feature-hero__title">{{ feature.title }}</h1>
        <p class="feature-hero__lead">{{ feature.lead }}</p>
      </div>
    </header>

    <!-- Écran partagé (`feature.split`) : texte à gauche ; à droite, une seule image collée à
         l'écran, celle de l'étape en cours de lecture (repérée au défilement), en fondu. Une
         section à plusieurs images est plus haute : son texte reste en place pendant que ses
         images se succèdent (une « étape » par image, cf. les repères `__step`). -->
    <div v-if="feature.split" class="feature-split" :class="{ 'feature-split--wide': feature.wideMedia }">
      <div class="feature-split__text">
        <!-- Page d'exemple (`feature.showcase`) sur mobile : une seule fois, au-dessus du texte, et
             elle défile toute seule. -->
        <div v-if="feature.showcase" class="feature-split__showcase-mobile">
          <component :is="SHOWCASES[feature.showcase]" auto />
        </div>
        <section
          v-for="(section, i) in feature.sections"
          :key="section.title"
          :id="section.anchor"
          class="feature-section feature-section--split"
          :class="{
            'feature-section--active': activeSection === i,
            'feature-section--multi': slideCounts[i]! > 1
          }"
          :style="{ '--steps': slideCounts[i] }"
        >
          <span
            v-for="k in slideCounts[i]"
            :key="k"
            :ref="(el) => setStepRef(el, stepOffsets[i]! + k - 1)"
            class="feature-section__step"
            :style="{ top: `${((k - 1) * 100) / slideCounts[i]!}%`, height: `${100 / slideCounts[i]!}%` }"
          />
          <div v-if="!feature.showcase && hasImage(section)" class="feature-section__inline-media">
            <LandingSectionSlides :slides="sectionSlidesOf(section)" :icon="section.icon" :label="section.title" />
          </div>
          <div class="feature-section__body">
            <div class="feature-section__icon">
              <v-icon :icon="section.icon" size="20" color="primary" />
            </div>
            <div class="feature-section__text">
              <h2 class="feature-section__title">{{ section.title }}</h2>
              <p class="feature-section__paragraph">{{ section.text }}</p>
              <ul v-if="section.bullets?.length" class="feature-section__bullets">
                <li v-for="bullet in section.bullets" :key="bullet">
                  <v-icon :icon="mdiCheck" size="18" color="primary" />
                  <span>{{ bullet }}</span>
                </li>
              </ul>
              <div v-if="slideCounts[i]! > 1" class="feature-section__progress">
                <span
                  v-for="k in slideCounts[i]"
                  :key="k"
                  class="feature-section__progress-dot"
                  :class="{ 'feature-section__progress-dot--active': activeSection === i && activeSlide === k - 1 }"
                />
              </div>
            </div>
          </div>
        </section>
      </div>

      <div class="feature-split__media">
        <div class="feature-split__frame">
          <component
            :is="SHOWCASES[feature.showcase]"
            v-if="feature.showcase"
            :part="feature.sections[activeSection]?.anchor"
          />
          <template v-else>
            <LandingSectionMedia
              v-for="(step, s) in steps"
              :key="s"
              :icon="step.icon"
              :label="step.label"
              :image="step.image"
              class="feature-split__layer"
              :class="{ 'feature-split__layer--active': activeStep === s }"
            />
          </template>
        </div>
      </div>
    </div>

    <div class="feature-page__body">
      <template v-if="!feature.split">
        <div class="feature-page__shot">
          <LandingFeatureAnim v-if="feature.animation" :key="feature.slug" :animation="feature.animation" />
          <LandingFeatureShot
            v-else
            :key="feature.slug"
            :icon="feature.icon"
            :label="feature.title"
            :image-src="feature.imageSrc"
            :section-index="feature.sectionIndex"
          />
        </div>

        <section v-for="section in feature.sections" :id="section.anchor" :key="section.title" class="feature-section">
          <div class="feature-section__icon">
            <v-icon :icon="section.icon" size="20" color="primary" />
          </div>
          <div class="feature-section__text">
            <h2 class="feature-section__title">{{ section.title }}</h2>
            <p class="feature-section__paragraph">{{ section.text }}</p>
            <ul v-if="section.bullets?.length" class="feature-section__bullets">
              <li v-for="bullet in section.bullets" :key="bullet">
                <v-icon :icon="mdiCheck" size="18" color="primary" />
                <span>{{ bullet }}</span>
              </li>
            </ul>
          </div>
        </section>
      </template>

      <div v-if="feature.comparison" class="feature-compare">
        <div class="feature-compare__col feature-compare__col--before">
          <h2 class="feature-compare__title">Avant</h2>
          <ul>
            <li v-for="item in feature.comparison.before" :key="item">
              <v-icon :icon="mdiClose" size="18" />
              <span>{{ item }}</span>
            </li>
          </ul>
        </div>
        <div class="feature-compare__col feature-compare__col--after">
          <h2 class="feature-compare__title">Avec PhotoMap</h2>
          <ul>
            <li v-for="item in feature.comparison.after" :key="item">
              <v-icon :icon="mdiCheck" size="18" />
              <span>{{ item }}</span>
            </li>
          </ul>
        </div>
      </div>

      <div class="feature-cta">
        <h2 class="feature-cta__title">Envie d'essayer ?</h2>
        <p class="feature-cta__text">L'inscription est gratuite, sans publicité, avec 10 Go pour vos photos.</p>
        <div class="d-flex justify-center ga-3 flex-wrap">
          <PmBtn size="lg" text="S'inscrire" @click="goToRegister" />
          <PmBtn variant="outline" size="lg" text="Se connecter" @click="openAuthModal" />
        </div>
      </div>

      <nav class="feature-others" aria-label="Autres fonctionnalités">
        <router-link
          v-if="previous"
          :to="{ name: RouteName.LANDING_FEATURE, params: { slug: previous.slug } }"
          class="feature-others__link"
        >
          <span class="feature-others__hint"><v-icon :icon="mdiArrowLeft" size="16" /> Précédent</span>
          <span class="feature-others__name">{{ previous.title }}</span>
        </router-link>
        <span v-else />
        <router-link
          v-if="next"
          :to="{ name: RouteName.LANDING_FEATURE, params: { slug: next.slug } }"
          class="feature-others__link feature-others__link--next"
        >
          <span class="feature-others__hint">Suivant <v-icon :icon="mdiArrowRight" size="16" /></span>
          <span class="feature-others__name">{{ next.title }}</span>
        </router-link>
      </nav>
    </div>

    <ScrollToTopButton />
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import '@fontsource-variable/fraunces'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import { mdiArrowLeft, mdiArrowRight, mdiCheck, mdiClose } from '@mdi/js'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type Component, type ComponentPublicInstance } from 'vue'
import { useRoute } from 'vue-router'
import LandingFeatureAnim from './components/LandingFeatureAnim.vue'
import LandingFeatureShot from './components/LandingFeatureShot.vue'
import LandingNav from './components/LandingNav.vue'
import LandingNightSky from './components/LandingNightSky.vue'
import LandingProfileShowcase from './components/LandingProfileShowcase.vue'
import LandingVisibilityShowcase from './components/LandingVisibilityShowcase.vue'
import LandingSectionMedia from './components/LandingSectionMedia.vue'
import LandingSectionSlides from './components/LandingSectionSlides.vue'
import {
  findLandingFeature,
  LANDING_SLUG_ALIASES,
  landingFeatures,
  landingPhaseOf,
  sectionSlidesOf,
  type LandingFeature,
  type LandingFeatureSection
} from './landingFeatures'

// Page d'exemple animée à droite (écran partagé), selon la fonctionnalité.
const SHOWCASES: Record<NonNullable<LandingFeature['showcase']>, Component> = {
  profile: LandingProfileShowcase,
  visibility: LandingVisibilityShowcase
}

const props = defineProps<{ slug: string }>()

const modalStore = useModalStore()

const feature = computed(() => findLandingFeature(props.slug))
const phase = computed(() => landingPhaseOf(props.slug))
const index = computed(() => landingFeatures.findIndex((f) => f.slug === props.slug))
const previous = computed(() => landingFeatures[index.value - 1])
const next = computed(() => landingFeatures[index.value + 1])

// Lien inconnu (ancienne fonctionnalité renommée, faute de frappe) : retour à la présentation.
watch(
  feature,
  (value) => {
    if (value) return
    const alias = LANDING_SLUG_ALIASES[props.slug]
    if (alias) router.replace({ name: RouteName.LANDING_FEATURE, params: { slug: alias } })
    else router.replace({ name: RouteName.LANDING })
  },
  { immediate: true }
)

onMounted(() => {
  useLoaderStore().hide()
})

// Écran partagé : une « étape » par image (une section peut en avoir plusieurs). L'étape dont le
// repère croise le milieu de l'écran est « en cours de lecture », son image s'affiche à droite.
// Observateur recréé à chaque changement de page (liens Précédent / Suivant : même composant,
// autres sections).
const slideCounts = computed(() => feature.value?.sections.map((section) => sectionSlidesOf(section).length) ?? [])
// Indice de la première étape de chaque section.
const stepOffsets = computed(() =>
  slideCounts.value.map((_, i) => slideCounts.value.slice(0, i).reduce((a, b) => a + b, 0))
)
// Section sans capture : la capture précédente reste affichée (pas de cadre « image à venir »).
const steps = computed(() => {
  let lastImage: string | undefined
  return (
    feature.value?.sections.flatMap((section, i) =>
      sectionSlidesOf(section).map((slide, k) => {
        lastImage = slide.image ?? lastImage
        return { section: i, slide: k, icon: section.icon, label: section.title, image: lastImage }
      })
    ) ?? []
  )
})
// Mobile : pas de cadre vide au-dessus d'une section sans capture.
const hasImage = (section: LandingFeatureSection) => sectionSlidesOf(section).some((slide) => slide.image)

const activeStep = ref(0)
const activeSection = computed(() => steps.value[activeStep.value]?.section ?? 0)
const activeSlide = computed(() => steps.value[activeStep.value]?.slide ?? 0)
const stepEls: (Element | null)[] = []
let sectionObserver: IntersectionObserver | null = null

const setStepRef = (el: Element | ComponentPublicInstance | null, i: number) => {
  stepEls[i] = el as Element | null
}

const initSectionObserver = () => {
  sectionObserver?.disconnect()
  activeStep.value = 0
  if (!feature.value?.split) return
  stepEls.length = steps.value.length
  sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        const i = stepEls.indexOf(entry.target)
        if (i !== -1) activeStep.value = i
      })
    },
    { root: document.getElementById('main'), rootMargin: '-50% 0px -50% 0px', threshold: 0 }
  )
  stepEls.forEach((el) => el && sectionObserver?.observe(el))
}

onMounted(initSectionObserver)

// Lien vers une section précise (/bienvenue/<page>#<ancre>) : on y descend une fois la page affichée
// (le routeur vient de remonter en haut).
const route = useRoute()
const scrollToHash = async () => {
  const id = route.hash.slice(1)
  if (!id) return
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 150))
  const el = document.getElementById(id)
  const main = document.getElementById('main')
  if (!el || !main) return
  main.scrollTo({ top: el.getBoundingClientRect().top + main.scrollTop - 110, behavior: 'smooth' })
}
onMounted(scrollToHash)
watch(() => route.fullPath, scrollToHash)
watch(() => props.slug, initSectionObserver, { flush: 'post' })

onBeforeUnmount(() => sectionObserver?.disconnect())

const openAuthModal = async () => {
  const AuthModal = (await import('@/components/app/AuthModal.vue')).default
  modalStore.open({ component: AuthModal })
}

const goToRegister = () => {
  router.push({ name: RouteName.REGISTER })
}
</script>

<style scoped>
/* Pleine largeur, comme la couverture de la landing (pas de `100vw` : il compte la barre de
   défilement sur PC et faisait défiler la page de côté). */
.feature-hero {
  margin-top: -92px;
  border-radius: 0 0 var(--pm-radius-xl) var(--pm-radius-xl);
  background: linear-gradient(135deg, rgb(var(--v-theme-pmForest)) 0%, rgb(var(--v-theme-pmForestDeep)) 100%);
}

.feature-hero__content {
  max-width: 760px;
  margin: 0 auto;
  padding: 132px 24px 56px;
  color: white;
}

.feature-hero__back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 32px;
  color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-75));
  font-size: var(--pm-text-md);
  font-weight: 600;
  text-decoration: none;
  transition: color 0.2s;
}

.feature-hero__back:hover {
  color: white;
}

.feature-hero__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  margin-bottom: 18px;
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-primary));
}

.feature-hero__phase {
  margin-bottom: 8px;
  color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-60));
  font-size: var(--pm-text-sm);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.feature-hero__title {
  margin: 0 0 16px;
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: clamp(2.1rem, 4.6vw, 3.4rem) !important;
  font-weight: 700;
  line-height: 1.08 !important;
  letter-spacing: -0.02em;
}

.feature-hero__lead {
  margin: 0;
  color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-75));
  font-size: var(--pm-text-xl);
  line-height: 1.6;
}

.feature-page__body {
  max-width: 760px;
  margin: 0 auto;
  padding: 0 24px 64px;
}

/* La capture remonte sur le bandeau, pour lier les deux. */
.feature-page__shot {
  margin-top: -24px;
  margin-bottom: 48px;
}

.feature-section {
  display: flex;
  gap: 20px;
  padding: 28px 0;
}

.feature-section:not(:last-of-type) {
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.feature-section__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.feature-section__text {
  min-width: 0;
}

.feature-section__title {
  margin: 8px 0 10px;
  font-size: var(--pm-text-2xl);
  font-weight: 700;
}

.feature-section__paragraph {
  margin: 0;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-size: var(--pm-text-lg);
  line-height: 1.7;
}

.feature-section__bullets,
.feature-compare ul {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
}

.feature-section__bullets li,
.feature-compare li {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  line-height: 1.5;
}

.feature-section__bullets li .v-icon,
.feature-compare li .v-icon {
  flex-shrink: 0;
  margin-top: 2px;
}

.feature-compare {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-top: 40px;
}

.feature-compare__col {
  padding: 24px;
  border-radius: var(--pm-radius-xl);
}

.feature-compare__col--before {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.feature-compare__col--after {
  background: linear-gradient(135deg, rgb(var(--v-theme-pmForest)) 0%, rgb(var(--v-theme-pmForestDeep)) 100%);
  color: white;
}

/* Vert clair : le vert du thème est trop proche du fond sombre de la carte. */
.feature-compare__col--after .v-icon {
  color: rgb(var(--v-theme-pmLeaf));
}

.feature-compare__title {
  margin: 0;
  font-size: var(--pm-text-xl);
  font-weight: 800;
}

.feature-cta {
  margin-top: 48px;
  padding: 40px 24px;
  border-radius: var(--pm-radius-xl);
  text-align: center;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.feature-cta__title {
  margin: 0 0 8px;
  font-size: var(--pm-text-3xl);
  font-weight: 800;
}

.feature-cta__text {
  margin: 0 0 24px;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.feature-others {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-top: 32px;
}

.feature-others__link {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  border-radius: var(--pm-radius-lg);
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  color: inherit;
  text-decoration: none;
  transition:
    border-color 0.2s,
    transform 0.2s;
}

.feature-others__link:hover {
  border-color: rgb(var(--v-theme-primary));
  transform: translateY(-2px);
}

.feature-others__link--next {
  text-align: right;
  align-items: flex-end;
}

.feature-others__hint {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  font-size: var(--pm-text-sm);
  font-weight: 600;
}

.feature-others__name {
  font-weight: 700;
}

/* Écran partagé : le texte défile à gauche, l'image reste collée à droite. */
.feature-split {
  max-width: 1300px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 56px;
  padding: 24px 24px 0;
}

/* Images plus grandes : texte resserré, page plus large. */
.feature-split--wide {
  max-width: 1600px;
  grid-template-columns: minmax(0, 3.2fr) minmax(0, 8.8fr);
  gap: 48px;
}

.feature-split--wide .feature-split__media {
  max-height: 820px;
}

/* Marge basse : la dernière section doit pouvoir atteindre le milieu de l'écran pour devenir
   active. */
.feature-split__text {
  padding-bottom: 20vh;
}

.feature-section--split {
  min-height: 70vh;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  gap: 4px;
  border-bottom: none !important;
  opacity: var(--pm-alpha-35);
  transition: opacity 0.4s;
}

.feature-section--active {
  opacity: 1;
}

.feature-section--split {
  position: relative;
}

.feature-section__body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

/* Repères invisibles, un par image : c'est eux que suit l'observateur. */
.feature-section__step {
  position: absolute;
  left: 0;
  width: 1px;
  pointer-events: none;
}

/* Plusieurs images : section plus haute, le texte reste au milieu de l'écran pendant que les
   images défilent à droite. */
.feature-section--multi {
  min-height: calc(70vh + (var(--steps) - 1) * 50vh);
  justify-content: flex-start;
}

.feature-section--multi .feature-section__body {
  position: sticky;
  top: calc(50vh - 110px);
  margin-top: calc(35vh - 110px);
}

.feature-section__progress {
  display: flex;
  gap: 6px;
  margin-top: 14px;
}

.feature-section__progress-dot {
  width: 8px;
  height: 8px;
  border-radius: var(--pm-radius-pill);
  background: currentColor;
  opacity: var(--pm-alpha-25);
  transition:
    width 0.3s ease,
    opacity 0.3s ease;
}

.feature-section__progress-dot--active {
  width: 22px;
  opacity: var(--pm-alpha-90);
}

.feature-section__inline-media,
.feature-split__showcase-mobile {
  display: none;
}

.feature-split__media {
  position: sticky;
  top: 112px;
  align-self: start;
  height: calc(100vh - 152px);
  max-height: 720px;
}

.feature-split__frame {
  position: relative;
  height: 100%;
}

.feature-split__layer {
  position: absolute;
  inset: 0;
  opacity: 0;
  transform: scale(0.97);
  transition:
    opacity 0.5s ease,
    transform 0.5s ease;
}

.feature-split__layer--active {
  opacity: 1;
  transform: none;
}

@media (max-width: 1023px) {
  .feature-hero {
    margin-top: -76px;
  }

  .feature-hero__content {
    padding-top: 108px;
  }

  /* Mobile : une seule colonne, chaque image au-dessus de son texte. */
  .feature-split {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }

  .feature-split__text {
    padding-bottom: 0;
  }

  .feature-split__media {
    display: none;
  }

  .feature-section--split {
    flex-direction: column;
    align-items: stretch;
    min-height: 0;
    opacity: 1;
  }

  /* Trait entre deux blocs : on voit à quel texte appartient chaque image (image au-dessus de
     son texte). */
  .feature-section--split + .feature-section--split {
    border-top: 1px solid rgba(var(--v-border-color), 0.2);
    padding-top: 36px;
  }

  .feature-page--night .feature-section--split + .feature-section--split {
    border-top-color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  }

  .feature-section__inline-media {
    display: block;
    margin-bottom: 12px;
  }

  .feature-split__showcase-mobile {
    display: block;
    margin: 8px 0 20px;
  }

  .feature-section--multi {
    min-height: 0;
  }

  .feature-section--multi .feature-section__body {
    position: static;
    margin-top: 0;
  }

  .feature-section__body {
    align-items: stretch;
  }

  .feature-section__step,
  .feature-section__progress {
    display: none;
  }

  .feature-section--split .feature-section__icon {
    display: none;
  }
}

@media (max-width: 559px) {
  .feature-compare,
  .feature-others {
    grid-template-columns: 1fr;
  }

  .feature-section {
    flex-direction: column;
    gap: 12px;
  }
}
/* Nuit étoilée (`feature.night`) : le ciel est fixe en z-index 0, le contenu passe devant
   (positionné), et tout est éclairci. Icônes en vert clair : le vert du thème est illisible sur le
   bleu nuit. */
.feature-page--night {
  color: white;
}

.feature-page--night .feature-hero,
.feature-page--night .feature-split,
.feature-page--night .feature-page__body {
  position: relative;
  z-index: 1;
}

.feature-page--night .feature-hero {
  background: transparent;
}

.feature-page--night .feature-section__icon .v-icon,
.feature-page--night .feature-section__bullets .v-icon,
.feature-page--night :deep(.section-media__placeholder .v-icon) {
  color: rgb(var(--v-theme-pmLeaf)) !important;
}

.feature-page--night .feature-section__icon {
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-8));
}

.feature-page--night .feature-section__paragraph {
  color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-75));
}

.feature-page--night :deep(.section-media:not(.section-media--image)) {
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-4));
  border: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-12));
  box-shadow: var(--pm-shadow-lg);
  backdrop-filter: blur(2px);
}

.feature-page--night :deep(.section-media__soon) {
  color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-60));
}

.feature-page--night .feature-compare__col--before {
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-8));
  color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-75));
}

.feature-page--night .feature-compare__col--after {
  border: 1px solid rgba(var(--v-theme-pmLeaf), var(--pm-alpha-25));
}

.feature-page--night .feature-cta {
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-8));
}

.feature-page--night .feature-cta__text,
.feature-page--night .feature-others__hint {
  color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-60));
}

.feature-page--night .feature-cta :deep(.v-btn--variant-outlined) {
  color: white !important;
}

.feature-page--night .feature-others__link {
  border-color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
}

.feature-page--night .feature-others__link:hover {
  border-color: rgba(var(--v-theme-pmLeaf), var(--pm-alpha-75));
}
</style>
