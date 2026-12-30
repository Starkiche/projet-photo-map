<template>
  <div class="landing-page">
    <LandingNav @open-login="openAuthModal" @open-register="goToRegister" />

    <!-- Hero : photo de couverture fournie par l'utilisateur (assets/images/welcomePage) en fond,
         plutôt qu'un aplat de couleur — donne tout de suite une idée du produit avant même la
         première section. La nav (sticky, sibling au-dessus, sans hauteur) flotte sur ce bloc :
         elle doit rester en dehors de `.landing-hero__frame` (qui a son
         propre `overflow: hidden` pour le fond zoomé/arrondi) sans quoi `position: sticky` sur la
         nav serait cassé par ce conteneur — un ancêtre `overflow: hidden` empêche un sticky
         descendant de fonctionner. -->
    <div class="landing-hero">
      <div class="landing-hero__frame">
        <div class="landing-hero__bg" :style="heroCoverStyle" />
        <div class="landing-hero__overlay" />
        <!-- Contenu : remonte moins vite que la page et s'estompe au défilement (v-parallax:fade). -->
        <div v-parallax:fade="0.35" class="landing-hero__content pa-6 pa-md-10 text-center">
          <!-- Promesse plutôt que le nom de l'appli (déjà dans la nav) ; le mot souligné change toutes
               les quelques secondes (tous au masculin pluriel : « rangés » s'accorde avec chacun). -->
          <h1 class="landing-hero__title">
            Vos
            <span class="landing-hero__word-slot">
              <Transition name="hero-word" mode="out-in">
                <span :key="heroWord" class="landing-hero__word">
                  {{ heroWord }}
                  <svg
                    viewBox="0 0 200 12"
                    preserveAspectRatio="none"
                    class="landing-hero__underline"
                    aria-hidden="true"
                  >
                    <path d="M3 8 C 50 2, 120 2, 197 7" pathLength="1" />
                  </svg>
                </span>
              </Transition>
            </span>
            <br />
            enfin rangés sur une carte
          </h1>
          <p class="landing-hero__subtitle">
            Vos photos en albums et sur la carte, vos bonnes adresses, vos prochains voyages : tout au même endroit, à
            partager avec vos proches.
          </p>
          <div class="d-flex justify-center ga-4 flex-wrap">
            <PmBtn size="lg" text="S'inscrire gratuitement" @click="goToRegister" />
            <PmBtn variant="outline" size="lg" text="Se connecter" class="landing-hero__btn-outlined" @click="openAuthModal" />
          </div>
          <ul class="landing-hero__assurances">
            <li v-for="item in heroAssurances" :key="item">
              <v-icon :icon="mdiCheckCircle" size="16" />
              {{ item }}
            </li>
          </ul>
        </div>
      </div>
    </div>

    <!-- Intro : ce qu'est l'appli, avant le détail des fonctionnalités. Les pastilles reprennent les
         onglets de chapitres juste en dessous (un clic y mène). -->
    <section class="landing-intro landing-column">
      <h2 v-reveal class="landing-intro__title">
        Vos photos méritent mieux qu'une pellicule <span class="landing-intro__scribble">en vrac</span>
      </h2>
      <p v-reveal="100" class="landing-intro__text">
        PhotoMap, c'est votre galerie photo augmentée, pour le quotidien comme pour les grandes occasions : vos photos
        rangées en albums et replacées sur la carte, vos bonnes adresses toujours sous la main, et vos idées de voyages
        prêtes pour le prochain départ. Partagez-les avec vos proches, découvrez celles des autres et échangez avec la
        communauté.
      </p>
      <div v-reveal="200" class="landing-intro__pillars">
        <button
          v-for="pillar in introPillars"
          :key="pillar.label"
          type="button"
          class="landing-intro__pillar"
          @click="scrollToPhase(pillar.phase)"
        >
          <v-icon :icon="pillar.icon" size="20" />
          <span
            ><strong>{{ pillar.label }}</strong> {{ pillar.text }}</span
          >
        </button>
      </div>
      <!-- Grand globe sur toute la largeur de l'écran, sous les pastilles. -->
      <div class="landing-intro__globe">
        <LandingDeferred :height="[270, 392]" :margin="400"><LandingGlobeAnim /></LandingDeferred>
      </div>
    </section>

    <!-- Bande de photos qui défile de gauche à droite pendant qu'on descend (cf. LandingStory). -->
    <LandingStory @register="goToRegister" />

    <!-- Fonctionnalités regroupées en 3 chapitres avec un onglet sticky par chapitre (mis en avant
         au scroll via IntersectionObserver) — chaque chapitre garde le motif alterné gauche/droite
         déjà en place. Capture réelle quand elle existe, emplacement "à venir" sinon (cf.
         LandingFeatureShot). -->
    <div class="landing-phases landing-column">
      <div class="landing-phase-tabs-wrapper">
        <div class="landing-phase-tabs">
          <PmChip :active="activePhase === pi" class="landing-phase-tabs__btn" v-for="(phase, pi) in phases" :key="phase.label" @click="scrollToPhase(pi)">{{ phase.label }}</PmChip>
        </div>
      </div>

      <!-- Un fond légèrement teinté par chapitre, pour marquer le passage de l'un à l'autre. -->
      <div
        v-for="(phase, pi) in phases"
        :key="phase.label"
        :ref="(el) => setPhaseRef(el, pi)"
        class="landing-features"
        :class="`landing-features--tone-${pi % 4}`"
      >
        <div
          v-for="(feature, index) in phase.features"
          :id="feature.slug"
          :key="feature.slug"
          class="feature-row"
          :class="{
            'feature-row--reverse': (phaseOffsets[pi]! + index) % 2 === 1,
            'feature-row--anim': feature.animation
          }"
        >
          <div v-reveal class="feature-row__text">
            <div class="feature-row__heading">
              <div class="feature-row__icon">
                <v-icon :icon="feature.icon" size="20" color="primaryText" />
              </div>
              <BaseTypography :variant="ITypographyVariant.h3" :text="feature.title" class="feature-row__title" />
            </div>
            <BaseTypography
              :variant="ITypographyVariant.body1"
              :text="feature.description"
              class="text-medium-emphasis"
            />
            <BaseBtnPrimary
              text="En savoir plus"
              variant="plain"
              color="rgb(var(--v-theme-on-surface))"
              class="feature-row__more mt-4"
              :to="{ name: RouteName.LANDING_FEATURE, params: { slug: feature.slug } }"
            >
              <template #append>
                <v-icon :icon="mdiArrowRight" color="primaryText" class="feature-row__more-arrow" />
              </template>
            </BaseBtnPrimary>
          </div>
          <div v-reveal="150" class="feature-row__shot">
            <!-- Photo « posée » qui déborde du cadre (PC seulement), un peu en avance sur le défilement. -->
            <span v-parallax="-0.06" class="feature-row__polaroid" aria-hidden="true">
              <img :src="landingThumb(phaseOffsets[pi]! + index + 4)" alt="" loading="lazy" />
            </span>
            <LandingDeferred v-if="feature.animation" :height="ANIM_HEIGHTS[feature.animation]">
              <LandingFeatureAnim :animation="feature.animation" />
            </LandingDeferred>
            <LandingFeatureShot
              v-else
              :icon="feature.icon"
              :label="feature.title"
              :image-src="feature.imageSrc"
              :section-index="feature.sectionIndex"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Communauté : bandeau vert + 6 cartes (cf. LandingCommunity), après le dernier chapitre. -->
    <LandingCommunity @register="goToRegister" />

    <div class="landing-column pa-6 pa-md-10 d-flex flex-column ga-5">
      <LandingStatCard
        v-reveal
        :icon="mdiImageMultipleOutline"
        tone="blue"
        title="De la place pour toutes vos photos &amp; vidéos"
        subtitle="Créez autant d'albums que vous voulez, stockez jusqu'à 10 Go de photos et vidéos gratuitement, et passez à 50 Go pour 5 €/mois si vous avez besoin de plus"
        :pills="storagePills"
        cycle-pills
      />
      <LandingStatCard
        v-reveal
        :icon="mdiLockOutline"
        title="Confidentialité optimale"
        subtitle="Vous choisissez qui a accès à chaque album : public, réservé à vos abonnés, ou entièrement privé. Album par album, le contrôle vous revient toujours"
        details="Et ça va jusqu'à la photo : ajoutez sans crainte tous vos souvenirs dans un album, puis décidez, photo par photo, lesquelles sont visibles et par qui"
      >
        <template #visual="{ active }">
          <LandingDeferred :height="[171, 183]"><LandingPrivacyAnim :active="active" /></LandingDeferred>
        </template>
      </LandingStatCard>

      <div class="landing-mini-row">
        <LandingStatCard
          v-reveal
          :icon="mdiAdvertisementsOff"
          tone="red"
          compact
          title="0 publicité"
          subtitle="Ni bannière, ni pub sponsorisée, nulle part sur le site — vos souvenirs ne sont jamais interrompus par une pub"
        >
          <template #visual="{ active }">
            <LandingDeferred :height="[190, 190]"><LandingNoAdsAnim :active="active" /></LandingDeferred>
          </template>
        </LandingStatCard>
        <LandingStatCard
          v-reveal
          :icon="mdiMapMarkerStarOutline"
          tone="navy"
          compact
          title="Créée en France"
          subtitle="PhotoMap est conçu et développé en France"
        >
          <template #visual="{ active }">
            <LandingDeferred :height="[199, 207]"><LandingFranceAnim :active="active" /></LandingDeferred>
          </template>
        </LandingStatCard>
      </div>

      <LandingStatCard
        v-reveal
        :icon="mdiDatabaseLockOutline"
        tone="green"
        compact
        title="Vos données restent chez vous"
        subtitle="Vos photos et vos informations ne sont ni revendues ni réutilisées par des tiers : tout reste sur PhotoMap"
      />
    </div>

    <LandingFinalCta @register="goToRegister" @login="openAuthModal" />

    <ScrollToTopButton />
  </div>
