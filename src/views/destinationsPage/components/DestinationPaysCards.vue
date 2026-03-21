<template>
  <v-row>
    <v-col v-for="lieu in lieux" :key="lieu.id" cols="12" sm="6" md="4">
      <v-card
        class="lieu-card"
        elevation="2"
        style="border: 3px solid rgb(var(--v-theme-primary)) !important"
        @click="emit('villeSelected', lieu.nom)"
      >
        <v-img v-if="lieu.photo" :src="lieu.photo" height="160" cover />

        <v-card-title>
          <BaseTypography
            :variant="ITypographyVariant.h4"
            :text="lieu.titreAffiche || lieu.nom"
            class="font-weight-semiBold text-primary text-center"
            style="width: 100%"
          />
        </v-card-title>
      </v-card>
    </v-col>
  </v-row>
</template>

<script setup lang="ts">
import type { ILieu } from '@/interfaces/ILieu'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'

interface IProps {
  lieux: ILieu[]
}

defineProps<IProps>()
const emit = defineEmits<{ villeSelected: [nom: string] }>()
</script>

<style scoped lang="scss">
.lieu-card {
  cursor: pointer;
  transition:
    transform 0.15s,
    box-shadow 0.15s;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15) !important;
  }
}

.lieu-card-placeholder {
  height: 160px;
  background: rgba(0, 0, 0, 0.04);
}
</style>
