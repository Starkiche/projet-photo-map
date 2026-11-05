<template>
  <BaseDialog
    card-class="auth-modal-card rounded-xl"
    card-style="width: min(420px, 92vw);"
    title-class="auth-modal-title"
    persistent
  >
    <template #dialog-title>
      <div class="auth-modal-header">
        <v-col class="d-flex justify-center">
          <img :src="logoImage" class="justify-center" id="nav_home_logo" height="110px" alt="photo-map-logo" />
        </v-col>
        <BaseTypography :variant="ITypographyVariant.h2" text="Bon retour !" class="font-weight-bold mt-3" />
        <BaseTypography
          :variant="ITypographyVariant.body2"
          text="Connectez-vous pour retrouver vos albums"
          class="text-medium-emphasis mt-1"
        />
      </div>
    </template>

    <template #dialog-text>
      <div class="auth-modal-body">
        <BaseAlert v-if="authStore.error" type="error" rounded="lg" class="mb-4" closable>
          <template #alertText>
            <BaseTypography :variant="ITypographyVariant.body2" :text="authStore.error" />
          </template>
        </BaseAlert>

        <!-- Connexion avec Google (rien si l'ID client n'est pas configuré). -->
        <template v-if="googleClientId">
          <GoogleSignInButton @credential="handleGoogle" />
          <div class="auth-modal-or"><span>ou</span></div>
        </template>

        <v-form class="d-flex flex-column ga-4" @submit.prevent="handleSubmit">
          <BaseInputTextFields
            v-model="form.username"
            label="Nom d'utilisateur ou email"
            variant="outlined"
            :prepend-inner-icon="mdiAccountOutline"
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
            :prepend-inner-icon="mdiLockOutline"
            required
            name="password"
            autocomplete="current-password"
            @keydown.enter="handleSubmit"
          />

          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Mot de passe oublié ?"
            class="text-primary font-weight-semiBold text-right cursor-pointer"
            @click="goToForgotPassword()"
          />

          <BaseBtnPrimary
            :disabled="authStore.isLoading || !form.username || !form.password"
            :loading="authStore.isLoading"
            class="mt-2"
            size="large"
            block
            rounded="lg"
            text="Connexion"
            @click="handleSubmit()"
          />
          <BaseBtnPrimary
            :disabled="authStore.isLoading"
            variant="text"
            size="small"
            text="Annuler"
            @click="closeModal()"
          />
          <BaseTypography
            :variant="ITypographyVariant.body2"
            text="Pas encore de compte ? <span class='text-primary font-weight-semiBold'>S'inscrire</span>"
            is-html
            class="text-center mt-2 cursor-pointer"
            @click="goToRegister()"
          />
        </v-form>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import GoogleSignInButton from '@/components/app/GoogleSignInButton.vue'
import { googleClientId } from '@/composables/utils/googleIdentity'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { consumeReturnTo } from '@/composables/utils/useReturnTo'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { mdiAccountOutline, mdiLockOutline } from '@mdi/js'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import logoImage from '@/assets/images/app_logo/logo.png'

// Gestion Escape globale pour fermer le modal
const handleEscape = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    closeModal()
  }
}

onMounted(() => {
  // Le message d'erreur est partagé avec l'inscription (authStore) : on ne garde pas celui d'une
  // autre page (ex. « adresse email déjà utilisée » laissé par l'inscription).
  authStore.clearError()
  window.addEventListener('keydown', handleEscape)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleEscape)
})

// `stayOnPage` : connexion depuis une page visible sans compte (album partagé, VisitorBanner.vue) —
// on reste sur cette page au lieu d'aller sur son profil.
const props = defineProps<{ stayOnPage?: boolean }>()

const authStore = useAuthStore()
const { close } = useModalStore()
const { homeRoute } = useHomeRoute()

const form = ref({
  username: '',
  password: ''
})

const closeModal = () => {
  form.value = { username: '', password: '' }
  authStore.clearError()
  close()
}

const goToRegister = () => {
  closeModal()
  router.push({ name: RouteName.REGISTER })
}

const goToForgotPassword = () => {
  closeModal()
  router.push({ name: RouteName.FORGOT_PASSWORD })
}

const handleSubmit = async () => {
  const { username, password } = form.value

  if (!username || !password) {
    return
  }

  const result = await authStore.login(username, password)

  if (result.success) {
    closeModal()
    const returnTo = consumeReturnTo()
    if (props.stayOnPage) return
    // RG : on est redirigé vers son profil une fois connecté (ex: rester sur /inscription après
    // connexion n'a pas de sens) — sauf si on venait d'une page partagée (cf. useReturnTo).
    router.push(returnTo ?? homeRoute())
  }
}

// Connexion avec Google : connecté → même suite qu'une connexion classique ; nouveau compte → page
// d'inscription, étape « pseudo + CGU » (RegisterPage.vue).
const handleGoogle = async (credential: string) => {
  const result = await authStore.loginWithGoogle(credential)
  if (result.success) {
    closeModal()
    const returnTo = consumeReturnTo()
    if (props.stayOnPage) return
    router.push(returnTo ?? homeRoute())
  } else if ('needsProfile' in result) {
    closeModal()
    router.push({ name: RouteName.REGISTER, query: { google: '1' } })
  }
}

defineExpose({
  closeModal
})
</script>

<style scoped>
.auth-modal-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  width: 100%;
}

.auth-modal-logo {
  width: 64px;
  height: 64px;
  object-fit: contain;
  border-radius: var(--pm-radius-lg);
  box-shadow: var(--pm-shadow-md);
}

.auth-modal-body {
  padding: 8px 32px 32px;
}
</style>

<!-- Non scopé, volontairement : VDialog téléporte son contenu (v-card-title compris) hors de
     l'arbre DOM de ce composant, donc un `:deep()` en <style scoped> ne l'atteint jamais malgré
     les apparences — même contrainte déjà rencontrée pour le panneau d'infos EXIF (HomeStats.vue).
     Noms de classes déjà suffisamment spécifiques (`auth-modal-*`) pour rester sans risque de fuite. -->
<style>
/* En-tête centré (logo + titre + sous-titre) et bouton de fermeture en cercle flottant, plutôt
   que la ligne de séparation plate + bouton texte par défaut de BaseDialog. Aucun `dialog-actions`
   utilisé non plus : les boutons vivent dans le corps du formulaire, ce qui évite la seconde
   ligne de séparation en bas. */
.auth-modal-title {
  position: relative;
  flex-direction: column;
  justify-content: center;
  padding: 32px 24px 12px;
  /* La classe `.border-b` de BaseDialog pose border-block-end-* (propriété logique), pas
     border-bottom — les deux doivent être neutralisées pour retirer réellement la ligne. */
  border-bottom: none !important;
  border-block-end-width: 0 !important;
}

.auth-modal-title .v-btn {
  position: absolute;
  top: 12px;
  right: 12px;
  background: rgba(var(--v-theme-black900), var(--pm-alpha-8));
}

.auth-modal-title .v-btn .v-icon {
  color: rgb(var(--v-theme-black900));
}
</style>

<style scoped>
/* Séparation « ou » entre le bouton Google et le formulaire. */
.auth-modal-or {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 16px 0;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-50));
}

.auth-modal-or::before,
.auth-modal-or::after {
  content: '';
  flex: 1;
  height: 1px;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
}
</style>
