<template>
  <!-- Bloc « adresses » de /bienvenue : des pastilles de types d'adresse (aux couleurs de l'appli)
       flottent autour d'un écran (ordinateur sur PC, téléphone sur mobile), puis plongent l'une après
       l'autre dedans où elles deviennent un repère sur la carte. Boucle en CSS, en pause hors de
       l'écran. -->
  <div
    ref="rootRef"
    class="adr-anim"
    :class="{ 'adr-anim--paused': !inView, 'adr-anim--phone': mobile }"
    aria-hidden="true"
  >
    <!-- Ordinateur -->
    <div v-if="!mobile" class="adr-anim__laptop">
      <div class="adr-anim__laptop-screen">
        <div class="adr-anim__appbar">
          <span class="adr-anim__appbar-dot" />
          <span class="adr-anim__appbar-dot" />
          <span class="adr-anim__appbar-dot" />
          <span class="adr-anim__appbar-title">Mes adresses</span>
        </div>
        <div class="adr-anim__laptop-body">
          <div class="adr-anim__sidebar">
            <span v-for="w in [70, 52, 64, 44, 58]" :key="w" :style="{ width: `${w}%` }" />
          </div>
          <MapBackground class="adr-anim__map" />
        </div>
      </div>
      <div class="adr-anim__laptop-base" />
    </div>

    <!-- Téléphone -->
    <div v-else class="adr-anim__phone">
      <div class="adr-anim__phone-screen">
        <span class="adr-anim__phone-notch" />
        <MapBackground class="adr-anim__map" />
      </div>
    </div>

    <!-- Repères posés sur la carte, puis pastilles volantes (dessinées par-dessus) -->
    <span v-for="(item, i) in items" :key="`pin-${item.type}`" class="adr-anim__pin" :style="itemStyle(item, i)">
      <v-icon :icon="item.icon" />
    </span>
    <span v-for="(item, i) in items" :key="`badge-${item.type}`" class="adr-anim__badge" :style="itemStyle(item, i)">
      <span class="adr-anim__badge-inner">
        <v-icon :icon="item.icon" />
      </span>
    </span>
  </div>
</template>

<script setup lang="ts">
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import { ADRESSE_TYPE } from '@/views/adressesPage/interfaces/IAdresseType'
import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'
import { PALETTE } from '@/assets/styles/palette'

// Carte stylisée (îlots, parc, rivière, avenues), recadrée pour remplir l'écran.
const MapBackground = defineComponent(
  () => () =>
    h('svg', { viewBox: '0 0 200 130', preserveAspectRatio: 'xMidYMid slice' }, [
      h('rect', { width: 200, height: 130, fill: PALETTE.pmPaper }),
      h('path', { d: 'M120 0 C 130 30 150 40 200 38 L200 0 Z', fill: PALETTE.pmMint }),
      h('path', { d: 'M0 96 C 30 88 50 110 80 100 S 120 120 130 130 L0 130 Z', fill: PALETTE.pmMint }),
      h('path', {
        d: 'M-5 40 C 40 50 70 30 105 55 S 160 90 205 80',
        fill: 'none',
        stroke: PALETTE.pmWater,
        'stroke-width': 7,
        'stroke-linecap': 'round'
      }),
      ...[
        'M0 20 L200 30',
        'M0 75 L200 62',
        'M40 0 L58 130',
        'M150 0 L130 130',
        'M95 0 L100 130',
        'M0 115 L200 105'
      ].map((d) => h('path', { d, stroke: PALETTE.pmWhite, 'stroke-width': 4, fill: 'none' })),
      h('path', { d: 'M0 50 L200 118', stroke: PALETTE.pmHoney, 'stroke-width': 5, fill: 'none' })
    ])
)

interface IFlyingItem {
  type: ADRESSE_TYPE
  icon: string
  color: string
  // Départ autour de l'écran et arrivée sur sa carte, en % du bloc.
  from: [number, number]
  to: [number, number]
}

type IRoute = [ADRESSE_TYPE, [number, number], [number, number]][]

// Ordinateur centré : carte entre x 33–81 % et y 20–72 % du bloc.
const laptopRoute: IRoute = [
  [ADRESSE_TYPE.RESTAURANT, [7, 20], [40, 38]],
  [ADRESSE_TYPE.BAR, [93, 14], [62, 28]],
  [ADRESSE_TYPE.HOTEL, [50, 92], [72, 60]],
  [ADRESSE_TYPE.CAFE, [6, 58], [38, 62]],
  [ADRESSE_TYPE.MUSEE, [66, 8], [52, 46]],
  [ADRESSE_TYPE.PLAGE, [14, 88], [76, 40]],
  [ADRESSE_TYPE.PIZZERIA, [94, 62], [58, 66]],
  [ADRESSE_TYPE.GLACIER, [32, 8], [46, 24]]
]

