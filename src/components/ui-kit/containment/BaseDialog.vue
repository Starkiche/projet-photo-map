<template>
  <v-dialog :fullscreen="props.fullscreen" width="auto" scrim="rgba(0,0,0,0.5)">
    <template v-slot:activator="{ props: activatorProps }">
      <BaseBtnTertiary
        v-if="!props.btnDialogLabel"
        v-bind="activatorProps"
        :icon="btnDialogIcon"
        :color="props.color"
      />
      <BaseBtnPrimary
        v-else
        v-bind="activatorProps"
        :prepend-icon="btnDialogIcon"
        :text="props.btnDialogLabel"
        :color="props.color"
      />
    </template>

    <template v-slot:default="{ isActive }">
      <v-card class="overflow-hidden" :class="[props.transparent ? 'bg-transparent' : '', props.cardClass ?? '']" :style="props.cardStyle">
        <v-card-title v-if="slots['dialog-title']" :class="[props.transparent ? '' : 'border-b', props.titleClass ?? '']">
          <slot name="dialog-title"></slot>
          <BaseBtnPrimary :icon="mdiClose" color="black" variant="text" @click="isActive.value = false" />
        </v-card-title>

        <v-card-subtitle v-if="slots['dialog-subtitle']" class="opacity-100">
          <slot name="dialog-subtitle"></slot>
        </v-card-subtitle>

        <v-card-text v-if="slots['dialog-text']" class="pa-0 text-body-1">
          <slot name="dialog-text"></slot>
        </v-card-text>

        <v-card-actions
          v-if="slots['dialog-actions']"
          :class="
            props.transparent ? 'd-flex justify-end align-center pa-2' : 'border-t d-flex justify-end align-center pa-2'
          "
        >
          <slot name="dialog-actions"></slot>
        </v-card-actions>
      </v-card>
    </template>
  </v-dialog>
</template>

<script setup lang="ts">
import { mdiClose, mdiInformationVariantCircleOutline } from '@mdi/js'

interface IProps {
  btnDialogIcon?: string
  btnDialogLabel?: string
  isCancelButton?: boolean
  color?: string
  transparent?: boolean
  fullscreen?: boolean
  cardClass?: string
  cardStyle?: string
  titleClass?: string
}

const props = withDefaults(defineProps<IProps>(), {
  btnDialogIcon: mdiInformationVariantCircleOutline,
  isCancelButton: true,
  transparent: false,
  color: 'light'
})

const slots = defineSlots()
</script>
