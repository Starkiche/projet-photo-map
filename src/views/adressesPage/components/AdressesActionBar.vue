<template>
  <AppLayoutActionBar>
    <template #left-side>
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
