<template>
  <v-menu v-model="isOpen" :close-on-content-click="false" location="right">
    <template v-slot:activator="{ props }">
      <v-text-field
        class="pm-text-lg"
        v-model="inputDateText"
        v-bind="props"
        :ripple="false"
        :density="density"
        :disabled="disabled"
        :label="label"
        :append-inner-icon="mdiCalendar"
        :maxLength
        variant="outlined"
        hide-details="auto"
        @input="validUserInput($event)"
        @blur="(validUserInput($event), validInputTextFormat($event))"
        @click:clear="clearDate()"
        :rules="[errorMessage as string]"
        :error-messages="errorMessages"
        clearable
      />
    </template>
    <BaseDatePicker
      v-if="datepicker"
      v-model="pickerDates"
      v-model:menu="isOpen"
      :title="datepicker.title"
      :multiple="datepicker.multiple"
      :min="datepicker.min"
      :max="datepicker.max"
      :isBirthdate="datepicker.isBirthdate"
      :initial="datepicker.initial"
    />
  </v-menu>
</template>

<script lang="ts" setup>
import { dateFormat, parseStrDate } from '@/helpers/Date.helper'
import type { IDensity } from '@/interfaces/Density'
import { mdiCalendar } from '@mdi/js'
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue'
import { type IDatePickerProps } from './components/BaseDatePicker.vue'
import { getMaxDate, getMinDate } from './composables/useDatePicker'

// Calendrier (lourd) chargé à la première ouverture du menu.
const BaseDatePicker = defineAsyncComponent(() => import('./components/BaseDatePicker.vue'))

interface IProps {
  label: string
  icon?: string
  density?: IDensity
  disabled?: boolean
  error?: boolean
  required?: boolean
  datepicker?: IDatePickerProps
  // Erreur posée par le formulaire parent (ex : dates requises), affichée sous le champ en rouge ;
  // prioritaire sur « Date invalide » (errorMessage), propre à la saisie.
  errorMessages?: string
}

const props = withDefaults(defineProps<IProps>(), {
  label: ''
})

interface IDateValidation {
  rules: boolean
  format: boolean
}

const DATEPICKER_MAX_DATE = props.datepicker?.max || new Date()
const DATEPICKER_MIN_DATE = props.datepicker?.min || null
const REG_MATCH_DATE = /^(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])\/\d{4}$/

const isOpen = ref<boolean>(false)
const inputDateText = ref<string>('')
const pickerDates = ref<Date[]>([])

const selectedDates = defineModel<Date[]>('selectedDates', { default: [] })
const validationDate = defineModel<unknown | undefined>('validationDate', { default: undefined })
const errorMessage = defineModel<string | undefined>('errorMessage', { default: undefined })

const isMultiple = computed((): boolean => {
  const multiple = props.datepicker?.multiple
  return multiple === true || multiple === 'range' || typeof multiple === 'number'
})

const invalidDateMessage = 'Date invalide'

const maxLength = computed((): number => {
  return isMultiple.value ? 27 : 10
})

const isSynchronizedDates = computed((): boolean => {
  return (
    (selectedDates.value[0] === pickerDates.value[0] &&
      selectedDates.value[1] === pickerDates.value[pickerDates.value.length - 1]) ||
    selectedDates.value === pickerDates.value
  )
})

const clearDate = (): void => {
  inputDateText.value = ''
  pickerDates.value = []
  selectedDates.value = []
  errorMessage.value = undefined
}

const resetSelectedAndPickerDates = () => {
  pickerDates.value = []
  selectedDates.value = []
}

const getAllDatesBetweenTwoDates = (startDate: Date, endDate: Date) => {
  const dates = [startDate]
  let currentDate = startDate

  const addDays = (currentDate: Date, day: number) => {
    const date = new Date(currentDate)
    date.setDate(date.getDate() + day)
    return date
  }

  while (currentDate < endDate) {
    currentDate = addDays(currentDate, 1)
    dates.push(currentDate)
  }

  return dates
}

const setInputDateText = () => {
  if (isMultiple.value) {
    const [start, end] = [selectedDates.value[0], selectedDates.value[1]]
    if (start && end) {
      const formatShort = (date: Date) => {
        const d = date.getDate().toString().padStart(2, '0')
        const m = (date.getMonth() + 1).toString().padStart(2, '0')
        const y = date.getFullYear().toString().slice(-2)
        return `${d}/${m}/${y}`
      }
      inputDateText.value = `${formatShort(start)} - ${formatShort(end)}`
    } else {
      inputDateText.value = ''
    }
  } else if (selectedDates.value.length === 1) {
    inputDateText.value = selectedDates.value[0]?.toLocaleDateString('fr') ?? ''
  } else {
    inputDateText.value = ''
  }
}

const isValidDate = (inputDate: string): IDateValidation => {
  const format = REG_MATCH_DATE.test(inputDate)

  if (!format) {
    return { rules: false, format: false }
  }

  let parsedDate: Date
  try {
    parsedDate = parseStrDate(inputDate)
  } catch {
    return { rules: false, format }
  }

  const normalizedDate = dateFormat(parsedDate)
  if (normalizedDate !== inputDate) {
    return { rules: false, format }
  }

  const timestamp = parsedDate.getTime()
  if (!timestamp || isNaN(timestamp)) {
    return { rules: false, format }
  }

  let rules = true

  if (DATEPICKER_MAX_DATE) {
    const maxDate = DATEPICKER_MAX_DATE.getTime()
    if (timestamp > maxDate) {
      rules = false
    }
  }

  if (DATEPICKER_MIN_DATE) {
    const minDate = DATEPICKER_MIN_DATE.getTime()
    if (timestamp < minDate) {
      rules = false
    }
  }

  if (props.datepicker?.isBirthdate) {
    const maxBirthDate = getMaxDate().getTime()
    if (timestamp > maxBirthDate) {
      rules = false
    }
  }

  if (props.datepicker?.isBirthdate) {
    const minBirthDate = getMinDate().getTime()
    if (timestamp < minBirthDate) {
      rules = false
    }
  }

  return { rules, format }
}

