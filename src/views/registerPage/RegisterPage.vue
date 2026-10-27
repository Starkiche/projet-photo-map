<template>
  <v-container class="py-8 d-flex flex-column align-center" style="max-width: 620px">
    <template v-if="checkingEnabled">
      <v-skeleton-loader type="text, text, button" class="w-100" />
    </template>

    <template v-else-if="!registrationsEnabled">
      <div class="d-flex flex-column align-center text-center pa-6">
        <v-icon :icon="mdiAccountLockOutline" size="48" color="grey" class="mb-4" />
        <BaseTypography :variant="ITypographyVariant.h2" text="Inscriptions fermées" class="font-weight-bold mb-2" />
        <BaseTypography
          :variant="ITypographyVariant.body2"
          text="Les inscriptions sont temporairement fermées. Revenez plus tard ou contactez un administrateur."
          class="text-medium-emphasis mb-6"
        />
        <BaseBtnPrimary text="Retour à l'accueil" @click="router.push(homeRoute())" />
      </div>
    </template>

    <template v-else-if="step === 'sent'">
      <div class="d-flex flex-column align-center text-center pa-6">
        <v-icon :icon="mdiEmailCheckOutline" size="48" color="primary" class="mb-4" />
        <!-- Inscription sur validation (réglable dans le board admin › Gestion) : l'email de
             confirmation ne part qu'une fois la demande acceptée ; sinon il part tout de suite. -->
        <template v-if="awaitingApproval">
          <BaseTypography :variant="ITypographyVariant.h2" text="Demande envoyée" class="font-weight-bold mb-2" />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Photo Map est pour l'instant réservé à un cercle restreint : chaque inscription est validée à la main."
            class="text-medium-emphasis mb-1"
          />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            :text="`Si votre demande est acceptée, vous recevrez un email de confirmation à ${sentEmail}. Cliquez sur le lien qu'il contient pour activer votre compte.`"
            class="text-medium-emphasis mb-6 font-weight-semiBold"
          />
        </template>
        <template v-else>
          <BaseTypography :variant="ITypographyVariant.h2" text="Vérifiez votre boîte mail" class="font-weight-bold mb-2" />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            :text="`Un email de confirmation a été envoyé à ${sentEmail}.`"
            class="text-medium-emphasis mb-1 font-weight-semiBold"
          />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Cliquez sur le lien qu'il contient pour activer votre compte."
            class="text-medium-emphasis mb-6"
          />
        </template>

        <BaseAlert v-if="resendError" type="error" rounded="lg" class="mb-4 w-100">
          <template #alertText>
            <BaseTypography :variant="ITypographyVariant.body2" :text="resendError" />
          </template>
        </BaseAlert>

        <!-- Utile seulement une fois la demande validée (sinon : message « pas encore validée »). -->
        <BaseBtnPrimary
          :text="resendCooldown > 0 ? `Renvoyer l'email (${resendCooldown}s)` : 'Pas reçu l\'email ? Le renvoyer'"
          variant="outlined"
          :disabled="resendCooldown > 0"
          :loading="isResending"
          @click="handleResend"
        />
        <BaseBtnPrimary text="Retour à l'accueil" variant="text" size="small" class="mt-3" @click="router.push(homeRoute())" />

        <BaseTypography
          :variant="ITypographyVariant.body2"
          text="Vous avez confirmé votre compte ? Vous pouvez dès à présent vous connecter en cliquant ici :"
          class="text-medium-emphasis mt-6 mb-3"
        />
        <BaseBtnPrimary text="Se connecter" variant="outlined" @click="openAuthModal" />
      </div>
    </template>

    <template v-else>
      <div class="w-100 mb-8">
        <div class="d-flex justify-space-between align-end mb-1">
          <BaseTypography :text="`Étape ${stepIndex + 1} sur 2`" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
          <BaseBtnPrimary variant="text" size="small" text="Annuler" :disabled="authStore.isLoading" @click="router.push(homeRoute())" />
        </div>
        <v-progress-linear :model-value="((stepIndex + 1) / 2) * 100" color="primary" height="6" rounded />
      </div>

      <BaseAlert v-if="authStore.error" type="error" rounded="lg" class="mb-4 w-100">
        <template #alertText>
          <BaseTypography :variant="ITypographyVariant.body2" :text="authStore.error" />
        </template>
      </BaseAlert>

      <v-form class="w-100" @submit.prevent="goNext">
        <template v-if="step === 'identity'">
          <BaseTypography :text="'Faisons connaissance'" :variant="ITypographyVariant.h2" class="mb-6 text-center font-weight-bold" />

          <BaseInputTextFields
            v-model="form.email"
            label="Email"
            variant="outlined"
            type="email"
            class="mb-4"
            required
            name="email"
            autocomplete="email"
          />

          <div class="d-flex ga-3 mb-4">
            <BaseInputTextFields v-model="form.firstName" label="Prénom" variant="outlined" required name="given-name" autocomplete="given-name" />
            <BaseInputTextFields v-model="form.lastName" label="Nom" variant="outlined" required name="family-name" autocomplete="family-name" />
          </div>

          <BaseInputTextFields
            v-model="form.username"
            label="Nom d'utilisateur"
            variant="outlined"
            class="mb-1"
            required
            name="username"
            autocomplete="username"
            maxlength="10"
            counter="10"
            hint="3 à 10 caractères : lettres, chiffres, - ou _"
            :error-messages="usernameError"
            @update:model-value="onUsernameInput"
          />
          <BaseTypography
            v-if="usernameChecking"
            text="Vérification..."
            :variant="ITypographyVariant.caption"
            class="text-medium-emphasis d-block mb-3"
          />
          <BaseTypography
            v-else-if="usernameAvailable === true && form.username.length >= 3"
            text="Disponible !"
            :variant="ITypographyVariant.caption"
            class="text-success d-block mb-3"
          />

          <BaseTypography v-if="identityError" :text="identityError" :variant="ITypographyVariant.caption" class="text-red mt-2 d-block" />
        </template>

        <template v-else-if="step === 'password'">
          <BaseTypography text="Choisissez un mot de passe" :variant="ITypographyVariant.h2" class="mb-6 text-center font-weight-bold" />

          <BaseInputTextFields
            v-model="form.password"
            label="Mot de passe"
            variant="outlined"
            type="password"
            class="mb-4"
            required
            name="new-password"
            autocomplete="new-password"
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

          <div class="d-flex flex-column ga-2 mb-2">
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

          <!-- CGU : acceptation obligatoire pour envoyer la demande (vérifiée aussi par le serveur). -->
          <v-checkbox v-model="form.acceptCgu" color="primary" hide-details density="compact" class="mt-4">
            <template #label>
              <span class="text-body-2">
                J'ai lu et j'accepte les
                <router-link :to="{ name: RouteName.CGU }" target="_blank" class="text-primary" @click.stop>conditions générales d'utilisation</router-link>
              </span>
            </template>
          </v-checkbox>
        </template>

        <div class="d-flex justify-space-between align-center mt-8">
          <BaseBtnPrimary
            v-if="stepIndex > 0"
            variant="text"
            text="Précédent"
            :prepend-icon="mdiArrowLeft"
            :disabled="authStore.isLoading"
            @click="goPrevious"
          />
          <span v-else />
          <BaseBtnPrimary
            :text="step === 'password' ? 'Créer mon compte' : 'Continuer'"
            :append-icon="step === 'password' ? undefined : mdiArrowRight"
            :loading="authStore.isLoading"
            :disabled="step === 'identity' ? !canGoNextFromIdentity : !canSubmitPassword"
            type="submit"
          />
        </div>
      </v-form>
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
import { authService } from '@/services/authService'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import {
  mdiAccountLockOutline,
  mdiArrowLeft,
  mdiArrowRight,
  mdiCheckCircle,
  mdiCircleOutline,
  mdiEmailCheckOutline
} from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const authStore = useAuthStore()
const loaderStore = useLoaderStore()
const modalStore = useModalStore()
const { homeRoute } = useHomeRoute()

