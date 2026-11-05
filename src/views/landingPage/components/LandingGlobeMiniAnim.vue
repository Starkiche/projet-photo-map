<template>
  <!-- Bloc « Explorez votre monde en 3D » de /bienvenue : un petit globe qui tourne (la carte du monde
       défile dans un disque ombré pour donner le relief), avec des vignettes de photos posées sur
       leur ville. Le grand globe, lui, est sous l'intro de la page (LandingGlobeAnim). -->
  <div class="gm-anim" aria-hidden="true">
    <div class="gm-anim__orbit" />
    <div class="gm-anim__globe">
      <!-- La carte (SVG figé) ne fait que glisser ; les vignettes sont à part, en HTML, et pulsent
           chacune de leur côté. Animer les vignettes dans le SVG obligeait le navigateur à redessiner
           toute la carte à chaque image (la page saccadait). -->
      <div class="gm-anim__track">
        <div v-for="copy in 2" :key="copy" class="gm-anim__copy">
          <svg class="gm-anim__map" viewBox="0 0 720 360" preserveAspectRatio="none">
            <path :d="LAND_PATH" class="gm-anim__land" />
          </svg>
          <span
            v-for="(pin, i) in PINS"
            :key="pin.name"
            class="gm-anim__pin"
            :style="{ left: `${(pin.x / 720) * 100}%`, top: `${(pin.y / 360) * 100}%`, animationDelay: `${-i * 0.7}s` }"
          >
            <img :src="pin.photo" alt="" />
          </span>
        </div>
      </div>
      <div class="gm-anim__shade" />
    </div>
    <div class="gm-anim__shadow" />
  </div>
</template>

<script setup lang="ts">
import { GLOBE_LAND } from './globeLand'
import { landingThumb } from './landingAnim'

// Carte « plate » (longitude → x, latitude → y, 2 unités par degré). Un contour qui passe la ligne de
// changement de date est déroulé au lieu de traverser toute la carte : il déborde sur la copie
// voisine, qui le prolonge.
const LAND_PATH = GLOBE_LAND.split(';')
  .map((ring) => {
    const values = ring.split(',').map(Number)
    let x = 0
    let y = 0
    let shift = 0
    let previous = 0
    const points: string[] = []
    for (let i = 0; i < values.length; i += 2) {
      x += values[i]!
      y += values[i + 1]!
      const lon = x / 10 + shift
      if (i > 0 && lon - previous > 180) shift -= 360
      if (i > 0 && lon - previous < -180) shift += 360
      const unwrapped = x / 10 + shift
      previous = unwrapped
      points.push(`${((unwrapped + 180) * 2).toFixed(1)},${((90 - y / 10) * 2).toFixed(1)}`)
    }
    return `M${points.join('L')}Z`
  })
  .join('')

const CITIES = [
  { name: 'Paris', lat: 48.86, lon: 2.35 },
  { name: 'Marrakech', lat: 31.63, lon: -8 },
  { name: 'Le Cap', lat: -33.92, lon: 18.42 },
  { name: 'Istanbul', lat: 41.01, lon: 28.98 },
  { name: 'Katmandou', lat: 27.72, lon: 85.32 },
  { name: 'Bali', lat: -8.4, lon: 115.19 },
  { name: 'Tokyo', lat: 35.68, lon: 139.69 },
  { name: 'Sydney', lat: -33.87, lon: 151.21 },
  { name: 'San Francisco', lat: 37.77, lon: -122.42 },
  { name: 'New York', lat: 40.71, lon: -74 },
  { name: 'Cuzco', lat: -13.53, lon: -71.97 },
  { name: 'Rio', lat: -22.9, lon: -43.2 }
]
const PINS = CITIES.map((city, i) => ({
  ...city,
  x: (city.lon + 180) * 2,
  y: (90 - city.lat) * 2,
  photo: landingThumb(i * 2 + 3)
}))
</script>

<style scoped>
.gm-anim {
  position: relative;
  width: 100%;
  max-width: 460px;
  aspect-ratio: 1;
  margin: 0 auto;
  container-type: inline-size;
}

/* Globe : la carte (deux copies côte à côte) défile en boucle dans un disque. */
.gm-anim__globe {
  position: absolute;
  left: 12%;
  top: 10%;
  width: 76%;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: 50%;
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 14%, rgb(var(--v-theme-pmWhite)));
}

.gm-anim__track {
  display: flex;
  width: 400%;
  height: 100%;
  animation: gm-spin 36s linear infinite;
  will-change: transform;
}

.gm-anim__copy {
  position: relative;
  flex: 0 0 50%;
  height: 100%;
}

.gm-anim__map {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.gm-anim__land {
  fill: rgb(var(--v-theme-primary));
  stroke: rgb(var(--v-theme-primary));
  stroke-width: 0.6;
  stroke-linejoin: round;
}

/* Vignette ronde centrée sur sa ville : 34 unités de carte sur 720 de large (anneau blanc de 3). */
.gm-anim__pin {
  position: absolute;
  width: 4.72%;
  aspect-ratio: 1;
  margin: -2.36% 0 0 -2.36%;
  padding: 0.42%;
  border-radius: 50%;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-strong);
  animation: gm-pop 4.2s ease-in-out infinite;
}

.gm-anim__pin img {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}

/* Relief : reflet en haut à gauche, bord assombri. */
.gm-anim__shade {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background:
    radial-gradient(circle at 32% 28%, rgba(var(--v-theme-pmWhite), var(--pm-alpha-50)), transparent 42%),
    radial-gradient(circle at 50% 50%, transparent 55%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)) 100%);
  box-shadow: var(--pm-ring);
  pointer-events: none;
}

/* Anneau en pointillés autour du globe, et ombre portée au sol. */
.gm-anim__orbit {
  position: absolute;
  left: 2%;
  top: 33%;
  width: 96%;
  height: 30%;
  border: 0.4cqw dashed rgba(var(--v-theme-primary), var(--pm-alpha-35));
  border-radius: 50%;
  rotate: -12deg;
}

.gm-anim__shadow {
  position: absolute;
  left: 25%;
  bottom: 4%;
  width: 50%;
  height: 5%;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgba(var(--v-theme-pmBlack), var(--pm-alpha-18)), transparent);
}

@keyframes gm-spin {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(-50%);
  }
}

@keyframes gm-pop {
  0%,
  70%,
  100% {
    transform: scale(1);
  }
  80% {
    transform: scale(1.25);
  }
}

@media (prefers-reduced-motion: reduce) {
  .gm-anim__track,
  .gm-anim__pin {
    animation: none;
  }
}
</style>
