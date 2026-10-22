<template>
  <div class="trip-plans-page pa-5">
    <div class="d-flex align-center justify-space-between mb-5 flex-wrap ga-3">
      <BaseTypography text="Mes plans de voyage" :variant="ITypographyVariant.h2" class="font-weight-bold" />
      <BaseBtnPrimary text="Planifier un voyage" :prepend-icon="mdiPlus" @click="openCreateModal()" />
    </div>

    <div v-if="isLoading" class="d-flex justify-center py-12">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <EmptyState
      v-else-if="!plans.length"
      :icon="mdiMapMarkerPath"
      title="Aucun plan de voyage pour l'instant"
      subtitle="Crée un plan pour organiser tes prochaines étapes, tes budgets et inviter d'autres personnes à collaborer dessus."
      cta-text="Planifier un voyage"
      :cta-icon="mdiPlus"
      @cta-click="openCreateModal()"
    />

    <div v-else class="trip-plans-grid">
      <v-card
        v-for="plan in plans"
        :key="plan.id"
        class="trip-plan-card pa-4"
        rounded="lg"
        @click="router.push({ name: RouteName.TRIP_PLAN_DETAIL, params: { id: plan.id } })"
      >
        <div class="d-flex align-center ga-2 mb-2">
          <v-icon :icon="mdiMapMarkerPath" color="primary" />
          <BaseTypography :text="plan.title" :variant="ITypographyVariant.h4" class="font-weight-bold" />
        </div>
        <BaseTypography
          v-if="plan.startDate || plan.endDate"
          :text="`${plan.startDate ?? '?'} → ${plan.endDate ?? '?'}`"
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis mb-2"
        />
        <div class="d-flex ga-2">
          <v-chip size="small" variant="tonal" color="primary">{{ plan.itemCount }} étape{{ plan.itemCount > 1 ? 's' : '' }}</v-chip>
          <v-chip size="small" variant="tonal" color="primary">{{ plan.placeCount }} lieu{{ plan.placeCount > 1 ? 'x' : '' }}</v-chip>
          <v-chip v-if="!plan.isOwner" size="small" variant="outlined">Collaboration</v-chip>
        </div>
      </v-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import EmptyState from '@/components/app/EmptyState.vue'
import { useTripPlansList } from '@/composables/tripPlans/useTripPlansList'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import ModalCreateTripPlan from './components/ModalCreateTripPlan.vue'
import { mdiMapMarkerPath, mdiPlus } from '@mdi/js'
import { useLoaderStore } from '@/stores/loaderStore'
import { onMounted } from 'vue'

const { isLoading, plans, load } = useTripPlansList()
const { open } = useModalStore()

const openCreateModal = () => {
  open({ component: ModalCreateTripPlan })
}

// Écran de chargement (affiché par le routeur) masqué une fois la liste chargée.
onMounted(async () => {
  try {
    await load()
  } finally {
    useLoaderStore().hide()
  }
})
</script>

<style scoped>
.trip-plans-page {
  max-width: 1200px;
  margin: 0 auto;
}

.trip-plans-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.trip-plan-card {
  cursor: pointer;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease;
}

.trip-plan-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.12);
}
</style>
