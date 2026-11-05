<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: min(420px, 92vw);">
    <template #dialog-text>
      <div class="pa-6 d-flex flex-column ga-2">
        <div class="d-flex align-center justify-space-between mb-2">
          <BaseTypography
            :variant="ITypographyVariant.h3"
            :text="hasNoPassword ? 'Créer un mot de passe' : 'Changer le mot de passe'"
            class="font-weight-bold"
          />
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="close()" />
        </div>
        <!-- Compte créé avec Google : pas de mot de passe actuel à saisir. -->
        <p v-if="hasNoPassword" class="pm-text-xs text-medium-emphasis mb-2">
          Votre compte se connecte avec Google. Un mot de passe vous permettra aussi de vous connecter avec votre
          nom d'utilisateur ou votre email.
        </p>
        <BaseInputTextFields
          v-else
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
        <div class="d-flex justify-end ga-3 mt-2">
          <PmBtn variant="outline" text="Annuler" :loading="isLoading" @click="close()" />
          <PmBtn text="Enregistrer" :loading="isLoading" @click="save()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import { useChangePassword } from '@/composables/users/useChangePassword'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { mdiClose } from '@mdi/js'
import { useAuthStore } from '@/stores/authStore'
import { computed, ref } from 'vue'

const { close } = useModalStore()
const { isLoading, changePassword } = useChangePassword()
const authStore = useAuthStore()
const hasNoPassword = computed(() => authStore.user?.hasPassword === false)

const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')

const errors = ref({ currentPassword: '', newPassword: '', confirmPassword: '' })

const validate = (): boolean => {
  let valid = true
  if (!hasNoPassword.value && !currentPassword.value) {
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
