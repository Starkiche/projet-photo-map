<template>
  <v-row>
    <v-col v-for="lieu in lieux" :key="lieu.id" cols="12" sm="6" md="4">
      <v-card class="lieu-card" elevation="2" @click="emit('villeSelected', lieu.nom)">
        <v-img v-if="lieu.photo" :src="lieu.photo" height="160" cover />
        <div v-else class="lieu-card-placeholder d-flex align-center justify-center">
          <v-icon size="48" color="grey300">mdi-image-outline</v-icon>
        </div>
        <v-card-title>
          <BaseTypography
            :variant="ITypographyVariant.h4"
            :text="lieu.titreAffiche || lieu.nom"
            class="font-weight-bold"
          />
        </v-card-title>
        <v-card-text v-if="lieu.interetsAVisiter">
          <BaseTypography
            :variant="ITypographyVariant.body2"
            :text="lieu.interetsAVisiter.length > 100 ? lieu.interetsAVisiter.slice(0, 100) + '…' : lieu.interetsAVisiter"
            textColor="grey700"
          />
        </v-card-text>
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
