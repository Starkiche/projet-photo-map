<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="admin-delete-user-content">
        <div class="admin-delete-user-icon">
          <v-icon :icon="mdiAlertOutline" size="28" color="error" />
        </div>
        <BaseTypography :text="`Supprimer le compte de ${username} ?`" :variant="ITypographyVariant.h3" class="font-weight-bold text-center mb-2" />
        <BaseTypography
          text="Cette action est irréversible. Tous ses albums, photos, adresses et lieux seront supprimés, ainsi que ses likes, commentaires et abonnements."
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis text-center mb-4"
        />

        <BaseTypography
          :text="`Tapez « ${username} » pour confirmer`"
          :variant="ITypographyVariant.caption"
          class="text-medium-emphasis w-100 mb-1"
        />
        <BaseInputTextFields v-model="confirmText" class="w-100" :disabled="isLoading" @keydown.enter="onConfirm" />

        <div class="d-flex ga-3 w-100 mt-6">
          <BaseBtnPrimary class="flex-grow-1" variant="outlined" text="Annuler" :disabled="isLoading" @click="close()" />
          <BaseBtnPrimary
            class="flex-grow-1"
            text="Supprimer ce compte"
            color="error"
            :loading="isLoading"
            :disabled="confirmText !== username"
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
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { usersService } from '@/services/usersService'
import useModalStore from '@/stores/modalStore'
import useToast from '@/composables/utils/useToast'
import { mdiAlertOutline } from '@mdi/js'
import { ref } from 'vue'

const props = defineProps<{ username: string; onDeleted: () => void }>()

const { close } = useModalStore()
const toast = useToast()

const confirmText = ref('')
const isLoading = ref(false)

const onConfirm = async () => {
  if (confirmText.value !== props.username) return
  isLoading.value = true
  try {
    await usersService.adminDeleteUser(props.username)
    close()
    toast.displaySuccess({ message: `Compte ${props.username} supprimé.` })
    props.onDeleted()
  } catch {
    toast.displayError({ message: 'Erreur lors de la suppression du compte' })
  } finally {
    isLoading.value = false
  }
}
</script>

<style scoped>
.admin-delete-user-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 28px 28px;
  width: 420px;
  max-width: 100%;
}

.admin-delete-user-icon {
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
