<template>
  <!-- Paramètres › Paramètres du compte : confidentialité, affichage, réseau (abonnés /
       abonnements), zone de danger. Le thème : carte « Affichage » sur PC ; sur mobile, son propre bloc
       dans la liste des paramètres (SettingsPage.vue). Styles : settingsSections.scss. -->
  <section class="settings-section">
    <header class="settings-section__header">
      <span class="settings-section__icon"><v-icon :icon="mdiShieldAccountOutline" size="24" /></span>
      <div>
        <h2 class="settings-section__title">Paramètres du compte</h2>
        <p class="settings-section__subtitle">Confidentialité, affichage et réseau.</p>
      </div>
    </header>

    <template v-if="!mobile">
      <div class="settings-card-label">Affichage</div>
      <div class="settings-card">
        <div class="settings-item settings-item--switch">
          <span class="settings-item__icon"><v-icon :icon="mdiThemeLightDark" size="20" /></span>
          <span class="settings-item__text">
            <span class="settings-item__label">Thème</span>
            <span class="settings-item__hint">Clair ou sombre.</span>
          </span>
          <DarkModeToggle />
        </div>
      </div>
    </template>

    <div class="settings-card-label">Confidentialité</div>
    <div class="settings-card">
      <label class="settings-item settings-item--switch">
        <span class="settings-item__icon"><v-icon :icon="mdiLockOutline" size="20" /></span>
        <span class="settings-item__text">
          <span class="settings-item__label">Compte privé</span>
          <span class="settings-item__hint">Les demandes de suivi devront être approuvées par vous.</span>
        </span>
        <v-switch
          v-model="isPrivate"
          color="primary"
          density="compact"
          hide-details
          inset
          class="settings-switch"
          :disabled="isLoading"
          @update:model-value="onTogglePrivate"
        />
      </label>
      <label class="settings-item settings-item--switch">
        <span class="settings-item__icon"><v-icon :icon="mdiMapMarkerQuestionOutline" size="20" /></span>
        <span class="settings-item__text">
          <span class="settings-item__label">Ne pas utiliser mes photos dans le défi</span>
          <span class="settings-item__hint">
            Vos photos publiques géolocalisées ne seront plus tirées pour le défi du jour. Celles déjà utilisées en sont
            retirées (à minuit pour le défi en cours).
          </span>
        </span>
        <v-switch
          v-model="challengeOptOut"
          color="primary"
          density="compact"
          hide-details
          inset
          class="settings-switch"
          :disabled="isLoading"
          @update:model-value="onToggleChallengeOptOut"
        />
      </label>
      <!-- Reconnaissance des personnes sur ses photos (privée, stores/faceScanStore.ts). Désactiver
           efface tout : confirmation d'abord. -->
      <label class="settings-item settings-item--switch">
        <span class="settings-item__icon"><v-icon :icon="mdiFaceRecognition" size="20" /></span>
        <span class="settings-item__text">
          <span class="settings-item__label">Reconnaissance des personnes</span>
          <span class="settings-item__hint">
            Repère les visages de vos photos pour retrouver toutes les photos d’une personne. Analyse faite dans votre
            navigateur ; visages et noms visibles par vous seul.
          </span>
        </span>
        <v-switch
          v-model="facesSwitch"
          color="primary"
          density="compact"
          hide-details
          inset
          class="settings-switch"
          :disabled="!scanStore.status || facesSaving"
          @update:model-value="onToggleFaces"
        />
      </label>
      <RouterLink v-if="facesEnabled" :to="peoplePage" class="settings-item text-decoration-none">
        <span class="settings-item__icon"><v-icon :icon="mdiAccountMultipleOutline" size="20" /></span>
        <span class="settings-item__text">
          <span class="settings-item__label">Gérer mes personnes</span>
          <span v-if="scanStore.status" class="settings-item__hint">
            {{ scanStore.status.people.toLocaleString('fr-FR') }} personne{{ scanStore.status.people > 1 ? 's' : '' }} ·
            {{ scanStore.status.scanned.toLocaleString('fr-FR') }} /
            {{ scanStore.status.total.toLocaleString('fr-FR') }}
            photos analysées
          </span>
        </span>
        <v-icon :icon="mdiChevronRight" size="20" class="settings-item__chevron" />
      </RouterLink>
    </div>

    <v-dialog v-model="confirmDisableFaces" max-width="440">
      <v-card class="pa-4 rounded-xl">
        <div class="pm-text-lg font-weight-bold mb-2">Désactiver la reconnaissance ?</div>
        <p class="pm-text-sm text-medium-emphasis">
          Tous les visages trouvés et toutes vos personnes seront effacés. Vos photos ne sont pas touchées. Vous pourrez
          réactiver la fonction plus tard (vos photos seront alors réanalysées).
        </p>
        <div class="d-flex justify-end ga-2 mt-4">
          <PmBtn variant="text" text="Annuler" @click="confirmDisableFaces = false" />
          <PmBtn tone="danger" text="Désactiver et effacer" :loading="facesSaving" @click="setFaces(false)" />
        </div>
      </v-card>
    </v-dialog>

    <div class="settings-card-label">Mon réseau</div>
    <div class="settings-card">
      <button type="button" class="settings-item" @click="openFollowList('followers')">
        <span class="settings-item__icon"><v-icon :icon="mdiAccountGroup" size="20" /></span>
        <span class="settings-item__text">
          <span class="settings-item__label">Mes abonnés</span>
        </span>
        <span v-if="followerCount !== null" class="settings-item__badge">{{ followerCount }}</span>
        <v-icon :icon="mdiChevronRight" size="20" class="settings-item__chevron" />
      </button>
      <button type="button" class="settings-item" @click="openFollowList('following')">
        <span class="settings-item__icon"><v-icon :icon="mdiAccountArrowRightOutline" size="20" /></span>
        <span class="settings-item__text">
          <span class="settings-item__label">Mes abonnements</span>
        </span>
        <span v-if="followingCount !== null" class="settings-item__badge">{{ followingCount }}</span>
        <v-icon :icon="mdiChevronRight" size="20" class="settings-item__chevron" />
      </button>
    </div>

    <div class="settings-card-label">Zone de danger</div>
    <div class="settings-card settings-card--danger">
      <div class="settings-item">
        <span class="settings-item__icon"><v-icon :icon="mdiAlertOutline" size="20" /></span>
        <span class="settings-item__text">
          <span class="settings-item__label">Supprimer mon compte</span>
          <span class="settings-item__hint">
            Efface définitivement vos albums, photos, adresses, lieux, likes, commentaires et abonnements.
          </span>
        </span>
      </div>
      <div class="px-4 pb-4">
        <PmBtn
          variant="outline"
          tone="danger"
          text="Supprimer mon compte"
          block
          :icon="mdiDeleteOutline"
          @click="openDeleteAccount"
        />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import DarkModeToggle from '@/components/app/DarkModeToggle.vue'
