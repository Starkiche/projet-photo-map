<template>
  <div class="trip-plans-page pa-5">
    <!-- Bandeau avec la photo entière (route, carte dépliée) : à quoi sert la page, ce qu'on y trouve, et le bouton. -->
    <PageHeroBanner
      :image="plansBanner"
      title="Mes plans de voyage"
      subtitle="Préparez vos voyages étape par étape : les adresses à ne pas manquer, les trajets, les hébergements, le budget, et partagez-les avec ceux qui partent avec vous."
      eyebrow="Préparez la suite"
      :icon="mdiMapMarkerPath"
      split
      class="trip-banner"
    >
      <div class="trip-intro__features">
        <span v-for="feature in FEATURES" :key="feature.label" class="trip-intro__feature">
          <v-icon :icon="feature.icon" size="16" />
          {{ feature.label }}
        </span>
      </div>
    </PageHeroBanner>

    <!-- Invitations en attente : réponse sans ouvrir le voyage. -->
    <section v-if="pendingInvites.length" class="trip-invites">
      <h2 class="trip-section-title">
        <v-icon :icon="mdiEmailOutline" size="18" />
        {{ pendingInvites.length > 1 ? `${pendingInvites.length} invitations` : '1 invitation' }}
      </h2>
      <div v-for="plan in pendingInvites" :key="plan.id" class="trip-invites__row">
        <v-avatar size="36" color="primary" class="flex-shrink-0">
          <v-img alt="" v-if="ownerOf(plan)?.avatarUrl" :src="ownerOf(plan)!.avatarUrl" cover />
          <span v-else class="trip-card__initial">{{ (ownerOf(plan)?.displayName ?? '?').charAt(0).toUpperCase() }}</span>
        </v-avatar>
        <div class="trip-invites__text">
          <span><strong>{{ ownerOf(plan)?.displayName ?? 'Quelqu’un' }}</strong> vous invite à <strong>« {{ plan.title }} »</strong></span>
          <span class="trip-invites__sub">
            <template v-if="decliningId === plan.id">Vous serez retiré du voyage, des adresses et billets où vous étiez inscrit, et vos billets joints seront supprimés.</template>
            <template v-else>{{ formatTripDates(plan.startDate, plan.endDate) }}</template>
          </span>
        </div>
        <div class="trip-invites__actions">
          <template v-if="decliningId === plan.id">
            <PmBtn variant="text" size="sm" text="Annuler" :disabled="respondingId === plan.id" @click="decliningId = null" />
            <PmBtn tone="danger" size="sm" text="Refuser" :loading="respondingId === plan.id" @click="respondInvite(plan, false)" />
          </template>
          <template v-else>
            <PmBtn variant="text" size="sm" text="Voir" @click="openPlan(plan.slug ?? plan.id)" />
            <PmBtn variant="outline" size="sm" text="Refuser" :disabled="respondingId === plan.id" @click="decliningId = plan.id" />
            <PmBtn size="sm" text="Accepter" :loading="respondingId === plan.id" @click="respondInvite(plan, true)" />
          </template>
        </div>
      </div>
    </section>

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

    <!-- Prochain voyage (en cours, sinon le plus proche à venir) mis en avant. -->
    <article
      v-if="tab === 'active' && nextTrip"
      class="trip-next"
      role="link"
      tabindex="0"
      @click="openPlan(nextTrip.plan.slug ?? nextTrip.plan.id)"
      @keydown.enter="openPlan(nextTrip.plan.slug ?? nextTrip.plan.id)"
    >
      <div class="trip-next__badge">
        <v-icon :icon="mdiCalendarClockOutline" size="18" />
        {{ nextTrip.label }}
      </div>
      <h2 class="trip-next__title">{{ nextTrip.plan.title }}</h2>
      <p class="trip-next__dates">
        <v-icon :icon="mdiCalendarRange" size="14" />
        {{ formatTripDates(nextTrip.plan.startDate, nextTrip.plan.endDate) }}
      </p>
      <p v-if="nextTrip.plan.stops?.length" class="trip-next__stops">{{ nextTrip.plan.stops.map((stop) => stop.title).join(' → ') }}</p>
      <span class="trip-next__open">Ouvrir le voyage <v-icon :icon="mdiArrowRight" size="16" /></span>
    </article>

    <p v-if="plans.length && !visiblePlans.length" class="trip-tabs__empty">
      {{ tab === 'archived' ? 'Aucun voyage archivé. Archivez un voyage terminé depuis le menu ⋮ de sa carte.' : 'Aucun voyage en cours : vos voyages archivés sont dans l\'onglet Archivés.' }}
    </p>

    <!-- Carte d'un voyage : nom, dates et durée, étapes dans l'ordre (Turin → Sacra di San Michele
         → Florence), participants. -->
    <div v-if="plans.length && (gridPlans.length || tab === 'active')" class="trip-plans-grid">
      <article
        v-for="plan in gridPlans"
        :key="plan.id"
        class="trip-card"
        role="link"
        tabindex="0"
        @click="openPlan(plan.slug ?? plan.id)"
        @keydown.enter="openPlan(plan.slug ?? plan.id)"
      >
        <header class="trip-card__head">
          <span class="trip-card__icon"><v-icon :icon="mdiBagSuitcaseOutline" size="20" /></span>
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
            <v-icon :icon="mdiLightbulbOnOutline" size="12" />
            Exemple
          </span>
          <span v-if="plan.isTemplate" class="trip-card__shared trip-card__shared--example" title="Copié comme plan d'exemple pour chaque compte (suppression réservée aux admins)">
            <v-icon :icon="mdiLightbulbOnOutline" size="12" />
            Modèle
          </span>
          <span v-if="plan.invitePending" class="trip-card__shared trip-card__shared--invite">Invitation</span>
          <span v-else-if="!plan.isOwner" class="trip-card__shared">Invité</span>
          <!-- Actions du voyage (sans ouvrir la carte). -->
          <v-menu location="bottom end">
            <template #activator="{ props: menuProps }">
              <PmIconBtn
                v-bind="menuProps"
                :icon="mdiDotsVertical"
                class="trip-card__menu"
                label="Actions du voyage"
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
                <v-icon :icon="mdiMapMarker" size="12" />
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
                <v-img alt="" v-if="person.avatarUrl" :src="person.avatarUrl" cover />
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

      <!-- Nouveau voyage, à la suite des cartes (onglet Actifs). -->
      <button v-if="tab === 'active'" type="button" class="trip-card trip-card--new" @click="openCreateModal()">
        <span class="trip-card--new__icon"><v-icon :icon="mdiPlus" size="24" /></span>
        <span class="trip-card--new__title">Planifier un voyage</span>
        <span class="trip-card--new__sub">Un nom, des dates, et c'est parti</span>
      </button>
    </div>

    <RouterLink :to="{ name: RouteName.HELP_TOPIC, params: { slug: 'creer-plan-voyage' } }" class="trip-help">
      <v-icon :icon="mdiHelpCircleOutline" size="16" />
      Comment ça marche ? Voir l'aide « Planifier un voyage »
    </RouterLink>
  </div>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PageHeroBanner from '@/components/app/PageHeroBanner.vue'
