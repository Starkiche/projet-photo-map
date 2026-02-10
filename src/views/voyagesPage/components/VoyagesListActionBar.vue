<template>
  <AppLayoutActionBar :class="mdAndDown ? ' position-absolute top-0 left-0 rounded-t-0' : ''">
    <template #left-side>
      <v-row class="align-center gap-2 mx-2">
        <!-- Stats principales en cartes -->
        <v-card class="px-3 py-2 bg-blue100">
          <div class="d-flex flex-column align-center">
            <span class="text-h6 font-weight-bold text-blue900">{{ stats.totalVoyages }}</span>
            <span class="text-caption text-blue700">Voyages</span>
          </div>
        </v-card>

        <v-card class="px-3 py-2 bg-purple100">
          <div class="d-flex flex-column align-center">
            <span class="text-h6 font-weight-bold text-purple900">{{ stats.totalEvenements }}</span>
            <span class="text-caption text-purple700">Événements</span>
          </div>
        </v-card>

        <v-card class="px-3 py-2 bg-green100">
          <div class="d-flex flex-column align-center">
            <span class="text-h6 font-weight-bold text-green900">{{ stats.countriesCount }}</span>
            <span class="text-caption text-green700">Pays</span>
          </div>
        </v-card>

        <v-card class="px-3 py-2 bg-orange100">
          <div class="d-flex flex-column align-center">
            <span class="text-h6 font-weight-bold text-orange900">{{ stats.uniqueParticipants }}</span>
            <span class="text-caption text-orange700">Participants</span>
          </div>
        </v-card>

        <!-- Modal avec charts -->
        <v-dialog v-model="showCharts" width="1200">
          <template #activator="{ props }">
            <v-btn :icon="mdiChartBox" variant="text" v-bind="props" />
          </template>
          <v-card>
            <v-card-title class="bg-blue-grey-900 text-white">
              Statistiques détaillées
              <v-spacer />
              <v-btn :icon="mdiClose" variant="text" @click="showCharts = false" />
            </v-card-title>
            <v-card-text class="pa-4">
              <v-row>
                <!-- Pie chart Voyages vs Événements -->
                <v-col cols="12" md="6">
                  <div class="text-center mb-2">
                    <strong>Répartition Voyages / Événements</strong>
                  </div>
                  <div style="position: relative; width: 100%; height: 300px">
                    <canvas ref="chartTypeRef" />
                  </div>
                </v-col>

                <!-- Bar chart Top Pays -->
                <v-col cols="12" md="6">
                  <div class="text-center mb-2">
                    <strong>Top 5 Pays visités</strong>
                  </div>
                  <div style="position: relative; width: 100%; height: 300px">
                    <canvas ref="chartCountriesRef" />
                  </div>
                </v-col>

                <!-- Bar chart Top Participants -->
                <v-col cols="12" md="6">
                  <div class="text-center mb-2">
                    <strong>Top 5 Participants</strong>
                  </div>
                  <div style="position: relative; width: 100%; height: 300px">
                    <canvas ref="chartParticipantsRef" />
                  </div>
                </v-col>

                <!-- Pie chart Répartition géographique -->
                <v-col cols="12" md="6">
                  <div class="text-center mb-2">
                    <strong>Distribution par Pays</strong>
                  </div>
                  <div style="position: relative; width: 100%; height: 300px">
                    <canvas ref="chartCountriesPieRef" />
                  </div>
                </v-col>
              </v-row>

              <!-- Info texte -->
              <v-row class="mt-5">
                <v-col cols="12">
                  <v-list density="compact">
                    <v-list-item>
                      <v-list-item-title>
                        <strong>Période:</strong> {{ stats.periodStart }} à {{ stats.periodEnd }}
                      </v-list-item-title>
                    </v-list-item>
                    <v-list-item>
                      <v-list-item-title>
                        <strong>Lieux visités:</strong> {{ stats.totalLocations }}
                      </v-list-item-title>
                    </v-list-item>
                  </v-list>
                </v-col>
              </v-row>
            </v-card-text>
          </v-card>
        </v-dialog>

        <!-- Menu rapide (ancien) -->
        <v-menu>
          <template #activator="{ props }">
            <v-btn :icon="mdiInformation" variant="text" v-bind="props" />
          </template>
          <v-list>
            <v-list-item>
              <v-list-item-title class="text-caption">
                <strong>Période:</strong> {{ stats.periodStart }} à {{ stats.periodEnd }}
              </v-list-item-title>
            </v-list-item>
            <v-divider />
            <v-list-item>
              <v-list-item-title class="text-caption">
                <strong>Top pays:</strong> {{ stats.topCountries.join(', ') || 'N/A' }}
              </v-list-item-title>
            </v-list-item>
            <v-divider />
            <v-list-item>
              <v-list-item-title class="text-caption">
                <strong>Plus actifs:</strong> {{ stats.topParticipants.join(', ') || 'N/A' }}
              </v-list-item-title>
            </v-list-item>
            <v-divider />
            <v-list-item>
              <v-list-item-title class="text-caption">
                <strong>Lieux visités:</strong> {{ stats.totalLocations }}
              </v-list-item-title>
            </v-list-item>
          </v-list>
        </v-menu>
      </v-row>
    </template>

    <template #right-side>
      <BaseDivider vertical />
      <v-col>
        <CountriesChart :all-voyages="allVoyages" />
      </v-col>
      <BaseDivider vertical />
      <v-col>
        <ParticipantsChart :all-voyages="allVoyages" />
      </v-col>
    </template>
  </AppLayoutActionBar>
