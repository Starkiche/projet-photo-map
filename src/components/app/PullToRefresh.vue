<template>
  <!-- Indicateur "tirer pour rafraîchir" : descend avec le doigt, la flèche tourne, et devient pleine
       couleur une fois le seuil atteint (relâcher = rechargement). -->
  <div
    v-if="pull > 0 || refreshing"
    class="ptr-indicator"
    :class="{ 'ptr-indicator--ready': ready || refreshing }"
    :style="{ transform: `translate(-50%, ${Math.min(pull, MAX_PULL) - 44}px)`, opacity: Math.min(1, pull / THRESHOLD + (refreshing ? 1 : 0)) }"
    aria-hidden="true"
  >
    <v-progress-circular v-if="refreshing" indeterminate size="20" width="2" color="white" />
    <v-icon v-else :icon="mdiArrowDown" size="20" :style="{ transform: `rotate(${ready ? 180 : pull * 2}deg)` }" />
  </div>
</template>

<script setup lang="ts">
// "Tirer pour rafraîchir" de l'app installée (PWA) : en mode installé, ni iOS ni Android ne
// proposent ce geste du navigateur. Monté par AppLayoutDefault.vue sur mobile, seulement quand
// l'app est installée (dans un onglet, Chrome fait déjà la même chose nativement).
//
// La page défile dans #main (v-main), pas dans la fenêtre : le geste n'est pris en compte que si
// #main est tout en haut ET que le doigt part du haut de l'écran (START_ZONE_HEIGHT), et pas quand
// il part d'une carte, du globe ou d'un élément marqué
// `data-no-pull-refresh` (eux se déplacent au glissé). Un glissé surtout horizontal (carrousel)
// est ignoré.
import { mdiArrowDown } from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

// Distance de tirage (px, après amortissement) au-delà de laquelle relâcher recharge la page.
const THRESHOLD = 70
const MAX_PULL = 110
// Le doigt va plus loin que l'indicateur : résistance progressive, comme le geste natif.
const RESISTANCE = 0.5
const IGNORED_TARGETS = '.leaflet-container, .cesium-container, canvas, [data-no-pull-refresh], .v-overlay'
// Le geste doit commencer dans le haut de la zone qui défile (px depuis son bord supérieur) : un
// glissé vers le bas parti du milieu ou du bas de l'écran ne recharge pas la page.
const START_ZONE_HEIGHT = 160

const pull = ref(0)
const refreshing = ref(false)
const ready = computed(() => pull.value >= THRESHOLD)

let main: HTMLElement | null = null
let startX = 0
let startY = 0
let tracking = false

const onTouchStart = (e: TouchEvent) => {
  if (refreshing.value || !main || main.scrollTop > 0 || e.touches.length !== 1) return
  const target = e.target as Element | null
  if (target?.closest(IGNORED_TARGETS)) return
  if (e.touches[0]!.clientY - main.getBoundingClientRect().top > START_ZONE_HEIGHT) return
  tracking = true
  startX = e.touches[0]!.clientX
  startY = e.touches[0]!.clientY
}

const onTouchMove = (e: TouchEvent) => {
  if (!tracking || !main) return
  // Geste déjà pris par la page (glissé de sélection de photos, useTouchDragSelect) : pas un tirage.
  if (e.defaultPrevented) {
    tracking = false
    pull.value = 0
    return
  }
  const dx = e.touches[0]!.clientX - startX
  const dy = e.touches[0]!.clientY - startY
  // Remontée, glissé horizontal, ou page qui a défilé entre-temps : ce n'est pas un tirage.
  if (dy <= 0 || Math.abs(dx) > Math.abs(dy) || main.scrollTop > 0) {
    pull.value = 0
    if (Math.abs(dx) > Math.abs(dy)) tracking = false
    return
  }
  pull.value = Math.min(dy * RESISTANCE, MAX_PULL)
}

const onTouchEnd = () => {
  if (!tracking) return
  tracking = false
  if (ready.value) {
    refreshing.value = true
    window.location.reload()
    return
  }
  pull.value = 0
}

onMounted(() => {
  main = document.getElementById('main')
  main?.addEventListener('touchstart', onTouchStart, { passive: true })
  main?.addEventListener('touchmove', onTouchMove, { passive: true })
  main?.addEventListener('touchend', onTouchEnd, { passive: true })
  main?.addEventListener('touchcancel', onTouchEnd, { passive: true })
})

onBeforeUnmount(() => {
  main?.removeEventListener('touchstart', onTouchStart)
  main?.removeEventListener('touchmove', onTouchMove)
  main?.removeEventListener('touchend', onTouchEnd)
  main?.removeEventListener('touchcancel', onTouchEnd)
  main = null
})
</script>

<style scoped>
.ptr-indicator {
  position: fixed;
  top: 0;
  left: 50%;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  margin-top: env(safe-area-inset-top);
  border-radius: 50%;
  color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-strong);
  pointer-events: none;
  transition: background 0.15s ease, color 0.15s ease;
}

/* Seuil atteint (ou rechargement en cours) : pastille pleine, relâcher recharge la page. */
.ptr-indicator--ready {
  color: rgb(var(--v-theme-pmWhite));
  background: rgb(var(--v-theme-primary));
}
</style>
