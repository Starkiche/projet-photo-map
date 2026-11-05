<template>
  <div class="trip-preview-page px-4 pb-8" :class="{ 'pt-6': !id }">
    <!-- Aperçu de l'itinéraire, sans modification possible, à exporter en PDF (impression du
         navigateur → « Enregistrer au format PDF »). Seule la feuille est imprimée. Par son lien
         public (`token`) : la feuille seule (ni retour, ni partage, ni export : participants connectés). -->
    <div v-if="id" class="trip-preview-toolbar">
      <v-btn variant="text" :prepend-icon="mdiArrowLeft" @click="router.push({ name: RouteName.TRIP_PLAN_DETAIL, params: { id: plan?.slug ?? id } })">
        <span class="trip-preview-toolbar__back">Retour à l'itinéraire</span>
      </v-btn>
      <div class="d-flex align-center ga-2">
        <v-btn variant="tonal" color="primary" rounded="lg" :prepend-icon="mdiShareVariantOutline" :disabled="!plan" @click="openShare">Partager</v-btn>
        <v-btn color="primary" rounded="lg" :prepend-icon="mdiFilePdfBox" :disabled="!plan" :loading="isPreparing" title="Puis « Enregistrer au format PDF »" @click="print">
          {{ mobile ? 'PDF' : 'Exporter en PDF' }}
        </v-btn>
      </div>
    </div>

    <div v-if="isLoading && !plan" class="d-flex justify-center py-12">
      <v-progress-circular indeterminate color="primary" />
    </div>
    <p v-else-if="!plan" class="text-center py-12 text-medium-emphasis">{{ token ? 'Ce lien n’existe pas ou a été désactivé.' : 'Plan introuvable' }}</p>

    <!-- Liste (la feuille, exportée en PDF) ou calendrier heure par heure (comme sur un téléphone). -->
    <div v-if="plan" class="trip-preview-mode">
      <button type="button" class="trip-preview-mode__btn" :class="{ 'trip-preview-mode__btn--active': mode === 'list' }" @click="mode = 'list'">
        <v-icon :icon="mdiFormatListBulleted" size="17" />
        Liste
      </button>
      <button type="button" class="trip-preview-mode__btn" :class="{ 'trip-preview-mode__btn--active': mode === 'calendar' }" @click="mode = 'calendar'">
        <v-icon :icon="mdiCalendarMonthOutline" size="17" />
        Calendrier
      </button>
    </div>

    <TripPlanCalendar v-if="plan && mode === 'calendar'" :plan="plan" readonly fill-height class="trip-preview-calendar" />

    <!-- v-show : la feuille reste dans la page pour l'export PDF, même en mode calendrier. -->
    <article v-if="plan" v-show="mode === 'list'" ref="sheet" class="trip-preview">
      <header class="tp-header">
        <h1 class="tp-title">{{ plan.title }}</h1>
        <p v-if="plan.destination" class="tp-subtitle">{{ plan.destination }}</p>
        <p class="tp-meta">
          <v-icon :icon="mdiCalendarRange" size="15" />
          {{ formatTripDates(plan.startDate, plan.endDate) }}<template v-if="duration"> · {{ duration }} jours</template>
        </p>
        <p v-if="plan.participants.length" class="tp-meta">
          <v-icon :icon="mdiAccountGroupOutline" size="15" />
          {{ plan.participants.map((p) => p.displayName).join(', ') }}
        </p>
      </header>

      <template v-for="section in sections" :key="section.key">
        <!-- Trajet entre deux étapes -->
        <section v-if="section.kind === 'transfer'" class="tp-transfer">
          <span class="tp-transfer__label">Trajet</span>
          <TripPreviewEntry :entry="section.entry as IPreviewEntry" :participants="plan.participants" show-date />
        </section>

        <!-- Note libre -->
        <section v-else-if="section.kind === 'note'" class="tp-note-item">
          <v-icon :icon="mdiNoteTextOutline" size="16" />
          <p>{{ section.text }}</p>
        </section>

        <!-- Étape -->
        <section v-else class="tp-stage">
          <h2 class="tp-stage__title">
            <span class="tp-stage__index">{{ section.index }}</span>
            {{ section.title }}
            <span v-if="section.dates" class="tp-stage__dates">{{ section.dates }}</span>
          </h2>

          <div v-for="day in section.days" :key="day.date" class="tp-day">
            <h3 class="tp-day__title">{{ day.label }}</h3>
            <p v-if="day.isEmpty" class="tp-empty">Journée libre</p>
            <div v-for="slot in day.slots" :key="slot.key" class="tp-slot">
              <span class="tp-slot__label">
                <v-icon v-if="slot.icon" :icon="slot.icon" size="14" />
                {{ slot.label }}
              </span>
              <div class="tp-slot__content">
                <template v-for="entry in slot.entries" :key="entry.key">
                  <p v-if="entry.kind === 'note'" class="tp-day-note">
                    {{ entry.note.text }}
                    <span v-if="noteMeta(entry.note)" class="tp-day-note__meta">{{ noteMeta(entry.note) }}</span>
                  </p>
                  <TripPreviewEntry v-else :entry="entry" :participants="plan.participants" />
                </template>
              </div>
            </div>
            <div v-if="day.stay" class="tp-stay">
              <v-icon :icon="mdiBedOutline" size="16" />
              <div>
                <strong>{{ day.stay.stay.title }}</strong>
                <span class="tp-muted"> · {{ day.stay.label }}</span>
                <template v-if="day.stay.isFirst">
                  <p v-if="day.stay.stay.checkInTime || day.stay.stay.checkOutTime" class="tp-small">
                    <template v-if="day.stay.stay.checkInTime">Arrivée {{ day.stay.stay.checkInTime }}</template>
                    <template v-if="day.stay.stay.checkInTime && day.stay.stay.checkOutTime"> · </template>
                    <template v-if="day.stay.stay.checkOutTime">Départ {{ day.stay.stay.checkOutTime }}</template>
                  </p>
                  <p v-if="day.stay.stay.amount" class="tp-small">
                    {{ formatTripPrice(day.stay.stay.amount, day.stay.stay.currency, day.stay.stay.priceMode, day.stay.stay.payerParticipantIds, plan.participants) }}
                  </p>
                  <p v-if="day.stay.stay.noteText" class="tp-small tp-pre">{{ day.stay.stay.noteText }}</p>
                  <p v-if="day.stay.stay.link" class="tp-small tp-link">{{ day.stay.stay.link }}</p>
                  <TripPreviewPeople :ids="day.stay.stay.payerParticipantIds" :participants="plan.participants" />
                </template>
              </div>
            </div>
          </div>

          <div v-if="section.unscheduled.length" class="tp-day">
            <h3 class="tp-day__title">{{ section.days.length ? 'Autres idées' : 'Au programme' }}</h3>
            <div class="tp-slot__content">
              <TripPreviewEntry v-for="entry in section.unscheduled" :key="entry.key" :entry="entry as IPreviewEntry" :participants="plan.participants" />
            </div>
          </div>
        </section>
      </template>

      <!-- Budget -->
      <section v-if="plan.budget.byCurrency.length" class="tp-budget">
        <h2 class="tp-stage__title">Budget</h2>
        <div v-for="bucket in plan.budget.byCurrency" :key="bucket.currency" class="tp-budget__bucket">
          <p class="tp-budget__total">
            Total : <strong>{{ bucket.total }} {{ currencySymbol(bucket.currency) }}</strong>
          </p>
          <p v-for="line in bucket.byParticipant" :key="line.participantId" class="tp-budget__line">
            <span>{{ line.displayName }}</span>
            <span>{{ line.amount }} {{ currencySymbol(bucket.currency) }}</span>
          </p>
        </div>
      </section>
    </article>
  </div>
