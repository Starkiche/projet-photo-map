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
        @click="isModalOpen = true"
      />
    </template>
  </AppLayoutActionBar>

  <!-- Modal pour ajouter une adresse -->
  <v-dialog v-model="isModalOpen" max-width="900" scrollable>
    <v-card>
      <v-card-title class="d-flex justify-space-between align-center">
        <BaseTypography text="Ajouter une nouvelle adresse" :variant="ITypographyVariant.h3" />
        <v-btn :icon="mdiClose" variant="plain" @click="isModalOpen = false" />
      </v-card-title>

      <v-divider />

      <v-card-text class="pa-6">
        <AddressForm @addressAdded="handleAddressAdded" />
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import AppLayoutActionBar from '@/components/app/AppLayoutActionBar.vue'
import { mdiGrid, mdiMapLegend, mdiPlus } from '@mdi/js'
import AddressForm from './AddressForm.vue'

import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IAdresse } from '@/views/adressesPage/interfaces/IAdresse'
import { mdiClose } from '@mdi/js'
import { onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'

const { mdAndDown } = useDisplay()
const selectedView = ref<'grille' | 'carte'>('carte')
const isModalOpen = ref(false)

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

const handleAddressAdded = (address: IAdresse) => {
  isModalOpen.value = false
  emit('addressAdded', address)
}

onMounted(() => {
  selectedView.value = 'carte'
  emit('update-view', true)
})
</script>
