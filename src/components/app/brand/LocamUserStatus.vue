<template>
  <BaseBadge :color="infos.color" inline></BaseBadge>
  <BaseTypography :text="infos.label" :variant="ITypographyVariant.body2" />
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { USER_STATUS, type IUserStatus } from '@/interfaces/UserStatus'
import { computed } from 'vue'

interface IProps {
  status: IUserStatus
}
const props = withDefaults(defineProps<IProps>(), {
  status: USER_STATUS.INACTIVE
})

interface IStatusInfos {
  color: string
  label: string
}

const infos = computed((): IStatusInfos => {
  return props.status === USER_STATUS.ACTIVE
    ? {
        color: 'green500',
        label: 'Actif'
      }
    : {
        color: 'grey800',
        label: 'Désactivé'
      }
})
</script>
