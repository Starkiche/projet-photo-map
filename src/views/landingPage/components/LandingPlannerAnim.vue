<template>
  <!-- Bloc « planifier » de /bienvenue : un agenda de voyage vide au centre ; autour, une idée, une
       carte d'embarquement, un billet de train, un hébergement, un lieu, un billet de musée
       flottent puis plongent l'un après l'autre dans l'agenda, où chacun devient un bloc dans le
       bon jour. Agenda plein : tampon « PDF prêt », puis tout s'efface et recommence. Séquence
       pilotée en JS (états + transitions CSS), en pause hors de l'écran. -->
  <div
    ref="rootRef"
    class="plan-anim"
    :class="{ 'plan-anim--phone': mobile, 'plan-anim--static': reducedMotion }"
    aria-hidden="true"
  >
    <!-- Agenda -->
    <div class="plan-anim__card" :style="box(layout.card)">
      <div class="plan-anim__head">
        <div>
          <div class="plan-anim__title">Lisbonne</div>
          <div class="plan-anim__dates">12 → {{ 11 + layout.days }} mai · {{ layout.days }} jours</div>
        </div>
        <div class="plan-anim__avatars">
          <span v-for="color in [PALETTE.pmRed, PALETTE.pmOrange, PALETTE.pmSky]" :key="color" :style="{ background: color }">
            <v-icon :icon="mdiAccount" />
          </span>
        </div>
      </div>
      <div class="plan-anim__days" :style="{ gridTemplateColumns: `repeat(${layout.days}, 1fr)` }">
        <div v-for="day in layout.days" :key="day" class="plan-anim__day">
          <span class="plan-anim__day-name">Jour {{ day }}</span>
        </div>
      </div>
    </div>

    <!-- Cases en pointillés, puis blocs posés -->
    <span v-for="item in items" :key="`slot-${item.key}`" class="plan-anim__slot" :style="box(blockBox(item))" />
    <span
      v-for="(item, i) in items"
      :key="`block-${item.key}`"
      class="plan-anim__block"
      :class="{ 'plan-anim__block--on': placed[i], 'plan-anim__block--leaving': leaving }"
      :style="{ ...box(blockBox(item)), '--color': item.color }"
    >
      <v-icon :icon="item.icon" class="plan-anim__block-icon" />
      <span class="plan-anim__block-label">{{ item.label }}</span>
    </span>

    <!-- Éléments volants -->
    <span
      v-for="(item, i) in items"
      :key="`item-${item.key}`"
      class="plan-anim__item"
      :class="`plan-anim__item--${states[i]}`"
      :style="itemStyle(item)"
    >
      <span class="plan-anim__item-inner">
        <span
          v-if="item.kind === 'pass' || item.kind === 'train'"
          class="plan-anim__ticket"
          :class="`plan-anim__ticket--${item.kind}`"
        >
          <span class="plan-anim__ticket-main">
            <span class="plan-anim__ticket-route">{{ item.route }}</span>
            <span class="plan-anim__ticket-time">{{ item.time }}</span>
          </span>
          <span class="plan-anim__ticket-stub"><v-icon :icon="item.icon" /></span>
        </span>
        <span v-else class="plan-anim__badge"><v-icon :icon="item.icon" /></span>
      </span>
    </span>

    <!-- Tampon final -->
    <span class="plan-anim__stamp" :class="{ 'plan-anim__stamp--on': stamp }" :style="layout.stamp">
      <v-icon :icon="mdiFilePdfBox" class="plan-anim__stamp-icon" />
      <span>
        <strong>PDF prêt</strong>
        <small>{{ ticketCount }} billets inclus</small>
      </span>
      <v-icon :icon="mdiShareVariant" class="plan-anim__stamp-share" />
    </span>
  </div>
</template>

<script setup lang="ts">
import {
  mdiAccount,
  mdiAirplane,
  mdiBedOutline,
  mdiFilePdfBox,
  mdiLightbulbOnOutline,
  mdiMapMarker,
  mdiShareVariant,
  mdiTicketOutline,
  mdiTrain
} from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import { PALETTE } from '@/assets/styles/palette'

interface IRect {
  left: number
  top: number
  width: number
  height: number
}

