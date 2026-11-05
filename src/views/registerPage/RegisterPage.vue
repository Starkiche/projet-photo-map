<template>
  <!-- Inscription en écran partagé : à gauche un grand visuel (photos qui se succèdent en fondu, cf.
       `slides`), à droite le formulaire. Sur mobile, le visuel devient un bandeau au-dessus. -->
  <div class="register">
    <aside class="register-visual">
      <img
        v-for="(src, i) in slides"
        :key="src"
        :src="src"
        alt=""
        class="register-visual__img"
        :class="{ 'register-visual__img--active': i === slideIndex }"
      />
      <div class="register-visual__shade" />
      <!-- Retour posé sur la photo : pastille en verre dépoli. -->
      <button type="button" class="register-visual__back" @click="goBack">
        <v-icon :icon="mdiArrowLeft" size="18" />
        Retour
      </button>
      <div class="register-visual__content">
        <h2 class="register-visual__title">Vos souvenirs méritent une carte</h2>
        <ul class="register-visual__perks">
          <li v-for="perk in perks" :key="perk.text">
            <v-icon :icon="perk.icon" size="20" />
            {{ perk.text }}
          </li>
        </ul>
      </div>
    </aside>

    <div class="register-panel">
      <header class="register-panel__top">
        <router-link :to="{ name: RouteName.LANDING }" class="register-panel__logo" aria-label="Photo Map, présentation">
          <img :src="logoImage" alt="Photo Map" />
        </router-link>
        <BaseBtnPrimary
          v-if="step !== 'sent'"
          text="Se connecter"
          variant="outlined"
          class="register-panel__login"
          @click="openAuthModal"
        />
      </header>

      <div class="register-panel__body">
    <template v-if="checkingEnabled">
      <v-skeleton-loader type="text, text, button" class="w-100" />
    </template>

    <template v-else-if="!registrationsEnabled">
      <div class="d-flex flex-column align-center text-center pa-6">
        <v-icon :icon="mdiAccountLockOutline" size="48" color="grey" class="mb-4" />
        <BaseTypography :variant="ITypographyVariant.h2" text="Inscriptions fermées" class="register-title mb-2" />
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
          <BaseTypography :variant="ITypographyVariant.h2" text="Demande envoyée" class="register-title mb-2" />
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
          <BaseTypography :variant="ITypographyVariant.h2" text="Vérifiez votre boîte mail" class="register-title mb-2" />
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

    <!-- Inscription avec Google : dernière étape, pseudo + CGU (prénom, nom, email viennent de Google). -->
    <template v-else-if="step === 'google' && googleSignup">
      <h1 class="register-title">Bienvenue{{ googleSignup.firstName ? `, ${googleSignup.firstName}` : '' }} !</h1>
      <p class="register-lead">Dernière étape : choisissez votre nom d'utilisateur.</p>

      <div class="google-account">
        <svg viewBox="0 0 48 48" class="google-account__logo" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
        <span class="google-account__text">
          <strong>{{ [googleSignup.firstName, googleSignup.lastName].filter(Boolean).join(' ') || googleSignup.email }}</strong>
          <small>{{ googleSignup.email }}</small>
        </span>
      </div>

      <BaseAlert v-if="authStore.error" type="error" rounded="lg" class="mb-4 w-100">
        <template #alertText>
          <BaseTypography :variant="ITypographyVariant.body2" :text="authStore.error" />
        </template>
      </BaseAlert>

      <v-form class="w-100" @submit.prevent="finishGoogleSignup">
        <BaseInputTextFields
          v-model="form.username"
          label="Nom d'utilisateur"
          variant="outlined"
          class="mb-1"
          required
          name="username"
          autocomplete="username"
          maxlength="15"
          counter="15"
          hint="3 à 15 caractères : lettres, chiffres, - ou _"
          :error-messages="usernameError"
          @update:model-value="onUsernameInput"
        />
        <Transition name="username-chip" mode="out-in">
          <span v-if="usernameChecking" key="checking" class="username-chip">
            <v-progress-circular indeterminate size="14" width="2" />
            Vérification…
          </span>
          <span
            v-else-if="usernameAvailable === true && form.username.length >= 3"
            key="available"
            class="username-chip username-chip--ok"
          >
            <v-icon :icon="mdiCheckCircle" size="16" />
            <strong>@{{ form.username }}</strong> est disponible
          </span>
        </Transition>

        <v-checkbox v-model="form.acceptCgu" color="primary" hide-details density="compact" class="mt-2">
          <template #label>
            <span class="pm-text-xs">
              J'ai lu et j'accepte les
              <router-link :to="{ name: RouteName.CGU }" target="_blank" class="text-primary" @click.stop>conditions générales d'utilisation</router-link>
            </span>
          </template>
        </v-checkbox>

        <div class="d-flex justify-space-between align-center mt-8">
          <BaseBtnPrimary variant="text" text="Annuler" :disabled="authStore.isLoading" @click="cancelGoogleSignup" />
          <BaseBtnPrimary
            text="Créer mon compte"
            :loading="authStore.isLoading"
            :disabled="!canFinishGoogleSignup"
            type="submit"
          />
        </div>
      </v-form>
    </template>

    <template v-else>
      <h1 class="register-title">Créez votre compte</h1>
      <p class="register-lead">Gratuit, sans publicité, en deux étapes.</p>

      <!-- Étapes nommées (au lieu d'une barre de progression) : la 1re, déjà remplie, se coche. -->
      <ol class="register-steps">
        <li
          v-for="(label, i) in STEP_LABELS"
          :key="label"
          class="register-steps__item"
          :class="{ 'register-steps__item--active': i === stepIndex, 'register-steps__item--done': i < stepIndex }"
        >
          <span class="register-steps__dot">
            <v-icon v-if="i < stepIndex" :icon="mdiCheck" size="14" />
            <template v-else>{{ i + 1 }}</template>
          </span>
          {{ label }}
        </li>
      </ol>

      <BaseAlert v-if="authStore.error" type="error" rounded="lg" class="mb-4 w-100">
        <template #alertText>
          <BaseTypography :variant="ITypographyVariant.body2" :text="authStore.error" />
        </template>
      </BaseAlert>

      <v-form class="w-100" @submit.prevent="goNext">
        <template v-if="step === 'identity'">
          <!-- Inscription avec Google (rien si l'ID client n'est pas configuré). -->
          <template v-if="googleClientId">
            <GoogleSignInButton text="signup_with" @credential="handleGoogle" />
            <div class="register-or"><span>ou avec votre email</span></div>
          </template>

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
            maxlength="15"
            counter="15"
            hint="3 à 15 caractères : lettres, chiffres, - ou _"
            :error-messages="usernameError"
            @update:model-value="onUsernameInput"
          />
          <!-- Disponibilité du nom : pastille grise pendant la vérification, verte (avec le nom) s'il
               est libre. Pris : message d'erreur du champ, au-dessus. -->
          <Transition name="username-chip" mode="out-in">
            <span v-if="usernameChecking" key="checking" class="username-chip">
              <v-progress-circular indeterminate size="14" width="2" />
              Vérification…
            </span>
            <span
              v-else-if="usernameAvailable === true && form.username.length >= 3"
              key="available"
              class="username-chip username-chip--ok"
            >
              <v-icon :icon="mdiCheckCircle" size="16" />
              <strong>@{{ form.username }}</strong> est disponible
            </span>
          </Transition>

          <BaseTypography v-if="identityError" :text="identityError" :variant="ITypographyVariant.caption" class="text-red mt-2 d-block" />
        </template>

        <template v-else-if="step === 'password'">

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
              <span class="pm-text-xs">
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
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import '@fontsource-variable/fraunces'
import logoImage from '@/assets/images/app_logo/logo_name.png'
import heroCoverImage from '@/assets/images/welcomePage/couverture_welcome.webp'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import GoogleSignInButton from '@/components/app/GoogleSignInButton.vue'
import { googleClientId } from '@/composables/utils/googleIdentity'
import { consumeReturnTo } from '@/composables/utils/useReturnTo'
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
  mdiAdvertisementsOff,
  mdiArrowLeft,
  mdiArrowRight,
  mdiCheck,
  mdiCheckCircle,
  mdiCircleOutline,
  mdiCloudOutline,
  mdiEmailCheckOutline,
  mdiMapMarkerRadiusOutline
} from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import type { GoogleSignupInfo } from '@/services/authService'

