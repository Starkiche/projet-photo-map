<template>
  <!-- Mobile : "liste puis écran", comme les Réglages d'un téléphone. Sans section choisie, une liste
       en groupes arrondis ; toucher une ligne ouvre sa section en plein écran, avec "‹ Paramètres"
       pour revenir. La section ouverte est dans l'URL (?section=...) : le bouton retour du
       téléphone ramène aussi à la liste. -->
  <div v-if="mobile" class="settings-mobile">
    <transition :name="activeSection ? 'settings-slide-in' : 'settings-slide-out'" mode="out-in">
      <!-- Liste -->
      <div v-if="!activeSection" key="list" class="px-4 py-5">
        <BaseTypography text="Paramètres" :variant="ITypographyVariant.h2" class="font-weight-bold mb-4" />

        <div class="settings-group pa-4 mb-3">
          <SettingsStorageBar hide-quota-hint />
        </div>

        <!-- Thème : bloc à part, sous le stockage (sur PC : Paramètres du compte › Affichage). -->
        <div class="settings-group settings-theme mb-5">
          <span class="settings-row__icon"><v-icon :icon="mdiThemeLightDark" size="20" color="white" /></span>
          <span class="settings-row__title">Thème</span>
          <DarkModeToggle />
        </div>

        <div class="settings-group-label">Mon compte</div>
        <div class="settings-group mb-5">
          <!-- Liens (et non <button>, qui n'hérite pas des styles de texte) : rendu identique aux
               lignes "Informations", seule la pastille d'icône reste verte. -->
          <router-link
            v-for="item in visibleAccountItems"
            :key="item.value"
            :to="{ query: { section: item.value } }"
            class="settings-row"
            @click="markOpenedFromList"
          >
            <span class="settings-row__icon" :class="{ 'settings-row__icon--gold': item.gold }"><v-icon :icon="item.icon" size="20" color="white" /></span>
            <span class="settings-row__title">{{ item.title }}</span>
            <v-icon :icon="mdiChevronRight" size="20" class="settings-row__chevron" />
          </router-link>
        </div>

        <div class="settings-group-label">Informations</div>
        <div class="settings-group mb-6">
          <router-link v-for="link in infoLinks" :key="link.title" :to="link.to" class="settings-row">
            <span class="settings-row__icon settings-row__icon--muted"><v-icon :icon="link.icon" size="20" color="white" /></span>
            <span class="settings-row__title">{{ link.title }}</span>
            <v-icon :icon="mdiChevronRight" size="20" class="settings-row__chevron" />
          </router-link>
        </div>

        <PmBtn variant="outline" tone="danger" text="Se déconnecter" block :icon="mdiLogout" @click="onLogout" />
      </div>

      <!-- Écran d'une section -->
      <div v-else key="detail" class="settings-detail">
        <div class="settings-detail__header">
          <button type="button" class="settings-detail__back" @click="backToList">
            <v-icon :icon="mdiChevronLeft" size="24" />
            Paramètres
          </button>
        </div>
        <div class="px-4 pb-6">
          <!-- Titre seulement pour les sections qui n'en ont pas déjà un (sinon doublon). -->
          <BaseTypography v-if="sectionTitle" :text="sectionTitle" :variant="ITypographyVariant.h3" class="font-weight-bold mb-4" />
          <HomeAccountInfo v-if="activeSection === 'general'" />
          <SettingsProfileInfo v-else-if="activeSection === 'profile'" />
          <SettingsBadges v-else-if="activeSection === 'badges'" />
          <SettingsStorageDetails v-else-if="activeSection === 'storage'" />
          <SettingsSubscription v-else-if="activeSection === 'subscription'" />
          <SettingsNotifications v-else-if="activeSection === 'notifications'" />
          <SettingsInstallApp v-else-if="activeSection === 'install'" />
          <SettingsAccountOptions v-else />
        </div>
      </div>
    </transition>
  </div>

  <!-- Desktop : menu latéral à gauche, contenu à droite (inchangé). -->
  <div v-else class="settings-page px-5 py-6">
    <div class="d-flex align-center justify-space-between mb-6">
      <BaseTypography text="Paramètres" :variant="ITypographyVariant.h1" class="font-weight-bold" />
      <PmBtn variant="outline" size="sm" text="Retour au profil" :icon="mdiArrowLeft" @click="router.push(homeRoute())" />
    </div>

    <div class="settings-layout">
      <v-list class="settings-sidebar" nav>
        <v-list-item
          v-for="item in visibleAccountItems"
          :key="item.value"
          :active="desktopSection === item.value"
          :prepend-icon="item.icon"
          :title="item.title"
          rounded="lg"
          :color="item.gold ? undefined : 'primary'"
          :class="{ 'settings-sidebar__gold': item.gold }"
          @click="selectDesktopSection(item.value)"
        />
        <v-list-item :prepend-icon="mdiLifebuoy" title="Aide" rounded="lg" color="primary" :to="{ name: RouteName.HELP }" />

        <v-divider class="my-2" />
        <v-list-item :prepend-icon="mdiLogout" title="Se déconnecter" rounded="lg" class="text-error" @click="onLogout" />
      </v-list>

      <div class="settings-content">
        <HomeAccountInfo v-if="desktopSection === 'general'" />
        <SettingsProfileInfo v-else-if="desktopSection === 'profile'" />
        <SettingsBadges v-else-if="desktopSection === 'badges'" />
        <SettingsStorageDetails v-else-if="desktopSection === 'storage'" />
        <SettingsSubscription v-else-if="desktopSection === 'subscription'" />
        <SettingsNotifications v-else-if="desktopSection === 'notifications'" />
        <SettingsInstallApp v-else-if="desktopSection === 'install'" />
        <SettingsAccountOptions v-else />
      </div>
    </div>

    <v-divider class="my-8" />
    <SettingsStorageBar />
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import DarkModeToggle from '@/components/app/DarkModeToggle.vue'
import ModalConfirmLogout from '@/components/app/ModalConfirmLogout.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import HomeAccountInfo from '@/views/homePage/components/HomeAccountInfo.vue'
import SettingsAccountOptions from './components/SettingsAccountOptions.vue'
import SettingsBadges from './components/SettingsBadges.vue'
import SettingsInstallApp from './components/SettingsInstallApp.vue'
import SettingsNotifications from './components/SettingsNotifications.vue'
import SettingsProfileInfo from './components/SettingsProfileInfo.vue'
import SettingsStorageBar from './components/SettingsStorageBar.vue'
import SettingsStorageDetails from './components/SettingsStorageDetails.vue'
import SettingsSubscription from './components/SettingsSubscription.vue'
import { useInstallPrompt } from '@/composables/utils/useInstallPrompt'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import {
  mdiAccountCogOutline,
  mdiArrowLeft,
  mdiBellOutline,
  mdiCellphoneArrowDown,
  mdiLifebuoy,
  mdiChevronLeft,
  mdiChevronRight,
  mdiCompassOutline,
  mdiCrownOutline,
  mdiDatabaseOutline,
  mdiEmailOutline,
  mdiLogout,
  mdiPencilOutline,
  mdiScaleBalance,
  mdiShieldAccountOutline,
  mdiThemeLightDark,
  mdiTrophyOutline
} from '@mdi/js'
import { computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'

const authStore = useAuthStore()
const modalStore = useModalStore()
const loaderStore = useLoaderStore()
const route = useRoute()
const { homeRoute } = useHomeRoute()
const { mobile } = useDisplay()

type SettingsSection = 'general' | 'profile' | 'account' | 'notifications' | 'install' | 'badges' | 'storage' | 'subscription'
const VALID_SECTIONS: SettingsSection[] = ['general', 'profile', 'account', 'notifications', 'install', 'badges', 'storage', 'subscription']

// `gold` : Abonnement (offre Premium), en doré.
const accountItems: { value: SettingsSection; title: string; icon: string; gold?: boolean }[] = [
  { value: 'general', title: 'Informations générales', icon: mdiAccountCogOutline },
  { value: 'profile', title: 'Modifier mon profil', icon: mdiPencilOutline },
  { value: 'account', title: 'Paramètres du compte', icon: mdiShieldAccountOutline },
  { value: 'notifications', title: 'Notifications', icon: mdiBellOutline },
  { value: 'install', title: "Installer l'application", icon: mdiCellphoneArrowDown },
  { value: 'badges', title: 'Badges', icon: mdiTrophyOutline },
  { value: 'storage', title: 'Stockage utilisé', icon: mdiDatabaseOutline },
  { value: 'subscription', title: 'Abonnement', icon: mdiCrownOutline, gold: true }
]

// "Installer l'application" : listée seulement si l'app peut être installée (fenêtre native
// Android/Chrome, ou geste iOS) et ne l'est pas déjà. Accessible quand même par ?section=install.
const { canPromptNatively, isIosDevice, isAlreadyInstalled } = useInstallPrompt()
const visibleAccountItems = computed(() =>
  accountItems.filter((item) => item.value !== 'install' || (!isAlreadyInstalled.value && (canPromptNatively.value || isIosDevice)))
)

const infoLinks = [
  // Centre d'aide (sujets d'aide par catégorie, cf. views/helpPage).
  { title: 'Aide', icon: mdiLifebuoy, to: { name: RouteName.HELP } },
  { title: 'À propos', icon: mdiCompassOutline, to: { name: RouteName.ABOUT } },
  { title: 'Contact', icon: mdiEmailOutline, to: { name: RouteName.CONTACT } },
  { title: 'Mentions légales', icon: mdiScaleBalance, to: { name: RouteName.MENTIONS_LEGALES } },
  { title: "Conditions d'utilisation", icon: mdiScaleBalance, to: { name: RouteName.CGU } }
]

// La section affichée vient de l'URL (?section=...) : liens directs (ex : "compléter mon profil"
// → ?section=profile) et, sur mobile, bouton retour du téléphone qui ramène à la liste.
const activeSection = computed<SettingsSection | null>(() =>
  VALID_SECTIONS.includes(route.query.section as SettingsSection) ? (route.query.section as SettingsSection) : null
)
// Desktop : une section est toujours affichée (la première par défaut).
const desktopSection = computed<SettingsSection>(() => activeSection.value ?? 'general')
// Sections dont le composant affiche déjà son propre titre (Informations générales, Modifier mon profil,
// Paramètres du compte, Badges) : pas de second titre sur leur écran (mobile).
const SECTIONS_WITH_OWN_TITLE: SettingsSection[] = ['general', 'profile', 'account', 'notifications', 'install', 'badges', 'storage', 'subscription']
const sectionTitle = computed(() =>
  activeSection.value && !SECTIONS_WITH_OWN_TITLE.includes(activeSection.value)
    ? (accountItems.find((i) => i.value === activeSection.value)?.title ?? '')
    : ''
)

// Mobile : ouvrir une section ajoute une entrée d'historique, pour que le retour du téléphone
// revienne à la liste. "‹ Paramètres" fait la même chose si on vient de la liste ; sinon (lien
// direct vers une section), il remplace l'URL par la liste.
let openedFromList = false
const markOpenedFromList = () => {
  openedFromList = true
}
const backToList = () => {
  if (openedFromList) {
    openedFromList = false
    router.back()
  } else {
    router.replace({ query: {} })
  }
}
const selectDesktopSection = (section: SettingsSection) => {
  router.replace({ query: { section } })
}

// Un changement de ?section= n'affiche pas l'écran de chargement (router/index.ts) : rien à masquer.
onMounted(() => {
  loaderStore.hide()
})

const onLogout = () => {
  modalStore.open({
    component: ModalConfirmLogout,
    componentProps: {
      onConfirmed: () => {
        authStore.logout()
        router.push({ name: RouteName.LANDING })
      }
    }
  })
}
</script>

<style scoped>
.settings-page {
  max-width: 1000px;
  margin: 0 auto;
}

.settings-layout {
  display: flex;
  align-items: flex-start;
  gap: 32px;
}

.settings-sidebar {
  width: 260px;
  flex-shrink: 0;
}

.settings-content {
  flex: 1 1 auto;
  min-width: 0;
}

/* ---------- Mobile ---------- */

.settings-mobile {
  overflow-x: hidden;
}

.settings-group-label {
  margin: 0 4px 6px;
  font-size: var(--pm-text-xs);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

/* Groupe arrondi de lignes, séparées par un trait fin. */
.settings-group {
  overflow: hidden;
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-surface));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-md);
}

