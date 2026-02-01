<template>
  <v-expansion-panels
    class="mb-3 border-sm rounded"
    v-model="openPanel"
    :variant="variant"
    :disabled="disabled"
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
import RouteName from '@/router/RouteName'
import { onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const openPanel = ref([0])

interface IProps {
  open?: boolean
  variant?: IVariantExpansionPanels
  disabled?: boolean
  color?: string
  hasStatus?: boolean
  statusColor?: string
}

const props = withDefaults(defineProps<IProps>(), {
  open: true,
  variant: VARIANT_EXPANSION_PANELS.DEFAULT,
  disabled: false,
  color: 'mainBg',
  hasStatus: false,
  statusColor: ''
})

onMounted(() => {
  openPanel.value = props.open ? [0] : [1]
})

watch(
  () => props.open,
  async (_isOpen) => {
    if (
      route.name === RouteName.FINANCING_REQUEST_NEW ||
      route.name === RouteName.ENVELOPE_NEW_USAGE ||
      route.name === RouteName.FINANCING_REQUEST_CONTRACTUAL_PACK
    ) {
      openPanel.value = _isOpen ? [0] : [1]
    }
  }
)
</script>
