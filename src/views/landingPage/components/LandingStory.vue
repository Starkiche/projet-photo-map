<template>
  <!-- « Un voyage, de bout en bout » (inspiré de gsap.com) : la section reste épinglée à l'écran pendant
       qu'on fait défiler la page, et une bande de grandes photos glisse de droite à gauche. Le texte de
       chaque photo apparaît quand elle arrive au centre ; la dernière invite à s'inscrire. Mouvement
       réduit : les photos s'empilent simplement. Mobile : carrousel à faire glisser, sans épinglage. -->
  <section
    ref="sectionRef"
    class="story"
    :class="{ 'story--static': reducedMotion, 'story--swipe': isMobile && !reducedMotion }"
    :style="sectionStyle"
  >
    <div ref="stickyRef" class="story__sticky">
      <header class="story__head">
        <span class="story__eyebrow">Un voyage, de bout en bout</span>
      </header>

      <div
        ref="trackRef"
        class="story__track"
        :style="pinned ? { transform: `translate3d(${-offset}px, 0, 0)` } : undefined"
      >
        <article
          v-for="(panel, i) in STORY"
          :key="panel.title"
          class="story-panel"
          :class="{ 'story-panel--active': i === active, 'story-panel--cta': panel.cta }"
        >
          <img v-if="near" :src="panelImage(panel)" alt="" class="story-panel__img" decoding="async" />
          <div class="story-panel__shade" />
          <div class="story-panel__text">
            <h3 class="story-panel__title">{{ panel.title }}</h3>
            <p class="story-panel__body">{{ panel.text }}</p>
            <PmBtn size="lg" v-if="panel.cta" text="S'inscrire gratuitement" class="story-panel__btn" @click="emit('register')" />
          </div>
        </article>
      </div>

      <div class="story__progress" aria-hidden="true">
        <span :style="{ transform: `scaleX(${progress})` }" />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import departImage from '@/assets/images/story/01-depart.webp'
import departMobileImage from '@/assets/images/story/mobile/01-depart.webp'
import photoImage from '@/assets/images/story/02-photo.webp'
import photoMobileImage from '@/assets/images/story/mobile/02-photo.webp'
import adressesImage from '@/assets/images/story/03-adresses.webp'
import adressesMobileImage from '@/assets/images/story/mobile/03-adresses.webp'
import carteImage from '@/assets/images/story/04-carte.webp'
import carteMobileImage from '@/assets/images/story/mobile/04-carte.webp'
import partageImage from '@/assets/images/story/05-partage.webp'
import partageMobileImage from '@/assets/images/story/mobile/05-partage.webp'
import finImage from '@/assets/images/story/06-fin.webp'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const emit = defineEmits<{ register: [] }>()

const STORY = [
  {
    image: departImage,
    mobileImage: departMobileImage,
    title: 'Vous partez',
    text: "Un week-end, un tour du monde ou une simple balade : chaque voyage mérite d'être raconté."
  },
  {
    image: photoImage,
    mobileImage: photoMobileImage,
    title: 'Vous photographiez tout',
    text: 'Déposez vos photos et vos vidéos : elles se rangent par jour et se placent toutes seules sur la carte.'
  },
  {
    image: adressesImage,
    mobileImage: adressesMobileImage,
    title: 'Vous dénichez les bonnes adresses',
    text: 'Le petit café, la cantine de rue, le point de vue secret : gardez-les dans votre carnet, avec photos et notes.'
  },
  {
    image: carteImage,
    mobileImage: carteMobileImage,
    title: 'Tout se range sur la carte',
    text: 'Vos albums, vos photos et vos adresses réunis sur votre carte et votre globe, pour revivre chaque voyage.'
  },
  {
    image: partageImage,
    mobileImage: partageMobileImage,
    title: 'Vous partagez avec vos proches',
    text: 'Albums partagés, profil, communauté : faites voyager vos souvenirs.'
  },
  { image: finImage, title: 'Votre prochain voyage commence ici', text: 'Gratuit, sans publicité, 10 Go offerts.', cta: true }
]

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
// Mobile : pas d'épinglage (rendu étrange au doigt), un carrousel qu'on fait glisser à la place.
const mobileQuery = window.matchMedia('(max-width: 559px)')
const isMobile = ref(mobileQuery.matches)
const pinned = computed(() => !reducedMotion && !isMobile.value)

