<template>
  <div class="px-3">
    <BaseExpansionPanels>
      <template #expansion-panel-title>
        <div class="d-flex justify-space-between align-center w-100">
          <BaseTypography :variant="ITypographyVariant.body2" text="Informations" class="font-weight-semiBold" />
        </div>
      </template>

      <template #expansion-panel-text>
        <BaseSkeletonLoader type="list-item-three-line" v-if="isLoading" />

        <template v-else>
          <pre>{{ props.photo }}</pre>
          <!-- <LocamInfoContainer
            v-if="isDossier"
            :label="$t('FinancingRequestInfosDetailsView.SectionCompany.cardContent.caseRef')"
            :value="data?.caseRef"
          />
          <LocamInfoContainer
            :label="$t('FinancingRequestInfosDetailsView.SectionCompany.cardContent.nationalID')"
            :value="data?.siret"
          />
          <LocamInfoContainer
            v-if="isDossier"
            :label="$t('FinancingRequestInfosDetailsView.SectionCompany.cardContent.debtorName')"
            :value="data?.socialReason"
          />
          <LocamInfoContainer
            v-else
            :label="$t('FinancingRequestInfosDetailsView.SectionCompany.cardContent.socialReason')"
            :value="data?.socialReason"
          />
          <LocamInfoContainer
            v-if="isDossier"
            :label="$t('FinancingRequestInfosDetailsView.SectionCompany.cardContent.fullAddress')"
            :value="data?.fullAddress"
            divider
          />
          <LocamInfoContainer
            v-if="!isDossier"
            :label="$t('FinancingRequestInfosDetailsView.SectionCompany.cardContent.establishment')"
            :value="data?.establishment"
            divider
          />
          <LocamInfoContainer
            :label="$t('FinancingRequestInfosDetailsView.SectionCompany.cardContent.civility')"
            :value="data?.civility"
          />
          <LocamInfoContainer
            :label="$t('FinancingRequestInfosDetailsView.SectionCompany.cardContent.lastName')"
            :value="data?.lastName"
          />
          <LocamInfoContainer
            :label="$t('FinancingRequestInfosDetailsView.SectionCompany.cardContent.firstName')"
            :value="data?.firstName"
          />
          <LocamInfoContainer
            :label="$t('FinancingRequestInfosDetailsView.SectionCompany.cardContent.dateOfBirth')"
            :value="String(data?.dateOfBirth)"
            :divider="!isDossier"
          />
          <LocamInfoContainer
            v-if="!isDossier"
            :label="$t('FinancingRequestInfosDetailsView.SectionCompany.cardContent.typeOfContract')"
            :value="String(data?.typeOfContract)"
          /> -->
        </template>
      </template>
    </BaseExpansionPanels>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IPhoto } from '@/services/photosService'

interface IProps {
  isLoading?: boolean
  photo?: IPhoto
}
const props = defineProps<IProps>()
</script>
