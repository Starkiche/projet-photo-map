<template>
  <div
    :style="{
      borderLeft: mobile ? 'none' : '8px solid rgb(var(--v-theme-primary))',
      borderRight: mobile ? 'none' : '8px solid rgb(var(--v-theme-primary))',
      width: mobile ? '100%' : 'fit-content',
      maxWidth: '100%',
      marginLeft: 'auto',
      marginRight: 'auto',
      marginTop: '-4px',
      paddingTop: '4px',
      paddingLeft: mobile ? '0' : '64px',
      paddingRight: mobile ? '0' : '64px',
      position: 'relative',
      zIndex: 1
    }"
  >
    <div style="margin-top: 24px">
      <BaseTypography
        class="text-black300 font-weight-bold text-center mb-4"
        text="Mes derniers voyages"
        :variant="ITypographyVariant.h1"
      />
      <div style="position: relative">
        <div class="d-flex flex-wrap justify-center" style="gap: 16px">
          <div v-for="voyage in lastVoyages" :key="voyage.id" style="width: 280px; max-width: 100%">
            <VoyageCard
              :card-infos="voyage"
              :image-height="130"
              :max-width="280"
              :min-height="320"
              @image-settled="onImageSettled"
            />
          </div>
        </div>

        <div v-if="previewVoyages.length" class="mt-4" style="position: relative; isolation: isolate; overflow: hidden">
          <div class="d-flex flex-wrap justify-center" style="gap: 16px; pointer-events: none">
            <div v-for="voyage in previewVoyages" :key="voyage.id" style="width: 280px; max-width: 100%">
              <VoyageCard :card-infos="voyage" :image-height="130" :max-width="280" :min-height="320" />
            </div>
          </div>
          <div class="preview-gradient" />
          <div
            style="
              position: absolute;
              top: 50%;
              left: 0;
              right: 0;
              transform: translateY(-50%);
              display: flex;
              justify-content: center;
              z-index: 1;
            "
          >
            <BaseBtnPrimary text="Voir tous les voyages" :append-icon="mdiPlus" @click="goToVoyages()" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { mdiPlus } from '@mdi/js'
import { computed, ref } from 'vue'
import { useDisplay } from 'vuetify'
import VoyageCard from '../../voyagesPage/components/VoyageCard.vue'
import type { IVoyage } from '../../voyagesPage/interfaces/IVoyage'

const props = defineProps<{ voyages: IVoyage[] }>()
const emit = defineEmits<{ loaded: [] }>()

const { sm, mobile } = useDisplay()

const sortedVoyages = computed(() => {
  return [...props.voyages].sort((a, b) => {
    const parseDate = (d: string) => {
      const [day, month, year] = d.split('-').map(Number)
      return new Date(year || 0, (month || 1) - 1, day || 1).getTime()
    }
    return parseDate(b.startDate) - parseDate(a.startDate)
  })
})

const lastVoyages = computed(() => sortedVoyages.value.slice(0, mobile.value ? 1 : sm.value ? 2 : 3))
const previewVoyages = computed(() => {
  if (mobile.value) {
    return sortedVoyages.value.slice(1, 2)
  }
  return sortedVoyages.value.slice(sm.value ? 2 : 3, sm.value ? 4 : 6)
})

const settledCount = ref(0)

const onImageSettled = () => {
  settledCount.value++
  if (settledCount.value >= lastVoyages.value.length) {
    emit('loaded')
  }
}

const goToVoyages = () => {
  router.push({ name: RouteName.VOYAGES })
}
</script>