const openAuthModal = async () => {
  const AuthModal = (await import('@/components/app/AuthModal.vue')).default
  modalStore.open({ component: AuthModal })
}

const checkingEnabled = ref(true)
const registrationsEnabled = ref(true)

type Step = 'identity' | 'password' | 'sent'
const step = ref<Step>('identity')
const stepIndex = computed(() => (step.value === 'password' ? 1 : 0))

const form = ref({
  acceptCgu: false,
  email: '',
  firstName: '',
  lastName: '',
  username: '',
  password: '',
  confirmPassword: ''
})


const identityError = ref('')

const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{3,10}$/
const usernameChecking = ref(false)
const usernameAvailable = ref<boolean | null>(null)
const usernameError = ref('')
let usernameCheckTimeout: ReturnType<typeof setTimeout> | null = null

const onUsernameInput = () => {
  usernameError.value = ''
  usernameAvailable.value = null
  if (usernameCheckTimeout) clearTimeout(usernameCheckTimeout)

  const username = form.value.username
  if (!USERNAME_PATTERN.test(username)) return

  usernameCheckTimeout = setTimeout(async () => {
    usernameChecking.value = true
    try {
      const { available } = await authService.checkUsername(username)
      // La saisie a pu changer pendant l'appel réseau : n'applique le résultat que s'il concerne
      // toujours le texte actuellement affiché, sinon un résultat obsolète écraserait le suivant.
      if (form.value.username !== username) return
      usernameAvailable.value = available
      if (!available) usernameError.value = "Ce nom d'utilisateur est déjà pris"
    } finally {
      if (form.value.username === username) usernameChecking.value = false
    }
  }, 400)
}

