<template>
  <v-chip
    :class="`border font-weight-bold text-tiny w-100 justify-center border-opacity-100 border-${statusInfos.color}100`"
    :color="`${statusInfos.color}50`"
    variant="flat"
    density="compact"
  >
    <v-icon :icon="statusInfos.icon" :start="!!statusInfos.label" :color="`${statusInfos.color}700`" />
    <BaseTypography :variant="ITypographyVariant.body2" :text="statusInfos.label" class="font-weight-semiBold" />
  </v-chip>
</template>

<script setup lang="ts">
import { useListItemStatusColor } from '@/components/shared/list-item/composables/useListItemStatusColors'
import type { IListItem } from '@/components/shared/list-item/interface/IListItem'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { NO_STATUS, STATUS_DFIU, STATUS_ENVELOPE, STATUS_UNLOCKING_HISTORY } from '@/interfaces/Status'
import { i18n } from '@/plugins/i18n'
import {
  mdiAlertOutline,
  mdiCheck,
  mdiClockOutline,
  mdiCloseCircleOutline,
  mdiCurrencyEur,
  mdiHelp,
  mdiPencil,
  mdiWindowClose
} from '@mdi/js'
import { computed } from 'vue'

const { statusColor } = useListItemStatusColor()

interface IProps {
  status: IListItem['statutImx'] | IListItem['financingStatus']
  percentageAvailable?: number
}
const props = defineProps<IProps>()

interface IStatusInfos {
  valueStatus: IListItem['statutImx'] | IListItem['financingStatus']
  label: string
  color: string
  icon?: string
}

const defaultStatusInfos: IStatusInfos = {
  valueStatus: NO_STATUS.NO_STATUS,
  label: 'Sans status',
  color: 'black',
  icon: mdiHelp
}

const statusInfos = computed(() => {
  switch (props.status) {
    case STATUS_DFIU.REQUEST_AGREEMENT: {
      return {
        label: i18n.global.t('LocamStatus.statusAgreement'),
        color: 'green',
        icon: mdiCheck
      }
    }
    case STATUS_DFIU.REQUEST_REFUSAL: {
      return {
        label: i18n.global.t('LocamStatus.statusRefusal'),
        color: 'red',
        icon: mdiCloseCircleOutline
      }
    }
    case STATUS_DFIU.REQUEST_IN_PROGRESS:
    case STATUS_DFIU.DOSSIER_IN_PROGRESS: {
      return {
        label: i18n.global.t('LocamStatus.statusInProgress'),
        color: 'blue',
        icon: mdiClockOutline
      }
    }
    case STATUS_DFIU.REQUEST_PENDING: {
      return {
        label: i18n.global.t('LocamStatus.statusPending'),
        color: 'orange',
        icon: mdiClockOutline
      }
    }
    case STATUS_DFIU.REQUEST_EXPIRED: {
      return {
        label: i18n.global.t('LocamStatus.statusExpired'),
        color: 'black',
        icon: mdiCloseCircleOutline
      }
    }
    case STATUS_DFIU.CONTRACT_IN_PROGRESS: {
      return {
        label: i18n.global.t('LocamStatus.statusContractInProgress'),
        color: 'blue',
        icon: mdiCheck
      }
    }
    case STATUS_DFIU.CONTRACT_COMPLETED: {
      return {
        label: i18n.global.t('LocamStatus.statusContractCompleted'),
        color: 'green',
        icon: mdiCheck
      }
    }
    case STATUS_DFIU.PAYMENT_IN_PROGRESS: {
      return {
        label: i18n.global.t('LocamStatus.statusPaymentInProgress'),
        color: 'blue',
        icon: mdiClockOutline
      }
    }
    case STATUS_DFIU.PAYMENT_COMPLETED: {
      return {
        label: i18n.global.t('LocamStatus.statusPaymentCompleted'),
        color: 'green',
        icon: mdiCurrencyEur
      }
    }
    case STATUS_DFIU.DOSSIER_DISPUTE: {
      return {
        label: i18n.global.t('LocamStatus.statusDispute'),
        color: 'red',
        icon: mdiCloseCircleOutline
      }
    }
    case STATUS_DFIU.DOSSIER_UNPAID: {
      return {
        label: i18n.global.t('LocamStatus.statusInpaid'),
        color: 'orange',
        icon: mdiAlertOutline
      }
    }
    case STATUS_DFIU.DOSSIER_COMPLETED: {
      return {
        label: i18n.global.t('LocamStatus.statusCompleted'),
        color: 'white',
        icon: mdiCheck
      }
    }

    case STATUS_UNLOCKING_HISTORY.UNLOCK_ACTIVE: {
      return {
        label: i18n.global.t('LocamStatus.statusUnlockActive'),
        color: 'green',
        icon: mdiCheck
      }
    }

    case STATUS_UNLOCKING_HISTORY.UNLOCK_CANCEL: {
      return {
        label: i18n.global.t('LocamStatus.statusUnlockCancel'),
        color: 'white',
        icon: mdiWindowClose
      }
    }

    case STATUS_UNLOCKING_HISTORY.UNLOCK_PENDING_PARTNER: {
      return {
        label: i18n.global.t('LocamStatus.statusUnlockPendingPartner'),
        color: 'orange',
        icon: mdiPencil
      }
    }

    case STATUS_UNLOCKING_HISTORY.UNLOCK_ACCEPTED: {
      return {
        label: i18n.global.t('LocamStatus.statusUnlockAccpeted'),
        color: 'green',
        icon: mdiCheck
      }
    }

    case STATUS_UNLOCKING_HISTORY.UNLOCK_IN_PROGRESS: {
      return {
        label: i18n.global.t('LocamStatus.statusUnlockInProgress'),
        color: 'blue',
        icon: mdiClockOutline
      }
    }

    case STATUS_UNLOCKING_HISTORY.UNLOCK_PRE_ACCEPTED: {
      return {
        label: i18n.global.t('LocamStatus.statusUnlockPreAccepted'),
        color: 'green',
        icon: mdiCheck
      }
    }

    case STATUS_UNLOCKING_HISTORY.UNLOCK_DENIED: {
      return {
        label: i18n.global.t('LocamStatus.statusUnlockDenied'),
        color: 'red',
        icon: mdiCloseCircleOutline
      }
    }

    case STATUS_UNLOCKING_HISTORY.UNLOCK_PENDING: {
      return {
        label: i18n.global.t('LocamStatus.statusUnlockPending'),
        color: 'blue',
        icon: mdiClockOutline
      }
    }

    case STATUS_ENVELOPE.DOSSIER_ACTIVE: {
      return {
        label: i18n.global.t('LocamStatus.statusActive'),
        color: statusColor(props.status, props.percentageAvailable),
        icon: mdiCheck
      }
    }

    case STATUS_ENVELOPE.DOSSIER_CLOSED: {
      return {
        label: i18n.global.t('LocamStatus.statusClosed'),
        color: 'red',
        icon: mdiCloseCircleOutline
      }
    }

    default:
      return defaultStatusInfos
  }
})
</script>
