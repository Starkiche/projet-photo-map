<template>
  <BaseBtnLink :prepend-icon="icon" class="no-anim nav-btn text-body-2 text-uppercase px-2">
    <span v-if="buttonText"><BaseTypography :text="buttonText" :variant="ITypographyVariant.body2" /></span>
    <v-menu open-on-hover open-delay="1" close-delay="1" class="mt-5" location="bottom" activator="parent">
      <v-list v-if="items" class="mt-4">
        <BaseMenuLinkItem v-for="(item, index) in items" v-bind:key="index" :item="item" />
        <v-list-item v-if="slots.btn">
          <slot name="btn"></slot>
        </v-list-item>
      </v-list>
    </v-menu>
  </BaseBtnLink>
</template>

<script setup lang="ts">
import type { RIGHTS } from '@/interfaces/Rights'
import BaseMenuLinkItem from './components/BaseMenuLinkItem.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'

export type IItemBaseMenuLink =
  | { title: string; name?: string; id: string; href?: string; onClick?: never; icon?: string; accessRights?: RIGHTS[] }
  | {
      title: string
      name?: string
      id: string
      href?: never
      onClick?: () => void
      icon?: string
      accessRights?: RIGHTS[]
    }

interface IProps {
  buttonText?: string
  items?: IItemBaseMenuLink[]
  icon?: string
}
defineProps<IProps>()

const slots = defineSlots()
</script>
