<template>
  <!-- Globe d'un profil (/u/:username/globe) : planisphère 2D par défaut,
       ou globe 3D. Bascule en bas au centre ; choix mémorisé sur l'appareil (useGlobeViewMode). -->
  <div class="profile-globe">
    <PhotoMap2D v-if="mode === '2d'" :username="username" />
    <PhotoGlobeCesium v-else :username="username" />
    <div class="profile-globe__switch" role="group" aria-label="Affichage du globe">
      <PmChip size="sm" :icon="mdiMapOutline" text="2D" :active="mode === '2d'" @click="setMode('2d')" />
      <PmChip size="sm" :icon="mdiEarth" text="3D" :active="mode === '3d'" @click="setMode('3d')" />
    </div>
  </div>
</template>

<script setup lang="ts">
import PmChip from '@/components/ui-kit/form/PmChip.vue'
import { useGlobeViewMode } from '@/composables/utils/useGlobeViewMode'
import { mdiEarth, mdiMapOutline } from '@mdi/js'
import { defineAsyncComponent } from 'vue'
import PhotoMap2D from './PhotoMap2D.vue'

// Globe 3D (Cesium, lourd) chargé seulement s'il est choisi.
const PhotoGlobeCesium = defineAsyncComponent(() => import('./PhotoGlobeCesium.vue'))

defineProps<{ username?: string }>()

const { mode, setMode } = useGlobeViewMode()
</script>

<style scoped>
.profile-globe {
  position: relative;
  width: 100%;
}

/* En bas au centre : les coins sont pris (recentrer à gauche, crédits de la carte à droite). Le
   bandeau d'une pile ouverte passe par-dessus. */
.profile-globe__switch {
  position: absolute;
  left: 50%;
  bottom: 12px;
  z-index: 950;
  display: flex;
  gap: 4px;
  padding: 4px;
  transform: translateX(-50%);
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-surface), var(--pm-alpha-75));
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: var(--pm-shadow-md);
}
</style>