const formatInputDateTextToFR = (input: string, isValidInputDate: IDateValidation) => {
  if (!isValidInputDate.format) {
    const digits = input.replace(/\D/g, '').slice(0, 8)

    const parts = [
      digits.slice(0, 2), // jour
      digits.slice(2, 4), // mois
      digits.slice(4, 8) // année
    ]
    return parts.filter(Boolean).join('/')
  }
  return input
}

const validInputTextFormat = (event?: Event) => {
  // Format réellement produit par setInputDateText() en mode multiple : "DD/MM/YY - DD/MM/YY"
  // (année sur 2 chiffres, séparateur "-") — à ne pas confondre avec un ancien format "Du ... au ...".
  const REG_MATCH_PERIOD = /^\d{2}\/\d{2}\/\d{2} - \d{2}\/\d{2}\/\d{2}$/

  if (isMultiple.value && event?.type === 'blur') {
    if (!REG_MATCH_PERIOD.test(inputDateText.value)) {
      errorMessage.value = invalidDateMessage
    }
  }
}

const validUserInput = (event?: Event) => {
  const text = inputDateText.value

  if (!text) {
    resetSelectedAndPickerDates()
    errorMessage.value = undefined
    return
  }

  if (text.length < 10) {
    inputDateText.value = formatInputDateTextToFR(text, { format: false, rules: false }) ?? ''
    if (event?.type === 'blur') {
      errorMessage.value = invalidDateMessage
      resetSelectedAndPickerDates()
    }
    return
  }

  if (inputDateText.value.length === 10) {
    const validation = isValidDate(inputDateText.value)

    const fallbackDate = props.datepicker?.isBirthdate ? getMaxDate() : DATEPICKER_MAX_DATE

    const parsedDate =
      validation.format && validation.rules ? new Date(parseStrDate(inputDateText.value)) : fallbackDate

    selectedDates.value = isMultiple.value ? [parsedDate, parsedDate] : [parsedDate]
  }

  const isDeleting = (event as InputEvent | undefined)?.inputType === 'deleteContentBackward'

  if (inputDateText.value.length >= 9 && isDeleting) {
    setInputDateText()
  }
}

onMounted(() => {
  validUserInput()
  if (selectedDates.value.length > 0 && selectedDates.value[0] && selectedDates.value[1]) {
    pickerDates.value = getAllDatesBetweenTwoDates(selectedDates.value[0], selectedDates.value[1])
    setInputDateText()
  } else if (selectedDates.value.length > 0 && selectedDates.value[0]) {
    // Mode simple (une seule date, pas de plage) : le cas ci-dessus ne s'applique qu'en présence
    // d'une deuxième date — sans ce branchement, une valeur initiale unique (ex: date d'une photo
    // à l'édition) restait muette, le champ texte démarrant vide malgré selectedDates déjà rempli.
    pickerDates.value = [selectedDates.value[0]]
    setInputDateText()
  }
})

watch(
  () => selectedDates.value,
  () => {
    if (!isSynchronizedDates.value) {
      if (props.datepicker?.multiple === 'range' && selectedDates.value[0] && selectedDates.value[1]) {
        pickerDates.value = getAllDatesBetweenTwoDates(selectedDates.value[0], selectedDates.value[1])
      } else {
        pickerDates.value = selectedDates.value
      }
    }

    const { rules, format } =
      selectedDates.value && selectedDates.value[0]
        ? isValidDate(selectedDates.value[0]?.toLocaleDateString('fr'))
        : { rules: false, format: false }

    if ((rules && format) || selectedDates.value.length === 0) {
      setInputDateText()
      errorMessage.value = undefined
    }
  }
)

watch(
  () => pickerDates.value,
  () => {
    if (!isSynchronizedDates.value) {
      const [start, end] = [pickerDates.value[0], pickerDates.value[pickerDates.value.length - 1]]
      if (isMultiple.value) {
        selectedDates.value = [start, end].filter((d): d is Date => d instanceof Date)
      } else {
        selectedDates.value = pickerDates.value
      }
      const { rules, format } = isValidDate(pickerDates.value[0]?.toLocaleDateString('fr') ?? '')
      if (rules && format) {
        setInputDateText()
        errorMessage.value = undefined
      }

      // Ferme le calendrier une fois la sélection complète, plutôt que de compter uniquement sur
      // le clic en dehors du menu : en mode range, on attend un début ET une fin distincts (le
      // premier clic pose les deux au même jour) ; en mode simple, une seule date suffit. Ne
      // s'applique pas à `multiple: true`/nombre (sélection libre de plusieurs dates), où rester
      // ouvert est le comportement voulu.
      if (props.datepicker?.multiple === 'range') {
        if (start instanceof Date && end instanceof Date && start.getTime() !== end.getTime()) {
          isOpen.value = false
        }
      } else if (!isMultiple.value && start instanceof Date) {
        isOpen.value = false
      }
    }
  }
)

watch(
  () => inputDateText.value,
  () => {
    validationDate.value = inputDateText.value
  }
)
</script>
