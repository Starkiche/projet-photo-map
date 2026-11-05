<template>
  <div class="trip-bar">
    <!-- Barre du voyage, collée en haut de la page au défilement : retour, nom, dates et durée, puis
         les actions (budget, participants, modifier, envoyer, supprimer). Mobile : actions en icônes. -->
    <div class="trip-bar__main">
      <v-btn :icon="mdiArrowLeft" variant="text" size="small" aria-label="Mes plans de voyage" class="trip-bar__back" @click="$emit('back')" />
      <div class="trip-bar__heading">
        <h1 class="trip-bar__title">{{ plan.title }}</h1>
        <span class="trip-bar__dates">
          <v-icon :icon="mdiCalendarRange" size="15" />
          {{ formatTripDates(plan.startDate, plan.endDate) }}
          <span v-if="duration" class="trip-bar__duration">{{ duration }} jours</span>
        </span>
      </div>
    </div>

    <div class="trip-bar__actions">
      <TripBudgetSummary :budget="plan.budget" />

      <!-- Participants : le créateur en ajoute / retire ; les autres voient qui part et peuvent quitter. -->
      <button
        type="button"
        data-tour="trip-plan-participants"
        class="trip-bar__people"
        :title="plan.isOwner ? 'Gérer les participants' : participantNames"
        @click="$emit('participants')"
      >
        <span class="trip-bar__avatars">
          <v-avatar v-for="person in plan.participants.slice(0, 3)" :key="person.id" size="26" color="primary" class="trip-bar__avatar">
            <v-img v-if="person.avatarUrl" :src="person.avatarUrl" cover />
            <span v-else class="trip-bar__initial">{{ person.displayName.charAt(0).toUpperCase() }}</span>
          </v-avatar>
        </span>
        <span class="trip-bar__people-label">
          {{ plan.participants.length }}<span class="trip-bar__hide-mobile"> participant{{ plan.participants.length > 1 ? 's' : '' }}</span>
        </span>
        <v-icon v-if="plan.isOwner" :icon="mdiAccountPlusOutline" size="16" class="trip-bar__hide-mobile" />
      </button>

      <v-btn
        v-if="plan.canEdit"
        variant="tonal"
        rounded="lg"
        :icon="mobile"
        :prepend-icon="mobile ? undefined : mdiPencilOutline"
        aria-label="Modifier le voyage"
        @click="$emit('edit')"
      >
        <v-icon v-if="mobile" :icon="mdiPencilOutline" />
        <template v-else>Modifier</template>
      </v-btn>
      <v-btn
        variant="tonal"
        rounded="lg"
        :icon="mobile"
        :prepend-icon="mobile ? undefined : mdiSendOutline"
        aria-label="Envoyer le voyage"
        @click="$emit('share')"
      >
        <v-icon v-if="mobile" :icon="mdiSendOutline" />
        <template v-else>Envoyer</template>
      </v-btn>
      <v-btn v-if="plan.canDelete ?? plan.isOwner" :icon="mdiTrashCanOutline" variant="text" color="error" aria-label="Supprimer le voyage" @click="$emit('delete')" />
    </div>

    <!-- Dessous : itinéraire (étapes et agenda), carte ou calendrier du voyage, et l'aperçu (lecture seule, PDF). -->
    <div class="trip-bar__sub">
      <div class="trip-view-switch" data-tour="trip-plan-view">
        <button type="button" class="trip-view-switch__btn" :class="{ 'trip-view-switch__btn--active': view === 'itinerary' }" @click="$emit('update:view', 'itinerary')">
          <v-icon v-if="!mobile" :icon="mdiFormatListBulleted" size="17" />
          Itinéraire
        </button>
        <button type="button" class="trip-view-switch__btn" :class="{ 'trip-view-switch__btn--active': view === 'map' }" @click="$emit('update:view', 'map')">
          <v-icon v-if="!mobile" :icon="mdiMapOutline" size="17" />
          Carte
        </button>
        <button type="button" class="trip-view-switch__btn" :class="{ 'trip-view-switch__btn--active': view === 'calendar' }" @click="$emit('update:view', 'calendar')">
          <v-icon v-if="!mobile" :icon="mdiCalendarMonthOutline" size="17" />
          Calendrier
        </button>
      </div>
      <!-- Mobile : icône seule (trois onglets à côté). -->
      <button
        type="button"
        class="trip-bar__preview"
        :class="{ 'trip-bar__preview--icon': mobile }"
        data-tour="trip-plan-preview"
        title="Aperçu (lecture seule) et export PDF"
        aria-label="Aperçu"
        @click="$emit('preview')"
      >
        <v-icon :icon="mdiFileEyeOutline" size="17" />
        <template v-if="!mobile">Aperçu</template>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ITripPlanDetail, ITripPlanView } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { formatTripDates, tripDurationDays } from '@/views/tripPlansPage/tripDays'
