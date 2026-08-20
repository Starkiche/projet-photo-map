<template>
  <div class="register-page pa-6 d-flex justify-center">
    <v-card rounded="lg" flat border class="pa-8" style="width: min(440px, 100%)">
      <BaseTypography :variant="ITypographyVariant.h1" text="Créer un compte" class="font-weight-bold mb-6" />

      <template v-if="checkingInvite">
        <v-skeleton-loader type="text, text, button" />
      </template>

      <template v-else-if="!inviteValid">
        <BaseAlert type="error" class="mb-4">
          <template #alertText>
            <BaseTypography :variant="ITypographyVariant.h2" :text="inviteError" class="text-grey800" />
          </template>
        </BaseAlert>
        <BaseBtnPrimary text="Retour à l'accueil" @click="router.push(homeRoute())" />
      </template>

      <template v-else-if="registered">
        <BaseAlert type="success" class="mb-4">
          <template #alertText>
            <BaseTypography :variant="ITypographyVariant.h2" text="Compte créé, vous êtes connecté !" class="text-grey800" />
          </template>
        </BaseAlert>
        <BaseBtnPrimary text="Aller à l'accueil" @click="router.push(homeRoute())" />
      </template>

      <template v-else>
        <BaseAlert v-if="authStore.error" type="error" class="mb-4" closable>
          <template #alertText>
            <BaseTypography :variant="ITypographyVariant.h2" :text="authStore.error" class="text-grey800" />
          </template>
        </BaseAlert>

        <v-form @submit.prevent="handleSubmit">
          <BaseInputTextFields
            v-model="form.username"
            label="Nom d'utilisateur"
            variant="outlined"
            class="mb-4"
            required
            name="username"
            autocomplete="username"
            hint="3 à 30 caractères : lettres, chiffres, - ou _"
          />

          <BaseInputTextFields
            v-model="form.password"
            label="Mot de passe"
            variant="outlined"
            type="password"
            class="mb-4"
            required
            name="new-password"
            autocomplete="new-password"
            hint="8 caractères minimum"
          />

          <BaseInputTextFields
            v-model="form.confirmPassword"
            label="Confirmer le mot de passe"
            variant="outlined"
            type="password"
            class="mb-4"
            required
            name="confirm-password"
            autocomplete="new-password"
          />

          <BaseTypography
            v-if="passwordMismatch"
            :variant="ITypographyVariant.caption"
            text="Les mots de passe ne correspondent pas"
            class="text-error d-block mb-4"
          />

          <BaseBtnPrimary
            type="submit"
            text="Créer mon compte"
            :disabled="!canSubmit"
            :loading="authStore.isLoading"
            block
          />
        </v-form>
      </template>
    </v-card>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import { authService } from '@/services/authService'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { computed, onMounted, ref } from 'vue'

const props = defineProps<{ code: string }>()

const authStore = useAuthStore()
const loaderStore = useLoaderStore()
const { homeRoute } = useHomeRoute()

const checkingInvite = ref(true)
const inviteValid = ref(false)
const inviteError = ref('')
const registered = ref(false)

const form = ref({
  username: '',
  password: '',
  confirmPassword: ''
})

const passwordMismatch = computed(
  () => form.value.confirmPassword.length > 0 && form.value.password !== form.value.confirmPassword
)

const canSubmit = computed(
  () =>
    form.value.username.length >= 3 &&
    form.value.password.length >= 8 &&
    form.value.password === form.value.confirmPassword &&
    !authStore.isLoading
)

const handleSubmit = async () => {
  if (!canSubmit.value) return

  const result = await authStore.register(props.code, form.value.username, form.value.password)
  if (result.success) {
    registered.value = true
  }
}

onMounted(async () => {
  const result = await authService.validateInvite(props.code)
  inviteValid.value = result.valid
  inviteError.value = result.error ?? "Ce lien d'invitation n'est plus valide"
  checkingInvite.value = false
  loaderStore.hide()
})
</script>

<style scoped>
.register-page {
  margin-top: 3rem;
}
</style>
