<template>
  <v-menu>
    <template #activator="{ props: menuProps }">
      <PmBtn v-bind="menuProps" data-tour="trip-plan-budget" variant="outline" :icon="mdiWallet">
        <template v-if="budget.byCurrency.length">
          {{ budget.byCurrency.map((b) => `${b.total} ${b.currency}`).join(' + ') }}
        </template>
        <template v-else>0 €</template>
      </PmBtn>
    </template>
    <v-card class="pa-4" min-width="240" rounded="lg">
      <template v-if="!budget.byCurrency.length">
        <BaseTypography text="Aucune dépense pour l'instant" :variant="ITypographyVariant.body2" class="text-medium-emphasis" />
      </template>
      <!-- Une section par devise, jamais mélangées (pas de taux de change) — cf. ITripBudgetByCurrency. -->
      <div v-for="(bucket, index) in budget.byCurrency" :key="bucket.currency" :class="{ 'mt-4': index > 0 }">
        <BaseTypography :text="`Budget total (${bucket.currency})`" :variant="ITypographyVariant.body2" class="font-weight-semiBold mb-2" />
        <BaseTypography :text="`${bucket.total} ${bucket.currency}`" :variant="ITypographyVariant.h4" class="font-weight-bold mb-3" />
        <v-divider class="mb-2" />
        <div v-for="line in bucket.byParticipant" :key="line.participantId" class="d-flex justify-space-between mb-1">
          <BaseTypography :text="line.displayName" :variant="ITypographyVariant.caption" />
          <BaseTypography :text="`${line.amount} ${bucket.currency}`" :variant="ITypographyVariant.caption" class="font-weight-semiBold" />
        </div>
      </div>
    </v-card>
  </v-menu>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { ITripBudget } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { mdiWallet } from '@mdi/js'

defineProps<{ budget: ITripBudget }>()
</script>
