<template>
  <!-- Partie du Défi d'un jour : 5 rounds (une photo chacun), 3 étapes par round (continent, pays,
       lieu précis), bonne réponse révélée après chaque étape. Carte en plein écran (fond noir et
       blanc) avec, par-dessus : question en haut, photo en vignette en bas à droite (façon BeReal :
       un appui inverse photo et carte), barre d'action + progression en bas. Mobile : tout l'écran
       au-dessus du bottom nav. -->
  <div
    class="challenge-game"
    :class="{ 'challenge-game--mobile': mobile, 'challenge-game--results': isCompleted && !isLoading && !blockingMessage }"
    data-no-pull-refresh
  >
    <div v-if="isLoading" class="challenge-game__center">
      <v-progress-circular indeterminate color="primary" size="40" />
    </div>

    <div v-else-if="blockingMessage" class="challenge-game__center text-center pa-6">
      <v-icon :icon="mdiInformationOutline" size="48" color="primaryText" class="mb-3" />
      <div class="pm-text-xl font-weight-medium font-weight-bold mb-2">{{ blockingMessage.title }}</div>
      <div class="pm-text-xs text-medium-emphasis mb-5">{{ blockingMessage.text }}</div>
      <PmBtn text="Retour aux défis" :icon="mdiArrowLeft" @click="goToChallenges()" />
    </div>

    <!-- Fin de partie : score, rang, classements, répartition, réponses de chacun. -->
    <ChallengeResults
      v-else-if="isCompleted"
      :date="date"
      :my-rounds="rounds"
      :total-score="totalScore"
      :max-score="maxScore"
      @back="goToChallenges()"
    />

    <template v-else-if="currentRound">
      <div class="challenge-stage">
        <!-- Carte plein écran, toujours montée : les sélections sont conservées quand la photo est
             affichée en grand par-dessus. -->
        <div class="challenge-stage__map">
          <ChallengeMap
            ref="mapRef"
            :step="step"
            :selection="selection"
            :reveal="mapReveal"
            :focus="mapFocus"
            :photo-url="photoSrc"
            @select="onSelect"
          />
        </div>

        <!-- Mode inversé : la photo en grand par-dessus la carte. -->
        <div v-show="photoExpanded" class="challenge-stage__photo">
          <img :src="photoSrc" alt="Photo du round" draggable="false" />
          <PmIconBtn :icon="mdiMagnifyPlusOutline" label="Zoomer sur la photo" size="lg" variant="frost" class="challenge-glass-btn challenge-stage__zoom" @click="openPhoto()" />
        </div>

        <!-- Début de round : la photo en grand par-dessus tout pendant 5 s (compte à rebours), puis
             elle se replie dans la vignette (en glissant jusqu'à elle). Un appui passe directement. -->
        <div
          v-if="introPhase"
          class="challenge-intro"
          :class="{ 'challenge-intro--folding': introPhase === 'folding' }"
          role="button"
          tabindex="0"
          aria-label="Commencer"
          @click="foldIntro()"
          @keydown.enter.prevent="foldIntro()"
          @keydown.space.prevent="foldIntro()"
        >
          <div class="challenge-intro__label">Photo {{ roundIndex }} / {{ roundsCount }}</div>
          <img
            ref="introImgRef"
            :src="photoSrc"
            alt="Photo du round"
            draggable="false"
            class="challenge-intro__img"
            :style="introTransform ? { transform: introTransform } : undefined"
            @load="onIntroImageReady"
            @error="onIntroImageReady"
          />
          <div class="challenge-intro__timer">
            <span :class="{ 'challenge-intro__timer-bar--running': introTimerRunning }" class="challenge-intro__timer-bar" />
          </div>
          <div class="challenge-intro__hint">Touchez pour commencer</div>
        </div>

        <!-- Haut, collé : bandeau d'avancement (photo, étape, score), puis la question de l'étape. -->
        <div class="challenge-top">
          <div class="challenge-status">
            <div class="challenge-status__where">
              <div class="challenge-status__round">Photo {{ pad2(roundIndex) }} / {{ pad2(roundsCount) }}</div>
              <div class="challenge-status__step">Étape {{ step }} : {{ STEP_SHORT[step] }}</div>
            </div>
            <div class="challenge-status__score">
              <span class="challenge-status__score-label">Score</span>
              <span class="challenge-status__score-value">
                {{ totalScore.toLocaleString('fr-FR') }}<small> / {{ maxScore.toLocaleString('fr-FR') }}</small>
              </span>
            </div>
            <v-progress-linear :model-value="progressPercent" color="primary" height="3" absolute location="bottom" />
          </div>

          <header class="challenge-title">
            <button type="button" class="challenge-title__back" aria-label="Retour aux défis" @click="goToChallenges()">
              <v-icon :icon="mdiArrowLeft" size="24" />
            </button>
            <div class="challenge-title__text">
              <div class="challenge-title__heading">{{ STEP_QUESTIONS[step] }}</div>
              <div class="challenge-title__sub">{{ STEP_HINTS[step] }}</div>
            </div>
          </header>
        </div>

        <!-- Bas : un seul bouton (Placez → Confirmer → Étape / Question suivante), avec le résultat
             de l'étape juste au-dessus une fois la réponse confirmée. -->
        <footer class="challenge-dock">
          <!-- Vignette façon BeReal : la photo par-dessus la carte ; un appui inverse (photo en grand,
               fausse carte en vignette), un nouvel appui revient à la carte. -->
          <button
            ref="thumbRef"
            type="button"
            class="challenge-thumb"
            :class="{ 'challenge-thumb--hidden': introPhase === 'showing' }"
            :aria-label="photoExpanded ? 'Revenir à la carte' : 'Afficher la photo en grand'"
            @click="togglePhoto()"
          >
            <span v-if="photoExpanded" class="challenge-thumb__fake-map">
              <v-icon :icon="mdiMapOutline" size="24" color="pmWhite" />
            </span>
            <img v-else :src="photoSrc" alt="Photo du round" draggable="false" />
          </button>

          <div class="challenge-dock__inner">
            <!-- Points obtenus sur le maximum de l'étape (100 / 300 / 600) et bonne réponse. -->
            <div v-if="result" class="challenge-dock__result">
              <span class="challenge-dock__points" :class="pointsClass">
                {{ result.points }}<small>/ {{ STEP_MAX[step] }}</small>
              </span>
              <div class="challenge-dock__result-text">
                <div class="font-weight-bold">{{ resultTitle }}</div>
                <div v-if="resultDetail" class="pm-text-xs text-medium-emphasis">{{ resultDetail }}</div>
              </div>
            </div>

            <PmBtn
              :text="actionLabel"
              :icon="!result && selection ? mdiCheck : undefined"
              :append-icon="result ? mdiArrowRight : undefined"
              :disabled="!result && !selection"
              :loading="isSubmitting"
              size="lg"
              block
              class="challenge-dock__btn"
              @click="result ? goOn() : validate()"
            />
          </div>
        </footer>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import type { IPhoto } from '@/interfaces/IPhoto'
import router from '@/router'
import RouteName from '@/router/RouteName'
import {
  challengeErrorOf,
  challengeService,
  type ChallengeAnswerPayload,
  type ChallengeAnswerResult,
  type ChallengeRound,
  type ChallengeStep,
  type ContinentCode
} from '@/services/challengeService'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import useToast from '@/composables/utils/useToast'
import ModalOpenPhoto from '@/views/mainPicturesPage/components/ModalOpenPhoto.vue'
import { mdiArrowLeft, mdiArrowRight, mdiCheck, mdiInformationOutline, mdiMagnifyPlusOutline, mdiMapOutline } from '@mdi/js'
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'
import ChallengeMap, { type ChallengeMapReveal, type ChallengeMapSelection } from './components/ChallengeMap.vue'
import ChallengeResults from './components/ChallengeResults.vue'
import { useChallengeNewBadge } from '@/composables/challenge/useChallengeNewBadge'

const props = defineProps<{ date: string }>()

const { markChallengeStarted } = useChallengeNewBadge()

const { mobile } = useDisplay()
const modalStore = useModalStore()
const toast = useToast()
const loaderStore = useLoaderStore()

const STEP_SHORT: Record<ChallengeStep, string> = { 1: 'Continent', 2: 'Pays', 3: 'Lieu' }
const STEP_QUESTIONS: Record<ChallengeStep, string> = {
  1: 'Sur quel continent a été prise cette photo ?',
  2: 'Dans quel pays ?',
  3: 'Où exactement ?'
}
const STEP_HINTS: Record<ChallengeStep, string> = {
  1: 'Touchez un pays : tout son continent est sélectionné. 100 pts.',
  2: 'Touchez le pays. 300 pts, ou 100 pour un pays voisin.',
  3: 'Placez le repère au plus près : 600 pts, puis de moins en moins en s\'éloignant (≈ 400 pts à 300 km).'
}

const isLoading = ref(true)
const blockingMessage = ref<{ title: string; text: string } | null>(null)
const rounds = ref<ChallengeRound[]>([])
const roundsCount = ref(0)
const roundIndex = ref(1)
const step = ref<ChallengeStep>(1)
const totalScore = ref(0)
const isCompleted = ref(false)

const selection = ref<ChallengeMapSelection | null>(null)
const result = ref<ChallengeAnswerResult | null>(null)
const isSubmitting = ref(false)
const mapRef = ref<InstanceType<typeof ChallengeMap>>()
// Façon BeReal : photo en vignette sur la carte, ou en grand avec une fausse carte en vignette.
const photoExpanded = ref(false)

// ─── Présentation de la photo en début de round ──────────────────────────────────────────────
const INTRO_DURATION_MS = 5000
const FOLD_DURATION_MS = 450
const introPhase = ref<'showing' | 'folding' | null>(null)
const introTransform = ref('')
const introTimerRunning = ref(false)
const introImgRef = ref<HTMLImageElement>()
const thumbRef = ref<HTMLButtonElement>()
let introTimer: ReturnType<typeof setTimeout> | undefined

const startIntro = () => {
  clearTimeout(introTimer)
  photoExpanded.value = false
  introTransform.value = ''
  introTimerRunning.value = false
  introPhase.value = 'showing'
}

// Compte à rebours lancé une fois la photo chargée (3 s pleines pour la regarder).
const onIntroImageReady = () => {
  if (introPhase.value !== 'showing' || introTimerRunning.value) return
  requestAnimationFrame(() => (introTimerRunning.value = true))
  introTimer = setTimeout(foldIntro, INTRO_DURATION_MS)
}

// Repli : la photo glisse et rétrécit jusqu'à la vignette (en bas à droite), puis disparaît.
const foldIntro = () => {
  if (introPhase.value !== 'showing') return
  clearTimeout(introTimer)
  const img = introImgRef.value?.getBoundingClientRect()
  const thumb = thumbRef.value?.getBoundingClientRect()
  if (img && thumb && img.width && img.height) {
    const dx = thumb.left + thumb.width / 2 - (img.left + img.width / 2)
    const dy = thumb.top + thumb.height / 2 - (img.top + img.height / 2)
    const scale = Math.max(thumb.width / img.width, thumb.height / img.height)
    introTransform.value = `translate(${dx}px, ${dy}px) scale(${scale})`
  }
  introPhase.value = 'folding'
  introTimer = setTimeout(() => (introPhase.value = null), FOLD_DURATION_MS)
}
onBeforeUnmount(() => clearTimeout(introTimer))

const togglePhoto = async () => {
  photoExpanded.value = !photoExpanded.value
  if (!photoExpanded.value) {
    await nextTick()
    mapRef.value?.invalidateSize()
  }
}

// Avancement de la partie : étapes jouées sur le total (3 par round).
const progressPercent = computed(() => {
  if (!roundsCount.value) return 0
  const done = (roundIndex.value - 1) * 3 + (step.value - 1) + (result.value ? 1 : 0)
  return (done / (roundsCount.value * 3)) * 100
})

const maxScore = computed(() => roundsCount.value * 1000)
const currentRound = computed(() => rounds.value.find((r) => r.round === roundIndex.value))
const photoSrc = computed(() => (currentRound.value ? challengeService.photoSrc(currentRound.value.photoUrl) : ''))

// Bonne réponse des étapes déjà jouées du round en cours (continent pour cadrer l'étape 2, pays pour
// l'étape 3), y compris après une reprise de partie.
const revealedOf = (s: ChallengeStep) => currentRound.value?.steps.find((x) => x.step === s)?.correct

const mapFocus = computed(() => {
  const continent = revealedOf(1)?.continent
  const countryId = revealedOf(2)?.country?.id
  if (step.value === 3 && countryId) return { countryId, continent }
  if (step.value >= 2 && continent) return { continent }
  return null
})

const mapReveal = computed<ChallengeMapReveal | null>(() => {
  const correct = result.value?.correct
  if (!correct) return null
  return {
    continent: correct.continent,
    countryId: correct.country?.id,
    latitude: correct.latitude,
    longitude: correct.longitude
  }
})


const STEP_MAX: Record<ChallengeStep, number> = { 1: 100, 2: 300, 3: 600 }

const pointsClass = computed(() => {
  const points = result.value?.points ?? 0
  const max = STEP_MAX[step.value]
  if (points === max) return 'challenge-dock__points--perfect'
  return points > 0 ? 'challenge-dock__points--partial' : 'challenge-dock__points--zero'
})

const resultTitle = computed(() => {
  const r = result.value
  if (!r) return ''
  if (step.value === 3) return r.distanceKm !== undefined ? `À ${formatKm(r.distanceKm)} du lieu` : ''
  if (step.value === 2 && r.points === 100) return 'Pays voisin !'
  return r.points > 0 ? 'Bonne réponse !' : 'Raté'
})

const resultDetail = computed(() => {
  const correct = result.value?.correct
  if (!correct) return ''
  if (step.value === 1) return `C'était : ${correct.continentName ?? ''}`
  if (step.value === 2) return `C'était : ${correct.country?.name ?? ''}`
  return ''
})

// Bouton unique du bas : rien de placé → désactivé ; repère posé → confirmer ; réponse confirmée →
// étape suivante du round, ou photo suivante après la 3e étape.
const actionLabel = computed(() => {
  const r = result.value
  if (!r) return selection.value ? 'Confirmer votre réponse' : 'Placez votre réponse'
  if (r.completed || !r.next) return 'Voir mon score'
  if (step.value < 3) return `Étape suivante (${step.value + 1}/3)`
  return `Question suivante (${roundIndex.value + 1}/${roundsCount.value})`
})

const pad2 = (n: number) => String(n).padStart(2, '0')

const formatKm = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${Math.round(km).toLocaleString('fr-FR')} km`)

const onSelect = (value: ChallengeMapSelection) => {
  selection.value = value
}

const payloadOf = (s: ChallengeMapSelection): ChallengeAnswerPayload | null => {
  if (step.value === 1 && s.continent) return { continent: s.continent as ContinentCode }
  if (step.value === 2 && s.countryId) return { countryCode: s.countryId }
  if (step.value === 3 && s.latitude !== undefined && s.longitude !== undefined) return { latitude: s.latitude, longitude: s.longitude }
  return null
}

const validate = async () => {
  if (!selection.value || isSubmitting.value) return
  const payload = payloadOf(selection.value)
  if (!payload) return
  isSubmitting.value = true
  try {
    const answer = await challengeService.answer(props.date, roundIndex.value, step.value, payload)
    result.value = answer
    // Défi du jour commencé : la pastille "NEW" de l'onglet Défi disparaît.
    markChallengeStarted(props.date)
    totalScore.value = answer.totalScore
    // Garde la trace de l'étape (récapitulatif de fin, cadrage des étapes suivantes).
    currentRound.value?.steps.push({
      step: step.value,
      points: answer.points,
      answer: {},
      distanceKm: answer.distanceKm,
      correct: answer.correct
    })
  } catch (err) {
    const { message, reason } = challengeErrorOf(err)
    // Désynchronisé (autre onglet, double envoi) : on recharge l'état réel de la partie.
    if (reason === 'wrong_step' || reason === 'already_completed') await load()
    else toast.displayError({ message })
  } finally {
    isSubmitting.value = false
  }
}

const goOn = async () => {
  const r = result.value
  if (!r) return
  selection.value = null
  result.value = null
  if (r.completed || !r.next) {
    isCompleted.value = true
    return
  }
  // Nouvelle photo : présentée en grand, puis repliée en vignette sur la carte.
  const isNewRound = r.next.round !== roundIndex.value
  if (isNewRound) photoExpanded.value = false
  roundIndex.value = r.next.round
  step.value = r.next.step
  await nextTick()
  mapRef.value?.invalidateSize()
  if (isNewRound) startIntro()
}

const openPhoto = () => {
  if (!photoSrc.value) return
  const photo = { id: roundIndex.value, url: photoSrc.value, full: photoSrc.value, title: '' } as unknown as IPhoto
  modalStore.open({
    component: ModalOpenPhoto,
    componentProps: { photos: [photo], startIndex: 0, singlePicture: true, hidePhotoInfo: true, readOnly: true }
  })
}

const goToChallenges = () => {
  router.push({ name: RouteName.CHALLENGES })
}

const load = async () => {
  isLoading.value = true
  blockingMessage.value = null
  try {
    const state = await challengeService.get(props.date)
    if (state.disabled) {
      blockingMessage.value = {
        title: 'Défi indisponible',
        text: state.message || "Le défi de ce jour a été désactivé par l'équipe Photo Map."
      }
      return
    }
    rounds.value = state.rounds
    roundsCount.value = state.roundsCount
    totalScore.value = state.attempt?.totalScore ?? 0
    isCompleted.value = !!state.attempt?.completed
    roundIndex.value = state.attempt?.currentRound ?? 1
    step.value = state.attempt?.currentStep ?? 1
    selection.value = null
    result.value = null
  } catch (err) {
    const { message, reason } = challengeErrorOf(err)
    blockingMessage.value =
      reason === 'no_challenge' || reason === 'not_playable'
        ? { title: 'Pas de défi ce jour-là', text: message }
        : { title: 'Impossible de charger le défi', text: message }
  } finally {
    isLoading.value = false
    loaderStore.hide()
  }
  // Round commencé depuis le début (pas une reprise en cours de round) : présentation de la photo.
  if (!blockingMessage.value && !isCompleted.value && step.value === 1) startIntro()
}

onMounted(load)
</script>

<style scoped>
.challenge-game {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: rgb(var(--v-theme-surface));
}

/* Mobile : tout l'écran au-dessus du bottom nav (56px), sans défilement de page. */
.challenge-game--mobile {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 56px;
  height: auto;
  z-index: 5;
}

/* Résultats sur PC : hauteur libre, c'est la page qui défile (un seul ascenseur). */
.challenge-game--results:not(.challenge-game--mobile) {
  height: auto;
  min-height: 100vh;
}

.challenge-game__center {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

/* --- Scène : carte plein écran + calques --- */
.challenge-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.challenge-stage__map {
  position: absolute;
  inset: 0;
}

.challenge-stage__photo {
  position: absolute;
  inset: 0;
  z-index: 500;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 150px 0 90px;
  background: rgb(var(--v-theme-pmBlack));
}

.challenge-stage__photo img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.challenge-stage__zoom {
  position: absolute;
  top: 160px;
  right: 12px;
}

/* --- Haut collé : bandeau d'avancement + question, fond semi-opaque --- */
.challenge-top {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 600;
  background: rgba(var(--v-theme-surface), var(--pm-alpha-90));
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  box-shadow: var(--pm-shadow-md);
}

.challenge-status {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: calc(8px + env(safe-area-inset-top)) 16px 9px;
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.challenge-status__where {
  min-width: 0;
  line-height: 1.2;
}

.challenge-status__round {
  font-size: var(--pm-text-xs);
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  font-variant-numeric: tabular-nums;
}

.challenge-status__step {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.challenge-status__score {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-shrink: 0;
  white-space: nowrap;
}

.challenge-status__score-label {
  font-size: var(--pm-text-2xs);
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.challenge-status__score-value {
  font-size: var(--pm-text-lg);
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--v-theme-primaryText));
}

.challenge-status__score-value small {
  font-size: var(--pm-text-xs);
  font-weight: 700;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.challenge-title {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px 10px 6px;
}

.challenge-title__back {
  flex-shrink: 0;
  display: flex;
  padding: 6px;
  border: none;
  background: none;
  color: inherit;
  cursor: pointer;
}

.challenge-title__text {
  flex: 1;
  min-width: 0;
  text-align: center;
  padding-right: 34px; /* centre optique malgré le bouton retour à gauche */
}

.challenge-title__heading {
  font-size: var(--pm-text-lg);
  font-weight: 800;
  line-height: 1.25;
}

.challenge-title__sub {
  margin-top: 2px;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* --- Bas : vignette + résultat + bouton unique --- */
.challenge-dock {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 600;
  padding: 0 10px calc(10px + env(safe-area-inset-bottom, 0px));
  pointer-events: none;
}

.challenge-dock > * {
  pointer-events: auto;
}

/* Présentation de la photo en début de round. */
.challenge-intro {
  position: absolute;
  inset: 0;
  z-index: 2000;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding: 24px 16px calc(24px + env(safe-area-inset-bottom));
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-90));
  cursor: pointer;
  transition: background 0.45s ease;
}

.challenge-intro--folding {
  background: rgba(var(--v-theme-pmBlack), 0);
  pointer-events: none;
}

.challenge-intro__label,
.challenge-intro__hint {
  color: rgb(var(--v-theme-pmWhite));
  font-weight: 700;
  transition: opacity 0.2s ease;
}

.challenge-intro__label {
  font-size: var(--pm-text-md);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: var(--pm-alpha-90);
}

.challenge-intro__hint {
  font-size: var(--pm-text-sm);
  font-weight: 500;
  opacity: var(--pm-alpha-75);
}

.challenge-intro__img {
  max-width: min(100%, 1100px);
  max-height: calc(100% - 120px);
  border-radius: var(--pm-radius-lg);
  object-fit: contain;
  box-shadow: var(--pm-shadow-lg);
  transform-origin: center;
  transition: transform 0.45s cubic-bezier(0.4, 0, 0.2, 1);
}

.challenge-intro__timer {
  width: min(240px, 60%);
  height: 4px;
  overflow: hidden;
  border-radius: 2px;
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
}

.challenge-intro__timer-bar {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 2px;
  background: rgb(var(--v-theme-primary));
  transform-origin: left;
}

.challenge-intro__timer-bar--running {
  transform: scaleX(0);
  transition: transform 5s linear;
}

.challenge-intro--folding .challenge-intro__label,
.challenge-intro--folding .challenge-intro__hint,
.challenge-intro--folding .challenge-intro__timer {
  opacity: 0;
}

/* Vignette cachée pendant la présentation : la photo vient s'y poser en se repliant. */
.challenge-thumb--hidden {
  visibility: hidden;
}

.challenge-thumb {
  position: absolute;
  right: 12px;
  bottom: calc(100% + 10px);
  width: 96px;
  height: 128px;
  padding: 0;
  overflow: hidden;
  border-radius: var(--pm-radius-lg);
  border: 2px solid rgb(var(--v-theme-pmWhite));
  background: rgb(var(--v-theme-pmBlack));
  box-shadow: var(--pm-shadow-strong);
  cursor: pointer;
  transition: transform 0.15s ease;
}

.challenge-thumb:active {
  transform: scale(0.96);
}

.challenge-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* Fausse carte : une tuile du monde (OpenStreetMap, comme la vraie carte), pas une vraie carte (la vraie reste montée
   derrière la photo, avec les sélections). */
.challenge-thumb__fake-map {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: rgb(var(--v-theme-pmWater)) url('https://tile.openstreetmap.org/1/0/0.png') center / cover;
}

.challenge-dock__inner {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 640px;
  margin: 0 auto;
}

/* Résultat de l'étape, en carte semi-opaque au-dessus du bouton. */
.challenge-dock__result {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px 8px 8px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-surface), var(--pm-alpha-90));
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  box-shadow: var(--pm-shadow-md);
}

.challenge-dock__btn {
  box-shadow: var(--pm-shadow-md);
}

.challenge-dock__result-text {
  flex: 1;
  min-width: 0;
  line-height: 1.25;
}

.challenge-dock__points {
  flex-shrink: 0;
  min-width: 58px;
  padding: 6px 10px;
  white-space: nowrap;
  border-radius: var(--pm-radius-md);
  font-size: var(--pm-text-xl);
  font-weight: 900;
  text-align: center;
  color: rgb(var(--v-theme-pmWhite));
}

.challenge-dock__points small {
  margin-left: 2px;
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  opacity: var(--pm-alpha-90);
}

.challenge-dock__points--perfect {
  background: rgb(var(--v-theme-pmGreen));
}

.challenge-dock__points--partial {
  background: rgb(var(--v-theme-pmAmber));
}

.challenge-dock__points--zero {
  background: rgb(var(--v-theme-pmRed));
}

@media (min-width: 1024px) {
  .challenge-thumb {
    width: 170px;
    height: 226px;
    right: 20px;
  }
}

</style>