import { mdiAccountPlusOutline, mdiArrowLeft, mdiCalendarMonthOutline, mdiCalendarRange, mdiFileEyeOutline, mdiFormatListBulleted, mdiMapOutline, mdiPencilOutline, mdiSendOutline, mdiTrashCanOutline } from '@mdi/js'
import { computed } from 'vue'
import { useDisplay } from 'vuetify'
import TripBudgetSummary from './TripBudgetSummary.vue'

const props = defineProps<{ plan: ITripPlanDetail; view: ITripPlanView }>()
defineEmits<{ back: []; edit: []; share: []; participants: []; delete: []; preview: []; 'update:view': [view: ITripPlanView] }>()

const { mobile } = useDisplay()
const duration = computed(() => tripDurationDays(props.plan.startDate, props.plan.endDate))
const participantNames = computed(() => props.plan.participants.map((p) => p.displayName).join(', '))
</script>

<style scoped>
.trip-bar {
  position: sticky;
  top: 0;
  z-index: 6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 16px;
  padding: 12px 16px;
  margin: 0 -4px 20px;
  border-radius: 0 0 var(--pm-radius-xl) var(--pm-radius-xl);
  background: rgba(var(--v-theme-surface), var(--pm-alpha-90));
  backdrop-filter: blur(12px);
  border: 1px solid rgba(var(--v-border-color), 0.1);
  border-top: none;
  box-shadow: var(--pm-shadow-strong);
}

.trip-bar__sub {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  flex-basis: 100%;
}

.trip-bar__preview {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: var(--pm-radius-pill);
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-size: var(--pm-text-md);
  font-weight: 700;
  cursor: pointer;
}

.trip-bar__preview:hover {
  color: rgb(var(--v-theme-primary));
  border-color: rgb(var(--v-theme-primary));
}

.trip-bar__preview--icon {
  width: 40px;
  height: 40px;
  justify-content: center;
  padding: 0;
}

@media (max-width: 600px) {
  .trip-view-switch__btn {
    padding: 7px 13px;
  }
}

.trip-view-switch {
  display: inline-flex;
  gap: 4px;
  padding: 4px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.trip-view-switch__btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 16px;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-size: var(--pm-text-md);
  font-weight: 700;
  cursor: pointer;
}

.trip-view-switch__btn--active {
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-shadow-sm);
}

.trip-bar__main {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1 1 280px;
}

.trip-bar__heading {
  min-width: 0;
}

.trip-bar__title {
  margin: 0;
  font-size: var(--pm-text-2xl);
  font-weight: 800;
  line-height: 1.2;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.trip-bar__dates {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.trip-bar__duration {
  padding: 1px 8px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-xs);
  font-weight: 800;
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.trip-bar__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.trip-bar__people {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 12px 0 6px;
  border: none;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  color: inherit;
  font-size: var(--pm-text-md);
  font-weight: 600;
  cursor: pointer;
}

.trip-bar__people:hover {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
}

.trip-bar__avatars {
  display: flex;
}

.trip-bar__avatar {
  border: 2px solid rgb(var(--v-theme-surface));
}

.trip-bar__avatar + .trip-bar__avatar {
  margin-left: -8px;
}

.trip-bar__initial {
  font-size: var(--pm-text-2xs);
  font-weight: 800;
  color: rgb(var(--v-theme-pmWhite));
}

@media (max-width: 700px) {
  .trip-bar {
    margin: 0 -12px 16px;
    padding: 10px 12px;
    border-radius: 0 0 var(--pm-radius-lg) var(--pm-radius-lg);
  }

  .trip-bar__title {
    font-size: var(--pm-text-xl);
  }

  .trip-bar__hide-mobile {
    display: none;
  }

  /* Une seule ligne d'actions sous le titre. */
  .trip-bar__actions {
    width: 100%;
    flex-wrap: nowrap;
    justify-content: space-between;
    gap: 6px;
  }

  .trip-bar__actions :deep(.v-btn--icon) {
    width: 36px;
    height: 36px;
  }

  .trip-bar__actions :deep(.v-btn:not(.v-btn--icon)) {
    padding: 0 10px;
  }
}
</style>
