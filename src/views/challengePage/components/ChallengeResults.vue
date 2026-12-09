<template>
  <!-- Fin de partie : retour aux défis, score, rang, puis 2 onglets — mon score (détail par photo et
       carte de mes repères) et classement du jour de ce défi (courbe de répartition des scores, puis
       liste des joueurs). Le classement du mois est sur la page Défi, sous le calendrier. -->
  <div class="challenge-results">
    <button type="button" class="challenge-results__back" @click="emit('back')">
      <v-icon :icon="mdiArrowLeft" size="18" />
      Défis
    </button>

    <div class="challenge-results__head">
      <div class="challenge-results__eyebrow">Défi du {{ dateLabel }}</div>
      <div class="challenge-results__score">{{ formatNumber(totalScore) }}<span>/ {{ formatNumber(maxScore) }}</span></div>
      <div v-if="results" class="challenge-results__rank">
        <template v-if="results.myRank">{{ ordinal(results.myRank) }} sur {{ results.playersCount }} joueur{{ results.playersCount > 1 ? 's' : '' }} · </template>
        moyenne {{ formatNumber(results.averageScore) }}
      </div>
    </div>

    <v-tabs v-model="tab" density="compact" color="primaryText" grow class="challenge-results__tabs">
      <v-tab value="score">Mon score</v-tab>
      <v-tab value="ranking">Classement</v-tab>
    </v-tabs>

    <div class="challenge-results__body">
      <!-- Mon score : chaque photo (points de chaque étape sur leur maximum), puis la carte. -->
      <template v-if="tab === 'score'">
        <div class="challenge-results__rounds">
          <div v-for="round in myRounds" :key="round.round" class="challenge-results__round">
            <img :src="challengeService.photoSrc(round.photoUrl)" alt="" class="challenge-results__thumb" />
            <div class="challenge-results__round-text">
              <div class="challenge-results__round-title">
                <span>Photo {{ round.round }}</span>
                <span class="challenge-results__round-points">
                  {{ roundTotal(round) }}<small>/ 1 000</small>
                </span>
              </div>
              <div class="challenge-results__steps">
                <span
                  v-for="s in round.steps"
                  :key="s.step"
                  class="challenge-results__step"
                  :class="stepClass(s.step, s.points)"
                >
                  {{ STEP_SHORT[s.step] }} {{ s.points }}/{{ STEP_MAX[s.step] }}
                  <template v-if="s.step === 3 && s.distanceKm != null"> · {{ formatKm(s.distanceKm) }}</template>
                </span>
              </div>
            </div>
          </div>
        </div>

        <div class="challenge-results__map-title">Mes repères</div>
        <div v-if="results" class="challenge-results__map">
          <ChallengeResultsMap :rounds="results.rounds" />
        </div>
        <div v-else-if="isLoading" class="d-flex justify-center py-8">
          <v-progress-circular indeterminate color="primary" />
        </div>
      </template>

      <div v-else-if="isLoading" class="d-flex justify-center py-8">
        <v-progress-circular indeterminate color="primary" />
      </div>
      <div v-else-if="errorMessage" class="text-center text-medium-emphasis py-8">{{ errorMessage }}</div>

      <!-- Classement du jour : répartition des scores (courbe, sa position), puis tous les joueurs. -->
      <div v-else-if="tab === 'ranking' && results">
        <div class="challenge-results__curve">
          <ChallengeScoreCurve :scores="results.leaderboard.map((e) => e.score)" :my-score="totalScore" :max-score="maxScore" />
        </div>
        <ChallengeRankingList :entries="results.leaderboard" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  challengeErrorOf,
  challengeService,
  type ChallengeResults,
  type ChallengeRound,
  type ChallengeStep
} from '@/services/challengeService'
import { mdiArrowLeft } from '@mdi/js'
import { computed, onMounted, ref } from 'vue'
import ChallengeRankingList from './ChallengeRankingList.vue'
import ChallengeResultsMap from './ChallengeResultsMap.vue'
import ChallengeScoreCurve from './ChallengeScoreCurve.vue'

const props = defineProps<{ date: string; myRounds: ChallengeRound[]; totalScore: number; maxScore: number }>()
const emit = defineEmits<{ back: [] }>()

