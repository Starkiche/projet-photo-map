<template>
  <!-- Logo (sur sa tuile crème) + nom « PhotoMap » (police Outfit), à la place des anciennes images
       logo_name*.png. `height` : hauteur de référence en px (tuile 1,2×), le nom suit. `tone="light"` : version claire pour une
       photo ou un fond sombre fixe, `tone="dark"` : version normale sur un fond blanc fixe (sinon
       le mode sombre de l'app est suivi tout seul). -->
  <span class="app-logo" :class="{ 'app-logo--on-dark': onDark }" :style="{ '--app-logo-h': `${height}px` }">
    <AppLogoMark :tone="tone" class="app-logo__mark" />
    <span class="app-logo__name">PhotoMap</span>
  </span>
</template>

<script setup lang="ts">
import '@fontsource-variable/outfit'
import AppLogoMark from '@/components/app/AppLogoMark.vue'
import { useThemeStore } from '@/stores/themeStore'
import { computed } from 'vue'

const props = withDefaults(defineProps<{ height?: number; tone?: 'auto' | 'light' | 'dark' }>(), {
  height: 30,
  tone: 'auto'
})

const themeStore = useThemeStore()
const onDark = computed(() => props.tone === 'light' || (props.tone === 'auto' && themeStore.isDarkMode))
</script>

<style scoped>
.app-logo {
  display: inline-flex;
  align-items: center;
  gap: calc(var(--app-logo-h) * 0.3);
  line-height: 1;
}

/* Tuile un peu plus grande que `height` : le dessin n'en occupe que les trois quarts. */
.app-logo__mark {
  width: calc(var(--app-logo-h) * 1.2);
  height: calc(var(--app-logo-h) * 1.2);
}

/* Hors de l'échelle de texte : la taille du nom suit celle du dessin. */
.app-logo__name {
  font-family: 'Outfit Variable', 'Outfit', system-ui, sans-serif;
  font-weight: 700;
  font-size: calc(var(--app-logo-h) * 0.8);
  letter-spacing: -0.01em;
  color: rgb(var(--v-theme-pmInk));
}

.app-logo--on-dark .app-logo__name {
  color: rgb(var(--v-theme-pmWhite));
}
</style>
