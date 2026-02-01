<template>
  <v-col cols="12" md="8" class="pa-0 text-grey800">
    <v-slot name="label">
      <BaseTypography :text="label" :variant="ITypographyVariant.body2" />
    </v-slot>
  </v-col>
  <v-col cols="12" md="8" class="pa-0 text-md-right">
    <v-slider
      v-model="duration"
      :min
      :max
      step="1"
      thumb-color="red500"
      thumb-size="24"
      track-size="6"
      track-fill-color="red500"
      track-color="grey600"
      :disabled="isDisabled"
    >
      <template #append>
        <BaseInputNumber
          v-model="duration"
          control-variant="hidden"
          :min
          :max
          density="compact"
          hide-details
          single-line
          :disabled="isDisabled"
          @change="handleChange()"
          @keypress="formatInteger"
        />
      </template>
    </v-slider>
  </v-col>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { toRefs } from 'vue'

interface IProps {
  label?: string
  integerOnly?: boolean
  min: number
  max: number
  isDisabled?: boolean
}

const props = withDefaults(defineProps<IProps>(), {
  label: '',
  integerOnly: false,
  isDisabled: false
})

const { label, min, max } = toRefs(props)

const duration = defineModel<number>({ required: true })

const formatInteger = (event: KeyboardEvent) => {
  if (!props.integerOnly) {
    return
  }
  if (event.key === '.' || event.key === ',' || event.key === '-') {
    event.preventDefault()
  }
}

const handleChange = () => {
  if (duration.value < min.value) {
    duration.value = min.value
  }

  if (duration.value > max.value) {
    duration.value = max.value
  }
}
</script>