const STEP_SHORT: Record<ChallengeStep, string> = { 1: 'Continent', 2: 'Pays', 3: 'Lieu' }
const STEP_MAX: Record<ChallengeStep, number> = { 1: 100, 2: 300, 3: 600 }

const tab = ref<'score' | 'ranking'>('score')
const results = ref<ChallengeResults | null>(null)
const isLoading = ref(false)
const errorMessage = ref('')

const dateLabel = computed(() => {
  const [y, m, d] = props.date.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
})

const formatNumber = (n: number) => n.toLocaleString('fr-FR')
const formatKm = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${Math.round(km).toLocaleString('fr-FR')} km`)
const ordinal = (rank: number) => (rank === 1 ? '1er' : `${rank}e`)
const roundTotal = (round: ChallengeRound) => round.steps.reduce((sum, s) => sum + s.points, 0)

const stepClass = (step: ChallengeStep, points: number) => {
  if (points === STEP_MAX[step]) return 'challenge-results__step--perfect'
  return points > 0 ? 'challenge-results__step--partial' : 'challenge-results__step--zero'
}


const loadResults = async () => {
  isLoading.value = true
  errorMessage.value = ''
  try {
    results.value = await challengeService.results(props.date)
  } catch (err) {
    errorMessage.value = challengeErrorOf(err).message
  } finally {
    isLoading.value = false
  }
}

onMounted(loadResults)
</script>

<style scoped>
.challenge-results {
  flex: 1;
  overflow-y: auto;
  width: 100%;
  max-width: 620px;
  margin: 0 auto;
  padding: calc(14px + env(safe-area-inset-top)) 16px 28px;
}

/* Hors mobile, pas de défilement interne : la page défile. */
@media (min-width: 560px) {
  .challenge-results {
    flex: none;
    overflow: visible;
  }
}

/* Retour aux défis : petite pastille en haut à gauche. */
.challenge-results__back {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 10px;
  padding: 6px 14px 6px 10px;
  border: none;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-md);
  font-weight: 700;
  color: rgb(var(--v-theme-primaryText));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  cursor: pointer;
}

.challenge-results__head {
  text-align: center;
  margin-bottom: 14px;
}

.challenge-results__eyebrow {
  font-size: var(--pm-text-xs);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primaryText));
}

.challenge-results__score {
  margin: 6px 0 4px;
  font-size: 2.8rem;
  font-weight: 900;
  line-height: 1;
}

.challenge-results__score span {
  margin-left: 6px;
  font-size: var(--pm-text-lg);
  font-weight: 700;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.challenge-results__rank {
  font-size: var(--pm-text-md);
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.challenge-results__tabs {
  margin-bottom: 14px;
}

.challenge-results__body {
  min-height: 240px;
}

/* Mon score */
.challenge-results__rounds {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.challenge-results__round {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.challenge-results__thumb {
  width: 60px;
  height: 60px;
  border-radius: var(--pm-radius-md);
  object-fit: cover;
  flex-shrink: 0;
}

.challenge-results__round-text {
  flex: 1;
  min-width: 0;
}

.challenge-results__round-title {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-weight: 800;
}

.challenge-results__round-points {
  font-size: var(--pm-text-lg);
  color: rgb(var(--v-theme-primaryText));
}

.challenge-results__round-points small {
  margin-left: 2px;
  font-size: var(--pm-text-xs);
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.challenge-results__steps {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 5px;
}

.challenge-results__step {
  padding: 2px 8px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  white-space: nowrap;
}

.challenge-results__step--perfect {
  color: rgb(var(--v-theme-pmGreen));
  background: rgba(var(--v-theme-pmGreen), var(--pm-alpha-18));
}

.challenge-results__step--partial {
  color: rgb(var(--v-theme-pmRust));
  background: rgba(var(--v-theme-pmAmber), var(--pm-alpha-18));
}

.challenge-results__step--zero {
  color: rgb(var(--v-theme-pmRed));
  background: rgba(var(--v-theme-pmRed), var(--pm-alpha-12));
}

.challenge-results__map-title {
  margin: 18px 0 8px;
  font-weight: 800;
}

.challenge-results__map {
  height: 340px;
}


/* Classement : courbe au-dessus de la liste */
.challenge-results__curve {
  padding: 8px 4px 0;
  margin-bottom: 16px;
}
</style>
