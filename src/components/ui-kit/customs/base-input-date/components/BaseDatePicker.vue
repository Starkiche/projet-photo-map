<template>
  <v-date-picker
    v-model="pickerDates"
    class="date-picker-range"
    color="primary"
    first-day-of-week="1"
    :multiple="multiple"
    :min="isBirthdate ? getMinDate() : min"
    :max="isBirthdate ? getMaxDate() : max"
    :month="getMonth(isBirthdate)"
    :year="getYear(isBirthdate)"
  >
    <template #title>
      {{ title ?? getTitle(multiple) }}
    </template>
  </v-date-picker>
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import { getMaxDate, getMinDate } from '../composables/useDatePicker'

export interface IDatePickerProps {
  title?: string
  multiple?: number | boolean | string | 'range'
  min?: Date
  max?: Date
  isBirthdate?: boolean
  initial?: {
    month?: number
    year?: number
  }
}

const props = withDefaults(defineProps<IDatePickerProps>(), {
  multiple: false,
  isBirthdate: false
})

const pickerDates = defineModel<Date[]>({
  default: [],
  set: (value: Date[] | Date) => (value instanceof Date ? [value] : value)
})

const isPickerDate = computed(() => {
  return pickerDates.value.length > 0 && pickerDates.value[0] instanceof Date
})

const getTitle = (multiple: IDatePickerProps['multiple']) => {
  if (multiple === 'range') {
    return 'Sélectionner un intervalle de dates'
  } else {
    return 'Sélectionner une date'
  }
}

const getMonth = (isBirthdate: boolean): number | undefined => {
  if (pickerDates.value.length > 0 && isPickerDate.value) {
    return pickerDates.value[0]?.getMonth()
  }

  if (props.initial?.month !== undefined) {
    return props.initial.month
  }

  if (isBirthdate) {
    const date = new Date()
    return date.getMonth()
  }
  return
}

const getYear = (isBirthdate: boolean): number | undefined => {
  if (pickerDates.value.length > 0 && isPickerDate.value) {
    return pickerDates.value[0]?.getFullYear()
  }

  // (Renvoyait le mois au lieu de l'année.)
  if (props.initial?.year !== undefined) {
    return props.initial.year
  }

  if (isBirthdate) {
    const date = new Date()
    return date.getFullYear() - 30
  }
  return
}
</script>