// Téléphone centré dans un bloc carré : écran entre x 33–67 % et y 13–87 %.
const phoneRoute: IRoute = [
  [ADRESSE_TYPE.RESTAURANT, [13, 14], [44, 30]],
  [ADRESSE_TYPE.BAR, [87, 12], [58, 24]],
  [ADRESSE_TYPE.HOTEL, [13, 86], [52, 76]],
  [ADRESSE_TYPE.CAFE, [11, 50], [42, 52]],
  [ADRESSE_TYPE.MUSEE, [89, 38], [59, 42]],
  [ADRESSE_TYPE.PLAGE, [87, 86], [58, 64]],
  [ADRESSE_TYPE.PIZZERIA, [12, 68], [41, 70]],
  [ADRESSE_TYPE.GLACIER, [89, 62], [51, 37]]
]

const { mobile } = useDisplay()

const items = computed<IFlyingItem[]>(() =>
  (mobile.value ? phoneRoute : laptopRoute).map(([type, from, to]) => {
    const config = getAdresseTypeConfig(type)
    return { type, icon: config.icon, color: config.hexColor, from, to }
  })
)

const CYCLE = 9.6
// Délais négatifs : la scène démarre déjà en mouvement (pastilles en vol, repères posés).
const itemStyle = (item: IFlyingItem, i: number) => ({
  '--color': item.color,
  '--fx': `${item.from[0]}%`,
  '--fy': `${item.from[1]}%`,
  '--tx': `${item.to[0]}%`,
  '--ty': `${item.to[1]}%`,
  '--delay': `${-((i * CYCLE) / items.value.length)}s`,
  '--cycle': `${CYCLE}s`
})

// Animation en pause tant que le bloc n'est pas à l'écran.
const rootRef = ref<HTMLElement>()
const inView = ref(false)
let observer: IntersectionObserver | null = null
onMounted(() => {
  observer = new IntersectionObserver(([entry]) => (inView.value = !!entry?.isIntersecting), { threshold: 0.1 })
  if (rootRef.value) observer.observe(rootRef.value)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<style scoped>
.adr-anim {
  position: relative;
  width: 100%;
  max-width: 580px;
  margin: 0 auto;
  aspect-ratio: 16 / 10.5;
  /* Fond transparent : seuls l'écran, les pastilles et les repères se détachent sur la page. */
  overflow: hidden;
  container-type: inline-size;
}

/* ---------- Ordinateur ---------- */
.adr-anim__laptop {
  position: absolute;
  left: 17%;
  top: 12%;
  width: 66%;
}

.adr-anim__laptop-screen {
  aspect-ratio: 16 / 10;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1.4cqw solid rgb(var(--v-theme-pmInk));
  border-radius: 2cqw;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-cqw-float);
}

.adr-anim__laptop-base {
  width: 116%;
  height: 2.2cqw;
  margin-left: -8%;
  border-radius: 0 0 2cqw 2cqw;
  background: linear-gradient(rgb(var(--v-theme-pmSilver)), rgb(var(--v-theme-pmGray)));
  box-shadow: var(--pm-shadow-cqw);
}

.adr-anim__appbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 0.8cqw;
  height: 4.2cqw;
  padding: 0 1.4cqw;
  border-bottom: 1px solid rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
}

.adr-anim__appbar-dot {
  width: 1cqw;
  height: 1cqw;
  border-radius: 50%;
  background: rgb(var(--v-theme-pmSilver));
}

.adr-anim__appbar-title {
  margin-left: 1.2cqw;
  font-size: 1.6cqw;
  font-weight: 700;
  color: rgb(var(--v-theme-pmForest));
}

.adr-anim__laptop-body {
  flex: 1;
  display: flex;
  min-height: 0;
}

.adr-anim__sidebar {
  width: 22%;
  display: flex;
  flex-direction: column;
  gap: 1.3cqw;
  padding: 1.6cqw 1.4cqw;
  border-right: 1px solid rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
}

.adr-anim__sidebar span {
  height: 1cqw;
  border-radius: 1cqw;
  background: rgb(var(--v-theme-pmMist));
}

.adr-anim__map {
  flex: 1;
  display: block;
  width: 100%;
  height: 100%;
  min-width: 0;
}

/* ---------- Téléphone ---------- */
.adr-anim__phone {
  position: absolute;
  left: 71%;
  top: 36%;
  width: 18%;
  aspect-ratio: 9 / 18.5;
  padding: 0.9cqw;
  border-radius: 3.4cqw;
  background: rgb(var(--v-theme-pmInk));
  box-shadow: var(--pm-shadow-cqw-float);
}

.adr-anim__phone-screen {
  position: relative;
  height: 100%;
  overflow: hidden;
  border-radius: 2.6cqw;
  background: rgb(var(--v-theme-pmWhite));
}

