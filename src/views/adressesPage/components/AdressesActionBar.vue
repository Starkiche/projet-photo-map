<template>
  <AppLayoutActionBar>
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
      <div class="d-flex align-center">
        <BaseTypography
          :text="`${totalAdresses} adresses`"
          class="font-weight-semiBold"
          :variant="ITypographyVariant.h4"
          text-color="primary"
        />
      </div>
    </template>

    <template #right-side>
      <BaseBtnSecondary v-if="mobile" :icon="mdiTune" @click="toggle_sidebar = true" />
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
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { mdiGrid, mdiMapLegend, mdiPlus, mdiTune } from '@mdi/js'

import { computed, onMounted, ref } from 'vue'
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
