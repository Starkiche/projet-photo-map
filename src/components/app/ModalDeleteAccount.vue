<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="delete-account-content">
        <div class="delete-account-icon">
          <v-icon :icon="mdiAlertOutline" size="28" color="error" />
        </div>
        <BaseTypography text="Supprimer votre compte ?" :variant="ITypographyVariant.h3" class="font-weight-bold text-center mb-2" />
        <BaseTypography
          text="Cette action est irréversible. Tous vos albums, photos, adresses et lieux seront supprimés, ainsi que vos likes, commentaires et abonnements."
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis text-center mb-4"
        />

        <!-- Compte sans mot de passe (créé avec Google) : confirmation en retapant son nom d'utilisateur. -->
        <BaseInputTextFields
          v-model="password"
          :type="hasNoPassword ? 'text' : 'password'"
          :label="hasNoPassword ? `Tapez votre nom d'utilisateur (${authStore.currentUsername}) pour confirmer` : 'Mot de passe'"
          class="w-100"
          :disabled="isLoading"
          :error-messages="passwordError"
          @update:model-value="passwordError = ''"
          @keydown.enter="onConfirm"
        />

        <div class="d-flex ga-3 w-100 mt-6">
          <BaseBtnPrimary class="flex-grow-1" variant="outlined" text="Annuler" :disabled="isLoading" @click="close()" />
          <BaseBtnPrimary
            class="flex-grow-1"
            text="Supprimer mon compte"
            color="error"
            :loading="isLoading"
            :disabled="!password"
            @click="onConfirm"
          />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import { useDeleteAccount } from '@/composables/users/useDeleteAccount'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { mdiAlertOutline } from '@mdi/js'
import { computed, ref } from 'vue'

const { close } = useModalStore()
const authStore = useAuthStore()
const { isLoading, deleteAccount } = useDeleteAccount()
const hasNoPassword = computed(() => authStore.user?.hasPassword === false)

const password = ref('')
const passwordError = ref('')

const onConfirm = async () => {
  if (!password.value) {
    passwordError.value = 'Champ requis'
    return
  }
  const success = await deleteAccount(hasNoPassword.value ? { confirmUsername: password.value } : { password: password.value })
  if (!success) return

  close()
  authStore.logout()
  router.push({ name: RouteName.LANDING })
}
</script>

<style scoped>
.delete-account-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 28px 28px;
  width: 400px;
  max-width: 100%;
}

.delete-account-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgba(var(--v-theme-error), var(--pm-alpha-12));
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}
</style>