interface IPlanItem {
  key: string
  kind: 'badge' | 'pass' | 'train'
  icon: string
  color: string
  label: string
  route?: string
  time?: string
  // Case dans l'agenda : jour (0 = Jour 1), nombre de jours couverts, ligne.
  day: number
  span: number
  row: number
  // Position de départ autour de l'agenda (% du bloc), ordinateur / téléphone.
  from: [number, number]
  fromPhone: [number, number]
}

// Dans l'ordre d'arrivée. Le train (Jour 4) n'existe que sur ordinateur.
const ALL_ITEMS: IPlanItem[] = [
  {
    key: 'pass',
    kind: 'pass',
    icon: mdiAirplane,
    color: PALETTE.pmMapBlue,
    label: 'Vol PAR → LIS',
    route: 'PAR ✈ LIS',
    time: '08:40',
    day: 0,
    span: 1,
    row: 0,
    from: [11, 86],
    fromPhone: [50, 8]
  },
  {
    key: 'bed',
    kind: 'badge',
    icon: mdiBedOutline,
    color: PALETTE.pmIndigo,
    label: 'Airbnb Alfama · 3 nuits',
    day: 0,
    span: 3,
    row: 3,
    from: [8, 56],
    fromPhone: [25, 91]
  },
  {
    key: 'pin',
    kind: 'badge',
    icon: mdiMapMarker,
    color: PALETTE.pmGreen,
    label: 'Tour de Belém',
    day: 1,
    span: 1,
    row: 0,
    from: [92, 22],
    fromPhone: [86, 9]
  },
  {
    key: 'idea',
    kind: 'badge',
    icon: mdiLightbulbOnOutline,
    color: PALETTE.pmOrange,
    label: 'Pastéis de Belém',
    day: 1,
    span: 1,
    row: 1,
    from: [8, 22],
    fromPhone: [14, 9]
  },
  {
    key: 'museum',
    kind: 'badge',
    icon: mdiTicketOutline,
    color: PALETTE.pmGrape,
    label: 'Musée Gulbenkian',
    day: 2,
    span: 1,
    row: 0,
    from: [92, 58],
    fromPhone: [75, 91]
  },
  {
    key: 'train',
    kind: 'train',
    icon: mdiTrain,
    color: PALETTE.pmSage,
    label: 'Train → Sintra',
    route: 'LIS → Sintra',
    time: '09:10',
    day: 3,
    span: 1,
    row: 0,
    from: [80, 90],
    fromPhone: [0, 0]
  }
]

const { mobile } = useDisplay()
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Agenda : 4 jours sur ordinateur, 3 sur téléphone (plus de place par jour). Rectangles en % du bloc.
const layout = computed(() =>
  mobile.value
    ? { days: 3, card: { left: 5, top: 19, width: 90, height: 62 }, stamp: { right: '3%', bottom: '13%' } }
    : { days: 4, card: { left: 14, top: 11, width: 72, height: 72 }, stamp: { right: '6%', bottom: '5%' } }
)
const items = computed(() => ALL_ITEMS.filter((item) => item.day < layout.value.days))
const ticketCount = computed(() => items.value.filter((item) => item.kind !== 'badge' || item.key === 'museum').length)

// Lignes de l'agenda : sous l'en-tête (25 % de la carte) et la ligne « Jour N », 4 lignes de 16 %.
const HEAD = 0.25
const DAY_NAMES = 0.1
const ROW = 0.16
const PAD = 0.025
const blockBox = (item: IPlanItem): IRect => {
  const { card, days } = layout.value
  const col = (1 - PAD * 2) / days
  return {
    left: card.left + card.width * (PAD + item.day * col + 0.012),
    top: card.top + card.height * (HEAD + DAY_NAMES + item.row * ROW),
    width: card.width * (item.span * col - 0.024),
    height: card.height * (ROW - 0.03)
  }
}
const box = (rect: IRect) => ({
  left: `${rect.left}%`,
  top: `${rect.top}%`,
  width: `${rect.width}%`,
  height: `${rect.height}%`
})

