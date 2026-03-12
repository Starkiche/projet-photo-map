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
      <v-row class="mt-2">
        <!-- Photo -->
        <v-col v-if="selectedLieu.photo" cols="12">
          <v-img :src="selectedLieu.photo" max-height="300" class="rounded mb-4" cover />
        </v-col>

        <!-- Statistiques -->
        <v-col cols="12" md="4">
          <BaseTypography
            :variant="ITypographyVariant.body1"
            text="STATISTIQUES"
            class="font-weight-bold text-black800 mb-2 text-center"
          />
          <BaseTable>
            <template #body>
              <tr v-if="selectedLieu.pays">
                <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Pays" /></td>
                <td><BaseTypography :variant="ITypographyVariant.body2" :text="selectedLieu.pays" /></td>
              </tr>
              <tr v-if="selectedLieu.stats.population">
                <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Population" /></td>
                <td><BaseTypography :variant="ITypographyVariant.body2" :text="selectedLieu.stats.population" /></td>
              </tr>
              <tr v-if="selectedLieu.stats.superficie">
                <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Superficie" /></td>
                <td><BaseTypography :variant="ITypographyVariant.body2" :text="selectedLieu.stats.superficie" /></td>
              </tr>
              <tr v-if="selectedLieu.stats.climat">
                <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Climat" /></td>
                <td><BaseTypography :variant="ITypographyVariant.body2" :text="selectedLieu.stats.climat" /></td>
              </tr>
              <tr v-if="selectedLieu.stats.langue">
                <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Langue" /></td>
                <td><BaseTypography :variant="ITypographyVariant.body2" :text="selectedLieu.stats.langue" /></td>
              </tr>
              <tr v-if="selectedLieu.stats.temperatureEteMax !== undefined || selectedLieu.stats.temperatureEteMin !== undefined">
                <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Température été" /></td>
                <td><BaseTypography :variant="ITypographyVariant.body2" :text="`${selectedLieu.stats.temperatureEteMin}°C / ${selectedLieu.stats.temperatureEteMax}°C`" /></td>
              </tr>
              <tr v-if="selectedLieu.stats.temperatureHiverMax !== undefined || selectedLieu.stats.temperatureHiverMin !== undefined">
                <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Température hiver" /></td>
                <td><BaseTypography :variant="ITypographyVariant.body2" :text="`${selectedLieu.stats.temperatureHiverMin}°C / ${selectedLieu.stats.temperatureHiverMax}°C`" /></td>
              </tr>
            </template>
          </BaseTable>
        </v-col>

        <!-- Carte -->
        <v-col cols="12" md="4" style="height: 300px">
          <LieuMap
            :latitude="selectedLieu.latitude"
            :longitude="selectedLieu.longitude"
            :nom="selectedLieu.nomNormalise"
          />
        </v-col>

        <!-- Textes -->
        <v-col cols="12" md="4" style="max-height: 300px; overflow-y: auto">
          <div v-if="selectedLieu.histoire" class="mb-4" style="white-space: pre-wrap">
            <BaseTypography :variant="ITypographyVariant.body1" text="HISTOIRE" class="font-weight-bold text-black800 mb-1" />
            <BaseTypography :variant="ITypographyVariant.body2" :text="selectedLieu.histoire" />
          </div>
          <div v-if="selectedLieu.culture" class="mb-4" style="white-space: pre-wrap">
            <BaseTypography :variant="ITypographyVariant.body1" text="CULTURE" class="font-weight-bold text-black800 mb-1" />
            <BaseTypography :variant="ITypographyVariant.body2" :text="selectedLieu.culture" />
          </div>
          <div v-if="selectedLieu.interetsAVisiter" style="white-space: pre-wrap">
            <BaseTypography :variant="ITypographyVariant.body1" text="INTÉRÊTS À VISITER" class="font-weight-bold text-black800 mb-1" />
            <BaseTypography :variant="ITypographyVariant.body2" :text="selectedLieu.interetsAVisiter" />
          </div>
        </v-col>

        <!-- Photos supplémentaires -->
        <v-col v-if="selectedLieu.additionalPics?.length" cols="12">
          <BaseDivider class="my-4" />
          <div class="d-flex flex-wrap ga-3">
            <v-img
              v-for="(src, i) in selectedLieu.additionalPics"
              :key="i"
              :src="src"
              width="150"
              height="100"
              class="rounded"
              cover
            />
          </div>
        </v-col>
      </v-row>
    </div>

    <!-- Vue cards du pays -->
    <div v-else-if="selectedPays && lieuxDuPays.length">
      <BaseDivider class="mb-6" />
      <v-row>
        <v-col
          v-for="lieu in lieuxDuPays"
          :key="lieu.id"
          cols="12"
          sm="6"
          md="4"
        >
          <v-card
            class="lieu-card"
            elevation="2"
            @click="selectedVille = lieu.nom"
          >
            <v-img
              v-if="lieu.photo"
              :src="lieu.photo"
              height="160"
              cover
            />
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
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ILieu } from '@/interfaces/ILieu'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { computed, ref } from 'vue'
import LieuMap from '../../voyagePage/components/LieuMap.vue'

interface IProps {
  lieux: ILieu[]
}

const props = defineProps<IProps>()

const selectedPays = ref<string | null>(null)
const selectedVille = ref<string | null>(null)

const PEU_IMPORTE = { title: 'Peu importe', value: null }

const paysOptions = computed(() => {
  const pays = Array.from(new Set(props.lieux.filter(l => l.pays).map(l => l.pays!))).sort()
  return [PEU_IMPORTE, ...pays.map(p => ({ title: p, value: p }))]
})

const villesOptions = computed(() => {
  if (!selectedPays.value) {
    return [PEU_IMPORTE]
  }
  const villes = props.lieux.filter(l => l.pays === selectedPays.value)
  return [PEU_IMPORTE, ...villes.map(l => ({ title: l.titreAffiche || l.nom, value: l.nom }))]
})

const lieuxDuPays = computed(() => {
  if (!selectedPays.value) {
    return []
  }
  return props.lieux.filter(l => l.pays === selectedPays.value)
})

const selectedLieu = computed<ILieu | null>(() => {
  if (!selectedVille.value) {
    return null
  }
  return props.lieux.find(l => l.nom === selectedVille.value) ?? null
})
</script>

<style scoped lang="scss">
.lieu-card {
  cursor: pointer;
  transition: transform 0.15s, box-shadow 0.15s;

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
