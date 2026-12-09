<template>
  <!-- Calendrier du voyage sur mobile, façon agenda du téléphone : le mois entier.
       - Replié (par défaut) : une petite barre de couleur par élément dans chaque jour ; toucher un
         jour affiche ses éléments sous le calendrier.
       - Déplié (glisser vers le bas sur le calendrier, ou la poignée) : le mois prend toute la
         hauteur disponible et chaque jour montre le nom de ses éléments, à toucher pour le détail.
       Glisser vers le haut : replié ; à gauche / à droite : mois suivant / précédent. -->
  <div ref="rootEl" class="cal-month" :class="{ 'cal-month--expanded': expanded }">
    <header class="cal-month__head">
      <PmIconBtn :icon="mdiChevronLeft" label="Mois précédent" tone="primary" class="cal-month__nav" :disabled="monthIndex === 0" @click="monthIndex--" />
      <span class="cal-month__title">{{ monthTitle }}</span>
      <PmIconBtn :icon="mdiChevronRight" label="Mois suivant" tone="primary" class="cal-month__nav" :disabled="monthIndex === months.length - 1" @click="monthIndex++" />
    </header>

    <div ref="gridEl" class="cal-month__grid-wrap" :style="expanded ? { height: `${expandedHeight}px` } : undefined" @touchstart.passive="onTouchStart" @touchend="onTouchEnd">
      <div class="cal-month__weekdays">
        <span v-for="label in WEEKDAYS" :key="label">{{ label }}</span>
      </div>
      <div class="cal-month__grid" :style="{ gridTemplateRows: `repeat(${weeks.length}, 1fr)` }">
        <div v-for="week in weekRows" :key="week.key" class="cal-month__week" :style="{ '--lanes': week.lanes }">
        <button
          v-for="cell in week.cells"
          :key="cell.iso"
          type="button"
          class="cal-month__day"
          :class="{
            'cal-month__day--other': !cell.inMonth,
            'cal-month__day--trip': cell.inTrip,
            'cal-month__day--selected': cell.iso === selectedDay && !expanded,
            'cal-month__day--today': cell.iso === todayIso
          }"
          @click="onDayClick(cell.iso)"
        >
          <span class="cal-month__num">{{ cell.day }}</span>
          <!-- Place des étapes de la semaine (dessinées par-dessus, cf. .cal-month__span). -->
          <span class="cal-month__lanes" />
          <!-- Replié : une barre par élément ; déplié : leur nom. -->
          <span v-if="!expanded" class="cal-month__bars">
            <span v-for="entry in cell.entries.slice(0, MAX_BARS)" :key="entry.key" class="cal-month__bar" :style="{ background: entry.color }" />
          </span>
          <span v-else class="cal-month__labels">
            <!-- Raccourci souris dans la case du jour (elle-même un bouton, accessible au clavier). -->
            <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
            <span
              v-for="entry in cell.entries.slice(0, maxLabels)"
              :key="entry.key"
              class="cal-month__label"
              :class="{ 'cal-month__label--stage': entry.kind === 'stage' }"
              :style="{ '--entry': entry.color }"
              @click.stop="entry.event ? emit('open', entry.event) : onDayClick(cell.iso)"
            >
              {{ entry.title }}
            </span>
            <span v-if="cell.entries.length > maxLabels" class="cal-month__more">+{{ cell.entries.length - maxLabels }}</span>
          </span>
        </button>
        <!-- Étapes puis hébergements (arrivée → départ) : un seul bloc sur leurs jours de la semaine
             (coupé seulement en fin de semaine), arrondi à leur vrai début et à leur vraie fin. Les
             touchers passent aux jours dessous, sauf sur un hébergement en déplié (son détail). -->
        <!-- Raccourci souris : les jours dessous restent des boutons accessibles au clavier. -->
        <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
        <span
          v-for="segment in week.segments"
          :key="segment.key"
          class="cal-month__span"
          :class="{
            'cal-month__span--start': segment.isStart,
            'cal-month__span--end': segment.isEnd,
            'cal-month__span--open': expanded && segment.event
          }"
          :style="{
            '--entry': segment.color,
            '--lane': segment.lane,
            left: `calc(${(segment.from / 7) * 100}% + ${segment.isStart ? 3 : 0}px)`,
            width: `calc(${((segment.to - segment.from + 1) / 7) * 100}% - ${(segment.isStart ? 3 : 0) + (segment.isEnd ? 3 : 0)}px)`
          }"
          @click="segment.event && emit('open', segment.event)"
        >
          <template v-if="expanded">{{ segment.title }}</template>
        </span>
        </div>
      </div>
    </div>

    <!-- Poignée : déplier / replier (comme le glissement). -->
    <button type="button" class="cal-month__handle" :aria-label="expanded ? 'Réduire le calendrier' : 'Agrandir le calendrier'" @click="toggleExpanded()">
      <span class="cal-month__handle-bar" />
    </button>

    <!-- Replié : éléments du jour choisi. -->
    <section v-if="!expanded && selectedDay" class="cal-month__agenda">
      <h3 class="cal-month__agenda-title">{{ dayTitle(selectedDay) }}</h3>
      <div v-if="stagesOf(selectedDay).length || nightStay(selectedDay)" class="cal-month__agenda-tags">
        <span v-for="stage in stagesOf(selectedDay)" :key="stage.itemId" class="cal-month__tag" :style="{ background: stageColor(stage) }">{{ stage.title }}</span>
        <span v-if="nightStay(selectedDay)" class="cal-month__tag cal-month__tag--night">
          <v-icon :icon="mdiWeatherNight" size="12" />
          {{ nightStay(selectedDay)!.title }}
        </span>
      </div>
      <p v-if="!eventsOf(selectedDay).length" class="cal-month__agenda-empty">Rien de prévu ce jour-là.</p>
      <button
        v-for="event in eventsOf(selectedDay)"
        :key="event.key"
        type="button"
        class="cal-month__event"
        :style="{ '--entry': event.color }"
        @click="emit('open', event)"
      >
        <span class="cal-month__event-time">{{ timeLabel(event) }}</span>
        <span class="cal-month__event-body">
          <span class="cal-month__event-title">
            <v-icon :icon="event.icon" size="14" />
            {{ event.title }}
          </span>
          <span v-if="event.subtitle" class="cal-month__event-sub">{{ event.subtitle }}</span>
          <span v-if="event.note" class="cal-month__event-note">{{ event.note }}</span>
        </span>
        <v-icon :icon="mdiChevronRight" size="18" class="cal-month__event-go" />
      </button>
    </section>
  </div>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import type { ICalendarEvent, ICalendarStage, ITripCalendar } from '@/views/tripPlansPage/tripCalendar'