const authStore = useAuthStore()
const loaderStore = useLoaderStore()
const modalStore = useModalStore()
const { homeRoute } = useHomeRoute()

const openAuthModal = async () => {
  const AuthModal = (await import('@/components/app/AuthModal.vue')).default
  modalStore.open({ component: AuthModal })
}

// --- Visuel de gauche : photos déposées dans assets/images/inscription (ramassées automatiquement,
// dans l'ordre des noms de fichiers), qui se succèdent en fondu. Dossier vide : la couverture de
// /bienvenue. ---
const slideFiles = import.meta.glob<string>('@/assets/images/inscription/*.{jpg,jpeg,png,webp}', {
  eager: true,
  import: 'default'
})
const slides = Object.keys(slideFiles).length
  ? Object.keys(slideFiles)
      .sort()
      .map((path) => slideFiles[path]!)
  : [heroCoverImage]
const slideIndex = ref(0)
let slideTimer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  if (slides.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  slideTimer = setInterval(() => (slideIndex.value = (slideIndex.value + 1) % slides.length), 6000)
})
onBeforeUnmount(() => {
  if (slideTimer) clearInterval(slideTimer)
})

const perks = [
  { icon: mdiMapMarkerRadiusOutline, text: 'Vos photos rangées en albums et sur la carte' },
  { icon: mdiCloudOutline, text: '10 Go offerts pour vos photos et vidéos' },
  { icon: mdiAdvertisementsOff, text: 'Aucune publicité, nulle part' }
]

