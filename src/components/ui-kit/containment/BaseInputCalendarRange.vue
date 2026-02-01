<template>
  <v-menu v-model="isMenuOpen" :close-on-content-click="false">
    <template v-slot:activator="{ props }">
      <v-text-field
        :label="label"
        v-model="formattedDate"
        readonly
        v-bind="props"
        variant="outlined"
        hide-details
        :append-inner-icon="mdiCalendar"
      >
      </v-text-field>
    </template>
    <v-date-picker class="date-picker-range" v-model="selectedDates" color="primary" hide-actions multiple="range">
      <template v-slot:title>Choisissez un intervalle de deux dates</template>
    </v-date-picker>
  </v-menu>
</template>

<script lang="ts" setup>
import { mdiCalendar } from '@mdi/js'
import { computed, onMounted, ref, toRefs, watch } from 'vue'

interface IProps {
  label: string
  startDate: Date | null
  endDate: Date | null
}

const props = defineProps<IProps>()
const { label, startDate, endDate } = toRefs(props)

const emit = defineEmits(['update:startDate', 'update:endDate'])

const isMenuOpen = ref(false)
const selectedDates = ref<Date[]>([])

const formattedDate = computed(() => {
  if (selectedDates.value.length === 0) {
    return ''
  }
  if (selectedDates.value.length === 1) {
    return selectedDates.value[0]?.toLocaleDateString('fr')
  } else {
    const startDate = selectedDates.value[0]
    const endDate = selectedDates.value[selectedDates.value.length - 1]
    return `Du ${startDate?.toLocaleDateString('fr')} au ${endDate?.toLocaleDateString('fr')}`
  }
})

const formatDate = (date: Date) => {
  return new Intl.DateTimeFormat('fr').format(date)
}

watch(selectedDates, (newDates) => {
  if (!newDates || newDates.length === 0 || !newDates[0] || !(newDates[0] instanceof Date)) {
    emit('update:startDate', null)
    emit('update:endDate', null)
    return
  }
  emit('update:startDate', formatDate(newDates[0]) || null)

  const index = newDates.length - 1
  if (!newDates[index] || !(newDates[index] instanceof Date)) {
    emit('update:endDate', null)
    return
  }
  emit('update:endDate', formatDate(newDates[index]) || null)
})

onMounted(() => {
  if (startDate.value) {
    selectedDates.value[0] = new Date(startDate.value)
  }
  if (endDate.value) {
    selectedDates.value[1] = new Date(endDate.value)
  }
})
</script>
