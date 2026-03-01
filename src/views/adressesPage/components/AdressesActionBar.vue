<template>
  <AppLayoutActionBar :class="mdAndDown ? ' position-absolute top-0 left-0 rounded-t-0' : ''">
    <template #left-side>
      <BaseBtnTertiary
        :icon="mdiGrid"
        text="Grille"
        :variant="selectedView === 'grille' ? 'flat' : 'outlined'"
        :color="selectedView === 'grille' ? 'primary' : undefined"
        @click="selectView('grille')"
      />
      <BaseBtnTertiary
        :prepend-icon="mdiMapLegend"
        text="Carte"
        :variant="selectedView === 'carte' ? 'flat' : 'outlined'"
        :color="selectedView === 'carte' ? 'primary' : undefined"
        @click="selectView('carte')"
      />
    </template>

    <template #right-side>
      <BaseBtnPrimary
        :prepend-icon="mdiPlus"
        text="Ajouter une adresse"
        variant="outlined"
        @click="openAddAdresseModal()"
      />
    </template>
  </AppLayoutActionBar>
</template>

<script setup lang="ts">
import AppLayoutActionBar from '@/components/app/AppLayoutActionBar.vue'
import { mdiGrid, mdiMapLegend, mdiPlus } from '@mdi/js'

import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import { onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'
import ModalAddAdresse from './ModalAddAdresse.vue'
import useModalStore from '@/stores/modalStore'

const { mdAndDown } = useDisplay()
const selectedView = ref<'grille' | 'carte'>('carte')
const modalStore = useModalStore()

interface IProps {
  allAdresses: IAdresse[]
}

defineProps<IProps>()

const emit = defineEmits<{
  'update-view': [isMap: boolean]
  addressAdded: [address: IAdresse]
}>()

const selectView = (view: 'grille' | 'carte') => {
  selectedView.value = view
  emit('update-view', view === 'carte')
}

const openAddAdresseModal = () => {
  modalStore.open({
    component: ModalAddAdresse
  })
}

onMounted(() => {
  selectedView.value = 'carte'
  emit('update-view', true)
})
</script>