</template>

<script setup lang="ts">
import AppLayoutActionBar from '@/components/app/AppLayoutActionBar.vue'
import { onMounted, ref, computed, watch, type Ref } from 'vue'
import { useDisplay } from 'vuetify'
import { mdiChartBox, mdiInformation, mdiClose } from '@mdi/js'
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  BarController,
  DoughnutController,
  PieController,
  type ChartOptions
} from 'chart.js'
import type { IVoyage } from '../interfaces/IVoyage'
import CountriesChart from './CountriesChart.vue'
import ParticipantsChart from './ParticipantsChart.vue'
import BaseDivider from '@/components/ui-kit/containment/BaseDivider.vue'

ChartJS.register(
  PieController,
  DoughnutController,
  BarController,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement
)

const chartTypeRef = ref<HTMLCanvasElement>()
const chartCountriesRef = ref<HTMLCanvasElement>()
const chartParticipantsRef = ref<HTMLCanvasElement>()
const chartCountriesPieRef = ref<HTMLCanvasElement>()

const charts = new Map<string, ChartJS>()

const { mdAndDown } = useDisplay()
const showCharts = ref(false)

interface IProps {
  allVoyages: IVoyage[]
}

const props = defineProps<IProps>()

interface Stats {
  totalVoyages: number
  totalEvenements: number
  countriesCount: number
  uniqueParticipants: number
  periodStart: string
  periodEnd: string
  topCountries: string[]
  topParticipants: string[]
  totalLocations: number
}

const stats = ref<Stats>({
  totalVoyages: 0,
  totalEvenements: 0,
  countriesCount: 0,
  uniqueParticipants: 0,
  periodStart: '',
  periodEnd: '',
  topCountries: [],
  topParticipants: [],
  totalLocations: 0
})

const chartOptions: ChartOptions<'bar' | 'pie' | 'doughnut'> = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: 'bottom' as const
    }
  }
}

const pieChartOptions: ChartOptions<'pie'> = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: 'bottom' as const
    }
  }
}

const barChartOptions: ChartOptions<'bar'> = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: 'bottom' as const
    }
  },
  scales: {
    y: {
      beginAtZero: true
    }
  }
}

const chartDataType = computed(() => ({
  labels: ['Voyages', 'Événements'],
  datasets: [
    {
      data: [stats.value.totalVoyages, stats.value.totalEvenements],
      backgroundColor: ['#2196F3', '#9C27B0'],
      borderColor: ['#1976D2', '#7B1FA2'],
      borderWidth: 2
    }
  ]
}))

const chartDataCountries = computed(() => {
  const countryCount = new Map<string, number>()
  const voyages = props.allVoyages || []
  voyages.forEach((v) => {
    if (v.country) {
      countryCount.set(v.country, (countryCount.get(v.country) || 0) + 1)
    }
  })
  const sorted = Array.from(countryCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)

  return {
    labels: sorted.map((e) => e[0]),
    datasets: [
      {
        label: 'Nombre de voyages',
        data: sorted.map((e) => e[1]),
        backgroundColor: '#4CAF50',
        borderColor: '#388E3C',
        borderWidth: 1
      }
    ]
  }
})

const chartDataCountriesPie = computed(() => {
  const countryCount = new Map<string, number>()
  const voyages = props.allVoyages || []
  voyages.forEach((v) => {
    if (v.country) {
      countryCount.set(v.country, (countryCount.get(v.country) || 0) + 1)
    }
  })
  const sorted = Array.from(countryCount.entries()).sort((a, b) => b[1] - a[1])

  const colors = ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', '#FF9F40', '#FF6384', '#C9CBCF']

  return {
    labels: sorted.map((e) => e[0]),
    datasets: [
      {
        data: sorted.map((e) => e[1]),
        backgroundColor: colors.slice(0, sorted.length),
        borderColor: colors.slice(0, sorted.length),
        borderWidth: 2
      }
    ]
  }
})

