<template>
  <!-- Bouton « remonter en haut » : blanc au repos, il se remplit d'eau (couleur du thème) à mesure
       qu'on descend dans la page, et se vide en remontant. Deux vagues ondulent en continu à la surface
       et s'agitent quand on fait défiler. Flèche foncée sur le blanc, blanche dans l'eau (coupée à la
       ligne d'eau). Position : `--fab-bottom` (juste au-dessus des barres fixes du bas, cf.
       AppLayoutDefault.vue). -->
  <button
    type="button"
    class="scroll-top"
    :class="{ 'scroll-top--sloshing': sloshing, 'scroll-top--empty': progress < 0.01 }"
    :style="{ '--level': progress }"
    aria-label="Revenir en haut de la page"
    @click="scrollToTop"
  >
    <v-icon :icon="mdiChevronUp" size="24" class="scroll-top__icon" />
    <span class="scroll-top__water" aria-hidden="true">
      <svg class="scroll-top__wave scroll-top__wave--back" viewBox="0 0 120 12" preserveAspectRatio="none">
        <path d="M0 6 Q15 0 30 6 T60 6 T90 6 T120 6 V12 H0 Z" />
      </svg>
      <svg class="scroll-top__wave scroll-top__wave--front" viewBox="0 0 120 12" preserveAspectRatio="none">
        <path d="M0 6 Q15 12 30 6 T60 6 T90 6 T120 6 V12 H0 Z" />
      </svg>
    </span>
    <!-- Même flèche, en blanc, visible seulement sous la ligne d'eau. -->
    <v-icon :icon="mdiChevronUp" size="24" class="scroll-top__icon scroll-top__icon--light" aria-hidden="true" />
  </button>
</template>

<script setup lang="ts">
import { mdiChevronUp } from '@mdi/js'
import { onBeforeUnmount, onMounted, ref } from 'vue'

const progress = ref(0)
// Vagues agitées pendant le défilement (et un court instant après).
const sloshing = ref(false)
let sloshTimer: ReturnType<typeof setTimeout> | null = null

let mainEl: HTMLElement | null = null

const onScroll = () => {
  if (!mainEl) return
  const maxScroll = mainEl.scrollHeight - mainEl.clientHeight
  progress.value = maxScroll > 0 ? Math.min(Math.max(mainEl.scrollTop / maxScroll, 0), 1) : 0
  sloshing.value = true
  if (sloshTimer) clearTimeout(sloshTimer)
  sloshTimer = setTimeout(() => (sloshing.value = false), 700)
}

const scrollToTop = () => {
  mainEl?.scrollTo({ top: 0, behavior: 'smooth' })
}

onMounted(() => {
  mainEl = document.getElementById('main')
  mainEl?.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
  sloshing.value = false
})

onBeforeUnmount(() => {
  mainEl?.removeEventListener('scroll', onScroll)
  if (sloshTimer) clearTimeout(sloshTimer)
})
</script>

<style scoped>
.scroll-top {
  position: fixed !important;
  /* 1er étage des boutons flottants : juste au-dessus des barres fixes du bas (mobile), quelles
     qu'elles soient — calculé par AppLayoutDefault.vue (`--fab-bottom`). */
  bottom: var(--fab-bottom, 24px);
  right: 16px;
  /* Au-dessus de la barre d'onglets collée du profil (1001, HomeProfileTabs.vue), sous les fiches et
     overlays (1900+). */
  z-index: 1002;
}

.scroll-top {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  overflow: hidden;
  border: 1px solid rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
  border-radius: 50%;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-strong);
  isolation: isolate;
  transition:
    translate 0.2s ease,
    box-shadow 0.2s ease;
}

.scroll-top:hover {
  translate: 0 -2px;
  box-shadow: var(--pm-shadow-lg);
}

.scroll-top__icon {
  grid-area: 1 / 1;
  z-index: 0;
  color: rgb(var(--v-theme-pmGraphite));
}

/* Flèche blanche coupée à la ligne d'eau. */
.scroll-top__icon--light {
  z-index: 2;
  color: rgb(var(--v-theme-pmWhite));
  clip-path: inset(calc((1 - var(--level)) * 100%) 0 0 0);
  transition: clip-path 0.45s cubic-bezier(0.3, 0.7, 0.3, 1);
}

/* L'eau : monte avec le niveau, les vagues dépassent juste au-dessus de sa surface. */
.scroll-top__water {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1;
  height: calc(var(--level) * 100%);
  background: rgb(var(--v-theme-primary));
  transition: height 0.45s cubic-bezier(0.3, 0.7, 0.3, 1);
}

.scroll-top__wave {
  position: absolute;
  bottom: calc(100% - 1px);
  left: 0;
  width: 200%;
  height: 8px;
  fill: rgb(var(--v-theme-primary));
  transform-origin: bottom;
  transition:
    scale 0.4s ease,
    opacity 0.3s ease;
}

.scroll-top__wave--back {
  opacity: var(--pm-alpha-50);
  animation: scroll-top-wave 3.2s linear infinite reverse;
}

.scroll-top__wave--front {
  animation: scroll-top-wave 2.2s linear infinite;
}

/* Défilement : vagues plus hautes et plus rapides, comme si on secouait le bouton. */
.scroll-top--sloshing .scroll-top__wave {
  scale: 1 1.9;
}

.scroll-top--sloshing .scroll-top__wave--front {
  animation-duration: 1.1s;
}

.scroll-top--sloshing .scroll-top__wave--back {
  animation-duration: 1.6s;
}

/* Tout en haut de la page : pas d'eau, pas de vagues. */
.scroll-top--empty .scroll-top__wave {
  opacity: 0;
}

@keyframes scroll-top-wave {
  from {
    translate: 0 0;
  }
  to {
    translate: -50% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .scroll-top__wave {
    animation: none;
  }

  .scroll-top--sloshing .scroll-top__wave {
    scale: 1;
  }
}
</style>
