<template>
  <!-- Board admin › Comptes : notification avec un message libre (cloche + téléphone du compte). -->
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="admin-message-content">
        <div class="admin-message-icon">
          <v-icon :icon="mdiBellRingOutline" size="24" color="primaryText" />
        </div>
        <BaseTypography :text="`Envoyer une notification à ${name}`" :variant="ITypographyVariant.h3" class="font-weight-bold text-center mb-2" />
        <BaseTypography
          text="Elle arrive dans sa cloche et sur son téléphone, sans indiquer qui l’envoie."
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis text-center mb-4"
        />
        <BaseInputTextarea
          v-model="message"
          class="w-100"
          label="Message"
          :placeholder="`Salut ${name} !`"
          :max-length="MAX_LENGTH"
          :max-lines="4"
          persistent-placeholder
        />
        <div class="d-flex ga-3 w-100 mt-4">
          <PmBtn variant="outline" class="flex-grow-1" text="Annuler" :disabled="isSending" @click="close()" />
          <PmBtn class="flex-grow-1" text="Envoyer" :icon="mdiSendOutline" :loading="isSending" :disabled="!message?.trim()" @click="send" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { usersService } from '@/services/usersService'
import useModalStore from '@/stores/modalStore'
import useToast from '@/composables/utils/useToast'
import { mdiBellRingOutline, mdiSendOutline } from '@mdi/js'
import { ref } from 'vue'

// Même limite que le serveur (ADMIN_MESSAGE_MAX_LENGTH, routes/users.ts).
const MAX_LENGTH = 300

const props = defineProps<{ username: string; name: string }>()

const { close } = useModalStore()
const toast = useToast()

const message = ref<string | null>('')
const isSending = ref(false)

const send = async () => {
  const text = message.value?.trim()
  if (!text) return
  isSending.value = true
  try {
    await usersService.adminSendMessage(props.username, text)
    close()
    toast.displaySuccess({ message: `Notification envoyée à ${props.name}.`, hideCloseButton: true })
  } catch {
    toast.displayError({ message: 'Envoi impossible, réessayez.' })
  } finally {
    isSending.value = false
  }
}
</script>

<style scoped>
.admin-message-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 28px 28px;
  width: 420px;
  max-width: 100%;
}

.admin-message-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}
</style>
