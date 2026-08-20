<template>
  <BaseDialog :fullscreen="false" :transparent="false">
    <template #dialog-title>
      <BaseTypography :variant="ITypographyVariant.h3" text="Changer le mot de passe" class="font-weight-bold" />
    </template>

    <template #dialog-text>
      <div class="pa-4 d-flex flex-column ga-2" style="width: min(420px, 85vw)">
        <BaseInputTextFields
          v-model="currentPassword"
          type="password"
          label="Mot de passe actuel"
          :disabled="isLoading"
          :error-messages="errors.currentPassword"
          @update:model-value="errors.currentPassword = ''"
        />
        <BaseInputTextFields
          v-model="newPassword"
          type="password"
          label="Nouveau mot de passe"
          placeholder="8 caractères minimum"
          :disabled="isLoading"
          :error-messages="errors.newPassword"
          @update:model-value="errors.newPassword = ''"
        />
        <BaseInputTextFields
          v-model="confirmPassword"
          type="password"
          label="Confirmer le nouveau mot de passe"
          :disabled="isLoading"
          :error-messages="errors.confirmPassword"
          @update:model-value="errors.confirmPassword = ''"
        />
      </div>
    </template>

    <template #dialog-actions>
      <BaseBtnPrimary class="my-2" variant="outlined" text="Annuler" :loading="isLoading" @click="close()" />
      <BaseBtnPrimary class="ma-2" text="Enregistrer" :loading="isLoading" @click="save()" />
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import { useChangePassword } from '@/composables/users/useChangePassword'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { ref } from 'vue'

const { close } = useModalStore()
const { isLoading, changePassword } = useChangePassword()

const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')

const errors = ref({ currentPassword: '', newPassword: '', confirmPassword: '' })

const validate = (): boolean => {
  let valid = true
  if (!currentPassword.value) {
    errors.value.currentPassword = 'Champ requis'
    valid = false
  }
  if (newPassword.value.length < 8) {
    errors.value.newPassword = 'Le mot de passe doit contenir au moins 8 caractères'
    valid = false
  }
  if (confirmPassword.value !== newPassword.value) {
    errors.value.confirmPassword = 'Les mots de passe ne correspondent pas'
    valid = false
  }
  return valid
}

const save = async () => {
  if (!validate()) return
  const success = await changePassword(currentPassword.value, newPassword.value)
  if (success) close()
}
</script>