import { clockToMinutes } from '@/views/tripPlansPage/tripCalendar'
import { dateToISO } from '@/views/tripPlansPage/tripDays'
import { getTimeOfDayOption } from '@/views/tripPlansPage/tripTimeOfDay'
import type { ITripTimeOfDay } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { mdiChevronLeft, mdiChevronRight, mdiWeatherNight } from '@mdi/js'
import { computed, nextTick, ref, watch } from 'vue'
import { PALETTE } from '@/assets/styles/palette'

const props = defineProps<{ calendar: ITripCalendar; stageColors: string[] }>()
const emit = defineEmits<{ open: [event: ICalendarEvent] }>()

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
// Hébergements (même couleur que dans tripCalendar.ts).
const STAY_COLOR = PALETTE.pmPlum
const MAX_BARS = 5
// Hauteur de la barre de navigation du bas (AppNavMobile.vue) + marge.
const BOTTOM_SPACE = 56 + 20

const todayIso = dateToISO(new Date())
const asDate = (iso: string) => new Date(`${iso}T12:00:00`)

// Mois couverts par le voyage (du premier au dernier jour).
const months = computed(() => {
  const days = props.calendar.days
  if (!days.length) return [] as { year: number; month: number }[]
  const first = asDate(days[0]!)
  const last = asDate(days[days.length - 1]!)
  const result: { year: number; month: number }[] = []
  const cursor = new Date(first.getFullYear(), first.getMonth(), 1)
  while (cursor <= last) {
    result.push({ year: cursor.getFullYear(), month: cursor.getMonth() })
    cursor.setMonth(cursor.getMonth() + 1)
  }
  return result
})