// Carrousel mobile : photos carrées plus légères (les panneaux y sont plus hauts que larges, le
// cadrage est le même). La dernière, déjà en hauteur, sert partout.
const panelImage = (panel: (typeof STORY)[number]) =>
  (isMobile.value && !reducedMotion && panel.mobileImage) || panel.image

const sectionRef = ref<HTMLElement>()
// Photos téléchargées seulement quand la section approche de l'écran.
const near = ref(false)
let nearObserver: IntersectionObserver | null = null
const stickyRef = ref<HTMLElement>()
const trackRef = ref<HTMLElement>()
const offset = ref(0)
const progress = ref(0)
const active = ref(0)
// Distance horizontale à parcourir, de la 1re photo à gauche jusqu'à la dernière centrée : c'est
// aussi la hauteur de défilement vertical ajoutée à la section, pour un mouvement à vitesse égale.
const travel = ref(0)
// Centre de chaque photo dans la bande (avant décalage), mesuré une fois par mise en page.
let centers: number[] = []
let viewportWidth = 0

const sectionStyle = computed(() => (pinned.value ? { height: `calc(100vh + ${travel.value}px)` } : {}))

const measure = () => {
  const track = trackRef.value
  const sticky = stickyRef.value
  if (!track || !sticky) return
  const panels = Array.from(track.children) as HTMLElement[]
  centers = panels.map((panel) => panel.offsetLeft + panel.offsetWidth / 2)
  viewportWidth = sticky.clientWidth
  travel.value = Math.max(0, (centers[centers.length - 1] ?? 0) - viewportWidth / 2)
  update()
}

let frame = 0
const update = () => {
  frame = 0
  const section = sectionRef.value
  if (!section || !pinned.value) return
  const rect = section.getBoundingClientRect()
  const scrollable = section.offsetHeight - window.innerHeight
  progress.value = scrollable > 0 ? Math.min(1, Math.max(0, -rect.top / scrollable)) : 0
  offset.value = progress.value * travel.value
  // Photo « en cours » : celle dont le centre (décalage compris) est le plus proche du centre de
  // l'écran — calculé, pas mesuré à l'écran (la bande n'a pas encore bougé à ce moment-là).
  let best = 0
  centers.forEach((center, i) => {
    if (Math.abs(center - offset.value - viewportWidth / 2) < Math.abs(centers[best]! - offset.value - viewportWidth / 2)) best = i
  })
  active.value = best
}

const onScroll = () => {
  if (!frame) frame = requestAnimationFrame(update)
}

let resizeObserver: ResizeObserver | null = null
let scrollRoot: HTMLElement | null = null
// Passage PC ↔ mobile (fenêtre redimensionnée) : épinglage activé ou retiré.
const onMobileChange = () => {
  isMobile.value = mobileQuery.matches
  offset.value = 0
  measure()
}

onMounted(() => {
  nearObserver = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      near.value = true
      nearObserver?.disconnect()
    },
    { root: document.getElementById('main'), rootMargin: '800px 0px' }
  )
  if (sectionRef.value) nearObserver.observe(sectionRef.value)
  if (reducedMotion) return
  mobileQuery.addEventListener('change', onMobileChange)
  scrollRoot = document.getElementById('main')
  scrollRoot?.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('scroll', onScroll, { passive: true })
  resizeObserver = new ResizeObserver(measure)
  if (trackRef.value) resizeObserver.observe(trackRef.value)
  if (stickyRef.value) resizeObserver.observe(stickyRef.value)
  measure()
})

onBeforeUnmount(() => {
  nearObserver?.disconnect()
  mobileQuery.removeEventListener('change', onMobileChange)
  scrollRoot?.removeEventListener('scroll', onScroll)
  window.removeEventListener('scroll', onScroll)
  resizeObserver?.disconnect()
  cancelAnimationFrame(frame)
})
</script>

<style scoped>
.story {
  position: relative;
  margin-top: 40px;
}

/* Épinglée pendant tout le défilement de la section. */
.story__sticky {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  padding: 96px 0 28px;
}

.story__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  margin: 0 0 18px;
  padding: 0 24px;
}

.story__eyebrow {
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: clamp(1.6rem, 3vw, 2.4rem);
  font-weight: 700;
  letter-spacing: -0.02em;
}


