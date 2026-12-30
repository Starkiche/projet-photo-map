<template>
  <!-- Fin de /bienvenue : grand bandeau sombre sur un mur de photos, quelques chiffres qui défilent et
       l'inscription. -->
  <section class="final-cta">
    <div class="final-cta__mosaic" aria-hidden="true">
      <LandingDeferred :height="[400, 400]"><img v-for="(src, i) in mosaic" :key="i" :src="src" alt="" /></LandingDeferred>
    </div>
    <div class="final-cta__shade" />

    <div class="final-cta__content">
      <h2 v-reveal class="final-cta__title">Votre prochain souvenir commence ici</h2>
      <p v-reveal="100" class="final-cta__text">
        Créez votre compte, déposez vos premières photos : elles trouvent tout de suite leur place sur la carte.
      </p>

      <div v-reveal="200" class="final-cta__figures">
        <div class="final-cta__figure">
          <span class="final-cta__number"><CountUp :to="10" /> Go</span>
          <span class="final-cta__label">offerts pour vos photos et vidéos</span>
        </div>
        <div class="final-cta__figure">
          <span class="final-cta__number"><CountUp :from="100" :to="0" /></span>
          <span class="final-cta__label">publicité, nulle part</span>
        </div>
        <div class="final-cta__figure">
          <span class="final-cta__number">∞</span>
          <span class="final-cta__label">albums, autant que vous voulez</span>
        </div>
      </div>

      <div v-reveal="300" class="final-cta__actions">
        <span class="final-cta__note" aria-hidden="true">
          c'est gratuit !
          <svg viewBox="0 0 60 40" class="final-cta__note-arrow">
            <path d="M4 6 C 22 4, 40 12, 50 30" />
            <path d="M40 27 L 50 31 L 52 20" />
          </svg>
        </span>
        <PmBtn size="lg" text="S'inscrire" @click="emit('register')" />
        <PmBtn variant="outline" size="lg" text="Se connecter" class="final-cta__login" @click="emit('login')" />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import '@fontsource/caveat/500.css'
import { landingThumb } from './landingAnim'
import LandingDeferred from './LandingDeferred.vue'
import { vReveal } from './landingMotion'
import CountUp from '@/components/app/CountUp.vue'

const emit = defineEmits<{ register: []; login: [] }>()

const mosaic = Array.from({ length: 18 }, (_, i) => landingThumb(i * 2 + 3))
</script>

<style scoped>
.final-cta {
  position: relative;
  overflow: hidden;
  margin: 48px auto 0;
  max-width: 1300px;
  border-radius: var(--pm-radius-xl);
  color: rgb(var(--v-theme-pmWhite));
  text-align: center;
}

.final-cta__mosaic {
  position: absolute;
  inset: -20px;
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 8px;
  rotate: -4deg;
  scale: 1.12;
}

.final-cta__mosaic img {
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  border-radius: var(--pm-radius-md);
}

.final-cta__shade {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 50% 40%, rgba(var(--v-theme-pmForestDeep), var(--pm-alpha-75)), rgba(var(--v-theme-pmForestDeep), var(--pm-alpha-90)) 70%),
    rgba(var(--v-theme-pmForestDeep), var(--pm-alpha-35));
}

.final-cta__content {
  position: relative;
  padding: 88px 24px 80px;
}

.final-cta__title {
  max-width: 820px;
  margin: 0 auto;
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: clamp(2.2rem, 5vw, 3.6rem);
  font-weight: 700;
  line-height: 1.08;
  letter-spacing: -0.02em;
}

.final-cta__text {
  max-width: 600px;
  margin: 18px auto 0;
  font-size: var(--pm-text-xl);
  line-height: 1.6;
  opacity: var(--pm-alpha-90);
}

.final-cta__figures {
  display: flex;
  justify-content: center;
  gap: clamp(24px, 6vw, 72px);
  margin: 48px auto 0;
}

.final-cta__figure {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  max-width: 180px;
}

.final-cta__number {
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: clamp(2.6rem, 6vw, 4rem);
  font-weight: 700;
  line-height: 1;
  color: rgb(var(--v-theme-pmLeaf));
}

.final-cta__label {
  font-size: var(--pm-text-md);
  line-height: 1.4;
  opacity: var(--pm-alpha-75);
}

.final-cta__actions {
  position: relative;
  display: inline-flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 14px;
  margin-top: 56px;
}

.final-cta__login {
  color: rgb(var(--v-theme-pmWhite)) !important;
  border-color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-75)) !important;
}

/* Petit mot écrit à la main, flèche vers « S'inscrire ». */
.final-cta__note {
  position: absolute;
  right: 100%;
  bottom: 70%;
  margin-right: -4px;
  font-family: 'Caveat', cursive;
  font-size: var(--pm-text-3xl);
  font-weight: 500;
  white-space: nowrap;
  color: rgb(var(--v-theme-pmLeaf));
  rotate: -8deg;
}

.final-cta__note-arrow {
  display: block;
  width: 54px;
  margin: -4px 0 0 auto;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}

@media (max-width: 559px) {
  .final-cta {
    margin-inline: 12px;
    border-radius: var(--pm-radius-xl);
  }

  .final-cta__content {
    padding: 64px 18px 56px;
  }

  .final-cta__mosaic {
    grid-template-columns: repeat(4, 1fr);
  }

  .final-cta__figures {
    flex-direction: column;
    align-items: center;
    gap: 28px;
  }

  .final-cta__note {
    position: static;
    width: 100%;
    margin: 0 0 -4px;
    rotate: -4deg;
  }

  .final-cta__note-arrow {
    display: none;
  }
}
</style>