// Jour choisi : aujourd'hui s'il fait partie du voyage, sinon le premier jour.
const selectedDay = ref('')
const monthIndex = ref(0)
watch(
  () => props.calendar.days,
  (days) => {
    if (selectedDay.value && days.includes(selectedDay.value)) return
    selectedDay.value = days.includes(todayIso) ? todayIso : (days[0] ?? '')
    const date = selectedDay.value ? asDate(selectedDay.value) : null
    monthIndex.value = Math.max(0, months.value.findIndex((m) => date && m.year === date.getFullYear() && m.month === date.getMonth()))
  },
  { immediate: true }
)

const currentMonth = computed(() => months.value[monthIndex.value])
const monthTitle = computed(() => {
  const m = currentMonth.value
  if (!m) return ''
  const label = new Date(m.year, m.month, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
})

// Semaines du mois (lundi → dimanche), jours des mois voisins compris.
const weeks = computed(() => {
  const m = currentMonth.value
  if (!m) return [] as string[][]
  const first = new Date(m.year, m.month, 1)
  const start = new Date(first)
  start.setDate(1 - ((first.getDay() + 6) % 7))
  const result: string[][] = []
  const cursor = new Date(start)
  do {
    const week: string[] = []
    for (let i = 0; i < 7; i++) {
      week.push(dateToISO(cursor))
      cursor.setDate(cursor.getDate() + 1)
    }
    result.push(week)
  } while (cursor.getMonth() === m.month)
  return result
})

// Ordre dans la journée : à l'heure, sinon au début approximatif de leur moment (« À caler » à la fin).
const MOMENT_START: Record<ITripTimeOfDay, number> = { morning: 8 * 60, noon: 12 * 60, afternoon: 14 * 60, evening: 18 * 60, night: 22 * 60 }
const sortKey = (event: ICalendarEvent) =>
  event.start ? clockToMinutes(event.start) : event.end ? clockToMinutes(event.end) - 60 : event.timeOfDay ? MOMENT_START[event.timeOfDay] : 24 * 60

const eventsByDay = computed(() => {
  const result: Record<string, ICalendarEvent[]> = {}
  props.calendar.events.forEach((event) => (result[event.dayDate] ??= []).push(event))
  Object.values(result).forEach((list) => list.sort((a, b) => sortKey(a) - sortKey(b)))
  return result
})
const eventsOf = (day: string) => eventsByDay.value[day] ?? []
const stagesOf = (day: string) => props.calendar.stages.filter((s) => s.days.includes(day))
const stageColor = (stage: ICalendarStage) => props.stageColors[stage.colorIndex % props.stageColors.length]
const nightStay = (day: string) => props.calendar.stays.find((s) => s.checkInDate <= day && s.checkOutDate > day)

interface ICellEntry {
  key: string
  kind: 'stage' | 'event'
  title: string
  color: string
  event?: ICalendarEvent
}

const tripDays = computed(() => new Set(props.calendar.days))
const cellOf = (iso: string) => {
  const date = asDate(iso)
  const entries: ICellEntry[] = eventsOf(iso)
    .filter((event) => event.kind !== 'stay')
    .map((event) => ({ key: event.key, kind: 'event' as const, title: event.title, color: event.color, event }))
  return { iso, day: date.getDate(), inMonth: date.getMonth() === currentMonth.value?.month, inTrip: tripDays.value.has(iso), entries }
}

// Étapes d'une semaine : un segment par étape (colonnes de début et de fin dans la semaine), rangés
// sur des lignes (« lanes ») pour ne pas se chevaucher (jour de changement d'étape : deux lignes).
interface IStageSegment {
  key: string
  title: string
  color: string
  // Hébergement : son arrivée (touché en déplié → détail).
  event?: ICalendarEvent
  from: number
  to: number
  lane: number
  isStart: boolean
  isEnd: boolean
}
// Morceau d'un élément sur plusieurs jours (`first` → `last`, ISO) dans une semaine, ou null.
const segmentIn = (week: string[], first: string, last: string, base: Omit<IStageSegment, 'from' | 'to' | 'lane' | 'isStart' | 'isEnd'>) => {
  const columns = week.map((iso, column) => (iso >= first && iso <= last ? column : -1)).filter((column) => column >= 0)
  if (!columns.length) return null
  const from = columns[0]!
  const to = columns[columns.length - 1]!
  return { ...base, from, to, lane: 0, isStart: week[from] === first, isEnd: week[to] === last }
}

// Rangés sur des lignes sans chevauchement, à partir de la ligne `firstLane` ; renvoie le nombre de lignes.
const assignLanes = (segments: IStageSegment[], firstLane: number) => {
  const laneEnds: number[] = []
  segments
    .sort((a, b) => a.from - b.from)
    .forEach((segment) => {
      let lane = laneEnds.findIndex((end) => end < segment.from)
      if (lane < 0) lane = laneEnds.length
      laneEnds[lane] = segment.to
      segment.lane = firstLane + lane
    })
  return laneEnds.length
}

// Étapes en haut, hébergements dessous (de l'arrivée au départ, jours compris).
const weekRows = computed(() =>
  weeks.value.map((week) => {
    const stageSegments = props.calendar.stages
      .map((stage) =>
        segmentIn(week, stage.days[0]!, stage.days[stage.days.length - 1]!, { key: `stage-${stage.itemId}-${week[0]}`, title: stage.title, color: stageColor(stage)! })
      )
      .filter((segment): segment is IStageSegment => !!segment)
    const staySegments = props.calendar.stays
      .map((stay) =>
        segmentIn(week, stay.checkInDate, stay.checkOutDate, {
          key: `stay-${stay.id}-${week[0]}`,
          title: stay.title,
          color: STAY_COLOR,
          event: props.calendar.events.find((e) => e.key === `stay-in-${stay.id}`)
        })
      )
      .filter((segment): segment is IStageSegment => !!segment)
    const stageLanes = assignLanes(stageSegments, 0)
    const stayLanes = assignLanes(staySegments, stageLanes)
    return { key: week[0]!, cells: week.map(cellOf), segments: [...stageSegments, ...staySegments], lanes: stageLanes + stayLanes }
  })
)

const onDayClick = (iso: string) => {
  selectedDay.value = iso
  // Jour d'un mois voisin : on y va.
  const date = asDate(iso)
  const index = months.value.findIndex((m) => m.year === date.getFullYear() && m.month === date.getMonth())
  if (index >= 0 && index !== monthIndex.value) monthIndex.value = index
  if (expanded.value) expanded.value = false
}

// ─── Déplié : toute la hauteur disponible ───
const expanded = ref(false)
const gridEl = ref<HTMLElement | null>(null)
const expandedHeight = ref(480)
const LABEL_HEIGHT = 15
// Noms qui tiennent dans une case (place des étapes déduite, au pire 2 lignes d'étapes).
const maxLabels = computed(() => {
  const rowHeight = (expandedHeight.value - 24) / Math.max(1, weeks.value.length)
  const stageLanes = Math.max(0, ...weekRows.value.map((w) => w.lanes))
  return Math.max(1, Math.floor((rowHeight - 22 - stageLanes * LABEL_HEIGHT) / LABEL_HEIGHT))
})

// Barre collée en haut de la page (barre du voyage ou de l'aperçu) : le mois se cale juste dessous.
const STICKY_BAR_SELECTOR = '.trip-bar, .trip-preview-toolbar'
const rootEl = ref<HTMLElement | null>(null)

// Déplié : le mois remonte juste sous la barre du haut, et la grille prend tout ce qui reste
// jusqu'à la barre de navigation du bas.
const toggleExpanded = async (value = !expanded.value) => {
  if (value && rootEl.value && gridEl.value) {
    const barBottom = document.querySelector<HTMLElement>(STICKY_BAR_SELECTOR)?.getBoundingClientRect().bottom ?? 0
    const aboveGrid = gridEl.value.getBoundingClientRect().top - rootEl.value.getBoundingClientRect().top
    // Poignée sous la grille (22 px).
    expandedHeight.value = Math.max(320, window.innerHeight - barBottom - 8 - aboveGrid - 22 - BOTTOM_SPACE)
    const scroller = document.getElementById('main')
    if (scroller) scroller.scrollBy({ top: rootEl.value.getBoundingClientRect().top - barBottom - 8, behavior: 'smooth' })
  }
  expanded.value = value
  await nextTick()
}

// ─── Gestes : bas = déplier, haut = replier, gauche / droite = mois ───
let touchStart: { x: number; y: number } | null = null
const SWIPE = 50
const onTouchStart = (event: TouchEvent) => {
  const touch = event.touches[0]
  touchStart = touch ? { x: touch.clientX, y: touch.clientY } : null
}
const onTouchEnd = (event: TouchEvent) => {
  const touch = event.changedTouches[0]
  if (!touchStart || !touch) return
  const dx = touch.clientX - touchStart.x
  const dy = touch.clientY - touchStart.y
  touchStart = null
  if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy) * 1.5) {
    if (dx < 0 && monthIndex.value < months.value.length - 1) monthIndex.value++
    else if (dx > 0 && monthIndex.value > 0) monthIndex.value--
  } else if (Math.abs(dy) > SWIPE && Math.abs(dy) > Math.abs(dx) * 1.5) {
    void toggleExpanded(dy > 0)
  }
}