import { mdiThemeLightDark } from '@mdi/js'
import { useDisplay } from 'vuetify'
import ModalDeleteAccount from '@/components/app/ModalDeleteAccount.vue'
import ModalFollowList from '@/views/homePage/components/ModalFollowList.vue'
import { useUpdateProfile } from '@/composables/users/useUpdateProfile'
import { usersService } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import useToast from '@/composables/utils/useToast'
import RouteName from '@/router/RouteName'
import { useFaceScanStore } from '@/stores/faceScanStore'
import {
  mdiAccountArrowRightOutline,
  mdiAccountMultipleOutline,
  mdiFaceRecognition,
  mdiAccountGroup,
  mdiAlertOutline,
  mdiChevronRight,
  mdiDeleteOutline,
  mdiLockOutline,
  mdiMapMarkerQuestionOutline,
  mdiShieldAccountOutline
} from '@mdi/js'
import { computed, onMounted, ref, watch } from 'vue'

const { mobile } = useDisplay()

const authStore = useAuthStore()
const modalStore = useModalStore()
const toast = useToast()
const { isLoading, updateProfile } = useUpdateProfile()

const isPrivate = ref(false)
const followerCount = ref<number | null>(null)
const followingCount = ref<number | null>(null)
// Préférence chargée par authStore.restoreUser() (/api/auth/me) au démarrage de l'app.
const challengeOptOut = ref(authStore.user?.challengeOptOut ?? false)

