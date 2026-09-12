<template>
  <div class="trip-place-row">
    <v-icon v-if="canEdit && !isEditing" :icon="mdiDrag" size="18" class="trip-place-drag-handle" />
    <v-icon :icon="typeConfig.icon" size="18" :color="typeConfig.vuetifyColor" />
    <div class="trip-place-row__body">
      <div class="d-flex align-center flex-wrap ga-1 trip-place-row__title-row" @click="emit('focus', place.latitude, place.longitude, place.dayDate)">
        <BaseTypography :text="place.title" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
        <v-chip
          v-for="type in place.typeOfAdress"
          :key="type"
          size="x-small"
          variant="tonal"
          :color="getAdresseTypeConfig(type as IAdresseType).vuetifyColor"
          :prepend-icon="getAdresseTypeConfig(type as IAdresseType).icon"
        >
          {{ type }}
        </v-chip>
      </div>

      <!-- Lecture seule tant que le crayon n'a pas été cliqué — la mise à jour ne part que sur
           "Valider" (cf. TripBlockCard.vue/TripNoteCard.vue, même logique partout sur cette page). -->
      <template v-if="!isEditing">
        <BaseTypography
          v-if="place.noteText"
          :text="place.noteText"
          :variant="ITypographyVariant.caption"
          class="text-medium-emphasis mt-1 trip-place-row__note-readonly"
        />
        <BaseTypography
          v-if="place.amount"
          :text="`Budget : ${place.amount} ${place.currency} — payé par ${payerSummary}`"
          :variant="ITypographyVariant.caption"
          class="text-medium-emphasis mt-1"
        />
      </template>

      <template v-else>
        <!-- Permet de déplacer l'adresse d'un moment à un autre (ex: matin -> après-midi) sans
             passer par un glisser-déposer entre créneaux (pas pris en charge, cf. TripDayCard.vue —
             chaque créneau ne réordonne qu'en son sein). -->
        <v-select
          v-if="place.timeOfDay"
          v-model="draftTimeOfDay"
          :items="TIME_OF_DAY_OPTIONS"
          item-title="label"
          item-value="value"
          label="Moment"
          density="compact"
          hide-details
          class="mt-1 mb-2"
          style="max-width: 160px"
        />
        <BaseInputTextarea
          v-model="draftNoteText"
          label="Note personnalisée"
          placeholder="Note personnalisée pour ce lieu"
          persistent-placeholder
          :max-length="NOTE_MAX_LENGTH"
          :max-lines="NOTE_MAX_LINES"
          class="mt-1"
        />
        <div class="d-flex align-center ga-2 mt-2 flex-wrap">
          <BaseInputTextFields
            v-model.number="draftAmount"
            type="number"
            min="0"
            label="Budget"
            density="compact"
            hide-details
            style="max-width: 110px"
          />
          <v-select v-model="draftCurrency" :items="TRIP_CURRENCY_OPTIONS" density="compact" hide-details style="max-width: 90px" />
          <v-select
            v-model="draftPayerIds"
            :items="participants"
            item-title="displayName"
            item-value="id"
            multiple
            density="compact"
            hide-details
            placeholder="Tout le monde paie"
            style="max-width: 220px"
          />
        </div>
        <div class="d-flex ga-2 mt-2">
          <BaseBtnPrimary text="Annuler" variant="outlined" size="small" @click="onCancel" />
          <BaseBtnPrimary text="Valider" size="small" @click="onValidate" />
        </div>
      </template>
    </div>
    <!-- Fiche détail de l'adresse liée (panneau AdresseCardSidebar.vue, cf. TripPlanDetailPage.vue)
         — uniquement si ce lieu référence une vraie adresse : un lieu ajouté via la recherche libre
         (geocode.ts) n'a pas de fiche à afficher. -->
    <v-btn v-if="place.addressId && !isEditing" :icon="mdiHelpCircleOutline" size="x-small" variant="text" @click="emit('detail', place.addressId)" />
    <template v-if="canEdit && !isEditing">
      <v-btn :icon="mdiPencil" size="x-small" variant="text" @click="onStartEdit" />
      <v-btn :icon="mdiClose" size="x-small" variant="text" @click="emit('remove')" />
    </template>
  </div>
</template>

<script setup lang="ts">
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import type { IAdresseType } from '@/views/adressesPage/interfaces/IAdresseType'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { TIME_OF_DAY_OPTIONS } from '@/views/tripPlansPage/tripTimeOfDay'
import { TRIP_CURRENCY_OPTIONS, type ITripParticipant, type ITripPlace, type ITripTimeOfDay } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { mdiClose, mdiDrag, mdiHelpCircleOutline, mdiPencil } from '@mdi/js'
import { computed, ref, watch } from 'vue'

// Assez pour une vraie note (pas juste un mot), sans jamais déborder de 3 lignes affichées dans
// une card étroite — cohérent avec le gabarit déjà utilisé pour les commentaires (500/6 lignes,
// zone bien plus large) mais réduit ici à la taille réelle de cette card.
const NOTE_MAX_LENGTH = 150
const NOTE_MAX_LINES = 3

const props = defineProps<{ place: ITripPlace; participants: ITripParticipant[]; canEdit: boolean }>()
const emit = defineEmits<{
  update: [data: { noteText?: string; amount?: number | null; currency?: string; payerParticipantIds?: number[]; timeOfDay?: ITripTimeOfDay }]
  remove: []
  focus: [lat: number, lng: number, dayDate?: string]
  detail: [addressId: number]
}>()

const isEditing = ref(false)
const draftNoteText = ref(props.place.noteText ?? '')
const draftAmount = ref<number | null>(props.place.amount ?? null)
const draftCurrency = ref(props.place.currency)
const draftPayerIds = ref<number[]>(props.place.payerParticipantIds ?? [])
const draftTimeOfDay = ref<ITripTimeOfDay | undefined>(props.place.timeOfDay)

const typeConfig = computed(() => getAdresseTypeConfig(props.place.typeOfAdress[0] as IAdresseType | undefined))

// Ne resynchronise les brouillons que si on n'est PAS en train d'éditer, pour ne jamais écraser
// une saisie en cours si le plan est rechargé entre-temps (une autre mutation ailleurs sur la page).
watch(
  () => props.place,
  (p) => {
    if (isEditing.value) return
    draftNoteText.value = p.noteText ?? ''
    draftAmount.value = p.amount ?? null
    draftCurrency.value = p.currency
    draftPayerIds.value = p.payerParticipantIds ?? []
    draftTimeOfDay.value = p.timeOfDay
  }
)

const payerSummary = computed(() => {
  if (!props.place.payerParticipantIds?.length) return 'tout le monde'
  const names = props.participants.filter((p) => props.place.payerParticipantIds?.includes(p.id)).map((p) => p.displayName)
  return names.join(', ')
})

const onStartEdit = () => {
  draftNoteText.value = props.place.noteText ?? ''
  draftAmount.value = props.place.amount ?? null
  draftCurrency.value = props.place.currency
  draftPayerIds.value = props.place.payerParticipantIds ?? []
  draftTimeOfDay.value = props.place.timeOfDay
  isEditing.value = true
}

const onCancel = () => {
  isEditing.value = false
}

const onValidate = () => {
  emit('update', {
    noteText: draftNoteText.value,
    amount: draftAmount.value !== null ? Math.max(0, draftAmount.value) : null,
    currency: draftCurrency.value,
    payerParticipantIds: draftPayerIds.value,
    timeOfDay: draftTimeOfDay.value
  })
  isEditing.value = false
}
</script>

<style scoped>
.trip-place-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.03);
}

.trip-place-row__body {
  flex: 1 1 auto;
  min-width: 0;
}

.trip-place-drag-handle {
  cursor: grab;
  margin-top: 2px;
}

/* Clic sur le nom = zoomer dessus sur la carte (TripPlanMap.vue), cf. TripPlanDetailPage.vue. */
.trip-place-row__title-row {
  cursor: pointer;
}

/* Filet de sécurité pour une note plus ancienne, enregistrée avant la limite de caractères
   ci-dessus (NOTE_MAX_LENGTH) : ne devrait normalement jamais se déclencher pour une note saisie
   depuis cette version, mais borne quand même l'affichage à 3 lignes au cas où. */
.trip-place-row__note-readonly {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
