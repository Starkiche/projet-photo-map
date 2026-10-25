<template>
  <!-- Page "Défi" : calendrier du mois en cours. Jour joué = case noire avec le score ; jour jouable
       = case blanche avec le nom du jour ; jours à venir grisés. Un appui sur une case ouvre le défi
       de ce jour (partie, reprise, ou score si déjà joué). -->
  <div class="challenges-page">
    <header class="challenges-title">
      <span class="challenges-title__icon"><v-icon :icon="mdiMapMarkerQuestionOutline" size="24" /></span>
      <div>
        <h1 class="challenges-title__heading">Défi du jour</h1>
        <p class="challenges-title__sub">Chaque jour, un nouveau défi avec 5 photos géolocalisées publiques de la communauté</p>
      </div>
    </header>

    <div v-if="isLoading" class="d-flex justify-center py-10">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <template v-else-if="month">
      <!-- Défi du jour mis en avant -->
      <button v-if="todayDay" type="button" class="challenges-today" @click="openDay(todayDay)">
        <span class="challenges-today__text">
          <span class="challenges-today__label">Aujourd'hui</span>
          <span class="challenges-today__state">{{ todayLabel }}</span>
        </span>
        <span v-if="todayDay.status === 'played'" class="challenges-today__score">{{ formatScore(todayDay.score) }}</span>
        <v-icon v-else :icon="mdiArrowRight" size="24" />
      </button>

      <!-- Règles du jeu : dépliées tant qu'aucun défi du mois n'a été joué. -->
      <section class="challenges-rules" :class="{ 'challenges-rules--open': rulesOpen }">
        <button type="button" class="challenges-rules__toggle" :aria-expanded="rulesOpen" @click="rulesOpen = !rulesOpen">
          <v-icon :icon="mdiHelpCircleOutline" size="20" />
          <span class="flex-grow-1">Comment ça marche ?</span>
          <v-icon :icon="mdiChevronDown" size="20" class="challenges-rules__chevron" />
        </button>
        <div v-if="rulesOpen" class="challenges-rules__body">
          <p>Pour chacune des 5 photos, devinez où elle a été prise en 3 étapes :</p>
          <ol class="challenges-rules__steps">
            <li><strong>Le continent</strong><span>100 pts</span></li>
            <li><strong>Le pays</strong><span>300 pts · 100 pour un pays voisin</span></li>
            <li><strong>Le lieu exact sur la carte</strong><span>jusqu'à 600 pts · ≈ 525 à 100 km, 400 à 300 km, 160 à 1000 km</span></li>
          </ol>
          <p>
            La bonne réponse s'affiche après chaque étape. Jusqu'à <strong>1 000 points par photo</strong>, soit
            <strong>5 000 par jour</strong>.
          </p>
          <ul class="challenges-rules__list">
            <li>Une seule partie par jour, que vous pouvez quitter et reprendre.</li>
            <li>Les jours passés du mois restent jouables depuis le calendrier.</li>
            <li>Chaque mois, un classement de tous les joueurs.</li>
            <li>Les photos viennent des albums publics : les vôtres peuvent en faire partie (désactivable dans Paramètres › Confidentialité).</li>
          </ul>
        </div>
      </section>

      <section class="challenges-calendar">
        <h2 class="challenges-calendar__month">{{ monthLabel }}</h2>
        <div class="challenges-calendar__weekdays">
          <span v-for="d in WEEKDAYS" :key="d">{{ d }}</span>
        </div>
        <div class="challenges-calendar__grid">
          <span v-for="n in leadingBlanks" :key="`blank-${n}`" class="challenges-day challenges-day--blank" />
          <button
            v-for="day in month.days"
            :key="day.date"
            type="button"
            class="challenges-day"
            :class="[`challenges-day--${day.status}`, { 'challenges-day--today': day.date === month.today }]"
            :disabled="day.status === 'future'"
            :aria-label="ariaLabel(day)"
            @click="openDay(day)"
          >
            <template v-if="day.status === 'played'">
              <span class="challenges-day__num">{{ dayNumber(day.date) }}</span>
              <span class="challenges-day__score">{{ formatScore(day.score) }}</span>
            </template>
            <template v-else>
              <span class="challenges-day__name">{{ weekdayShort(day.date) }}</span>
              <span class="challenges-day__num">{{ dayNumber(day.date) }}</span>
              <span v-if="day.status === 'in_progress'" class="challenges-day__dot" aria-hidden="true" />
              <v-icon v-if="day.status === 'disabled'" :icon="mdiCancel" size="12" class="challenges-day__off" />
            </template>
          </button>
        </div>
        <div class="challenges-legend">
          <span><i class="challenges-legend__swatch challenges-legend__swatch--played" /> Joué (score)</span>
          <span><i class="challenges-legend__swatch challenges-legend__swatch--playable" /> À jouer</span>
          <span><i class="challenges-legend__swatch challenges-legend__swatch--progress" /> En cours</span>
        </div>
      </section>

      <!-- Classement du mois : total des points des défis terminés ce mois-ci. -->
      <section class="challenges-ranking">
        <h2 class="challenges-ranking__title">Classement de {{ monthName }}</h2>
        <p class="challenges-ranking__sub">Total des points des défis terminés ce mois-ci</p>
        <ChallengeRankingList :entries="monthRanking" empty-text="Personne n'a encore terminé de défi ce mois-ci." />
      </section>
    </template>

    <div v-else class="text-center text-medium-emphasis py-10">{{ errorMessage }}</div>
  </div>
