<template>
  <v-menu>
    <template v-slot:activator="{ props }">
      <PmIconBtn v-bind="props" :icon="mdiDotsVertical" label="Plus d’actions" />
    </template>
    <v-list>
      <v-list-item
        v-for="(item, index) in items"
        :id="item.label"
        :key="index"
        @click="handleAction(item, item.label)"
      >
        <v-list-item-title class="pm-text-xs font-weight-bold">
          <v-icon :icon="item.icon" class="mr-2 mb-1" />
          {{ item.label }}
        </v-list-item-title>
      </v-list-item>
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import type { IActionBtn } from '@/interfaces/IAction'
import type { PHASE_DOSSIER } from '@/interfaces/PhaseDossier'
import type { RIGHTS } from '@/interfaces/Rights'
import { VARIANT_BTN, type IVariantBtn } from '@/interfaces/Variant'
import { mdiDotsVertical } from '@mdi/js'
import { useRoute } from 'vue-router'

const route = useRoute()

export type IItemsBaseDropdown = {
  label: string
  icon: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  action: (...args: any) => void
  accessRights?: RIGHTS[]
}[]

interface IProps {
  items: IItemsBaseDropdown
  variant?: IVariantBtn
  phase?: PHASE_DOSSIER
  caseRef?: string
}

const props = withDefaults(defineProps<IProps>(), {
  variant: VARIANT_BTN.TEXT
})

const handleAction = (item: IActionBtn, label: string) => {
  const action = item.action
  if (action.name === 'handleWipToast') {
    action(label)
  } else {
    action(props.caseRef, route.name, props.phase)
  }
}
</script>
