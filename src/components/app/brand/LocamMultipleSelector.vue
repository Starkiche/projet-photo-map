<template>
  <div class="w-100 d-flex flex-wrap ga-4">
    <v-sheet
      v-for="(item, i) in items"
      :key="i"
      class="rounded border-sm border-opacity-100 position-relative pa-2 text-red200 w-100"
      max-width="21em"
      :class="getCardBorderColorAndCursor(item)"
      @click="handleClick({ item })"
      v-ripple="!disabled"
    >
      <component
        :is="component"
        v-bind="{ item: item.itemData }"
        :pendingStatus="item.pendingStatus"
        :status="item.status"
        :is-side-bar="!deletable"
        :showBorrowerInfo="item.showBorrowerInfo"
        :typographyVariants="props.typographyVariants"
        :typographyClasses="{ caseRef: 'font-weight-semiBold' }"
      />
      <v-icon
        v-show="!disabled"
        class="position-absolute top-0 right-0 text-white border-sm rounded-sm ma-2"
        :class="item.pendingStatus === SELECTION_STATUS.SELECTED || deletable ? 'bg-red500' : 'bg-white'"
        :icon="getIcon(item)"
        size="small"
      />
    </v-sheet>
  </div>
</template>

<script lang="ts" setup>
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { SELECTION_STATUS, selectionStore, type IItem } from '@/stores/selectionStore'

const { switchPendingStatus, applySelection } = selectionStore()

const props = defineProps<{
  items: IItem[]
  disabled?: boolean
  deletable?: boolean
  component: unknown
  typographyVariants?: ITypographyVariants
}>()

interface IhandleClickParams {
  item: IItem
}

interface ITypographyVariants {
  caseRef?: ITypographyVariant
  nomEmprunteur?: ITypographyVariant
  sirenEmprunteur?: ITypographyVariant
  internalReference?: ITypographyVariant
  dueDate?: ITypographyVariant
}

const getIcon = (item: IItem) => {
  if (props.deletable) {
    return 'close'
  }
  if (item.pendingStatus === SELECTION_STATUS.SELECTED) {
    return 'check'
  }
  return ''
}

const getCardBorderColorAndCursor = (item: IItem) => {
  const cardBorderColor =
    item.pendingStatus === SELECTION_STATUS.SELECTED || props.deletable ? 'border-red200' : 'border-darkBorder'
  const cardCursorType = !props.disabled ? 'cursor-pointer' : 'cursor-default border-darkBorder'
  return cardBorderColor + ' ' + cardCursorType
}

const handleClick = ({ item }: IhandleClickParams) => {
  if (!props.disabled) {
    switchPendingStatus(item)
  }
  if (props.deletable) {
    applySelection()
  }
}
</script>