import plansBanner from '@/assets/images/story/01-depart.webp'
import EmptyState from '@/components/app/EmptyState.vue'
import SkeletonBlock from '@/components/app/SkeletonBlock.vue'
import { useTripPlansList } from '@/composables/tripPlans/useTripPlansList'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import ModalCreateTripPlan from './components/ModalCreateTripPlan.vue'
import ModalDeleteTripPlan from './components/ModalDeleteTripPlan.vue'
import type { ITripPlanSummary } from './interfaces/ITripPlan'
import { formatTripDates, parseDashDate, tripDurationDays } from './tripDays'
import {
  mdiAccountGroupOutline,
  mdiCalendarClockOutline,
  mdiCalendarMonthOutline,
  mdiCashMultiple,
  mdiEmailOutline,
  mdiFilePdfBox,
  mdiHelpCircleOutline,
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
import { RouterLink, useRoute } from 'vue-router'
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
// Invitations en attente : à part (encart du haut), pas dans les onglets.
const activePlans = computed(() => plans.value.filter((p) => !p.archived && !p.invitePending))
const archivedPlans = computed(() => plans.value.filter((p) => p.archived))
const visiblePlans = computed(() => (tab.value === 'archived' ? archivedPlans.value : activePlans.value))
// Grille : sans le prochain voyage, déjà mis en avant au-dessus.
const gridPlans = computed(() => (tab.value === 'active' && nextTrip.value ? visiblePlans.value.filter((p) => p.id !== nextTrip.value!.plan.id) : visiblePlans.value))

const FEATURES = [
  { icon: mdiCalendarMonthOutline, label: 'Agenda jour par jour' },
  { icon: mdiAccountGroupOutline, label: 'À plusieurs' },
  { icon: mdiCashMultiple, label: 'Budget partagé' },
  { icon: mdiFilePdfBox, label: 'Export PDF' }
]

// ─── Prochain voyage : en cours, sinon le plus proche à venir ─────
const DAY_MS = 86400000
const nextTrip = computed(() => {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const dated = activePlans.value
    .map((plan) => ({ plan, start: parseDashDate(plan.startDate), end: parseDashDate(plan.endDate) ?? parseDashDate(plan.startDate) }))
    .filter((t): t is { plan: ITripPlanSummary; start: Date; end: Date } => !!t.start && !!t.end)
  const ongoing = dated.find((t) => t.start <= today && today <= t.end)
  if (ongoing) {
    const day = Math.round((today.getTime() - ongoing.start.getTime()) / DAY_MS) + 1
    const total = Math.round((ongoing.end.getTime() - ongoing.start.getTime()) / DAY_MS) + 1
    return { plan: ongoing.plan, label: total > 1 ? `En cours · jour ${day} sur ${total}` : "Aujourd'hui" }
  }
  const upcoming = dated.filter((t) => t.start > today).sort((a, b) => a.start.getTime() - b.start.getTime())[0]
  if (!upcoming) return null
  const days = Math.round((upcoming.start.getTime() - today.getTime()) / DAY_MS)
  return { plan: upcoming.plan, label: days === 1 ? 'Départ demain' : `Départ dans ${days} jours` }
})

// ─── Invitations ─────
const pendingInvites = computed(() => plans.value.filter((p) => p.invitePending))
const ownerOf = (plan: ITripPlanSummary) => plan.participants?.find((p) => p.role === 'owner')
const decliningId = ref<number | null>(null)
const respondingId = ref<number | null>(null)
const respondInvite = async (plan: ITripPlanSummary, accept: boolean) => {
  respondingId.value = plan.id
  try {
    await tripPlansService.respondInvitation(plan.id, accept)
    if (accept) {
      plan.invitePending = undefined
      toast.displaySuccess({ message: `Vous avez rejoint « ${plan.title} ».`, hideCloseButton: true })
    } else {
      plans.value = plans.value.filter((p) => p.id !== plan.id)
      toast.displaySuccess({ message: 'Invitation refusée.', hideCloseButton: true })
    }
  } catch {
    toast.displayError({ message: "Impossible de répondre à l'invitation." })
  } finally {
    respondingId.value = null
    decliningId.value = null
  }
}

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
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-border-color), 0.1);
  box-shadow: var(--pm-shadow-strong);
  cursor: pointer;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.trip-card:hover {
  transform: translateY(-3px);
  box-shadow: var(--pm-shadow-lg);
}