.adr-anim__phone-notch {
  position: absolute;
  top: 0.8cqw;
  left: 50%;
  z-index: 1;
  width: 36%;
  height: 1.6cqw;
  border-radius: 1cqw;
  background: rgb(var(--v-theme-pmInk));
  transform: translateX(-50%);
}

/* Mobile : le téléphone seul, centré dans un bloc carré, tout est deux fois plus grand. */
.adr-anim--phone {
  aspect-ratio: 1;
  max-width: 380px;
}

.adr-anim--phone .adr-anim__phone {
  left: 31%;
  top: 11%;
  width: 38%;
  padding: 1.8cqw;
  border-radius: 6.8cqw;
}

.adr-anim--phone .adr-anim__phone-screen {
  border-radius: 5.2cqw;
}

.adr-anim--phone .adr-anim__phone-notch {
  top: 1.6cqw;
  height: 3.2cqw;
  border-radius: 2cqw;
}

.adr-anim--phone .adr-anim__badge {
  width: 13cqw;
  height: 13cqw;
}

.adr-anim--phone .adr-anim__badge-inner .v-icon {
  font-size: 6.6cqw;
}

.adr-anim--phone .adr-anim__pin {
  width: 7.4cqw;
  height: 7.4cqw;
  border-width: 0.5cqw;
}

.adr-anim--phone .adr-anim__pin .v-icon {
  font-size: 4cqw;
}

/* ---------- Pastilles volantes ---------- */
.adr-anim__badge,
.adr-anim__pin {
  position: absolute;
  left: var(--tx);
  top: var(--ty);
  translate: -50% -50%;
  animation: var(--cycle) var(--delay) infinite both;
}

.adr-anim__badge {
  z-index: 2;
  width: 7.4cqw;
  height: 7.4cqw;
  animation-name: adr-fly;
  animation-timing-function: cubic-bezier(0.55, 0, 0.35, 1);
}

.adr-anim__badge-inner {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: rgb(var(--v-theme-pmWhite));
  color: var(--color);
  box-shadow:
    var(--pm-ring-focus), var(--pm-shadow-cqw);
  animation: adr-bob 2.6s ease-in-out infinite alternate;
}

/* Départ (apparition), flottement sur place, plongée dans l'écran en rapetissant. */
@keyframes adr-fly {
  0% {
    left: var(--fx);
    top: var(--fy);
    opacity: 0;
    scale: 0.4;
  }
  8% {
    left: var(--fx);
    top: var(--fy);
    opacity: 1;
    scale: 1;
  }
  30% {
    left: var(--fx);
    top: var(--fy);
    opacity: 1;
    scale: 1;
  }
  42% {
    left: var(--tx);
    top: var(--ty);
    opacity: 1;
    scale: 0.4;
  }
  45%,
  100% {
    left: var(--tx);
    top: var(--ty);
    opacity: 0;
    scale: 0.3;
  }
}

@keyframes adr-bob {
  from {
    transform: translateY(-0.6cqw) rotate(-4deg);
  }
  to {
    transform: translateY(0.6cqw) rotate(4deg);
  }
}

/* ---------- Repères sur la carte ---------- */
.adr-anim__pin {
  z-index: 1;
  display: grid;
  place-items: center;
  width: 4.4cqw;
  height: 4.4cqw;
  border: 0.3cqw solid rgb(var(--v-theme-pmWhite));
  border-radius: 50% 50% 50% 0;
  background: var(--color);
  color: rgb(var(--v-theme-pmWhite));
  rotate: -45deg;
  translate: -50% -100%;
  box-shadow: var(--pm-shadow-cqw);
  animation-name: adr-pin;
}

/* Icônes calées sur la taille de leur repère / pastille (et non sur la police de la page). */
.adr-anim__pin .v-icon {
  width: 1em;
  height: 1em;
  font-size: 2.4cqw;
  rotate: 45deg;
}

.adr-anim__badge-inner .v-icon {
  width: 1em;
  height: 1em;
  font-size: 3.8cqw;
}

/* Le repère tombe quand la pastille arrive, reste un moment, puis s'efface avant le tour suivant. */
@keyframes adr-pin {
  0%,
  41% {
    opacity: 0;
    scale: 0;
  }
  45% {
    opacity: 1;
    scale: 1.25;
  }
  49% {
    scale: 1;
  }
  92% {
    opacity: 1;
    scale: 1;
  }
  100% {
    opacity: 0;
    scale: 0.6;
  }
}

.adr-anim--paused .adr-anim__badge,
.adr-anim--paused .adr-anim__badge-inner,
.adr-anim--paused .adr-anim__pin {
  animation-play-state: paused;
}

/* Mouvement réduit : pas de vol, tous les repères posés sur les cartes. */
@media (prefers-reduced-motion: reduce) {
  .adr-anim__badge {
    display: none;
  }

  .adr-anim__pin {
    animation: none;
  }
}
</style>
