<template>
  <BaseDialog card-style="width: min(480px, 90vw)" persistent>
    <template #dialog-title>
      <BaseTypography :variant="ITypographyVariant.h1" text="Connexion" class="font-weight-bold" text-color="primary" />
    </template>

    <template #dialog-text>
      <BaseAlert v-if="authStore.error" type="error" class="mb-4" closable>
        <template #alertText>
          <BaseTypography :variant="ITypographyVariant.h2" :text="authStore.error" class="text-grey800" />
        </template>
      </BaseAlert>

      <v-form @submit.prevent="handleSubmit" class="ma-5">
        <BaseInputTextFields
          v-model="form.username"
          label="Nom d'utilisateur"
          variant="outlined"
          class="mb-4"
          required
          name="username"
          autocomplete="username"
          @keydown.enter="handleSubmit"
        />

        <BaseInputTextFields
          v-model="form.password"
          label="Mot de passe"
          variant="outlined"
          type="password"
          required
          name="password"
          autocomplete="current-password"
          @keydown.enter="handleSubmit"
        />
      </v-form>
    </template>

    <template #dialog-actions>
      <BaseBtnPrimary
        :disabled="authStore.isLoading"
        class="my-2"
        variant="outlined"
        text="Annuler"
        @click="closeModal()"
      />
      <BaseBtnPrimary
        :disabled="authStore.isLoading || !form.username || !form.password"
        class="ma-2"
        text="Connexion"
        @click="handleSubmit()"
      />
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'

// Gestion Escape globale pour fermer le modal
const handleEscape = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    closeModal()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleEscape)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleEscape)
})

const authStore = useAuthStore()
const { close } = useModalStore()
const { homeRoute } = useHomeRoute()
const route = useRoute()

const form = ref({
  username: '',
  password: ''
})

const closeModal = () => {
  form.value = { username: '', password: '' }
  authStore.clearError()
  close()
}

const handleSubmit = async () => {
  const { username, password } = form.value

  if (!username || !password) {
    return
  }

  const result = await authStore.login(username, password)

  if (result.success) {
    closeModal()
    // La landing n'a plus lieu d'être une fois connecté : direction le profil.
    if (route.name === RouteName.LANDING) {
      router.push(homeRoute())
    }
  }
}

defineExpose({
  closeModal
})
</script>
