<template>
  <div class="not-allowed">
    <!-- Accès refusé (page réservée, ex. administration) : même univers que la page introuvable —
         un itinéraire en pointillés arrêté par un cadenas, derrière un grand « 403 ». -->
    <div class="not-allowed__card">
      <div class="not-allowed__visual" aria-hidden="true">
        <span class="not-allowed__code">403</span>
        <svg class="not-allowed__map" viewBox="0 0 320 180" fill="none">
          <!-- Courbes de niveau, façon carte -->
          <path class="not-allowed__contour" d="M10 140 C 70 110, 120 160, 190 128 S 300 110, 312 70" />
          <path class="not-allowed__contour" d="M8 98 C 60 70, 110 118, 170 90 S 270 60, 314 32" />
          <!-- Itinéraire jusqu'au cadenas, puis la suite interdite (estompée) -->
          <path class="not-allowed__route" d="M40 128 C 80 128, 96 92, 136 92" />
          <path class="not-allowed__route not-allowed__route--blocked" d="M184 92 C 224 92, 240 54, 284 54" />
          <!-- Départ -->
          <circle class="not-allowed__start" cx="40" cy="128" r="7" />
          <circle class="not-allowed__start-ring" cx="40" cy="128" r="13" />
          <!-- Arrivée hors d'atteinte -->
          <circle class="not-allowed__end" cx="284" cy="54" r="7" />
        </svg>
        <!-- Cadenas au milieu du chemin -->
        <div class="not-allowed__lock">
          <v-icon :icon="mdiLockOutline" size="32" />
        </div>
      </div>

      <h1 class="not-allowed__title">Accès réservé</h1>
      <p class="not-allowed__text">
        Cette page est réservée à certains comptes. Si vous pensez que c'est une erreur,
        <RouterLink :to="{ name: RouteName.CONTACT }" class="not-allowed__link">contactez-nous</RouterLink>.
      </p>

      <div class="not-allowed__actions">
        <PmBtn text="Retour à l'accueil" :icon="mdiHomeOutline" @click="goHome" />
        <PmBtn variant="outline" text="Page précédente" :icon="mdiArrowLeft" @click="goBack" />
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import RouteName from '@/router/RouteName'
import { useLoaderStore } from '@/stores/loaderStore'
import { mdiArrowLeft, mdiHomeOutline, mdiLockOutline } from '@mdi/js'
import { onMounted } from 'vue'
import { RouterLink, useRouter } from 'vue-router'

const router = useRouter()
const { homeRoute } = useHomeRoute()

// Page statique : rien à charger, l'écran de chargement du routeur est masqué tout de suite.
onMounted(() => useLoaderStore().hide())

const goHome = () => {
  router.push(homeRoute())
}

// Pas de page précédente dans l'appli (lien ouvert directement) : l'accueil.
const goBack = () => {
  if (window.history.state?.back) router.back()
  else goHome()
}
</script>

<style scoped>
.not-allowed {
  display: grid;
  place-items: center;
  min-height: calc(100vh - 140px);
  padding: 32px 16px;
}

.not-allowed__card {
  width: 100%;
  max-width: 560px;
  text-align: center;
}

.not-allowed__visual {
  position: relative;
  width: 100%;
  max-width: 420px;
  aspect-ratio: 16 / 9;
  margin: 0 auto 28px;
}

/* Grand « 403 » en filigrane derrière la carte */
.not-allowed__code {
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

.not-allowed__map {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.not-allowed__contour {
  stroke: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  stroke-width: 1.5;
}

.not-allowed__route {
  stroke: rgb(var(--v-theme-primary));
  stroke-width: 3.5;
  stroke-linecap: round;
  stroke-dasharray: 2 10;
  animation: not-allowed-march 1.6s linear infinite;
}

/* Au-delà du cadenas : chemin figé et estompé */
.not-allowed__route--blocked {
  stroke: rgba(var(--v-theme-on-surface), var(--pm-alpha-25));
  animation: none;
}

.not-allowed__start {
  fill: rgb(var(--v-theme-primary));
}

.not-allowed__start-ring {
  stroke: rgb(var(--v-theme-primary));
  stroke-width: 2;
  opacity: var(--pm-alpha-35);
  transform-origin: 40px 128px;
  animation: not-allowed-pulse 2.4s ease-out infinite;
}

.not-allowed__end {
  fill: rgba(var(--v-theme-on-surface), var(--pm-alpha-25));
}

/* Cadenas posé sur le chemin (centre de l'image), qui « refuse » de temps en temps */
.not-allowed__lock {
  position: absolute;
  left: 50%;
  top: 51%;
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  border-radius: 50%;
  color: rgb(var(--v-theme-pmWhite));
  background: rgb(var(--v-theme-error));
  box-shadow:
    var(--pm-ring-focus), var(--pm-shadow-strong);
  transform: translate(-50%, -50%);
  animation: not-allowed-shake 3.2s ease-in-out infinite;
}

.not-allowed__title {
  margin: 0 0 10px;
  font-size: clamp(1.5rem, 4.5vw, 2rem);
  font-weight: 800;
  line-height: 1.2;
}

.not-allowed__text {
  max-width: 440px;
  margin: 0 auto 26px;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  line-height: 1.55;
}

.not-allowed__link {
  color: rgb(var(--v-theme-primaryText));
  font-weight: 700;
}

.not-allowed__actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 10px;
}

@keyframes not-allowed-march {
  to {
    stroke-dashoffset: -24;
  }
}

@keyframes not-allowed-pulse {
  0% {
    transform: scale(0.6);
    opacity: var(--pm-alpha-50);
  }
  100% {
    transform: scale(1.6);
    opacity: 0;
  }
}

/* Petit « non » de la tête toutes les 3 s */
@keyframes not-allowed-shake {
  0%,
  80%,
  100% {
    transform: translate(-50%, -50%) rotate(0);
  }
  84% {
    transform: translate(-50%, -50%) rotate(-10deg);
  }
  88% {
    transform: translate(-50%, -50%) rotate(9deg);
  }
  92% {
    transform: translate(-50%, -50%) rotate(-6deg);
  }
  96% {
    transform: translate(-50%, -50%) rotate(3deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .not-allowed__route,
  .not-allowed__start-ring,
  .not-allowed__lock {
    animation: none;
  }
}
</style>
