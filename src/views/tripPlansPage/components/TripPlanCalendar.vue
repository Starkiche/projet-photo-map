<template>
  <!-- Onglet « Calendrier » d'un voyage : une colonne par jour (PC, défilement horizontal si le
       voyage est long) ; sur mobile, le mois (TripCalendarMonth.vue). En haut de chaque jour : étape(s) du jour,
       hébergement de la nuit et ce qui n'a pas d'heure (rangé par moment) ; dessous, la grille des
       heures avec adresses, trajets, arrivées et départs des hébergements. Export .ics en haut. -->
  <section class="trip-cal">
    <header class="trip-cal__head">
      <div>
        <span class="trip-cal__title">Calendrier</span>
        <span v-if="!readonly" class="trip-cal__hint">Ajoutez un horaire à une adresse (icône horloge) pour la placer à son heure.</span>
      </div>
      <PmBtn variant="outline" v-if="calendar.days.length" :icon="mdiCalendarExport" :text="mobile ? 'Exporter' : 'Ajouter à mon calendrier'" title="Fichier .ics pour Google Agenda, Apple Calendrier ou Outlook" @click="downloadTripIcs(plan)" />
    </header>

    <div v-if="!calendar.days.length" class="trip-cal__empty">
      <span class="trip-cal__empty-icon"><v-icon :icon="mdiCalendarBlankOutline" size="32" /></span>
      <span class="trip-cal__empty-title">Pas encore de dates</span>
      <span class="trip-cal__empty-text">Ajoutez des dates au voyage ou à ses étapes pour le voir jour par jour.</span>
    </div>

    <template v-else>
      <!-- Mobile : le mois, façon agenda du téléphone (TripCalendarMonth.vue). -->
      <TripCalendarMonth v-if="mobile" :calendar="calendar" :stage-colors="STAGE_COLORS" @open="openEvent" />

      <div v-else class="trip-cal__frame">
      <!-- En-têtes des jours : collés en haut (sous la barre du voyage) en descendant. Bande à part,
           car un bloc qui défile horizontalement empêche le « sticky » vertical ; son défilement
           horizontal suit celui de la grille. -->
      <div ref="headScroll" class="trip-cal__head-scroll" :style="{ top: `${stickyTop}px` }">
        <div class="trip-cal__grid" :style="{ gridTemplateColumns: gridColumns }">
          <div class="trip-cal__corner" />
          <div v-for="day in shownDays" :key="`h-${day}`" class="trip-cal__day-head">
            <span class="trip-cal__day-week">{{ weekday(day) }}</span>
            <span class="trip-cal__day-date">{{ longDate(day) }}</span>
          </div>
          <!-- Étapes (Turin, Florence…) : collées avec les dates, un bandeau continu sur leurs jours. -->
          <template v-if="stageLanes.length">
            <div class="trip-cal__corner trip-cal__corner--stages" />
            <div v-for="day in shownDays" :key="`s-${day}`" class="trip-cal__bands trip-cal__bands--head">
              <template v-for="(band, lane) in bandsOn(stageLanes, day)" :key="lane">
                <span
                  v-if="band"
                  class="trip-cal__stage"
                  :class="{ 'trip-cal__stage--first': band.first === day, 'trip-cal__stage--last': band.last === day }"
                  :style="{ '--stage': band.color }"
                >
                  <span v-if="band.first === day || day === shownDays[0]" class="trip-cal__band-label" :style="{ '--days': daysShown(band, day) }">
                    {{ band.title }}
                  </span>
                  <template v-else>&nbsp;</template>
                </span>
                <span v-else class="trip-cal__band-gap" />
              </template>
            </div>
          </template>
        </div>
      </div>

      <div ref="bodyScroll" class="trip-cal__scroll" :style="bodyHeight ? { height: `${bodyHeight}px`, overflowY: 'auto' } : undefined" @scroll="syncHeadScroll">
        <div class="trip-cal__grid" :style="{ gridTemplateColumns: gridColumns }">

          <!-- Étapes, nuit, et ce qui n'a pas d'heure -->
          <!-- Hébergements : ligne à part, avant « Journée » (bandeau continu de l'arrivée au départ). -->
          <template v-if="stayLanes.length">
            <div class="trip-cal__corner trip-cal__corner--label" title="Hébergement">Héber&shy;gement</div>
            <div v-for="day in shownDays" :key="`st-${day}`" class="trip-cal__allday trip-cal__allday--stays">
              <template v-for="(band, lane) in bandsOn(stayLanes, day)" :key="lane">
                <button
                  v-if="band"
                  type="button"
                  class="trip-cal__stage trip-cal__stage--stay"
                  :class="{ 'trip-cal__stage--first': band.first === day, 'trip-cal__stage--last': band.last === day }"
                  :style="{ '--stage': band.color }"
                  :title="band.title"
                  @click="band.event && openEvent(band.event)"
                >
                  <span v-if="band.first === day || day === shownDays[0]" class="trip-cal__band-label" :style="{ '--days': daysShown(band, day) }">
                    <v-icon :icon="mdiBedOutline" size="14" />
                    {{ band.title }}
                  </span>
                  <template v-else>&nbsp;</template>
                </button>
                <span v-else class="trip-cal__band-gap" />
              </template>
            </div>
          </template>
          <div class="trip-cal__corner trip-cal__corner--label">Journée</div>
          <div v-for="day in shownDays" :key="`a-${day}`" class="trip-cal__allday">
            <button
              v-for="event in untimedByDay[day]"
              :key="event.key"
              type="button"
              class="trip-cal__untimed"
              :style="{ '--event': event.color }"
              :title="momentLabel(event)"
              @click="openEvent(event)"
            >
              <v-icon :icon="momentIcon(event)" size="14" class="trip-cal__untimed-moment" />
              <span class="trip-cal__untimed-text">{{ event.title }}</span>
            </button>
          </div>

          <!-- Grille des heures -->
          <div class="trip-cal__hours" :style="{ height: `${gridHeight}px` }">
            <span v-for="line in hourLines.filter((l) => !l.half)" :key="line.key" class="trip-cal__line trip-cal__line--tick" :style="{ top: `${line.top}px` }" />
            <span v-for="hour in hourLabels" :key="hour" class="trip-cal__hour" :style="{ top: `${(hour - firstHour) * HOUR_PX}px` }">
              {{ String(hour).padStart(2, '0') }}:00
            </span>
          </div>
          <div
            v-for="day in shownDays"
            :key="`t-${day}`"
            class="trip-cal__timeline"
            :style="{ height: `${gridHeight}px` }"
          >
            <span v-for="line in hourLines" :key="line.key" class="trip-cal__line" :class="{ 'trip-cal__line--half': line.half }" :style="{ top: `${line.top}px` }" />
            <button
              v-for="placed in timedByDay[day]"
              :key="placed.event.key"
              type="button"
              class="trip-cal__event"
              :class="[`trip-cal__event--${placed.event.kind}`, { 'trip-cal__event--short': placed.to - placed.from < 50, 'trip-cal__event--narrow': placed.lanes >= 3 }]"
              :style="eventStyle(placed)"
              @click="openEvent(placed.event)"
            >
              <span class="trip-cal__event-title">
                <v-icon :icon="placed.event.icon" size="14" />
                {{ placed.event.title }}
              </span>
              <span v-if="placed.event.subtitle" class="trip-cal__event-sub">{{ placed.event.subtitle }}</span>
              <!-- Note (suite d'une note, note d'une adresse) : en entier si le bloc a la place. -->
              <span v-if="placed.event.note" class="trip-cal__event-note">{{ placed.event.note }}</span>
            </button>
          </div>
        </div>
      </div>
      </div>

    </template>

    <!-- Clic sur un élément : son détail, comme dans l'itinéraire (mêmes composants, modifiable si le
         voyage l'est). -->
    <v-dialog v-model="detailOpen" max-width="520" scrollable>
      <v-card v-if="detail" class="trip-cal-detail">
        <header class="trip-cal-detail__head">
          <span class="trip-cal-detail__icon" :style="{ '--event': detail.color }">
            <v-icon :icon="detail.icon" size="18" />
          </span>
          <div class="trip-cal-detail__heading">
            <span class="trip-cal-detail__kind">{{ detail.kindLabel }}</span>
            <span class="trip-cal-detail__when">{{ detail.when }}</span>
          </div>
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="detailOpen = false" />
        </header>
        <v-card-text class="trip-cal-detail__body">
          <TripPlaceRow
            v-if="detail.place"
            :place="detail.place"
            :participants="plan.participants"
            :can-edit="editable"
            @update="(data) => emit('update-place', detail!.place!.id, data)"
            @remove="onRemove(() => emit('remove-place', detail!.place!.id))"
            @info="onPlaceInfo(detail.place)"
          />
          <TripTicketRow
            v-else-if="detail.ticket"
            :ticket="detail.ticket"
            :participants="plan.participants"
            :can-edit="editable"
            :with-date="detail.isTransfer"
            hide-drag-handle
            :plan-start-date="plan.startDate"
            :plan-end-date="plan.endDate"
            @update="(data) => emit('update-ticket', detail!.ticket!.id, data)"
            @remove="onRemove(() => (detail!.isTransfer ? emit('remove-item', detail!.itemId) : emit('remove-ticket', detail!.ticket!.id)))"
          />
          <TripDayNote v-else-if="detail.note" :key="detail.note.id" :note="detail.note" :can-edit="editable" />
          <TripStayCard v-else-if="detail.stay" :stay="detail.stay" :night-date="detail.stay.checkInDate" :participants="plan.participants" :can-edit="editable" />
        </v-card-text>
      </v-card>
    </v-dialog>
  </section>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import type { ITripDayNote, ITripPlace, ITripPlanDetail, ITripStay, ITripTicket } from '@/views/tripPlansPage/interfaces/ITripPlan'
import TripCalendarMonth from './TripCalendarMonth.vue'
import TripDayNote from './TripDayNote.vue'
import TripPlaceRow from './TripPlaceRow.vue'
import TripStayCard from './TripStayCard.vue'
import TripTicketRow from './TripTicketRow.vue'
import { buildTripCalendar, downloadTripIcs, eventSpan, layoutDay, type ICalendarEvent, type IPlacedEvent } from '@/views/tripPlansPage/tripCalendar'
import { getTimeOfDayOption } from '@/views/tripPlansPage/tripTimeOfDay'
import { mdiCalendarBlankOutline, mdiCalendarExport, mdiClockOutline, mdiClose, mdiBedOutline } from '@mdi/js'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import { PALETTE } from '@/assets/styles/palette'

// `readonly` : aperçu (pas d'invitation à ajouter des horaires).
// `canEdit` : modifications possibles dans le détail d'un élément (page du voyage, pas l'aperçu).
// `fillHeight` (PC) : la grille prend toute la hauteur restante de l'écran et défile elle-même
// (la page, elle, ne défile plus : cf. usePageFullHeight).
const props = defineProps<{ plan: ITripPlanDetail; readonly?: boolean; canEdit?: boolean; fillHeight?: boolean }>()
const emit = defineEmits<{
  // Fiche de l'adresse (panneau de la page du voyage).
  'place-click': [place: ITripPlace]
  'update-place': [placeId: number, data: Record<string, unknown>]
  'remove-place': [placeId: number]
  'update-ticket': [ticketId: number, data: Record<string, unknown>]
  'remove-ticket': [ticketId: number]
  // Trajet entre deux étapes : supprimer le trajet entier.
  'remove-item': [itemId: number]
}>()

const { mobile } = useDisplay()

const HOUR_PX = 52
const GUTTER = 50
// Teintes des étapes (bandeaux), dans l'ordre de l'itinéraire.
const STAGE_COLORS = [PALETTE.pmForest, PALETTE.pmOchre, PALETTE.pmBlue, PALETTE.pmPlum, PALETTE.pmBrick, PALETTE.pmSage]

const calendar = computed(() => buildTripCalendar(props.plan))

const gridColumns = computed(() => `${GUTTER}px repeat(${shownDays.value.length}, minmax(168px, 1fr))`)

// En-têtes des jours collés sous la barre du haut de la page (barre du voyage ou de l'aperçu,
// elle-même collée en haut, hauteur variable) : sa hauteur, suivie.
const STICKY_BAR_SELECTOR = '.trip-bar, .trip-preview-toolbar'
const stickyTop = ref(0)
let barObserver: ResizeObserver | null = null
onMounted(() => {
  const bar = document.querySelector<HTMLElement>(STICKY_BAR_SELECTOR)
  if (!bar) return
  barObserver = new ResizeObserver(() => (stickyTop.value = bar.offsetHeight))
  barObserver.observe(bar)
})
onBeforeUnmount(() => barObserver?.disconnect())

const headScroll = ref<HTMLElement | null>(null)
const bodyScroll = ref<HTMLElement | null>(null)
// Hauteur de la grille (fillHeight, PC) : du haut de la grille au bas de l'écran.
const BOTTOM_MARGIN = 20
const bodyHeight = ref(0)
const measureBody = () => {
  if (!props.fillHeight || mobile.value || !bodyScroll.value) {
    bodyHeight.value = 0
    return
  }
  bodyHeight.value = Math.max(260, Math.floor(window.innerHeight - bodyScroll.value.getBoundingClientRect().top - BOTTOM_MARGIN))
}
onMounted(() => {
  void nextTick(measureBody)
  window.addEventListener('resize', measureBody)
})
onBeforeUnmount(() => window.removeEventListener('resize', measureBody))
// L'en-tête (étapes) peut changer de hauteur avec le plan.
watch([() => props.plan, mobile], () => void nextTick(measureBody))

const syncHeadScroll = () => {
  if (headScroll.value && bodyScroll.value) headScroll.value.scrollLeft = bodyScroll.value.scrollLeft
}


const shownDays = computed(() => calendar.value.days)

const groupByDay = <T,>(list: T[], dayOf: (value: T) => string[]) => {
  const result: Record<string, T[]> = {}
  list.forEach((value) => dayOf(value).forEach((day) => (result[day] ??= []).push(value)))
  return result
}

const eventsByDay = computed(() => groupByDay(calendar.value.events, (e) => [e.dayDate]))

const MOMENT_ORDER = ['morning', 'noon', 'afternoon', 'evening', 'night']
const untimedByDay = computed(() => {
  const result: Record<string, ICalendarEvent[]> = {}
  Object.entries(eventsByDay.value).forEach(([day, events]) => {
    // Arrivée / départ sans heure : déjà dans la ligne « Hébergement ».
    result[day] = events
      .filter((e) => !e.start && !e.end && e.kind !== 'stay')
      .sort((a, b) => MOMENT_ORDER.indexOf(a.timeOfDay ?? 'z') - MOMENT_ORDER.indexOf(b.timeOfDay ?? 'z'))
  })
  return result
})
const timedByDay = computed(() => {
  const result: Record<string, IPlacedEvent[]> = {}
  Object.entries(eventsByDay.value).forEach(([day, events]) => (result[day] = layoutDay(events)))
  return result
})

// Heures affichées : 7h–23h, élargies pour ce qui commence plus tôt ou finit plus tard (jours affichés).
const allPlaced = computed(() => shownDays.value.flatMap((day) => timedByDay.value[day] ?? []))
const firstHour = computed(() => Math.min(7, ...allPlaced.value.map((p) => Math.floor(p.from / 60))))
const lastHour = computed(() => Math.max(23, ...allPlaced.value.map((p) => Math.ceil(p.to / 60))))
const gridHeight = computed(() => (lastHour.value - firstHour.value) * HOUR_PX)
// Un trait par heure (et un plus discret par demi-heure) sur toute la largeur des jours.
const hourLines = computed(() =>
  hourLabels.value.flatMap((hour) => [
    { key: `${hour}`, top: (hour - firstHour.value) * HOUR_PX, half: false },
    { key: `${hour}.5`, top: (hour - firstHour.value + 0.5) * HOUR_PX, half: true }
  ])
)
const hourLabels = computed(() => Array.from({ length: lastHour.value - firstHour.value }, (_, i) => firstHour.value + i))

// Bandeau sur plusieurs jours (`first` → `last`, ISO, compris).
interface IBand {
  key: string
  title: string
  color: string
  first: string
  last: string
  // Hébergement : son arrivée (clic → détail).
  event?: ICalendarEvent
}

// Lignes sans chevauchement, communes à tous les jours : un bandeau garde la même hauteur du
// premier au dernier jour, même si un jour voisin en a plus ou moins.
const toLanes = (bands: IBand[]) => {
  const lanes: IBand[][] = []
  ;[...bands]
    .sort((a, b) => a.first.localeCompare(b.first))
    .forEach((band) => {
      const lane = lanes.find((l) => l[l.length - 1]!.last < band.first)
      if (lane) lane.push(band)
      else lanes.push([band])
    })
  return lanes
}
// Jours affichés du bandeau à partir de `day` (largeur de son nom).
const daysShown = (band: IBand, day: string) => shownDays.value.filter((d) => d >= day && d <= band.last).length

// Pour un jour : le bandeau de chaque ligne, ou null (case vide gardant la hauteur).
const bandsOn = (lanes: IBand[][], day: string) => lanes.map((lane) => lane.find((b) => b.first <= day && b.last >= day) ?? null)

const STAY_COLOR = PALETTE.pmPlum
const stageLanes = computed(() =>
  toLanes(
    calendar.value.stages.map((stage) => ({
      key: `stage-${stage.itemId}`,
      title: stage.title,
      color: STAGE_COLORS[stage.colorIndex % STAGE_COLORS.length]!,
      first: stage.days[0]!,
      last: stage.days[stage.days.length - 1]!
    }))
  )
)
const stayLanes = computed(() =>
  toLanes(
    calendar.value.stays.map((stay) => ({
      key: `stay-${stay.id}`,
      title: stay.title,
      color: STAY_COLOR,
      first: stay.checkInDate,
      last: stay.checkOutDate,
      event: calendar.value.events.find((e) => e.key === `stay-in-${stay.id}`)
    }))
  )
)

const eventStyle = (placed: IPlacedEvent) => ({
  top: `${((placed.from - firstHour.value * 60) / 60) * HOUR_PX}px`,
  height: `${Math.max(((placed.to - placed.from) / 60) * HOUR_PX - 2, 22)}px`,
  left: `calc(${(placed.lane / placed.lanes) * 100}% + 3px)`,
  width: `calc(${100 / placed.lanes}% - 6px)`,
  '--event': placed.event.color
})

const clockRangeOf = (event: ICalendarEvent) => {
  if (event.kind === 'stay') return event.start
  if (event.start && event.end) return `${event.start} – ${event.nextDayEnd ? `${event.nextDayEnd} (+1)` : event.end}`
  return event.start ?? `→ ${event.end}`
}

const momentIcon = (event: ICalendarEvent) => getTimeOfDayOption(event.timeOfDay)?.icon ?? mdiClockOutline
const momentLabel = (event: ICalendarEvent) => getTimeOfDayOption(event.timeOfDay)?.label ?? 'À caler'

// ─── Détail d'un élément (modal) ───
const editable = computed(() => !!props.canEdit && !props.readonly)
const selected = ref<{ kind: ICalendarEvent['kind']; id: number } | null>(null)
const detailOpen = ref(false)

const openEvent = (event: ICalendarEvent) => {
  selected.value = { kind: event.kind, id: event.id }
  detailOpen.value = true
}

const KIND_LABEL = { place: 'Adresse', ticket: 'Trajet', note: 'Note', stay: 'Hébergement' } as const

// Élément retrouvé dans le plan à jour (rechargé après chaque modification) : le modal suit.
const detail = computed(() => {
  const target = selected.value
  if (!target) return null
  for (const item of props.plan.items) {
    let found: { place?: ITripPlace; ticket?: ITripTicket; note?: ITripDayNote; stay?: ITripStay; day?: string } | null = null
    if (target.kind === 'place') {
      const place = item.places.find((p) => p.id === target.id)
      if (place) found = { place, day: place.dayDate }
    } else if (target.kind === 'ticket') {
      const ticket = item.tickets.find((t) => t.id === target.id)
      if (ticket) found = { ticket, day: ticket.dayDate }
    } else if (target.kind === 'note') {
      const note = item.dayNotes.find((n) => n.id === target.id)
      if (note) found = { note, day: note.dayDate }
    } else {
      const stay = item.stays.find((s) => s.id === target.id)
      if (stay) found = { stay, day: stay.checkInDate }
    }
    if (!found) continue
    const event = calendar.value.events.find((e) => e.kind === target.kind && e.id === target.id)
    const when = target.kind === 'stay' && found.stay
      ? `${longDate(found.stay.checkInDate)} → ${longDate(found.stay.checkOutDate)}`
      : [found.day ? `${weekday(found.day)} ${longDate(found.day)}` : '', event ? (eventSpan(event) ? clockRangeOf(event) : momentLabel(event)) : '']
          .filter(Boolean)
          .join(' · ')
    return {
      ...found,
      itemId: item.id,
      isTransfer: item.type === 'transfer',
      kindLabel: KIND_LABEL[target.kind],
      icon: event?.icon ?? mdiClockOutline,
      color: event?.color ?? PALETTE.pmForest,
      when
    }
  }
  return null
})

// Supprimé (ou plus trouvé) : modal fermé.
watch(detail, (value) => {
  if (!value) detailOpen.value = false
})

const onRemove = (remove: () => void) => {
  detailOpen.value = false
  remove()
}

const onPlaceInfo = (place: ITripPlace) => {
  detailOpen.value = false
  emit('place-click', place)
}

const asDate = (iso: string) => new Date(`${iso}T12:00:00`)
const weekday = (iso: string) => asDate(iso).toLocaleDateString('fr-FR', { weekday: 'short' })
const longDate = (iso: string) => asDate(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
</script>

<style scoped>
.trip-cal {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.trip-cal__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.trip-cal__title {
  display: block;
  font-size: var(--pm-text-xs);
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primaryText));
}

.trip-cal__hint {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

/* ---------- Aucun jour ---------- */
.trip-cal__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 40px 20px;
  border: 1px dashed rgba(var(--v-border-color), 0.3);
  border-radius: var(--pm-radius-xl);
  text-align: center;
}

.trip-cal__empty-icon {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  margin-bottom: 4px;
  border-radius: 50%;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.trip-cal__empty-title {
  font-weight: 800;
}

.trip-cal__empty-text {
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

/* ---------- Grille ---------- */
.trip-cal__frame {
  border: 1px solid rgba(var(--v-border-color), 0.12);
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
}

.trip-cal__head-scroll {
  position: sticky;
  z-index: 4;
  overflow: hidden;
  border-radius: var(--pm-radius-xl) var(--pm-radius-xl) 0 0;
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-strong);
}

.trip-cal__scroll {
  overflow-x: auto;
  border-radius: 0 0 var(--pm-radius-xl) var(--pm-radius-xl);
}

.trip-cal__grid {
  display: grid;
  min-width: min-content;
}

.trip-cal__corner {
  position: sticky;
  left: 0;
  z-index: 2;
  background: rgb(var(--v-theme-surface));
  border-bottom: 1px solid rgba(var(--v-border-color), 0.1);
}

.trip-cal__corner--label {
  padding: 10px 4px 0 0;
  hyphens: manual;
  overflow-wrap: normal;
  line-height: 1.3;
  font-size: 0.62rem;
  font-weight: 700;
  text-align: right;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.trip-cal__day-head {
  display: flex;
  flex-direction: column;
  padding: 12px 10px 8px;
  border-left: 1px solid rgba(var(--v-border-color), 0.1);
  border-bottom: 1px solid rgba(var(--v-border-color), 0.1);
}

.trip-cal__day-week {
  font-size: var(--pm-text-2xs);
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: rgb(var(--v-theme-primaryText));
}

.trip-cal__day-date {
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

/* Bandeau « journée » : étapes, nuit, sans heure. */
.trip-cal__allday {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 8px 0;
  border-left: 1px solid rgba(var(--v-border-color), 0.1);
  border-bottom: 1px solid rgba(var(--v-border-color), 0.16);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

/* Étape : bandeau continu d'un jour à l'autre, arrondi à ses extrémités. */
/* Ligne des étapes dans l'en-tête collé. */
.trip-cal__bands {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.trip-cal__bands--head {
  padding: 0 0 8px;
  border-left: 1px solid rgba(var(--v-border-color), 0.1);
  border-bottom: 1px solid rgba(var(--v-border-color), 0.1);
}

.trip-cal__corner--stages {
  border-bottom: 1px solid rgba(var(--v-border-color), 0.1);
}

/* Nom d'un bandeau : sur toute sa longueur (tous ses jours affichés), coupé seulement au bout. */
.trip-cal__band-label {
  position: relative;
  z-index: 1;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  width: calc(var(--days) * (100% + 20px) - 20px);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* Case vide d'une ligne de bandeaux (garde l'alignement d'un jour à l'autre). */
.trip-cal__band-gap {
  height: 22px;
}

.trip-cal__stage {
  position: relative;
  display: flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  border: none;
  margin: 0 -1px;
  padding: 3px 10px;
  background: var(--stage);
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-xs);
  font-weight: 800;
  white-space: nowrap;
  overflow: visible;
}

.trip-cal__stage--first {
  margin-left: 6px;
  border-top-left-radius: 999px;
  border-bottom-left-radius: 999px;
}

.trip-cal__stage--last {
  margin-right: 6px;
  border-top-right-radius: 999px;
  border-bottom-right-radius: 999px;
}

/* Hébergement : bandeau plus doux, cliquable (détail). */
.trip-cal__stage--stay {
  background: color-mix(in srgb, var(--stage) 16%, rgb(var(--v-theme-surface)));
  color: var(--stage);
  text-align: left;
  cursor: pointer;
}

.trip-cal__stage--stay:hover {
  background: color-mix(in srgb, var(--stage) 24%, rgb(var(--v-theme-surface)));
}

.trip-cal__allday--stays {
  min-height: 0;
}

.trip-cal__untimed {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  margin: 0 6px;
  font-size: var(--pm-text-xs);
}


.trip-cal__untimed {
  padding: 3px 8px;
  border: none;
  border-left: 3px solid var(--event);
  border-radius: var(--pm-radius-sm);
  background: color-mix(in srgb, var(--event) 10%, rgb(var(--v-theme-surface)));
  color: inherit;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

.trip-cal__untimed:hover {
  background: color-mix(in srgb, var(--event) 18%, rgb(var(--v-theme-surface)));
}

.trip-cal__untimed-moment {
  flex-shrink: 0;
  opacity: var(--pm-alpha-60);
}

.trip-cal__untimed-text {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* Heures (gouttière collée à gauche au défilement horizontal). */
.trip-cal__hours {
  position: sticky;
  left: 0;
  z-index: 2;
  background-color: rgb(var(--v-theme-surface));
}

.trip-cal__hour {
  position: absolute;
  right: 6px;
  transform: translateY(-50%);
  font-size: var(--pm-text-2xs);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.trip-cal__hour:first-child {
  transform: none;
}

.trip-cal__timeline {
  position: relative;
  border-left: 1px solid rgba(var(--v-border-color), 0.1);
}

.trip-cal__line {
  position: absolute;
  left: 0;
  right: 0;
  z-index: 0;
  height: 1px;
  background: rgba(var(--v-border-color), 0.16);
  pointer-events: none;
}

.trip-cal__line--half {
  background: rgba(var(--v-border-color), 0.06);
}

/* Colonne des heures : petit trait à droite, dans le prolongement. */
.trip-cal__line--tick {
  left: auto;
  width: 8px;
}

.trip-cal__event {
  position: absolute;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
  overflow: hidden;
  padding: 4px 7px;
  border: none;
  border-left: 3px solid var(--event);
  border-radius: var(--pm-radius-sm);
  background: color-mix(in srgb, var(--event) 14%, rgb(var(--v-theme-surface)));
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: box-shadow 0.15s ease;
}

.trip-cal__event:hover {
  box-shadow: var(--pm-shadow-md);
}

.trip-cal__event--short {
  flex-direction: row;
  align-items: center;
  gap: 6px;
  padding-block: 2px;
}


/* Titre, sous-titre et note passent à la ligne tant que le bloc a la place (le surplus est coupé
   au bas du bloc). Bloc court : une seule ligne. */
.trip-cal__event-title {
  min-width: 0;
  font-size: var(--pm-text-xs);
  font-weight: 700;
  line-height: 1.25;
  overflow-wrap: break-word;
  hyphens: auto;
}

.trip-cal__event-title .v-icon {
  margin: -2px 3px 0 0;
  color: var(--event);
}

.trip-cal__event-sub {
  font-size: var(--pm-text-2xs);
  line-height: 1.3;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  overflow-wrap: break-word;
  hyphens: auto;
}

.trip-cal__event-note {
  margin-top: 2px;
  font-size: var(--pm-text-2xs);
  line-height: 1.3;
  white-space: pre-line;
  overflow-wrap: break-word;
  hyphens: auto;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

/* Colonne étroite (3 éléments ou plus côte à côte) : une ligne, comme un bloc court. */
.trip-cal__event--short .trip-cal__event-title,
.trip-cal__event--short .trip-cal__event-sub,
.trip-cal__event--narrow .trip-cal__event-title {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.trip-cal__event--short .trip-cal__event-sub,
.trip-cal__event--short .trip-cal__event-note,
.trip-cal__event--narrow .trip-cal__event-sub,
.trip-cal__event--narrow .trip-cal__event-note {
  display: none;
}


/* ---------- Détail d'un élément ---------- */
.trip-cal-detail {
  border-radius: var(--pm-radius-xl) !important;
}

.trip-cal-detail__head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 12px 10px 18px;
}

.trip-cal-detail__icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: var(--pm-radius-md);
  background: color-mix(in srgb, var(--event) 16%, rgb(var(--v-theme-surface)));
  color: var(--event);
}

.trip-cal-detail__heading {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.trip-cal-detail__kind {
  font-size: var(--pm-text-xs);
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primaryText));
}

.trip-cal-detail__when {
  font-size: var(--pm-text-lg);
  font-weight: 700;
}

.trip-cal-detail__when::first-letter {
  text-transform: uppercase;
}

/* Pas de glisser-déposer dans le détail. */
.trip-cal-detail :deep(.trip-place-drag-handle),
.trip-cal-detail :deep(.trip-note-drag-handle) {
  display: none !important;
}

.trip-cal-detail__body {
  padding: 4px 18px 20px !important;
}
</style>
