import { computed, ref } from 'vue'

// Installation de l'app sur l'écran d'accueil (PWA), utilisée par InstallAppBanner.vue.
//
// - Android / Chrome, Edge, Samsung Internet : le navigateur émet `beforeinstallprompt` quand le
//   site est installable (manifest avec icônes 192/512, HTTPS). On garde l'événement pour déclencher
//   la vraie fenêtre d'installation au clic sur "Installer".
// - iOS : aucune API d'installation. On ne peut qu'expliquer le geste (Partager → "Sur l'écran
//   d'accueil").
// - Autres navigateurs (Firefox Android…) : pas d'événement, rien à proposer.
//
// L'écouteur est posé dès l'import de ce module (cf. main.ts) : l'événement peut arriver avant le
// montage du bandeau, et il n'est émis qu'une fois.

interface IBeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const deferredPrompt = ref<IBeforeInstallPromptEvent | null>(null)
const installed = ref(false)

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    // Empêche la mini-barre native de Chrome : c'est notre bandeau qui propose l'installation.
    e.preventDefault()
    deferredPrompt.value = e as IBeforeInstallPromptEvent
  })
  window.addEventListener('appinstalled', () => {
    installed.value = true
    deferredPrompt.value = null
  })
}

// App lancée depuis l'écran d'accueil (installée), et non dans un onglet du navigateur. Aussi
// utilisé par PullToRefresh.vue (le geste "tirer pour rafraîchir" n'existe pas en mode installé).
export const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

// iPhone/iPod, et iPad (iPadOS se présente comme un Mac, mais tactile).
const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export const useInstallPrompt = () => {
  const canPromptNatively = computed(() => !!deferredPrompt.value)
  const isIosDevice = isIos()
  // Déjà lancée depuis l'écran d'accueil, ou installée pendant la visite : rien à proposer.
  const isAlreadyInstalled = computed(() => installed.value || isStandalone())

  // Ouvre la fenêtre d'installation native (Android/Chrome). Renvoie true si l'utilisateur accepte.
  const promptInstall = async (): Promise<boolean> => {
    const event = deferredPrompt.value
    if (!event) return false
    await event.prompt()
    const { outcome } = await event.userChoice
    // Un événement ne sert qu'une fois, accepté ou non.
    deferredPrompt.value = null
    if (outcome === 'accepted') installed.value = true
    return outcome === 'accepted'
  }

  return { canPromptNatively, isIosDevice, isAlreadyInstalled, promptInstall }
}