const chartDataParticipants = computed(() => {
  const participantCount = new Map<string, number>()
  const voyages = props.allVoyages || []
  voyages.forEach((v) => {
    if (Array.isArray(v.participants)) {
      v.participants.forEach((p) => {
        participantCount.set(p, (participantCount.get(p) || 0) + 1)
      })
    }
  })
  const sorted = Array.from(participantCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)

  return {
    labels: sorted.map((e) => e[0]),
    datasets: [
      {
        label: 'Nombre de participations',
        data: sorted.map((e) => e[1]),
        backgroundColor: '#FF9800',
        borderColor: '#F57C00',
        borderWidth: 1
      }
    ]
  }
})

const calculateStats = () => {
  const voyages = props.allVoyages || []

  // Compter voyages et événements
  stats.value.totalVoyages = voyages.filter((v) => v.type === 'voyage').length
  stats.value.totalEvenements = voyages.filter((v) => v.type === 'evenement').length

  // Pays distincts
  const countries = new Set(voyages.map((v) => v.country).filter(Boolean))
  stats.value.countriesCount = countries.size

  // Participants uniques
  const participantSet = new Set<string>()
  voyages.forEach((v) => {
    if (Array.isArray(v.participants)) {
      v.participants.forEach((p) => participantSet.add(p))
    }
  })
  stats.value.uniqueParticipants = participantSet.size

  // Période
  if (voyages.length > 0) {
    const parseDate = (d: string) => {
      const [day, month, year] = d.split('-').map(Number)
      return new Date(year || 0, (month || 1) - 1, day || 1)
    }
    const dates = voyages.map((v) => parseDate(v.startDate)).sort((a, b) => a.getTime() - b.getTime())
    const formatDate = (d: Date | undefined) => {
      if (!d) return ''
      return `${d.getDate()}-${d.getMonth() + 1}-${d.getFullYear()}`
    }
    stats.value.periodStart = formatDate(dates[0])
    stats.value.periodEnd = formatDate(dates[dates.length - 1])
  }

  // Top pays (max 3)
  const countryCount = new Map<string, number>()
  voyages.forEach((v) => {
    if (v.country) {
      countryCount.set(v.country, (countryCount.get(v.country) || 0) + 1)
    }
  })
  stats.value.topCountries = Array.from(countryCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map((e) => e[0])

  // Top participants (max 3)
  const participantCount = new Map<string, number>()
  voyages.forEach((v) => {
    if (Array.isArray(v.participants)) {
      v.participants.forEach((p) => {
        participantCount.set(p, (participantCount.get(p) || 0) + 1)
      })
    }
  })
  stats.value.topParticipants = Array.from(participantCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map((e) => e[0])

  // Total lieux distincts
  const locationsSet = new Set<string>()
  voyages.forEach((v) => {
    if (Array.isArray(v.locations)) {
      v.locations.forEach((l) => locationsSet.add(l))
    }
  })
  stats.value.totalLocations = locationsSet.size
}

const createChart = (
  canvasRef: Ref<HTMLCanvasElement | undefined>,
  type: 'doughnut' | 'pie' | 'bar',
  data: Record<string, unknown>,
  key: string
) => {
  if (!canvasRef.value) return

  // Destroy existing chart
  const existingChart = charts.get(key)
  if (existingChart) {
    existingChart.destroy()
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let options: any = chartOptions

  if (type === 'pie' || type === 'doughnut') {
    options = pieChartOptions
  } else if (type === 'bar') {
    options = barChartOptions
  }

  const chart = new ChartJS(canvasRef.value, {
    type,
    data: data as Record<string, unknown>,
    options
  } as any) // eslint-disable-line @typescript-eslint/no-explicit-any
  charts.set(key, chart)
}

const updateCharts = () => {
  if (chartTypeRef.value) {
    createChart(chartTypeRef, 'doughnut', chartDataType.value, 'type')
  }
  if (chartCountriesRef.value) {
    createChart(chartCountriesRef, 'bar', chartDataCountries.value, 'countries')
  }
  if (chartParticipantsRef.value) {
    createChart(chartParticipantsRef, 'bar', chartDataParticipants.value, 'participants')
  }
  if (chartCountriesPieRef.value) {
    createChart(chartCountriesPieRef, 'pie', chartDataCountriesPie.value, 'countriesPie')
  }
}

watch(showCharts, (newVal) => {
  if (newVal) {
    // Utiliser nextTick pour s'assurer que les canvas sont montés
    setTimeout(() => {
      updateCharts()
    }, 100)
  }
})

watch(
  () => props.allVoyages,
  () => {
    calculateStats()
    if (showCharts.value) {
      setTimeout(() => {
        updateCharts()
      }, 100)
    }
  }
)

onMounted(() => {
  calculateStats()
})
</script>
