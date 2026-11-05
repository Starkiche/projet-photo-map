<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: 520px; max-width: 95vw;">
    <template #dialog-text>
      <div class="stay-form">
        <!-- Hébergement d'une étape : nom (suggestions : le place sur la carte), arrivée et nombre de
             nuits (bornés par le voyage), horaires, prix (total par défaut), réservation, note. -->
        <div class="d-flex align-center justify-space-between mb-4">
          <BaseTypography :variant="ITypographyVariant.h3" :text="stay ? 'Modifier l\'hébergement' : 'Ajouter un hébergement'" class="font-weight-bold" />
          <v-btn :icon="mdiClose" variant="text" size="small" @click="close()" />
        </div>

        <BaseInputTextFields v-model="title" label="Hôtel, appartement, camping…" :prepend-inner-icon="mdiBedOutline" autofocus />
        <div v-if="isSearching" class="d-flex justify-center py-2">
          <v-progress-circular indeterminate color="primary" size="20" />
        </div>
        <div v-else-if="suggestions.length" class="stay-form__suggestions">
          <button v-for="result in suggestions" :key="`${result.latitude}-${result.longitude}`" type="button" class="stay-form__suggestion" @click="pick(result)">
            <v-icon :icon="mdiMapMarker" size="16" />
            <span class="stay-form__suggestion-text">
              <span class="stay-form__suggestion-title">{{ result.title }}</span>
              <span class="stay-form__suggestion-place">{{ result.locationName }}</span>
            </span>
          </button>
        </div>
        <p v-if="coords" class="stay-form__picked">
          <v-icon :icon="mdiCheckCircle" size="15" />
          Placé sur la carte
        </p>

        <div class="stay-form__grid mt-4">
          <BaseInputDate v-model:selected-dates="checkIn" :datepicker="{ min: bounds.min, max: bounds.max }" label="Arrivée" />
          <BaseInputTextFields v-model.number="nights" type="number" min="1" max="60" label="Nombre de nuits" />
          <TripTimeSelect v-model="checkInTime" label="Heure d'arrivée" />
          <TripTimeSelect v-model="checkOutTime" label="Heure de départ" />
        </div>
        <p v-if="checkOutLabel" class="stay-form__hint">{{ checkOutLabel }}</p>

        <div class="price-mode mt-4">
          <button type="button" class="price-mode__btn" :class="{ 'price-mode__btn--active': priceMode === 'total' }" @click="priceMode = 'total'">Total</button>
          <button type="button" class="price-mode__btn" :class="{ 'price-mode__btn--active': priceMode === 'per_person' }" @click="priceMode = 'per_person'">
            Par personne
          </button>
        </div>
        <div class="d-flex align-center ga-2 mt-2">
          <BaseInputTextFields
            v-model.number="amount"
            type="number"
            min="0"
            :label="priceMode === 'total' ? 'Prix total du séjour' : 'Prix par personne'"
            density="compact"
            hide-details
            style="max-width: 200px"
          />
          <v-select v-model="currency" :items="TRIP_CURRENCY_OPTIONS" density="compact" hide-details style="max-width: 90px" />
        </div>
        <p class="stay-form__hint">
          {{ priceMode === 'total' ? 'Partagé entre ceux qui dorment là (tout le monde si personne).' : 'Chaque personne qui dort là paie ce prix.' }}
        </p>

        <BaseInputTextFields v-model="link" label="Lien de la réservation (Airbnb, Booking…)" :prepend-inner-icon="mdiLinkVariant" class="mt-4" />
        <BaseInputTextarea
          v-model="noteText"
          label="Note"
          placeholder="Code de la boîte à clés, parking, petit-déjeuner…"
          persistent-placeholder
          :max-length="300"
          :max-lines="4"
          class="mt-3"
        />

        <BaseTypography v-if="error" :text="error" :variant="ITypographyVariant.caption" class="text-red mt-1" />

        <div class="d-flex justify-end ga-3 mt-4">
          <BaseBtnPrimary variant="outlined" text="Annuler" @click="close()" />
          <BaseBtnPrimary :text="stay ? 'Enregistrer' : 'Ajouter'" :loading="isSaving" @click="confirm()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import TripTimeSelect from './TripTimeSelect.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseInputDate from '@/components/ui-kit/customs/base-input-date/BaseInputDate.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useSearchPlaces } from '@/composables/adresses/useSearchPlaces'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { GeocodeResult } from '@/services/geocodeService'
import useModalStore from '@/stores/modalStore'
import { TRIP_CURRENCY_OPTIONS, type ITripPriceMode, type ITripStay, type ITripStayInput } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { dateToISO, parseDashDate, tripStageDateBounds } from '@/views/tripPlansPage/tripDays'
import { mdiBedOutline, mdiCheckCircle, mdiClose, mdiLinkVariant, mdiMapMarker } from '@mdi/js'
import { computed, ref, watch } from 'vue'

const props = defineProps<{
  stay?: ITripStay
  // Nuit d'où l'on ajoute (ISO) : arrivée proposée.
  nightDate: string
  planStartDate?: string
  planEndDate?: string
  onSave: (data: ITripStayInput) => Promise<boolean | unknown>
}>()

const { close } = useModalStore()
const { search, isLoading: isSearching } = useSearchPlaces()

