<template>
  <div v-if="interests.length" class="d-flex flex-column align-center my-6">
    <BaseTypography text="Centres d'intérêt photo" :variant="ITypographyVariant.h3" class="font-weight-semiBold mb-3" />
    <div class="d-flex flex-wrap justify-center ga-2" style="max-width: 700px">
      <v-chip
        v-for="interest in resolvedInterests"
        :key="interest.value"
        :prepend-icon="interest.icon"
        variant="outlined"
        color="primary"
      >
        {{ interest.label }}
      </v-chip>
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { getInterestByValue, type IPhotographyInterest } from '@/constants/photographyInterests'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { computed } from 'vue'

const props = defineProps<{ interests: string[] }>()

const resolvedInterests = computed<IPhotographyInterest[]>(() =>
  props.interests.map(getInterestByValue).filter((i): i is IPhotographyInterest => i !== undefined)
)
</script>
