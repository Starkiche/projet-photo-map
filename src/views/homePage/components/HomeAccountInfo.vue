<template>
  <div class="d-flex justify-center my-6">
    <v-card class="pa-4" style="width: min(480px, 100%)">
      <BaseTypography text="Mon compte" :variant="ITypographyVariant.h3" class="font-weight-semiBold mb-4" />

      <div v-if="isLoading && !account" class="d-flex justify-center py-4">
        <v-progress-circular indeterminate color="primary" size="24" />
      </div>

      <div v-else-if="account" class="d-flex flex-column ga-4">
        <div class="d-flex align-center ga-3">
          <v-icon :icon="mdiAccountOutline" />
          <div style="min-width: 0; flex: 1">
            <BaseTypography text="Nom d'utilisateur" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
            <BaseTypography :text="account.username" :variant="ITypographyVariant.body1" />
          </div>
        </div>

        <div class="d-flex align-center ga-3">
          <v-icon :icon="mdiEmailOutline" />
          <div style="min-width: 0; flex: 1">
            <BaseTypography text="Email" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
            <BaseTypography :text="account.email || 'Non renseigné'" :variant="ITypographyVariant.body1" />
          </div>
        </div>

        <div class="d-flex align-center ga-3">
          <v-icon :icon="mdiLockOutline" />
          <div style="min-width: 0; flex: 1">
            <BaseTypography text="Mot de passe" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
            <BaseTypography text="••••••••" :variant="ITypographyVariant.body1" />
          </div>
          <BaseBtnPrimary text="Changer le mot de passe" variant="outlined" size="small" @click="openChangePassword" />
        </div>
      </div>
    </v-card>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useMeAccount } from '@/composables/users/useMeAccount'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { MeAccount } from '@/services/usersService'
import useModalStore from '@/stores/modalStore'
import { mdiAccountOutline, mdiEmailOutline, mdiLockOutline } from '@mdi/js'
import { onMounted, ref } from 'vue'
import ModalChangePassword from './ModalChangePassword.vue'

const modalStore = useModalStore()
const { isLoading, fetchAccount } = useMeAccount()

const account = ref<MeAccount | null>(null)

const load = async () => {
  account.value = await fetchAccount()
}

const openChangePassword = () => {
  modalStore.open({ component: ModalChangePassword })
}

onMounted(load)
</script>
