<template>
  <v-dialog v-model="isOpen" class="auth-modal" max-width="500" persistent>
    <v-card>
      <v-card-title class="text-center py-8">
        {{ isLogin ? 'Connexion' : 'Inscription' }}
      </v-card-title>

      <v-card-text class="px-8 py-4">
        <!-- Affichage des erreurs -->
        <v-alert v-if="authStore.error" type="error" class="mb-4" closable>
          {{ authStore.error }}
        </v-alert>

        <!-- Formulaire -->
        <v-form @submit.prevent="handleSubmit">
          <v-text-field
            v-model="form.username"
            label="Nom d'utilisateur"
            variant="outlined"
            class="mb-4"
            required
            @keydown.enter="handleSubmit"
          />

          <v-text-field
            v-model="form.password"
            label="Mot de passe"
            variant="outlined"
            type="password"
            required
            @keydown.enter="handleSubmit"
          />
        </v-form>
      </v-card-text>

      <v-card-actions class="px-8 py-6">
        <v-spacer />
        <v-btn variant="outlined" @click="closeModal" :disabled="authStore.isLoading"> Annuler </v-btn>
        <v-btn variant="flat" color="primary" @click="handleSubmit" :loading="authStore.isLoading">
          {{ isLogin ? 'Connexion' : "S'inscrire" }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
// Gestion Escape globale pour fermer le modal
const handleEscape = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && isOpen.value) {
    closeModal()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleEscape)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleEscape)
})
import { useAuthStore } from '@/stores/authStore'

const authStore = useAuthStore()

const isOpen = ref(false)
const isLogin = ref(true)
const form = ref({
  username: '',
  password: ''
})

const openModal = () => {
  isOpen.value = true
  authStore.clearError()
}

const closeModal = () => {
  isOpen.value = false
  form.value = { username: '', password: '' }
  authStore.clearError()
}

const handleSubmit = async () => {
  const { username, password } = form.value

  if (!username || !password) {
    return
  }

  let result

  if (isLogin.value) {
    result = await authStore.login(username, password)
  } else {
    result = await authStore.register(username, password)
  }

  if (result.success) {
    closeModal()
  }
}

defineExpose({
  openModal,
  closeModal
})
</script>

<style scoped lang="scss">
.auth-modal {
  ::v-deep .v-dialog__content {
    display: flex;
    align-items: center;
    justify-content: center;
  }
}
</style>
