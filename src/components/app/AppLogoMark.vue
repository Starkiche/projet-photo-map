<template>
  <!-- Logo PhotoMap : coins de viseur autour d'un repère dont le trou est un objectif, posé sur la
       tuile crème de l'icône de l'app (pmLinen, coins arrondis) — mêmes tracés et proportions que
       public/favicon.svg. Sur la tuile, couleurs fixes (cadre et objectif primary, repère pmInk),
       quel que soit le thème : `tone` ne sert qu'au dessin seul.
       `bare` : dessin seul, sans tuile (trou du repère réellement évidé, se pose sur n'importe quel
       fond). Couleurs du dessin seul : comme sur la tuile ; sur fond sombre (mode sombre, ou
       `tone="light"` sur une photo) cadre pmSage et repère pmCream. `tone="dark"` garde les
       couleurs normales même en mode sombre (fond blanc fixe). -->
  <svg
    class="app-logo-mark"
    :class="{ 'app-logo-mark--on-dark': bare && onDark }"
    :viewBox="bare ? '10 10 80 80' : '0 0 100 100'"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="PhotoMap"
  >
    <rect v-if="!bare" class="app-logo-mark__tile" width="100" height="100" rx="22" />
    <g :transform="bare ? undefined : 'translate(12 12) scale(0.76)'">
      <g class="app-logo-mark__frame" fill="none" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round">
        <path v-for="angle in [0, 90, 180, 270]" :key="angle" :d="CORNER" :transform="`rotate(${angle} 50 50)`" />
      </g>
      <g transform="translate(50 40.75) scale(18.5)">
        <path class="app-logo-mark__pin" :d="PIN_WITH_HOLE" fill-rule="evenodd" />
        <circle class="app-logo-mark__lens" r="0.3" />
      </g>
    </g>
  </svg>
</template>

<script setup lang="ts">
import { useThemeStore } from '@/stores/themeStore'
import { computed } from 'vue'

// `auto` : suit le mode sombre de l'app ; `light` : version claire (photo, fond sombre fixe) ;
// `dark` : version normale même en mode sombre (fond blanc fixe, ex. écran de chargement).
// Sans effet avec la tuile (par défaut).
const props = withDefaults(defineProps<{ tone?: 'auto' | 'light' | 'dark'; bare?: boolean }>(), {
  tone: 'auto',
  bare: false
})

const themeStore = useThemeStore()
const onDark = computed(() => props.tone === 'light' || (props.tone === 'auto' && themeStore.isDarkMode))

// Un coin du viseur (haut gauche), répété aux quatre coins par rotation.
const CORNER = 'M14 40V26A12 12 0 0 1 26 14H40'
// Repère : tête de rayon 1 centrée en (0,0), pointe en (0,2) ; trou de rayon 0.54.
const PIN_WITH_HOLE =
  'M0 -1C-0.552 -1 -1 -0.552 -1 0C-1 0.75 0 2 0 2S1 0.75 1 0C1 -0.552 0.552 -1 0 -1Z' +
  'M0.54 0A0.54 0.54 0 1 1 -0.54 0A0.54 0.54 0 1 1 0.54 0Z'
</script>

<style scoped>
.app-logo-mark {
  display: block;
  flex: none;
}

.app-logo-mark__tile {
  fill: rgb(var(--v-theme-pmLinen));
}

.app-logo-mark__frame {
  stroke: rgb(var(--v-theme-primary));
}

.app-logo-mark__pin {
  fill: rgb(var(--v-theme-pmInk));
}

.app-logo-mark__lens {
  fill: rgb(var(--v-theme-primary));
}

.app-logo-mark--on-dark .app-logo-mark__frame {
  stroke: rgb(var(--v-theme-pmSage));
}

.app-logo-mark--on-dark .app-logo-mark__pin {
  fill: rgb(var(--v-theme-pmCream));
}

.app-logo-mark--on-dark .app-logo-mark__lens {
  fill: rgb(var(--v-theme-pmSage));
}
</style>