</template>

<script setup lang="ts">
import { useChallengeNewBadge } from '@/composables/challenge/useChallengeNewBadge'
import router from '@/router'
import RouteName from '@/router/RouteName'
import {
  challengeErrorOf,
  challengeService,
  type ChallengeLeaderboardEntry,
  type ChallengeMonthDay
} from '@/services/challengeService'
import ChallengeRankingList from './components/ChallengeRankingList.vue'
import { useLoaderStore } from '@/stores/loaderStore'
import { mdiArrowRight, mdiCancel, mdiChevronDown, mdiHelpCircleOutline, mdiMapMarkerQuestionOutline } from '@mdi/js'
import { computed, onMounted, ref } from 'vue'

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

const { refreshChallengeBadge } = useChallengeNewBadge()

const month = ref<{ month: string; today: string; days: ChallengeMonthDay[] } | null>(null)
const monthRanking = ref<ChallengeLeaderboardEntry[]>([])
const isLoading = ref(true)
const errorMessage = ref('')

const parseDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d)
}

const monthName = computed(() =>
  month.value ? parseDate(`${month.value.month}-01`).toLocaleDateString('fr-FR', { month: 'long' }) : ''
)

const monthLabel = computed(() => {
  if (!month.value) return ''
  const label = parseDate(`${month.value.month}-01`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
})

// Cases vides avant le 1er du mois (semaine commençant le lundi).
const leadingBlanks = computed(() => {
  if (!month.value) return 0
  return (parseDate(`${month.value.month}-01`).getDay() + 6) % 7
})

const todayDay = computed(() => month.value?.days.find((d) => d.date === month.value?.today))
// Règles : ouvertes par défaut tant qu'aucun défi du mois n'a été joué (cf. onMounted).
const rulesOpen = ref(false)
const todayLabel = computed(() => {
  switch (todayDay.value?.status) {
    case 'played':
      return 'Défi terminé, votre score'
    case 'in_progress':
      return 'Reprendre la partie'
    case 'disabled':
      return 'Défi indisponible aujourd\'hui'
    default:
      return 'Jouer le défi du jour'
  }
})

const dayNumber = (date: string) => Number(date.slice(8, 10))
const weekdayShort = (date: string) => parseDate(date).toLocaleDateString('fr-FR', { weekday: 'short' })
const formatScore = (score: number | null) => (score ?? 0).toLocaleString('fr-FR')

const ariaLabel = (day: ChallengeMonthDay) => {
  const label = parseDate(day.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  if (day.status === 'played') return `${label} : joué, ${formatScore(day.score)} points`
  if (day.status === 'future') return `${label} : à venir`
  if (day.status === 'disabled') return `${label} : défi indisponible`
  if (day.status === 'in_progress') return `${label} : partie en cours`
  return `${label} : à jouer`
}

const openDay = (day: ChallengeMonthDay) => {
  if (day.status === 'future') return
  router.push({ name: RouteName.CHALLENGE_GAME, params: { date: day.date } })
}

onMounted(async () => {
  // Statut du jour relu (pastille "NEW" à jour en revenant d'une partie).
  refreshChallengeBadge()
  try {
    const [calendar, ranking] = await Promise.all([challengeService.month(), challengeService.monthLeaderboard()])
    month.value = calendar
    rulesOpen.value = !calendar.days.some((d) => d.status === 'played' || d.status === 'in_progress')
    monthRanking.value = ranking.leaderboard
  } catch (err) {
    errorMessage.value = challengeErrorOf(err).message
  } finally {
    isLoading.value = false
    useLoaderStore().hide()
  }
})
</script>

<style scoped>
.challenges-rules {
  margin-bottom: 20px;
  border-radius: 16px;
  background: rgba(var(--v-theme-primary), 0.08);
  overflow: hidden;
}

.challenges-rules__toggle {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 14px 16px;
  border: none;
  background: none;
  color: inherit;
  font-weight: 700;
  font-size: 0.9375rem;
  text-align: left;
  cursor: pointer;
}

.challenges-rules__chevron {
  transition: transform 0.2s ease;
}

.challenges-rules--open .challenges-rules__chevron {
  transform: rotate(180deg);
}

.challenges-rules__body {
  padding: 0 16px 16px;
  font-size: 0.875rem;
  line-height: 1.5;
}

.challenges-rules__body p {
  margin: 0 0 10px;
}

.challenges-rules__steps {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0 0 12px;
  padding: 0;
  list-style: none;
  counter-reset: step;
}

.challenges-rules__steps li {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
  padding: 8px 12px;
  border-radius: 10px;
  background: rgb(var(--v-theme-surface));
  counter-increment: step;
}

.challenges-rules__steps li::before {
  content: counter(step);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  color: #fff;
  font-size: 0.75rem;
  font-weight: 700;
}

.challenges-rules__steps li span {
  margin-left: auto;
  font-size: 0.8125rem;
  font-weight: 600;
  color: rgb(var(--v-theme-primary));
}

.challenges-rules__list {
  margin: 0;
  padding-left: 18px;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.challenges-rules__list li + li {
  margin-top: 4px;
}

.challenges-page {
  max-width: 560px;
  margin: 0 auto;
  padding: 20px 16px 32px;
}

.challenges-title {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 18px;
}

.challenges-title__icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: 14px;
  color: #fff;
  background: linear-gradient(135deg, #7c3aed, rgb(var(--v-theme-primary)));
}

.challenges-title__heading {
  margin: 0;
  font-size: 1.6rem;
  font-weight: 800;
  line-height: 1.15;
}

.challenges-title__sub {
  margin: 2px 0 0;
  font-size: 0.85rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* --- Défi du jour --- */
.challenges-today {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  margin-bottom: 20px;
  padding: 16px 18px;
  border: none;
  border-radius: 18px;
  color: #fff;
  text-align: left;
  background: linear-gradient(135deg, rgb(var(--v-theme-primary)), #2f3f28);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
  cursor: pointer;
}

.challenges-today__text {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.challenges-today__label {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.8;
}

.challenges-today__state {
  font-size: 1.1rem;
  font-weight: 800;
}

.challenges-today__score {
  font-size: 1.5rem;
  font-weight: 900;
}

/* --- Calendrier --- */
.challenges-calendar__month {
  margin: 0 0 12px;
  font-size: 1.15rem;
  font-weight: 800;
  text-align: center;
}

.challenges-calendar__weekdays,
.challenges-calendar__grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
}

.challenges-calendar__weekdays {
  margin-bottom: 6px;
  font-size: 0.72rem;
  font-weight: 700;
  text-align: center;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.challenges-day {
  position: relative;
  aspect-ratio: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  padding: 2px;
  border-radius: 12px;
  border: 1.5px solid rgba(var(--v-border-color), 0.2);
  /* Case "blanche" : fond clair du thème (blanc en clair, gris foncé en sombre). */
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  appearance: none;
  cursor: pointer;
  transition: transform 0.12s ease;
}

.challenges-day:not(:disabled):active {
  transform: scale(0.94);
}

.challenges-day--blank {
  border: none;
  background: none;
  cursor: default;
}

/* Joué : case "noire" (inversée en mode sombre pour rester contrastée) avec le score. */
.challenges-day--played {
  border-color: transparent;
  background: rgb(var(--v-theme-on-surface));
  color: rgb(var(--v-theme-surface));
}

.challenges-day--future {
  opacity: 0.4;
  background: rgba(var(--v-theme-on-surface), 0.06);
  cursor: default;
}

.challenges-day--disabled {
  background: rgba(var(--v-theme-on-surface), 0.06);
}

.challenges-day--today:not(.challenges-day--played) {
  border-color: rgb(var(--v-theme-primary));
  border-width: 2px;
}

.challenges-day__name {
  font-size: 0.62rem;
  font-weight: 600;
  text-transform: lowercase;
  opacity: 0.7;
}

.challenges-day__num {
  font-size: 0.95rem;
  font-weight: 800;
  line-height: 1;
}

.challenges-day--played .challenges-day__num {
  font-size: 0.65rem;
  font-weight: 600;
  opacity: 0.7;
}

.challenges-day__score {
  font-size: 0.78rem;
  font-weight: 900;
  line-height: 1.1;
}

.challenges-day__dot {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ef6c00;
}

.challenges-day__off {
  position: absolute;
  top: 5px;
  right: 5px;
  opacity: 0.6;
}

.challenges-legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px 16px;
  margin-top: 14px;
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.challenges-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.challenges-legend__swatch {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 4px;
  border: 1.5px solid rgba(var(--v-border-color), 0.3);
}

.challenges-legend__swatch--played {
  border-color: transparent;
  background: rgb(var(--v-theme-on-surface));
}

.challenges-legend__swatch--playable {
  background: rgb(var(--v-theme-surface));
}

.challenges-legend__swatch--progress {
  border-color: transparent;
  background: #ef6c00;
  border-radius: 50%;
}

/* --- Classement du mois --- */
.challenges-ranking {
  margin-top: 28px;
}

.challenges-ranking__title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 800;
  text-align: center;
}

.challenges-ranking__sub {
  margin: 2px 0 12px;
  font-size: 0.8rem;
  text-align: center;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

@media (max-width: 600px) {
  .challenges-title__heading {
    font-size: 1.35rem;
  }

  .challenges-calendar__weekdays,
  .challenges-calendar__grid {
    gap: 4px;
  }

  .challenges-day {
    border-radius: 9px;
  }
}
</style>