</template>

<script setup lang="ts">
import { useTripPlanDetail } from '@/composables/tripPlans/useTripPlanDetail'
import RouteName from '@/router/RouteName'
import type { ITripDayNote, ITripItem, ITripStay } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { toAgendaEntries, type IAgendaEntry } from '@/views/tripPlansPage/tripAgenda'
import { formatTripDates, getDaysBetween, parseDashDate, tripDurationDays } from '@/views/tripPlansPage/tripDays'
import { currencySymbol, formatTripPrice } from '@/views/tripPlansPage/tripPrice'
import { TIME_OF_DAY_OPTIONS, formatClockRange } from '@/views/tripPlansPage/tripTimeOfDay'
import { mdiAccountGroupOutline, mdiArrowLeft, mdiBedOutline, mdiCalendarMonthOutline, mdiCalendarRange, mdiFilePdfBox, mdiFormatListBulleted, mdiNoteTextOutline, mdiShareVariantOutline } from '@mdi/js'
import { tripPlansService } from '@/services/tripPlansService'
import useModalStore from '@/stores/modalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { useDisplay } from 'vuetify'
import ModalShareTripPreview from './components/ModalShareTripPreview.vue'
import { ATTACHMENTS_PRINT_CSS, renderAttachmentsHtml } from './tripPrintAttachments'
import useToast from '@/composables/utils/useToast'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import TripPreviewEntry from './components/TripPreviewEntry.vue'
import TripPlanCalendar from './components/TripPlanCalendar.vue'
import { usePageFullHeight } from '@/composables/utils/usePageFullHeight'
import TripPreviewPeople from './components/TripPreviewPeople.vue'