// ─── Libellés ───
const dayTitle = (iso: string) => {
  const label = asDate(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}
const timeLabel = (event: ICalendarEvent) => {
  if (event.start && event.end && event.kind !== 'stay') return `${event.start}\n${event.nextDayEnd ? `${event.nextDayEnd} (+1)` : event.end}`
  if (event.start) return event.start
  if (event.end) return `→ ${event.end}`
  return getTimeOfDayOption(event.timeOfDay)?.label ?? 'À caler'
}
</script>

<style scoped>
.cal-month {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), 0.12);
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
}

.cal-month__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 8px 4px;
}

.cal-month__title {
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

.cal-month__grid-wrap {
  display: flex;
  flex-direction: column;
  padding: 0 4px;
  touch-action: pan-y;
  transition: height 0.3s ease;
}

.cal-month__weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  padding: 4px 0;
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  text-align: center;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.cal-month__grid {
  display: grid;
  flex: 1;
  min-height: 0;
}

/* Une semaine : 7 cases ; les étapes (.cal-month__span) sont posées par-dessus, sous les numéros. */
.cal-month__week {
  --bar: 3px;
  --bar-gap: 2px;
  position: relative;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  min-height: 0;
}

.cal-month--expanded .cal-month__week {
  --bar: 13px;
}

.cal-month__lanes {
  flex-shrink: 0;
  height: max(0px, calc(var(--lanes) * (var(--bar) + var(--bar-gap)) - var(--bar-gap)));
}

.cal-month__span {
  position: absolute;
  /* Sous le numéro du jour : 4 px de marge + 26 px + 3 px d'écart. */
  top: calc(33px + var(--lane) * (var(--bar) + var(--bar-gap)));
  height: var(--bar);
  overflow: hidden;
  padding: 0 4px;
  background: var(--entry);
  color: rgb(var(--v-theme-pmWhite));
  font-size: 0.6rem;
  font-weight: 800;
  line-height: var(--bar);
  white-space: nowrap;
  text-overflow: ellipsis;
  pointer-events: none;
}

.cal-month__span--open {
  pointer-events: auto;
  cursor: pointer;
}

.cal-month__span--start {
  border-top-left-radius: 3px;
  border-bottom-left-radius: 3px;
}

.cal-month__span--end {
  border-top-right-radius: 3px;
  border-bottom-right-radius: 3px;
}

.cal-month__day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  min-width: 0;
  min-height: 52px;
  padding: 4px 1px;
  border: none;
  border-top: 1px solid rgba(var(--v-border-color), 0.08);
  background: none;
  color: inherit;
  cursor: pointer;
  overflow: hidden;
}

