<template>
  <div class="not-found">
    <!-- Page introuvable : un itinéraire en pointillés qui part d'un repère et se perd vers un point
         d'interrogation, derrière un grand « 404 » ; puis retour à l'accueil ou page précédente. -->
    <div class="not-found__card">
      <div class="not-found__visual" aria-hidden="true">
        <span class="not-found__code">404</span>
        <svg class="not-found__map" viewBox="0 0 320 180" fill="none">
          <!-- Courbes de niveau, façon carte -->
          <path class="not-found__contour" d="M10 140 C 70 110, 120 160, 190 128 S 300 110, 312 70" />
          <path class="not-found__contour" d="M8 98 C 60 70, 110 118, 170 90 S 270 60, 314 32" />
          <!-- Itinéraire qui se perd -->
          <path class="not-found__route" d="M44 132 C 90 132, 92 70, 140 78 S 196 140, 236 104 S 262 46, 276 50" />
          <!-- Départ -->
          <circle class="not-found__start" cx="44" cy="132" r="7" />
          <circle class="not-found__start-ring" cx="44" cy="132" r="13" />
        </svg>
        <!-- Arrivée : repère avec un point d'interrogation -->
        <div class="not-found__pin">
          <v-icon :icon="mdiMapMarkerQuestion" size="52" />
        </div>
      </div>

      <h1 class="not-found__title">Cette page s'est perdue en route</h1>
      <p class="not-found__text">
        Le lien est peut-être erroné, ou la page n'existe plus. Pas de panique : on vous ramène sur le bon chemin.
      </p>

      <div class="not-found__actions">
        <PmBtn text="Retour à l'accueil" :icon="mdiHomeOutline" @click="goHome" />
        <PmBtn variant="outline" text="Page précédente" :icon="mdiArrowLeft" @click="goBack" />
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { useLoaderStore } from '@/stores/loaderStore'
import { mdiArrowLeft, mdiHomeOutline, mdiMapMarkerQuestion } from '@mdi/js'
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()
const { homeRoute } = useHomeRoute()

const goHome = () => {
  router.push(homeRoute())
}

// Pas de page précédente dans l'appli (lien ouvert directement) : l'accueil.
const goBack = () => {
  if (window.history.state?.back) router.back()
  else goHome()
}

onMounted(() => {
  useLoaderStore().hide()
})
</script>

<style scoped>
.not-found {
  display: grid;
  place-items: center;
  min-height: calc(100vh - 140px);
  padding: 32px 16px;
}

.not-found__card {
  width: 100%;
  max-width: 560px;
  text-align: center;
}

.not-found__visual {
  position: relative;
  width: 100%;
  max-width: 420px;
  aspect-ratio: 16 / 9;
  margin: 0 auto 28px;
}

/* Grand « 404 » en filigrane derrière la carte */
.not-found__code {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: clamp(5.5rem, 22vw, 9rem);
  font-weight: 900;
  letter-spacing: -0.04em;
  line-height: 1;
  color: rgba(var(--v-theme-primaryText), var(--pm-alpha-12));
  user-select: none;
}

.not-found__map {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.not-found__contour {
  stroke: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  stroke-width: 1.5;
}

.not-found__route {
  stroke: rgb(var(--v-theme-primary));
  stroke-width: 3.5;
  stroke-linecap: round;
  stroke-dasharray: 2 10;
  animation: not-found-march 1.6s linear infinite;
}

.not-found__start {
  fill: rgb(var(--v-theme-primary));
}

.not-found__start-ring {
  stroke: rgb(var(--v-theme-primary));
  stroke-width: 2;
  opacity: var(--pm-alpha-35);
  transform-origin: 44px 132px;
  animation: not-found-pulse 2.4s ease-out infinite;
}

/* Repère d'arrivée (en haut à droite, au bout de l'itinéraire), qui flotte et hésite */
.not-found__pin {
  position: absolute;
  right: 6%;
  top: 2%;
  color: rgb(var(--v-theme-error));
  filter: drop-shadow(0 6px 8px rgba(var(--v-theme-pmBlack), var(--pm-alpha-18)));
  animation: not-found-float 3s ease-in-out infinite;
}

.not-found__title {
  margin: 0 0 10px;
  font-size: clamp(1.5rem, 4.5vw, 2rem);
  font-weight: 800;
  line-height: 1.2;
}

.not-found__text {
  max-width: 440px;
  margin: 0 auto 26px;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  line-height: 1.55;
}

.not-found__actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 10px;
}

@keyframes not-found-march {
  to {
    stroke-dashoffset: -24;
  }
}

@keyframes not-found-pulse {
  0% {
    transform: scale(0.6);
    opacity: var(--pm-alpha-50);
  }
  100% {
    transform: scale(1.6);
    opacity: 0;
  }
}

@keyframes not-found-float {
  0%,
  100% {
    transform: translateY(0) rotate(-4deg);
  }
  50% {
    transform: translateY(-8px) rotate(4deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .not-found__route,
  .not-found__start-ring,
  .not-found__pin {
    animation: none;
  }
}
</style>
