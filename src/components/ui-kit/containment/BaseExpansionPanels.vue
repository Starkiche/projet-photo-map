<template>
  <v-expansion-panels
    class="mb-3 border-sm rounded rounded-lg"
    :class="borderColor ? `border-${borderColor}` : ''"
    v-model="openPanel"
    :variant="variant"
    :disabled="disabled"
    :hide-actions="props.hideActions"
    elevation="0"
  >
    <v-expansion-panel max-height="3rem">
      <v-expansion-panel-title
        class="ps-5 font-weight-semiBold"
        :class="[`bg-${color}`, !!statusColor ? `border-s-lg border-${statusColor} border-opacity-100` : '']"
      >
        <slot name="expansion-panel-title"></slot>
      </v-expansion-panel-title>
      <v-expansion-panel-text class="pt-3 border-t-sm">
        <slot name="expansion-panel-text"></slot>
      </v-expansion-panel-text>
    </v-expansion-panel>
  </v-expansion-panels>
</template>

<script lang="ts" setup>
import { VARIANT_EXPANSION_PANELS, type IVariantExpansionPanels } from '@/interfaces/Variant'
import { onMounted, ref, watch } from 'vue'

const openPanel = ref([0])

interface IProps {
  open?: boolean
  variant?: IVariantExpansionPanels
  disabled?: boolean
  color?: string
  hasStatus?: boolean
  statusColor?: string
  hideActions?: boolean
  borderColor?: string
}

const props = withDefaults(defineProps<IProps>(), {
  open: true,
  variant: VARIANT_EXPANSION_PANELS.DEFAULT,
  disabled: false,
  color: 'mainBg',
  hasStatus: false,
  statusColor: '',
  hideActions: false,
  borderColor: ''
})

onMounted(() => {
  openPanel.value = props.open ? [0] : [1]
})

watch(
  () => props.open,
  async (_isOpen) => {
    openPanel.value = _isOpen ? [0] : [1]
  }
)
</script>
