<template>
  <v-container class="py-8 d-flex flex-column align-center" style="max-width: 500px">
    <div class="d-flex flex-column align-center text-center pa-6">
      <template v-if="status === 'loading'">
        <v-progress-circular indeterminate color="primary" size="40" class="mb-4" />
        <BaseTypography :variant="ITypographyVariant.body1" text="Confirmation de votre compte en cours..." class="text-medium-emphasis" />
      </template>

      <template v-else-if="status === 'success'">
        <v-icon :icon="mdiCheckCircleOutline" size="48" color="success" class="mb-4" />
        <BaseTypography :variant="ITypographyVariant.h2" text="Compte confirmé !" class="font-weight-bold mb-2" />
        <BaseTypography :variant="ITypographyVariant.body2" text="Vous êtes connecté, redirection en cours..." class="text-medium-emphasis" />
      </template>

      <template v-else>
        <v-icon :icon="mdiAlertCircleOutline" size="48" color="error" class="mb-4" />
        <BaseTypography :variant="ITypographyVariant.h2" text="Lien invalide" class="font-weight-bold mb-2" />
        <BaseTypography :variant="ITypographyVariant.body2" :text="errorMessage" class="text-medium-emphasis mb-6" />

        <BaseBtnPrimary
          v-if="knownEmail"
          :text="resendCooldown > 0 ? `Renvoyer l'email (${resendCooldown}s)` : 'Renvoyer un email de confirmation'"
          variant="outlined"
          :disabled="resendCooldown > 0"
          :loading="isResending"
          class="mb-3"
          @click="handleResend"
        />
        <BaseTypography v-if="resendSuccessMessage" :text="resendSuccessMessage" :variant="ITypographyVariant.caption" class="text-success mb-3" />
        <BaseBtnPrimary text="Retour à l'accueil" variant="text" size="small" @click="router.push(homeRoute())" />
      </template>
    </div>
  </v-container>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { consumeReturnTo } from '@/composables/utils/useReturnTo'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { mdiAlertCircleOutline, mdiCheckCircleOutline } from '@mdi/js'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'

const authStore = useAuthStore()
const loaderStore = useLoaderStore()
const { homeRoute } = useHomeRoute()
const route = useRoute()

type Status = 'loading' | 'success' | 'error'
const status = ref<Status>('loading')
const errorMessage = ref('')
const knownEmail = ref('')

const resendCooldown = ref(0)
const isResending = ref(false)
const resendSuccessMessage = ref('')
let resendInterval: ReturnType<typeof setInterval> | null = null

const startResendCooldown = (seconds: number) => {
  resendCooldown.value = seconds
  if (resendInterval) clearInterval(resendInterval)
  resendInterval = setInterval(() => {
    resendCooldown.value = Math.max(0, resendCooldown.value - 1)
    if (resendCooldown.value === 0 && resendInterval) {
      clearInterval(resendInterval)
      resendInterval = null
    }
  }, 1000)
}

const handleResend = async () => {
  if (!knownEmail.value) return
  isResending.value = true
  resendSuccessMessage.value = ''
  try {
    const result = await authStore.resendConfirmation(knownEmail.value)
    if (result.success) {
      resendSuccessMessage.value = 'Un nouvel email de confirmation a été envoyé.'
      startResendCooldown(60)
    } else if (result.retryAfterSeconds) {
      startResendCooldown(result.retryAfterSeconds)
    }
  } finally {
    isResending.value = false
  }
}

onBeforeUnmount(() => {
  if (resendInterval) clearInterval(resendInterval)
})

onMounted(async () => {
  loaderStore.hide()

  const token = typeof route.query.token === 'string' ? route.query.token : ''
  const email = typeof route.query.email === 'string' ? route.query.email : ''
  knownEmail.value = email

  if (!token) {
    status.value = 'error'
    errorMessage.value = 'Ce lien de confirmation est incomplet.'
    return
  }

  const result = await authStore.confirmEmail(token)

  // Retire le token de l'URL immédiatement après l'appel, succès ou échec, pour qu'un rafraîchissement
  // de page ne retente pas la confirmation sur un token déjà consommé (ce qui afficherait un faux
  // "lien invalide" alors que le compte a bien été créé au premier essai).
  router.replace({ query: { email: email || undefined } })

  if (result.success) {
    status.value = 'success'
    // Inscription lancée depuis un lien partagé (VisitorBanner.vue) : retour à cette page.
    const returnTo = consumeReturnTo()
    setTimeout(() => router.push(returnTo ?? homeRoute()), 2000)
  } else {
    status.value = 'error'
    errorMessage.value = result.error ?? 'Ce lien de confirmation est invalide ou a expiré.'
  }
})
</script>