.settings-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 56px;
  padding: 8px 12px 8px 14px;
  color: rgb(var(--v-theme-on-surface));
  text-align: left;
  text-decoration: none;
  -webkit-tap-highlight-color: transparent;
  transition: background 0.15s ease;
}

.settings-row + .settings-row {
  border-top: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.settings-row:active {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.settings-row__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  border-radius: var(--pm-radius-md);
  background: rgb(var(--v-theme-primary));
}

/* Bloc thème : même alignement qu'une ligne de groupe, interrupteur à droite. */
.settings-theme {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 8px 12px 8px 14px;
}

.settings-row__icon--gold {
  background: linear-gradient(135deg, rgb(var(--v-theme-pmGold)), rgb(var(--v-theme-pmGoldLight)));
}

.settings-sidebar__gold {
  color: rgb(var(--v-theme-pmOchre));
}

.settings-sidebar__gold.v-list-item--active {
  color: rgb(var(--v-theme-pmOchre));
}

.settings-sidebar__gold :deep(.v-list-item__overlay) {
  background: rgb(var(--v-theme-pmGold));
}

.settings-row__icon--muted {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-50));
}

.settings-row__title {
  flex: 1 1 auto;
  font-size: var(--pm-text-md);
  font-weight: 600;
}

.settings-row__chevron {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-35));
}