const itemStyle = (item: IPlanItem) => {
  const from = mobile.value ? item.fromPhone : item.from
  const target = blockBox(item)
  return {
    '--color': item.color,
    '--fx': `${from[0]}%`,
    '--fy': `${from[1]}%`,
    // Cible : début du bloc (les blocs longs s'étalent ensuite vers la droite).
    '--tx': `${target.left + Math.min(target.width, 12) / 2}%`,
    '--ty': `${target.top + target.height / 2}%`
  }
}

// --- Séquence ---
type IItemState = 'in' | 'fly' | 'gone'
const states = ref<IItemState[]>([])
const placed = ref<boolean[]>([])
const leaving = ref(false)
const stamp = ref(false)

let running = false
let runId = 0
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const reset = () => {
  states.value = items.value.map(() => 'in')
  placed.value = items.value.map(() => false)
  leaving.value = false
  stamp.value = false
}

const run = async () => {
  const id = ++runId
  const alive = () => running && id === runId
  while (alive()) {
    reset()
    await wait(900)
    for (let i = 0; i < items.value.length && alive(); i++) {
      states.value[i] = 'fly'
      await wait(700)
      if (!alive()) return
      placed.value[i] = true
      states.value[i] = 'gone'
      await wait(550)
    }
    if (!alive()) return
    await wait(300)
    stamp.value = true
    await wait(2600)
    if (!alive()) return
    leaving.value = true
    stamp.value = false
    await wait(700)
  }
}

const start = () => {
  if (running || reducedMotion) return
  running = true
  run()
}
const stop = () => {
  running = false
}

// Mouvement réduit : l'agenda est déjà rempli, avec le tampon.
const showFilled = () => {
  states.value = items.value.map(() => 'gone')
  placed.value = items.value.map(() => true)
  stamp.value = true
}

watch(items, () => {
  if (reducedMotion) showFilled()
  else if (running) {
    stop()
    start()
  } else reset()
})

const rootRef = ref<HTMLElement>()
let observer: IntersectionObserver | null = null
onMounted(() => {
  if (reducedMotion) showFilled()
  else reset()
  observer = new IntersectionObserver(([entry]) => (entry?.isIntersecting ? start() : stop()), { threshold: 0.2 })
  if (rootRef.value) observer.observe(rootRef.value)
})
onBeforeUnmount(() => {
  stop()
  observer?.disconnect()
})
</script>

<style scoped>
.plan-anim {
  position: relative;
  /* Sur mobile, la page centre le texte de ses blocs : pas dans l'animation. */
  text-align: left;
  width: 100%;
  max-width: 580px;
  margin: 0 auto;
  aspect-ratio: 16 / 11;
  overflow: hidden;
  container-type: inline-size;
}

.plan-anim--phone {
  max-width: 380px;
  aspect-ratio: 1 / 1.05;
}

/* ---------- Agenda ---------- */
.plan-anim__card {
  position: absolute;
  display: flex;
  flex-direction: column;
  border-radius: 2.2cqw;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-cqw-float);
  overflow: hidden;
}

