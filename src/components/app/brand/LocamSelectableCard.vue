<template>
  <v-card
    class="bg-white d-flex flex-column rounded border-thin border-lightBorder w-100 h-100"
    v-model="model"
    @click="handleClick"
    link
    :disabled="isDisabled"
  >
    <template #title>
      <v-row>
        <v-col cols="8" md="10" lg="11">
          <BaseTypography :variant="ITypographyVariant.body2" :text="title" class="font-weight-bold" />
        </v-col>
        <v-col cols="4" md="2" lg="1" class="d-flex justify-end pl-0">
          <BaseInputCheckboxes hide-details :name="name" v-model="isSelected" />
        </v-col>
      </v-row>
    </template>
    <template #text>
      <BaseTypography v-if="text" :variant="ITypographyVariant.body2" :text="text" class="font-weight-regular" />
    </template>
  </v-card>
</template>

<script lang="ts" setup>
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { computed, toRefs } from 'vue'

interface IProps {
  title: string
  text?: string
  name?: string
  isDisabled?: boolean
}

const props = withDefaults(defineProps<IProps>(), {
  title: '',
  text: '',
  name: '',
  isDisabled: false
})

const { title, text, name, isDisabled } = toRefs(props)

const model = defineModel()

const handleClick = () => {
  model.value = !model.value
}

const isSelected = computed(() => {
  return model.value
})
</script>
