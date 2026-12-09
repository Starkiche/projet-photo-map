<template>
  <!-- Résultats d'une recherche de « Toutes mes photos » (une option choisie dans MyPhotosSearchPage.vue) :
       bandeau collé en haut de la page, ← pour revenir à la recherche (comme le bouton précédent du
       téléphone : page d'avant dans l'historique quand c'est elle), le libellé et ce qui est recherché
       (la personne avec son visage, le tag, ou « Sans tag »). -->
  <div class="results-bar">
    <PmIconBtn :icon="mdiArrowLeft" label="Revenir à la recherche" variant="plain" @click="backToSearch" />
    <span class="results-bar__title">Résultats de la recherche</span>
    <span v-if="subject" class="results-bar__subject" :title="subject.label">
      <FaceAvatar v-if="subject.kind === 'person'" :src="subject.thumb" :size="mobile ? 22 : 26" />
      <v-icon v-else :icon="subject.kind === 'untagged' ? mdiTagOffOutline : mdiTagOutline" size="16" />
      <span class="results-bar__subject-label">{{ subject.label }}</span>
    </span>
  </div>
</template>

<script setup lang="ts">
import FaceAvatar from '@/components/app/faces/FaceAvatar.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { usePeopleList } from '@/composables/faces/usePeopleList'
import type { IMyPhotosFilter } from '@/services/photosService'
import { mdiArrowLeft, mdiTagOffOutline, mdiTagOutline } from '@mdi/js'
import { computed, onMounted } from 'vue'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import { useDisplay } from 'vuetify'

const props = defineProps<{ searchRoute: RouteLocationRaw; filter: IMyPhotosFilter }>()

const router = useRouter()
const { mobile } = useDisplay()
const { people, load: loadPeople } = usePeopleList()

// Ce qui est recherché (une seule option à la fois) ; personne pas encore chargée : « Personne ».
const subject = computed(() => {
  const { person, tag, untagged } = props.filter
  if (person) {
    const found = people.value.find((p) => p.id === person)
    return { kind: 'person' as const, label: found?.name || 'Personne', thumb: found?.thumb ?? null }
  }
  if (tag) return { kind: 'tag' as const, label: tag }
  if (untagged) return { kind: 'untagged' as const, label: 'Sans tag' }
  return null
})

onMounted(() => {
  if (props.filter.person) void loadPeople()
})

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

/* Pastille de ce qui est recherché : rétrécit (nom coupé « … ») quand la place manque. */
.results-bar__subject {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 3px 12px 3px 4px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.results-bar__subject .v-icon {
  margin-left: 6px;
}

.results-bar__subject-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 559px) {
  .results-bar {
    gap: 8px;
    padding: 4px 12px 4px 2px;
  }

  .results-bar__title {
    font-size: var(--pm-text-md);
  }

  .results-bar__subject {
    padding: 2px 10px 2px 3px;
    font-size: var(--pm-text-sm);
  }
}
</style>
