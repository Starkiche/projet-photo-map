<template>
  <!-- Section « Communauté » de /bienvenue (inspirée de cloudflare.com, « Ce que Cloudflare peut vous
       apporter ») : bandeau vert qui porte les 6 cartes blanches (illustration animée — l'animation
       complète pour les listes —, pas de page « En savoir plus ») et ne se termine en arc qu'après
       elles, puis un texte sur l'intérêt de la communauté. -->
  <section id="communaute" class="community">
    <div class="community__band">
      <span class="community__eyebrow">Communauté</span>
      <h2 v-reveal class="community__title">Une communauté de voyageurs</h2>
      <p v-reveal="100" class="community__lead">
        Suivez vos amis et d'autres voyageurs, piochez dans leurs adresses, et laissez-vous inspirer par leurs photos
        pour votre prochaine destination.
      </p>

      <div ref="cardsRef" class="community__cards" :class="{ 'community__cards--idle': !cardsInView }">
        <div
          v-for="(card, i) in landingCommunityCards"
          :key="card.kind"
          v-reveal="(i % 3) * 120"
          class="community-card"
        >
          <span class="community-card__visual">
            <LandingDeferred :height="card.kind === 'lists' ? [430, 217] : [156, 156]">
              <LandingListsAnim v-if="card.kind === 'lists'" />
              <LandingCommunityIllustration v-else :kind="card.kind" />
            </LandingDeferred>
          </span>
          <span class="community-card__title">
            <v-icon :icon="card.icon" size="20" />
            {{ card.title }}
          </span>
          <span class="community-card__text">{{ card.text }}</span>
        </div>
      </div>
    </div>

    <div class="community__why">
      <h2 v-reveal class="community__why-title">Voyager, c'est encore mieux à plusieurs</h2>
      <p v-reveal="100" class="community__why-text">
        Les meilleurs souvenirs se racontent, les meilleures adresses se transmettent. Sur PhotoMap, chaque voyageur
        enrichit le monde des autres : un album publié devient l'inspiration de quelqu'un, une adresse partagée devient
        le coup de cœur d'un autre. Suivez vos amis, découvrez des inconnus qui voyagent comme vous, et jouez chaque
        jour avec leurs photos.
      </p>
      <!-- Photos à des profondeurs différentes : elles se décalent un peu entre elles au défilement. -->
      <div class="community__wall">
        <LandingDeferred :height="[52, 72]">
          <span v-for="(src, i) in wall" :key="i" v-parallax="((i % 3) - 1) * 0.08" class="community__wall-item">
            <img
              :src="src"
              alt=""
              class="community__wall-photo"
              :style="{ rotate: `${(i % 2 ? 1 : -1) * (3 + (i % 3) * 2)}deg` }"
            />
          </span>
        </LandingDeferred>
      </div>
      <p class="community__wall-caption">Chaque photo publique nourrit l'inspiration de tous.</p>
      <PmBtn size="lg" text="Rejoindre la communauté" :append-icon="mdiArrowRight" @click="emit('register')" />
    </div>
  </section>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import { mdiArrowRight } from '@mdi/js'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { landingCommunityCards } from '../landingFeatures'
import { landingThumb } from './landingAnim'
import { vParallax, vReveal } from './landingMotion'
import LandingCommunityIllustration from './LandingCommunityIllustration.vue'
import LandingDeferred from './LandingDeferred.vue'
import LandingListsAnim from './LandingListsAnim.vue'

const emit = defineEmits<{ register: [] }>()

const wall = Array.from({ length: 9 }, (_, i) => landingThumb(i * 3 + 1))