.cal-month__day--other {
  opacity: var(--pm-alpha-35);
}

.cal-month__num {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  font-size: var(--pm-text-md);
  font-weight: 600;
}

.cal-month__day--trip .cal-month__num {
  font-weight: 800;
}

.cal-month__day--today .cal-month__num {
  color: rgb(var(--v-theme-primaryText));
  box-shadow: var(--pm-ring-focus);
}

.cal-month__day--selected .cal-month__num {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

/* Replié : barres de couleur. */
.cal-month__bars {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 78%;
}

.cal-month__bar {
  height: 3px;
  border-radius: 2px;
}

/* Déplié : noms. */
.cal-month__labels {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  min-width: 0;
}

.cal-month__label {
  overflow: hidden;
  padding: 0 3px;
  border-left: 2px solid var(--entry);
  border-radius: var(--pm-radius-xs);
  background: color-mix(in srgb, var(--entry) 16%, rgb(var(--v-theme-surface)));
  font-size: 0.6rem;
  font-weight: 700;
  line-height: 13px;
  text-align: left;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.cal-month__label--stage {
  border-left: none;
  background: var(--entry);
  color: rgb(var(--v-theme-pmWhite));
}

.cal-month__more {
  font-size: 0.6rem;
  font-weight: 700;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.cal-month__handle {
  display: grid;
  place-items: center;
  height: 22px;
  border: none;
  background: none;
  cursor: pointer;
}

.cal-month__handle-bar {
  width: 40px;
  height: 4px;
  border-radius: 2px;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-18));
}

/* ---------- Éléments du jour choisi ---------- */
.cal-month__agenda {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px 14px;
  border-top: 1px solid rgba(var(--v-border-color), 0.12);
}

.cal-month__agenda-title {
  margin: 0;
  font-size: var(--pm-text-lg) !important;
  font-weight: 800;
}

.cal-month__agenda-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.cal-month__tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 10px;
  border-radius: var(--pm-radius-pill);
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-xs);
  font-weight: 800;
}

