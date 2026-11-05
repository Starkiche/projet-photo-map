<template>
  <AppLayoutActionBar>
    <template #right-side>
      <PmIconBtn v-if="mobile" :icon="mdiTune" label="Filtres" variant="frost" @click="toggle_sidebar = true" />
      <PmBtn variant="outline" v-if="isAuthenticated" :icon="mdiPlus" text="Ajouter une adresse" @click="openAddAdresseModal()" />
    </template>
  </AppLayoutActionBar>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import AppLayoutActionBar from '@/components/app/AppLayoutActionBar.vue'
import { mdiPlus, mdiTune } from '@mdi/js'

import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useDisplay } from 'vuetify'
import ModalAddAdresse from './ModalAddAdresse.vue'
import useModalStore from '@/stores/modalStore'
import { useAuthStore } from '@/stores/authStore'
import { useGlobalStore } from '@/stores/globalStore'

defineProps<{ totalAdresses: number }>()

const modalStore = useModalStore()
const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)
const { toggle_sidebar } = storeToRefs(useGlobalStore())
const { mobile } = useDisplay()

const openAddAdresseModal = () => {
  modalStore.open({
    component: ModalAddAdresse
  })
}
</script>