const scanStore = useFaceScanStore()
const facesEnabled = computed(() => scanStore.enabled)
const facesSaving = ref(false)
const confirmDisableFaces = ref(false)
// État affiché de l'interrupteur : suit l'état enregistré, et y revient si la désactivation est annulée.
const facesSwitch = ref(false)
watch(facesEnabled, (value) => (facesSwitch.value = value), { immediate: true })
watch(confirmDisableFaces, (open) => {
  if (!open) facesSwitch.value = facesEnabled.value
})
const peoplePage = computed(() => ({ name: RouteName.MY_PEOPLE, params: { username: authStore.currentUsername } }))

onMounted(async () => {
  void scanStore.refreshStatus()
  if (!authStore.currentUsername) return
  const profile = await usersService.getByUsername(authStore.currentUsername)
  isPrivate.value = profile.isPrivate
  followerCount.value = profile.followerCount
  followingCount.value = profile.followingCount
})

const onTogglePrivate = async (value: boolean | null) => {
  const previous = !value
  const result = await updateProfile({ isPrivate: !!value })
  if (!result) {
    // Échec (déjà signalé par le toast du composable) : on revient à l'état précédent plutôt que
    // de laisser l'interrupteur mentir sur l'état réellement enregistré côté serveur.
    isPrivate.value = previous
    return
  }
  toast.displaySuccess({
    message: value ? 'Votre compte est maintenant privé.' : 'Votre compte est maintenant public.',
    hideCloseButton: true
  })
}

const onToggleChallengeOptOut = async (value: boolean | null) => {
  const previous = !value
  const result = await updateProfile({ challengeOptOut: !!value })
  if (!result) {
    challengeOptOut.value = previous
    return
  }
  if (authStore.user) authStore.user.challengeOptOut = !!value
  toast.displaySuccess({
    message: value
      ? 'Vos photos ne seront plus utilisées dans le défi.'
      : 'Vos photos peuvent de nouveau apparaître dans le défi.',
    hideCloseButton: true
  })
}

const setFaces = async (value: boolean) => {
  facesSaving.value = true
  try {
    await scanStore.setEnabled(value)
    confirmDisableFaces.value = false
    toast.displaySuccess({
      message: value
        ? 'Reconnaissance activée : vos photos vont être analysées.'
        : 'Reconnaissance désactivée, données effacées.',
      hideCloseButton: true
    })
    // Téléphone : pas toute la photothèque d'un coup (batterie), le reste depuis « Mes photos ».
    if (value) scanStore.start({ maxPhotos: mobile.value ? 30 : undefined })
  } catch (error) {
    toast.displayError({ message: error instanceof Error ? error.message : 'Impossible d’enregistrer, réessayez.' })
  } finally {
    facesSaving.value = false
  }
}

// Activer : tout de suite. Désactiver : confirmation (efface tout) ; l'interrupteur reste allumé d'ici là.
const onToggleFaces = (value: boolean | null) => {
  if (value) void setFaces(true)
  else confirmDisableFaces.value = true
}

const openFollowList = (mode: 'followers' | 'following') => {
  if (!authStore.currentUsername) return
  modalStore.open({
    component: ModalFollowList,
    componentProps: { username: authStore.currentUsername, mode, isOwnProfile: true }
  })
}

const openDeleteAccount = () => {
  modalStore.open({ component: ModalDeleteAccount })
}
</script>

<style scoped>
/* Interrupteur à droite, largeur fixe : alignés d'une ligne à l'autre quelle que soit la longueur
   du texte. */
.settings-item--switch {
  cursor: pointer;
}

.settings-switch {
  flex: 0 0 auto;
  margin-left: auto;
}
</style>
