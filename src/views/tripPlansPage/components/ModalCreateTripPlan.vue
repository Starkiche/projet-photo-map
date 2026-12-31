<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: 480px; max-width: 95vw;">
    <!-- Création d'un voyage (nom, date de départ, date de retour facultative ; les lieux s'ajoutent
         ensuite sur la page du voyage) — ou modification de ces informations (`plan` fourni). -->
    <template #dialog-text>
      <div class="trip-form">
        <div class="d-flex align-center justify-space-between mb-1">
          <BaseTypography :variant="ITypographyVariant.h3" :text="isEdit ? 'Modifier le voyage' : 'Planifier un voyage'" class="font-weight-bold" />
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="close()" />
        </div>
        <p v-if="!isEdit" class="trip-form__hint">
          <v-icon :icon="mdiInformationOutline" size="16" />
          Vous pourrez modifier ces informations plus tard, et ajouter les lieux du voyage ensuite.
        </p>

        <BaseInputTextFields
          v-model="title"
          label="Nom du voyage"
          placeholder="Ex : Road trip en Italie"
          :prepend-inner-icon="mdiBagSuitcaseOutline"
          autofocus
          class="mb-4"
        />

        <div class="trip-form__dates">
          <BaseInputDate v-model:selected-dates="startDates" :datepicker="{ max: maxDate }" label="Date de départ" />
          <BaseInputDate
            :key="returnPickerKey"
            v-model:selected-dates="endDates"
            :datepicker="{ max: maxDate, min: startDates[0] }"
            label="Date de retour (facultative)"
          />
        </div>

        <BaseTypography v-if="error" :text="error" :variant="ITypographyVariant.caption" text-color="error" class="mt-2" />

        <div class="d-flex justify-end ga-3 mt-6">
          <PmBtn variant="outline" text="Annuler" @click="close()" />
          <PmBtn :text="isEdit ? 'Enregistrer' : 'Créer le voyage'" :loading="isSaving" @click="confirm()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseInputDate from '@/components/ui-kit/customs/base-input-date/BaseInputDate.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useTripPlansList } from '@/composables/tripPlans/useTripPlansList'
import { dateFormat } from '@/helpers/Date.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import { parseDashDate } from '@/views/tripPlansPage/tripDays'
import { mdiBagSuitcaseOutline, mdiClose, mdiInformationOutline } from '@mdi/js'
import { computed, ref, watch } from 'vue'

const props = defineProps<{
  // Modification d'un voyage existant : valeurs actuelles, et enregistrement par l'appelant.
  plan?: { title: string; startDate?: string; endDate?: string }
  onSave?: (data: { title: string; startDate: string | null; endDate: string | null }) => Promise<void> | void
}>()

const { close } = useModalStore()
const { create } = useTripPlansList()

const isEdit = computed(() => !!props.plan)
const toDates = (value?: string) => {
  const date = parseDashDate(value)
  return date ? [date] : []
}
const title = ref(props.plan?.title ?? '')
const startDates = ref<Date[]>(toDates(props.plan?.startDate))
const endDates = ref<Date[]>(toDates(props.plan?.endDate))
const isSaving = ref(false)
const error = ref('')

// Dates FUTURES autorisées (à l'inverse d'un album, déjà vécu) : un voyage se prépare à l'avance.
const maxDate = new Date(new Date().setFullYear(new Date().getFullYear() + 3))
// Le calendrier du retour ne lit sa date minimale qu'à son montage : remonté quand le départ change.
const returnPickerKey = ref(0)
watch(startDates, () => {
  returnPickerKey.value++
  const [start] = startDates.value
  const [end] = endDates.value
  if (start && end && end < start) endDates.value = []
})

const confirm = async () => {
  const name = title.value.trim()
  if (!name) {
    error.value = 'Donnez un nom à votre voyage'
    return
  }
  const [start] = startDates.value
  const [end] = endDates.value
  if (start && end && end < start) {
    error.value = 'La date de retour doit suivre la date de départ'
    return
  }
  error.value = ''
  isSaving.value = true
  try {
    const data = { title: name, startDate: start ? dateFormat(start) : null, endDate: end ? dateFormat(end) : null }
    if (props.onSave) {
      await props.onSave(data)
      close()
      return
    }
    const result = await create({ title: data.title, startDate: data.startDate ?? undefined, endDate: data.endDate ?? undefined })
    if (result) {
      close()
      router.push({ name: RouteName.TRIP_PLAN_DETAIL, params: { id: result.slug ?? result.id } })
    }
  } finally {
    isSaving.value = false
  }
}
</script>

<style scoped>
.trip-form {
  padding: 24px;
}

.trip-form__hint {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0 0 18px;
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.trip-form__hint .v-icon {
  margin-top: 2px;
  color: rgb(var(--v-theme-primaryText));
}

.trip-form__dates {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

@media (max-width: 520px) {
  .trip-form__dates {
    grid-template-columns: 1fr;
  }
}
</style>
