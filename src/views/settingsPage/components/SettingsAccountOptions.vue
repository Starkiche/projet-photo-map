<template>
  <!-- Paramètres › Paramètres du compte : confidentialité, affichage, réseau (abonnés /
       abonnements), zone de danger. Le thème (mobile) a son propre bloc dans la liste des
       paramètres (SettingsPage.vue) ; sur PC il est dans la barre de navigation. Styles :
       settingsSections.scss. -->
  <section class="settings-section">
    <header class="settings-section__header">
      <span class="settings-section__icon"><v-icon :icon="mdiShieldAccountOutline" size="24" /></span>
      <div>
        <h2 class="settings-section__title">Paramètres du compte</h2>
        <p class="settings-section__subtitle">Confidentialité, affichage et réseau.</p>
      </div>
    </header>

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
            Vos photos publiques géolocalisées ne seront plus tirées pour le défi du jour. Celles déjà utilisées en
            sont retirées (à minuit pour le défi en cours).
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
    </div>

    <div class="settings-card-label">Affichage</div>
    <div class="settings-card">
      <label class="settings-item settings-item--switch">
        <span class="settings-item__icon"><v-icon :icon="mdiHelpCircleOutline" size="20" /></span>
        <span class="settings-item__text">
          <span class="settings-item__label">Masquer les boutons tutoriel</span>
          <span class="settings-item__hint">Le bouton d'aide (?) présent sur la plupart des pages ne s'affichera plus.</span>
        </span>
        <v-switch
          v-model="hideTutorials"
          color="primary"
          density="compact"
          hide-details
          inset
          class="settings-switch"
          :disabled="isLoading"
          @update:model-value="onToggleHideTutorials"
        />
      </label>
    </div>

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
        <BaseBtnPrimary text="Supprimer mon compte" color="error" variant="outlined" block :prepend-icon="mdiDeleteOutline" @click="openDeleteAccount" />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import ModalDeleteAccount from '@/components/app/ModalDeleteAccount.vue'
import ModalFollowList from '@/views/homePage/components/ModalFollowList.vue'
import { useUpdateProfile } from '@/composables/users/useUpdateProfile'
import { usersService } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import useToast from '@/composables/utils/useToast'
import {
  mdiAccountArrowRightOutline,
  mdiAccountGroup,
  mdiAlertOutline,
  mdiChevronRight,
  mdiDeleteOutline,
  mdiHelpCircleOutline,
  mdiLockOutline,
  mdiMapMarkerQuestionOutline,
  mdiShieldAccountOutline
} from '@mdi/js'
import { onMounted, ref } from 'vue'

const authStore = useAuthStore()
const modalStore = useModalStore()
const toast = useToast()
const { isLoading, updateProfile } = useUpdateProfile()

const isPrivate = ref(false)
const followerCount = ref<number | null>(null)
const followingCount = ref<number | null>(null)
// Source de vérité déjà chargée par authStore.restoreUser() (/api/auth/me) au démarrage de
// l'app — pas de fetch dédié, contrairement à `isPrivate` ci-dessus (qui relit la page profil
// publique car aucune autre requête ne la portait déjà à ce moment-là).
const hideTutorials = ref(authStore.user?.hideTutorials ?? false)
const challengeOptOut = ref(authStore.user?.challengeOptOut ?? false)

onMounted(async () => {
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
  toast.displaySuccess({ message: value ? 'Votre compte est maintenant privé.' : 'Votre compte est maintenant public.', hideCloseButton: true })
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
    message: value ? 'Vos photos ne seront plus utilisées dans le défi.' : 'Vos photos peuvent de nouveau apparaître dans le défi.',
    hideCloseButton: true
  })
}

const onToggleHideTutorials = async (value: boolean | null) => {
  const previous = !value
  const result = await updateProfile({ hideTutorials: !!value })
  if (!result) {
    hideTutorials.value = previous
    return
  }
  // Répercuté dans authStore.user pour que HelpButton.vue (lu partout ailleurs dans l'app) se
  // mette à jour immédiatement, sans attendre un rechargement complet de la page.
  if (authStore.user) authStore.user.hideTutorials = !!value
  toast.displaySuccess({
    message: value ? 'Les boutons tutoriel sont maintenant masqués.' : 'Les boutons tutoriel sont de nouveau affichés.',
    hideCloseButton: true
  })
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
