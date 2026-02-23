<template>
  <AppLayoutActionBar :class="mdAndDown ? ' position-absolute top-0 left-0 rounded-t-0' : ''">
    <template #left-side>
      <v-row class="g-1">
        <v-col cols="6" sm="6">
          <v-card class="px-3 py-2 bg-blue100 h-100">
            <div class="d-flex flex-column align-center justify-center h-100">
              <BaseTypography
                :variant="ITypographyVariant.h3"
                :text="stats.totalVoyages"
                class="font-weight-semiBold"
              />
              <BaseTypography
                :variant="ITypographyVariant.h3"
                :text="stats.totalVoyages > 1 ? 'Voyages' : 'Voyage'"
                class="font-weight-semiBold"
              />
            </div>
          </v-card>
        </v-col>

        <v-col cols="6" sm="6">
          <v-card class="px-3 py-2 bg-blue100 h-100">
            <div class="d-flex flex-column align-center justify-center h-100">
              <BaseTypography
                :variant="ITypographyVariant.h3"
                :text="stats.totalEvenements"
                class="font-weight-semiBold"
              />
              <BaseTypography
                :variant="ITypographyVariant.h3"
                :text="stats.totalEvenements > 1 ? 'Événements' : 'Événement'"
                class="font-weight-semiBold"
              />
            </div>
          </v-card>
        </v-col>

        <v-col cols="6" sm="6">
          <v-card class="px-3 py-2 bg-blue100 h-100">
            <div class="d-flex flex-column align-center justify-center h-100">
              <BaseTypography
                :variant="ITypographyVariant.h3"
                :text="stats.countriesCount"
                class="font-weight-semiBold"
              />
              <BaseTypography :variant="ITypographyVariant.h3" text="Pays" class="font-weight-semiBold" />
            </div>
          </v-card>
        </v-col>

        <v-col cols="6" sm="6">
          <v-card class="px-3 py-2 bg-blue100 h-100">
            <div class="d-flex flex-column align-center justify-center h-100">
              <BaseTypography
                :variant="ITypographyVariant.h3"
                :text="stats.uniqueParticipants"
                class="font-weight-semiBold"
              />
              <BaseTypography
                :variant="ITypographyVariant.h3"
                :text="stats.uniqueParticipants > 1 ? 'Participants' : 'Participant'"
                class="font-weight-semiBold"
              />
            </div>
          </v-card>
        </v-col>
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
      <BaseDivider vertical />
      <v-col class="d-flex align-center">
        <BaseBtnPrimary @click="openAddVoyageModal" text="Ajouter un voyage" />
      </v-col>
    </template>

    <AddVoyageModal v-model="isAddVoyageModalOpen" />
  </AppLayoutActionBar>
</template>

<script setup lang="ts">
import AppLayoutActionBar from '@/components/app/AppLayoutActionBar.vue'
import BaseDivider from '@/components/ui-kit/containment/BaseDivider.vue'
import AddVoyageModal from './ModalAddVoyage.vue'
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  DoughnutController,
  Legend,
  LinearScale,
  PieController,
  Tooltip,
  type ChartOptions
} from 'chart.js'
import { computed, onMounted, ref, watch, type Ref } from 'vue'
import { useDisplay } from 'vuetify'
import type { IVoyage } from '../interfaces/IVoyage'
import CountriesChart from './CountriesChart.vue'
import ParticipantsChart from './ParticipantsChart.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useModalStore } from '@/stores/modalStore'
import ModalAddVoyage from './ModalAddVoyage.vue'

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
const isAddVoyageModalOpen = ref(false)
const modalStore = useModalStore()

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

const openAddVoyageModal = () => {
  modalStore.open({
    component: ModalAddVoyage
  })
}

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