const STEP_LABELS = ['Vous', 'Mot de passe']

// Retour : à l'étape 2, on revient à l'étape 1 ; sinon page précédente du site, ou /bienvenue si on
// est arrivé directement sur l'inscription (lien partagé, onglet neuf).
const goBack = () => {
  if (step.value === 'password') return goPrevious()
  if (step.value === 'google') return cancelGoogleSignup()
  if (window.history.state?.back) router.back()
  else router.push({ name: RouteName.LANDING })
}

const checkingEnabled = ref(true)
const registrationsEnabled = ref(true)

type Step = 'identity' | 'password' | 'google' | 'sent'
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

const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{3,15}$/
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


// --- Inscription avec Google : le bouton (ici ou dans la fenêtre de connexion) connecte un compte
// existant, sinon ouvre l'étape « pseudo + CGU » (`step = 'google'`, infos gardées par authStore). ---
const route = useRoute()
const googleSignup = ref<GoogleSignupInfo | null>(null)

const startGoogleStep = () => {
  googleSignup.value = authStore.pendingGoogleSignup()
  if (!googleSignup.value) return
  authStore.clearError()
  form.value.username = googleSignup.value.suggestedUsername
  form.value.acceptCgu = false
  step.value = 'google'
  if (form.value.username) onUsernameInput()
}

const handleGoogle = async (credential: string) => {
  const result = await authStore.loginWithGoogle(credential)
  if (result.success) router.push(consumeReturnTo() ?? homeRoute())
  else if ('needsProfile' in result) startGoogleStep()
}

const cancelGoogleSignup = () => {
  authStore.clearGoogleSignup()
  googleSignup.value = null
  form.value.username = ''
  usernameAvailable.value = null
  step.value = 'identity'
}

const canFinishGoogleSignup = computed(
  () => USERNAME_PATTERN.test(form.value.username) && usernameAvailable.value !== false && form.value.acceptCgu
)

const finishGoogleSignup = async () => {
  if (!canFinishGoogleSignup.value) return
  const result = await authStore.completeGoogleSignup(form.value.username, form.value.acceptCgu)
  if (!result.success) return
  if (result.awaitingApproval) {
    sentEmail.value = result.email ?? googleSignup.value?.email ?? ''
    awaitingApproval.value = true
    step.value = 'sent'
    return
  }
  router.push(consumeReturnTo() ?? homeRoute())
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
  // Arrivée depuis la fenêtre de connexion après « Continuer avec Google » (nouveau compte).
  if (route.query.google) startGoogleStep()
  // Pas d'erreur héritée d'une autre page (ex. échec de connexion juste avant).
  authStore.clearError()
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

<style scoped>
.register {
  display: grid;
  grid-template-columns: minmax(0, 46fr) minmax(0, 54fr);
  min-height: 100vh;
}

/* ---------- Visuel ---------- */
/* Reste à l'écran pendant que le formulaire défile (étape mot de passe plus longue). */
.register-visual {
  position: sticky;
  top: 0;
  height: calc(100vh - 32px);
  margin: 16px 0 16px 16px;
  overflow: hidden;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-pmForestDeep));
}

/* Photos superposées : l'active apparaît en fondu, et avance très lentement (zoom). */
.register-visual__img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  scale: 1.08;
  transition:
    opacity 1.4s ease,
    scale 7s ease-out;
}

.register-visual__img--active {
  opacity: 1;
  scale: 1;
}

.register-visual__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(var(--v-theme-pmBlack), var(--pm-alpha-12)) 30%, rgba(var(--v-theme-pmForestDeep), var(--pm-alpha-75)) 100%);
}

.register-visual__content {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 40px 44px 44px;
  color: rgb(var(--v-theme-pmWhite));
}

.register-visual__title {
  max-width: 460px;
  margin: 0;
  font-family: 'Fraunces Variable', Georgia, serif;
  font-size: clamp(2.2rem, 3.4vw, 3.2rem) !important;
  font-weight: 700;
  line-height: 1.06 !important;
  letter-spacing: -0.02em;
}