</template>

<script setup lang="ts">
import PmChip from '@/components/ui-kit/form/PmChip.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import '@fontsource-variable/fraunces'
import '@fontsource/caveat/500.css'
import LandingCommunity from './components/LandingCommunity.vue'
import LandingDeferred from './components/LandingDeferred.vue'
import LandingFeatureAnim from './components/LandingFeatureAnim.vue'
import LandingFeatureShot from './components/LandingFeatureShot.vue'
import LandingFinalCta from './components/LandingFinalCta.vue'
import LandingGlobeAnim from './components/LandingGlobeAnim.vue'
import LandingFranceAnim from './components/LandingFranceAnim.vue'
import LandingNoAdsAnim from './components/LandingNoAdsAnim.vue'
import LandingPrivacyAnim from './components/LandingPrivacyAnim.vue'
import LandingNav from './components/LandingNav.vue'
import LandingStatCard from './components/LandingStatCard.vue'
import LandingStory from './components/LandingStory.vue'
import { landingThumb } from './components/landingAnim'
import { landingShowAllKey } from './components/landingDeferred'
import { vParallax, vReveal } from './components/landingMotion'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { landingPhases, type ILandingAnimation } from './landingFeatures'
import heroCoverImage from '@/assets/images/welcomePage/couverture_welcome.webp'
import heroCoverMobileImage from '@/assets/images/welcomePage/couverture_welcome_mobile.webp'
import {
  mdiAdvertisementsOff,
  mdiAirplaneTakeoff,
  mdiArrowRight,
  mdiCameraOutline,
  mdiCheckCircle,
  mdiCompassOutline,
  mdiAccountGroupOutline,
  mdiCloudPlusOutline,
  mdiCloudOutline,
  mdiDatabaseLockOutline,
  mdiImageMultipleOutline,
  mdiInfinity,
  mdiLockOutline,
  mdiMapMarkerStarOutline
} from '@mdi/js'
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, type ComponentPublicInstance } from 'vue'
import { useRoute } from 'vue-router'

