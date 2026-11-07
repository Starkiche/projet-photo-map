<template>
  <!-- Résultats d'une recherche de « Toutes mes photos » (une option choisie dans MyPhotosSearchPage.vue) :
       bandeau collé en haut de la page, ← pour revenir à la recherche (comme le bouton précédent du
       téléphone : page d'avant dans l'historique quand c'est elle), et le libellé. -->
  <div class="results-bar">
    <PmIconBtn :icon="mdiArrowLeft" label="Revenir à la recherche" variant="plain" @click="backToSearch" />
    <span class="results-bar__title">Résultats de la recherche</span>
  </div>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { mdiArrowLeft } from '@mdi/js'
import { useRouter, type RouteLocationRaw } from 'vue-router'

const props = defineProps<{ searchRoute: RouteLocationRaw }>()

const router = useRouter()

// La recherche est la page d'avant (ouverte depuis elle) : on y revient, sans empiler de doublon.
// Sinon (adresse des résultats ouverte directement), elle remplace les résultats.
const backToSearch = () => {
  const target = router.resolve(props.searchRoute).fullPath
  if (window.history.state?.back === target) router.back()
  else void router.replace(target)
}
</script>

<style scoped>
/* Collé en haut de la zone de défilement (#main) pendant qu'on parcourt les résultats, sur toute la
   largeur disponible. */
.results-bar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 12px;
  padding: 8px 12px 8px 6px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-surface), var(--pm-alpha-90));
  backdrop-filter: blur(12px);
  box-shadow: var(--pm-ring), var(--pm-shadow-md);
}

.results-bar__title {
  font-size: var(--pm-text-lg);
  font-weight: 800;
  white-space: nowrap;
}

@media (max-width: 559px) {
  .results-bar {
    padding: 4px 12px 4px 2px;
  }

  .results-bar__title {
    font-size: var(--pm-text-md);
  }
}
</style>