.story__track {
  display: flex;
  flex: 1;
  gap: 24px;
  min-height: 0;
  padding: 0 24px;
  will-change: transform;
}

.story-panel {
  position: relative;
  flex: 0 0 min(72vw, 1000px);
  overflow: hidden;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-pmForestDeep));
  scale: 0.94;
  transition: scale 0.6s cubic-bezier(0.2, 0.7, 0.2, 1);
}

.story-panel--active {
  scale: 1;
}

.story-panel__img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: brightness(0.7) saturate(0.85);
  transition: filter 0.6s ease;
}

.story-panel--active .story-panel__img {
  filter: none;
}

.story-panel__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, transparent 45%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-75)) 100%);
}

/* Texte de la photo : apparaît quand elle arrive au centre. */
.story-panel__text {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  max-width: 640px;
  padding: 36px 40px;
  color: rgb(var(--v-theme-pmWhite));
  opacity: 0;
  translate: 0 24px;
  transition:
    opacity 0.5s ease,
    translate 0.6s cubic-bezier(0.2, 0.7, 0.2, 1);
}

.story-panel--active .story-panel__text {
  opacity: 1;
  translate: none;
}


/* !important : typography.scss impose la taille des h3. */
.story-panel__title {
  margin: 0;
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: clamp(1.9rem, 4vw, 3.2rem) !important;
  font-weight: 700;
  line-height: 1.05 !important;
  letter-spacing: -0.02em;
}

.story-panel__body {
  margin: 12px 0 0;
  font-size: var(--pm-text-lg);
  line-height: 1.55;
  opacity: var(--pm-alpha-90);
}

/* Dernier panneau : invitation à s'inscrire, centrée. */
.story-panel--cta .story-panel__shade {
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
}

.story-panel--cta .story-panel__text {
  top: 50%;
  bottom: auto;
  max-width: none;
  text-align: center;
  translate: 0 calc(-50% + 24px);
}

.story-panel--cta.story-panel--active .story-panel__text {
  translate: 0 -50%;
}

.story-panel__btn {
  margin-top: 24px;
}

.story__progress {
  width: calc(100% - 48px);
  height: 3px;
  margin: 20px auto 0;
  border-radius: var(--pm-radius-xs);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  overflow: hidden;
}

.story__progress span {
  display: block;
  height: 100%;
  background: rgb(var(--v-theme-primary));
  transform-origin: left;
}

@media (max-width: 559px) {
  .story__sticky {
    padding-top: 84px;
  }

  .story__head {
    padding: 0 16px;
  }

  .story__eyebrow {
    font-size: var(--pm-text-2xl);
  }

  .story__track {
    gap: 14px;
    padding: 0 16px;
  }

  .story-panel {
    flex-basis: 86vw;
    border-radius: var(--pm-radius-xl);
  }

  .story-panel__text {
    padding: 24px 22px;
  }
}

/* Mouvement réduit : pas d'épinglage, les photos s'empilent avec leur texte visible. */
.story--static .story__sticky {
  position: static;
  height: auto;
  padding-top: 0;
}

.story--static .story__track {
  flex-direction: column;
  padding: 0 24px;
}

.story--static .story-panel {
  flex-basis: auto;
  height: 70vh;
  scale: 1;
}

.story--static .story-panel__text {
  opacity: 1;
  translate: none;
}

.story--static .story__progress {
  display: none;
}
/* Mobile : carrousel à faire glisser au doigt (une photo à la fois, aimantée), texte toujours visible. */
.story--swipe .story__sticky {
  position: static;
  height: auto;
  padding: 0;
}

.story--swipe .story__track {
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scroll-padding: 0 16px;
  scrollbar-width: none;
  padding-bottom: 4px;
}

.story--swipe .story__track::-webkit-scrollbar {
  display: none;
}

.story--swipe .story-panel {
  height: 62vh;
  min-height: 380px;
  scale: 1;
  scroll-snap-align: start;
}

.story--swipe .story-panel__img {
  filter: none;
}

.story--swipe .story-panel__text {
  opacity: 1;
  translate: none;
}

.story--swipe .story-panel--cta .story-panel__text {
  translate: 0 -50%;
}

.story--swipe .story__progress {
  display: none;
}
</style>
