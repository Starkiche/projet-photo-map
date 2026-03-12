<template>
  <div class="destinations-explorer pa-4">
    <BaseTypography :variant="ITypographyVariant.h2" text="Des idées de voyage" class="text-center mb-6" />

    <!-- Dropdowns -->
    <v-row justify="center" class="mb-6">
      <v-col cols="12" sm="5">
        <BaseInputSelect
          v-model="selectedPays"
          :items="paysOptions"
          label="Sélectionner un pays"
          @update:model-value="selectedVille = null"
        />
      </v-col>
      <v-col cols="12" sm="5">
        <BaseInputSelect
          v-model="selectedVille"
          :items="villesOptions"
          label="Sélectionner une ville"
          :disabled="!selectedPays"
        />
      </v-col>
    </v-row>

    <!-- Vue détail d'une ville -->
    <div v-if="selectedLieu">
      <BaseDivider class="mb-6" />
      <DestinationVilleDetail :lieu="selectedLieu" @updated="emit('updated')" />
    </div>

    <!-- Vue cards du pays -->
    <div v-else-if="selectedPays && lieuxDuPays.length">
      <BaseDivider class="mb-6" />
      <DestinationPaysCards :lieux="lieuxDuPays" @ville-selected="selectedVille = $event" />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ILieu } from '@/interfaces/ILieu'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { computed, ref } from 'vue'
import DestinationPaysCards from './DestinationPaysCards.vue'
import DestinationVilleDetail from './DestinationVilleDetail.vue'

interface IProps {
  lieux: ILieu[]
}

const props = defineProps<IProps>()
const emit = defineEmits<{ updated: [] }>()

const selectedPays = ref<string | null>(null)
const selectedVille = ref<string | null>(null)

const PEU_IMPORTE = { title: 'Peu importe', value: null }

const paysOptions = computed(() => {
  const pays = Array.from(new Set(props.lieux.filter((l) => l.pays).map((l) => l.pays!))).sort()
  return [PEU_IMPORTE, ...pays.map((p) => ({ title: p, value: p }))]
})

const villesOptions = computed(() => {
  if (!selectedPays.value) {
    return [PEU_IMPORTE]
  }
  const villes = props.lieux.filter((l) => l.pays === selectedPays.value)
  return [PEU_IMPORTE, ...villes.map((l) => ({ title: l.titreAffiche || l.nom, value: l.nom }))]
})

const lieuxDuPays = computed(() => {
  if (!selectedPays.value) {
    return []
  }
  return props.lieux.filter((l) => l.pays === selectedPays.value)
})

const selectedLieu = computed<ILieu | null>(() => {
  if (!selectedVille.value) {
    return null
  }
  return props.lieux.find((l) => l.nom === selectedVille.value) ?? null
})
</script>