/* En-tête de l'écran d'une section : "‹ Paramètres", collé en haut pendant le défilement. */
.settings-detail__header {
  position: sticky;
  top: 0;
  z-index: 5;
  padding: 8px 8px 4px;
  background: rgb(var(--v-theme-mainBg, var(--v-theme-background)));
}

/* Bouton "‹ Paramètres" : sans fond ni bordure (le style par défaut du navigateur pour <button>
   donnait un fond gris), texte de la couleur du thème — lisible en clair comme en sombre, ce que
   n'était pas le vert primary sur fond sombre. */
.settings-detail__back {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 6px 10px 6px 0;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: none;
  color: rgb(var(--v-theme-on-surface));
  font-size: var(--pm-text-md);
  font-weight: 600;
  outline: none;
  appearance: none;
  -webkit-tap-highlight-color: transparent;
  transition: opacity 0.15s ease;
}

.settings-detail__back:active {
  opacity: var(--pm-alpha-60);
}

/* Glissement liste → section (vers la gauche) et section → liste (vers la droite). */
.settings-slide-in-enter-active,
.settings-slide-in-leave-active,
.settings-slide-out-enter-active,
.settings-slide-out-leave-active {
  transition:
    transform 0.22s ease,
    opacity 0.22s ease;
}

.settings-slide-in-enter-from,
.settings-slide-out-leave-to {
  transform: translateX(40px);
  opacity: 0;
}

.settings-slide-in-leave-to,
.settings-slide-out-enter-from {
  transform: translateX(-40px);
  opacity: 0;
}
</style>