// Illustrations des cartes (animations CSS en boucle) en pause tant que les cartes ne sont pas à
// l'écran : elles démarrent sous les yeux du visiteur au lieu d'être déjà en cours.
const cardsRef = ref<HTMLElement>()
const cardsInView = ref(false)
let observer: IntersectionObserver | null = null
onMounted(() => {
  if (!cardsRef.value) return
  observer = new IntersectionObserver(([entry]) => (cardsInView.value = !!entry?.isIntersecting), { threshold: 0.15 })
  observer.observe(cardsRef.value)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<style scoped>
.community {
  margin-top: 48px;
}

/* ---------- Bandeau ---------- */
.community__band {
  padding: 72px 24px clamp(90px, 11vw, 170px);
  border-radius: 0 0 50% 50% / 0 0 clamp(70px, 12vw, 180px) clamp(70px, 12vw, 180px);
  background:
    radial-gradient(circle at 20% 0%, rgba(var(--v-theme-pmWhite), var(--pm-alpha-12)), transparent 45%), rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  text-align: center;
}

.community__eyebrow {
  display: inline-block;
  padding: 4px 14px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  font-size: var(--pm-text-sm);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

/* Grands titres en Fraunces, comme le reste de /bienvenue (police chargée par LandingPage). Tailles
   en !important : typography.scss impose celle des h2. */
.community__title,
.community__why-title {
  font-family: 'Fraunces Variable', Georgia, serif;
  font-weight: 700;
  line-height: 1.08 !important;
  letter-spacing: -0.02em;
}

.community__title {
  margin: 14px auto 0;
  max-width: 820px;
  font-size: clamp(2.2rem, 5vw, 3.4rem) !important;
}

.community__cards--idle :deep(*) {
  animation-play-state: paused !important;
}

.community__lead {
  max-width: 640px;
  margin: 14px auto 0;
  font-size: var(--pm-text-xl);
  line-height: 1.6;
  opacity: var(--pm-alpha-90);
}

/* ---------- Cartes ---------- */
.community__cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 24px;
  max-width: 1200px;
  margin: 48px auto 0;
}

.community-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px 16px 20px;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  text-align: left;
  box-shadow:
    var(--pm-ring), var(--pm-shadow-lg);
}

.community-card__visual {
  display: grid;
  place-items: center;
  padding: 14px 18px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.community-card__visual :deep(svg) {
  max-width: 260px;
}

/* Même hauteur d'illustration partout (celle de l'animation des listes) : titres alignés sur une ligne. */
@media (min-width: 560px) {
  .community-card__visual {
    aspect-ratio: 16 / 11;
  }

  .community-card__visual > * {
    width: 100%;
  }
}

.community-card__title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  font-size: var(--pm-text-xl);
  font-weight: 800;
}

.community-card__title .v-icon {
  color: rgb(var(--v-theme-primaryText));
}

.community-card__text {
  font-size: var(--pm-text-md);
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

/* ---------- Pourquoi la communauté ---------- */
.community__why {
  max-width: 820px;
  margin: 0 auto;
  padding: 64px 24px 24px;
  text-align: center;
}

.community__why-title {
  font-size: clamp(1.9rem, 3.6vw, 2.7rem) !important;
}

.community__why-text {
  margin: 16px auto 0;
  max-width: 700px;
  font-size: var(--pm-text-lg);
  line-height: 1.7;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.community__wall {
  display: flex;
  justify-content: center;
  margin: 36px 0 10px;
}

.community__wall-item {
  margin: 0 -8px;
}

.community__wall-photo {
  display: block;
  width: 72px;
  height: 72px;
  object-fit: cover;
  border: 3px solid rgb(var(--v-theme-pmWhite));
  border-radius: var(--pm-radius-lg);
  box-shadow: var(--pm-shadow-md);
  transition: translate 0.2s ease;
}

.community__wall-photo:hover {
  translate: 0 -6px;
}

.community__wall-caption {
  margin: 14px 0 24px;
  font-size: var(--pm-text-md);
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

@media (max-width: 1023px) {
  .community__cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 559px) {
  .community__band {
    padding: 56px 16px 80px;
  }

  .community__title {
    font-size: var(--pm-text-3xl) !important;
  }

  .community__lead {
    font-size: var(--pm-text-lg);
  }

  .community__cards {
    grid-template-columns: 1fr;
    gap: 16px;
    margin-top: 32px;
  }

  .community__why {
    padding-top: 56px;
  }

  .community__why-title {
    font-size: var(--pm-text-3xl) !important;
  }

  .community__wall-item {
    margin: 0 -7px;
  }

  .community__wall-photo {
    width: 52px;
    height: 52px;
  }
}
</style>
