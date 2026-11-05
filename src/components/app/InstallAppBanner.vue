<template>
  <!-- Bandeau d'installation de l'app (mobile), juste au-dessus du bottom nav. Android/Chrome :
       "Installer" ouvre la vraie fenêtre d'installation. iOS (aucune API) : "Installer" affiche le
       geste à faire dans le navigateur. Cf. useInstallPrompt.ts. -->
  <transition name="install-banner">
    <div v-if="visible" class="install-banner" :style="{ bottom: bannerBottom }" role="dialog" aria-label="Installer l'application">
      <button type="button" class="install-banner__close" aria-label="Fermer" @click="dismiss()">
        <v-icon :icon="mdiClose" size="18" />
      </button>

      <template v-if="!showIosSteps">
        <div class="d-flex align-center ga-3">
          <img src="/icons/icon-192.png" alt="" class="install-banner__icon" />
          <div class="flex-grow-1" style="min-width: 0">
            <div class="install-banner__title">Installer Photo Map</div>
            <div class="install-banner__subtitle">Accès direct depuis votre écran d'accueil, en plein écran.</div>
          </div>
        </div>
        <v-btn color="primary" variant="flat" rounded="pill" block class="mt-3 text-none" :loading="isPrompting" @click="install()">
          Installer l'application
        </v-btn>
      </template>

      <!-- iOS : pas d'installation programmable, on montre le geste en deux étapes. -->
      <template v-else>
        <div class="install-banner__title mb-3">Ajouter à l'écran d'accueil</div>
        <div class="install-banner__step">
          <span class="install-banner__step-num">1</span>
          <span>Touchez</span>
          <v-icon :icon="mdiExportVariant" size="20" color="primary" />
          <span><strong>Partager</strong> dans la barre du navigateur</span>
        </div>
        <div class="install-banner__step">
          <span class="install-banner__step-num">2</span>
          <span>Choisissez</span>
          <v-icon :icon="mdiPlusBoxOutline" size="20" color="primary" />
          <span><strong>Sur l'écran d'accueil</strong></span>
        </div>
      </template>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { useInstallPrompt } from '@/composables/utils/useInstallPrompt'
import { useMobileProfileTabsOffset } from '@/composables/utils/useProfileNavItems'
import { useAuthStore } from '@/stores/authStore'
import { mdiClose, mdiExportVariant, mdiPlusBoxOutline } from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'

// Après une fermeture, le bandeau ne revient pas avant ce délai.
const DISMISS_DURATION_MS = 14 * 24 * 60 * 60 * 1000
const DISMISS_STORAGE_KEY = 'photomap.installBanner.dismissedAt'
// Laisse la page s'afficher avant de proposer l'installation.
const SHOW_DELAY_MS = 3000

const { mobile } = useDisplay()
const authStore = useAuthStore()
const mobileProfileTabsOffset = useMobileProfileTabsOffset()
const { canPromptNatively, isIosDevice, isAlreadyInstalled, promptInstall } = useInstallPrompt()

const delayElapsed = ref(false)
const dismissed = ref(false)
const showIosSteps = ref(false)
const isPrompting = ref(false)
let delayTimer: ReturnType<typeof setTimeout> | null = null

const wasDismissedRecently = () => {
  try {
    const value = Number(localStorage.getItem(DISMISS_STORAGE_KEY))
    return !!value && Date.now() - value < DISMISS_DURATION_MS
  } catch {
    return false
  }
}

const visible = computed(
  () =>
    mobile.value &&
    delayElapsed.value &&
    !dismissed.value &&
    !isAlreadyInstalled.value &&
    (canPromptNatively.value || isIosDevice)
)

// Au-dessus du bottom nav (56px) et de AppProfileMobileTabs.vue quand elle est affichée — les deux
// n'existent que connecté ; sinon, au bas de l'écran.
const bannerBottom = computed(() =>
  authStore.isAuthenticated
    ? `${56 + mobileProfileTabsOffset.value + 8}px`
    : 'calc(12px + env(safe-area-inset-bottom))'
)

const dismiss = () => {
  dismissed.value = true
  try {
    localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()))
  } catch {
    // stockage indisponible (navigation privée…) : le bandeau reviendra à la prochaine visite
  }
}

const install = async () => {
  if (canPromptNatively.value) {
    isPrompting.value = true
    try {
      await promptInstall()
    } finally {
      isPrompting.value = false
    }
    // Accepté : `isAlreadyInstalled` masque le bandeau. Refusé : on ne le repropose pas tout de suite.
    if (!isAlreadyInstalled.value) dismiss()
    return
  }
  showIosSteps.value = true
}

onMounted(() => {
  if (wasDismissedRecently()) {
    dismissed.value = true
    return
  }
  delayTimer = setTimeout(() => (delayElapsed.value = true), SHOW_DELAY_MS)
})

onBeforeUnmount(() => {
  if (delayTimer) clearTimeout(delayTimer)
})
</script>

<style scoped>
.install-banner {
  position: fixed;
  left: 12px;
  right: 12px;
  z-index: 1500;
  max-width: 480px;
  margin: 0 auto;
  padding: 16px;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-lg);
}

.install-banner__close {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  -webkit-tap-highlight-color: transparent;
}

.install-banner__icon {
  width: 52px;
  height: 52px;
  flex-shrink: 0;
  border-radius: var(--pm-radius-lg);
  box-shadow: var(--pm-shadow-md);
}

.install-banner__title {
  padding-right: 28px;
  font-size: var(--pm-text-lg);
  font-weight: 700;
}

.install-banner__subtitle {
  margin-top: 2px;
  font-size: var(--pm-text-sm);
  line-height: 1.35;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.install-banner__step {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 6px 0;
  font-size: var(--pm-text-md);
}

.install-banner__step-num {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-xs);
  font-weight: 700;
  background: rgb(var(--v-theme-primary));
}

.install-banner-enter-active {
  transition:
    transform 0.4s cubic-bezier(0.34, 1.3, 0.64, 1),
    opacity 0.25s ease-out;
}

.install-banner-leave-active {
  transition:
    transform 0.2s ease-in,
    opacity 0.2s ease-in;
}

.install-banner-enter-from,
.install-banner-leave-to {
  opacity: 0;
  transform: translateY(40px);
}
</style>