// `id` : participant connecté ; `token` : lien public (lecture seule, sans compte).
const props = defineProps<{ id?: string; token?: string }>()
const router = useRouter()
const { mobile } = useDisplay()
const { open } = useModalStore()
const toast = useToast()
const { plan, isLoading, load } = useTripPlanDetail()

onMounted(async () => {
  try {
    if (props.id) await load(parseInt(props.id))
    else if (props.token) {
      isLoading.value = true
      try {
        plan.value = await tripPlansService.getPublic(props.token)
      } catch {
        plan.value = null
      } finally {
        isLoading.value = false
      }
    }
  } finally {
    // Écran de chargement (affiché par le routeur) masqué une fois l'aperçu chargé.
    useLoaderStore().hide()
  }
})

const openShare = () => {
  if (!plan.value || !props.id) return
  open({ component: ModalShareTripPreview, componentProps: { planId: parseInt(props.id), title: plan.value.title, canEdit: plan.value.canEdit } })
}

const mode = ref<'list' | 'calendar'>('list')
// Calendrier sur PC : seul le calendrier défile (pas la page, pas de pied de page).
usePageFullHeight(computed(() => mode.value === 'calendar' && !mobile.value))

const duration = computed(() => (plan.value ? tripDurationDays(plan.value.startDate, plan.value.endDate) : null))

