<template>
  <v-menu>
    <template v-slot:activator="{ props }">
      <BaseBtnTertiary v-bind="props" :icon="mdiDotsVertical" :variant="variant" border />
    </template>
    <v-list>
      <v-list-item
        v-for="(item, index) in items"
        :id="item.label"
        :key="index"
        @click="handleAction(item, item.label)"
        v-can-access="item?.accessRights"
      >
        <v-list-item-title class="text-body-2 font-weight-bold">
          <v-icon :icon="item.icon" class="mr-2 mb-1" />
          {{ item.label }}
        </v-list-item-title>
      </v-list-item>
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
import type { IListItem } from '@/components/shared/list-item/interface/IListItem'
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
  financingStatus?: IListItem['financingStatus']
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
    action(props.caseRef, route.name, props.financingStatus, props.phase)
  }
}
</script>
