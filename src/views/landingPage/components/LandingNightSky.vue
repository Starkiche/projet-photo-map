<template>
  <!-- Ciel nocturne fixe derrière la page : trois couches d'étoiles (petites / moyennes / grosses)
       qui scintillent à des rythmes différents, et une étoile filante de temps en temps. Tout en
       CSS : chaque couche est un seul point de 1 à 2 px démultiplié par `box-shadow`. -->
  <div class="night-sky" aria-hidden="true">
    <div class="night-sky__stars night-sky__stars--small" :style="{ boxShadow: small }" />
    <div class="night-sky__stars night-sky__stars--medium" :style="{ boxShadow: medium }" />
    <div class="night-sky__stars night-sky__stars--large" :style="{ boxShadow: large }" />
    <div class="night-sky__shooting" />
    <div class="night-sky__shooting night-sky__shooting--late" />
  </div>
</template>

<script setup lang="ts">import { PALETTE, paletteRgba } from '@/assets/styles/palette'

// Positions en vw / vh : le ciel couvre l'écran quelle que soit sa taille. Tirées une seule fois
// par affichage de la page.
const stars = (count: number, colors: string[]) =>
  Array.from({ length: count }, () => {
    const color = colors[Math.floor(Math.random() * colors.length)]
    return `${(Math.random() * 100).toFixed(2)}vw ${(Math.random() * 100).toFixed(2)}vh ${color}`
  }).join(', ')

const small = stars(220, [paletteRgba('pmWhite', 0.75), paletteRgba('pmWater', 0.6)])
const medium = stars(70, [PALETTE.pmWhite, PALETTE.pmSilver, PALETTE.pmCream])
const large = stars(18, [PALETTE.pmWhite, PALETTE.pmWater])
</script>

<style scoped>
.night-sky {
  position: fixed;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
  background:
    radial-gradient(ellipse at 20% 0%, rgba(var(--v-theme-pmMapBlue), var(--pm-alpha-35)) 0%, transparent 55%),
    radial-gradient(ellipse at 85% 100%, rgba(var(--v-theme-pmPlum), var(--pm-alpha-35)) 0%, transparent 50%),
    linear-gradient(180deg, rgb(var(--v-theme-pmNight)) 0%, rgb(var(--v-theme-pmNight)) 55%, rgb(var(--v-theme-pmNight)) 100%);
}

.night-sky__stars {
  position: absolute;
  top: 0;
  left: 0;
  border-radius: 50%;
  background: transparent;
}

.night-sky__stars--small {
  width: 1px;
  height: 1px;
  animation: night-twinkle 5s ease-in-out infinite;
}

.night-sky__stars--medium {
  width: 2px;
  height: 2px;
  animation: night-twinkle 7s ease-in-out 1.5s infinite;
}

.night-sky__stars--large {
  width: 3px;
  height: 3px;
  filter: drop-shadow(0 0 3px rgba(var(--v-theme-pmWhite), var(--pm-alpha-75)));
  animation: night-twinkle 9s ease-in-out 3s infinite;
}

@keyframes night-twinkle {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: var(--pm-alpha-35);
  }
}

/* Étoile filante : une traînée qui traverse le haut du ciel en diagonale, puis rien pendant
   plusieurs secondes. */
.night-sky__shooting {
  position: absolute;
  top: 12%;
  left: 65%;
  width: 140px;
  height: 2px;
  border-radius: 2px;
  background: linear-gradient(90deg, rgba(var(--v-theme-pmWhite), var(--pm-alpha-90)), transparent);
  opacity: 0;
  transform: rotate(-30deg);
  animation: night-shooting 11s ease-out 2s infinite;
}

.night-sky__shooting--late {
  top: 30%;
  left: 30%;
  animation-duration: 17s;
  animation-delay: 8s;
}

@keyframes night-shooting {
  0% {
    opacity: 0;
    transform: rotate(-30deg) translateX(0);
  }
  2% {
    opacity: 1;
  }
  8%,
  100% {
    opacity: 0;
    transform: rotate(-30deg) translateX(-420px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .night-sky__stars {
    animation: none;
  }

  .night-sky__shooting {
    display: none;
  }
}
</style>