// Impression dans un document à part (iframe invisible) ne contenant que la feuille : la page de
// l'appli a une hauteur fixe à défilement interne, imprimée telle quelle elle s'arrêtait à la
// 1re page. Mêmes styles (copiés), et le titre = nom du fichier PDF proposé.
const sheet = ref<HTMLElement | null>(null)
const isPreparing = ref(false)
const print = async () => {
  if (!plan.value || !sheet.value || isPreparing.value) return
  // Feuille masquée en mode calendrier (v-show) : imprimée visible quand même.
  const sheetHtml = sheet.value.outerHTML.replace(/display: none;?/, '')
  // À la fin : tous les fichiers joints (PDF page par page, photos) — participants seulement
  // (fichiers privés, absents du lien public).
  let attachments = ''
  if (props.id) {
    isPreparing.value = true
    try {
      attachments = await renderAttachmentsHtml(plan.value, plan.value.participants)
    } catch {
      toast.displayError({ message: 'Fichiers joints non inclus : impossible de les préparer.' })
    } finally {
      isPreparing.value = false
    }
  }
  const title = `${plan.value.title} – itinéraire`
  const styles = [...document.querySelectorAll('style, link[rel="stylesheet"]')].map((node) => node.outerHTML).join('')
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
  document.body.appendChild(frame)
  const doc = frame.contentDocument!
  const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  doc.open()
  doc.write(
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>${styles}<style>` +
      `@page{margin:14mm}html,body{margin:0;background:rgb(var(--v-theme-pmWhite));height:auto;overflow:visible}` +
      `body{font-family:${getComputedStyle(document.body).fontFamily}}` +
      `.trip-preview{max-width:none!important;margin:0!important;padding:0!important;box-shadow:none!important;border-radius:0!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}` +
      ATTACHMENTS_PRINT_CSS +
      `</style></head><body>${sheetHtml}${attachments}</body></html>`
  )
  doc.close()
  const previousTitle = document.title
  document.title = title
  const cleanup = () => {
    document.title = previousTitle
    setTimeout(() => frame.remove(), 1000)
  }
  // Styles, avatars et pages des fichiers joints chargés avant d'imprimer.
  const run = async () => {
    await Promise.all([...doc.images].map((img) => img.decode().catch(() => undefined)))
    const win = frame.contentWindow!
    win.addEventListener('afterprint', cleanup, { once: true })
    win.focus()
    win.print()
  }
  if (doc.readyState === 'complete') setTimeout(() => void run(), 300)
  else frame.addEventListener('load', () => setTimeout(() => void run(), 100), { once: true })
}

const toDate = (iso: string) => parseDashDate(iso.split('-').reverse().join('/'))
const dayLabel = (iso: string) => {
  const label = toDate(iso)?.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) ?? iso
  return label.charAt(0).toUpperCase() + label.slice(1)
}
const nightsBetween = (a: string, b: string) => Math.round(((toDate(b)?.getTime() ?? 0) - (toDate(a)?.getTime() ?? 0)) / 86400000)

// Adresse ou billet (les notes sont affichées à part).
type IPreviewEntry = Exclude<IAgendaEntry, { kind: 'note' }>

interface IPreviewSlot {
  key: string
  label: string
  icon?: string
  entries: IAgendaEntry[]
}

// « 20:00 – 22:00 · 45 € / pers. »
const noteMeta = (note: ITripDayNote) =>
  [
    formatClockRange(note.startTime, note.endTime),
    note.amount ? `${note.amount} ${currencySymbol(note.currency)}${note.priceMode === 'per_person' ? ' / pers.' : ''}` : ''
  ]
    .filter(Boolean)
    .join(' · ')

const buildDay = (item: ITripItem, date: string) => {
  const entries = toAgendaEntries(
    item.places.filter((p) => p.dayDate === date),
    item.tickets.filter((t) => t.dayDate === date),
    item.dayNotes.filter((n) => n.dayDate === date)
  )
  const slotOf = (e: IAgendaEntry) => (e.kind === 'place' ? e.place.timeOfDay : e.kind === 'note' ? e.note.timeOfDay : e.ticket.timeOfDay)
  const slots: IPreviewSlot[] = TIME_OF_DAY_OPTIONS.map((o) => ({
    key: o.value,
    label: o.label,
    icon: o.icon,
    entries: entries.filter((e) => slotOf(e) === o.value)
  }))
  slots.push({ key: 'unset', label: 'Dans la journée', entries: entries.filter((e) => !slotOf(e)) })
  const filled = slots.filter((s) => s.entries.length)
  const stay = item.stays.find((s: ITripStay) => s.checkInDate <= date && date < s.checkOutDate)
  const total = stay ? Math.max(1, nightsBetween(stay.checkInDate, stay.checkOutDate)) : 0
  const index = stay ? nightsBetween(stay.checkInDate, date) + 1 : 0
  return {
    date,
    label: dayLabel(date),
    slots: filled,
    isEmpty: !filled.length && !stay,
    stay: stay ? { stay, isFirst: index === 1, label: total === 1 ? '1 nuit' : index === 1 ? `${total} nuits` : `nuit ${index}/${total}` } : null
  }
}

const sections = computed(() => {
  if (!plan.value) return []
  let stageIndex = 0
  return [...plan.value.items]
    .sort((a, b) => a.position - b.position)
    .map((item) => {
      if (item.type === 'transfer') {
        const ticket = item.tickets[0]
        return ticket ? { kind: 'transfer' as const, key: `t-${item.id}`, entry: toAgendaEntries([], [ticket])[0]! } : null
      }
      if (item.type === 'note') return item.noteText ? { kind: 'note' as const, key: `n-${item.id}`, text: item.noteText } : null
      stageIndex += 1
      const days = getDaysBetween(item.startDate, item.endDate)
      return {
        kind: 'stage' as const,
        key: `s-${item.id}`,
        index: stageIndex,
        title: item.title || `Étape ${stageIndex}`,
        dates: item.startDate ? formatTripDates(item.startDate, item.endDate) : '',
        days: days.map((date) => buildDay(item, date)),
        // Pas de jour (ou jour hors de l'étape) : « Autres idées ».
        unscheduled: toAgendaEntries(
          item.places.filter((p) => !p.dayDate || !days.includes(p.dayDate)),
          item.tickets.filter((t) => !t.dayDate || !days.includes(t.dayDate))
        )
      }
    })
    .filter((s): s is NonNullable<typeof s> => s !== null)
})
</script>

<style scoped>
/* Barre collée en haut au défilement (comme celle du voyage). */
.trip-preview-toolbar {
  position: sticky;
  top: 0;
  z-index: 6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  max-width: 820px;
  margin: 0 auto 16px;
  padding: 10px 12px;
  border-radius: 0 0 var(--pm-radius-lg) var(--pm-radius-lg);
  background: rgba(var(--v-theme-surface), var(--pm-alpha-90));
  backdrop-filter: blur(12px);
  border: 1px solid rgba(var(--v-border-color), 0.1);
  border-top: none;
  box-shadow: var(--pm-shadow-strong);
}

@media (max-width: 600px) {
  .trip-preview-toolbar__back {
    display: none;
  }
}

/* Feuille : toujours claire (lisible à l'écran comme sur le PDF). */
.trip-preview-mode {
  display: flex;
  width: fit-content;
  gap: 4px;
  margin: 0 auto 16px;
  padding: 4px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.trip-preview-mode__btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 18px;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-size: var(--pm-text-md);
  font-weight: 700;
  cursor: pointer;
}

.trip-preview-mode__btn--active {
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-shadow-sm);
}

.trip-preview-calendar {
  max-width: 1160px;
  margin: 0 auto;
}

.trip-preview {
  max-width: 820px;
  margin: 0 auto;
  padding: 40px 48px;
  border-radius: var(--pm-radius-sm);
  background: rgb(var(--v-theme-pmWhite));
  color: rgb(var(--v-theme-pmInk));
  box-shadow: var(--pm-shadow-md);
  font-size: var(--pm-text-md);
  line-height: 1.45;
}

.tp-header {
  padding-bottom: 16px;
  margin-bottom: 20px;
  border-bottom: 2px solid rgb(var(--v-theme-pmGreen));
}

.tp-title {
  margin: 0;
  font-size: var(--pm-text-3xl);
  font-weight: 800;
}

.tp-subtitle {
  margin: 2px 0 6px;
  font-size: var(--pm-text-lg);
  color: rgb(var(--v-theme-pmSlate));
}

.tp-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 2px 0 0;
  color: rgb(var(--v-theme-pmSlate));
}

.tp-stage {
  margin-bottom: 24px;
}

.tp-stage__title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0 0 10px;
  font-size: var(--pm-text-xl);
  font-weight: 800;
  break-after: avoid;
}

.tp-stage__index {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: rgb(var(--v-theme-pmGreen));
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-md);
}

.tp-stage__dates {
  font-size: var(--pm-text-md);
  font-weight: 600;
  color: rgb(var(--v-theme-pmSlate));
}

.tp-day {
  margin: 0 0 14px 12px;
  padding-left: 14px;
  border-left: 2px solid rgb(var(--v-theme-pmMist));
}

.tp-day__title {
  margin: 0 0 6px;
  font-size: var(--pm-text-lg);
  font-weight: 800;
  break-after: avoid;
}

.tp-slot {
  display: grid;
  grid-template-columns: 120px 1fr;
  gap: 8px;
  padding: 4px 0;
  break-inside: avoid;
}

.tp-slot__label {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  padding-top: 2px;
  font-size: var(--pm-text-xs);
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: rgb(var(--v-theme-pmSlate));
}

.tp-slot__content {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.tp-day-note {
  margin: 0;
  padding: 4px 8px;
  border-radius: var(--pm-radius-sm);
  background: rgb(var(--v-theme-pmCream));
  white-space: pre-line;
}

.tp-stay {
  display: flex;
  gap: 8px;
  margin-top: 6px;
  padding: 6px 10px;
  border-radius: var(--pm-radius-sm);
  background: rgb(var(--v-theme-pmPaper));
  break-inside: avoid;
}

.tp-transfer {
  margin: 0 0 24px;
  padding: 10px 14px;
  border-radius: var(--pm-radius-md);
  border: 1px dashed rgb(var(--v-theme-pmSilver));
  break-inside: avoid;
}

.tp-transfer__label {
  display: block;
  margin-bottom: 4px;
  font-size: var(--pm-text-2xs);
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-pmGreen));
}

.tp-note-item {
  display: flex;
  gap: 8px;
  margin: 0 0 20px;
  white-space: pre-line;
}

.tp-note-item p {
  margin: 0;
}

.tp-empty {
  margin: 0;
  font-style: italic;
  color: rgb(var(--v-theme-pmGray));
}

.tp-muted {
  color: rgb(var(--v-theme-pmSlate));
}

.tp-small {
  margin: 2px 0 0;
  font-size: var(--pm-text-xs);
  color: rgb(var(--v-theme-pmSlate));
}

.tp-pre {
  white-space: pre-line;
}

.tp-link {
  word-break: break-all;
}

.tp-budget {
  margin-top: 28px;
  padding-top: 16px;
  border-top: 1px solid rgb(var(--v-theme-pmMist));
  break-inside: avoid;
}

.tp-budget__total {
  margin: 0 0 6px;
}

.tp-budget__line {
  display: flex;
  justify-content: space-between;
  max-width: 320px;
  margin: 0;
  color: rgb(var(--v-theme-pmSlate));
}

@media (max-width: 600px) {
  .trip-preview {
    padding: 20px 16px;
  }

  .tp-slot {
    grid-template-columns: 1fr;
    gap: 2px;
  }
}
</style>

