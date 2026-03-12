<template>
  <div>
    <div v-if="isAuthenticated" class="d-flex justify-end mb-2">
      <BaseBtnPrimary text="Modifier" @click="openModify" />
    </div>

    <v-row class="mt-2">
      <!-- Statistiques -->
      <v-col cols="12" md="4">
        <BaseTypography
          :variant="ITypographyVariant.body1"
          text="STATISTIQUES"
          class="font-weight-bold text-black800 mb-2 text-center"
        />
        <BaseTable>
          <template #body>
            <tr v-if="pays.stats.population">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Population" /></td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.population" /></td>
            </tr>
            <tr v-if="pays.stats.superficie">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Superficie" /></td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.superficie" /></td>
            </tr>
            <tr v-if="pays.stats.langue">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Langue" /></td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.langue" /></td>
            </tr>
            <tr v-if="pays.stats.systemePolitique">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Système politique" /></td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.systemePolitique" /></td>
            </tr>
            <tr v-if="pays.stats.temperatureEteMax !== undefined || pays.stats.temperatureEteMin !== undefined">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Température été" /></td>
              <td>
                <BaseTypography
                  :variant="ITypographyVariant.body2"
                  :text="`${pays.stats.temperatureEteMin}°C / ${pays.stats.temperatureEteMax}°C`"
                />
              </td>
            </tr>
            <tr v-if="pays.stats.temperatureHiverMax !== undefined || pays.stats.temperatureHiverMin !== undefined">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Température hiver" /></td>
              <td>
                <BaseTypography
                  :variant="ITypographyVariant.body2"
                  :text="`${pays.stats.temperatureHiverMin}°C / ${pays.stats.temperatureHiverMax}°C`"
                />
              </td>
            </tr>
            <tr v-if="pays.stats.salaireMedian">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Salaire médian" /></td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.salaireMedian" /></td>
            </tr>
            <tr v-if="pays.stats.smic">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="SMIC" /></td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.smic" /></td>
            </tr>
            <tr v-if="pays.stats.securiteSociale">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Sécurité sociale" /></td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.securiteSociale" /></td>
            </tr>
            <tr v-if="pays.stats.retraite">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Retraite" /></td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.retraite" /></td>
            </tr>
            <tr v-if="pays.stats.droitsHumains">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Droits humains" /></td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.droitsHumains" /></td>
            </tr>
            <tr v-if="pays.stats.droitsDeLaPresse">
              <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Droits de la presse" /></td>
              <td><BaseTypography :variant="ITypographyVariant.body2" :text="pays.stats.droitsDeLaPresse" /></td>
            </tr>
          </template>
        </BaseTable>
      </v-col>

      <!-- Carte -->
      <v-col cols="12" md="4" style="height: 300px">
        <div :id="mapId" style="height: 100%; width: 100%; border-radius: 4px; border: 3px solid rgb(var(--v-theme-primary))" />
      </v-col>

      <!-- Textes -->
      <v-col cols="12" md="4" style="max-height: 300px; overflow-y: auto">
        <div v-if="pays.histoire" class="mb-4" style="white-space: pre-wrap">
          <BaseTypography
            :variant="ITypographyVariant.body1"
            text="HISTOIRE"
            class="font-weight-bold text-black800 mb-1"
          />
          <BaseTypography :variant="ITypographyVariant.body2" :text="pays.histoire" />
        </div>
        <div v-if="pays.culture" class="mb-4" style="white-space: pre-wrap">
          <BaseTypography
            :variant="ITypographyVariant.body1"
            text="CULTURE"
            class="font-weight-bold text-black800 mb-1"
          />
          <BaseTypography :variant="ITypographyVariant.body2" :text="pays.culture" />
        </div>
        <div v-if="pays.interetsAVisiter" style="white-space: pre-wrap">
          <BaseTypography
            :variant="ITypographyVariant.body1"
            text="INTÉRÊTS À VISITER"
            class="font-weight-bold text-black800 mb-1"
          />
          <BaseTypography :variant="ITypographyVariant.body2" :text="pays.interetsAVisiter" />
        </div>
      </v-col>
    </v-row>

    <!-- Cards des villes -->
    <BaseDivider class="my-6" />
    <DestinationPaysCards :lieux="lieux" @ville-selected="emit('villeSelected', $event)" />
  </div>
</template>

<script setup lang="ts">
import type { IPays } from '@/interfaces/IPays'
import type { ILieu } from '@/interfaces/ILieu'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import L from 'leaflet'
import { computed, nextTick, onMounted, onUnmounted } from 'vue'
import DestinationPaysCards from './DestinationPaysCards.vue'
import ModalModifyInfoPays from './ModalModifyInfoPays.vue'

interface IProps {
  pays: IPays
  lieux: ILieu[]
}

const props = defineProps<IProps>()
const emit = defineEmits<{ villeSelected: [nom: string]; updated: [pays: IPays] }>()

const { open } = useModalStore()
const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)

const mapId = `pays-map-${props.pays.nom.replace(/\s+/g, '-')}`
let map: L.Map | null = null

const openModify = () => {
  open({
    component: ModalModifyInfoPays,
    componentProps: {
      pays: props.pays,
      onUpdated: (updated: IPays) => emit('updated', updated)
    }
  })
}

onMounted(async () => {
  await nextTick()
  map = L.map(mapId).setView([props.pays.latitude, props.pays.longitude], 5)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }).addTo(map as any)
})

onUnmounted(() => {
  if (map) {
    map.remove()
    map = null
  }
})
</script>