.plan-anim__head {
  flex: 0 0 25%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 3cqw;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.plan-anim__title {
  font-size: 2.8cqw;
  font-weight: 800;
  line-height: 1.1;
}

.plan-anim__dates {
  font-size: 1.6cqw;
  opacity: var(--pm-alpha-90);
}

.plan-anim__avatars {
  display: flex;
}

.plan-anim__avatars span {
  display: grid;
  place-items: center;
  width: 4cqw;
  height: 4cqw;
  margin-left: -1cqw;
  border: 0.35cqw solid rgb(var(--v-theme-primary));
  border-radius: 50%;
  color: rgb(var(--v-theme-pmWhite));
}

.plan-anim__avatars .v-icon {
  width: 1em;
  height: 1em;
  font-size: 2.4cqw;
}

.plan-anim__days {
  flex: 1;
  display: grid;
  padding: 0 2.5%;
}

.plan-anim__day {
  padding-top: 1cqw;
  text-align: center;
}

.plan-anim__day + .plan-anim__day {
  border-left: 1px solid rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
}

.plan-anim__day-name {
  font-size: 1.5cqw;
  font-weight: 700;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

/* ---------- Cases et blocs ---------- */
.plan-anim__slot,
.plan-anim__block {
  position: absolute;
  border-radius: 1.2cqw;
}

.plan-anim__slot {
  border: 0.25cqw dashed rgba(var(--v-theme-pmBlack), var(--pm-alpha-12));
}

.plan-anim__block {
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 0.8cqw;
  padding: 0 1cqw;
  overflow: hidden;
  border-left: 0.7cqw solid var(--color);
  background: color-mix(in srgb, var(--color) 14%, rgb(var(--v-theme-pmWhite)));
  color: color-mix(in srgb, var(--color) 75%, rgb(var(--v-theme-pmBlack)));
  opacity: 0;
  scale: 0.6;
  transition:
    opacity 0.35s ease,
    scale 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.plan-anim__block--on {
  opacity: 1;
  scale: 1;
}

.plan-anim__block--leaving {
  opacity: 0;
  scale: 1;
  transition: opacity 0.6s ease;
}

.plan-anim__block-icon {
  flex-shrink: 0;
  width: 1em;
  height: 1em;
  font-size: 1.9cqw;
}

/* Deux lignes au plus, coupées proprement au-delà. */
.plan-anim__block-label {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  font-size: 1.4cqw;
  font-weight: 700;
  line-height: 1.15;
}

/* ---------- Éléments volants ---------- */
.plan-anim__item {
  position: absolute;
  z-index: 3;
  left: var(--fx);
  top: var(--fy);
  translate: -50% -50%;
}

.plan-anim__item--in {
  opacity: 1;
  scale: 1;
  transition: opacity 0.5s ease;
}

.plan-anim__item--fly {
  left: var(--tx);
  top: var(--ty);
  opacity: 0;
  scale: 0.45;
  transition:
    left 0.7s cubic-bezier(0.55, 0, 0.35, 1),
    top 0.7s cubic-bezier(0.55, 0, 0.35, 1),
    scale 0.7s ease-in,
    opacity 0.25s ease 0.5s;
}

/* Posé : retour invisible à sa place de départ, prêt pour le tour suivant. */
.plan-anim__item--gone {
  opacity: 0;
  transition: none;
}

.plan-anim__item-inner {
  display: block;
  animation: plan-bob 2.4s ease-in-out infinite alternate;
}

.plan-anim__item:nth-child(odd) .plan-anim__item-inner {
  animation-delay: -1.2s;
}

@keyframes plan-bob {
  from {
    transform: translateY(-0.6cqw) rotate(-4deg);
  }
  to {
    transform: translateY(0.6cqw) rotate(4deg);
  }
}

.plan-anim__badge {
  display: grid;
  place-items: center;
  width: 7.6cqw;
  height: 7.6cqw;
  border-radius: 50%;
  background: rgb(var(--v-theme-pmWhite));
  color: var(--color);
  box-shadow:
    var(--pm-ring-focus), var(--pm-shadow-cqw);
}

.plan-anim__badge .v-icon {
  width: 1em;
  height: 1em;
  font-size: 3.8cqw;
}

/* Billets : partie principale + talon détachable (encoches et pointillés). */
.plan-anim__ticket {
  display: flex;
  height: 7.4cqw;
  border-radius: 1.2cqw;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-cqw);
  overflow: hidden;
  -webkit-mask:
    radial-gradient(circle 0.9cqw at calc(100% - 6.4cqw) 0, rgba(var(--v-theme-pmBlack), 0) 98%, rgb(var(--v-theme-pmBlack))) top / 100% 51% no-repeat,
    radial-gradient(circle 0.9cqw at calc(100% - 6.4cqw) 100%, rgba(var(--v-theme-pmBlack), 0) 98%, rgb(var(--v-theme-pmBlack))) bottom / 100% 51% no-repeat;
  mask:
    radial-gradient(circle 0.9cqw at calc(100% - 6.4cqw) 0, rgba(var(--v-theme-pmBlack), 0) 98%, rgb(var(--v-theme-pmBlack))) top / 100% 51% no-repeat,
    radial-gradient(circle 0.9cqw at calc(100% - 6.4cqw) 100%, rgba(var(--v-theme-pmBlack), 0) 98%, rgb(var(--v-theme-pmBlack))) bottom / 100% 51% no-repeat;
}

.plan-anim__ticket-main {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 0 1.8cqw;
  border-left: 0.8cqw solid var(--color);
}

.plan-anim__ticket-route {
  font-size: 2.1cqw;
  font-weight: 800;
  letter-spacing: 0.03em;
  color: rgb(var(--v-theme-pmInk));
  white-space: nowrap;
}

.plan-anim__ticket-time {
  font-size: 1.5cqw;
  font-weight: 600;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
}

.plan-anim__ticket-stub {
  display: grid;
  place-items: center;
  width: 6.4cqw;
  border-left: 0.25cqw dashed rgba(var(--v-theme-pmBlack), var(--pm-alpha-18));
  background: var(--color);
  color: rgb(var(--v-theme-pmWhite));
}

.plan-anim__ticket-stub .v-icon {
  width: 1em;
  height: 1em;
  font-size: 3.2cqw;
}

.plan-anim__ticket--train {
  height: 6.4cqw;
}

/* ---------- Tampon final ---------- */
.plan-anim__stamp {
  position: absolute;
  z-index: 4;
  display: flex;
  align-items: center;
  gap: 1.4cqw;
  padding: 1.2cqw 1.8cqw;
  border: 0.4cqw solid rgb(var(--v-theme-primary));
  border-radius: 1.8cqw;
  background: rgb(var(--v-theme-pmWhite));
  color: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-shadow-cqw);
  opacity: 0;
  rotate: -6deg;
  scale: 1.6;
  transition:
    opacity 0.25s ease,
    scale 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.plan-anim__stamp--on {
  opacity: 1;
  scale: 1;
}

.plan-anim__stamp strong {
  display: block;
  font-size: 2.2cqw;
  line-height: 1.1;
}

.plan-anim__stamp small {
  display: block;
  font-size: 1.5cqw;
  font-weight: 600;
  opacity: var(--pm-alpha-75);
}

.plan-anim__stamp-icon {
  width: 1em;
  height: 1em;
  font-size: 4.4cqw;
}

.plan-anim__stamp-share {
  width: 1em;
  height: 1em;
  font-size: 2.6cqw;
  opacity: var(--pm-alpha-75);
}

/* ---------- Téléphone : tout est plus grand (bloc plus étroit) ---------- */
.plan-anim--phone .plan-anim__title {
  font-size: 4.6cqw;
}

.plan-anim--phone .plan-anim__dates {
  font-size: 2.8cqw;
}

.plan-anim--phone .plan-anim__avatars span {
  width: 6.4cqw;
  height: 6.4cqw;
}

.plan-anim--phone .plan-anim__avatars .v-icon {
  font-size: 3.8cqw;
}

.plan-anim--phone .plan-anim__day-name {
  font-size: 2.6cqw;
}

.plan-anim--phone .plan-anim__block {
  gap: 1.2cqw;
  padding: 0 1.4cqw;
  border-left-width: 1cqw;
}

.plan-anim--phone .plan-anim__block-icon {
  font-size: 3.2cqw;
}

.plan-anim--phone .plan-anim__block-label {
  font-size: 2.5cqw;
}

.plan-anim--phone .plan-anim__badge {
  width: 12cqw;
  height: 12cqw;
}

.plan-anim--phone .plan-anim__badge .v-icon {
  font-size: 6cqw;
}

.plan-anim--phone .plan-anim__ticket {
  height: 11cqw;
}

.plan-anim--phone .plan-anim__ticket-route {
  font-size: 3.4cqw;
}

.plan-anim--phone .plan-anim__ticket-time {
  font-size: 2.4cqw;
}

.plan-anim--phone .plan-anim__stamp strong {
  font-size: 3.6cqw;
}

.plan-anim--phone .plan-anim__stamp small {
  font-size: 2.5cqw;
}

.plan-anim--phone .plan-anim__stamp-icon {
  font-size: 7cqw;
}

.plan-anim--phone .plan-anim__stamp-share {
  font-size: 4cqw;
}

.plan-anim--static .plan-anim__item-inner {
  animation: none;
}
</style>
