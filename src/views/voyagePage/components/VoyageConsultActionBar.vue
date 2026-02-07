<template>
  <AppLayoutActionBar :class="mdAndDown ? ' position-absolute top-0 left-0 rounded-t-0' : ''">
    <template #left-side>
      <div class="mx-5">
        <VoyageCard :card-infos="selectedVoyage" />
      </div>
      <BaseBtnSecondary
        :prepend-icon="mdiKeyboardReturn"
        text="Retourner à la liste des voyages"
        @click="goToVoyagesList()"
      />
    </template>
  </AppLayoutActionBar>
</template>

<script setup lang="ts">
import AppLayoutActionBar from '@/components/app/AppLayoutActionBar.vue'
import router from '@/router'
import RouteName from '@/router/RouteName'
import VoyageCard from '@/views/voyagesPage/components/VoyageCard.vue'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { mdiKeyboardReturn } from '@mdi/js'
import { onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'

const { mdAndDown } = useDisplay()

interface IProps {
  folder: string
}

const props = withDefaults(defineProps<IProps>(), {
  folder: ''
})

const selectedVoyage = ref<IVoyage>()

const goToVoyagesList = async () => {
  await router.push({
    name: RouteName.VOYAGES
  })
}

defineEmits(['reload-list'])

onMounted(async () => {
  const dataVoyages = await fetch('/voyages/dataVoyages.json')
  const formattedDataVoyages = await dataVoyages.json()
  selectedVoyage.value = formattedDataVoyages.find((voyage: IVoyage) => voyage.folder === props.folder)
})
</script>