.trip-card--skeleton {
  cursor: default;
}

.trip-banner {
  margin-bottom: 24px;
}

/* Ce qu'on trouve dans un plan : pastilles en verre dépoli sur la photo. */
.trip-intro__features {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}

.trip-intro__feature {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-35));
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-12));
  backdrop-filter: blur(6px);
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-sm);
  font-weight: 700;
}

.trip-section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 10px;
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

.trip-invites {
  margin-bottom: 22px;
  padding: 14px 16px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  border: 1px solid rgba(var(--v-theme-primary), var(--pm-alpha-25));
}

.trip-invites__row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 12px;
  padding: 8px 0;
}

.trip-invites__row + .trip-invites__row {
  border-top: 1px solid rgba(var(--v-border-color), 0.12);
}

.trip-invites__text {
  flex: 1 1 240px;
  display: flex;
  flex-direction: column;
  font-size: var(--pm-text-md);
}

.trip-invites__sub {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.trip-invites__actions {
  display: flex;
  gap: 6px;
  margin-left: auto;
}

/* Prochain voyage */
.trip-next {
  position: relative;
  margin-bottom: 20px;
  padding: 22px 24px;
  border-radius: var(--pm-radius-xl);
  color: rgb(var(--v-theme-pmWhite));
  background: linear-gradient(135deg, rgb(var(--v-theme-primary)), rgba(var(--v-theme-primary), var(--pm-alpha-75)));
  box-shadow: var(--pm-shadow-lg);
  cursor: pointer;
  transition: transform 0.15s ease;
}

.trip-next:hover {
  transform: translateY(-2px);
}

.trip-next__badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  font-size: var(--pm-text-sm);
  font-weight: 800;
}