onBeforeUnmount(() => {
  if (usernameCheckTimeout) clearTimeout(usernameCheckTimeout)
})

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const canGoNextFromIdentity = computed(() => {
  return (
    EMAIL_PATTERN.test(form.value.email.trim()) &&
    form.value.firstName.trim().length > 0 &&
    form.value.lastName.trim().length > 0 &&
    USERNAME_PATTERN.test(form.value.username) &&
    usernameAvailable.value !== false
  )
})

const hasMinLength = computed(() => form.value.password.length >= 8)
const hasUppercase = computed(() => /[A-Z]/.test(form.value.password))
const passwordMismatch = computed(
  () => form.value.confirmPassword.length > 0 && form.value.password !== form.value.confirmPassword
)
const canSubmitPassword = computed(
  () => hasMinLength.value && hasUppercase.value && form.value.password === form.value.confirmPassword && form.value.acceptCgu
)

const goPrevious = () => {
  step.value = 'identity'
}

const sentEmail = ref('')
const awaitingApproval = ref(true)

const goNext = async () => {
  if (step.value === 'identity') {
    if (!canGoNextFromIdentity.value) {
      identityError.value = 'Merci de compléter tous les champs correctement'
      return
    }
    identityError.value = ''
    step.value = 'password'
    return
  }

  if (!canSubmitPassword.value) return

  const result = await authStore.register({
    email: form.value.email.trim(),
    firstName: form.value.firstName.trim(),
    lastName: form.value.lastName.trim(),
    username: form.value.username,
    acceptCgu: form.value.acceptCgu,
    password: form.value.password
  })

  if (result.success) {
    sentEmail.value = result.email
    awaitingApproval.value = result.awaitingApproval
    step.value = 'sent'
  }
}

const resendCooldown = ref(0)
const isResending = ref(false)
const resendError = ref('')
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
  isResending.value = true
  resendError.value = ''
  try {
    const result = await authStore.resendConfirmation(sentEmail.value)
    if (result.success) {
      startResendCooldown(60)
    } else {
      resendError.value = result.error ?? "Le renvoi de l'email a échoué"
      if (result.retryAfterSeconds) startResendCooldown(result.retryAfterSeconds)
    }
  } finally {
    isResending.value = false
  }
}

onBeforeUnmount(() => {
  if (resendInterval) clearInterval(resendInterval)
})

watch(step, (newStep) => {
  if (newStep === 'sent') startResendCooldown(60)
})

onMounted(async () => {
  loaderStore.hide()
  try {
    const { enabled } = await authService.getRegistrationsEnabled()
    registrationsEnabled.value = enabled
  } catch {
    // En cas d'échec de la vérification, on laisse tenter l'inscription plutôt que de bloquer
    // à tort : le backend revalidera de toute façon `registrations_enabled` au submit.
    registrationsEnabled.value = true
  } finally {
    checkingEnabled.value = false
  }
})
</script>