.register-visual__perks {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 22px 0 0;
  padding: 0;
  list-style: none;
  font-size: var(--pm-text-lg);
  font-weight: 500;
}

.register-visual__perks li {
  display: flex;
  align-items: center;
  gap: 10px;
}

.register-visual__perks .v-icon {
  color: rgb(var(--v-theme-pmLeaf));
}

/* ---------- Formulaire ---------- */
.register-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 28px clamp(24px, 5vw, 72px) 48px;
}

.register-panel__top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}

.register-panel__logo img {
  display: block;
  height: 34px;
}

/* Retour : pastille en verre dépoli posée en haut à gauche de la photo. */
.register-visual__back {
  position: absolute;
  z-index: 1;
  top: 20px;
  left: 20px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px 8px 12px;
  border: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-35));
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  backdrop-filter: blur(10px);
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-md);
  font-weight: 600;
  transition: background 0.2s ease;
}

.register-visual__back:hover {
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-35));
}

.register-panel__login {
  border-radius: var(--pm-radius-pill) !important;
}

.register-panel__body {
  width: 100%;
  max-width: 460px;
  margin: auto;
  padding-top: 40px;
}

/* Titres en Fraunces, comme /bienvenue (!important : typography.scss impose police et taille des
   h1 / h2 et des classes text-*). */
.register-title {
  margin: 0;
  font-family: 'Fraunces Variable', Georgia, serif !important;
  font-size: clamp(2rem, 3vw, 2.5rem) !important;
  font-weight: 700 !important;
  line-height: 1.1 !important;
  letter-spacing: -0.02em;
}

.register-lead {
  margin: 8px 0 0;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.register-steps {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 28px 0 28px;
  padding: 0;
  list-style: none;
}

.register-steps__item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--pm-text-md);
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-50));
}

/* Trait entre les deux étapes. */
.register-steps__item + .register-steps__item::before {
  content: '';
  width: 32px;
  height: 2px;
  margin-right: 4px;
  border-radius: 2px;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-18));
}

.register-steps__dot {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  font-size: var(--pm-text-sm);
  font-weight: 800;
}

.register-steps__item--active,
.register-steps__item--done {
  color: rgb(var(--v-theme-on-surface));
}

.register-steps__item--active .register-steps__dot,
.register-steps__item--done .register-steps__dot {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

/* ---------- Disponibilité du nom d'utilisateur ---------- */
.username-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 4px 0 12px;
  padding: 5px 12px 5px 8px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  font-size: var(--pm-text-sm);
  font-weight: 500;
}

.username-chip--ok {
  background: rgba(var(--v-theme-success), var(--pm-alpha-12));
  color: rgb(var(--v-theme-success));
  box-shadow: var(--pm-ring);
}

.username-chip--ok strong {
  font-weight: 700;
}

.username-chip-enter-active {
  transition:
    opacity 0.2s ease,
    scale 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.username-chip-leave-active {
  transition: opacity 0.12s ease;
}

.username-chip-enter-from {
  opacity: 0;
  scale: 0.85;
}

.username-chip-leave-to {
  opacity: 0;
}

/* ---------- Google ---------- */
/* Séparation entre le bouton Google et le formulaire classique. */
.register-or {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 18px 0 22px;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-50));
}

.register-or::before,
.register-or::after {
  content: '';
  flex: 1;
  height: 1px;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
}

/* Compte Google utilisé pour l'inscription (rappel en haut de l'étape « pseudo + CGU »). */
.google-account {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 24px 0 22px;
  padding: 12px 16px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-surface));
}

.google-account__logo {
  flex-shrink: 0;
  width: 26px;
  height: 26px;
}

.google-account__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.google-account__text strong {
  font-weight: 700;
}

.google-account__text small {
  overflow: hidden;
  text-overflow: ellipsis;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

/* ---------- Mobile : le visuel devient un bandeau au-dessus du formulaire ---------- */
@media (max-width: 960px) {
  .register {
    grid-template-columns: minmax(0, 1fr);
    min-height: 0;
  }

  .register-visual {
    position: relative;
    height: 240px;
    margin: 0;
    border-radius: 0 0 var(--pm-radius-xl) var(--pm-radius-xl);
  }

  .register-visual__content {
    padding: 24px;
  }

  .register-visual__title {
    font-size: var(--pm-text-3xl) !important;
  }

  .register-visual__perks {
    display: none;
  }

  .register-panel {
    padding: 20px 20px 40px;
  }

  .register-panel__logo img {
    height: 28px;
  }

  .register-panel__body {
    margin: 0 auto;
    padding-top: 8px;
  }

  .register-panel__body .register-title {
    font-size: var(--pm-text-3xl) !important;
  }
}
</style>