const isoToDate = (iso?: string) => (iso ? parseDashDate(iso.split('-').reverse().join('/')) : undefined)
const daysBetween = (a?: string, b?: string) => {
  const start = isoToDate(a)
  const end = isoToDate(b)
  return start && end ? Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000)) : 1
}

const title = ref(props.stay?.title ?? '')
const coords = ref<{ latitude: number; longitude: number } | null>(
  props.stay?.latitude && props.stay?.longitude ? { latitude: props.stay.latitude, longitude: props.stay.longitude } : null
)
const checkIn = ref<Date[]>([isoToDate(props.stay?.checkInDate ?? props.nightDate)].filter((d): d is Date => !!d))
const nights = ref<number>(props.stay ? daysBetween(props.stay.checkInDate, props.stay.checkOutDate) : 1)
const checkInTime = ref(props.stay?.checkInTime ?? '')
const checkOutTime = ref(props.stay?.checkOutTime ?? '')
// Un hébergement se partage le plus souvent : « total » par défaut.
const priceMode = ref<ITripPriceMode>(props.stay?.amount ? props.stay.priceMode : 'total')
const amount = ref<number | null>(props.stay?.amount ?? null)
const currency = ref(props.stay?.currency ?? 'EUR')
const link = ref(props.stay?.link ?? '')
const noteText = ref(props.stay?.noteText ?? '')
const isSaving = ref(false)
const error = ref('')

const bounds = computed(() => tripStageDateBounds(props.planStartDate, props.planEndDate))

const checkOutDate = computed(() => {
  const start = checkIn.value[0]
  const count = Math.max(1, Math.round(Number(nights.value) || 1))
  if (!start) return undefined
  const end = new Date(start)
  end.setDate(end.getDate() + count)
  return end
})
const checkOutLabel = computed(() =>
  checkOutDate.value ? `Départ le ${checkOutDate.value.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}` : ''
)

// ─── Suggestions (place l'hébergement sur la carte) ─────
const suggestions = ref<GeocodeResult[]>([])
let debounce: ReturnType<typeof setTimeout> | undefined
let picking = false
watch(title, (value) => {
  if (picking) {
    picking = false
    return
  }
  coords.value = null
  if (debounce) clearTimeout(debounce)
  const query = value.trim()
  if (query.length < 3) {
    suggestions.value = []
    return
  }
  debounce = setTimeout(async () => {
    suggestions.value = (await search(query)).slice(0, 5)
  }, 400)
})
const pick = (result: GeocodeResult) => {
  picking = true
  title.value = result.title
  coords.value = { latitude: result.latitude, longitude: result.longitude }
  suggestions.value = []
}

const confirm = async () => {
  const name = title.value.trim()
  const start = checkIn.value[0]
  if (!name || !start || !checkOutDate.value) {
    error.value = "Indiquez le nom de l'hébergement et la date d'arrivée"
    return
  }
  if (bounds.value.min && start < bounds.value.min) {
    error.value = "L'arrivée ne peut pas être avant le départ du voyage"
    return
  }
  // Dernier départ possible : le jour du retour.
  if (props.planEndDate && checkOutDate.value > bounds.value.max) {
    error.value = 'Les nuits dépassent la fin du voyage'
    return
  }
  error.value = ''
  isSaving.value = true
  try {
    const ok = await props.onSave({
      title: name,
      // Champs vidés envoyés à null (sinon le serveur garde l'ancienne valeur).
      latitude: coords.value?.latitude ?? null,
      longitude: coords.value?.longitude ?? null,
      checkInDate: dateToISO(start),
      checkOutDate: dateToISO(checkOutDate.value),
      checkInTime: checkInTime.value || null,
      checkOutTime: checkOutTime.value || null,
      link: link.value.trim() || null,
      noteText: noteText.value.trim() || null,
      amount: amount.value === null || (amount.value as unknown) === '' ? null : Math.max(0, Number(amount.value)),
      currency: currency.value,
      priceMode: priceMode.value
    })
    if (ok !== false) close()
  } finally {
    isSaving.value = false
  }
}
</script>

<style scoped>
.stay-form {
  padding: 24px;
}

.stay-form__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.stay-form__hint {
  margin: 6px 2px 0;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.stay-form__picked {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 4px 0 0;
  font-size: var(--pm-text-sm);
  color: rgb(var(--v-theme-success));
}

.stay-form__suggestions {
  display: flex;
  flex-direction: column;
  margin-top: 6px;
  overflow: hidden;
  border-radius: var(--pm-radius-md);
  border: 1px solid rgba(var(--v-border-color), 0.15);
}

.stay-form__suggestion {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border: none;
  background: none;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.stay-form__suggestion + .stay-form__suggestion {
  border-top: 1px solid rgba(var(--v-border-color), 0.1);
}

.stay-form__suggestion:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.stay-form__suggestion-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.stay-form__suggestion-title {
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.stay-form__suggestion-place {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.price-mode {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.price-mode__btn {
  padding: 4px 12px;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-size: var(--pm-text-xs);
  font-weight: 700;
  cursor: pointer;
}

.price-mode__btn--active {
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-shadow-sm);
}

@media (max-width: 520px) {
  .stay-form__grid {
    grid-template-columns: 1fr;
  }
}
</style>
