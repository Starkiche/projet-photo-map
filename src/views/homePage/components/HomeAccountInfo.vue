<template>
  <!-- Paramètres › Informations générales : identité du compte (photo, nom affiché, pseudo), puis
       identifiants (nom d'utilisateur, e-mail, mot de passe). Styles : settingsSections.scss. -->
  <section class="settings-section">
    <header class="settings-section__header">
      <span class="settings-section__icon"><v-icon :icon="mdiAccountCogOutline" size="24" /></span>
      <div>
        <h2 class="settings-section__title">Informations générales</h2>
        <p class="settings-section__subtitle">Vos identifiants de connexion à Photo Map.</p>
      </div>
    </header>

    <div v-if="isLoading && !account" class="d-flex justify-center py-6">
      <v-progress-circular indeterminate color="primary" size="28" />
    </div>

    <template v-else-if="account">
      <!-- Carte d'identité -->
      <div class="settings-card account-identity">
        <v-avatar size="64" :color="avatarUrl ? undefined : 'primary'">
          <v-img alt="" v-if="avatarUrl" :src="avatarUrl" cover />
          <span v-else class="pm-text-2xl font-weight-bold text-white">{{ initial }}</span>
        </v-avatar>
        <div class="account-identity__text">
          <div class="account-identity__name">{{ displayName || account.username }}</div>
          <div class="account-identity__username">@{{ account.username }}</div>
        </div>
      </div>

      <div class="settings-card-label">Identifiants</div>
      <div class="settings-card">
        <div class="settings-item">
          <span class="settings-item__icon"><v-icon :icon="mdiAccountOutline" size="20" /></span>
          <span class="settings-item__text">
            <span class="settings-item__label">Nom d'utilisateur</span>
            <span class="settings-item__value">{{ account.username }}</span>
          </span>
          <span class="settings-item__badge">Non modifiable</span>
        </div>
        <div class="settings-item">
          <span class="settings-item__icon"><v-icon :icon="mdiEmailOutline" size="20" /></span>
          <span class="settings-item__text">
            <span class="settings-item__label">Adresse e-mail</span>
            <span class="settings-item__value">{{ account.email || 'Non renseignée' }}</span>
          </span>
        </div>
        <button type="button" class="settings-item" @click="openChangePassword">
          <span class="settings-item__icon"><v-icon :icon="mdiLockOutline" size="20" /></span>
          <span class="settings-item__text">
            <span class="settings-item__label">Mot de passe</span>
            <!-- Compte créé avec Google, sans mot de passe : on peut en créer un. -->
            <span class="settings-item__value">{{ hasNoPassword ? 'Aucun : connexion avec Google' : '••••••••' }}</span>
          </span>
          <span class="settings-item__action">{{ hasNoPassword ? 'Créer' : 'Modifier' }}</span>
          <v-icon :icon="mdiChevronRight" size="20" class="settings-item__chevron" />
        </button>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { useMeAccount } from '@/composables/users/useMeAccount'
import type { MeAccount } from '@/services/usersService'
import { usersService } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { mdiAccountCogOutline, mdiAccountOutline, mdiChevronRight, mdiEmailOutline, mdiLockOutline } from '@mdi/js'
import { computed, onMounted, ref } from 'vue'
import ModalChangePassword from './ModalChangePassword.vue'

const modalStore = useModalStore()
const authStore = useAuthStore()
const hasNoPassword = computed(() => authStore.user?.hasPassword === false)
const { isLoading, fetchAccount } = useMeAccount()

const account = ref<MeAccount | null>(null)
const displayName = ref('')
const avatarUrl = ref<string | undefined>()
const initial = computed(() => (displayName.value || account.value?.username || '?').charAt(0).toUpperCase())

const load = async () => {
  account.value = await fetchAccount()
  // Photo et nom affiché pour la carte d'identité (sans bloquer l'affichage des identifiants).
  if (authStore.currentUsername) {
    usersService
      .getByUsername(authStore.currentUsername)
      .then((profile) => {
        displayName.value = profile.displayName ?? ''
        avatarUrl.value = profile.avatarUrl
      })
      .catch(() => {})
  }
}

const openChangePassword = () => {
  modalStore.open({ component: ModalChangePassword })
}

onMounted(load)
</script>

<style scoped>
.account-identity {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 18px;
  background: linear-gradient(135deg, rgba(var(--v-theme-primary), var(--pm-alpha-12)), rgba(var(--v-theme-primary), var(--pm-alpha-4)));
}

.account-identity__text {
  min-width: 0;
}

.account-identity__name {
  font-size: var(--pm-text-xl);
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.account-identity__username {
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
