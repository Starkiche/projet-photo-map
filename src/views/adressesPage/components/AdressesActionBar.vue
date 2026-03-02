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
        v-if="isAuthenticated"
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

import { computed, onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'
import ModalAddAdresse from './ModalAddAdresse.vue'
import useModalStore from '@/stores/modalStore'
import { useAuthStore } from '@/stores/authStore'

const { mdAndDown } = useDisplay()
const modalStore = useModalStore()
const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)

const SESSION_KEY = 'adresses-view'
const savedView = sessionStorage.getItem(SESSION_KEY) as 'grille' | 'carte' | null
const selectedView = ref<'grille' | 'carte'>(savedView ?? 'carte')

const emit = defineEmits<{
  'update-view': [isMap: boolean]
}>()

const selectView = (view: 'grille' | 'carte') => {
  selectedView.value = view
  sessionStorage.setItem(SESSION_KEY, view)
  emit('update-view', view === 'carte')
}

const openAddAdresseModal = () => {
  modalStore.open({
    component: ModalAddAdresse
  })
}

onMounted(() => {
  emit('update-view', selectedView.value === 'carte')
})
</script>