const modalStore = useModalStore()

const route = useRoute()

// Photo de couverture : version carrée (centre de la photo) sur téléphone, cf. .landing-hero__bg.
const heroCoverStyle = {
  '--hero-cover': `url(${heroCoverImage})`,
  '--hero-cover-mobile': `url(${heroCoverMobileImage})`
}

// Hauteurs des animations (mobile, au-delà), réservées tant qu'elles ne sont pas créées.
const ANIM_HEIGHTS: Record<ILandingAnimation, [number, number]> = {
  albums: [488, 399],
  visibility: [506, 399],
  photos: [453, 435],
  retouche: [471, 399],
  adresses: [349, 381],
  globe: [349, 460],
  shared: [419, 399],
  profile: [506, 435],
  planner: [366, 399]
}

// Arrivée sur un bloc précis (/bienvenue#slug) : tout est créé dès l'ouverture.
const showAll = ref(!!route.hash)
provide(landingShowAllKey, showAll)

onMounted(async () => {
  useLoaderStore().hide()
  // Retour depuis une page « En savoir plus » (/bienvenue#slug) : on revient sur le bloc de la
  // fonctionnalité plutôt qu'en haut de page (le routeur remet toujours #main en haut).
  if (!route.hash) return
  await nextTick()
  const target = document.getElementById(route.hash.slice(1))
  const main = document.getElementById('main')
  if (target && main) main.scrollTop = target.getBoundingClientRect().top + main.scrollTop - 140
})

