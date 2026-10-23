<template>
  <div class="trip-plans-page pa-5">
    <div class="d-flex align-center justify-space-between mb-5 flex-wrap ga-3">
      <BaseTypography text="Mes plans de voyage" :variant="ITypographyVariant.h2" class="font-weight-bold" />
      <BaseBtnPrimary text="Planifier un voyage" :prepend-icon="mdiPlus" @click="openCreateModal()" />
    </div>

    <!-- Voyages en cours / archivés (archivage personnel, menu ⋮ d'une carte). -->
    <div v-if="plans.length" class="trip-tabs">
      <button type="button" class="trip-tabs__btn" :class="{ 'trip-tabs__btn--active': tab === 'active' }" @click="setTab('active')">
        Actifs <span class="trip-tabs__count">{{ activePlans.length }}</span>
      </button>
      <button type="button" class="trip-tabs__btn" :class="{ 'trip-tabs__btn--active': tab === 'archived' }" @click="setTab('archived')">
        <v-icon :icon="mdiArchiveOutline" size="16" />
        Archivés <span class="trip-tabs__count">{{ archivedPlans.length }}</span>
      </button>
    </div>

    <!-- Chargement : cartes squelettes. -->
    <div v-if="isLoading && !plans.length" class="trip-plans-grid">
      <div v-for="n in 3" :key="n" class="trip-card trip-card--skeleton">
        <SkeletonBlock width="60%" height="22px" />
        <SkeletonBlock width="40%" />
        <SkeletonBlock height="64px" radius="14px" />
        <SkeletonBlock width="50%" height="26px" radius="999px" />
      </div>
    </div>

    <EmptyState
      v-else-if="!plans.length"
      :icon="mdiMapMarkerPath"
      title="Aucun voyage planifié pour l'instant"
      subtitle="Préparez votre prochain voyage : ses étapes, les adresses à ne pas manquer, le budget, et invitez ceux qui partent avec vous."
      cta-text="Planifier un voyage"
      :cta-icon="mdiPlus"
      @cta-click="openCreateModal()"
    />

    <p v-if="plans.length && !visiblePlans.length" class="trip-tabs__empty">
      {{ tab === 'archived' ? 'Aucun voyage archivé. Archivez un voyage terminé depuis le menu ⋮ de sa carte.' : 'Aucun voyage en cours : vos voyages archivés sont dans l\'onglet Archivés.' }}
    </p>

    <!-- Carte d'un voyage : nom, dates et durée, étapes dans l'ordre (Turin → Sacra di San Michele
         → Florence), participants. -->
    <div v-else class="trip-plans-grid">
      <article
        v-for="plan in visiblePlans"
        :key="plan.id"
        class="trip-card"
        role="link"
        tabindex="0"
        @click="openPlan(plan.slug ?? plan.id)"
        @keydown.enter="openPlan(plan.slug ?? plan.id)"
      >
        <header class="trip-card__head">
          <span class="trip-card__icon"><v-icon :icon="mdiBagSuitcaseOutline" size="22" /></span>
          <div class="trip-card__heading">
            <h3 class="trip-card__title">{{ plan.title }}</h3>
            <span class="trip-card__dates">
              <v-icon :icon="mdiCalendarRange" size="14" />
              {{ formatTripDates(plan.startDate, plan.endDate) }}
              <template v-if="tripDurationDays(plan.startDate, plan.endDate)">
                · {{ tripDurationDays(plan.startDate, plan.endDate) }} jours
              </template>
            </span>
          </div>
          <span v-if="plan.isExample" class="trip-card__shared trip-card__shared--example" title="Plan d'exemple : modifie-le à ta guise ou supprime-le">
            <v-icon :icon="mdiLightbulbOnOutline" size="13" />
            Exemple
          </span>
          <span v-if="plan.isTemplate" class="trip-card__shared trip-card__shared--example" title="Copié comme plan d'exemple pour chaque compte (suppression réservée aux admins)">
            <v-icon :icon="mdiLightbulbOnOutline" size="13" />
            Modèle
          </span>
          <span v-if="plan.invitePending" class="trip-card__shared trip-card__shared--invite">Invitation</span>
          <span v-else-if="!plan.isOwner" class="trip-card__shared">Invité</span>
          <!-- Actions du voyage (sans ouvrir la carte). -->
          <v-menu location="bottom end">
            <template #activator="{ props: menuProps }">
              <v-btn
                v-bind="menuProps"
                :icon="mdiDotsVertical"
                size="small"
                variant="text"
                class="trip-card__menu"
                aria-label="Actions du voyage"
                :loading="duplicatingId === plan.id"
                @click.stop
                @keydown.enter.stop
              />
            </template>
            <v-list density="compact">
              <v-list-item :prepend-icon="mdiContentCopy" title="Dupliquer" @click="onDuplicate(plan)" />
              <v-list-item
                :prepend-icon="plan.archived ? mdiArchiveArrowUpOutline : mdiArchiveArrowDownOutline"
                :title="plan.archived ? 'Désarchiver' : 'Archiver'"
                @click="onArchive(plan, !plan.archived)"
              />
              <!-- Supprimer : créateur seulement (comme dans la page du voyage). -->
              <v-list-item v-if="plan.canDelete ?? plan.isOwner" :prepend-icon="mdiTrashCanOutline" title="Supprimer" base-color="error" @click="onDelete(plan)" />
            </v-list>
          </v-menu>
        </header>

        <div class="trip-card__stops">
          <template v-if="plan.stops?.length">
            <template v-for="(stop, index) in plan.stops" :key="`${index}-${stop.title}`">
              <span class="trip-card__stop">
                <v-icon :icon="mdiMapMarker" size="13" />
                {{ stop.title }}
              </span>
              <v-icon v-if="index < plan.stops.length - 1" :icon="mdiArrowRight" size="14" class="trip-card__arrow" />
            </template>
          </template>
          <span v-else class="trip-card__no-stop">Aucune étape pour l'instant</span>
        </div>

        <footer class="trip-card__foot">
          <div class="trip-card__people">
            <span class="trip-card__avatars">
              <v-avatar v-for="person in plan.participants?.slice(0, 4)" :key="person.displayName" size="28" color="primary" class="trip-card__avatar">
                <v-img v-if="person.avatarUrl" :src="person.avatarUrl" cover />
                <span v-else class="trip-card__initial">{{ person.displayName.charAt(0).toUpperCase() }}</span>
              </v-avatar>
            </span>
            <span class="trip-card__names">{{ participantNames(plan) }}</span>
          </div>
          <span class="trip-card__count">
            <v-icon :icon="mdiMapMarkerOutline" size="14" />
            {{ plan.placeCount }} adresse{{ plan.placeCount > 1 ? 's' : '' }}
          </span>
        </footer>
      </article>
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import EmptyState from '@/components/app/EmptyState.vue'
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import { useTripPlansList } from '@/composables/tripPlans/useTripPlansList'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import ModalCreateTripPlan from './components/ModalCreateTripPlan.vue'
import ModalDeleteTripPlan from './components/ModalDeleteTripPlan.vue'
import type { ITripPlanSummary } from './interfaces/ITripPlan'
import { formatTripDates, tripDurationDays } from './tripDays'
import {
  mdiArchiveArrowDownOutline,
  mdiArchiveArrowUpOutline,
  mdiArchiveOutline,
  mdiArrowRight,
  mdiBagSuitcaseOutline,
  mdiCalendarRange,
  mdiContentCopy,
  mdiDotsVertical,
  mdiLightbulbOnOutline,
  mdiTrashCanOutline,
  mdiMapMarker,
  mdiMapMarkerOutline,
  mdiMapMarkerPath,
  mdiPlus
} from '@mdi/js'
import { useLoaderStore } from '@/stores/loaderStore'
import { computed, onMounted, ref } from 'vue'
import { tripPlansService } from '@/services/tripPlansService'
import { useRoute } from 'vue-router'
import useToast from '@/composables/utils/useToast'

const { isLoading, plans, load, duplicate } = useTripPlansList()
const toast = useToast()

// ─── Onglets Actifs / Archivés (dans l'URL : ?onglet=archives, pour le retour arrière) ─────
const route = useRoute()
const tab = ref<'active' | 'archived'>(route.query.onglet === 'archives' ? 'archived' : 'active')
const setTab = (value: 'active' | 'archived') => {
  tab.value = value
  router.replace({ query: { ...route.query, onglet: value === 'archived' ? 'archives' : undefined } })
}
const activePlans = computed(() => plans.value.filter((p) => !p.archived))
const archivedPlans = computed(() => plans.value.filter((p) => p.archived))
const visiblePlans = computed(() => (tab.value === 'archived' ? archivedPlans.value : activePlans.value))

// Archiver / désarchiver (pour soi) : la carte change d'onglet tout de suite.
const onArchive = async (plan: ITripPlanSummary, archived: boolean) => {
  plan.archived = archived
  try {
    await tripPlansService.archive(plan.id, archived)
    toast.displaySuccess({ message: archived ? `« ${plan.title} » archivé.` : `« ${plan.title} » remis dans les voyages actifs.`, hideCloseButton: true })
  } catch {
    plan.archived = !archived
    toast.displayError({ message: archived ? "Impossible d'archiver ce voyage." : 'Impossible de désarchiver ce voyage.' })
  }
}

// Suppression confirmée : la carte disparaît de la liste.
const onDelete = (plan: ITripPlanSummary) => {
  open({
    component: ModalDeleteTripPlan,
    componentProps: { planId: plan.id, planTitle: plan.title, onDeleted: () => (plans.value = plans.value.filter((p) => p.id !== plan.id)) }
  })
}

// Copie du voyage, ouverte tout de suite (pour la renommer, changer les dates…).
const duplicatingId = ref<number | null>(null)
const onDuplicate = async (plan: ITripPlanSummary) => {
  duplicatingId.value = plan.id
  try {
    const result = await duplicate(plan.id)
    if (!result) return
    toast.displaySuccess({ message: `« ${plan.title} » dupliqué.`, hideCloseButton: true })
    openPlan(result.slug ?? result.id)
  } finally {
    duplicatingId.value = null
  }
}
const { open } = useModalStore()

const openCreateModal = () => {
  open({ component: ModalCreateTripPlan })
}

const openPlan = (id: number | string) => {
  router.push({ name: RouteName.TRIP_PLAN_DETAIL, params: { id } })
}

// « Martin, Louise et 2 autres »
const participantNames = (plan: ITripPlanSummary) => {
  const names = (plan.participants ?? []).map((p) => p.displayName)
  if (names.length <= 1) return names[0] ?? ''
  if (names.length <= 3) return `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}`
  return `${names.slice(0, 2).join(', ')} et ${names.length - 2} autres`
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
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 18px;
}

.trip-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px;
  border-radius: 20px;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-border-color), 0.1);
  box-shadow: 0 4px 18px -8px rgba(0, 0, 0, 0.25);
  cursor: pointer;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.trip-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 14px 30px -12px rgba(0, 0, 0, 0.35);
}

