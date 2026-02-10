<template>
  <div class="d-flex justify-center py-4">
    <BaseTypography text="Pays les plus visités" :variant="ITypographyVariant.body1" />
  </div>
  <div v-if="chartData.labels.length > 0" style="position: relative; height: 200px; max-width: 400px">
    <canvas ref="chartRef" />
  </div>
  <BaseTypography v-else text=" Aucune donnée disponible " />
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { ArcElement, Chart as ChartJS, DoughnutController, Legend, PieController, Tooltip } from 'chart.js'
import ChartDataLabels from 'chartjs-plugin-datalabels'
import { computed, onMounted, ref, watch } from 'vue'
import type { IVoyage } from '../interfaces/IVoyage'

ChartJS.register(PieController, DoughnutController, ArcElement, Tooltip, Legend, ChartDataLabels)

interface IProps {
  allVoyages: IVoyage[]
}

const props = defineProps<IProps>()
const chartRef = ref<HTMLCanvasElement>()
let chart: ChartJS | null = null

const chartData = computed(() => {
  const countryCount = new Map<string, number>()
  const voyages = props.allVoyages || []

  voyages.forEach((v) => {
    if (v.country) {
      countryCount.set(v.country, (countryCount.get(v.country) || 0) + 1)
    }
  })

  const sorted = Array.from(countryCount.entries()).sort((a, b) => b[1] - a[1])

  const colors = [
    '#FF6384',
    '#36A2EB',
    '#FFCE56',
    '#4BC0C0',
    '#9966FF',
    '#FF9F40',
    '#FF6384',
    '#C9CBCF',
    '#00FF00',
    '#FF0000'
  ]

  return {
    labels: sorted.map((e) => `${e[0]} (${e[1]})`),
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

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      display: false
    },
    datalabels: {
      color: '#fff',
      font: {
        weight: 'bold',
        size: 12
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      formatter: (value: number, context: any) => {
        return context.chart.data.labels[context.dataIndex]
      }
    },
    tooltip: {
      enabled: false
    }
  }
}

const createChart = () => {
  if (!chartRef.value) {
    return
  }

  if (chart) {
    chart.destroy()
    chart = null
  }

  chart = new ChartJS(chartRef.value, {
    type: 'pie',
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    data: chartData.value as any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    options: chartOptions as any
  })
}

const updateChart = () => {
  if (chartData.value.labels.length > 0) {
    setTimeout(() => {
      createChart()
    }, 100)
  }
}

watch(
  () => props.allVoyages,
  () => {
    updateChart()
  },
  { deep: true }
)

onMounted(() => {
  updateChart()
})
</script>
