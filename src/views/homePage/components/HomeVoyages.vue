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
        text="Mes derniers albums"
        :variant="ITypographyVariant.h1"
      />
      <EmptyState
        v-if="!voyages.length"
        :icon="mdiBagSuitcaseOutline"
        title="Aucun album pour l'instant"
        :subtitle="isOwnProfile ? 'Créez votre premier album pour y ajouter vos photos et le partager.' : undefined"
        :cta-text="isOwnProfile ? 'Créer un album' : undefined"
        :cta-icon="mdiPlus"
        @cta-click="openAddVoyageModal"
      />
      <div v-else style="position: relative">
        <div
          class="d-flex justify-center"
          :class="mobile ? 'flex-column align-center' : 'flex-wrap'"
          style="gap: 16px"
        >
          <div v-for="voyage in lastVoyages" :key="voyage.id" style="width: 280px; max-width: 100%">
            <VoyageCard
              :card-infos="voyage"
              :image-height="130"
              :max-width="280"
              :min-height="320"
              :is-own-profile="isOwnProfile"
              @image-settled="onImageSettled"
            />
          </div>
        </div>

        <div v-if="sortedVoyages.length > lastVoyages.length" class="d-flex justify-center my-6">
          <BaseBtnPrimary text="Voir tous les albums" :append-icon="mdiPlus" @click="goToVoyages()" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import EmptyState from '@/components/app/EmptyState.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { mdiBagSuitcaseOutline, mdiPlus } from '@mdi/js'
import { computed, ref } from 'vue'
import { useDisplay } from 'vuetify'
import VoyageCard from '../../voyagesPage/components/VoyageCard.vue'
import type { IVoyage } from '../../voyagesPage/interfaces/IVoyage'

const props = defineProps<{ voyages: IVoyage[]; username: string; isOwnProfile: boolean }>()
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

const lastVoyages = computed(() => sortedVoyages.value.slice(0, mobile.value ? 3 : sm.value ? 2 : 3))

const settledCount = ref(0)

const onImageSettled = () => {
  settledCount.value++
  if (settledCount.value >= lastVoyages.value.length) {
    emit('loaded')
  }
}

const goToVoyages = () => {
  router.push({ name: RouteName.VOYAGES, params: { username: props.username } })
}

const openAddVoyageModal = () => {
  if (!props.isOwnProfile) return
  router.push({ name: RouteName.ADD_ALBUM, params: { username: props.username } })
}
</script>
