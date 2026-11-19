<template>
  <!-- Paramètres › Installer l'application : entrée permanente, en plus du bandeau
       InstallAppBanner.vue (qui ne revient que 3 jours après une fermeture). La ligne n'est listée
       que si l'app peut être installée et ne l'est pas encore (SettingsPage.vue). Styles :
       settingsSections.scss. -->
  <section class="settings-section">
    <header class="settings-section__header">
      <span class="settings-section__icon"><v-icon :icon="mdiCellphoneArrowDown" size="24" /></span>
      <div>
        <h2 class="settings-section__title">Installer l'application</h2>
        <p class="settings-section__subtitle">Ajoutez PhotoMap à votre écran d'accueil, comme une application.</p>
      </div>
    </header>

    <!-- Déjà installée (ou installée à l'instant) : lien direct vers la section, par exemple. -->
    <div v-if="isAlreadyInstalled" class="settings-card">
      <div class="settings-item">
        <span class="settings-item__icon"><v-icon :icon="mdiCheckCircleOutline" size="20" /></span>
        <span class="settings-item__text">
          <span class="settings-item__label">PhotoMap est installée</span>
          <span class="settings-item__hint">Ouvrez-la depuis son icône sur votre écran d'accueil.</span>
        </span>
      </div>
    </div>

    <template v-else>
      <div class="settings-card-label">Pourquoi l'installer</div>
      <div class="settings-card">
        <div v-for="benefit in benefits" :key="benefit.label" class="settings-item">
          <span class="settings-item__icon"><v-icon :icon="benefit.icon" size="20" /></span>
          <span class="settings-item__text">
            <span class="settings-item__label">{{ benefit.label }}</span>
            <span class="settings-item__hint">{{ benefit.hint }}</span>
          </span>
        </div>
      </div>

      <!-- Android / Chrome : la vraie fenêtre d'installation du navigateur. -->
      <PmBtn v-if="canPromptNatively" block class="text-none" :icon="mdiCellphoneArrowDown" :loading="isPrompting" @click="install">
        Installer l'application
      </PmBtn>

      <!-- iOS (aucune API d'installation) : le geste à faire dans Safari. -->
      <template v-else-if="isIosDevice">
        <div class="settings-card-label">Comment faire</div>
        <div class="settings-card">
          <div class="settings-item">
            <span class="settings-item__icon"><v-icon :icon="mdiExportVariant" size="20" /></span>
            <span class="settings-item__text">
              <span class="settings-item__label">1. Touchez « Partager »</span>
              <span class="settings-item__hint">Dans la barre du navigateur.</span>
            </span>
          </div>
          <div class="settings-item">
            <span class="settings-item__icon"><v-icon :icon="mdiPlusBoxOutline" size="20" /></span>
            <span class="settings-item__text">
              <span class="settings-item__label">2. Choisissez « Sur l'écran d'accueil »</span>
              <span class="settings-item__hint">PhotoMap apparaît alors parmi vos applications.</span>
            </span>
          </div>
        </div>
      </template>

      <!-- Fenêtre native refusée pendant la visite (le navigateur ne la repropose pas tout de suite) :
           l'installation reste possible depuis le menu du navigateur. -->
      <p v-else class="pm-text-sm text-medium-emphasis px-1">
        Ouvrez le menu de votre navigateur <v-icon :icon="mdiDotsVertical" size="16" /> puis choisissez
        « Installer l'application » ou « Ajouter à l'écran d'accueil ».
      </p>
    </template>
  </section>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import { useInstallPrompt } from '@/composables/utils/useInstallPrompt'
import {
  mdiBellRingOutline,
  mdiCellphoneArrowDown,
  mdiCheckCircleOutline,
  mdiDotsVertical,
  mdiExportVariant,
  mdiFullscreen,
  mdiGestureTap,
  mdiPlusBoxOutline
} from '@mdi/js'
import { ref } from 'vue'

const { canPromptNatively, isIosDevice, isAlreadyInstalled, promptInstall } = useInstallPrompt()

const benefits = [
  { icon: mdiGestureTap, label: 'Accès direct', hint: "Une icône sur votre écran d'accueil, sans passer par le navigateur." },
  { icon: mdiFullscreen, label: 'Plein écran', hint: "Vos photos et vos cartes s'affichent sans la barre du navigateur." },
  {
    icon: mdiBellRingOutline,
    label: 'Notifications',
    // Sur iPhone, Safari ne permet les notifications que depuis l'app installée.
    hint: isIosDevice
      ? "Sur iPhone, les notifications ne marchent que depuis l'app installée."
      : 'Soyez prévenu des nouveaux abonnés, commentaires et j’aime.'
  }
]

const isPrompting = ref(false)
const install = async () => {
  isPrompting.value = true
  try {
    await promptInstall()
  } finally {
    isPrompting.value = false
  }
}
</script>