.trip-next__title {
  margin: 10px 0 2px;
  font-size: var(--pm-text-3xl);
  font-weight: 800;
  line-height: 1.2;
}

.trip-next__dates,
.trip-next__stops {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 2px 0 0;
  opacity: var(--pm-alpha-90);
}

.trip-next__open {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 14px;
  font-weight: 800;
}

/* Carte « Planifier un voyage » en fin de grille */
.trip-card--new {
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 180px;
  border: 2px dashed rgba(var(--v-theme-primary), var(--pm-alpha-35));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-4));
  box-shadow: none;
  color: rgb(var(--v-theme-primaryText));
  font: inherit;
}

.trip-card--new__icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.trip-card--new__title {
  font-weight: 800;
}

.trip-card--new__sub {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.trip-help {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 28px;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  font-size: var(--pm-text-md);
  text-decoration: none;
}

.trip-help:hover {
  color: rgb(var(--v-theme-primaryText));
  text-decoration: underline;
}

.trip-tabs {
  display: inline-flex;
  gap: 4px;
  padding: 4px;
  margin-bottom: 18px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.trip-tabs__btn {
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

.trip-tabs__btn--active {
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-primaryText));
  box-shadow: var(--pm-shadow-sm);
}

.trip-tabs__count {
  min-width: 20px;
  padding: 0 6px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  font-size: var(--pm-text-xs);
  text-align: center;
}

.trip-tabs__empty {
  margin: 8px 0 0;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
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
  border-radius: var(--pm-radius-lg);
  color: rgb(var(--v-theme-pmWhite));
  background: linear-gradient(135deg, rgb(var(--v-theme-primary)), rgb(var(--v-theme-pmForest)));
}

.trip-card__heading {
  flex: 1;
  min-width: 0;
}

.trip-card__title {
  margin: 0;
  font-size: var(--pm-text-xl);
  font-weight: 800;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.trip-card__dates {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 3px;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* Plan d'exemple (donné à chaque compte). */
.trip-card__shared--example {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: rgb(var(--v-theme-pmOchre)) !important;
  background: rgb(var(--v-theme-pmCream)) !important;
}

/* Invitation à accepter ou refuser (dans le voyage). */
.trip-card__shared--invite {
  color: rgb(var(--v-theme-pmWhite)) !important;
  background: rgb(var(--v-theme-primary)) !important;
}

.trip-card__shared {
  flex-shrink: 0;
  padding: 2px 9px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-2xs);
  font-weight: 800;
  color: rgb(var(--v-theme-primaryText));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

/* Étapes : pastilles reliées par des flèches, sur plusieurs lignes si besoin. */
.trip-card__stops {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 4px;
  padding: 12px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.trip-card__stop {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 4px 10px 4px 8px;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-sm);
  font-size: var(--pm-text-sm);
  font-weight: 700;
}

.trip-card__stop .v-icon {
  color: rgb(var(--v-theme-primaryText));
}

.trip-card__arrow {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-35));
}

.trip-card__no-stop {
  font-size: var(--pm-text-sm);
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
  font-size: var(--pm-text-xs);
  font-weight: 800;
  color: rgb(var(--v-theme-pmWhite));
}

.trip-card__names {
  font-size: var(--pm-text-sm);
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
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