const openAuthModal = async () => {
  const AuthModal = (await import('@/components/app/AuthModal.vue')).default
  modalStore.open({ component: AuthModal })
}

const goToRegister = () => {
  router.push({ name: RouteName.REGISTER })
}

// Contenu des blocs (et des pages « En savoir plus ») : cf. landingFeatures.ts.
const phases = landingPhases
// Alternance texte à gauche / à droite continue d'un chapitre à l'autre : rang de la première
// fonctionnalité de chaque chapitre dans toute la page.
const phaseOffsets = phases.map((_, pi) =>
  phases.slice(0, pi).reduce((count, phase) => count + phase.features.length, 0)
)

// Couverture : le mot souligné du titre change toutes les quelques secondes, en boucle (fixe si le
// système demande moins d'animations). Tous au masculin pluriel, pour l'accord avec « rangés ».
const HERO_WORDS = ['voyages', 'souvenirs', 'week-ends', 'road-trips', 'albums photo']
const heroWordIndex = ref(0)
const heroWord = computed(() => HERO_WORDS[heroWordIndex.value]!)
let heroTimer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  heroTimer = setInterval(() => (heroWordIndex.value = (heroWordIndex.value + 1) % HERO_WORDS.length), 2600)
})
onBeforeUnmount(() => {
  if (heroTimer) clearInterval(heroTimer)
})

// Rassure sous les boutons de la couverture (repris plus bas en détail). Pas « hébergé en France » :
// seule la conception l'est.
const heroAssurances = ['Gratuit', '10 Go offerts', 'Sans publicité', 'Créé en France']

const storagePills = [
  { label: 'Albums illimités', icon: mdiInfinity },
  { label: '10 Go offerts', icon: mdiCloudOutline },
  { label: '50 Go pour 5 €/mois', icon: mdiCloudPlusOutline, highlight: true }
]

const activePhase = ref(0)
const phaseEls: (Element | null)[] = []
let observer: IntersectionObserver | null = null