.cal-month__tag--night {
  background: rgba(var(--v-theme-pmPlum), var(--pm-alpha-12));
  color: rgb(var(--v-theme-pmPlum));
}

.cal-month__agenda-empty {
  margin: 4px 0;
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.cal-month__event {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 6px 8px 10px;
  border: none;
  border-left: 4px solid var(--entry);
  border-radius: var(--pm-radius-md);
  background: color-mix(in srgb, var(--entry) 9%, rgb(var(--v-theme-surface)));
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.cal-month__event-time {
  flex-shrink: 0;
  width: 58px;
  font-size: var(--pm-text-xs);
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  line-height: 1.3;
  white-space: pre-line;
  color: color-mix(in srgb, var(--entry) 70%, rgb(var(--v-theme-on-surface)));
}

.cal-month__event-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

/* Titre et note en entier (passent à la ligne). */
.cal-month__event-title {
  font-size: var(--pm-text-md);
  font-weight: 700;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.cal-month__event-title .v-icon {
  margin: -2px 4px 0 0;
  color: var(--entry);
}

.cal-month__event-note {
  margin-top: 2px;
  font-size: var(--pm-text-xs);
  line-height: 1.35;
  white-space: pre-line;
  overflow-wrap: anywhere;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.cal-month__event-sub {
  overflow: hidden;
  font-size: var(--pm-text-xs);
  white-space: nowrap;
  text-overflow: ellipsis;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.cal-month__event-go {
  flex-shrink: 0;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-35));
}
</style>
