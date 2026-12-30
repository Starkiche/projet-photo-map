<template>
  <div class="trip-recos" data-tour="trip-plan-recos">
    <!-- Adresses conseillées pour une étape (les miennes et celles de la communauté, cf.
         tripPlans.ts::recommendedPlaces), une ligne par catégorie : Restaurants, Bars, Musées… Les
         adresses déjà dans le voyage ne sont plus proposées. -->
    <div v-if="!rows.length" class="trip-recos__empty">
      <v-icon :icon="mdiLightbulbOnOutline" size="20" />
      Aucune adresse conseillée pour « {{ stageTitle }} » pour l'instant. Utilisez la recherche ci-dessus.
    </div>
    <section v-for="row in rows" :key="row.type" class="trip-recos__row">
      <header class="trip-recos__row-head">
        <span class="trip-recos__row-icon" :style="{ background: row.color }"><v-icon :icon="row.icon" size="14" color="pmWhite" /></span>
        {{ row.label }}
        <span class="trip-recos__row-count">{{ row.places.length }}</span>
      </header>
      <div class="trip-recos__cards">
        <article v-for="rec in row.places" :key="rec.addressId" class="trip-recos__card">
          <button type="button" class="trip-recos__photo" :aria-label="`Détail de ${rec.title}`" @click="emit('info', rec)">
            <img v-if="rec.photoUrl" :src="rec.photoThumb ?? rec.photoUrl" alt="" loading="lazy" />
            <span v-else class="trip-recos__photo-empty" :style="{ background: row.color }">
              <v-icon :icon="row.icon" size="24" color="pmWhite" />
            </span>
            <span v-if="rec.source === 'mine'" class="trip-recos__mine">Mon adresse</span>
          </button>
          <button type="button" class="trip-recos__title" @click="emit('info', rec)">{{ rec.title }}</button>
          <span class="trip-recos__place">{{ rec.city || rec.locationName }}</span>
          <PmIconBtn :icon="mdiPlus" :label="`Ajouter ${rec.title}`" size="sm" variant="solid" v-if="canEdit"
           
           
           
           
            class="trip-recos__add"
           
            @click="emit('add', rec)" />
        </article>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import type { IAdresseType } from '@/views/adressesPage/interfaces/IAdresseType'
import type { ITripPlace, ITripRecommendedPlace } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { mdiLightbulbOnOutline, mdiPlus } from '@mdi/js'
import { computed } from 'vue'
import { PALETTE } from '@/assets/styles/palette'

const props = defineProps<{
  stageTitle: string
  recommendedPlaces: ITripRecommendedPlace[]
  // Adresses déjà dans l'étape (plus proposées).
  addedPlaces: ITripPlace[]
  canEdit: boolean
}>()
const emit = defineEmits<{ add: [rec: ITripRecommendedPlace]; info: [rec: ITripRecommendedPlace] }>()

// Libellé d'une ligne (pluriel du type d'adresse).
const ROW_LABELS: Record<string, string> = {
  Restaurant: 'Restaurants',
  'Fast-Food': 'Fast-foods',
  Bar: 'Bars',
  Café: 'Cafés',
  Musée: 'Musées',
  'Bar dansant': 'Bars dansants',
  'A visiter': 'À visiter',
  Patisserie: 'Pâtisseries',
  Magasin: 'Boutiques',
  Hotel: 'Hôtels',
  Plage: 'Plages',
  Boulangerie: 'Boulangeries',
  Glacier: 'Glaciers',
  Pizzeria: 'Pizzerias',
  Spa: 'Spas',
  Club: 'Clubs',
  Parc: 'Parcs',
  'Ville/Village': 'Villes et villages'
}

const rows = computed(() => {
  const added = new Set(props.addedPlaces.map((p) => p.addressId).filter(Boolean))
  const byType = new Map<string, ITripRecommendedPlace[]>()
  for (const rec of props.recommendedPlaces) {
    if (added.has(rec.addressId)) continue
    const type = rec.typeOfAdress[0] ?? 'Autres'
    byType.set(type, [...(byType.get(type) ?? []), rec])
  }
  return [...byType.entries()]
    .map(([type, places]) => {
      const config = getAdresseTypeConfig(type as IAdresseType)
      return {
        type,
        label: ROW_LABELS[type] ?? type,
        icon: config.icon,
        color: config.hexColor === PALETTE.pmBlack ? PALETTE.pmSlate : config.hexColor,
        // Mes adresses d'abord.
        places: [...places].sort((a, b) => Number(b.source === 'mine') - Number(a.source === 'mine'))
      }
    })
    .sort((a, b) => b.places.length - a.places.length)
})
</script>

<style scoped>
.trip-recos {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.trip-recos__empty {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.trip-recos__row-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: var(--pm-text-md);
  font-weight: 800;
}

.trip-recos__row-icon {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
}

.trip-recos__row-count {
  font-size: var(--pm-text-xs);
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.trip-recos__cards {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding-bottom: 6px;
  scroll-snap-type: x proximity;
}

.trip-recos__card {
  position: relative;
  flex: 0 0 132px;
  width: 132px;
  scroll-snap-align: start;
}

.trip-recos__photo {
  position: relative;
  display: block;
  width: 100%;
  height: 92px;
  padding: 0;
  overflow: hidden;
  border: none;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  cursor: pointer;
}

.trip-recos__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s ease;
}

.trip-recos__card:hover .trip-recos__photo img {
  transform: scale(1.05);
}

.trip-recos__photo-empty {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  opacity: var(--pm-alpha-90);
}

.trip-recos__mine {
  position: absolute;
  left: 6px;
  bottom: 6px;
  padding: 1px 7px;
  border-radius: var(--pm-radius-pill);
  font-size: 0.62rem;
  font-weight: 800;
  color: rgb(var(--v-theme-pmWhite));
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
}

.trip-recos__title {
  display: block;
  width: 100%;
  margin-top: 5px;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font-size: var(--pm-text-sm);
  font-weight: 700;
  text-align: left;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  cursor: pointer;
}

.trip-recos__place {
  display: block;
  font-size: var(--pm-text-2xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.trip-recos__add {
  position: absolute !important;
  top: 6px;
  right: 6px;
  box-shadow: var(--pm-shadow-strong);
}
</style>