const setPhaseRef = (el: Element | ComponentPublicInstance | null, index: number) => {
  phaseEls[index] = el as Element | null
}

const scrollToPhase = async (index: number) => {
  const el = phaseEls[index]
  if (!el) return
  showAll.value = true
  await nextTick()
  const main = document.getElementById('main')
  const top = (el as HTMLElement).getBoundingClientRect().top + (main?.scrollTop ?? window.scrollY) - 96
  main?.scrollTo({ top, behavior: 'smooth' })
}

// Pastilles de l'intro : une par chapitre (même ordre que landingPhases).
const introPillars = [
  { label: 'Créez', text: 'vos albums', icon: mdiCameraOutline, phase: 0 },
  { label: 'Explorez', text: 'le monde', icon: mdiCompassOutline, phase: 1 },
  { label: 'Partagez', text: 'avec vos proches', icon: mdiAccountGroupOutline, phase: 2 },
  { label: 'Préparez', text: 'la suite', icon: mdiAirplaneTakeoff, phase: 3 }
]

onMounted(() => {
  const main = document.getElementById('main')
  observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        const index = phaseEls.findIndex((el) => el === entry.target)
        if (index !== -1) activePhase.value = index
      })
    },
    { root: main, rootMargin: '-45% 0px -45% 0px', threshold: 0 }
  )
  phaseEls.forEach((el) => el && observer?.observe(el))
})

onBeforeUnmount(() => {
  observer?.disconnect()
})
</script>

<style scoped>
/* Colonne de lecture (1300 px) pour le contenu sous la couverture ; la couverture, elle, prend
   toute la largeur de la page. Avant, toute la page était dans la colonne et la couverture en
   sortait en `100vw` : sur PC, `100vw` compte aussi la barre de défilement, la page défilait de
   côté de quelques pixels. */
.landing-column {
  max-width: 1300px;
  margin: 0 auto;
}

/* ---------- Intro ---------- */
.landing-intro {
  padding: 56px 24px 8px;
  text-align: center;
}

/* Grands titres de la page en Fraunces (serif à caractère, façon magazine), Montserrat pour le reste.
   Tailles en !important : typography.scss impose celles des h1 / h2. */
.landing-intro__title {
  max-width: 820px;
  margin: 0 auto;
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: clamp(2rem, 4.2vw, 3.2rem) !important;
  font-weight: 700;
  line-height: 1.1 !important;
  letter-spacing: -0.02em;
}

/* « en vrac » écrit à la main, de travers. */
.landing-intro__scribble {
  display: inline-block;
  font-family: 'Caveat', cursive;
  font-size: 1.25em;
  font-weight: 500;
  color: rgb(var(--v-theme-primaryText));
  rotate: -4deg;
}

.landing-intro__text {
  max-width: 720px;
  margin: 18px auto 0;
  font-size: var(--pm-text-xl);
  line-height: 1.65;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.landing-intro__pillars {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-top: 28px;
}

.landing-intro__pillar {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  color: rgb(var(--v-theme-on-surface));
  font-size: var(--pm-text-md);
  cursor: pointer;
  transition: background 0.2s ease;
}

.landing-intro__pillar:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-18));
}

.landing-intro__pillar .v-icon {
  color: rgb(var(--v-theme-primaryText));
}

.landing-intro__pillar strong {
  color: rgb(var(--v-theme-primaryText));
}

.landing-intro__globe {
  margin-top: 32px;
}

@media (max-width: 559px) {
  .landing-intro {
    padding-top: 40px;
  }

  .landing-intro__title {
    font-size: var(--pm-text-3xl) !important;
  }

  .landing-intro__text {
    font-size: var(--pm-text-lg);
  }
}

.landing-mini-row {
  display: flex;
  gap: 20px;
}

.landing-mini-row > * {
  flex: 1 1 0;
  min-width: 0;
}

