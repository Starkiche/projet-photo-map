<template>
  <v-container class="py-8 d-flex flex-column align-center" style="max-width: 500px">
    <template v-if="status === 'success'">
      <div class="d-flex flex-column align-center text-center pa-6">
        <v-icon :icon="mdiCheckCircleOutline" size="48" color="success" class="mb-4" />
        <BaseTypography :variant="ITypographyVariant.h2" text="Mot de passe réinitialisé !" class="font-weight-bold mb-2" />
        <BaseTypography :variant="ITypographyVariant.body2" text="Vous êtes connecté, redirection en cours..." class="text-medium-emphasis" />
      </div>
    </template>

    <template v-else-if="status === 'error'">
      <div class="d-flex flex-column align-center text-center pa-6">
        <v-icon :icon="mdiAlertCircleOutline" size="48" color="error" class="mb-4" />
        <BaseTypography :variant="ITypographyVariant.h2" text="Lien invalide" class="font-weight-bold mb-2" />
        <BaseTypography :variant="ITypographyVariant.body2" :text="errorMessage" class="text-medium-emphasis mb-6" />

        <BaseBtnPrimary text="Demander un nouveau lien" variant="outlined" class="mb-3" @click="router.push({ name: RouteName.FORGOT_PASSWORD })" />
        <BaseBtnPrimary text="Retour à l'accueil" variant="text" size="small" @click="router.push(homeRoute())" />
      </div>
    </template>

    <template v-else>
      <div class="d-flex flex-column align-center text-center pa-6 w-100">
        <v-icon :icon="mdiLockQuestion" size="48" color="primary" class="mb-4" />
        <BaseTypography :variant="ITypographyVariant.h2" text="Choisissez un nouveau mot de passe" class="font-weight-bold mb-6" />

        <BaseAlert v-if="submitError" type="error" rounded="lg" class="mb-4 w-100">
          <template #alertText>
            <BaseTypography :variant="ITypographyVariant.body2" :text="submitError" />
          </template>
        </BaseAlert>

        <v-form class="w-100" @submit.prevent="handleSubmit">
          <BaseInputTextFields
            v-model="password"
            label="Nouveau mot de passe"
            variant="outlined"
            type="password"
            class="mb-4"
            required
            name="new-password"
            autocomplete="new-password"
          />
          <BaseInputTextFields
            v-model="confirmPassword"
            label="Confirmer le mot de passe"
            variant="outlined"
            type="password"
            class="mb-4"
            required
            name="confirm-password"
            autocomplete="new-password"
          />

          <div class="d-flex flex-column ga-2 mb-2 text-left">
            <div class="d-flex align-center ga-2">
              <v-icon :icon="hasMinLength ? mdiCheckCircle : mdiCircleOutline" :color="hasMinLength ? 'success' : 'grey'" size="20" />
              <BaseTypography text="8 caractères minimum" :variant="ITypographyVariant.body2" />
            </div>
            <div class="d-flex align-center ga-2">
              <v-icon :icon="hasUppercase ? mdiCheckCircle : mdiCircleOutline" :color="hasUppercase ? 'success' : 'grey'" size="20" />
              <BaseTypography text="Une majuscule" :variant="ITypographyVariant.body2" />
            </div>
          </div>

          <BaseTypography
            v-if="passwordMismatch"
            :variant="ITypographyVariant.caption"
            text="Les mots de passe ne correspondent pas"
            class="text-error d-block mb-2"
          />

          <BaseBtnPrimary
            :disabled="isLoading || !canSubmit"
            :loading="isLoading"
            class="mt-4"
            size="large"
            block
            rounded="lg"
            text="Réinitialiser mon mot de passe"
            type="submit"
          />
        </v-form>
      </div>
    </template>
  </v-container>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import {
  mdiAlertCircleOutline,
  mdiCheckCircle,
  mdiCheckCircleOutline,
  mdiCircleOutline,
  mdiLockQuestion
} from '@mdi/js'
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'

const authStore = useAuthStore()
const loaderStore = useLoaderStore()
const { homeRoute } = useHomeRoute()
const route = useRoute()

type Status = 'form' | 'success' | 'error'
const status = ref<Status>('form')
const errorMessage = ref('')
const submitError = ref('')
const isLoading = ref(false)

const token = ref('')
const password = ref('')
const confirmPassword = ref('')

const hasMinLength = computed(() => password.value.length >= 8)
const hasUppercase = computed(() => /[A-Z]/.test(password.value))
const passwordMismatch = computed(() => confirmPassword.value.length > 0 && password.value !== confirmPassword.value)
const canSubmit = computed(() => hasMinLength.value && hasUppercase.value && password.value === confirmPassword.value)

const handleSubmit = async () => {
  if (!canSubmit.value) return
  isLoading.value = true
  submitError.value = ''

  const result = await authStore.resetPassword(token.value, password.value)

  if (result.success) {
    status.value = 'success'
    setTimeout(() => router.push(homeRoute()), 2000)
  } else if (result.reason === 'invalid_reset_token' || result.reason === 'expired_reset_token') {
    status.value = 'error'
    errorMessage.value = result.error
  } else {
    submitError.value = result.error
  }
  isLoading.value = false
}

onMounted(() => {
  loaderStore.hide()

  const queryToken = typeof route.query.token === 'string' ? route.query.token : ''
  if (!queryToken) {
    status.value = 'error'
    errorMessage.value = 'Ce lien de réinitialisation est incomplet.'
    return
  }
  token.value = queryToken
})
</script>