.trip-card--skeleton {
  cursor: default;
}

.trip-tabs {
  display: inline-flex;
  gap: 4px;
  padding: 4px;
  margin-bottom: 18px;
  border-radius: 999px;
  background: rgba(var(--v-theme-on-surface), 0.06);
}

.trip-tabs__btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 16px;
  border: none;
  border-radius: 999px;
  background: none;
  color: rgba(var(--v-theme-on-surface), 0.7);
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;
}

.trip-tabs__btn--active {
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-primary));
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12);
}

.trip-tabs__count {
  min-width: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: rgba(var(--v-theme-on-surface), 0.08);
  font-size: 0.72rem;
  text-align: center;
}

.trip-tabs__empty {
  margin: 8px 0 0;
  color: rgba(var(--v-theme-on-surface), 0.6);
}

.trip-card__menu {
  flex-shrink: 0;
  margin: -6px -8px 0 auto;
}

.trip-card__head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.trip-card__icon {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 14px;
  color: #fff;
  background: linear-gradient(135deg, rgb(var(--v-theme-primary)), #2f3f28);
}

.trip-card__heading {
  flex: 1;
  min-width: 0;
}

.trip-card__title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 800;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.trip-card__dates {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 3px;
  font-size: 0.82rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* Plan d'exemple (donné à chaque compte). */
.trip-card__shared--example {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: #8a5a00 !important;
  background: #fff3d6 !important;
}

/* Invitation à accepter ou refuser (dans le voyage). */
.trip-card__shared--invite {
  color: #fff !important;
  background: rgb(var(--v-theme-primary)) !important;
}

.trip-card__shared {
  flex-shrink: 0;
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 800;
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.1);
}

/* Étapes : pastilles reliées par des flèches, sur plusieurs lignes si besoin. */
.trip-card__stops {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 4px;
  padding: 12px;
  border-radius: 14px;
  background: rgba(var(--v-theme-primary), 0.06);
}

.trip-card__stop {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 4px 10px 4px 8px;
  border-radius: 999px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  font-size: 0.82rem;
  font-weight: 700;
}

.trip-card__stop .v-icon {
  color: rgb(var(--v-theme-primary));
}

.trip-card__arrow {
  color: rgba(var(--v-theme-on-surface), 0.4);
}

.trip-card__no-stop {
  font-size: 0.82rem;
  font-style: italic;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.trip-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: auto;
}

.trip-card__people {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.trip-card__avatars {
  display: flex;
  flex-shrink: 0;
}

.trip-card__avatar {
  border: 2px solid rgb(var(--v-theme-surface));
}

.trip-card__avatar + .trip-card__avatar {
  margin-left: -9px;
}

.trip-card__initial {
  font-size: 0.75rem;
  font-weight: 800;
  color: #fff;
}

.trip-card__names {
  font-size: 0.8rem;
  font-weight: 600;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.trip-card__count {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 0.78rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