@media (max-width: 1023px) {
  .landing-mini-row {
    flex-direction: column;
  }
}

.landing-hero {
  position: relative;
}

.landing-hero__frame {
  position: relative;
  overflow: hidden;
  border-radius: 0 0 var(--pm-radius-xl) var(--pm-radius-xl);
  display: flex;
  flex-direction: column;
  justify-content: center;
  /* Plancher (pas une hauteur fixe) : grandit encore si le contenu (titre très long, etc.) en a
     besoin, plutôt que de le laisser déborder. */
  /* Commence tout en haut : la nav (sticky, sibling précédent) ne prend aucune hauteur et flotte
     par-dessus (cf. LandingNav.vue). */
  min-height: 720px;
}

/* `background-attachment: fixed` (demande explicite, effet déjà utilisé par le passé sur la
   couverture du profil) : l'image reste ancrée au viewport pendant que le reste du contenu défile
   par-dessus, comme "avalée" au scroll — seule la fenêtre découpée par `.landing-hero__frame`
   (overflow: hidden) en révèle une portion à la fois. Ni `transform` ni `filter` ici : l'un ou
   l'autre sur CET élément (ou un ancêtre) créerait un nouveau contexte de positionnement et
   casserait l'ancrage au viewport — annule alors le zoom léger et le boost de saturation qu'ils
   apportaient. */
.landing-hero__bg {
  position: absolute;
  inset: 0;
  background-image: var(--hero-cover);
  background-size: cover;
  background-position: center;
  background-attachment: fixed;
}

/* Écran plus haut que large seulement : la version carrée y montre exactement le même cadrage. Même
   condition que le préchargement (vite.config.ts), sinon les deux versions seraient téléchargées. */
@media (max-width: 559px) and (max-aspect-ratio: 1/1) {
  .landing-hero__bg {
    background-image: var(--hero-cover-mobile);
  }
}

/* Neutre (noir), pas teinté primary : la photo doit rester dans ses vraies couleurs — juste assez
   sombre en haut/bas pour que le texte blanc et la nav restent lisibles par-dessus. */
.landing-hero__overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)) 0%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-18)) 40%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-60)) 100%);
}

.landing-hero__content {
  position: relative;
  padding-top: 7.5rem;
  padding-bottom: 4rem;
}

.landing-hero__title,
.landing-hero__subtitle,
.landing-hero__assurances {
  color: rgb(var(--v-theme-pmWhite));
  text-shadow: 0 2px 12px rgba(var(--v-theme-pmBlack), var(--pm-alpha-25));
}

.landing-hero__title {
  max-width: 980px;
  margin: 0 auto 22px;
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: clamp(2.5rem, 6.4vw, 5rem) !important;
  font-weight: 700;
  line-height: 1.04 !important;
  letter-spacing: -0.025em;
}

/* Mot qui change : en italique, souligné d'un trait tracé à la main qui se redessine à chaque mot. */
.landing-hero__word-slot {
  position: relative;
  display: inline-block;
}

.landing-hero__word {
  position: relative;
  display: inline-block;
  font-style: italic;
  color: rgb(var(--v-theme-pmMint));
}

.landing-hero__underline path {
  stroke-dasharray: 1;
  animation: hero-underline 0.7s 0.2s ease-out both;
}

@keyframes hero-underline {
  from {
    stroke-dashoffset: 1;
  }
  to {
    stroke-dashoffset: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .landing-hero__underline path {
    animation: none;
  }
}

.landing-hero__underline {
  position: absolute;
  left: 0;
  right: 0;
  bottom: -0.08em;
  width: 100%;
  height: 0.22em;
  overflow: visible;
  fill: none;
  stroke: rgb(var(--v-theme-pmLeaf));
  stroke-width: 4;
  stroke-linecap: round;
  vector-effect: non-scaling-stroke;
}

.hero-word-enter-active,
.hero-word-leave-active {
  transition:
    opacity 0.35s ease,
    translate 0.35s ease,
    filter 0.35s ease;
}

.hero-word-enter-from {
  opacity: 0;
  translate: 0 0.4em;
  filter: blur(6px);
}

.hero-word-leave-to {
  opacity: 0;
  translate: 0 -0.4em;
  filter: blur(6px);
}

.landing-hero__subtitle {
  max-width: 620px;
  margin: 0 auto 32px;
  font-size: var(--pm-text-lg);
  line-height: 1.6;
  opacity: var(--pm-alpha-90);
}

.landing-hero__assurances {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px 22px;
  margin: 26px 0 0;
  padding: 0;
  list-style: none;
  font-size: var(--pm-text-md);
  font-weight: 600;
}

.landing-hero__assurances li {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.landing-hero__assurances .v-icon {
  color: rgb(var(--v-theme-pmLeaf));
}

.landing-hero__btn-outlined {
  color: white !important;
  border-color: white !important;
}

.landing-phase-tabs-wrapper {
  position: sticky;
  /* Sous la nav solide (bas à 70 px, cf. LandingNav.vue), avec un écart de 12 px. */
  top: 82px;
  z-index: 10;
  display: flex;
  justify-content: center;
  pointer-events: none;
  /* Espace avec la couverture juste au-dessus (demande explicite : les onglets étaient collés à
     l'image) — en haut seulement, `margin-bottom` négatif conservé pour rapprocher la 1ère
     section qui suit. */
  margin-top: 28px;
  margin-bottom: -8px;
}

.landing-phase-tabs {
  display: flex;
  gap: 6px;
  padding: 6px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  backdrop-filter: blur(8px);
  box-shadow: var(--pm-shadow-md);
  pointer-events: auto;
}

.landing-features {
  padding: 24px 24px 0;
}

/* Chapitres sur fond teinté (un ton par chapitre), en panneaux arrondis séparés. */
@media (min-width: 1024px) {
  .landing-features {
    margin: 24px 16px 0;
    padding: 24px 48px 8px;
    border-radius: var(--pm-radius-xl);
  }

  .landing-features .feature-row:last-child {
    border-bottom: none;
  }
}

.landing-features--tone-0 {
  background: linear-gradient(180deg, rgba(var(--v-theme-primary), var(--pm-alpha-8)), rgba(var(--v-theme-primary), var(--pm-alpha-4)));
}

.landing-features--tone-1 {
  background: linear-gradient(180deg, rgba(var(--v-theme-pmSky), var(--pm-alpha-8)), rgba(var(--v-theme-pmSky), var(--pm-alpha-4)));
}

.landing-features--tone-2 {
  background: linear-gradient(180deg, rgba(var(--v-theme-pmOrange), var(--pm-alpha-8)), rgba(var(--v-theme-pmOrange), var(--pm-alpha-4)));
}

.landing-features--tone-3 {
  background: linear-gradient(180deg, rgba(var(--v-theme-pmIndigo), var(--pm-alpha-8)), rgba(var(--v-theme-pmIndigo), var(--pm-alpha-4)));
}

.feature-row {
  display: flex;
  align-items: center;
  gap: 56px;
  padding: 40px 0;
}

/* Trait entre deux sections, y compris d'un chapitre à l'autre (pas après la toute dernière). */
.feature-row {
  border-bottom: 1px solid rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
}

.landing-features:last-child .feature-row:last-child {
  border-bottom: none;
}

.feature-row--reverse {
  flex-direction: row-reverse;
}

/* Répartition volontairement inégale (demande explicite, encore resserrée sur une 2e demande) :
   le texte n'a besoin que de peu de largeur pour rester lisible, la capture profite du reste —
   plutôt qu'un 50/50 qui la rétrécissait sans raison. Cf. aussi `.landing-page` élargi (1100 →
   1300px) pour la même raison. */
.feature-row__text {
  flex: 0 0 24%;
  min-width: 0;
}

.feature-row__shot {
  position: relative;
  flex: 1 1 0;
  min-width: 0;
}

/* Photo « posée » en polaroïd sur un coin haut du visuel, côté extérieur de la page ; elle déborde
   du cadre. PC large seulement (sinon elle sortirait de l'écran ou masquerait le visuel). */
.feature-row__polaroid {
  position: absolute;
  z-index: 3;
  top: -18px;
  right: -14px;
  display: none;
  width: 96px;
  padding: 6px 6px 18px;
  border-radius: var(--pm-radius-xs);
  background: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-lg);
  rotate: 7deg;
  pointer-events: none;
}

.feature-row--reverse .feature-row__polaroid {
  right: auto;
  left: -14px;
  rotate: -7deg;
}

.feature-row__polaroid img {
  display: block;
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  border-radius: 2px;
}

@media (min-width: 1024px) {
  .feature-row__polaroid {
    display: block;
  }
}

/* Bloc avec animation (plus étroite que les captures) : le texte prend plus de place. */
@media (min-width: 1024px) {
  .feature-row--anim .feature-row__text {
    flex-basis: 40%;
  }
}

/* Icône et titre sur la même ligne. */
.feature-row__heading {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 12px;
}

/* Plus grand et en gras que le h3 standard (dont la taille est en !important), en Fraunces. */
.feature-row__title {
  font-family: 'Fraunces Variable', Georgia, serif !important;
  font-size: var(--pm-text-3xl) !important;
  font-weight: 700 !important;
  line-height: 1.12 !important;
  letter-spacing: -0.015em;
}

.feature-row__icon {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

/* « En savoir plus » : lien sans fond (noir, blanc en mode sombre), flèche verte épaissie (trait ajouté au tracé mdi). */
.feature-row__more {
  padding-inline: 0;
  font-weight: 700;
  opacity: 1;
}

.feature-row__more-arrow :deep(path) {
  stroke: currentColor;
  stroke-width: 1.4px;
}

.feature-row__more :deep(.v-btn__append) {
  transition: transform 0.2s ease;
}

.feature-row__more:hover :deep(.v-btn__append) {
  transform: translateX(4px);
}

@media (max-width: 1023px) {
  .feature-row,
  .feature-row--reverse {
    flex-direction: column;
    gap: 24px;
    padding: 28px 0;
    text-align: center;
  }

  /* `flex: 0 0 30%` (desktop) porte sur la largeur en ligne, mais deviendrait une hauteur en
     colonne une fois empilé — remis à `auto` pour que le bloc texte garde sa hauteur naturelle. */
  .feature-row__text {
    flex-basis: auto;
  }

  /* Pleine largeur en colonne : sans ça, centrés (`align-items` du mode PC), les deux blocs
     prennent la largeur de leur contenu — le carrousel de captures (téléphones côte à côte)
     dépassait alors de l'écran et la page défilait de côté. */
  .feature-row__text,
  .feature-row__shot {
    width: 100%;
  }

  /* Titre sur deux lignes : collé à l'icône et aligné à gauche, sinon centré loin d'elle. */
  .feature-row__heading {
    gap: 12px;
    text-align: left;
  }

  .feature-row__title {
    font-size: var(--pm-text-2xl) !important;
  }
}
</style>

<!-- Apparition au défilement (directive v-reveal, cf. landingMotion.ts) : classes posées en JS, donc
     hors du style scoped ; servent aussi aux composants de la page (LandingCommunity, LandingFinalCta). -->
<style>
.landing-reveal {
  opacity: 0;
  translate: 0 28px;
  transition:
    opacity 0.7s ease var(--reveal-delay, 0ms),
    translate 0.7s cubic-bezier(0.2, 0.7, 0.2, 1) var(--reveal-delay, 0ms);
}

.landing-reveal--in {
  opacity: 1;
  translate: none;
}
</style>
